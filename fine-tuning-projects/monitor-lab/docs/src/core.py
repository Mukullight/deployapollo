"""Monitor lab's docs: its project settings for the shared kit (ops/blogkit/docskit.py) and its data snapshots.

The pages are written to docs/blog/ next to the write-up (index.html). Every "?" button in the dashboard links to
<page>.html#<topic id>. The ids come from web/lib/topics.ts, and the build checks that each one exists.
"""

from __future__ import annotations

import json
import pathlib
import sys

SRC = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(SRC.parents[3] / "ops" / "blogkit"))

import docskit  # noqa: E402
import effects  # noqa: E402
from docskit import *  # noqa: E402,F401,F403
from docskit import PLACED, _CURRENT  # noqa: E402,F401

CATALOG = json.loads((SRC / "catalog.json").read_text())
PROMPTS = json.loads((SRC / "prompts.json").read_text())
SWEEP = json.loads((SRC / "pipeline-sweep.json").read_text())
EXAMPLES = json.loads((SRC / "examples.json").read_text())

# (file, title in the navigation, what the page covers)
PAGES = [
    ("index", "Write-up", "The first run, its results, and how the lab is built"),
    ("overview", "Overview", "The first page: experiment stages, score cards, every run"),
    ("architecture", "Architecture", "The parts, where each one runs, and what happens between Launch and a score"),
    ("data", "Data pipeline", "From raw datasets to training data, and how runs are tracked"),
    ("dataset", "The dataset", "Its 20 columns, the 14 categories, and attacks step by step"),
    ("policy", "Training protocols", "Severity, failure modes, the first-stage gate and the prompts"),
    ("training", "Training methods", "SFT, DPO, RLVR, RLHF and the rest: maths and every setting"),
    ("effects", "Changing settings", "What to expect when you move each setting: scores, time, memory and cost"),
    ("runs", "Runs", "One run: timeline, evaluation, curves, answers"),
    ("compare", "Compare", "Filtering, grouping and comparing runs"),
    ("playground", "Playground", "Asking a trained monitor about your own actions"),
    ("tracking", "Tracking", "Every run in MLflow, and the Prefect flows behind them"),
]
# Which docs page each group of topics.ts belongs on, by the group's comment header.
GROUP_PAGE = {"Overview": "overview", "Data pipeline": "data", "Policy": "policy", "Training": "training",
              "Runs": "runs", "A run": "runs", "Compare": "compare", "Playground": "playground"}

docskit.configure(docskit.Project(
    name="Monitor lab", tagline="Fine-tuning a model for AI safety",
    mark='<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#141414"/><path d="M8 23V9l8 8 8-8v14" fill="none" stroke="#17cfb9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    blog=SRC.parent / "blog", topics_ts=SRC.parents[1] / "web" / "lib" / "topics.ts",
    dash="https://monitor-lab-opal.vercel.app/",
    repo="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects/monitor-lab",
    pages=PAGES, group_page=GROUP_PAGE, local="localhost:8500",
    top=["overview", "architecture", "data", "training", "effects"],
    footer="Not affiliated with or endorsed by Apollo Research."))
BLOG, DASH, REPO = docskit.BLOG, docskit.DASH, docskit.REPO


def ctl(id: str, title: str, body: str, vals: list[tuple[str, str]] | None = None, where: str = "", compact: bool = False) -> str:
    """docskit's control card, plus a link to what changing the control does (effects.py), when that is written up."""
    card = docskit.ctl(id, title, body, vals, where, compact)
    effect = effects.LINKS.get(f"{_CURRENT[0]}#{id}")
    if not effect:
        return card
    link = f'<p class="fxlink"><a href="effects.html#fx-{effect}">What happens when you change it</a></p>'
    return card.removesuffix("</div>") + link + "</div>"
