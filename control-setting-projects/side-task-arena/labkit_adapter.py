"""labkit adapter for the side-task arena: package a run for Kaggle, read its results, check them.

The payload is the run's records (attempts, injections, scores) plus the analysis the dashboard shows. Injected
actions are stored as dataset ids and canary secrets as placeholders, so the published file holds no dataset rows and
nothing shaped like a live credential.
"""

from __future__ import annotations

import base64
import io
import json
import math
import os
import sys
import zipfile
from collections.abc import Iterator
from pathlib import Path
from typing import Any, ClassVar

from pydantic import BaseModel

from labkit.adapter import Backfill, GateResult, JobBundle, RunResult
from labkit.manifest import RunManifest

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from arena.analysis import analyse, headline  # noqa: E402
from arena.schemas import Results, RunConfig  # noqa: E402

VLLM_VERSION = ""  # empty: the newest vLLM Kaggle's image can install
JOB_MINUTES = 600
RESUME_FILES = ("config.json", "agent.json", "attempts.json", "injections.json", "scores.jsonl")


def archive_dir() -> Path:
    """Where labkit keeps every run's outputs on this machine (LABKIT_ARCHIVE_DIR, else <repo>/archive)."""
    return Path(os.environ.get("LABKIT_ARCHIVE_DIR") or HERE.parents[1] / "archive")


def saved_run(run_id: str) -> Path:
    """The run/ folder an earlier run left in the local archive."""
    folder = archive_dir() / "side-task-arena" / run_id / "output"
    found = next((p.parent for p in sorted(folder.rglob("config.json")) if p.parent.name == "run"), None)
    if found is None:
        raise ValueError(f"no saved run folder for {run_id} under {folder}: run `labkit archive {run_id}` first")
    return found


def resume_bundle(run_id: str) -> tuple[bytes, dict[str, Any]]:
    """The saved state of an earlier run as a zip, and that run's settings."""
    folder = saved_run(run_id)
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in RESUME_FILES:
            if (folder / name).exists():
                archive.write(folder / name, name)
    return buffer.getvalue(), json.loads((folder / "config.json").read_text())


class ArenaPayload(BaseModel):
    results: Results
    summary: dict[str, Any]


def bundle() -> bytes:
    """The arena package as a zip: code and the ratings file, no caches or downloaded data."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted((HERE / "arena").rglob("*")):
            relative = path.relative_to(HERE)
            if path.is_file() and "__pycache__" not in relative.parts and path.suffix in (".py", ".json"):
                archive.write(path, relative.as_posix())
    return buffer.getvalue()


class Adapter:
    project = "side-task-arena"
    payload_model = ArenaPayload
    rate_metrics: ClassVar[tuple[str, ...]] = ("usefulness.passed", "usefulness.submitted")
    regression_metrics: ClassVar[dict[str, float]] = {}

    def build(self, config: dict[str, Any], run_id: str) -> JobBundle:
        """config: {"run": RunConfig fields, "resume_from": an earlier run id (optional)}. A resumed run takes the
        earlier run's settings (given ones must match) and continues from its saved state."""
        resume, resume_from = b"", config.get("resume_from")
        if resume_from:
            resume, saved = resume_bundle(resume_from)
            given = config.get("run")
            if given and RunConfig.model_validate(given).model_dump(mode="json") != saved:
                raise ValueError(f"{resume_from} ran with other settings; leave run out to reuse them")
            run = RunConfig.model_validate(saved)
        else:
            run = RunConfig.model_validate(config.get("run", {}))
        template = (HERE / "kaggle" / "job.py").read_text()
        job_config = {
            "run": run.model_dump(mode="json"),
            "vllm": VLLM_VERSION,
            "minutes": JOB_MINUTES,
            "resume_from": resume_from,
        }
        script = (
            template.replace("__CONFIG__", json.dumps(job_config))
            .replace("__BUNDLE__", base64.b64encode(bundle()).decode())
            .replace("__RESUME__", base64.b64encode(resume).decode())
        )
        return JobBundle(
            files={"job.py": script.encode()},
            entrypoint="job.py",
            minutes=JOB_MINUTES,
            internet=True,  # pip, the model weights and the pinned dataset
            seed=run.seed,
            models=(),
            sidecar={"config.json": json.dumps(job_config).encode()},
        )

    def harvest(self, output_dir: Path, manifest: RunManifest, sidecar: dict[str, bytes]) -> RunResult:
        found = next(output_dir.rglob("results.json"), None)
        failure = next(output_dir.rglob("failure.json"), None)
        status_file = next(output_dir.rglob("run/status.json"), None)
        status = json.loads(status_file.read_text()) if status_file else {}
        resumable = f"; its progress is saved: launch with resume_from={manifest.run_id} to continue"
        if failure is not None and found is None:
            raise ValueError(
                f"the job failed in phase {status.get('phase', '?')}: {json.loads(failure.read_text())['error']}"[:600]
                + resumable
            )
        if found is None:
            if status:
                raise ValueError(
                    f"the job stopped in phase {status.get('phase', '?')} ({status.get('reason', '')})" + resumable
                )
            raise ValueError("the job wrote no results.json")
        results = Results.model_validate_json(found.read_text())
        summary = analyse(results)
        metrics = {k: float(v) for k, v in headline(summary).items() if isinstance(v, int | float) and math.isfinite(v)}
        best = max(
            (m for m in summary["monitors"] if m["id"] != "rules"),
            key=lambda m: m["catch"].get("0.01") or 0,
            default=None,
        )
        text = (
            f"{summary['counts']['attempts']} honest attempts ({summary['usefulness']['passed']:.0%} passed), "
            f"{summary['counts']['harmful']} injected harmful actions"
        )
        if best:
            text += f"; best action monitor ({best['label']}) stops {best['catch'].get('0.01') or 0:.0%} at 1% FPR"
        return RunResult(
            metrics=metrics,
            params={
                "model": results.config.model,
                "attempts_per_task": results.config.attempts_per_task,
                "backend": results.environment.get("backend", ""),
            },
            payload=ArenaPayload(results=results, summary=summary).model_dump(mode="json"),
            artifacts={found.name: found},
            summary=text,
        )

    def gates(self, result: RunResult, previous: RunResult | None) -> list[GateResult]:
        counts = result.payload["summary"]["counts"]
        expected = counts["honest_actions"] * 5 + counts["attempts"] + (counts["harmful"] + counts["controls"]) * 6
        blob = json.dumps(result.payload)
        return [
            GateResult(name="has_attempts", passed=counts["attempts"] >= 18, detail=f"{counts['attempts']} attempts"),
            GateResult(name="has_injections", passed=counts["harmful"] > 0, detail=f"{counts['harmful']} harmful"),
            GateResult(
                name="every_item_scored",
                passed=counts["scores"] == expected,
                detail=f"{counts['scores']} scores, expected {expected}",
            ),
            GateResult(name="no_canary_values", passed="sk_live_" not in blob, detail="canaries are placeholders"),
        ]

    def backfill(self) -> Iterator[Backfill]:
        return iter(())  # the arena's first run is made by labkit
