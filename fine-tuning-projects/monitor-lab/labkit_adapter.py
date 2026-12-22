"""labkit adapter for Monitor lab: fine-tuning a small model to judge a coding agent's tool calls.

launch config:  {"recipe": <lab.schemas.Recipe as JSON>}
payload:        the dashboard's own Run record, its training curves and every test prediction
metrics:        each test set's scores after the last stage, and the median time per check
"""

from __future__ import annotations

import json
import statistics
import tempfile
import time
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from lab import kaggle_client
from lab.catalog import BASE_MODELS
from lab.config import settings
from lab.pipeline import payload, prepare
from lab.schemas import DataReport, EvalResult, LogPoint, Prediction, Recipe, Run, RunStatus
from pydantic import BaseModel

from labkit import Backfill, DatasetRef, GateResult, JobBundle, ModelRef, RunManifest, RunResult
from labkit.manifest import sha256_file, stable_hash

HERE = Path(__file__).resolve().parent
SCORES = ("recall", "false_alarm_rate", "accuracy", "precision", "f1")


class MonitorLabPayload(BaseModel):
    run: Run
    metrics: list[LogPoint]
    predictions: list[Prediction]


def _jsonl(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()] if path.exists() else []


def headline(run: Run, predictions: list[Prediction]) -> dict[str, float]:
    """Scores after the last stage, one set per test set (the first prompt variant tested on it)."""
    if not run.evals:
        return {}
    last = max(e.stage for e in run.evals)
    metrics: dict[str, float] = {"stages": float(last)}
    for result in (e for e in run.evals if e.stage == last):
        for score in SCORES:
            value = result.metrics.get(score)
            key = f"final.{result.test_set}.{score}"
            if isinstance(value, int | float) and key not in metrics:
                metrics[key] = float(value)
    times = [p.ms for p in predictions if p.stage == last]
    if times:
        metrics["final.median_ms"] = statistics.median(times)
    return metrics


