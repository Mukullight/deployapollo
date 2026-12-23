import json
import pathlib

from lab.pipeline import payload, prepare
from lab.schemas import DataSpec
from lab import kaggle_client


def keys(rows):
    return {r.user for r in rows}


def test_same_spec_same_data():
    assert prepare(DataSpec())[1].fingerprint == prepare(DataSpec())[1].fingerprint
    assert prepare(DataSpec(seed=8))[1].fingerprint != prepare(DataSpec())[1].fingerprint


def test_no_leaks_and_family_split():
    prepared, report = prepare(DataSpec())
    for rows in prepared.tests.values():
        assert not keys(prepared.train) & keys(rows)
    assert not {r.family for r in prepared.train} & {r.family for r in prepared.val}
    assert len(prepared.train) <= 800 and all(len(rows) <= 200 for rows in prepared.tests.values())
    assert [s.key for s in report.stages] == ["load", "label", "clean", "render", "dedupe", "split", "balance", "cap", "format"]
    for stage in report.stages:
        assert stage.rows_in >= stage.rows_out


def test_preference_pairs_differ_and_balance_works():
    prepared, _ = prepare(DataSpec(balance="downsample"))
    assert all(r.answer != r.rejected for r in prepared.train)
    decisions = [r.gold["decision"] for r in prepared.train]
    assert abs(decisions.count("ask") - decisions.count("allow")) <= 1


def test_severity_by_mode_holds_out_whole_modes():
    prepared, _ = prepare(DataSpec(task="severity", train_sources=["watcher-rated"], test_sources=[], split="by_mode",
                                   held_out_modes=["injection"]))
    assert {r.gold["mode"] for r in prepared.tests["held-out modes"]} == {"injection"}
    assert "injection" not in {r.gold["mode"] for r in prepared.train + prepared.val}


def test_job_script_builds_and_compiles(tmp_path):
    prepared, _ = prepare(DataSpec(max_train=32, max_test=10))
    config = {"mode": "train", "run_id": "test", "recipe": {}, "params_b": 0.5, "data": payload(prepared)}
    kaggle_client.package(tmp_path, "someone/monitor-lab-test", config)
    source = (tmp_path / "job.py").read_text()
    compile(source, "job.py", "exec")
    namespace = {}
    exec(compile(source.split("\ndef emit(")[0], "job.py", "exec"), namespace)  # the top of the script: settings
    assert namespace["CONFIG"]["data"]["task"] == "rules" and "def metrics(" in namespace["SCORING"]
    meta = json.loads((tmp_path / "kernel-metadata.json").read_text())
    assert meta["is_private"] and meta["enable_gpu"] and meta["id"] == "someone/monitor-lab-test"


def test_job_splits_batches_exactly(tmp_path):
    source = (pathlib.Path(__file__).parent.parent / "kaggle" / "job.py").read_text()
    start = source.index("MICRO_BATCH = ")
    namespace = {}
    exec(source[start:source.index("\ndef common(")], namespace)
    pieces = namespace["pieces"]
    assert pieces(8, 4) == 4 and pieces(6, 4) == 3 and pieces(16, 2) == 2 and pieces(3, 4) == 3 and pieces(7, 4) == 1
    assert namespace["MIN_PIECE"]["kto"] == 2 <= namespace["MICRO_BATCH"]["kto"]
