from __future__ import annotations

import json
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from pydantic import BaseModel

from labkit.adapter import Backfill, GateResult, JobBundle, RunResult
from labkit.archive import LocalArchive
from labkit.kaggle import KaggleError, KernelStatus
from labkit.manifest import RunManifest, stable_hash
from labkit.notify import LogNotifier
from labkit.orchestrator import Orchestrator
from labkit.publish import DirectoryPublisher
from labkit.registry import Registry
from labkit.store import LocalStore
from labkit.tracking import NullTracker


class ToyPayload(BaseModel):
    accuracy: float
    rows: list[dict[str, Any]]


class ToyAdapter:
    project = "toy"
    payload_model = ToyPayload
    rate_metrics = ("accuracy",)
    regression_metrics = {"accuracy": 0.05}

    def __init__(self, backfill_dir: Path | None = None):
        self.backfill_dir = backfill_dir

    def build(self, config: dict[str, Any], run_id: str) -> JobBundle:
        return JobBundle(
            files={"job.py": f"print({run_id!r}, {config!r})".encode()},
            entrypoint="job.py",
            minutes=30,
            seed=config.get("seed"),
            sidecar={"note.txt": run_id.encode()},
        )

    def harvest(self, output_dir: Path, manifest: RunManifest, sidecar: dict[str, bytes]) -> RunResult:
        if not manifest.backfilled:
            assert sidecar["note.txt"].decode() == manifest.run_id  # launch-time context comes back at harvest
        data = json.loads((output_dir / "results.json").read_text())
        return RunResult(
            metrics={"accuracy": data["accuracy"]}, payload=data, summary=f"accuracy {data['accuracy']:.2f}"
        )

    def gates(self, result: RunResult, previous: RunResult | None) -> list[GateResult]:
        return [GateResult(name="has_rows", passed=bool(result.payload.get("rows")))]

    def backfill(self) -> Iterator[Backfill]:
        if self.backfill_dir is None:
            return
        manifest = RunManifest(
            run_id="toy-old-1",
            project="toy",
            created_at=datetime(2026, 12, 1, tzinfo=UTC),
            git_sha="abc",
            git_dirty=False,
            config={},
            config_hash=stable_hash({}),
            bundle_hash="none",
            backfilled=True,
            source="laptop runs/",
        )
        yield Backfill(manifest=manifest, output_dir=self.backfill_dir)


@dataclass
class FakeRunner:
    """Stands in for Kaggle: jobs move through the statuses the test sets, and 'download' writes their outputs."""

    statuses: dict[str, KernelStatus] = field(default_factory=dict)
    outputs: dict[str, dict[str, Any]] = field(default_factory=dict)
    files: dict[str, dict[str, str]] = field(default_factory=dict)  # other output files, e.g. a crashed job's log
    submitted: list[str] = field(default_factory=list)

    def submit(self, slug: str, bundle: JobBundle) -> str:
        self.submitted.append(slug)
        self.statuses[slug] = KernelStatus.QUEUED
        return "1"

    def status(self, slug: str) -> KernelStatus:
        return self.statuses[slug]

    def download(self, slug: str, dest: Path) -> list[Path]:
        if slug not in self.outputs and slug not in self.files:
            raise KaggleError(f"{slug} has no output")
        dest.mkdir(parents=True, exist_ok=True)
        if slug in self.outputs:
            (dest / "results.json").write_text(json.dumps(self.outputs[slug]))
        for name, text in self.files.get(slug, {}).items():
            (dest / name).parent.mkdir(parents=True, exist_ok=True)
            (dest / name).write_text(text)
        return sorted(p for p in dest.rglob("*") if p.is_file())


@pytest.fixture
def make(tmp_path: Path):
    def factory(adapter: ToyAdapter | None = None) -> tuple[Orchestrator, FakeRunner]:
        runner = FakeRunner()
        orchestrator = Orchestrator(
            registry=Registry(f"sqlite:///{tmp_path / 'registry.db'}"),
            store=LocalStore(tmp_path / "store"),
            tracker=NullTracker(),
            runner=runner,
            publisher=DirectoryPublisher(tmp_path / "results"),
            notifier=LogNotifier(),
            adapters={"toy": adapter or ToyAdapter()},
            repo_root=tmp_path,
            work_dir=tmp_path / "work",
            archive=LocalArchive(tmp_path / "archive"),
        )
        return orchestrator, runner

    return factory
