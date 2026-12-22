"""The contract between the platform and a project. The orchestrator knows nothing else about an experiment."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol, runtime_checkable

from pydantic import BaseModel

from .manifest import DatasetRef, ModelRef, RunManifest


@dataclass(frozen=True)
class JobBundle:
    """What gets uploaded to Kaggle: the files of one script kernel and how to run it."""

    files: dict[str, bytes]
    entrypoint: str
    minutes: int
    accelerator: str | None = "NvidiaTeslaT4"
    internet: bool = True
    datasets: tuple[DatasetRef, ...] = ()
    models: tuple[ModelRef, ...] = ()
    seed: int | None = None
    sidecar: dict[str, bytes] = field(default_factory=dict)  # kept with the run, handed back at harvest, not uploaded


class GateResult(BaseModel):
    name: str
    passed: bool
    detail: str = ""
    blocking: bool = True


class RunResult(BaseModel):
    """What a finished run produced, in the platform's terms."""

    metrics: dict[str, float]
    params: dict[str, str | int | float | bool] = {}
    payload: dict[str, Any]  # what the dashboard shows; validated against the adapter's payload model
    artifacts: dict[str, Path] = {}  # files kept in the artifact store and MLflow, by name
    summary: str = ""


@dataclass
class Backfill:
    """One run that happened before the platform existed, ready to go through harvest and publish."""

    manifest: RunManifest
    output_dir: Path
    sidecar: dict[str, bytes] = field(default_factory=dict)
    notes: list[str] = field(default_factory=list)


@runtime_checkable
class ExperimentAdapter(Protocol):
    @property
    def project(self) -> str: ...

    @property
    def payload_model(self) -> type[BaseModel]: ...

    @property
    def rate_metrics(self) -> tuple[str, ...]:
        """Metrics that must lie in [0, 1]."""
        ...

    @property
    def regression_metrics(self) -> dict[str, float]:
        """Metric -> the largest drop allowed against the current latest run."""
        ...

    def build(self, config: dict[str, Any], run_id: str) -> JobBundle: ...

    def harvest(self, output_dir: Path, manifest: RunManifest, sidecar: dict[str, bytes]) -> RunResult: ...

    def gates(self, result: RunResult, previous: RunResult | None) -> list[GateResult]: ...

    def backfill(self) -> Iterator[Backfill]: ...
