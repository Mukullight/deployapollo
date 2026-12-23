from __future__ import annotations

import json
import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from labkit.contracts import PublishedRun, ResultsIndex
from labkit.kaggle import KaggleError, KernelStatus, retry
from labkit.manifest import RunState
from labkit.publish import GitPublisher
from labkit.registry import TransitionError
from labkit.store import LocalStore, StoreError

from .conftest import ToyAdapter

GOOD = {"accuracy": 0.9, "rows": [{"id": 1}]}


def test_launch_records_before_submitting(make):
    orchestrator, runner = make()
    manifest = orchestrator.launch("toy", {"seed": 3})
    row = orchestrator.registry.get(manifest.run_id)
    assert row is not None and row.state == RunState.QUEUED
    assert runner.submitted == [manifest.run_id]
    assert manifest.seed == 3 and len(manifest.config_hash) == 64
    assert orchestrator.store.exists(f"runs/toy/{manifest.run_id}/bundle/job.py")


def test_full_lifecycle_publishes(make, tmp_path: Path):
    orchestrator, runner = make()
    run_id = orchestrator.launch("toy", {}).run_id
    runner.statuses[run_id] = KernelStatus.RUNNING
    assert orchestrator.reconcile()[run_id] == "running"
    runner.statuses[run_id] = KernelStatus.COMPLETE
    runner.outputs[run_id] = GOOD
    assert orchestrator.reconcile()[run_id] == "published"

    index = ResultsIndex.model_validate_json((tmp_path / "results/toy/index.json").read_text())
    assert index.latest == run_id
    latest = PublishedRun.model_validate_json((tmp_path / "results/toy/latest.json").read_text())
    assert latest.metrics == {"accuracy": 0.9} and all(g.passed for g in latest.gates)
    states = [e.to_state for e in orchestrator.registry.events(run_id)]
    assert states == ["queued", "running", "harvesting", "published"]
    assert orchestrator.reconcile() == {}  # nothing active any more


def test_blocking_gate_rejects_and_keeps_latest(make, tmp_path: Path):
    orchestrator, runner = make()
    first = orchestrator.launch("toy", {}).run_id
    runner.statuses[first] = KernelStatus.COMPLETE
    runner.outputs[first] = GOOD
    orchestrator.reconcile()

    second = orchestrator.launch("toy", {}).run_id
    runner.statuses[second] = KernelStatus.COMPLETE
    runner.outputs[second] = {"accuracy": 0.7, "rows": [{"id": 1}]}  # regression beyond 0.05
    assert orchestrator.reconcile()[second] == "rejected"
    assert ResultsIndex.model_validate_json((tmp_path / "results/toy/index.json").read_text()).latest == first

    orchestrator.approve(second, "new eval set is harder")
    assert orchestrator.registry.get(second).state == RunState.PUBLISHED
    assert ResultsIndex.model_validate_json((tmp_path / "results/toy/index.json").read_text()).latest == second


def test_schema_and_rate_gates(make):
    orchestrator, runner = make()
    run_id = orchestrator.launch("toy", {}).run_id
    runner.statuses[run_id] = KernelStatus.COMPLETE
    runner.outputs[run_id] = {"accuracy": 1.4, "rows": "not a list"}
    assert orchestrator.reconcile()[run_id] == "rejected"
    gates = {g["name"]: g["passed"] for g in orchestrator.registry.get(run_id).gates}
    assert gates["schema"] is False and gates["rates_in_unit"] is False


def test_kaggle_error_and_deadline_fail(make):
    orchestrator, runner = make()
    broken = orchestrator.launch("toy", {}).run_id
    runner.statuses[broken] = KernelStatus.ERROR
    slow = orchestrator.launch("toy", {}).run_id
    runner.statuses[slow] = KernelStatus.RUNNING
    outcomes = orchestrator.reconcile(now=datetime.now(UTC) + timedelta(hours=5))
    assert outcomes == {broken: "failed", slow: "failed"}


def test_harvest_crash_fails_then_retry_succeeds(make):
    orchestrator, runner = make()
    run_id = orchestrator.launch("toy", {}).run_id
    runner.statuses[run_id] = KernelStatus.COMPLETE
    assert orchestrator.reconcile()[run_id] == "failed"  # no outputs recorded: download raises
    runner.outputs[run_id] = GOOD
    assert orchestrator.harvest(run_id) == RunState.PUBLISHED
    assert orchestrator.harvest(run_id) == RunState.PUBLISHED  # replay is a no-op


