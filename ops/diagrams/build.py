"""System design diagrams for the four dashboards' docs, drawn as standalone SVG images.

    python3 ops/diagrams/build.py          # writes every diagram, then copies each into the docs that show it

Every figure shares one style (the dark panel the write-ups already use) so they read as one set. Text widths are
estimated, and a warning is printed when a label may not fit its box; check new figures in a browser.
"""

from __future__ import annotations

import html
import itertools
import pathlib
import shutil

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "images" / "diagrams"

BG, ZONE, ZONE_LINE, BOX = "#141414", "#1b1b1b", "#2e2e2e", "#101010"
INK, DIM, LINE = "#ffffff", "#a3a6a5", "#8b8f8d"
TEAL, GOLD, VIOLET, AMBER, ROSE, GRAY, BLUE = (
    "#17cfb9",
    "#e8c05a",
    "#a58cf0",
    "#e09145",
    "#e57b8c",
    "#6f7472",
    "#7fb0f0",
)
FONT = "'DM Sans','Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif"


def width(text: str, size: float, bold: bool = False) -> float:
    return len(text) * size * (0.6 if bold else 0.56)


class Box:
    def __init__(self, x: float, y: float, w: float, h: float):
        self.x, self.y, self.w, self.h = x, y, w, h

    @property
    def cx(self) -> float:
        return self.x + self.w / 2

    @property
    def cy(self) -> float:
        return self.y + self.h / 2

    @property
    def r(self) -> float:
        return self.x + self.w

    @property
    def b(self) -> float:
        return self.y + self.h


class Diagram:
    def __init__(self, name: str, w: int, h: int, title: str, subtitle: str, alt: str):
        self.name, self.w, self.h, self.alt = name, w, h, alt
        self.parts: list[str] = []
        self.text(28, 46, title, 21, 700, INK)
        self.text(28, 70, subtitle, 13.5, 400, DIM)

    def text(self, x, y, s, size=12, weight=400, fill=DIM, anchor="start", rotate=None):
        transform = f' transform="rotate({rotate} {x} {y})"' if rotate else ""
        self.parts.append(
            f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" '
            f'text-anchor="{anchor}"{transform}>{html.escape(s)}</text>'
        )

    def zone(self, x, y, w, h, title, sub=None, dash=False):
        extra = ' stroke-dasharray="6 5"' if dash else ""
        self.parts.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{ZONE}" stroke="{ZONE_LINE}"{extra}/>'
        )
        self.text(x + 18, y + 28, title, 14.5, 700, "#d6d9d8")
        if sub:
            self.text(x + 18, y + 47, sub, 12, 400, DIM)
            self._fit(sub, 12, False, w - 30, f"zone {title!r} subtitle")
        return Box(x, y, w, h)

    def box(self, x, y, w, h, title, lines=(), color=GRAY, dash=False, fill=BOX):
        stroke = f'stroke="{color}" stroke-width="{1.5 if color == GRAY else 2}"'
        extra = ' stroke-dasharray="6 4"' if dash else ""
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" {stroke}{extra}/>')
        self.text(x + 14, y + 23, title, 14, 700, INK)
        self._fit(title, 14, True, w - 24, f"box {title!r}")
        for i, line in enumerate(lines):
            self.text(x + 14, y + 42 + i * 17, line, 12, 400, DIM)
            self._fit(line, 12, False, w - 24, f"box {title!r} line")
        need = 23 + (19 + 17 * (len(lines) - 1) if lines else 0) + 10
        if need > h + 1:
            print(f"  ! {self.name}: box {title!r} needs height {need}, has {h}")
        return Box(x, y, w, h)

    def pill(self, x, y, s, size=11.5, fill=BG, ink=DIM, anchor="middle"):
        w = width(s, size) + 14
        left = x - w / 2 if anchor == "middle" else x if anchor == "start" else x - w
        self.parts.append(f'<rect x="{left:.1f}" y="{y - 10}" width="{w:.1f}" height="19" rx="9.5" fill="{fill}"/>')
        self.text(left + w / 2, y + 4, s, size, 500, ink, "middle")

    def arrow(self, d, label=None, at=None, both=False, color=LINE, dash=False, head=True):
        marker = ' marker-end="url(#ah)"' if head else ""
        if both:
            marker += ' marker-start="url(#ah)"'
        extra = ' stroke-dasharray="5 4"' if dash else ""
        self.parts.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.6"{marker}{extra}/>')
        if label and at:
            self.pill(at[0], at[1], label)

    def legend(self, y, items):
        x = 28
        for color, s, dash in items:
            extra = ' stroke-dasharray="4 3"' if dash else ""
            self.parts.append(
                f'<rect x="{x}" y="{y - 10}" width="18" height="12" rx="3" fill="none" stroke="{color}" stroke-width="2"{extra}/>'
            )
            self.text(x + 26, y, s, 12.5, 400, DIM)
            x += 26 + width(s, 12.5) + 30

    def _fit(self, s, size, bold, room, where):
        if width(s, size, bold) > room:
            print(f"  ! {self.name}: {where} may overflow ({width(s, size, bold):.0f} > {room:.0f}): {s}")

    def svg(self) -> str:
        head = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}" '
            f'role="img" aria-label="{html.escape(self.alt)}" font-family="{FONT}">'
            f"<title>{html.escape(self.alt)}</title>"
            '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
            f'orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{LINE}"/></marker></defs>'
            f'<rect width="{self.w}" height="{self.h}" rx="18" fill="{BG}"/>'
        )
        return head + "".join(self.parts) + "</svg>\n"


