"""Builds Monitor lab's docs pages into docs/blog/, next to the write-up (index.html, which this leaves alone).

    python3 docs/build_docs.py          # from fine-tuning-projects/monitor-lab; standard library only

Content lives in docs/src/p_*.py. Facts come from snapshots in docs/src/*.json, taken from the running lab on
24 December 2026: catalog.json (GET /api/catalog), prompts.json (POST /api/prompts/preview and lab/prompts.py),
pipeline-sweep.json (POST /api/data/preview, one switch changed at a time), dev-profile.json (POST
/api/datasets/profile), settings.json (docs/src/snapshot_settings.py, for effects.html) and examples.json (one case per
category; credentials redacted). What each setting changes is written once, in effects.py. Dashboard screenshots are
picked up from docs/blog/img/dash/<topic id>.png and page-<name>.png whenever they exist, so rebuild after adding some.

Every "?" in the dashboard links to <page>.html#<topic id> (web/lib/topics.ts). The build fails if one has no
element with that id on its page, or if a page has the same id twice.
"""

from __future__ import annotations

import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent / "src"))

import core  # noqa: E402
import p_architecture  # noqa: E402
import p_data  # noqa: E402
import p_dataset  # noqa: E402
import p_effects  # noqa: E402
import p_overview  # noqa: E402
import p_policy  # noqa: E402
import p_rest  # noqa: E402
import p_training  # noqa: E402
import json  # noqa: E402

TRACKING = json.loads((pathlib.Path(__file__).resolve().parent / "src" / "tracking.json").read_text())



def names() -> dict[str, tuple[str, str]]:
    """{id: (name, "")} for the topics.ts entries whose id is not their name; the name is the comment after the entry."""
    lines = core.docskit.P.topics_ts.read_text().splitlines()
    found = (re.match(r'\s*"([^"]+)": \{.*\}, // (.+)$', line) for line in lines)
    return {m.group(1): (m.group(2).strip(), "") for m in found if m}


BUILDERS = {
    "overview": (p_overview.page, p_overview.FALLBACK, "Overview"),
    "architecture": (p_architecture.page, {}, "Architecture"),
    "data": (p_data.page, p_data.FALLBACK, "Data pipeline"),
    "dataset": (p_dataset.page, p_dataset.FALLBACK, "The dataset"),
    "policy": (p_policy.page, p_policy.FALLBACK, "Training protocols"),
    "training": (p_training.page, p_training.FALLBACK, "Training methods"),
    "effects": (p_effects.page, {}, "Changing settings"),
    "runs": (p_rest.runs, p_rest.FALLBACK, "Runs"),
    "compare": (p_rest.compare, p_rest.FALLBACK, "Compare"),
    "playground": (p_rest.playground, p_rest.FALLBACK, "Playground"),
    "tracking": (lambda: core.tracking_page(TRACKING, [
        ("stages", "Stages", "num"), ("final.holdout.recall", "Caught (holdout)", "pct"),
        ("final.holdout.false_alarm_rate", "False alarms", "pct"), ("final.holdout.f1", "F1", "f2"),
        ("final.confirmation.recall", "Caught (confirmation)", "pct"), ("final.median_ms", "Median ms", "num")],
        [("mlflow-runs", "MLflow runs", "The monitor-lab experiment in MLflow: both published runs."),
         ("mlflow-run-overview", "MLflow run", "One run: its tags, the commit and the settings hash."),
         ("mlflow-run-metrics", "MLflow metrics", "Its metrics as charts."),
         ("mlflow-compare", "MLflow compare", "The two runs compared side by side."),
         ("mlflow-run-artifacts", "MLflow artifacts", "The files stored with a run."),
         ("prefect-runs", "Prefect flow runs", "Prefect's flow runs: the reconcile every five minutes."),
         ("prefect-deployments", "Prefect deployments", "The three deployments: reconcile, launch and backfill.")],
        "Both runs were started from the dashboard's Train page and brought into MLflow afterwards with <code>labkit backfill monitor-lab</code>. "
        "They share data and policy but not the recipe, which is why their settings hashes differ. The <a href=\"data.html\">Data pipeline</a> page has more on how runs are tracked."), {}, "Tracking"),
}


def main() -> int:
    titles = names()
    return core.build({page: (make, {**titles, **fallback}, kicker) for page, (make, fallback, kicker) in BUILDERS.items()})


if __name__ == "__main__":
    sys.exit(main())
