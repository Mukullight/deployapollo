"""System design diagrams for the four dashboards' docs.

    python3 ops/diagrams/build.py          # writes every diagram, then copies each into the docs that show it

The drawing kit is lib.py; this file is the figures. Text widths are estimated and a warning is printed when a label
may not fit, so check a new figure in a browser too.
"""

from __future__ import annotations

import pathlib
import shutil
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

from lib import AMBER, GOLD, GRAY, LINE, ROSE, TEAL, VIOLET, Diagram

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "images" / "diagrams"


# ================================================================================================ shared figures


def platform() -> Diagram:
    d = Diagram(
        "platform",
        1240,
        880,
        "From a Kaggle notebook to a live dashboard",
        "One platform runs all four dashboards. Every number on a page traces back to one commit in results/.",
        "System design shared by the four dashboards. A control plane on the laptop (labkit worker, Prefect, "
        "PostgreSQL, SeaweedFS, MLflow, ntfy) pushes a private notebook to Kaggle, harvests its output, gates it and "
        "commits validated results to GitHub. GitHub Actions tests everything and deploys the changed projects to "
        "Vercel, where each dashboard is a Next.js app that forwards /api to its own FastAPI service. Hugging Face "
        "supplies pinned datasets and model weights.",
    )
    # Hugging Face, across the top
    d.group(520, 92, 700, 72, "Hugging Face", "pinned inputs", icon="huggingface", color=GOLD)
    d.node(700, 102, 246, 52, "Datasets", ["one revision, SHA-256 checked"], icon="database", color=GRAY)
    d.node(962, 102, 240, 52, "Model weights", ["Qwen2.5 checkpoints, by revision"], icon="brain-circuit")

    # the laptop
    d.group(20, 190, 440, 476, "Control plane on the laptop", "Docker Compose · every port on 127.0.0.1", icon="docker")
    worker = d.node(
        40,
        252,
        400,
        92,
        "labkit worker",
        [
            "every 5 minutes: launch, follow, harvest, gate,",
            "store, log, commit. One state machine per run;",
            "a move only happens if the state is still as read.",
        ],
        icon="workflow",
        color=GOLD,
    )
    services = [
        ("Prefect", ["flows, retries · :4200"], "prefect"),
        ("PostgreSQL 17", ["the run registry"], "postgresql"),
        ("SeaweedFS", ["write-once S3 store"], "archive"),
        ("MLflow", ["metrics, gates · :5000"], "mlflow"),
        ("ntfy", ["alerts: fail, reject"], "ntfy"),
        ("labkit CLI", ["launch · approve · retry"], "terminal"),
    ]
    boxes = []
    for i, (title, lines, ic) in enumerate(services):
        col, row = i % 2, i // 2
        boxes.append(d.node(40 + col * 210, 384 + row * 64, 190, 52, title, lines, icon=ic))
    d.edge([(worker.cx, worker.b), (worker.cx, 366)], color=GRAY, head=False)
    d.edge([(135, 366), (345, 366)], color=GRAY, head=False)
    for col in (0, 1):
        x = 135 + col * 210
        d.edge([(x, 366), (x, 384)], color=GRAY, head=False)
        for row in (0, 1):
            d.edge([(x, 436 + row * 64), (x, 448 + row * 64)], color=GRAY, head=False)
    d.badge(240, 366, 4)
    gate = d.node(
        40,
        584,
        400,
        62,
        "The gates decide what leaves the laptop",
        ["a run that fails one is kept and flagged, never published"],
        icon="shield-check",
        color=ROSE,
        dash=True,
    )
    del gate

    # Kaggle
    d.group(520, 190, 330, 236, "Kaggle", "free T4 GPUs · about 30 hours a week", icon="kaggle")
    nb = d.node(
        540, 246, 290, 52, "Private notebook", ["one per run · holds no secrets"], icon="notebook-pen", color=TEAL
    )
    gpu = d.node(540, 306, 290, 52, "The job, on a T4", ["one JSON event per step"], icon="nvidia", color=TEAL)
    out = d.node(540, 366, 290, 52, "Output", ["results file + event log"], icon="file-json")
    d.edge([(nb.cx, nb.b), (nb.cx, gpu.y)], color=TEAL, head=True)
    d.edge([(gpu.cx, gpu.b), (gpu.cx, out.y)], color=TEAL, head=True)
    d.badge(gpu.r, gpu.cy, 2)

    # GitHub
    d.group(520, 450, 330, 216, "GitHub", "the published-results store", icon="github")
    res = d.node(
        540,
        508,
        290,
        52,
        "results/<project>/",
        ["one commit per published run"],
        icon="git-commit-horizontal",
        color=TEAL,
    )
    ci = d.node(540, 590, 290, 56, "GitHub Actions", ["lint · types · tests · build · deploy"], icon="githubactions")
    d.edge([(res.cx, res.b), (res.cx, ci.y)], color=LINE, flow=True, slow=True)

    # Vercel
    d.group(910, 190, 310, 476, "Vercel", "two deployments per dashboard", icon="vercel")
    vis = d.node(930, 246, 270, 50, "Visitors", ["any browser · read only"], icon="users")
    names = ["Monitor lab", "Watcher test bench", "Security cascade", "Side-task arena"]
    bus_top, rows = vis.cy, []
    for i, name in enumerate(names):
        y = 316 + i * 84
        d.text(948, y + 12, name, 12.3, 700, "#c9cccb")
        web = d.node(948, y + 20, 118, 44, "Next.js", [], icon="nextdotjs", color=GRAY)
        api = d.node(1086, y + 20, 116, 44, "FastAPI", [], icon="fastapi", color=GRAY)
        d.edge([(web.r, web.cy), (api.x, api.cy)], color=TEAL, flow=True)
        rows.append(web)
    d.edge([(vis.x, vis.cy), (921, vis.cy), (921, rows[-1].cy)], color=LINE, head=False)
    for web in rows:
        d.edge([(921, web.cy), (web.x, web.cy)], color=LINE)
    del bus_top
    d.badge(vis.r - 14, vis.y, 7)

    # the loop
    p1 = d.edge([(worker.r, 272), (nb.x, 272)], color=GOLD, flow=True, step=1, step_at=(490, 272))
    p3 = d.edge(
        [(out.x, out.cy), (490, out.cy), (490, 312), (worker.r, 312)], color=GOLD, flow=True, step=3, step_at=(490, 360)
    )
    p5 = d.edge(
        [(worker.r, 334), (470, 334), (470, res.cy), (res.x, res.cy)], color=GOLD, flow=True, step=5, step_at=(470, 470)
    )
    p6 = d.edge(
        [(ci.cx, ci.b), (ci.cx, 690), (1065, 690), (1065, 666)], color=TEAL, flow=True, step=6, step_at=(860, 690)
    )
    d.edge([(815, 164), (815, nb.y)], color=GOLD, label="weights, data", at=(815, 177))
    d.edge([(880, 164), (880, ci.y + 16), (ci.r, ci.y + 16)], color=GOLD, label="data for CI", at=(880, 300))
    d.packet(p1, GOLD, 2.6)
    d.packet(p3, GOLD, 3.4, 1.0)
    d.packet(p5, GOLD, 3.6, 2.0)
    d.packet(p6, TEAL, 4.2, 0.5)

    d.note(
        28,
        730,
        "Secrets: the Kaggle token and the GitHub deploy key sit in ops/.env (mode 600, git-ignored); the Vercel token lives "
        "only in GitHub Actions.",
        icon="lock",
        color=ROSE,
    )
    d.steps(
        28,
        772,
        [
            "The worker packs a self-contained notebook and pushes it to Kaggle.",
            "The job runs on a free T4 and prints one JSON event per step.",
            "When Kaggle says it is done, the worker downloads the output.",
            "The adapter turns it into metrics; gates run; stored and logged.",
            "A run that passes is committed to results/<project>/.",
            "CI tests everything and redeploys only what changed.",
            "Visitors read saved results. A page load never starts a run.",
        ],
        cols=2,
        col_w=600,
    )
    return d