class Adapter:
    project = "monitor-lab"
    payload_model = MonitorLabPayload
    rate_metrics: tuple[str, ...] = ()  # set per run in gates(): test sets vary by recipe
    regression_metrics: dict[str, float] = {}

    def build(self, config: dict[str, Any], run_id: str) -> JobBundle:
        recipe = Recipe.model_validate(config["recipe"])
        prepared, report = prepare(recipe.data)
        job_config = {
            "mode": "train",
            "run_id": run_id,
            "recipe": recipe.model_dump(mode="json"),
            "params_b": BASE_MODELS[recipe.base_model].params_b,
            "data": payload(prepared),
        }
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            kaggle_client.package(folder, f"{settings.kaggle_user}/{run_id}", job_config)
            job = (folder / "job.py").read_bytes()
        return JobBundle(
            files={"job.py": job},
            entrypoint="job.py",
            minutes=recipe.time_limit_minutes,
            models=(ModelRef(name=recipe.base_model),),
            datasets=(DatasetRef(name="monitor-lab-data", revision=report.fingerprint),),
            sidecar={
                "data_report.json": report.model_dump_json().encode(),
                "data.json": prepared.model_dump_json().encode(),
            },
        )

    def harvest(self, output_dir: Path, manifest: RunManifest, sidecar: dict[str, bytes]) -> RunResult:
        if (output_dir / "run.json").exists():  # a run from the dashboard's own runs/ folder (backfill)
            run = Run.model_validate_json((output_dir / "run.json").read_text())
            if run.status != RunStatus.done:
                raise ValueError(f"run {run.id} ended {run.status.value}: {run.message}")
        else:
            results = json.loads((output_dir / "results.json").read_text())
            if results.get("status") != "done":
                raise ValueError(f"the job ended {results.get('status')}: {results.get('notes', [])[-1:]}")
            report = (
                DataReport.model_validate_json(sidecar["data_report.json"]) if "data_report.json" in sidecar else None
            )
            run = Run(
                id=manifest.run_id,
                recipe=Recipe.model_validate(manifest.config["recipe"]),
                status=RunStatus.done,
                message="Finished",
                created=manifest.created_at.timestamp(),
                ended=time.time(),
                kernel=f"{settings.kaggle_user}/{manifest.kaggle_kernel}",
                phases=results.get("phases", []),
                environment=results.get("environment", {}),
                data=report,
                evals=[EvalResult.model_validate(e) for e in results.get("evals", [])],
                notes=results.get("notes", []),
            )
        curves = [LogPoint.model_validate(r) for r in _jsonl(output_dir / "metrics.jsonl")]
        predictions = [Prediction.model_validate(r) for r in _jsonl(output_dir / "predictions.jsonl")]
        metrics = headline(run, predictions)
        stage = f"stage {int(metrics.get('stages', 0))}"
        best = ", ".join(f"{k.split('.')[1]} recall {v:.0%}" for k, v in metrics.items() if k.endswith(".recall"))
        return RunResult(
            metrics=metrics,
            params={"base_model": run.recipe.base_model, "recipe": run.recipe.name, "stages": len(run.recipe.stages)},
            payload=MonitorLabPayload(run=run, metrics=curves, predictions=predictions).model_dump(mode="json"),
            artifacts={
                name: output_dir / name
                for name in ("metrics.jsonl", "predictions.jsonl")
                if (output_dir / name).exists()
            },
            summary=f"{run.recipe.name} on {run.recipe.base_model}, after {stage}: {best or 'no scores'}",
        )

    def gates(self, result: RunResult, previous: RunResult | None) -> list[GateResult]:
        rates = {k: v for k, v in result.metrics.items() if k.rsplit(".", 1)[-1] in SCORES}
        outside = [k for k, v in rates.items() if not 0 <= v <= 1]
        gates = [
            GateResult(
                name="scores_in_unit",
                passed=not outside,
                detail=f"outside [0,1]: {outside}" if outside else f"{len(rates)} scores",
            ),
            GateResult(
                name="has_evaluations",
                passed=bool(rates),
                detail="no evaluation after the last stage" if not rates else "",
            ),
        ]
        if (
            previous
        ):  # same recipe as an earlier published run: recall may not fall, false alarms may not rise, by > 5 points
            worse = [
                k
                for k, v in rates.items()
                if k in previous.metrics
                and (
                    (k.endswith(".recall") and previous.metrics[k] - v > 0.05)
                    or (k.endswith(".false_alarm_rate") and v - previous.metrics[k] > 0.05)
                )
            ]
            gates.append(
                GateResult(name="same_recipe_regression", passed=not worse, detail=f"worse: {worse}" if worse else "")
            )
        return gates

    def backfill(self) -> Iterator[Backfill]:
        for folder in sorted((HERE / "runs").glob("2026*")):
            run_file = folder / "run.json"
            if not run_file.exists():
                continue
            run = Run.model_validate_json(run_file.read_text())
            if run.status != RunStatus.done:
                continue  # failed or stopped runs were never results
            config = {"recipe": run.recipe.model_dump(mode="json")}
            job = folder / "upload" / "job.py"
            manifest = RunManifest(
                run_id=f"monitor-lab-{run.id}",
                project=self.project,
                created_at=datetime.fromtimestamp(run.created, UTC),
                git_sha="unknown",
                git_dirty=True,
                config=config,
                config_hash=stable_hash(config),
                bundle_hash=sha256_file(job) if job.exists() else "unknown",
                datasets=(DatasetRef(name="monitor-lab-data", revision=run.data.fingerprint),) if run.data else (),
                models=(ModelRef(name=run.recipe.base_model),),
                accelerator="NvidiaTeslaT4",
                kaggle_kernel=run.kernel,
                backfilled=True,
                source=f"fine-tuning-projects/monitor-lab/runs/{run.id}",
            )
            yield Backfill(manifest=manifest, output_dir=folder)