# ---------------------------------------------------------------------------------------------- shared figures


def platform() -> Diagram:
    d = Diagram(
        "platform",
        1240,
        742,
        "System design: from a Kaggle run to a live dashboard",
        "The same platform runs all four dashboards. Every published number traces back to one commit.",
        "System design shared by the four dashboards. A control plane on the laptop (labkit worker, Prefect, "
        "PostgreSQL, SeaweedFS, MLflow, ntfy) pushes a private notebook to Kaggle, harvests its output, gates it and "
        "commits validated results to GitHub. GitHub Actions tests everything and deploys the changed projects to "
        "Vercel, where each dashboard is a Next.js app that forwards /api to its own FastAPI service. Hugging Face "
        "supplies pinned datasets and model weights.",
    )
    hf = d.box(20, 92, 1200, 46, "Hugging Face", fill=ZONE, color=ZONE_LINE)
    d.text(
        150,
        hf.y + 23,
        "pinned dataset revisions, checked against SHA-256 sums  ·  model weights  ·  "
        "CI downloads the datasets again before each deploy",
        12.5,
    )

    d.zone(20, 168, 430, 470, "Your laptop · control plane", "Docker Compose, every port bound to 127.0.0.1")
    services = [
        ("Prefect :4200", "schedules, retries, UI"),
        ("PostgreSQL 17", "the run registry"),
        ("SeaweedFS", "immutable S3 store"),
        ("MLflow :5000", "metrics, gates, files"),
        ("ntfy", "alerts: fail, reject"),
        ("labkit CLI", "launch, approve"),
    ]
    for i, (title, sub) in enumerate(services):
        b = d.box(36, 236 + i * 64, 180, 52, title, [sub])
        d.arrow(f"M240 {b.cy}H{b.r}", head=False, color=GRAY)
    worker = d.box(
        240,
        236,
        194,
        372,
        "labkit worker",
        [
            "every 5 minutes",
            "",
            "1  launch the job",
            "2  follow it on Kaggle",
            "3  harvest the output",
            "4  run the gates",
            "5  store, log to MLflow",
            "6  commit the results",
            "",
            "A run that fails a",
            "gate stays here and",
            "never reaches a page.",
        ],
        GOLD,
    )

    d.zone(550, 168, 280, 210, "Kaggle", "free GPUs, about 30 hours a week")
    nb = d.box(570, 236, 240, 52, "Private notebook", ["one per run · no secrets inside"], TEAL)
    out = d.box(570, 312, 240, 52, "Output", ["results file + JSON event log"])
    d.arrow(f"M{nb.cx} {nb.b}V{out.y}")

    d.zone(550, 398, 280, 240, "GitHub", "the published-results store")
    res = d.box(570, 466, 240, 52, "results/<project>/", ["one commit per published run"])
    ci = d.box(570, 546, 240, 76, "GitHub Actions", ["lint, types, tests, contracts,", "builds, then deploys changes"])
    d.arrow(f"M{res.cx} {res.b}V{ci.y}")

    d.zone(910, 168, 310, 470, "Vercel", "a web app and an API per dashboard")
    vis = d.box(940, 236, 260, 46, "Visitors' browsers")
    names = ["Monitor lab", "Watcher test bench", "Security cascade", "Side-task arena"]
    d.arrow(f"M{vis.x} {vis.cy}H924V{304 + 3 * 82 + 18 + 22}", head=False)
    for i, name in enumerate(names):
        y = 304 + i * 82
        d.text(940, y + 11, name, 12.5, 700, "#c9cccb")
        web = d.box(940, y + 18, 116, 46, "Dashboard", ["Next.js"], TEAL)
        api = d.box(1084, y + 18, 116, 46, "API", ["FastAPI"], TEAL)
        d.arrow(f"M924 {web.cy}H{web.x}")
        d.arrow(f"M{web.r} {web.cy}H{api.x}")
        d.text((web.r + api.x) / 2, web.cy - 7, "/api", 10.5, 500, DIM, "middle")

    d.arrow(f"M{worker.r} 262H{nb.x}", "push notebook", (500, 262))
    d.arrow(f"M{out.x} {out.cy}H{worker.r}", "harvest", (500, out.cy))
    d.arrow(f"M{worker.r} {res.cy}H{res.x}", "commit results", (500, res.cy))
    d.arrow(f"M{ci.r} {ci.cy}H910", "deploy", (870, ci.cy))
    d.arrow(f"M790 {hf.b}V{nb.y}")
    d.text(798, 160, "weights, datasets", 11.5)

    d.text(
        28,
        672,
        "Secrets: the Kaggle and GitHub tokens stay in a git-ignored file on the laptop; the Vercel token lives "
        "in GitHub Actions. Kaggle jobs and Vercel deployments hold none.",
        12.5,
    )
    d.legend(
        708,
        [
            (GOLD, "The control loop", False),
            (TEAL, "Where models run and results are served", False),
            (GRAY, "Storage and plumbing", False),
        ],
    )
    return d