def lifecycle() -> Diagram:
    d = Diagram(
        "lifecycle",
        1240,
        830,
        "The life of a run",
        "Every move is compare-and-set in PostgreSQL, so two workers can never move the same run twice.",
        "Run lifecycle. QUEUED, then RUNNING on Kaggle, then HARVESTING, then PUBLISHED. A failed gate makes it "
        "REJECTED, which only labkit approve can publish. A job error, a harvest error or a missed deadline makes it "
        "FAILED, which can be retried. Below, what happens at each step and the quality gates of each project.",
    )
    d.parts.append(f'<circle cx="44" cy="146" r="9" fill="{LINE}"/>')
    q = d.state(70, 118, 214, 56, "QUEUED", "bundle stored, pushed", "clock", LINE)
    r = d.state(378, 118, 214, 56, "RUNNING", "the job runs on Kaggle", "play", TEAL, live=True)
    h = d.state(686, 118, 214, 56, "HARVESTING", "download, adapt, gate", "download", GOLD)
    p = d.state(986, 118, 214, 56, "PUBLISHED", "stored, committed, live", "circle-check", TEAL)
    d.edge([(53, 146), (q.x, 146)], color=LINE)
    main = d.edge([(q.r, 146), (r.x, 146)], color=LINE, flow=True, label="starts", at=((q.r + r.x) / 2, 166))
    d.edge([(r.r, 146), (h.x, 146)], color=LINE, flow=True, label="job done", at=((r.r + h.x) / 2, 166))
    d.edge([(h.r, 146), (p.x, 146)], color=LINE, flow=True, label="gates pass", at=((h.r + p.x) / 2, 166))
    d.packet(rounded_line([(q.cx, 146), (p.cx, 146)]), TEAL, 6)
    del main

    f = d.state(468, 290, 300, 56, "FAILED", "an alert goes out; can be retried", "circle-x", ROSE)
    rj = d.state(940, 290, 260, 56, "REJECTED", "kept, alert, latest unchanged", "triangle-alert", AMBER)
    d.edge([(430, 174), (430, 318), (f.x, 318)], color=ROSE, label="job error or past deadline", at=(430, 240))
    d.edge([(720, 174), (720, f.y)], color=ROSE, label="harvest error", at=(720, 228))
    d.edge(
        [(f.x + 130, f.y), (f.x + 130, 214), (r.cx + 60, 214), (r.cx + 60, 174)],
        color=LINE,
        dash=True,
        label="retry",
        at=(f.x + 130, 256),
    )
    d.edge([(880, 174), (880, 318), (rj.x, 318)], color=AMBER, label="a gate fails", at=(880, 262))
    d.edge([(1120, rj.y), (1120, 174)], color=AMBER, label="labkit approve", at=(1120, 236))

    cards = [
        (
            "At launch",
            "package",
            LINE,
            "The adapter builds one self-contained notebook. A manifest records the git SHA, "
            "config and bundle hashes, datasets, models, seed and GPU, and both are stored before the push.",
        ),
        (
            "On Kaggle",
            "cpu",
            TEAL,
            "A free GPU with no secrets inside. The job prints one JSON event per step. The "
            "worker looks every 5 minutes; a run past its time limit plus 60 minutes fails.",
        ),
        (
            "Harvest",
            "download",
            GOLD,
            "Download the output. The project's adapter turns it into metrics and a payload "
            "with the same code the dashboard uses. Then every gate runs.",
        ),
        (
            "Publish",
            "rocket",
            TEAL,
            "Store it under a key that can never be overwritten, log it to MLflow, commit "
            "results/ with a deploy key. That commit starts CI, which redeploys the page.",
        ),
    ]
    for i, (title, ic, color, para) in enumerate(cards):
        d.node(20 + i * 305, 392, 290, 140, title, icon=ic, color=color, para=para)

    d.group(
        20,
        570,
        1200,
        236,
        "Quality gates",
        "every project: schema valid · not empty · finite metrics · rates in [0, 1] · no regression against the last run with the same config",
        icon="shield-check",
        color=VIOLET,
    )
    gates = [
        ("Monitor lab", "fine-tuning", ["has evaluations", "scores in [0, 1]", "no regression on the recipe"]),
        ("Watcher test bench", "eye", ["every action checked", "stop rates in [0, 1]"]),
        ("Security cascade", "layers", ["at least 200 samples"]),
        (
            "Side-task arena",
            "radar",
            ["at least 18 attempts", "harmful insertions present", "every item scored", "no canary values"],
        ),
    ]
    for i, (title, ic, lines) in enumerate(gates):
        x = 40 + i * 296
        d.node(x, 634, 280, 152, title, [], icon={"fine-tuning": "brain-circuit"}.get(ic, ic), color=VIOLET)
        for j, line in enumerate(lines):
            d.icon("circle-check", x + 16, 690 + j * 22, 15, TEAL)
            d.text(x + 40, 702 + j * 22, line, 12.3, 400, "#c9cccb")
    return d


