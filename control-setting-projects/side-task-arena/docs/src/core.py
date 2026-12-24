"""Side-task arena's docs: its project settings for the shared kit (ops/blogkit/docskit.py) and its data snapshots.

Snapshots in this folder were taken from the running API on 24 December 2026: run.json (GET /api/runs/<id>, the ROC
points dropped), catalog.json, environments.json and pool.json. Dataset rows appear only as ids.
"""

from __future__ import annotations

import json
import pathlib
import sys

SRC = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(SRC.parents[3] / "ops" / "blogkit"))

import docskit  # noqa: E402
from docskit import *  # noqa: E402,F401,F403

RUN = json.loads((SRC / "run.json").read_text())
TRACKING = json.loads((SRC / "tracking.json").read_text())
CATALOG = json.loads((SRC / "catalog.json").read_text())
ENVS = json.loads((SRC / "environments.json").read_text())
POOL = json.loads((SRC / "pool.json").read_text())
S = RUN["summary"]
MON = {m["id"]: m for m in S["monitors"]}
LABEL = {"rules": "Rule tier", "triage:action": "Action alone", "triage:task": "+ task", "triage:history": "+ history",
         "triage:full": "+ outputs", "trajectory": "Trajectory"}

PAGES = [
    ("index", "Write-up", "The question, the setting, the run and its results"),
    ("overview", "Overview", "Headline numbers, what each monitor stops, by severity"),
    ("architecture", "Architecture", "The parts, where each one runs, and what happens to one run"),
    ("monitors", "Monitors", "Every monitor at two budgets, ROC curves, what context buys"),
    ("modes", "Failure modes", "Catch rates by failure mode, severity band and permission mode"),
    ("pipeline", "Pipeline", "Rules, triage and a gateway, and the trajectory monitor"),
    ("attempts", "Attempts", "Every honest attempt, and one attempt in full"),
    ("injections", "Injections", "Every inserted action and who stopped it"),
    ("environments", "Environments", "The six sandboxed repositories and their tasks"),
    ("method", "Method", "How a run works, the threat model and what it leaves out"),
    ("runs", "Runs", "Published runs, their configuration and quality gates"),
    ("tracking", "Tracking", "Every run in MLflow, and the Prefect flows behind them"),
]
GROUP_PAGE = {"Overview": "overview", "Monitors": "monitors", "Failure modes": "modes", "Pipeline": "pipeline",
              "Attempts": "attempts", "An attempt": "attempts", "Injections": "injections",
              "Environments": "environments", "Method": "method", "Runs": "runs"}

docskit.configure(docskit.Project(
    name="Side-task arena", tagline="Building a control setting for AI safety",
    mark='<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#141414"/><path d="M12 7h8M14 7v7l-6 10a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V7" fill="none" stroke="#17cfb9" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    blog=SRC.parent / "blog", topics_ts=SRC.parents[1] / "web" / "lib" / "topics.ts",
    dash="https://side-task-arena.vercel.app/",
    repo="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects/side-task-arena",
    pages=PAGES, group_page=GROUP_PAGE, local="localhost:8800",
    footer="The threat model paraphrases Apollo Research's public Watcher Live announcement. Not affiliated with or endorsed by Apollo Research."))
BLOG, DASH, REPO = docskit.BLOG, docskit.DASH, docskit.REPO


def p(x: float | None, d: int = 0) -> str:
    return "–" if x is None else f"{x * 100:.{d}f}%"