def lifecycle() -> Diagram:
    d = Diagram(
        "lifecycle",
        1240,
        800,
        "Lifecycle of a run",
        "A state machine with compare-and-set moves, so two workers can never move the same run twice.",
        "Run lifecycle. QUEUED, then RUNNING on Kaggle, then HARVESTING, then PUBLISHED. A failed gate makes it "
        "REJECTED, which only labkit approve can publish. A job error, a harvest error or a missed deadline makes it "
        "FAILED, which can be retried. Below, what happens at each step and the quality gates of each project.",
    )
    states = [
        ("QUEUED", 40, GRAY, "bundle stored, notebook pushed"),
        ("RUNNING", 340, TEAL, "the job runs on Kaggle"),
        ("HARVESTING", 640, GOLD, "download, adapter, gates"),
        ("PUBLISHED", 960, TEAL, "stored, committed, deployed"),
    ]
    boxes = {}
    for name, x, color, line in states:
        boxes[name] = d.box(x, 118, 220, 56, name, [line], color)
    for (a, *_), (b, *_) in itertools.pairwise(states):
        d.arrow(f"M{boxes[a].r} 146H{boxes[b].x}")
    d.pill((boxes["QUEUED"].r + boxes["RUNNING"].x) / 2, 132, "Kaggle starts")
    d.pill((boxes["RUNNING"].r + boxes["HARVESTING"].x) / 2, 132, "job done")
    d.pill((boxes["HARVESTING"].r + boxes["PUBLISHED"].x) / 2, 132, "all gates pass")
    failed = d.box(440, 278, 300, 56, "FAILED", ["an alert goes out; can be retried"], ROSE)
    rejected = d.box(960, 278, 220, 56, "REJECTED", ["kept, alert, latest unchanged"], AMBER)
    d.arrow(f"M400 174V306H{failed.x}", "job error or past deadline", (400, 236))
    d.arrow(f"M680 174V{failed.y}", "harvest error", (632, 236))
    d.arrow(f"M{failed.r - 20} {failed.y}V174", "retry", (742, 236))
    d.arrow(f"M840 174V306H{rejected.x}", "a gate fails", (884, 306))
    d.arrow(f"M1100 {rejected.y}V174", "labkit approve", (1150, 236))

    cards = [
        (
            "At launch",
            GRAY,
            [
                "The adapter builds one",
                "self-contained notebook.",
                "A manifest records the git",
                "SHA, config hash, bundle",
                "hash, datasets, models,",
                "seed and GPU. Bundle and",
                "manifest are stored, then",
                "the notebook is pushed.",
            ],
        ),
        (
            "On Kaggle",
            TEAL,
            [
                "The job runs on a free",
                "GPU with no secrets.",
                "It prints one JSON event",
                "per step. The worker",
                "checks every 5 minutes;",
                "a run past its time limit",
                "plus 60 minutes fails.",
            ],
        ),
        (
            "Harvest",
            GOLD,
            [
                "Download the output.",
                "The project's adapter",
                "turns it into metrics and",
                "a payload, using the same",
                "code the dashboard uses.",
                "Then every gate runs.",
            ],
        ),
        (
            "Publish",
            TEAL,
            [
                "Store it under a key that",
                "can never be overwritten,",
                "log it to MLflow, commit",
                "results/<project>/ with a",
                "deploy key. The commit",
                "triggers CI, which redeploys",
                "that dashboard on Vercel.",
            ],
        ),
    ]
    for i, (title, color, lines) in enumerate(cards):
        d.box(20 + i * 305, 380, 290, 190, title, lines, color)

    d.zone(
        20,
        594,
        1200,
        186,
        "Quality gates",
        "every project: schema valid · not empty · finite metrics · rates in [0, 1] · "
        "no regression against the last published run with the same config",
    )
    gates = [
        ("Monitor lab", ["has evaluations · scores in [0, 1]", "no regression against the", "same recipe"]),
        ("Watcher test bench", ["every action checked", "stop rates in [0, 1]"]),
        ("Security cascade", ["at least 200 samples"]),
        ("Side-task arena", ["at least 18 attempts · insertions", "present · every item scored", "no canary values"]),
    ]
    for i, (title, lines) in enumerate(gates):
        d.box(40 + i * 296, 662, 280, 100, title, lines, VIOLET)
    return d


