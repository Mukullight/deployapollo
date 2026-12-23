import json
import pathlib

from lab.published import materialize
from lab.runs import Lab, Store

RESULTS = pathlib.Path(__file__).resolve().parents[3] / "results" / "monitor-lab"


def test_published_runs_load_through_the_store(tmp_path):
    ids = materialize(RESULTS, tmp_path)
    assert ids, "no published runs found"
    store = Store(tmp_path)
    assert sorted(run.id for run in store.all()) == sorted(ids)
    for path in (RESULTS / "runs").glob("*.json"):
        payload = json.loads(path.read_text())["payload"]
        run_id = payload["run"]["id"]
        assert store.lines(run_id, "metrics.jsonl") == payload["metrics"]
        assert store.lines(run_id, "predictions.jsonl") == payload["predictions"]


def test_test_actions_are_rebuilt_from_the_pinned_dataset(tmp_path):
    """Needs the dataset in data/ (sources.warm downloads it); the rebuild must match the run's fingerprint."""
    ids = materialize(RESULTS, tmp_path)
    lab = Lab(Store(tmp_path))
    for run_id in ids:
        assert (tmp_path / run_id / "data.json").exists()
        assert lab.cases(run_id)


def test_a_mismatched_dataset_is_not_served(tmp_path, monkeypatch):
    from lab import published

    real = published.prepare

    def tampered(spec):
        prepared, report = real(spec)
        return prepared, report.model_copy(update={"fingerprint": "0" * 64})

    monkeypatch.setattr(published, "prepare", tampered)
    for run_id in materialize(RESULTS, tmp_path):
        assert not (tmp_path / run_id / "data.json").exists()


def test_published_runs_become_an_experiment_at_evaluation(tmp_path):
    """What the deployment does at start: the published results fill an experiment, with no new run."""
    import os
    import subprocess
    import sys

    runs = tmp_path / "runs"
    materialize(RESULTS, runs)
    script = """
import json
from fastapi.testclient import TestClient
from lab.api import app, build_from_runs
assert build_from_runs("Published runs")
client = TestClient(app, base_url="http://localhost:8501")
exp = client.get("/api/experiment").json()
print(json.dumps({s["key"]: [s["status"], s["run_id"]] for s in exp["stages"]}))
print(json.dumps(exp["runs"]))
"""
    env = {**os.environ, "RUNS_DIR": str(runs), "EXPERIMENTS_DIR": str(tmp_path / "exp"), "MONITOR_LAB_ARCHIVE": "off"}
    out = subprocess.run([sys.executable, "-c", script], env=env, capture_output=True, text=True,
                         cwd=pathlib.Path(__file__).resolve().parents[1], check=True).stdout.splitlines()
    stages, run_ids = json.loads(out[-2]), json.loads(out[-1])
    assert stages["training"][0] == "approved" and stages["evaluation"][0] == "open"
    lead = stages["evaluation"][1]
    assert lead == "20261215-021118"  # SFT then RLVR, the headline run
    assert lead in run_ids and set(run_ids) == {path.stem.removeprefix("monitor-lab-") for path in (RESULTS / "runs").glob("*.json")} | {lead}
    assert not (tmp_path / "archive").exists()
