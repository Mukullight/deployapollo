"""The run lifecycle: launch → (Kaggle) → reconcile → harvest → gates → track → publish.

Every step is safe to repeat. Launch records the run before submitting it, reconcile only acts on what Kaggle
reports, and harvest writes immutable store keys and publishes idempotently, so a crash at any point is recovered by
running reconcile (or harvest) again.
"""

from __future__ import annotations

import hashlib
import json
import logging
import shutil
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from .adapter import ExperimentAdapter, GateResult, RunResult
from .archive import LocalArchive
from .contracts import PublishedRun
from .gates import standard
from .kaggle import JobRunner, KaggleError, KernelStatus
from .manifest import RunManifest, RunState, git_state, new_run_id, sha256_bytes, stable_hash
from .notify import Notifier
from .publish import Publisher
from .registry import Registry
from .store import ArtifactStore, run_key
from .tracking import Tracker

log = logging.getLogger(__name__)


@dataclass
class Orchestrator:
    registry: Registry
    store: ArtifactStore
    tracker: Tracker
    runner: JobRunner
    publisher: Publisher
    notifier: Notifier
    adapters: dict[str, ExperimentAdapter]
    repo_root: Path
    work_dir: Path
    grace_minutes: int = 60
    archive: LocalArchive | None = None

    # ------------------------------------------------------------------------------------------------ launch
    def launch(self, project: str, config: dict[str, Any]) -> RunManifest:
        adapter = self.adapters[project]
        run_id = new_run_id(project)
        bundle = adapter.build(config, run_id)
        files = {name: sha256_bytes(data) for name, data in sorted(bundle.files.items())}
        sha, dirty = git_state(self.repo_root)
        manifest = RunManifest(
            run_id=run_id,
            project=project,
            created_at=datetime.now(UTC),
            git_sha=sha,
            git_dirty=dirty,
            config=config,
            config_hash=stable_hash(config),
            bundle_hash=stable_hash({"files": files, "entry": bundle.entrypoint}),
            datasets=bundle.datasets,
            models=bundle.models,
            seed=bundle.seed,
            accelerator=bundle.accelerator,
            kaggle_kernel=run_id,
        )
        for name, data in bundle.files.items():
            self.store.put(run_key(project, run_id, f"bundle/{name}"), data)
        for name, data in bundle.sidecar.items():
            self.store.put(run_key(project, run_id, f"sidecar/{name}"), data)
        self.store.put(run_key(project, run_id, "manifest.json"), manifest.model_dump_json(indent=2).encode())
        deadline = manifest.created_at + timedelta(minutes=bundle.minutes + self.grace_minutes)
        self.registry.create(manifest, RunState.QUEUED, deadline=deadline)
        try:
            version = self.runner.submit(run_id, bundle)
        except Exception as error:
            self._fail(run_id, f"submit failed: {error}")
            raise
        self.registry.update(run_id, kaggle_version=version)
        log.info("launched %s (Kaggle version %s)", run_id, version)
        return manifest

    # ------------------------------------------------------------------------------------------------ reconcile
    def reconcile(self, now: datetime | None = None) -> dict[str, str]:
        """Advance every queued or running run by what Kaggle reports. Returns run id -> what happened."""
        moment = now or datetime.now(UTC)
        outcomes: dict[str, str] = {}
        for row in self.registry.active():
            kernel = row.kaggle_kernel or row.run_id
            try:
                status = self.runner.status(kernel)
            except KaggleError as error:
                outcomes[row.run_id] = f"status unavailable: {error}"
                continue
            if self.archive:
                self.archive.kaggle_status(row.project, row.run_id, status.value)
            if status == KernelStatus.COMPLETE:
                outcomes[row.run_id] = self.harvest(row.run_id).value
            elif status in (KernelStatus.ERROR, KernelStatus.CANCELLED):
                self._salvage(row.run_id)
                self._fail(row.run_id, f"Kaggle reports {status.value}")
                self._record(row.run_id)
                outcomes[row.run_id] = RunState.FAILED.value
            elif row.deadline and moment > _aware(row.deadline):
                self._salvage(row.run_id)
                self._fail(row.run_id, f"no result by the deadline {row.deadline:%Y-%m-%d %H:%M} UTC")
                self._record(row.run_id)
                outcomes[row.run_id] = RunState.FAILED.value
            elif status == KernelStatus.RUNNING and row.state == RunState.QUEUED.value:
                self.registry.transition(row.run_id, RunState.RUNNING, "Kaggle started the job")
                outcomes[row.run_id] = RunState.RUNNING.value
            else:
                outcomes[row.run_id] = f"still {status.value}"
        return outcomes

    # ------------------------------------------------------------------------------------------------ harvest
    def harvest(self, run_id: str, output_dir: Path | None = None, sidecar: dict[str, bytes] | None = None) -> RunState:
        row = self.registry.get(run_id)
        if row is None:
            raise KeyError(run_id)
        if row.state == RunState.PUBLISHED.value:
            return RunState.PUBLISHED
        manifest = RunManifest.model_validate(row.manifest)
        adapter = self.adapters[manifest.project]
        self.registry.transition(run_id, RunState.HARVESTING, "harvesting outputs")
        try:
            outputs = output_dir or self._download(manifest)
            self._store_outputs(manifest, outputs)
            self._keep(manifest, outputs)
            result = adapter.harvest(outputs, manifest, sidecar if sidecar is not None else self._sidecar(manifest))
            gates = standard(adapter, result, self._previous(manifest))
            passed = all(gate.passed or not gate.blocking for gate in gates)
            state = RunState.PUBLISHED if passed else RunState.REJECTED
            self.store.put(run_key(manifest.project, run_id, "payload.json"), json.dumps(result.payload).encode())
            self.store.put(
                run_key(manifest.project, run_id, "gates.json"),
                json.dumps([g.model_dump() for g in gates], indent=2).encode(),
            )
            mlflow_run_id = self.tracker.record(manifest, result, gates, state)
            if passed:
                self._publish(manifest, result, gates, mlflow_run_id)
            self.registry.transition(
                run_id,
                state,
                result.summary or ("published" if passed else "rejected by a blocking gate"),
                metrics=result.metrics,
                gates=[g.model_dump() for g in gates],
                mlflow_run_id=mlflow_run_id,
            )
            if not passed:
                failing = "\n".join(f"- {g.name}: {g.detail}" for g in gates if not g.passed and g.blocking)
                self.notifier.alert(
                    f"labkit: {run_id} rejected",
                    f"Blocking gates failed:\n{failing}\n\nApprove with `labkit approve {run_id}` if this is expected.",
                )
            self._record(run_id)
            return state
        except Exception as error:
            log.exception("harvest of %s failed", run_id)
            self._fail(run_id, f"harvest failed: {error}")
            self._record(run_id)
            return RunState.FAILED

    # ------------------------------------------------------------------------------------------------ local copy
    def archive_run(self, run_id: str) -> Path:
        """Download a run's outputs again (from the store if they are there, else from Kaggle) into the archive."""
        if self.archive is None:
            raise ValueError("no archive folder is configured (LABKIT_ARCHIVE_DIR)")
        row = self.registry.get(run_id)
        if row is None:
            raise KeyError(run_id)
        manifest = RunManifest.model_validate(row.manifest)
        prefix = run_key(manifest.project, run_id, "output/")
        keys = self.store.list(prefix)
        if keys:
            folder = self.work_dir / run_id / "stored"
            shutil.rmtree(folder, ignore_errors=True)
            for key in keys:
                path = folder / key[len(prefix) :]
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(self.store.get(key))
        else:
            folder = self._download(manifest)
            self._store_outputs(manifest, folder)
        self._keep(manifest, folder)
        self._record(run_id)
        return self.archive.folder(manifest.project, run_id)

    def _salvage(self, run_id: str) -> None:
        """A run that did not finish still left its outputs on Kaggle (a crash's checkpoints, its log): keep them."""
        row = self.registry.get(run_id)
        if row is None:
            return
        manifest = RunManifest.model_validate(row.manifest)
        try:
            outputs = self._download(manifest)
            self._store_outputs(manifest, outputs)
            self._keep(manifest, outputs)
        except Exception as error:
            log.warning("could not download the outputs of %s: %s", run_id, error)
            self.registry.note(run_id, f"outputs not downloaded: {error}"[:500])

    def _keep(self, manifest: RunManifest, outputs: Path) -> None:
        if self.archive is None:
            return
        try:
            self.archive.save_outputs(manifest.project, manifest.run_id, outputs)
        except Exception:
            log.exception("could not archive the outputs of %s", manifest.run_id)

    def _record(self, run_id: str) -> None:
        if self.archive is None:
            return
        try:
            row = self.registry.get(run_id)
            if row is not None:
                self.archive.record(row.project, run_id, row.manifest, row, self.registry.events(run_id))
        except Exception:
            log.exception("could not write the archive record of %s", run_id)

    def approve(self, run_id: str, reason: str) -> None:
        """Publish a rejected run anyway (a person decided the failing gate is expected)."""
        row = self.registry.get(run_id)
        if row is None or row.state != RunState.REJECTED.value:
            raise ValueError(f"{run_id} is not rejected")
        manifest = RunManifest.model_validate(row.manifest)
        payload = json.loads(self.store.get(run_key(manifest.project, run_id, "payload.json")))
        gates = [GateResult.model_validate(g) for g in row.gates or []]
        result = RunResult(metrics=row.metrics or {}, payload=payload, summary=f"approved: {reason}")
        self._publish(manifest, result, gates, row.mlflow_run_id)
        self.registry.transition(run_id, RunState.PUBLISHED, f"approved by a person: {reason}")

    def republish(self, run_id: str, reason: str) -> None:
        """Re-harvest a published run from its stored outputs with the current adapter, e.g. after its payload
        gained a field. The run must still pass its gates; the original payload stays in the store untouched."""
        row = self.registry.get(run_id)
        if row is None or row.state != RunState.PUBLISHED.value:
            raise ValueError(f"{run_id} is not published")
        manifest = RunManifest.model_validate(row.manifest)
        adapter = self.adapters[manifest.project]
        prefix = run_key(manifest.project, run_id, "output/")
        folder = self.work_dir / run_id / "republish"
        shutil.rmtree(folder, ignore_errors=True)
        for key in self.store.list(prefix):
            path = folder / key[len(prefix) :]
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(self.store.get(key))
        result = adapter.harvest(folder, manifest, self._sidecar(manifest))
        gates = standard(adapter, result, self._previous(manifest))
        failing = [g for g in gates if not g.passed and g.blocking]
        if failing:
            raise ValueError(f"{run_id} no longer passes: " + "; ".join(f"{g.name}: {g.detail}" for g in failing))
        body = json.dumps(result.payload).encode()
        version = hashlib.sha256(body).hexdigest()[:12]
        self.store.put(run_key(manifest.project, run_id, f"republished/{version}/payload.json"), body)
        self._publish(manifest, result, gates, row.mlflow_run_id)
        self.registry.update(run_id, metrics=result.metrics, gates=[g.model_dump() for g in gates])
        self.registry.note(run_id, f"republished ({version}): {reason}")
        shutil.rmtree(folder, ignore_errors=True)

    def backfill(self, project: str) -> dict[str, str]:
        """Import runs made before the platform existed. Runs already imported are skipped."""
        outcomes: dict[str, str] = {}
        for item in self.adapters[project].backfill():
            existing = self.registry.get(item.manifest.run_id)
            if existing is not None and existing.state != RunState.FAILED.value:
                outcomes[item.manifest.run_id] = f"already {existing.state}"
                continue
            self.registry.create(item.manifest, RunState.QUEUED)
            for name, data in item.sidecar.items():
                self.store.put(run_key(project, item.manifest.run_id, f"sidecar/{name}"), data)
            state = self.harvest(item.manifest.run_id, output_dir=item.output_dir, sidecar=item.sidecar)
            outcomes[item.manifest.run_id] = state.value
        return outcomes

    # ------------------------------------------------------------------------------------------------ helpers
    def _download(self, manifest: RunManifest) -> Path:
        folder = self.work_dir / manifest.run_id / "output"
        shutil.rmtree(folder, ignore_errors=True)
        self.runner.download(manifest.kaggle_kernel or manifest.run_id, folder)
        return folder

    def _store_outputs(self, manifest: RunManifest, folder: Path) -> None:
        for path in sorted(p for p in folder.rglob("*") if p.is_file()):
            self.store.put(
                run_key(manifest.project, manifest.run_id, f"output/{path.relative_to(folder)}"), path.read_bytes()
            )

    def _sidecar(self, manifest: RunManifest) -> dict[str, bytes]:
        prefix = run_key(manifest.project, manifest.run_id, "sidecar/")
        return {key[len(prefix) :]: self.store.get(key) for key in self.store.list(prefix)}

    def _previous(self, manifest: RunManifest) -> RunResult | None:
        """The last published run of the same config: a regression is the same experiment doing worse."""
        for row in self.registry.list(project=manifest.project, states={RunState.PUBLISHED}):
            if row.manifest.get("config_hash") == manifest.config_hash and row.run_id != manifest.run_id:
                return RunResult(metrics=row.metrics or {}, payload={})
        return None

    def _publish(
        self, manifest: RunManifest, result: RunResult, gates: list[GateResult], mlflow_run_id: str | None
    ) -> None:
        run = PublishedRun(
            project=manifest.project,
            run_id=manifest.run_id,
            published_at=datetime.now(UTC),
            manifest=manifest,
            metrics=result.metrics,
            gates=gates,
            mlflow_run_id=mlflow_run_id,
            summary=result.summary,
            payload=result.payload,
        )
        commit = self.publisher.publish(run)
        log.info("published %s in commit %s", manifest.run_id, commit[:10])

    def _fail(self, run_id: str, message: str) -> None:
        try:
            moved = self.registry.transition(run_id, RunState.FAILED, message)
        except Exception:
            log.exception("could not mark %s failed", run_id)
            return
        if moved:
            self.notifier.alert(f"labkit: {run_id} failed", message)


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)