def test_backfill_is_idempotent(make, tmp_path: Path):
    old = tmp_path / "old"
    old.mkdir()
    (old / "results.json").write_text(json.dumps(GOOD))
    orchestrator, _ = make(ToyAdapter(backfill_dir=old))
    assert orchestrator.backfill("toy") == {"toy-old-1": "published"}
    assert orchestrator.backfill("toy") == {"toy-old-1": "already published"}
    published = PublishedRun.model_validate_json((tmp_path / "results/toy/runs/toy-old-1.json").read_text())
    assert published.manifest.backfilled


def test_illegal_transition(make):
    orchestrator, _ = make()
    run_id = orchestrator.launch("toy", {}).run_id
    with pytest.raises(TransitionError):
        orchestrator.registry.transition(run_id, RunState.PUBLISHED)
    assert orchestrator.registry.transition(run_id, RunState.QUEUED) is False


def test_store_is_immutable(tmp_path: Path):
    store = LocalStore(tmp_path)
    store.put("runs/a/b/x", b"one")
    store.put("runs/a/b/x", b"one")
    with pytest.raises(StoreError):
        store.put("runs/a/b/x", b"two")
    with pytest.raises(StoreError):
        store.put("../escape", b"x")


def test_retry_backs_off_on_transient_errors():
    calls, sleeps = [], []

    def flaky():
        calls.append(1)
        if len(calls) < 3:
            raise KaggleError("429 Too Many Requests", transient=True)
        return "ok"

    assert retry(flaky, sleep=sleeps.append) == "ok"
    assert sleeps == [2.0, 4.0]
    with pytest.raises(KaggleError):
        retry(lambda: (_ for _ in ()).throw(KaggleError("bad slug")), sleep=sleeps.append)


def test_git_publisher_commits_and_pushes(make, tmp_path: Path):
    remote = tmp_path / "remote.git"
    seed = tmp_path / "seed"
    subprocess.run(["git", "init", "-q", "--bare", "-b", "main", str(remote)], check=True)
    subprocess.run(["git", "init", "-q", "-b", "main", str(seed)], check=True)
    (seed / "README.md").write_text("x\n")
    for args in (
        ["add", "."],
        ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"],
        ["push", "-q", str(remote), "main"],
    ):
        subprocess.run(["git", *args], cwd=seed, check=True)

    orchestrator, runner = make()
    orchestrator.publisher = GitPublisher(tmp_path / "clone", str(remote), "main", token=None, push=True)
    run_id = orchestrator.launch("toy", {}).run_id
    runner.statuses[run_id] = KernelStatus.COMPLETE
    runner.outputs[run_id] = GOOD
    assert orchestrator.reconcile()[run_id] == "published"
    log = subprocess.run(["git", "log", "--format=%s", "main"], cwd=remote, capture_output=True, text=True).stdout
    assert f"results(toy): publish {run_id}" in log
    files = subprocess.run(
        ["git", "ls-tree", "-r", "--name-only", "main"], cwd=remote, capture_output=True, text=True
    ).stdout
    assert f"results/toy/runs/{run_id}.json" in files and "results/toy/latest.json" in files


def test_log_events_from_kaggle_log(tmp_path: Path):
    from labkit.kaggle import log_events

    records = [
        {"stream_name": "stdout", "time": 1.0, "data": "starting\n"},
        {"stream_name": "stdout", "time": 2.0, "data": '@@{"n": 1, "kind": "result", "case": 0}\n'},
        {"stream_name": "stdout", "time": 3.0, "data": '@@{"n": 1, "kind": "result", "case": 0}\n'},
        {"stream_name": "stdout", "time": 4.0, "data": '@@{"n": 2, "kind": "done"}\n@@{broken\n'},
    ]
    (tmp_path / "job.log").write_text(json.dumps(records))
    assert [e["kind"] for e in log_events(tmp_path)] == ["result", "done"]


def test_git_publisher_deploy_key_pins_host_keys(tmp_path):
    key, hosts = tmp_path / "id_ed25519", tmp_path / "known_hosts"
    publisher = GitPublisher(
        tmp_path / "clone", "git@github.com:o/r.git", "main", None, True, ssh_key=key, known_hosts=hosts
    )
    command = publisher._env()["GIT_SSH_COMMAND"]
    assert f"-i {key}" in command
    assert "StrictHostKeyChecking=yes" in command
    assert f"UserKnownHostsFile={hosts}" in command
    assert "IdentitiesOnly=yes" in command
    with pytest.raises(ValueError, match="known_hosts"):
        GitPublisher(tmp_path / "clone", "git@github.com:o/r.git", "main", None, True, ssh_key=key)


class _ToyV2(ToyAdapter):
    """The same experiment after its payload gained a field."""

    def harvest(self, output_dir, manifest, sidecar):
        result = super().harvest(output_dir, manifest, sidecar)
        return result.model_copy(update={"payload": {**result.payload, "extra": "v2"}})