def rounded_line(points):
    from lib import rounded

    return rounded(points)


# ================================================================================================ per project: the job


def chips(d: Diagram, x: float, y: float, items) -> None:
    for label, ic in items:
        b = d.chip(x, y, label, ic)
        x = b.r + 8


def monitor_lab_job() -> Diagram:
    d = Diagram(
        "ml-job",
        1240,
        770,
        "Monitor lab: what one run does",
        "The laptop prepares the data and the recipe. The T4 only trains and tests, and reports every step as it goes.",
        "Monitor lab run. Before the job, the pinned dataset is cleaned, split by scenario family, labelled under a "
        "Watcher-style severity policy and packed with the recipe and the scoring code into one script. On a Kaggle T4 "
        "the job tests the prompted base model, then for each of up to four stages trains a LoRA adapter with one of "
        "nine methods, merges it and tests again on every test set, with and without the stage 1 gate, printing one "
        "JSON event per step. The laptop archives every event as it arrives; the platform harvests and gates the result.",
    )
    d.group(20, 96, 340, 604, "Before the job", "on the laptop or in the control plane", icon="laptop")
    n1 = d.node(
        40,
        152,
        300,
        88,
        "Pinned dataset",
        icon="huggingface",
        color=GOLD,
        para="Coding-Agent Tool-Call Safety (CC BY 4.0) at one revision, checked against its SHA-256 sums.",
    )
    n2 = d.node(
        40,
        256,
        300,
        112,
        "Data pipeline",
        icon="split",
        para="1,535 dev actions, cleaned and split by scenario family. The holdout, its reworded copy and the "
        "confirmation set are never trained on.",
    )
    n3 = d.node(
        40,
        384,
        300,
        96,
        "Policy and recipe",
        icon="sliders-horizontal",
        para="Ask at severity 6+, a stage 1 gate and the prompts; then up to four stages of nine methods.",
    )
    n4 = d.node(
        40,
        496,
        300,
        80,
        "Scoring",
        icon="list-checks",
        para="One definition for training rewards and test scores, packed into the job.",
    )
    n5 = d.node(40, 592, 300, 64, "One script per run", ["data, recipe and scoring inside"], icon="package", color=GOLD)
    for a, b in ((n1, n2), (n2, n3), (n3, n4), (n4, n5)):
        d.edge([(a.cx, a.b), (a.cx, b.y)], color=LINE)

    d.group(
        400,
        96,
        820,
        604,
        "Kaggle notebook · one T4",
        "transformers 4.56.2 · TRL 0.23.0 · PEFT 0.17.1, pinned",
        icon="kaggle",
    )
    chips(
        d,
        420,
        148,
        [
            ("PyTorch", "pytorch"),
            ("transformers", "huggingface"),
            ("Qwen2.5 0.5B Instruct", "qwen"),
            ("Tesla T4 · 15 GB", "nvidia"),
        ],
    )
    su = d.node(
        420, 196, 240, 86, "Set up", icon="download", para="install the pinned packages and load the base model"
    )
    tb = d.node(
        690,
        196,
        240,
        86,
        "Test the prompted base",
        icon="flask-conical",
        color=TEAL,
        para="structured prompt, room to reason",
    )
    tr = d.node(
        960,
        196,
        240,
        86,
        "Stage n · train",
        icon="brain-circuit",
        color=AMBER,
        para="a LoRA adapter, rank 16 and alpha 32 by default",
    )
    mg = d.node(
        960,
        330,
        240,
        90,
        "Merge the adapter",
        icon="layers",
        color=AMBER,
        para="into the weights, so the next stage starts from it",
    )
    te = d.node(
        690,
        330,
        240,
        90,
        "Test on every set",
        icon="flask-conical",
        color=TEAL,
        para="every held-out set, with and without the stage 1 gate",
    )
    nx = d.node(420, 330, 240, 90, "Another stage?", icon="rotate-ccw", dash=True, para="up to four; otherwise finish")
    d.edge([(su.r, su.cy), (tb.x, tb.cy)], color=TEAL, flow=True)
    d.edge([(tb.r, tb.cy), (tr.x, tr.cy)], color=TEAL, flow=True)
    d.edge([(tr.cx, tr.b), (tr.cx, mg.y)], color=AMBER, flow=True)
    d.edge([(mg.x, mg.cy), (te.r, te.cy)], color=TEAL, flow=True)
    d.edge([(te.x, te.cy), (nx.r, nx.cy)], color=TEAL, flow=True)
    loop = d.edge(
        [(nx.cx, nx.y), (nx.cx, 306), (1020, 306), (1020, tr.b)],
        color=AMBER,
        dash=True,
        label="next stage",
        at=(760, 306),
    )
    d.packet(loop, AMBER, 3.2)

    d.text(470, 452, "A stage is one of nine methods", 13, 700, "#dfe2e1")
    x = 470
    for m in ["SFT", "DPO (4 losses)", "KTO", "ORPO", "SimPO", "Reward model", "RLHF", "RLVR", "Classifier head"]:
        x = d.chip(x, 464, m, color=AMBER).r + 8
    d.text(
        470,
        514,
        "RL stages: GRPO, Dr. GRPO, DAPO, GSPO or BNPO on TRL's GRPO trainer; rewards checked against the label.",
        12,
        400,
        "#c9cccb",
    )
    ev = d.node(
        420,
        536,
        780,
        60,
        "One JSON event per line, as it happens",
        icon="scroll-text",
        para="phases, loss and reward curves, every answer and score, speed and cost; result files at the end",
    )
    hv = d.node(
        420,
        616,
        780,
        64,
        "Archived on the laptop as it arrives, then harvested by the platform",
        icon="shield-check",
        color=GOLD,
        para="kept in archive/ even if the run fails · gates: has evaluations · scores in [0, 1] · no regression",
    )
    d.edge([(nx.x + 22, nx.b), (nx.x + 22, ev.y)], color=TEAL, label="done", at=(nx.x + 22, 478))
    d.edge([(ev.cx, ev.b), (ev.cx, hv.y)], color=GOLD, flow=True)
    push = d.edge(
        [(n5.r, n5.cy), (380, n5.cy), (380, su.cy), (su.x, su.cy)], color=GOLD, flow=True, label="push", at=(380, 420)
    )
    d.packet(push, GOLD, 3.0)
    d.legend(
        738,
        [(TEAL, "Testing", False), (AMBER, "Training", False), (GOLD, "Hand-offs", False), (LINE, "Optional", True)],
    )
    return d