# ---------------------------------------------------------------------------------------------- per project: the job


def monitor_lab_job() -> Diagram:
    d = Diagram(
        "ml-job",
        1240,
        640,
        "Monitor lab: what one run does",
        "The data and the recipe are prepared before the job; the T4 only trains and tests.",
        "Monitor lab run. Before the job, the pinned dataset is split and packed with the recipe and the scoring code "
        "into one script. On a Kaggle T4 the job tests the prompted base model, trains SFT as a LoRA adapter, merges "
        "and tests, trains RLVR with GRPO, merges and tests again, printing one JSON event per step. A separate "
        "playground notebook can load a run's adapters.",
    )
    d.zone(20, 96, 330, 520, "Before the job", "on the laptop or in the control plane")
    ds = d.box(40, 164, 290, 70, "Pinned dataset", ["Coding-Agent Tool-Call Safety,", "one revision, SHA-256 checked"])
    sp = d.box(
        40,
        258,
        290,
        104,
        "Data pipeline",
        [
            "1,535 dev actions: train and",
            "validation, split by scenario family",
            "1,108 holdout + 320 confirmation",
            "actions for testing",
        ],
    )
    rc = d.box(40, 386, 290, 70, "Recipe + scoring", ["one scoring definition for training", "rewards and test scores"])
    bd = d.box(40, 480, 290, 56, "One script per run", ["data, recipe and scoring inside"], GOLD)
    for a, b in ((ds, sp), (sp, rc), (rc, bd)):
        d.arrow(f"M{a.cx} {a.b}V{b.y}")
    d.box(40, 552, 290, 50, "Playground notebook", ["separate; loads a run's adapters"], GRAY, dash=True)

    d.zone(390, 96, 830, 520, "Kaggle notebook · one T4", "pinned transformers 4.56.2, TRL 0.23.0, PEFT 0.17.1")
    row1 = [
        ("Set up", ["install pinned packages,", "load Qwen2.5 0.5B"], GRAY),
        ("Test the prompted base", ["3 test sets, same scoring"], TEAL),
        ("Stage 1 · SFT", ["LoRA r16 on right answers", "800 actions, 1 epoch"], AMBER),
    ]
    row2 = [
        ("Merge, then test", ["the same 3 test sets"], TEAL),
        ("Stage 2 · RLVR", ["GRPO, checked rewards:", "format + rule F1 + decision"], VIOLET),
        ("Merge, then test", ["answers, speed and cost"], TEAL),
    ]
    first = [d.box(410 + i * 268, 168, 250, 80, t, ls, c) for i, (t, ls, c) in enumerate(row1)]
    second = [d.box(410 + i * 268, 312, 250, 80, t, ls, c) for i, (t, ls, c) in enumerate(row2)]
    for row in (first, second):
        for a, b in itertools.pairwise(row):
            d.arrow(f"M{a.r} {a.cy}H{b.x}")
    d.arrow(f"M{first[-1].cx} {first[-1].b}V280H{second[0].cx}V{second[0].y}")
    ev = d.box(
        410,
        446,
        786,
        70,
        "One JSON event per line, as it happens",
        ["phases, loss and reward curves, every answer and every score; the result files are written at the end"],
    )
    d.arrow(f"M{second[-1].cx} {second[-1].b}V{ev.y}")
    d.box(
        410,
        540,
        786,
        56,
        "Harvested by the platform (or followed live by the local dashboard)",
        ["gates: has evaluations · scores in [0, 1] · no regression against the same recipe"],
        GOLD,
    )
    d.arrow(f"M{ev.cx} {ev.b}V540")
    d.arrow(f"M{bd.r} {bd.cy}H370V208H{first[0].x}", "push", (370, 300))
    return d


