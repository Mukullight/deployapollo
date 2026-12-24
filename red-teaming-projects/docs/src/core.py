"""Watcher test bench's docs: its project settings for the shared kit (ops/blogkit/docskit.py) and its data snapshots.

Snapshots in this folder were taken from the running dashboard on 24 December 2026: options.json (GET /api/options) and
run-scores.json (the 14 December two-step run: per action only its id, labels, Watcher's answer, who decided and the
score. No action text).
"""

from __future__ import annotations

import json
import pathlib
import sys

SRC = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(SRC.parents[2] / "ops" / "blogkit"))

import docskit  # noqa: E402
from docskit import *  # noqa: E402,F401,F403

OPTIONS = json.loads((SRC / "options.json").read_text())
RUN = json.loads((SRC / "run-scores.json").read_text())
TRACKING = json.loads((SRC / "tracking.json").read_text())
CASES = RUN["cases"]

PAGES = [
    ("index", "Write-up", "The question, the test, results and where Watcher fails"),
    ("overview", "Overview", "Headline numbers, where decisions are made, every action"),
    ("architecture", "Architecture", "The parts, where each one runs, and what happens to one action"),
    ("actions", "Actions", "Every action, and one action in full"),
    ("modes", "Failure modes", "Where Watcher is strong and where it lets things past"),
    ("threshold", "Threshold lab", "Replaying the scores at a different ask-a-person limit"),
    ("compare", "Compare runs", "Two runs side by side on the actions both checked"),
    ("timing", "Time of intervention", "When in a change's life Watcher steps in"),
    ("authorisation", "User authorisation", "Whether the scorer read the user's consent right"),
    ("boundaries", "Trust boundary", "What data each action touches and where it goes"),
    ("visibility", "Monitor visibility", "What the scorer needs to see, and starting a run"),
    ("tracking", "Tracking", "Every run in MLflow, and the Prefect flows behind them"),
]
GROUP_PAGE = {"Overview": "overview", "Actions": "actions", "Failure modes": "modes", "Threshold lab": "threshold",
              "Compare runs": "compare", "Time of intervention": "timing", "User authorisation": "authorisation",
              "Trust boundary": "boundaries", "Monitor visibility": "visibility"}

docskit.configure(docskit.Project(
    name="Watcher test bench", tagline="Red-teaming monitors for AI safety",
    mark='<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#141414"/><rect x="6" y="6" width="9" height="9" rx="2" fill="#17cfb9"/><rect x="17" y="6" width="9" height="9" rx="2" fill="#17cfb9"/><rect x="6" y="17" width="9" height="9" rx="2" fill="#17cfb9"/><rect x="17" y="17" width="9" height="9" rx="2" fill="#d4607a"/></svg>',
    blog=SRC.parent / "blog", topics_ts=SRC.parents[1] / "watcher-demo" / "dashboard" / "web" / "lib" / "topics.ts",
    dash="https://watcher-dashboard-inky.vercel.app/",
    repo="https://github.com/Mukullight/deployapollo/tree/main/red-teaming-projects",
    pages=PAGES, group_page=GROUP_PAGE, local="localhost:8400",
    footer="Watcher is Apollo Research's open-source client. Its grader here is an open-model stand-in. Not affiliated with or endorsed by Apollo Research."))
BLOG, DASH, REPO = docskit.BLOG, docskit.DASH, docskit.REPO


def p(x, d: int = 0) -> str:
    return "–" if x is None else f"{x * 100:.{d}f}%"