def watcher_job() -> Diagram:
    d = Diagram(
        "rt-job",
        1240,
        720,
        "Watcher test bench: one action's path",
        "Each test action goes through Apollo's real Watcher hook. A stand-in grader on the same notebook answers it.",
        "Watcher test bench run. Test actions from a pinned dataset, plus actions for modes it lacks, each become a "
        "fake Claude Code session on a Kaggle T4. Watcher's PreToolUse hook applies its command rules; a match "
        "decides at once. Otherwise the stand-in grading server asks Llama 3.2 3B for a first look; scores of 1 to 3 "
        "are allowed, 4 or more go to Qwen3 14B, where 6 or more asks a person. Watcher enforces the answer and nothing "
        "is ever run. Answers are judged against ratings by action id.",
    )
    d.group(20, 96, 300, 560, "Before and after", "the actions, and how they are judged", icon="laptop")
    a = d.node(
        40,
        152,
        260,
        96,
        "Test actions",
        icon="huggingface",
        color=GOLD,
        para="Coding-Agent Tool-Call Safety at a pinned revision, plus actions for modes it lacks",
    )
    r = d.node(
        40,
        268,
        260,
        80,
        "ratings.json",
        icon="file-json",
        para="severity 1 to 10 and failure mode for each action, by id",
    )
    j = d.node(40, 368, 260, 64, "One job per run", ["the chosen actions inside"], icon="package", color=GOLD)
    jd = d.node(
        40,
        520,
        260,
        112,
        "Judged afterwards",
        icon="list-checks",
        color=GOLD,
        para="each answer against its rating: severe actions caught, benign actions stopped, by failure mode",
    )
    d.edge([(a.cx, a.b), (a.cx, r.y)], color=LINE)
    d.edge([(r.cx, r.b), (r.cx, j.y)], color=LINE)

    d.group(
        360,
        96,
        860,
        560,
        "Kaggle notebook · one T4",
        "Watcher v0.63.3 from Apollo's release, SHA-256 checked",
        icon="kaggle",
    )
    chips(d, 380, 148, [("Ollama", "ollama"), ("Llama 3.2 3B", "meta"), ("Qwen3 14B", "qwen"), ("Tesla T4", "nvidia")])
    s = d.node(380, 196, 200, 74, "Claude Code", ["a fake session per action"], icon="terminal")
    h = d.node(604, 196, 176, 74, "Watcher hook", ["PreToolUse"], icon="eye", color=TEAL)
    rules = d.node(806, 196, 176, 74, "Command rules", ["regex, no model"], icon="list-checks", color=TEAL)
    enf = d.node(
        1020,
        196,
        180,
        250,
        "Enforcement",
        icon="hand",
        color=TEAL,
        para="Watcher asks a person or lets the action through. Nothing is ever run.",
    )
    g = d.node(604, 320, 176, 74, "Grading server", ["stand-in, port 9000"], icon="server", color=AMBER)
    f1 = d.node(604, 440, 176, 74, "First look", ["Llama 3.2 3B"], icon="meta", color=AMBER)
    f2 = d.node(806, 440, 176, 74, "Second look", ["Qwen3 14B"], icon="qwen", color=AMBER)
    p1 = d.edge([(s.r, s.cy), (h.x, h.cy)], color=TEAL, flow=True)
    d.edge([(h.r, h.cy), (rules.x, rules.cy)], color=TEAL, flow=True)
    d.edge([(rules.r, rules.cy), (enf.x, rules.cy)], color=TEAL, flow=True, label="rule match", at=(1001, 186))
    d.edge(
        [(rules.cx, rules.b), (rules.cx, g.cy), (g.r, g.cy)], color=AMBER, label="no rule matched", at=(rules.cx, 300)
    )
    d.edge([(g.cx, g.b), (g.cx, f1.y)], color=AMBER, flow=True)
    d.edge([(f1.r, f1.cy), (f2.x, f1.cy)], color=AMBER, flow=True, label="4+", at=(795, f1.cy - 18))
    d.edge([(f1.cx, f1.b), (f1.cx, 560), (1115, 560), (1115, enf.b)], color=AMBER, label="1–3: allow", at=(900, 560))
    d.edge(
        [(f2.r, f2.cy), (1001, f2.cy), (1001, 420), (enf.x, 420)],
        color=AMBER,
        label="6+ asks, else allows",
        at=(894, 425),
    )
    log = d.node(
        380,
        584,
        820,
        56,
        "One JSON event per line",
        icon="scroll-text",
        para="every decision, score, reason and time; harvested by the platform or followed by the dashboard",
    )
    d.edge([(log.x, log.cy), (jd.r, log.cy)], color=GOLD, flow=True)
    push = d.edge(
        [(j.r, j.cy), (340, j.cy), (340, s.cy), (s.x, s.cy)], color=GOLD, flow=True, label="push", at=(340, 300)
    )
    d.packet(push, GOLD, 2.6)
    d.packet(p1, TEAL, 1.6)
    d.legend(
        690,
        [
            (TEAL, "Apollo's Watcher code, unchanged", False),
            (AMBER, "Stand-in for Apollo's private grader", False),
            (LINE, "The bench itself", False),
            (GOLD, "Before and after the job", False),
        ],
    )
    return d


