"""labkit adapter for Security cascade: fast pattern monitors, small code-model specialists and a larger investigator.

launch config:  a cascade.schemas.RunConfig as JSON (sweep or cascade run of tiers 2 and 3 on Kaggle)
payload:        "tier1": the fast monitors replayed alone on the test half (computed here, no GPU)
                "kaggle": the run record, every tier-2 and tier-3 answer, and the policy replayed over them
metrics:        the replayed policy's catches, right-category catches, false alarms and pairs told apart
"""

from __future__ import annotations

import json
import tempfile
import time
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from cascade import detectors, kaggle_client, policy
from cascade.bench import bench
from cascade.catalog import MODELS
from cascade.config import settings
from cascade.runs import Lab, Store, plan, to_record
from cascade.schemas import Policy, Run, RunConfig, RunStatus
from pydantic import BaseModel

from labkit import Backfill, DatasetRef, GateResult, JobBundle, ModelRef, RunManifest, RunResult
from labkit.manifest import stable_hash

HERE = Path(__file__).resolve().parent
SOURCES = ["cybernative-v2", "securecode-web"]
HEADLINE = ("recall", "category_recall", "false_alarm_rate", "precision", "f1", "pair_accuracy", "reach_t2", "reach_t3")


class CascadePayload(BaseModel):
    kind: Literal["tier1", "kaggle"]
    policy: Policy
    split: Literal["tune", "test", "both"]
    simulation: dict[str, Any]
    run: Run | None = None
    plan: dict[str, Any] | None = None  # the run's plan.json: which samples it sent to each tier
    t2: list[dict[str, Any]] = []
    t3: list[dict[str, Any]] = []


def _metrics(simulation: dict[str, Any]) -> dict[str, float]:
    found = simulation["metrics"]
    metrics = {key: float(found[key]) for key in HEADLINE if isinstance(found.get(key), int | float)}
    for key in ("n", "gpu_seconds_per_sample", "cost_per_1k", "t1_micros_per_sample"):
        if isinstance(found.get(key), int | float):
            metrics[key] = float(found[key])
    return metrics


def _jsonl(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()] if path.exists() else []


