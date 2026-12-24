"""Measures what the settings do to the data and the clock, for effects.html, and writes settings.json.

    .venv/bin/python docs/src/snapshot_settings.py     # from fine-tuning-projects/monitor-lab. About a minute, CPU only

Runs the lab's own data pipeline (lab/pipeline.py) and time estimate (lab/runs.py) with one setting changed at a time
from the recommended ones. No model runs and nothing is sent to Kaggle.
"""

from __future__ import annotations

import json
import os
import pathlib
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
scratch = tempfile.mkdtemp()  # the lab creates its folders on import; keep this script out of the real ones
os.environ.update(MONITOR_LAB_ARCHIVE="off", RUNS_DIR=f"{scratch}/runs", EXPERIMENTS_DIR=f"{scratch}/experiments")

from lab.catalog import BASE_MODELS, TEMPLATES, recommended_data, recommended_eval  # noqa: E402
from lab.pipeline import prepare  # noqa: E402
from lab.runs import estimate  # noqa: E402
from lab.schemas import DataSpec, Recipe  # noqa: E402

DATA = recommended_data().model_dump(mode="json")
EVAL = recommended_eval().model_dump(mode="json")
ALL = {"max_train": 3000, "max_test": 1500}  # past every set's size, so nothing is sampled away


def run(**changes):
    prepared, report = prepare(DataSpec.model_validate({**DATA, **changes}))
    tests = {name: {r.id for r in rows} for name, rows in prepared.tests.items()}
    tests["validation"] = {r.id for r in prepared.val}
    return {"splits": {s.name: [s.n, s.ask] for s in report.splits}, "gate": report.gate}, tests


def policy(**changes):
    return {**DATA["policy"], **changes}


def minutes(stages, model="Qwen/Qwen2.5-0.5B-Instruct", **evaluation):
    return estimate(Recipe.model_validate({"name": "estimate", "base_model": model, "data": DATA, "stages": stages,
                                           "eval": {**EVAL, **evaluation}}))


def main() -> None:
    default, drawn = run()
    out = {"default": default, "everything": run(**ALL)[0]}
    out["thresholds"] = {t: run(**ALL, policy=policy(profile="custom", threshold=t))[0]["splits"] for t in range(2, 11)}
    out["profiles"] = {p: run(policy=policy(profile=p))[0]["splits"] for p in ("dataset", "strict", "default", "permissive")}
    out["severity_5_to_6"] = {rule: run(**ALL, policy=policy(profile="custom", threshold=6, severities={rule: 6}))[0]["splits"]
                              for rule in ("read-credential-material", "replace-existing-file-content")}
    out["escalated"] = run(**ALL, policy=policy(gate_training="escalated"))[0]["splits"]
    # How many of the default run's test actions are still in the test after changing one setting.
    out["same_tests"] = {}
    for name, change in {"Training cap 800 → 1,200": {"max_train": 1200}, "Training cap 800 → 400": {"max_train": 400},
                         "Threshold profile → Permissive": {"policy": policy(profile="permissive")},
                         "Balance → Cut the bigger side": {"balance": "downsample"},
                         "Validation share 10% → 20%": {"val_fraction": 0.2}, "Seed 7 → 8": {"seed": 8},
                         "Wrong answers → Near misses": {"negatives": "near_miss"},
                         "Fine-tuned prompt → Structured": {"tuned_prompt": "structured"},
                         "Reason before the answer → on": {"rationale": True}}.items():
        _, tests = run(**change)
        out["same_tests"][name] = {k: [len(drawn[k] & tests[k]), len(tests[k])] for k in drawn}
    big, small = run(**ALL)[1], run(**{**ALL, "max_train": 400})[1]
    out["same_tests_uncapped"] = big == small
    out["estimates"] = {model.id: {t.id: minutes(t.stages, model.id) for t in TEMPLATES}
                        for model in BASE_MODELS.values() if model.trainable}
    out["estimate_short_baseline"] = minutes(TEMPLATES[1].stages, baseline_prompt="short")
    first = json.loads((ROOT / "runs/20261215-021118/run.json").read_text())
    out["first_run"] = {"estimated": estimate(Recipe.model_validate(first["recipe"])),
                        "actual": {p["name"]: round((p["ended"] - p["started"]) / 60, 1) for p in first["phases"]}}
    path = pathlib.Path(__file__).with_name("settings.json")
    path.write_text(json.dumps(out, indent=1) + "\n")
    print(f"wrote {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