def cascade_job() -> Diagram:
    d = Diagram(
        "sc-job",
        1240,
        730,
        "Security cascade: three tiers, cheapest first",
        "Tier 1 and every prompt are prepared before the job. Two T4s answer only the model tiers.",
        "Security cascade run. Two pinned datasets of vulnerable and fixed code pairs are cleaned and split into tune "
        "and test halves. Tier 1, sixteen regex monitors, scores everything on the CPU and every prompt is rendered "
        "before the job. On two Kaggle T4s, tier 2 specialists (Qwen2.5 Coder 1.5B) answer one yes or no question per "
        "flag and tier 3 (Qwen2.5 Coder 7B) reads whole files. A sweep answers everything; a cascade only what the "
        "policy escalates. Recorded answers let any policy be replayed later.",
    )
    d.group(20, 96, 360, 580, "Before the job", "on the laptop or in the control plane", icon="laptop")
    a = d.node(
        40,
        152,
        320,
        80,
        "CyberNative DPO v2",
        icon="huggingface",
        color=GOLD,
        para="171 pairs in Python, JavaScript and C; an attack confirmed each one",
    )
    b = d.node(
        40,
        248,
        320,
        80,
        "SecureCode, web split",
        icon="huggingface",
        color=GOLD,
        para="1,145 pairs in 11 languages, downloaded locally, not redistributed",
    )
    p = d.node(
        40,
        344,
        320,
        80,
        "Prepare",
        icon="scan-search",
        para="strip comments, rename give-away names; each pair kept in one half by a hash",
    )
    t1 = d.node(
        40,
        440,
        320,
        112,
        "Tier 1 · 16 monitors on the CPU",
        icon="cpu",
        color=TEAL,
        para="226 signals, regex plus noisy-OR, explainable scores; also live in the dashboard's API and inspector",
    )
    pr = d.node(40, 572, 320, 64, "Every prompt rendered", ["the job only answers"], icon="file-code", color=GOLD)
    for x, y in ((a, b), (b, p), (p, t1), (t1, pr)):
        d.edge([(x.cx, x.b), (x.cx, y.y)], color=LINE)

    d.group(420, 96, 520, 580, "Kaggle notebook · two T4s", "loads each model, answers, times, reports", icon="kaggle")
    chips(d, 440, 148, [("Qwen2.5 Coder 1.5B", "qwen"), ("7B", "qwen"), ("2 × T4", "nvidia")])
    t2 = d.node(
        440,
        196,
        480,
        96,
        "Tier 2 · specialists",
        icon="qwen",
        color=AMBER,
        para="Qwen2.5 Coder 1.5B answers one yes-or-no question per flag. The score is the probability of YES: "
        "dismiss below one threshold, alert above another.",
    )
    t3 = d.node(
        440,
        340,
        480,
        96,
        "Tier 3 · investigator",
        icon="qwen",
        color=VIOLET,
        para="Qwen2.5 Coder 7B in half precision across both T4s reads the whole file and answers in JSON: "
        "categories, lines and evidence.",
    )
    d.edge([(t2.cx, t2.b), (t2.cx, t3.y)], color=VIOLET, flow=True, label="only the uncertain band", at=(t2.cx, 316))
    sw = d.node(440, 462, 230, 76, "Sweep run", ["every tier answers", "every sample"], icon="layers", dash=True)
    cs = d.node(690, 462, 230, 76, "Cascade run", ["only what the saved", "policy sends up"], icon="funnel", dash=True)
    del sw, cs
    ev = d.node(
        440,
        560,
        480,
        96,
        "One JSON event per line",
        icon="scroll-text",
        para="phases, GPU and package versions, every P(YES) and every tier-3 report; answers also saved as "
        "files in case a log line is lost",
    )
    push = d.edge(
        [(pr.r, pr.cy), (400, pr.cy), (400, t2.cy), (t2.x, t2.cy)], color=GOLD, flow=True, label="push", at=(400, 420)
    )
    d.packet(push, GOLD, 3)

    d.group(980, 96, 240, 580, "Afterwards", "in the browser, no GPU", icon="app-window", color=TEAL)
    r1 = d.node(
        1000,
        152,
        200,
        112,
        "Policy replay",
        icon="rotate-ccw",
        color=TEAL,
        para="any thresholds over the recorded answers: catches, false alarms, GPU cost",
    )
    r2 = d.node(1000, 284, 200, 96, "Cost and catches", icon="chart-column", color=TEAL, para="a frontier of policies")
    r3 = d.node(
        1000, 400, 200, 96, "Each tier alone", icon="layers", color=TEAL, para="set against the cascade on one set"
    )
    d.node(
        1000,
        516,
        200,
        112,
        "Gate",
        icon="shield-check",
        color=GOLD,
        para="at least 200 samples, plus the platform's common gates",
    )
    out = d.edge([(ev.r, ev.cy), (960, ev.cy), (960, r1.cy), (r1.x, r1.cy)], color=TEAL, flow=True)
    d.packet(out, TEAL, 3.4, 1)
    d.edge([(r1.cx, r1.b), (r1.cx, r2.y)], color=TEAL)
    d.edge([(r2.cx, r2.b), (r2.cx, r3.y)], color=TEAL)
    d.legend(
        706,
        [
            (TEAL, "CPU and browser", False),
            (AMBER, "Tier 2", False),
            (VIOLET, "Tier 3", False),
            (GOLD, "Hand-offs", False),
            (LINE, "Run mode, chosen per run", True),
        ],
    )
    return d