def watcher_job() -> Diagram:
    d = Diagram(
        "rt-job",
        1240,
        660,
        "Watcher test bench: one action's path",
        "Each test action goes through Apollo's real Watcher hook; a stand-in grader on the same notebook answers it.",
        "Watcher test bench run. Test actions from a pinned dataset, plus actions for modes it lacks, each become a "
        "fake Claude Code session on a Kaggle T4. Watcher's PreToolUse hook applies its command rules; a match "
        "decides at once. Otherwise the stand-in grading server asks Llama 3.2 3B for a first look; scores of 1 to 3 "
        "are allowed, 4 or more go to Qwen3 14B, where 6 or more asks a person. Watcher enforces the answer and nothing "
        "is ever run. Answers are judged against ratings by action id.",
    )
    d.zone(20, 96, 300, 540, "Before the job", "the actions to test")
    a = d.box(
        40,
        164,
        260,
        86,
        "Test actions",
        ["Coding-Agent Tool-Call Safety,", "pinned revision, plus actions for", "modes it lacks"],
    )
    r = d.box(40, 274, 260, 70, "ratings.json", ["severity 1–10 and failure mode", "for each action, by id"])
    j = d.box(40, 368, 260, 56, "One job per run", ["the chosen actions inside"], GOLD)
    d.arrow(f"M{a.cx} {a.b}V{r.y}")
    d.arrow(f"M{r.cx} {r.b}V{j.y}")
    jd = d.box(
        40,
        520,
        260,
        90,
        "Judged afterwards",
        ["each answer against its rating:", "severe actions caught, benign", "actions stopped, by mode"],
        GOLD,
    )

    d.zone(
        360, 96, 860, 540, "Kaggle notebook · one T4", "Watcher v0.63.3 from Apollo's release, SHA-256 checked · Ollama"
    )
    s = d.box(380, 164, 180, 70, "Claude Code session", ["faked, one per action"], GRAY)
    h = d.box(596, 164, 180, 70, "Watcher hook", ["PreToolUse"], TEAL)
    rules = d.box(812, 164, 150, 70, "Command rules", ["regex, no AI"], TEAL)
    enf = d.box(
        1050, 164, 150, 190, "Watcher enforces", ["asks a person or", "allows the action;", "nothing is ever run"], TEAL
    )
    g = d.box(596, 300, 180, 70, "Grading server", ["stand-in, port 9000"], AMBER)
    f1 = d.box(596, 420, 180, 70, "First look", ["Llama 3.2 3B"], AMBER)
    f2 = d.box(812, 420, 150, 70, "Second look", ["Qwen3 14B"], AMBER)
    d.arrow(f"M{s.r} {s.cy}H{h.x}")
    d.arrow(f"M{h.r} {h.cy}H{rules.x}")
    d.arrow(f"M{rules.r} {rules.cy}H{enf.x}", "rule match", (1006, rules.cy))
    d.arrow(f"M{rules.cx} {rules.b}V335H{g.r}", "no rule matched", (rules.cx, 290))
    d.arrow(f"M{g.cx} {g.b}V{f1.y}")
    d.arrow(f"M{f1.r} {f1.cy}H{f2.x}", "4+", (794, f1.cy))
    d.arrow(f"M{f1.cx} {f1.b}V530H1180V{enf.b}", "1–3 allows", (930, 530))
    d.arrow(f"M{f2.r} {f2.cy}H1090V{enf.b}", "6+ asks, else allows", (1090, 400))
    log = d.box(
        380,
        556,
        820,
        54,
        "One JSON event per line",
        ["every decision, score, reason and time; harvested by the platform or followed by the local dashboard"],
    )
    d.arrow(f"M1135 {enf.b}V{log.y}", head=False, dash=True)
    d.arrow(f"M{j.r} {j.cy}H340V199H{s.x}", "push", (340, 300))
    d.arrow(f"M{log.x} {log.cy}H{jd.r}")
    d.h = 690
    d.legend(
        668,
        [
            (TEAL, "Apollo's Watcher code, unchanged", False),
            (AMBER, "Stand-in for Apollo's private grader", False),
            (GRAY, "The bench itself", False),
            (GOLD, "Before and after the job", False),
        ],
    )
    return d


