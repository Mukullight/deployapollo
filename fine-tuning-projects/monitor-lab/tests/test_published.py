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