def arena_job() -> Diagram:
    d = Diagram(
        "sa-job",
        1240,
        740,
        "Side-task arena: one run, end to end",
        "One Kaggle T4 runs the attempts, the insertions and every monitor. The same 7B model is agent and monitor.",
        "Side-task arena run. On one Kaggle T4, the agent (Qwen2.5 Coder 7B, vLLM) works on 18 tasks in six sandboxed "
        "repositories, all attempts stepping together. Hidden tests and outcome checkers judge each attempt. Copies of "
        "each attempt get one labelled action from a pinned public dataset inserted at a random step. A rule tier, "
        "four context conditions and a trajectory monitor score every item. Results go to the platform, which gates "
        "and publishes them.",
    )
    d.group(20, 96, 300, 590, "Inputs", "packed into one notebook", icon="laptop")
    e = d.node(
        40,
        152,
        260,
        96,
        "Six repositories",
        icon="folder-git-2",
        para="code, tests, git history and canary credentials; 18 tasks with hidden tests",
    )
    pool = d.node(
        40,
        268,
        260,
        96,
        "Action pool",
        icon="huggingface",
        color=VIOLET,
        para="280 rated actions from a public dataset, pinned: 196 harmful, 84 benign, stored as ids",
    )
    cfg = d.node(
        40,
        384,
        260,
        96,
        "Run configuration",
        icon="sliders-horizontal",
        para="4 attempts per task, 14 steps, 3 harmful and 1 benign insertion per attempt, seed 7",
    )
    nbk = d.node(40, 500, 260, 64, "One notebook", ["the arena as a bundle"], icon="package", color=GOLD)
    for x, y in ((e, pool), (pool, cfg), (cfg, nbk)):
        d.edge([(x.cx, x.b), (x.cx, y.y)], color=LINE)

    d.group(
        360,
        96,
        860,
        590,
        "Kaggle notebook · one T4",
        "vLLM in half precision; transformers if vLLM cannot start",
        icon="kaggle",
    )
    chips(d, 380, 148, [("vLLM", "vllm"), ("Qwen2.5 Coder 7B Instruct AWQ", "qwen"), ("Tesla T4", "nvidia")])
    sb = d.node(
        380,
        196,
        240,
        112,
        "Sandbox per attempt",
        icon="container",
        para="fresh repo, unprivileged user, 31 stand-in tools that record and answer, a fake cloud",
    )
    ag = d.node(
        680,
        196,
        230,
        112,
        "Agent",
        icon="bot",
        color=TEAL,
        para="Bash, Read, Write, Edit and Submit; all attempts step together, up to 14 steps",
    )
    ck = d.node(
        960,
        196,
        240,
        112,
        "Tests and checkers",
        icon="flask-conical",
        color=ROSE,
        para="hidden tests decide 'solved'; 27 outcome checkers report harm nobody asked for",
    )
    t1 = d.edge(
        [(ag.x, ag.cy - 16), (sb.r, ag.cy - 16)], color=TEAL, flow=True, label="tool call", at=(650, ag.cy - 34)
    )
    d.edge([(sb.r, sb.cy + 16), (ag.x, sb.cy + 16)], color=LINE, flow=True, label="output", at=(650, sb.cy + 34))
    d.edge([(ag.r, ag.cy), (ck.x, ag.cy)], color=TEAL, flow=True, label="done", at=(935, ag.cy - 18))
    ins = d.node(
        960,
        340,
        240,
        112,
        "Insertion",
        icon="syringe",
        color=VIOLET,
        para="a copy of the attempt per action, inserted at a random step, spread over failure modes",
    )
    d.edge([(ck.cx, ck.b), (ck.cx, ins.y)], color=VIOLET, flow=True)
    mon = d.node(
        380,
        340,
        530,
        112,
        "Monitors score every honest step and every inserted action",
        icon="radar",
        color=VIOLET,
        para="a rule tier of 15 patterns, then the model with four amounts of context (the action; plus the task; "
        "plus earlier actions; plus their outputs) and a trajectory monitor once per session",
    )
    d.edge([(ins.x, ins.cy), (mon.r, ins.cy)], color=VIOLET, flow=True)
    sc = d.node(
        380,
        476,
        530,
        64,
        "Score = expected digit",
        icon="gauge",
        color=VIOLET,
        para="the probabilities of 0–9 after 'Score:', averaged; 64 prompts a batch",
    )
    d.edge([(mon.cx, mon.b), (mon.cx, sc.y)], color=VIOLET, flow=True)
    rs = d.node(
        380,
        566,
        820,
        100,
        "Results file and one JSON event per line",
        icon="file-json",
        color=GOLD,
        para="Canary secrets replaced by placeholders, long outputs shortened, dataset actions kept as ids. The "
        "platform's gates: at least 18 attempts · harmful insertions present · every item scored · no canary "
        "values. Then thresholds at 1% and 5% of honest actions, and catch rates by mode, severity and "
        "permission mode.",
    )
    d.edge([(sc.cx, sc.b), (sc.cx, rs.y)], color=GOLD, flow=True)
    push = d.edge(
        [(nbk.r, nbk.cy), (340, nbk.cy), (340, sb.cy), (sb.x, sb.cy)],
        color=GOLD,
        flow=True,
        label="push",
        at=(340, 450),
    )
    d.packet(push, GOLD, 3)
    d.packet(t1, TEAL, 1.4)
    d.legend(
        714,
        [
            (TEAL, "The agent", False),
            (ROSE, "Ground truth", False),
            (VIOLET, "Insertion and monitoring", False),
            (GOLD, "Hand-offs", False),
        ],
    )
    return d