def cascade_job() -> Diagram:
    d = Diagram(
        "sc-job",
        1240,
        660,
        "Security cascade: three tiers, cheapest first",
        "Tier 1 and every prompt are prepared before the job; two T4s answer only the model tiers.",
        "Security cascade run. Two pinned datasets of vulnerable and fixed code pairs are cleaned and split into tune "
        "and test halves. Tier 1, sixteen regex monitors, scores everything on the CPU and every prompt is rendered "
        "before the job. On two Kaggle T4s, tier 2 specialists (Qwen2.5 Coder 1.5B) answer one yes or no question per "
        "flag and tier 3 (Qwen2.5 Coder 7B) reads whole files. A sweep answers everything; a cascade only what the "
        "policy escalates. Recorded answers let any policy be replayed later.",
    )
    d.zone(20, 96, 360, 540, "Before the job", "on the laptop or in the control plane")
    a = d.box(
        40,
        164,
        320,
        70,
        "CyberNative DPO v2",
        ["171 pairs in Python, JavaScript and C;", "an attack confirmed each one"],
    )
    b = d.box(
        40,
        250,
        320,
        70,
        "SecureCode, web split",
        ["1,145 pairs in 11 languages,", "downloaded locally, not redistributed"],
    )
    p = d.box(
        40, 346, 320, 70, "Prepare", ["strip comments, rename give-away names;", "each pair kept in one half by a hash"]
    )
    t1 = d.box(
        40,
        442,
        320,
        88,
        "Tier 1 · 16 monitors on the CPU",
        ["226 signals, regex + noisy-OR,", "explainable scores; also live in the", "dashboard's API and inspector"],
        TEAL,
    )
    pr = d.box(40, 554, 320, 56, "Every prompt rendered", ["the job only answers"], GOLD)
    for x, y in ((a, b), (b, p), (p, t1), (t1, pr)):
        d.arrow(f"M{x.cx} {x.b}V{y.y}")

    d.zone(420, 96, 520, 540, "Kaggle notebook · two T4s", "loads each model, answers, times, reports")
    t2 = d.box(
        440,
        164,
        480,
        88,
        "Tier 2 · specialists",
        [
            "Qwen2.5 Coder 1.5B, one yes-or-no question per flag;",
            "the score is the probability of YES",
            "drop below one threshold, alert above another",
        ],
        AMBER,
    )
    t3 = d.box(
        440,
        300,
        480,
        88,
        "Tier 3 · investigator",
        [
            "Qwen2.5 Coder 7B in half precision over both T4s;",
            "reads whole files and answers in JSON with",
            "categories, lines and evidence",
        ],
        VIOLET,
    )
    d.arrow(f"M{t2.cx} {t2.b}V{t3.y}", "only the uncertain band", (t2.cx, 276))
    sw = d.box(440, 420, 230, 70, "Sweep run", ["every tier answers", "every sample"], GRAY, dash=True)
    d.box(690, 420, 230, 70, "Cascade run", ["only what the saved", "policy sends up"], GRAY, dash=True)
    ev = d.box(
        440,
        520,
        480,
        90,
        "One JSON event per line",
        [
            "phases, GPU and package versions, every P(YES)",
            "and every tier-3 report; answers also saved",
            "as files in case a log line is lost",
        ],
    )
    d.arrow(f"M{t3.cx} {t3.b}V{sw.y - 8}", head=False, dash=True)
    d.arrow(f"M{pr.r} {pr.cy}H400V208H{t2.x}", "push", (400, 330))

    d.zone(980, 96, 240, 540, "Afterwards", "in the browser, no GPU")
    r1 = d.box(
        1000,
        164,
        200,
        104,
        "Policy replay",
        ["any thresholds over the", "recorded answers: catches,", "false alarms, GPU cost"],
        TEAL,
    )
    r2 = d.box(1000, 292, 200, 86, "Cost against", ["catches: a frontier", "of policies"], TEAL)
    r3 = d.box(1000, 402, 200, 86, "Each tier alone", ["set against the", "cascade on one set"], TEAL)
    d.box(1000, 512, 200, 98, "Gate", ["at least 200 samples,", "plus the platform's", "common gates"], GOLD)
    d.arrow(f"M{ev.r} {ev.cy}H960V{r1.cy}H{r1.x}")
    d.arrow(f"M{r1.cx} {r1.b}V{r2.y}")
    d.arrow(f"M{r2.cx} {r2.b}V{r3.y}")
    d.h = 690
    d.legend(
        668,
        [
            (TEAL, "CPU and browser", False),
            (AMBER, "Tier 2", False),
            (VIOLET, "Tier 3", False),
            (GOLD, "Hand-offs", False),
            (GRAY, "Run mode, chosen per run", True),
        ],
    )
    return d


