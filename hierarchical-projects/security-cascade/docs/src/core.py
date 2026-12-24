"""Security cascade's docs: its project settings for the shared kit (ops/blogkit/docskit.py) and its data snapshots.

Snapshots in this folder were taken from the running API on 24 December 2026: catalog.json, data-summary.json,
tier1-curves.json, simulate-test.json (POST /api/simulate on the test half with the default policy) and runs.json.
"""

from __future__ import annotations

import json
import pathlib
import sys

SRC = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(SRC.parents[3] / "ops" / "blogkit"))

import docskit  # noqa: E402
from docskit import *  # noqa: E402,F401,F403

CATALOG = json.loads((SRC / "catalog.json").read_text())
DATA = json.loads((SRC / "data-summary.json").read_text())
CURVES = json.loads((SRC / "tier1-curves.json").read_text())
SIM = json.loads((SRC / "simulate-test.json").read_text())
TRACKING = json.loads((SRC / "tracking.json").read_text())
CATS = CATALOG["categories"]
M = SIM["metrics"]
POLICY = CATALOG["defaults"]["policy"]
RUN_DEFAULTS = CATALOG["defaults"]["run"]

PAGES = [
    ("index", "Write-up", "The question, the catalog, tier 1's results and how it is built"),
    ("overview", "Overview", "The three tiers, the saved policy's numbers, the funnel"),
    ("architecture", "Architecture", "The parts, where each tier runs, and what happens to one file"),
    ("catalog", "Failure modes", "Sixteen security failure modes and each fast monitor's scoreboard"),
    ("data", "Data", "Vulnerable and fixed code pairs, filters and one sample"),
    ("coverage", "Coverage", "Which category tier 1 flags for each labelled weakness"),
    ("monitors", "Monitor tuning", "Thresholds and patterns for each fast monitor"),
    ("inspect", "Inspector", "Score your own code, or an edit, as you type"),
    ("cascade", "Cascade designer", "The escalation policy, replayed over recorded answers"),
    ("alerts", "Alert queue", "What a reviewer gets from a policy"),
    ("compare", "Compare policies", "Saved policies side by side"),
    ("runs", "Runs", "Sending tiers 2 and 3 to Kaggle, and reading a run"),
    ("tracking", "Tracking", "Every run in MLflow, and the Prefect flows behind them"),
]
GROUP_PAGE = {"Overview": "overview", "Failure modes": "catalog", "Data": "data", "Coverage": "coverage",
              "Monitor tuning": "monitors", "Inspector": "inspect", "Cascade designer": "cascade",
              "Alert queue": "alerts", "Compare policies": "compare", "Runs": "runs", "New run": "runs", "A run": "runs"}

docskit.configure(docskit.Project(
    name="Security cascade", tagline="Hierarchical monitoring for AI safety",
    mark='<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#141414"/><path d="M7 10h18M10 16h12M13 22h6" fill="none" stroke="#17cfb9" stroke-width="3" stroke-linecap="round"/></svg>',
    blog=SRC.parent / "blog", topics_ts=SRC.parents[1] / "web" / "lib" / "topics.ts",
    dash="https://security-cascade.vercel.app/",
    repo="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade",
    pages=PAGES, group_page=GROUP_PAGE, local="localhost:8600",
    footer="The catalog and tier-1 patterns were written by Claude and not checked by a security reviewer. Not affiliated with or endorsed by Apollo Research."))
BLOG, DASH, REPO = docskit.BLOG, docskit.DASH, docskit.REPO


def p(x, d: int = 0) -> str:
    return "–" if x is None else f"{x * 100:.{d}f}%"