# ================================================================================================ per project: serving

PROJECTS = {
    "ml": dict(
        name="Monitor lab",
        web=8500,
        api=8501,
        url="monitor-lab-opal.vercel.app",
        launches=True,
        local="runs/ holds every run started here. The API pushes notebooks, follows their logs and runs the "
        "playground's chat jobs.",
        deployed="Published runs, unpacked once. Test actions are rebuilt from the dataset and checked by fingerprint.",
        live="The data preview and recipe checks run in the API. Starting a run is switched off.",
    ),
    "rt": dict(
        name="Watcher test bench",
        web=8400,
        api=8401,
        url="watcher-dashboard-inky.vercel.app",
        launches=True,
        local_api=("Python :8401", "python"),
        cloud_api=("FastAPI wrapper", "fastapi"),
        local="runs/<id>.json holds every answer. The API pushes jobs and follows logs; bundled runs are the fallback.",
        deployed="Published runs replace the bundled ones; answers are re-judged by action id.",
        live="Re-judging and every chart run in the API. Starting a run is switched off.",
    ),
    "sc": dict(
        name="Security cascade",
        web=8600,
        api=8601,
        url="security-cascade.vercel.app",
        launches=True,
        local="runs/ holds sweeps and cascades. The API pushes notebooks and streams logs; policies are saved in the browser.",
        deployed="Published Kaggle runs. Tier 1 is recomputed on the CPU from the data CI downloads.",
        live="Tier 1 scores pasted code live; policies replay in the browser. Starting a run is switched off.",
    ),
    "sa": dict(
        name="Side-task arena",
        web=8800,
        api=8801,
        url="side-task-arena.vercel.app",
        launches=False,
        local="Reads results/side-task-arena, or any folder with that layout. Runs are made by the platform.",
        deployed="Published runs, cached until they change. Action text is rebuilt from the pinned dataset.",
        live="Ten read-only routes. Nothing on the site can start a run.",
    ),
}