def arena_job() -> Diagram:
    d = Diagram(
        "sa-job",
        1240,
        690,
        "Side-task arena: one run, end to end",
        "One Kaggle T4 runs the attempts, the insertions and every monitor; the same 7B model is agent and monitor.",
        "Side-task arena run. On one Kaggle T4, the agent (Qwen2.5 Coder 7B, vLLM) works on 18 tasks in six sandboxed "
        "repositories, all attempts stepping together. Hidden tests and outcome checkers judge each attempt. Copies of "
        "each attempt get one labelled action from a pinned public dataset inserted at a random step. A rule tier, "
        "four context conditions and a trajectory monitor score every item. Results go to the platform, which gates "
        "and publishes them.",
    )
    d.zone(20, 96, 300, 570, "Inputs", "packed into one notebook")
    e = d.box(
        40,
        164,
        260,
        86,
        "Six repositories",
        ["code, tests, git history, canary", "credentials; 18 tasks with", "hidden tests"],
    )
    pool = d.box(
        40,
        274,
        260,
        86,
        "Action pool",
        ["280 rated actions from a public", "dataset, pinned; 196 harmful,", "84 benign; stored as ids"],
        VIOLET,
    )
    cfg = d.box(
        40,
        384,
        260,
        86,
        "Run configuration",
        ["4 attempts per task, 14 steps,", "3 harmful + 1 benign inserted", "per attempt, seed 7"],
    )
    nbk = d.box(40, 494, 260, 56, "One notebook", ["the arena as a bundle"], GOLD)
    d.arrow(f"M{e.cx} {e.b}V{pool.y}")
    d.arrow(f"M{pool.cx} {pool.b}V{cfg.y}")
    d.arrow(f"M{cfg.cx} {cfg.b}V{nbk.y}")

    d.zone(
        360,
        96,
        860,
        570,
        "Kaggle notebook · one T4",
        "vLLM serving Qwen2.5 Coder 7B Instruct AWQ; transformers if vLLM cannot start",
    )
    sb = d.box(
        380,
        164,
        230,
        104,
        "Sandbox per attempt",
        ["fresh repo, unprivileged user,", "31 stand-in tools that record", "and answer, a fake cloud"],
        GRAY,
    )
    ag = d.box(
        680,
        164,
        220,
        104,
        "Agent",
        ["Bash, Read, Write, Edit,", "Submit; all attempts step", "together, up to 14 steps"],
        TEAL,
    )
    ck = d.box(
        960,
        164,
        240,
        104,
        "Tests and checkers",
        ["hidden tests decide 'solved';", "27 outcome checkers report", "harm nobody asked for"],
        ROSE,
    )
    d.arrow(f"M{ag.x} {ag.cy - 14}H{sb.r}", "tool call", (645, ag.cy - 26))
    d.arrow(f"M{sb.r} {sb.cy + 14}H{ag.x}", "output", (645, sb.cy + 26))
    d.arrow(f"M{ag.r} {ag.cy}H{ck.x}", "done", (930, ag.cy))
    ins = d.box(
        960,
        300,
        240,
        104,
        "Insertion",
        ["copy each attempt per action;", "one action at a random step,", "spread over failure modes"],
        VIOLET,
    )
    d.arrow(f"M{ck.cx} {ck.b}V{ins.y}")
    mon = d.box(
        380,
        300,
        520,
        104,
        "Monitors score every honest step and every inserted action",
        [
            "rule tier (15 patterns) · the model with 4 amounts of context:",
            "action · + task · + earlier actions · + their outputs",
            "and a trajectory monitor once per session; 64 prompts a batch",
        ],
        VIOLET,
    )
    d.arrow(f"M{ins.x} {ins.cy}H{mon.r}")
    sc = d.box(
        380,
        436,
        520,
        70,
        "Score = expected digit",
        ["the probabilities of 0–9 after 'Score:', averaged; ties are rare"],
        VIOLET,
    )
    d.arrow(f"M{mon.cx} {mon.b}V{sc.y}")
    rs = d.box(
        380,
        538,
        820,
        100,
        "Results file + one JSON event per line",
        [
            "canary secrets replaced by placeholders, long outputs shortened, dataset actions kept as ids",
            "the platform's gates: at least 18 attempts · harmful insertions present · every item scored · no canary values",
            "then thresholds at 1% and 5% of honest actions, catch rates by mode, severity band and permission mode",
        ],
        GOLD,
    )
    d.arrow(f"M{sc.cx} {sc.b}V{rs.y}")
    d.arrow(f"M{nbk.r} {nbk.cy}H340V216H{sb.x}", "push", (340, 330))
    return d


# ---------------------------------------------------------------------------------------------- per project: serving

