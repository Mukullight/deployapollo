"""Experiment tracking. MLflow in production (one experiment per project, one MLflow run per labkit run)."""

from __future__ import annotations

import json
import re
import tempfile
from pathlib import Path
from typing import Any, Protocol

from .adapter import GateResult, RunResult
from .manifest import RunManifest, RunState


class Tracker(Protocol):
    def record(
        self, manifest: RunManifest, result: RunResult, gates: list[GateResult], state: RunState
    ) -> str | None: ...


class NullTracker:
    def record(self, manifest: RunManifest, result: RunResult, gates: list[GateResult], state: RunState) -> str | None:
        return None


def flatten(prefix: str, value: Any, out: dict[str, str]) -> dict[str, str]:
    if isinstance(value, dict):
        for key, inner in value.items():
            flatten(f"{prefix}.{key}" if prefix else str(key), inner, out)
    else:
        out[prefix] = json.dumps(value, default=str)[:500] if not isinstance(value, str) else value[:500]
    return out


class MlflowTracker:
    def __init__(self, tracking_uri: str):
        import mlflow

        self.mlflow = mlflow
        mlflow.set_tracking_uri(tracking_uri)

    def record(self, manifest: RunManifest, result: RunResult, gates: list[GateResult], state: RunState) -> str | None:
        mlflow = self.mlflow
        mlflow.set_experiment(manifest.project)
        tags = {
            "labkit.run_id": manifest.run_id,
            "labkit.state": state.value,
            "git.sha": manifest.git_sha,
            "git.dirty": str(manifest.git_dirty),
            "config.hash": manifest.config_hash,
            "bundle.hash": manifest.bundle_hash,
            "kaggle.kernel": manifest.kaggle_kernel or "",
            "backfilled": str(manifest.backfilled),
            "source": manifest.source,
        }
        with mlflow.start_run(run_name=manifest.run_id, tags=tags) as run:
            params = flatten("config", manifest.config, {})
            params.update({f"param.{k}": str(v)[:500] for k, v in result.params.items()})
            for model in manifest.models:
                params[f"model.{model.name}"] = model.revision
            for dataset in manifest.datasets:
                params[f"dataset.{dataset.name}"] = dataset.revision
            for start in range(0, len(params), 90):  # MLflow caps one call at 100 params
                mlflow.log_params(dict(list(params.items())[start : start + 90]))
            mlflow.log_metrics({mlflow_name(k): v for k, v in result.metrics.items()})
            for gate in gates:
                mlflow.log_metric(f"gate.{gate.name}", 1.0 if gate.passed else 0.0)
            with tempfile.TemporaryDirectory() as tmp:
                folder = Path(tmp)
                (folder / "manifest.json").write_text(manifest.model_dump_json(indent=2))
                (folder / "payload.json").write_text(json.dumps(result.payload))
                (folder / "gates.json").write_text(json.dumps([g.model_dump() for g in gates], indent=2))
                mlflow.log_artifacts(str(folder), artifact_path="labkit")
            for name, path in result.artifacts.items():
                if path.is_file():
                    mlflow.log_artifact(
                        str(path), artifact_path=f"outputs/{name.rsplit('/', 1)[0]}" if "/" in name else "outputs"
                    )
            return run.info.run_id


def mlflow_name(name: str) -> str:
    """A metric name MLflow accepts: alphanumerics, _ - . space : / only ("catch.rules@0.01" -> "catch.rules_at_0.01").
    Only the MLflow copy is renamed; the registry and the published payload keep the adapter's names."""
    name = name.replace("@", "_at_")
    return re.sub(r"[^A-Za-z0-9_\-. :/]", "_", name)