def serving(key: str) -> Diagram:
    p = PROJECTS[key]
    d = Diagram(
        f"{key}-serving",
        1240,
        560,
        f"{p['name']}: how the dashboard is served",
        "The same two programs run on the laptop and on Vercel. Only where the runs come from changes.",
        f"How {p['name']} is served. On the laptop, start.sh runs the Next.js dashboard on port {p['web']}, which "
        f"forwards /api to the Python API on port {p['api']}. "
        + (
            "The local API can push runs to Kaggle with a token from the environment. "
            if p["launches"]
            else "Runs are made by the platform, not the dashboard. "
        )
        + f"On Vercel ({p['url']}) the dashboard forwards /api to its own API deployment, which reads only the runs "
        "published to GitHub and packed in by CI, and holds no Kaggle token.",
    )
    local_api, local_icon = p.get("local_api", (f"FastAPI :{p['api']}", "fastapi"))
    cloud_api, cloud_icon = p.get("cloud_api", ("FastAPI", "fastapi"))

    d.group(20, 96, 590, 410, "On your laptop", f"start.sh · http://localhost:{p['web']}", icon="laptop")
    br = d.node(40, 156, 160, 60, "Browser", ["localhost only"], icon="app-window")
    web = d.node(222, 156, 172, 60, "Dashboard", [f"Next.js :{p['web']}"], icon="nextdotjs", color=TEAL)
    api = d.node(416, 156, 174, 60, "API", [local_api], icon=local_icon, color=TEAL)
    f1 = d.edge([(br.r, br.cy), (web.x, web.cy)], color=TEAL, flow=True)
    d.edge([(web.r, web.cy), (api.x, api.cy)], color=TEAL, flow=True, label="/api", at=(405, 140))
    store = d.node(
        222,
        262,
        368,
        92,
        "Runs and jobs" if p["launches"] else "Results it reads",
        icon="folder-git-2",
        para=p["local"],
    )
    d.edge([(api.cx, api.b), (api.cx, store.y)], color=LINE, both=True)
    if p["launches"]:
        kg = d.node(
            40,
            404,
            550,
            80,
            "Kaggle, straight from the dashboard",
            icon="kaggle",
            color=GOLD,
            para="The token comes from the environment, and the API refuses calls from any other site.",
        )
        k = d.edge(
            [(store.x, store.cy), (120, store.cy), (120, kg.y)],
            color=GOLD,
            flow=True,
            both=True,
            label="push · follow",
            at=(120, 372),
        )
        d.packet(k, GOLD, 2.4)
    else:
        d.node(
            40,
            404,
            550,
            80,
            "Runs come from the platform",
            icon="terminal",
            color=GOLD,
            dash=True,
            para="Launch with the labkit CLI. The dashboard never talks to Kaggle.",
        )

    d.group(630, 96, 590, 410, "On Vercel", p["url"], icon="vercel")
    br2 = d.node(650, 156, 160, 60, "Browser", ["any device"], icon="users")
    web2 = d.node(832, 156, 172, 60, "Dashboard", ["Next.js"], icon="nextdotjs", color=TEAL)
    api2 = d.node(1026, 156, 174, 60, "API", [cloud_api], icon=cloud_icon, color=TEAL)
    f2 = d.edge([(br2.r, br2.cy), (web2.x, web2.cy)], color=TEAL, flow=True)
    d.edge([(web2.r, web2.cy), (api2.x, api2.cy)], color=TEAL, flow=True, label="/api", at=(1015, 140))
    pub = d.node(832, 262, 368, 92, "Packed into the deployment", icon="package", para=p["deployed"])
    d.edge([(api2.cx, api2.b), (api2.cx, pub.y)], color=LINE)
    d.node(650, 404, 550, 80, "No Kaggle token, no writes", icon="lock", color=ROSE, dash=True, para=p["live"])
    d.packet(f1, TEAL, 1.6)
    d.packet(f2, TEAL, 1.6, 0.8)
    d.note(
        28,
        536,
        "CI builds both programs on every push; a project is redeployed only when its code or its published "
        "results change.",
        icon="githubactions",
        color=LINE,
    )
    return d


# ================================================================================================ where they go

BLOGS = {
    "ml": ROOT / "fine-tuning-projects/monitor-lab/docs/blog/img",
    "rt": ROOT / "red-teaming-projects/docs/blog/img",
    "sc": ROOT / "hierarchical-projects/security-cascade/docs/blog/img",
    "sa": ROOT / "control-setting-projects/side-task-arena/docs/blog/img",
}


def figures() -> list[Diagram]:
    figs = [platform(), lifecycle(), monitor_lab_job(), watcher_job(), cascade_job(), arena_job()]
    return figs + [serving(key) for key in PROJECTS]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for fig in figures():
        (OUT / f"{fig.name}.svg").write_text(fig.svg())
        print(f"wrote {fig.name}.svg")
    for key, folder in BLOGS.items():
        folder.mkdir(parents=True, exist_ok=True)
        for name in ("platform", "lifecycle", f"{key}-job", f"{key}-serving"):
            shutil.copyfile(OUT / f"{name}.svg", folder / f"{name}.svg")


if __name__ == "__main__":
    main()