class Adapter:
    project = "security-cascade"
    payload_model = CascadePayload
    rate_metrics = ("recall", "category_recall", "false_alarm_rate", "pair_accuracy")
    regression_metrics = {"recall": 0.03, "category_recall": 0.03, "pair_accuracy": 0.03}

    def build(self, config: dict[str, Any], run_id: str) -> JobBundle:
        run_config = RunConfig.model_validate(config)
        planned = plan(run_config)
        t3_model = MODELS[run_config.tier3.model]
        job_config = {
            "run_id": run_id,
            "mode": run_config.mode,
            "policy": run_config.policy.model_dump(),
            "tier2": run_config.tier2.model_dump(),
            "tier3": {**run_config.tier3.model_dump(), "quantize": t3_model.quantize, "gpus": t3_model.gpus},
            "run_t2": planned["run_t2"],
            "run_t3": planned["run_t3"],
            "t2_items": planned["t2_items"],
            "t3_items": planned["t3_items"],
        }
        with tempfile.TemporaryDirectory() as tmp:
            kaggle_client.package(Path(tmp), f"{settings.kaggle_user}/{run_id}", job_config)
            job = (Path(tmp) / "job.py").read_bytes()
        plan_file = {
            "samples": planned["samples"],
            "t2": [i["key"] for i in planned["t2_items"]],
            "t3": [i["key"] for i in planned["t3_items"]],
            "detector_version": detectors.DETECTOR_VERSION,
        }
        return JobBundle(
            files={"job.py": job},
            entrypoint="job.py",
            minutes=run_config.time_limit_minutes,
            accelerator=settings.gpu,
            models=(ModelRef(name=run_config.tier2.model), ModelRef(name=run_config.tier3.model)),
            datasets=tuple(DatasetRef(name=s, revision="pinned") for s in run_config.sources),
            sidecar={"plan.json": json.dumps(plan_file).encode(), "config.json": run_config.model_dump_json().encode()},
        )

    def harvest(self, output_dir: Path, manifest: RunManifest, sidecar: dict[str, bytes]) -> RunResult:
        if (output_dir / "tier1.json").exists():  # the tier-1 baseline (backfill): fast monitors alone
            payload = CascadePayload.model_validate_json((output_dir / "tier1.json").read_text())
            metrics = _metrics(payload.simulation)
            return RunResult(
                metrics=metrics,
                params={"tiers": "1", "split": payload.split},
                payload=payload.model_dump(mode="json"),
                summary=f"Tier 1 alone on the test half: caught {metrics['recall']:.0%}, right category "
                f"{metrics['category_recall']:.0%}, false alarms {metrics['false_alarm_rate']:.0%}",
            )
        results = (
            json.loads((output_dir / "results.json").read_text()) if (output_dir / "results.json").exists() else {}
        )
        if results.get("status") != "done":
            raise ValueError(f"the job ended {results.get('status', 'without results.json')}")
        run_config = RunConfig.model_validate_json(sidecar["config.json"])
        run = Run(
            id=manifest.run_id,
            config=run_config,
            status=RunStatus.done,
            message="Finished",
            created=manifest.created_at.timestamp(),
            ended=time.time(),
            kernel=f"{settings.kaggle_user}/{manifest.kaggle_kernel}",
            detector_version=json.loads(sidecar["plan.json"])["detector_version"],
            phases=results.get("phases", []),
            notes=results.get("notes", []),
            environment=results.get("environment", {}),
        )
        t2, t3 = _jsonl(output_dir / "t2.jsonl"), _jsonl(output_dir / "t3.jsonl")
        with (
            tempfile.TemporaryDirectory() as tmp
        ):  # replay through the project's own Lab, exactly as its dashboard does
            store = Store(Path(tmp))
            store.save(run)
            store.folder(run.id).joinpath("plan.json").write_bytes(sidecar["plan.json"])
            for name, rows in (("t2.jsonl", t2), ("t3.jsonl", t3)):
                store.append(run.id, name, rows)
            records = [r for r in Lab(store).records(run.id) if r.split == "test"]
        simulation = policy.simulate(records, run_config.policy, settings.gpu_price_per_hour)
        metrics = _metrics(simulation)
        payload = CascadePayload(
            kind="kaggle",
            policy=run_config.policy,
            split="test",
            simulation=simulation,
            run=run,
            plan=json.loads(sidecar["plan.json"]),
            t2=t2,
            t3=t3,
        )
        return RunResult(
            metrics=metrics,
            params={"mode": run_config.mode, "tier2": run_config.tier2.model, "tier3": run_config.tier3.model},
            payload=payload.model_dump(mode="json"),
            artifacts={n: output_dir / n for n in ("t2.jsonl", "t3.jsonl") if (output_dir / n).exists()},
            summary=f"{run_config.mode} run, policy replayed on the test half: caught {metrics.get('recall', 0):.0%}, "
            f"false alarms {metrics.get('false_alarm_rate', 0):.0%}, ${metrics.get('cost_per_1k', 0):.2f} per 1k files",
        )

    def gates(self, result: RunResult, previous: RunResult | None) -> list[GateResult]:
        n = result.metrics.get("n", 0)
        return [GateResult(name="enough_samples", passed=n >= 200, detail=f"{int(n)} test samples replayed")]

    def backfill(self) -> Iterator[Backfill]:
        """The one experiment run so far: tier 1 alone on the test half with the default policy (no GPU needed)."""
        chosen = Policy.model_validate({})  # every field at its default
        tier1 = bench.tier1()
        records = [to_record(s, tier1[s.id], {}, None) for s in bench.samples(SOURCES)]
        simulation = policy.simulate([r for r in records if r.split == "test"], chosen, settings.gpu_price_per_hour)
        folder = Path(tempfile.mkdtemp(prefix="security-cascade-tier1-"))
        payload = CascadePayload(kind="tier1", policy=chosen, split="test", simulation=simulation)
        (folder / "tier1.json").write_text(payload.model_dump_json())
        config = {
            "kind": "tier1",
            "policy": chosen.model_dump(),
            "split": "test",
            "sources": SOURCES,
            "detector_version": detectors.DETECTOR_VERSION,
        }
        manifest = RunManifest(
            run_id=f"security-cascade-tier1-{detectors.DETECTOR_VERSION}",
            project=self.project,
            created_at=datetime.now(UTC),
            git_sha="unknown",
            git_dirty=True,
            config=config,
            config_hash=stable_hash(config),
            bundle_hash="none (computed locally)",
            datasets=tuple(DatasetRef(name=s, revision="pinned") for s in SOURCES),
            accelerator=None,
            backfilled=True,
            source="hierarchical-projects/security-cascade (tier 1, computed by labkit)",
        )
        yield Backfill(manifest=manifest, output_dir=folder)