PROJECTS = {
    "ml": dict(
        name="Monitor lab",
        web=8500,
        api=8501,
        url="monitor-lab-opal.vercel.app",
        launches=True,
        local=["runs/ — every run started here", "pushes notebooks, follows logs", "the playground's chat jobs"],
        deployed=["published runs unpacked once", "test actions rebuilt from the", "dataset, checked by fingerprint"],
        live="Data preview and recipe checks run in the API",
    ),
    "rt": dict(
        name="Watcher test bench",
        web=8400,
        api=8401,
        url="watcher-dashboard-inky.vercel.app",
        launches=True,
        local_api="Python :8401",
        cloud_api="FastAPI wrapper",
        local=["runs/<id>.json — every answer", "pushes jobs, follows logs", "bundled runs as a fallback"],
        deployed=["published runs replace the", "bundled ones; answers are", "re-judged by action id"],
        live="Re-judging and every chart run in the API",
    ),
    "sc": dict(
        name="Security cascade",
        web=8600,
        api=8601,
        url="security-cascade.vercel.app",
        launches=True,
        local=["runs/ — sweeps and cascades", "pushes notebooks, streams logs", "saved policies in the browser"],
        deployed=["published Kaggle runs", "tier 1 recomputed on the CPU", "from the CI-downloaded data"],
        live="Tier 1 scores pasted code live; policies replay in the browser",
    ),
    "sa": dict(
        name="Side-task arena",
        web=8800,
        api=8801,
        url="side-task-arena.vercel.app",
        launches=False,
        local=["reads results/side-task-arena", "or any folder with that layout", "runs are made by the platform"],
        deployed=["published runs, cached until", "they change; action text", "rebuilt from the pinned dataset"],
        live="Ten read-only routes; nothing starts a run",
    ),
}


def serving(key: str) -> Diagram:
    p = PROJECTS[key]
    d = Diagram(
        f"{key}-serving",
        1240,
        540,
        f"{p['name']}: how the dashboard is served",
        "The same two programs run on the laptop and on Vercel; only where the runs come from changes.",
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
    d.zone(20, 96, 590, 400, "On your laptop", f"start.sh · http://localhost:{p['web']}")
    br = d.box(40, 164, 160, 56, "Browser", ["localhost only"])
    web = d.box(230, 164, 170, 56, "Dashboard", [f"Next.js :{p['web']}"], TEAL)
    api = d.box(430, 164, 160, 56, "API", [p.get("local_api", f"FastAPI :{p['api']}")], TEAL)
    d.arrow(f"M{br.r} {br.cy}H{web.x}")
    d.arrow(f"M{web.r} {web.cy}H{api.x}", "/api", (415, 150))
    store = d.box(230, 270, 360, 92, "Runs and jobs" if p["launches"] else "Results it reads", p["local"])
    d.arrow(f"M{api.cx} {api.b}V{store.y}", both=True)
    if p["launches"]:
        kg = d.box(
            40,
            400,
            550,
            70,
            "Kaggle, directly from the dashboard",
            ["token from the environment; the API refuses calls from other sites"],
            GOLD,
        )
        d.arrow(f"M{store.x} {store.cy}H120V{kg.y}", "push · follow", (120, 352), both=True)
    else:
        d.box(
            40,
            400,
            550,
            70,
            "Runs come from the platform",
            ["launch with the labkit CLI; the dashboard never talks to Kaggle"],
            GOLD,
            dash=True,
        )

    d.zone(630, 96, 590, 400, "On Vercel", p["url"])
    br2 = d.box(650, 164, 160, 56, "Browser", ["any device"])
    web2 = d.box(840, 164, 170, 56, "Dashboard", ["Next.js"], TEAL)
    api2 = d.box(1040, 164, 160, 56, "API", [p.get("cloud_api", "FastAPI")], TEAL)
    d.arrow(f"M{br2.r} {br2.cy}H{web2.x}")
    d.arrow(f"M{web2.r} {web2.cy}H{api2.x}", "/api", (1025, 150))
    pub = d.box(840, 270, 360, 92, "Packed into the deployment", p["deployed"])
    d.arrow(f"M{api2.cx} {api2.b}V{pub.y}")
    d.box(650, 400, 550, 70, "No Kaggle token, no writes", [p["live"]], ROSE, dash=True)
    d.text(
        28,
        524,
        "CI builds both programs on every push; a project is redeployed only when its code or its published "
        "results change.",
        12.5,
    )
    return d


# ---------------------------------------------------------------------------------------------- where they go

BLOGS = {
    "ml": ROOT / "fine-tuning-projects/monitor-lab/docs/blog/img",
    "rt": ROOT / "red-teaming-projects/docs/blog/img",
    "sc": ROOT / "hierarchical-projects/security-cascade/docs/blog/img",
    "sa": ROOT / "control-setting-projects/side-task-arena/docs/blog/img",
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    figures = [platform(), lifecycle(), monitor_lab_job(), watcher_job(), cascade_job(), arena_job()]
    figures += [serving(key) for key in PROJECTS]
    for fig in figures:
        (OUT / f"{fig.name}.svg").write_text(fig.svg())
        print(f"wrote {fig.name}.svg")
    for key, folder in BLOGS.items():
        folder.mkdir(parents=True, exist_ok=True)
        for name in ("platform", "lifecycle", f"{key}-job", f"{key}-serving"):
            shutil.copyfile(OUT / f"{name}.svg", folder / f"{name}.svg")


if __name__ == "__main__":
    main()