class _ToyBroken(ToyAdapter):
    def harvest(self, output_dir, manifest, sidecar):
        result = super().harvest(output_dir, manifest, sidecar)
        return result.model_copy(update={"payload": {**result.payload, "rows": []}})


def test_republish_reharvests_stored_outputs(make, tmp_path: Path):
    orchestrator, runner = make()
    run_id = orchestrator.launch("toy", {}).run_id
    runner.statuses[run_id] = KernelStatus.COMPLETE
    runner.outputs[run_id] = GOOD
    orchestrator.reconcile()
    latest = tmp_path / "results/toy/latest.json"

    orchestrator.adapters["toy"] = _ToyBroken()
    with pytest.raises(ValueError, match="has_rows"):
        orchestrator.republish(run_id, "should not publish")
    assert "extra" not in PublishedRun.model_validate_json(latest.read_text()).payload

    orchestrator.adapters["toy"] = _ToyV2()
    orchestrator.republish(run_id, "payload gained a field")
    assert PublishedRun.model_validate_json(latest.read_text()).payload["extra"] == "v2"
    events = orchestrator.registry.events(run_id)
    assert events[-1].message.startswith("republished") and events[-1].to_state == "published"
    assert orchestrator.registry.get(run_id).state == "published"

    with pytest.raises(ValueError, match="not published"):
        orchestrator.republish("toy-unknown", "nope")


def test_every_ended_run_is_kept_locally(make, tmp_path: Path):
    orchestrator, runner = make()
    good = orchestrator.launch("toy", {}).run_id
    crashed = orchestrator.launch("toy", {}).run_id
    runner.statuses[good] = KernelStatus.COMPLETE
    runner.outputs[good] = GOOD
    runner.statuses[crashed] = KernelStatus.ERROR
    runner.files[crashed] = {
        "failure.json": '{"error": "boom"}',
        "run/agent.json": '{"step": 13}',
        "job.log": '[{"data": "@@{\\"kind\\": \\"agent_step\\", \\"step\\": 13}\\n"}]',
    }
    assert orchestrator.reconcile() == {good: "published", crashed: "failed"}

    kept = tmp_path / "archive" / "toy" / crashed
    assert json.loads((kept / "output" / "run" / "agent.json").read_text()) == {"step": 13}
    assert (kept / "output" / "failure.json").exists() and (kept / "manifest.json").exists()
    assert "state: failed" in (kept / "run.yaml").read_text()
    assert [json.loads(line)["kaggle"] for line in (kept / "status.jsonl").read_text().splitlines()] == ["error"]
    assert json.loads((kept / "events.jsonl").read_text().splitlines()[0])["step"] == 13
    assert [e["to"] for e in json.loads((kept / "history.json").read_text())] == ["queued", "failed"]
    assert orchestrator.store.exists(f"runs/toy/{crashed}/output/run/agent.json")  # and in the object store

    published = tmp_path / "archive" / "toy" / good
    assert json.loads((published / "output" / "results.json").read_text()) == GOOD
    assert "state: published" in (published / "run.yaml").read_text()


def test_a_run_with_no_outputs_still_fails_cleanly(make, tmp_path: Path):
    orchestrator, runner = make()
    run_id = orchestrator.launch("toy", {}).run_id
    runner.statuses[run_id] = KernelStatus.CANCELLED
    assert orchestrator.reconcile() == {run_id: "failed"}
    assert "state: failed" in (tmp_path / "archive" / "toy" / run_id / "run.yaml").read_text()
    assert any("outputs not downloaded" in e.message for e in orchestrator.registry.events(run_id))


def test_archive_run_fetches_a_past_run_again(make, tmp_path: Path):
    orchestrator, runner = make()
    run_id = orchestrator.launch("toy", {}).run_id
    runner.statuses[run_id] = KernelStatus.COMPLETE
    runner.outputs[run_id] = GOOD
    orchestrator.reconcile()
    folder = tmp_path / "archive" / "toy" / run_id
    import shutil

    shutil.rmtree(folder)
    assert orchestrator.archive_run(run_id) == folder
    assert json.loads((folder / "output" / "results.json").read_text()) == GOOD  # from the store, not Kaggle


def test_metric_names_are_made_safe_for_mlflow():
    from labkit.tracking import mlflow_name

    assert mlflow_name("catch.rules@0.01") == "catch.rules_at_0.01"
    assert mlflow_name("usefulness.passed") == "usefulness.passed"
    assert mlflow_name("a#b c/d:e") == "a_b c/d:e"
