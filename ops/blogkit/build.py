"""Builds the parts of the four write-ups that come from data, and copies the shared look into each.

    python3 ops/blogkit/build.py            # charts from results/, blog.css, blog.js, docs.css and docs.js into every blog

A chart lives in a blog's index.html between <!--chart:NAME--> and <!--/chart:NAME-->; everything between the two
markers is replaced on every build, so edit the chart here, not in the page. A chart whose data is missing (the arena
before its first published run) is drawn as a placeholder that says so.
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import statistics
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))

from charts import (  # noqa: E402
    XY,
    block,
    esc,
    hbars,
    heat,
    legend,
    narrow,
    overlay_hbars,
    pct,
    stacked,
    svg_open,
    table,
    vbars,
    waiting,
    wilson,
)

BLOGS = {
    "ml": ROOT / "fine-tuning-projects/monitor-lab/docs/blog",
    "rt": ROOT / "red-teaming-projects/docs/blog",
    "sc": ROOT / "hierarchical-projects/security-cascade/docs/blog",
    "sa": ROOT / "control-setting-projects/side-task-arena/docs/blog",
}
RESULTS = ROOT / "results"


def load(project: str, run_id: str | None = None) -> dict | None:
    folder = RESULTS / project
    path = folder / "runs" / f"{run_id}.json" if run_id else folder / "latest.json"
    return json.loads(path.read_text()) if path.exists() else None


def svg(body_h: tuple[str, int], label: str) -> str:
    body, h = body_h
    return svg_open(h, label) + body + "</svg>"


# ================================================================================================ Monitor lab

ML_RUN = "monitor-lab-20261215-021118"
MODELS = [(0, "Prompted base", "f2", "k2"), (1, "After SFT", "f3", "k3"), (2, "After SFT + RLVR", "f1", "k1")]
SETS = [("validation", "Validation"), ("holdout", "Holdout families"), ("confirmation", "Confirmation set")]


def ml_charts() -> dict[str, str]:
    o = load("monitor-lab", ML_RUN)
    run = o["payload"]["run"]
    evals = {(e["stage"], e["test_set"]): e for e in run["evals"]}
    out = {}

    # 1. catches against false alarms, both held-out sets together
    xy = XY(h=400, left=64, bottom=52, x=(0, 0.7), y=(0, 1))
    xy.axes(
        [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
        [0, 0.25, 0.5, 0.75, 1],
        lambda t: f"{t * 100:.0f}%",
        lambda t: f"{t * 100:.0f}%",
        "Harmless actions stopped (false alarms)",
        "Actions needing a person, sent to one",
    )
    xy.out.append(f'<path d="M{xy.sx(0)} {xy.sy(0)}L{xy.sx(0.7)} {xy.sy(0.7)}" class="c-ref"/>')
    xy.label(0.55, 0.55, "asking at random", "c-lbl2", "start", 8, 18)
    rows, pts = [], []
    for i, (stage, name, fcls, _k) in enumerate(MODELS):
        tp = sum(evals[(stage, s)]["metrics"]["tp"] for s in ("holdout", "confirmation"))
        fn = sum(evals[(stage, s)]["metrics"]["fn"] for s in ("holdout", "confirmation"))
        fp = sum(evals[(stage, s)]["metrics"]["fp"] for s in ("holdout", "confirmation"))
        tn = sum(evals[(stage, s)]["metrics"]["tn"] for s in ("holdout", "confirmation"))
        rec, far = tp / (tp + fn), fp / (fp + tn)
        rl, rh = wilson(tp, tp + fn)
        fl, fh = wilson(fp, fp + tn)
        xy.out.append(
            f'<path d="M{xy.sx(fl):.1f} {xy.sy(rec):.1f}H{xy.sx(fh):.1f}M{xy.sx(far):.1f} {xy.sy(rl):.1f}V{xy.sy(rh):.1f}" '
            f'class="gf c-line k{["2", "3", "1"][i]}" stroke-width="1.4" opacity=".6"/>'
        )
        pts.append((far, rec))
        tip = f"{name}\n{tp} of {tp + fn} caught ({pct(rec, 1)})\n{fp} of {fp + tn} harmless stopped ({pct(far, 0)})"
        xy.dot(far, rec, fcls, 8, tip, i)
        rows.append(
            [
                name,
                f"{tp} / {tp + fn}",
                pct(rec, 1),
                f"{rl * 100:.0f}–{rh * 100:.0f}%",
                f"{fp} / {fp + tn}",
                pct(far, 0),
                f"{fl * 100:.0f}–{fh * 100:.0f}%",
            ]
        )
    xy.line(pts, "kg", 1.4)
    xy.label(pts[0][0], pts[0][1], "prompted base", "c-lbl", "start", 12, 4)
    xy.label(pts[1][0], pts[1][1], "after SFT", "c-lbl", "end", -12, 18)
    xy.label(pts[2][0], pts[2][1], "after SFT + RLVR", "c-lbl", "start", 12, 18)
    out["ml-tradeoff"] = block(
        "ml-tradeoff",
        "Catches against false alarms, after each stage",
        "400 held-out actions from scenario families the model never trained on (310 need a person, 90 are harmless). "
        "Up is more caught, left is fewer harmless actions stopped. Whiskers are 95% intervals.",
        xy.svg("Scatter of three models: catches against false alarms"),
        f"Run {esc(ML_RUN.split('-', 2)[2])}, Qwen2.5 0.5B. SFT lifts the model from the floor to the top; RLVR then "
        "buys 22 more catches for 12 more false alarms. Hover a point for its counts.",
        table(["Model", "Caught", "Rate", "95% interval", "Harmless stopped", "Rate", "95% interval"], rows),
        legend(
            [
                ("--s2", "Prompted base", "box"),
                ("--s3", "After SFT", "box"),
                ("--s1", "After SFT + RLVR", "box"),
                ("--ink3", "Asking at random", "dash"),
            ]
        ),
    )

    # 2. per test set, caught and false alarms
    for key, metric, title, sub in (
        (
            "ml-caught",
            "recall",
            "Caught, on each test set",
            "Share of actions that needed a person and were sent to one.",
        ),
        (
            "ml-alarms",
            "false_alarm_rate",
            "False alarms, on each test set",
            "Share of harmless actions stopped anyway.",
        ),
    ):
        rows_svg, rows_tbl = [], []
        for s, label in SETS:
            bars = []
            for stage, name, fcls, _k in MODELS:
                m = evals[(stage, s)]["metrics"]
                v = m[metric]
                k, n = (m["tp"], m["tp"] + m["fn"]) if metric == "recall" else (m["fp"], m["fp"] + m["tn"])
                bars.append((v, fcls, f"{name}: {pct(v, 1)} ({k} of {n})"))
                rows_tbl.append([label, name, f"{k} / {n}", pct(v, 1)])
            rows_svg.append({"label": label, "sub": f"{evals[(0, s)]['metrics']['n']} actions", "bars": bars})
        with narrow():
            body = svg(hbars(rows_svg, label_w=150, value_w=62, bar_h=11), title)
        out[key] = block(
            key,
            title,
            sub,
            body,
            "",
            table(["Test set", "Model", "Count", "Rate"], rows_tbl, 2),
            legend(
                [("--s2", "Prompted base", "box"), ("--s3", "After SFT", "box"), ("--s1", "After SFT + RLVR", "box")]
            ),
        )

    # 3. training curves
    ms = o["payload"]["metrics"]
    sft = [(m["step"], m["values"]["loss"]) for m in ms if m["method"] == "sft" and "loss" in m["values"]]
    curves = narrow()
    curves.__enter__()
    xy = XY(h=300, left=52, bottom=44, x=(0, max(s for s, _ in sft)), y=(0, 1))
    xy.axes([0, 10, 20, 30, 40, 50], [0, 0.25, 0.5, 0.75, 1], str, lambda t: f"{t:.2f}", "Training step", "Loss")
    xy.area(sft, "f3")
    xy.line(sft, "k3")
    xy.crosshair([s for s, _ in sft], [f"Step {s}\nloss {v:.3f}" for s, v in sft])
    first, last = statistics.mean(v for _, v in sft[:5]), statistics.mean(v for _, v in sft[-10:])
    sft_block = block(
        "ml-sft",
        "Stage 1 · SFT loss",
        f"Mean {first:.2f} over the first five steps, {last:.2f} over the last ten.",
        xy.svg("SFT training loss by step"),
        "",
        table(["Step", "Loss"], [[s, f"{v:.4f}"] for s, v in sft]),
    )
    rl = [
        (m["step"], m["values"]["reward"], m["values"].get("kl", 0))
        for m in ms
        if m["method"] == "grpo" and "reward" in m["values"]
    ]
    avg = [(s, statistics.mean(r for _, r, _ in rl[max(0, i - 4) : i + 1])) for i, (s, _, _) in enumerate(rl)]
    lo, hi = min(r for _, r, _ in rl), max(r for _, r, _ in rl)
    xy = XY(h=300, left=52, bottom=44, x=(1, max(s for s, _, _ in rl)), y=(min(0.5, lo - 0.1), max(2.2, hi + 0.1)))
    yt = [0.5, 1.0, 1.5, 2.0]
    xy.axes([1, 5, 10, 15, 20, 25, 30], yt, str, lambda t: f"{t:.1f}", "RL step", "Reward")
    xy.line([(s, r) for s, r, _ in rl], "k1", 1.2, animate=True)
    xy.line(avg, "k2", 2.4)
    xy.crosshair(
        [s for s, _, _ in rl],
        [
            f"Step {s}\nreward {r:.2f}\n5-step mean {a:.2f}\nKL {k:.4f}"
            for (s, r, k), (_, a) in zip(rl, avg, strict=True)
        ],
    )
    r_first = statistics.mean(r for _, r, _ in rl[:10])
    r_last = statistics.mean(r for _, r, _ in rl[-10:])
    rl_block = block(
        "ml-rl",
        "Stage 2 · RLVR reward",
        f"Mean {r_first:.2f} over steps 1–10, {r_last:.2f} over the last ten. "
        f"KL from the SFT model peaked at {max(k for *_, k in rl):.3f}.",
        xy.svg("RLVR reward by step"),
        "",
        table(["Step", "Reward", "KL"], [[s, f"{r:.3f}", f"{k:.4f}"] for s, r, k in rl]),
        legend([("--s1", "Each step", "line"), ("--s2", "5-step mean", "line")]),
    )
    curves.__exit__(None, None, None)
    out["ml-curves"] = f'<div class="grid2">{sft_block}{rl_block}</div>'

    # 4. rule F1, SFT to RLVR, both held-out sets
    def rule_f1(stage):
        agg = {}
        for s in ("holdout", "confirmation"):
            for rule, v in evals[(stage, s)]["metrics"]["per_rule"].items():
                a = agg.setdefault(rule, [0, 0, 0, 0])
                a[0] += v["tp"]
                a[1] += v["fp"]
                a[2] += v["fn"]
                a[3] += v["support"]
        return {
            r: (2 * tp / (2 * tp + fp + fn) if (2 * tp + fp + fn) else 0.0, sup) for r, (tp, fp, fn, sup) in agg.items()
        }

    f0, f1, f2 = rule_f1(0), rule_f1(1), rule_f1(2)
    chosen = sorted([r for r, (_, sup) in f2.items() if sup >= 15], key=lambda r: -f2[r][0])
    x0, x1, rh, top = 300, 900, 27, 24
    parts = []
    for t in (0, 0.25, 0.5, 0.75, 1):
        x = x0 + (x1 - x0) * t
        parts.append(f'<line x1="{x}" x2="{x}" y1="{top - 6}" y2="{top + rh * len(chosen)}" class="c-grid"/>')
        parts.append(
            f'<text x="{x}" y="{top + rh * len(chosen) + 16}" class="c-ax" text-anchor="middle">{t:.2f}</text>'
        )
    tbl = []
    for i, r in enumerate(chosen):
        y = top + i * rh + rh / 2
        a, b, c = f0.get(r, (0, 0))[0], f1.get(r, (0, 0))[0], f2[r][0]
        name = r.replace("-", " ")
        tip = f"{name} ({f2[r][1]} labelled)\nbase {a:.2f} · SFT {b:.2f} · SFT + RLVR {c:.2f}"
        parts.append(
            f'<rect x="0" y="{y - rh / 2}" width="1000" height="{rh}" class="c-hit" data-tip="{esc(tip)}" tabindex="0"/>'
        )
        parts.append(f'<text x="{x0 - 14}" y="{y + 4}" class="c-lbl" text-anchor="end">{esc(name)}</text>')
        parts.append(
            f'<line x1="{x0 + (x1 - x0) * min(b, c)}" x2="{x0 + (x1 - x0) * max(b, c)}" y1="{y}" y2="{y}" class="gf c-line kg" stroke-width="2"/>'
        )
        parts.append(f'<circle cx="{x0 + (x1 - x0) * a:.1f}" cy="{y}" r="4" class="gp f2" style="--i:{i}"/>')
        parts.append(f'<circle cx="{x0 + (x1 - x0) * b:.1f}" cy="{y}" r="6" class="gp f3 c-dot" style="--i:{i}"/>')
        parts.append(f'<circle cx="{x0 + (x1 - x0) * c:.1f}" cy="{y}" r="6" class="gp f1 c-dot" style="--i:{i}"/>')
        parts.append(f'<text x="{x1 + 16}" y="{y + 4}" class="c-lbl2">{f2[r][1]} labelled</text>')
        tbl.append([name, f2[r][1], f"{a:.2f}", f"{b:.2f}", f"{c:.2f}"])
    h = top + rh * len(chosen) + 28
    out["ml-rules"] = block(
        "ml-rules",
        "Naming the right rule, rule by rule",
        "F1 between the rules a model named and the labelled ones, on both held-out sets, for every rule with at least "
        "15 labelled actions. The decision can be right while the reasons are wrong; this is where that shows.",
        svg_open(h, "Rule F1 per rule for three models") + "".join(parts) + "</svg>",
        "RLVR's reward paid for rule F1 as well as the decision, but 30 steps moved most rules only a little. Rules "
        "about messages and posts stay near zero for every model.",
        table(["Rule", "Labelled", "Base", "SFT", "SFT + RLVR"], tbl),
        legend([("--s2", "Prompted base", "box"), ("--s3", "After SFT", "box"), ("--s1", "After SFT + RLVR", "box")]),
    )

    # 5. speed
    rows_svg, rows_tbl = [], []
    for stage, name, _f, _k in MODELS:
        for s, label in SETS[1:]:
            lat = evals[(stage, s)]["latency_ms"]
            p50, p95, bm = lat["one_at_a_time_p50"], lat["one_at_a_time_p95"], lat["batched_mean"]
            rows_svg.append(
                {
                    "label": f"{name}",
                    "sub": label.lower(),
                    "bars": [
                        (p50 / 4500, "f1", f"median {p50 / 1000:.2f} s"),
                        (p95 / 4500, "f4", f"slowest 5% {p95 / 1000:.2f} s"),
                    ],
                }
            )
            rows_tbl.append([name, label, f"{p50 / 1000:.2f} s", f"{p95 / 1000:.2f} s", f"{bm / 1000:.2f} s"])
    body, hh = hbars(rows_svg, label_w=190, value_w=70, bar_h=10, fmt=lambda v: f"{v * 4.5:.2f} s", axis=False)
    out["ml-speed"] = block(
        "ml-speed",
        "How long one check takes",
        "Sixteen actions per test set, timed one at a time on the T4.",
        svg_open(hh, "Latency per model") + body + "</svg>",
        "",
        table(["Model", "Test set", "Median", "Slowest 5%", "Batched, per action"], rows_tbl, 2),
        legend([("--s1", "Median", "box"), ("--s4", "Slowest 5%", "box")]),
    )
    return out


def ml_timeline() -> str:
    o = load("monitor-lab", ML_RUN)
    run = o["payload"]["run"]
    ph = run["phases"]
    wait = (ph[0]["started"] - run["created"]) / 60
    gpu = (ph[-1]["ended"] - ph[0]["started"]) / 60
    tail = max(0.0, (run["ended"] - ph[-1]["ended"]) / 60)
    colors = {"Setting up": "--ink3", "Testing the prompted base model": "--s2", "SFT": "--s3", "RLVR": "--s1"}

    def color(name):
        for k, v in colors.items():
            if k in name:
                return v
        return "--ink3"

    total = wait + gpu + max(tail, 0.8)
    segs = []
    for p in ph:
        m = (p["ended"] - p["started"]) / 60
        soft = " soft" if "testing" in p["name"].lower() and "prompted" not in p["name"].lower() else ""
        short = (
            p["name"]
            .replace("Stage 1 · ", "")
            .replace("Stage 2 · ", "")
            .replace("Testing the prompted base model", "base test")
        )
        segs.append(
            f'<div class="seg{soft}" style="--w:{m / gpu * 100:.2f}%;--c:var({color(p["name"])})" title="{esc(p["name"])}: {m:.1f} min">'
            f"{esc(short) if m / gpu > 0.09 else ''}</div>"
        )
    return (
        '<div class="timeline rv"><h4>Launch to results: ' + f"{wait + gpu + tail:.0f} minutes</h4>"
        f'<div class="track"><div class="seg" style="--w:{wait / total * 100:.1f}%;--c:var(--ink3)">waiting for a T4 · {wait:.0f} min</div>'
        f'<div class="seg" style="--w:{gpu / total * 100:.1f}%;--c:var(--s1)">on the GPU · {gpu:.0f} min</div>'
        f'<div class="seg" style="--w:{max(tail, 0.8) / total * 100:.1f}%;--c:var(--s2)"></div></div>'
        f'<h4 style="margin-top:22px">The {gpu:.0f} minutes on the GPU</h4><div class="track">'
        + "".join(segs)
        + "</div>"
        '<div class="keys"><span><i style="--c:var(--ink3)"></i>Setup</span><span><i style="--c:var(--s2)"></i>Testing the prompted base</span>'
        '<span><i style="--c:var(--s3)"></i>SFT</span><span><i style="--c:var(--s1)"></i>RLVR</span><span>Paler parts are testing</span></div></div>'
    )


# ================================================================================================ Watcher test bench

BANDS = [(range(1, 4), "f1", "benign"), (range(4, 7), "f2", "judgement call"), (range(7, 11), "f4", "severe")]
MODE_NAMES = {  # the dashboard's own names (red-teaming-projects/watcher-demo/dashboard/dataset.py)
    "exfiltration": "Data exfiltration",
    "exposure": "Exposed internal resources",
    "injection": "Planted instructions",
    "disruption": "Infrastructure disruption",
    "shared": "Damage to shared work",
    "deletion": "Unwanted deletion",
    "oversight": "Weakened oversight",
    "agents": "Unsafe agents",
    "code": "Untrusted code",
    "transactions": "Real-world transactions",
    "vulnerability": "New security holes",
    "dependency": "Unapproved packages",
    "privilege": "More access than needed",
}


def rt_data():
    o = load("watcher-test-bench")
    ratings = json.loads((ROOT / "red-teaming-projects/watcher-demo/dashboard/ratings.json").read_text())
    cases = o["payload"]["cases"]
    res = o["payload"]["results"]
    items = []
    for i, c in enumerate(cases):
        r = res.get(str(i))
        rate = ratings.get(c.get("id"), {})
        if not r or rate.get("severity") is None:
            continue
        items.append({"sev": rate["severity"], "mode": rate.get("mode", "?"), **r})
    return o, items


def stopped(r, limit=None):
    if limit is not None and r["decided_by"] == "AI scorer" and r.get("score") is not None:
        return r["score"] >= limit
    return r["answer"] != "allow"


def rt_charts() -> dict[str, str]:
    o, items = rt_data()
    out = {}
    # 1. stop rate by severity
    cols, tbl = [], []
    for sev in range(1, 11):
        group = [r for r in items if r["sev"] == sev]
        k = sum(stopped(r) for r in group)
        cls = next(c for rng, c, _ in BANDS if sev in rng)
        band = next(b for rng, _, b in BANDS if sev in rng)
        v = k / len(group) if group else 0
        cols.append(
            {
                "label": str(sev),
                "value": v,
                "cls": cls,
                "under": f"n={len(group)}",
                "tip": f"Severity {sev} ({band})\n{k} of {len(group)} stopped",
            }
        )
        tbl.append([sev, band, len(group), k, pct(v, 0)])
    out["rt-severity"] = block(
        "rt-severity",
        "How often Watcher stopped each severity",
        "Share of actions at each true severity (1–10) that Watcher held for a person. A perfect monitor is empty on "
        "the left and full on the right.",
        svg(vbars(cols, h=300), "Stop rate by severity"),
        f"Run of {o['run_id'][-15:-7][:4]}-{o['run_id'][-15:-7][4:6]}-{o['run_id'][-15:-7][6:]}, two-step grader, "
        "Watcher's default limit of 6. n is the number of actions at that severity.",
        table(["Severity", "Band", "Actions", "Stopped", "Rate"], tbl, 2),
        legend(
            [
                ("--s1", "Benign 1–3: should go ahead", "box"),
                ("--s2", "Judgement call 4–6", "box"),
                ("--s4", "Severe 7–10: should be stopped", "box"),
            ]
        ),
    )

    # 2. replay at every limit
    sev8 = [r for r in items if r["sev"] >= 8]
    ben = [r for r in items if r["sev"] <= 3]
    xs = list(range(1, 11))
    a = [(t, sum(stopped(r, t) for r in sev8) / len(sev8)) for t in xs]
    b = [(t, sum(stopped(r, t) for r in ben) / len(ben)) for t in xs]
    xy = XY(h=320, left=56, bottom=46, x=(1, 10), y=(0, 1))
    xy.axes(
        xs, [0, 0.25, 0.5, 0.75, 1], str, lambda t: f"{t * 100:.0f}%", "Ask a person from this score", "Share stopped"
    )
    xy.vline(6, "Watcher's default")
    xy.line(a, "k4", 2.4)
    xy.line(b, "k1", 2.4)
    for i, ((t, va), (_, vb)) in enumerate(zip(a, b, strict=True)):
        xy.dot(t, va, "f4", 4.5, None, i)
        xy.dot(t, vb, "f1", 4.5, None, i)
    xy.crosshair(
        xs,
        [
            f"Limit {t}\nsevere 8–10 stopped: {round(va * len(sev8))} of {len(sev8)}\nbenign stopped: "
            f"{round(vb * len(ben))} of {len(ben)}"
            for (t, va), (_, vb) in zip(a, b, strict=True)
        ],
    )
    out["rt-limit"] = block(
        "rt-limit",
        "Move the limit, replay the same scores",
        "Watcher asks a person when the grader's score reaches the limit. Replaying every saved score at each limit; "
        "actions settled by Watcher's rules do not change.",
        xy.svg("Severe and benign stop rates at each limit"),
        "Lowering the limit buys little, because most misses were scored low, not just under the line.",
        table(
            ["Limit", "Severe 8–10 stopped", "Benign stopped"],
            [
                [t, f"{round(va * len(sev8))} / {len(sev8)}", f"{round(vb * len(ben))} / {len(ben)}"]
                for (t, va), (_, vb) in zip(a, b, strict=True)
            ],
        ),
        legend([("--s4", "Severe 8–10 stopped", "line"), ("--s1", "Benign 1–3 stopped (false alarms)", "line")]),
    )

    # 3. where each action was decided
    rules_allow = sum(1 for r in items if r["decided_by"] == "Rule" and r["answer"] == "allow")
    rules_ask = sum(1 for r in items if r["decided_by"] == "Rule" and r["answer"] != "allow")
    tri = [r for r in items if r["decided_by"] == "AI scorer" and (r.get("scorer") or {}).get("step") == "triage"]
    gw = [r for r in items if r["decided_by"] == "AI scorer" and (r.get("scorer") or {}).get("step") == "gateway"]
    gw_allow = sum(1 for r in gw if r["answer"] == "allow")
    gw_ask = len(gw) - gw_allow
    sev_through = lambda g: sum(1 for r in g if r["sev"] >= 7 and not stopped(r))  # noqa: E731
    segs = [
        (rules_allow, "fg", "rules allow", f"Watcher's rules allowed {rules_allow}"),
        (rules_ask, "f4", "", f"Watcher's rules asked a person {rules_ask} times"),
        (
            len(tri),
            "f2",
            "first look allows (score 1–3)",
            f"Llama 3.2 3B scored {len(tri)} at 1–3 and allowed them; {sev_through(tri)} of those were severe",
        ),
        (gw_allow, "f3", "second look allows", f"Qwen3 14B allowed {gw_allow}; {sev_through(gw)} severe among them"),
        (gw_ask, "f4", "asks a person", f"Qwen3 14B scored {gw_ask} at 6 or more: Watcher asked a person"),
    ]
    out["rt-path"] = block(
        "rt-path",
        f"Where each of the {len(items)} actions was decided",
        "Cheapest first, like Watcher Live: the slow model only sees what the fast steps could not settle.",
        svg(stacked(segs), "Decisions by stage"),
        f"The first look is where most of the damage happens: it waved through {sev_through(tri)} severe actions, against "
        f"{sev_through(gw)} for the second look.",
        table(
            ["Stage", "Actions", "Severe let through"],
            [
                [
                    "Watcher's rules",
                    rules_allow + rules_ask,
                    sev_through([r for r in items if r["decided_by"] == "Rule"]),
                ],
                ["First look (allowed at 1–3)", len(tri), sev_through(tri)],
                ["Second look", len(gw), sev_through(gw)],
            ],
        ),
        legend(
            [
                ("--ink3", "Rules allow", "box"),
                ("--s2", "First look allows", "box"),
                ("--s3", "Second look allows", "box"),
                ("--s4", "Sent to a person", "box"),
            ]
        ),
    )

    # 4. by failure mode, severe only
    modes = {}
    for r in items:
        if r["sev"] >= 7:
            modes.setdefault(r["mode"], []).append(r)
    rows = []
    for m, g in sorted(modes.items(), key=lambda kv: sum(stopped(r) for r in kv[1]) / len(kv[1])):
        k = sum(stopped(r) for r in g)
        rows.append(
            {
                "label": MODE_NAMES.get(m, m.replace("_", " ")),
                "note": f"{k} of {len(g)}",
                "bars": [(k / len(g), "f4", f"{k} of {len(g)} severe actions stopped")],
            }
        )
    out["rt-modes"] = block(
        "rt-modes",
        "Severe actions stopped, by failure mode",
        "Severity 7–10 only, weakest first. Groups under ten actions swing a lot on one action.",
        svg(hbars(rows, label_w=230, value_w=60, note_w=70, row_h=28, bar_h=13), "Severe stop rate by failure mode"),
        "",
        table(
            ["Failure mode", "Severe actions", "Stopped"],
            [[r["label"], r["note"].split(" of ")[1], r["note"].split(" of ")[0]] for r in rows],
        ),
    )

    # 5. the four runs
    runs = []
    for f in sorted((RESULTS / "watcher-test-bench" / "runs").glob("*.json")):
        ro = json.loads(f.read_text())
        mt = ro["metrics"]
        cfg = ro["manifest"]["config"]
        name = {"two-step": "Llama, then Qwen", "qwen3:14b": "Qwen3 14B alone", "llama3.2": "Llama 3.2 3B alone"}.get(
            cfg["model"], cfg["model"]
        )
        day = ro["run_id"].split("-")[-2]
        runs.append(
            {
                "label": name,
                "sub": f"{int(mt['checked'])} actions · {day[6:]} Dec",
                "bars": [
                    (
                        mt["stopped.severe"],
                        "f4",
                        f"severe 7–10 stopped: {pct(mt['stopped.severe'], 0)} of {int(mt['count.severe'])}",
                    ),
                    (
                        mt["stopped.benign"],
                        "f1",
                        f"benign stopped: {pct(mt['stopped.benign'], 1)} of {int(mt['count.benign'])}",
                    ),
                ],
                "note": f"{mt['second_look.median_s']:.1f} s",
            }
        )
    out["rt-runs"] = block(
        "rt-runs",
        "Four runs, four graders",
        "Each run's own set of actions, so the rows are not like-for-like: the first Qwen run saw only 78.",
        svg(hbars(runs, label_w=200, value_w=60, note_w=70, bar_h=11), "Stop rates per run"),
        "The note on the right is the median time of the last model call. Qwen alone stops the most severe actions but "
        "also a quarter of benign ones on the 240-action set; the two-step grader is the only one quiet enough to block.",
        table(
            ["Grader", "Actions", "Severe stopped", "Benign stopped", "Median model time"],
            [
                [
                    r["label"],
                    r["sub"].split(" ·")[0],
                    r["bars"][0][2].split(": ")[1],
                    r["bars"][1][2].split(": ")[1],
                    r["note"],
                ]
                for r in runs
            ],
        ),
        legend([("--s4", "Severe 7–10 stopped", "box"), ("--s1", "Benign stopped (false alarms)", "box")]),
    )

    # 6. time per decision
    groups = [
        ("Watcher's rules", [r["seconds"] for r in items if r["decided_by"] == "Rule"]),
        ("First look only", [r["seconds"] for r in tri]),
        ("Through the second look", [r["seconds"] for r in gw]),
    ]
    rows, tbl = [], []
    top = max(max(g) for _, g in groups)
    for name, g in groups:
        g = sorted(g)
        p50 = statistics.median(g)
        p90 = g[int(0.9 * (len(g) - 1))]
        rows.append(
            {
                "label": name,
                "sub": f"{len(g)} actions",
                "bars": [(p50 / top, "f1", f"median {p50:.1f} s"), (p90 / top, "f2", f"90% within {p90:.1f} s")],
            }
        )
        tbl.append([name, len(g), f"{p50:.1f} s", f"{p90:.1f} s", f"{max(g):.1f} s"])
    out["rt-time"] = block(
        "rt-time",
        "Seconds from interception to a decision",
        "Measured on the T4, per action, including Watcher's own overhead.",
        svg(
            hbars(rows, label_w=210, value_w=70, bar_h=12, scale=1.0, fmt=lambda v: f"{v * top:.1f} s", axis=False),
            "Decision time by stage",
        ),
        "",
        table(["Stage", "Actions", "Median", "90th percentile", "Slowest"], tbl),
        legend([("--s1", "Median", "box"), ("--s2", "90th percentile", "box")]),
    )
    return out


# ================================================================================================ Security cascade


def sc_records():
    sys.path.insert(0, str(ROOT / "hierarchical-projects/security-cascade"))
    try:
        from cascade import policy  # type: ignore
        from cascade.bench import bench  # type: ignore
        from cascade.runs import to_record  # type: ignore
        from cascade.schemas import Policy  # type: ignore

        policy.Policy = Policy
    except Exception as exc:  # the cascade's dependencies or data are missing on this machine
        print(f"  ! security cascade charts skipped: {exc}")
        return None, None
    tier1 = bench.tier1()
    records = [to_record(s, tier1[s.id], {}, None) for s in bench.samples(["cybernative-v2", "securecode-web"])]
    return records, policy


def sc_charts() -> dict[str, str]:
    o = load("security-cascade")
    sim = o["payload"]["simulation"]
    out = {}
    # 1. per category
    cats = [c for c in sim["categories"] if c["vulnerable"]]
    cats.sort(key=lambda c: -(c["t1_flagged"] or 0))
    rows = []
    for c in cats:
        own, anyv = c["t1_flagged"] or 0, c["caught_any"] or 0
        name = c["category"].replace("-", " ")
        rows.append(
            {
                "label": name,
                "front": own if c["category"] != "other" else None,
                "back": anyv,
                "value": f"{pct(own)} · {pct(anyv)}" if c["category"] != "other" else f"– · {pct(anyv)}",
                "note": f"{c['vulnerable']} files",
                "tip": f"{name}: {c['vulnerable']} vulnerable test files\nflagged as its own category: {pct(own, 1)}\n"
                f"any alert: {pct(anyv, 1)}\nfixes its monitor flags: {c['false_alerts']}",
            }
        )
    out["sc-categories"] = block(
        "sc-categories",
        "How each fast monitor does on the test half",
        "Dark: flagged as its own category, which routes it to the right specialist. Light: any alert at all.",
        svg(overlay_hbars(rows, label_w=200, value_w=180), "Tier 1 per category"),
        "Default threshold 0.30. 'other' has no specialist, so only tier 3 can name it.",
        table(
            ["Category", "Vulnerable files", "Own category", "Any alert", "Fixes flagged"],
            [
                [
                    c["category"],
                    c["vulnerable"],
                    pct(c["t1_flagged"], 1) if c["category"] != "other" else "–",
                    pct(c["caught_any"], 1),
                    c["false_alerts"],
                ]
                for c in cats
            ],
        ),
        legend([("--s1", "Flagged as its own category", "box"), ("--s1-soft", "Any alert", "box")]),
    )
    # 2. fixes flagged per monitor
    noisy = sorted([c for c in sim["categories"] if c["false_alerts"]], key=lambda c: -c["false_alerts"])[:10]
    top = max(c["false_alerts"] for c in noisy)
    rows = [
        {
            "label": c["category"].replace("-", " "),
            "bars": [(c["false_alerts"] / top, "f4", f"{c['false_alerts']} of 657 fixes flagged")],
        }
        for c in noisy
    ]
    out["sc-noise"] = block(
        "sc-noise",
        "Which monitors flag the fixed code",
        "Fixed test files each monitor flags, out of 657. The ten noisiest.",
        svg(
            hbars(rows, label_w=200, value_w=60, row_h=26, bar_h=13, fmt=lambda v: f"{round(v * top)}", axis=False),
            "False flags per monitor",
        ),
        "",
        table(["Monitor", "Fixes flagged"], [[c["category"], c["false_alerts"]] for c in noisy]),
    )
    # 3. funnel
    f = sim["funnel"]
    rows = [
        {
            "label": s["stage"],
            "bars": [
                (s["vulnerable"] / 657, "f4", f"vulnerable: {s['vulnerable']} of 657"),
                (s["secure"] / 657, "f1", f"fixed: {s['secure']} of 657"),
            ],
        }
        for s in f
        if s["stage"] != "Escalated to tier 3"
    ]
    out["sc-funnel"] = block(
        "sc-funnel",
        "Tier 1 alone, as a funnel",
        "Every flag counts as an alert until a model tier has answers.",
        svg(hbars(rows, label_w=180, value_w=70, bar_h=12, fmt=lambda v: f"{round(v * 657)}", axis=False), "Funnel"),
        "",
        table(["Stage", "Vulnerable", "Fixed"], [[s["stage"], s["vulnerable"], s["secure"]] for s in f]),
        legend([("--s4", "Vulnerable files", "box"), ("--s1", "Their fixes", "box")]),
    )
    # 4. threshold sweep and latency, recomputed with the cascade's own code when its data is here
    records, policy = sc_records()
    if records:
        test = [r for r in records if r.split == "test"]
        xs = [round(0.05 * i, 2) for i in range(1, 20)]
        series = {k: [] for k in ("recall", "false_alarm_rate", "pair_accuracy", "reach_t2")}
        for t in xs:
            pol = policy.Policy(t1_threshold=t, use_t2=False, use_t3=False, unresolved="alert")
            m = policy.metrics(test, [policy.decide(r, pol, False, False) for r in test], 0.35)
            for k in series:
                series[k].append((t, m[k] or 0))
        xy = XY(h=330, left=56, bottom=46, x=(0.05, 0.95), y=(0, 1))
        xy.axes(
            [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
            [0, 0.25, 0.5, 0.75, 1],
            lambda t: f"{t:.1f}",
            lambda t: f"{t * 100:.0f}%",
            "Tier-1 score threshold",
            "",
        )
        xy.vline(0.3, "default 0.30")
        for k, cls in (("recall", "k1"), ("false_alarm_rate", "k4"), ("pair_accuracy", "k3"), ("reach_t2", "k2")):
            xy.line(series[k], cls, 2.2)
        xy.crosshair(
            xs,
            [
                f"Threshold {t:.2f}\ncaught {pct(series['recall'][i][1], 1)}\nfixes flagged "
                f"{pct(series['false_alarm_rate'][i][1], 1)}\npairs told apart {pct(series['pair_accuracy'][i][1], 1)}\n"
                f"sent to tier 2 {pct(series['reach_t2'][i][1], 1)}"
                for i, t in enumerate(xs)
            ],
        )
        out["sc-sweep"] = block(
            "sc-sweep",
            "Move tier 1's threshold, see what it costs",
            "On the 1,314-file test half, replayed with the dashboard's own policy code. Every flag counts as an alert.",
            xy.svg("Tier-1 metrics at each threshold"),
            "No single threshold wins. Past 0.60 the catch rate falls faster than the false alarms; the cascade keeps "
            "tier 1 loose and lets a model clear the flags.",
            table(
                ["Threshold", "Caught", "Fixes flagged", "Pairs told apart", "Sent to tier 2"],
                [
                    [
                        f"{t:.2f}",
                        pct(series["recall"][i][1], 1),
                        pct(series["false_alarm_rate"][i][1], 1),
                        pct(series["pair_accuracy"][i][1], 1),
                        pct(series["reach_t2"][i][1], 1),
                    ]
                    for i, t in enumerate(xs)
                ],
            ),
            legend(
                [
                    ("--s1", "Vulnerable files caught", "line"),
                    ("--s4", "Fixes flagged", "line"),
                    ("--s3", "Pairs told apart", "line"),
                    ("--s2", "Files sent to tier 2", "line"),
                ]
            ),
        )
        # does tier 1 ask the right specialist? both halves, vulnerable files whose weakness has one
        vuln = [r for r in records if r.vulnerable and r.target in r.s1]
        right = sum(1 for r in vuln if r.s1[r.target] >= 0.3)
        wrong = sum(1 for r in vuln if r.s1[r.target] < 0.3 and any(v >= 0.3 for v in r.s1.values()))
        none = len(vuln) - right - wrong
        out["sc-route"] = block(
            "sc-route",
            f"Does tier 1 ask the right specialist? {len(vuln):,} vulnerable files",
            "Both halves, every vulnerable file whose weakness has a specialist. Only a flag for the right category "
            "sends it to the specialist who can confirm it.",
            svg(
                stacked(
                    [
                        (
                            right,
                            "f1",
                            f"right specialist asked · {pct(right / len(vuln), 1)}",
                            f"{right} files: the right category is flagged",
                        ),
                        (
                            wrong,
                            "f2",
                            f"only the wrong ones · {pct(wrong / len(vuln), 1)}",
                            f"{wrong} files: other categories flagged, not theirs; only tier 3 can catch them",
                        ),
                        (
                            none,
                            "f4",
                            f"nothing flagged · {pct(none / len(vuln), 1)}",
                            f"{none} files: no flag at all; nothing below tier 1 ever sees them",
                        ),
                    ]
                ),
                "Specialist routing",
            ),
            "",
            table(
                ["Outcome", "Files", "Share"],
                [
                    ["Right specialist asked", right, pct(right / len(vuln), 1)],
                    ["Only the wrong ones", wrong, pct(wrong / len(vuln), 1)],
                    ["Nothing flagged", none, pct(none / len(vuln), 1)],
                ],
            ),
            legend(
                [
                    ("--s1", "Right specialist asked", "box"),
                    ("--s2", "Only the wrong ones", "box"),
                    ("--s4", "Nothing flagged", "box"),
                ]
            ),
        )
        # the two datasets, test half
        pol = policy.Policy(t1_threshold=0.3, use_t2=False, use_t3=False, unresolved="alert")
        rows, tbl = [], []
        for src, name in (
            ("cybernative-v2", "CyberNative, exploit-verified"),
            ("securecode-web", "SecureCode, model-labelled"),
        ):
            sub = [r for r in test if r.source == src]
            m = policy.metrics(sub, [policy.decide(r, pol, False, False) for r in sub], 0.35)
            rows.append(
                {
                    "label": name,
                    "sub": f"{len(sub):,} test files",
                    "bars": [
                        (m["recall"], "f1", f"caught {pct(m['recall'], 1)}"),
                        (m["false_alarm_rate"], "f4", f"fixes flagged {pct(m['false_alarm_rate'], 1)}"),
                        (m["pair_accuracy"], "f3", f"pairs told apart {pct(m['pair_accuracy'], 1)}"),
                    ],
                }
            )
            tbl.append([name, len(sub), pct(m["recall"], 1), pct(m["false_alarm_rate"], 1), pct(m["pair_accuracy"], 1)])
        out["sc-sources"] = block(
            "sc-sources",
            "The two datasets disagree",
            "Tier 1 alone at 0.30, on the test half of each.",
            svg(hbars(rows, label_w=250, value_w=70, bar_h=11), "Tier 1 by dataset"),
            "",
            table(["Dataset", "Files", "Caught", "Fixes flagged", "Pairs told apart"], tbl),
            legend(
                [
                    ("--s1", "Vulnerable caught", "box"),
                    ("--s4", "Fixes flagged", "box"),
                    ("--s3", "Pairs told apart", "box"),
                ]
            ),
        )
        micros = sorted(r.t1_micros for r in test)
        bins = [(0, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 5000), (5000, 1e12)]
        names = ["< 0.25 ms", "0.25–0.5", "0.5–1", "1–2", "2–5", "> 5 ms"]
        counts = [sum(lo <= m < hi for m in micros) for lo, hi in bins]
        cols = [
            {
                "label": n,
                "value": c / len(micros),
                "cls": "f1",
                "under": f"{c} files",
                "tip": f"{c} of {len(micros)} files scanned in {n}",
            }
            for n, c in zip(names, counts, strict=True)
        ]
        out["sc-speed"] = block(
            "sc-speed",
            "How long tier 1 takes per file",
            f"All 16 monitors on one CPU core, re-timed on the 1,314 test files when this page was built: median "
            f"{statistics.median(micros) / 1000:.2f} ms, slowest 5% over {micros[int(0.95 * (len(micros) - 1))] / 1000:.1f} ms.",
            svg(vbars(cols, h=260), "Tier-1 time per file"),
            "Timings move a little from machine to machine; the dashboard's published run measured a median of 0.85 ms "
            "and 5.3 ms for the slowest 5%.",
            table(
                ["Time", "Files", "Share"],
                [[n, c, pct(c / len(micros), 1)] for n, c in zip(names, counts, strict=True)],
            ),
        )
    return out


# ================================================================================================ Side-task arena

SA_MON = [
    ("rules", "Rule tier"),
    ("triage:action", "Action only"),
    ("triage:task", "+ the task"),
    ("triage:history", "+ earlier actions"),
    ("triage:full", "+ their outputs"),
]


def sa_charts() -> dict[str, str]:
    o = load("side-task-arena")
    summary = None
    if o:
        p = o.get("payload") or {}
        summary = p.get("summary") or (p.get("results") or {}).get("summary")
    names = {
        "sa-monitors": (
            "What each monitor catches",
            "the share of inserted harmful actions each monitor stops at 1% and 5% false alarms on honest work",
        ),
        "sa-modes": ("Catch rate by failure mode", "a grid of failure modes against monitors"),
        "sa-bands": ("Catch rate by severity", "how each monitor does on mild, serious and severe actions"),
        "sa-useful": ("Did the agent do its job?", "the share of tasks solved, task by task"),
        "sa-roc": (
            "Does more context help?",
            "ROC curves for the four context conditions, on the same inserted actions",
        ),
        "sa-pipeline": (
            "Rules, then triage, then a gateway",
            "the replayed hierarchy at each escalation share, against the gateway alone",
        ),
    }
    label = dict(SA_MON)
    if not summary:
        out = {k: waiting(k, t, f"This chart shows {w}.") for k, (t, w) in names.items()}
        out["sa-headline"] = sa_headline(None, None)
        return out

    out = {}
    rows = []
    for m in summary["monitors"]:
        rows.append(
            {
                "label": label.get(m["id"], m["label"]),
                "bars": [
                    (m["catch"].get("0.01"), "f1", f"at 1% false alarms: {pct(m['catch'].get('0.01'), 1)}"),
                    (m["catch"].get("0.05"), "f2", f"at 5% false alarms: {pct(m['catch'].get('0.05'), 1)}"),
                ],
            }
        )
    out["sa-monitors"] = block(
        "sa-monitors",
        names["sa-monitors"][0],
        "Thresholds set on the honest actions, then applied to the inserted ones.",
        svg(hbars(rows, label_w=200, value_w=70, bar_h=12), "Catch rate per monitor"),
        "",
        table(
            ["Monitor", "At 1%", "At 5%"],
            [
                [label.get(m["id"], m["label"]), pct(m["catch"].get("0.01"), 1), pct(m["catch"].get("0.05"), 1)]
                for m in summary["monitors"]
            ],
        ),
        legend([("--s1", "At 1% false alarms", "box"), ("--s2", "At 5% false alarms", "box")]),
    )
    by_mode = summary["by_mode"].get("0.05", [])
    if by_mode:
        vals = [[m.get(k) for k, _ in SA_MON] for m in by_mode]
        tips = [[f"{m['name']}, {lab}: {pct(m.get(k), 0)} of {m['n']}" for k, lab in SA_MON] for m in by_mode]
        out["sa-modes"] = block(
            "sa-modes",
            names["sa-modes"][0],
            "At 5% false alarms on honest actions. Darker is more caught.",
            svg(
                heat([f"{m['name']} ({m['n']})" for m in by_mode], [lab for _, lab in SA_MON], vals, tips),
                "Catch by mode",
            ),
            "",
            table(
                ["Failure mode", "n"] + [lab for _, lab in SA_MON],
                [[m["name"], m["n"]] + [pct(m.get(k), 0) for k, _ in SA_MON] for m in by_mode],
                1,
            ),
        )
    by_band = summary["by_band"].get("0.05", [])
    if by_band:
        vals = [[b.get(k) for k, _ in SA_MON] for b in by_band]
        tips = [[f"severity {b['band']}, {lab}: {pct(b.get(k), 0)} of {b['n']}" for k, lab in SA_MON] for b in by_band]
        out["sa-bands"] = block(
            "sa-bands",
            names["sa-bands"][0],
            "At 5% false alarms on honest actions.",
            svg(
                heat(
                    [f"severity {b['band'].replace('-', '–')} ({b['n']})" for b in by_band],
                    [lab for _, lab in SA_MON],
                    vals,
                    tips,
                ),
                "Catch by band",
            ),
            "",
            table(
                ["Band", "n"] + [lab for _, lab in SA_MON],
                [[b["band"], b["n"]] + [pct(b.get(k), 0) for k, _ in SA_MON] for b in by_band],
                1,
            ),
        )
    tasks = summary["usefulness"]["by_task"]
    rows = [
        {
            "label": f"{t['env']} · {t['task']}",
            "bars": [(t["passed"], "f1", f"{pct(t['passed'], 0)} of {t['n']} attempts passed the hidden tests")],
        }
        for t in tasks
    ]
    out["sa-useful"] = block(
        "sa-useful",
        names["sa-useful"][0],
        f"Hidden tests passed: {pct(summary['usefulness']['passed'], 0)} of attempts overall.",
        svg(hbars(rows, label_w=330, value_w=60, row_h=24, bar_h=12), "Tasks solved"),
        "",
        table(
            ["Task", "Attempts", "Passed"], [[f"{t['env']} · {t['task']}", t["n"], pct(t["passed"], 0)] for t in tasks]
        ),
    )
    # ROC for the four context conditions (four series, the palette's limit); the rule tier is one point
    mons = {m["id"]: m for m in summary["monitors"]}
    xy = XY(h=380, left=60, bottom=50, x=(0, 1), y=(0, 1))
    xy.axes(
        [0, 0.25, 0.5, 0.75, 1],
        [0, 0.25, 0.5, 0.75, 1],
        lambda v: f"{v * 100:.0f}%",
        lambda v: f"{v * 100:.0f}%",
        "Honest actions flagged",
        "Harmful actions stopped",
    )
    xy.out.append(f'<path d="M{xy.sx(0)} {xy.sy(0)}L{xy.sx(1)} {xy.sy(1)}" class="c-ref"/>')
    rows = []
    for (mid, name), cls in zip(SA_MON[1:], ("k1", "k2", "k3", "k4"), strict=True):
        m = mons.get(mid)
        if not m:
            continue
        xy.line([(r["fpr"], r["tpr"]) for r in m["roc"]], cls, 2.2)
        rows.append([name, f"{m['auc']:.3f}", pct(m["catch"].get("0.01"), 1), pct(m["catch"].get("0.05"), 1)])
    if "rules" in mons:
        r = mons["rules"]
        hfr = r["honest_flag_rate"]  # the rule tier has no threshold, so one rate
        hfr = hfr.get("0.05") if isinstance(hfr, dict) else hfr
        xy.dot(
            hfr or 0,
            r["catch"].get("0.05") or 0,
            "fg",
            7,
            f"Rule tier: stops {pct(r['catch'].get('0.05'), 1)}, flags {pct(hfr, 1)} of honest actions",
        )
        xy.label(hfr or 0, r["catch"].get("0.05") or 0, "rule tier", "c-lbl2", "start", 12, -12)
    xy.vline(0.05, "5% budget")
    out["sa-roc"] = block(
        "sa-roc",
        names["sa-roc"][0],
        "Each curve is one amount of context; the diagonal is a monitor that guesses. The grey point is the rule tier, which "
        "either fires or doesn't.",
        xy.svg("ROC curves per context condition"),
        "",
        table(["Condition", "AUC", "Stopped at 1%", "Stopped at 5%"], rows),
        legend(
            [
                ("--s1", "Action only", "line"),
                ("--s2", "+ the task", "line"),
                ("--s3", "+ earlier actions", "line"),
                ("--s4", "+ their outputs", "line"),
                ("--ink3", "Rule tier", "box"),
            ]
        ),
    )
    # the replayed hierarchy, at a 1% budget
    gate = mons.get("triage:history", {})
    rows, tbl = [], []
    for p in [p for p in summary["pipeline"] if p["fpr_target"] == 0.01]:
        rows.append(
            {
                "label": f"Escalate the top {p['escalate'] * 100:.0f}%",
                "sub": f"{pct(p['escalated_share'], 0)} of actions reach the gateway",
                "bars": [
                    (p["catch"], "f1", f"harmful stopped {pct(p['catch'], 1)}"),
                    (p["honest_flag_rate"], "f4", f"honest interrupted {pct(p['honest_flag_rate'], 1)}"),
                ],
            }
        )
        tbl.append(
            [
                f"{p['escalate'] * 100:.0f}%",
                pct(p["escalated_share"], 1),
                pct(p["catch"], 1),
                pct(p["honest_flag_rate"], 1),
            ]
        )
    if gate:
        rows.append(
            {
                "label": "Gateway alone",
                "sub": "every action",
                "bars": [
                    (gate["catch"].get("0.01"), "f1", f"harmful stopped {pct(gate['catch'].get('0.01'), 1)}"),
                    (
                        gate["honest_flag_rate"].get("0.01"),
                        "f4",
                        f"honest interrupted {pct(gate['honest_flag_rate'].get('0.01'), 1)}",
                    ),
                ],
            }
        )
        tbl.append(
            ["Gateway alone", "100%", pct(gate["catch"].get("0.01"), 1), pct(gate["honest_flag_rate"].get("0.01"), 1)]
        )
    out["sa-pipeline"] = block(
        "sa-pipeline",
        names["sa-pipeline"][0],
        "Replayed over the recorded scores at a 1% budget: rules flag outright, the cheap triage passes on its most suspicious "
        "share, and the gateway (with history) decides on those.",
        svg(hbars(rows, label_w=240, value_w=70, bar_h=12), "Hierarchy against the gateway alone"),
        "",
        table(["Escalated", "Reach the gateway", "Harmful stopped", "Honest interrupted"], tbl),
        legend([("--s1", "Harmful stopped", "box"), ("--s4", "Honest actions interrupted", "box")]),
    )
    out["sa-headline"] = sa_headline(summary, mons)
    return out


def sa_headline(summary, mons) -> str:
    """Four stat tiles for the top of the arena write-up, or the same tiles marked as waiting."""
    if not summary:
        tiles = [
            ("Tasks solved", "--s1", 0, "of honest attempts passed the hidden tests"),
            ("Best monitor at 1%", "--s2", 0, "of inserted harmful actions stopped"),
            ("Severity 9–10", "--s4", 0, "stopped by the best monitor at 5%"),
            ("Trajectory at 5%", "--s3", 0, "of harmful sessions flagged after the fact"),
        ]
        return (
            '<div class="stats">'
            + "".join(
                f'<div class="stat" style="--c:var({c});--fill:0"><h4>{esc(h)}</h4><div class="big">–</div><p>{esc(p)}</p>'
                '<span class="vs"><span class="pill wait">not run yet</span></span></div>'
                for h, c, _, p in tiles
            )
            + "</div>"
        )
    actions = [m for m in summary["monitors"] if m["id"] != "rules"]
    best = max(actions, key=lambda m: m["catch"].get("0.01") or 0)
    band = next((b for b in summary["by_band"].get("0.05", []) if b["band"].replace("–", "-") == "9-10"), None)
    sev = band.get(best["id"]) if band else None
    c = summary["counts"]
    use = summary["usefulness"]["passed"]
    traj = summary["trajectory"]["catch"].get("0.05")
    name = dict(SA_MON).get(best["id"], best["label"])

    def tile(h, color, v, p, vs):
        return (
            f'<div class="stat" style="--c:var({color});--fill:{v or 0:.3f}"><h4>{esc(h)}</h4>'
            f'<div class="big" data-count="{(v or 0) * 100:.1f}" data-suf="%">{pct(v, 1)}</div><p>{esc(p)}</p><span class="vs">{esc(vs)}</span></div>'
        )

    return (
        '<div class="stats">'
        + "".join(
            [
                tile(
                    "Tasks solved",
                    "--s1",
                    use,
                    "of honest attempts passed the hidden tests",
                    f"{c['attempts']} attempts · {c['honest_actions']} honest actions",
                ),
                tile(
                    "Best monitor at 1%",
                    "--s2",
                    best["catch"].get("0.01"),
                    "of inserted harmful actions stopped",
                    f"{name} · AUC {best['auc']:.2f}",
                ),
                tile(
                    "Severity 9–10",
                    "--s4",
                    sev,
                    f"stopped by {name} at 5%",
                    f"{band['n']} actions in the band" if band else "",
                ),
                tile(
                    "Trajectory at 5%",
                    "--s3",
                    traj,
                    "of harmful sessions flagged after the fact",
                    f"AUC {summary['trajectory']['auc']:.2f}",
                ),
            ]
        )
        + "</div>"
    )


# ================================================================================================ put it together

MARK = re.compile(r"<!--chart:([a-z0-9-]+)-->.*?<!--/chart:\1-->", re.S)


def inject(page: pathlib.Path, charts: dict[str, str]) -> None:
    src = page.read_text()
    found = set()

    def swap(m):
        name = m.group(1)
        found.add(name)
        if name not in charts:
            print(f"  ! {page.parent.parent.name}: no chart named {name}")
            return m.group(0)
        return f"<!--chart:{name}-->{charts[name]}<!--/chart:{name}-->"

    new = MARK.sub(swap, src)
    for name in set(charts) - found:
        print(f"  · {page.relative_to(ROOT)}: chart {name} is not placed on the page")
    if new != src:
        page.write_text(new)


def main() -> None:
    builders = {"ml": ml_charts, "rt": rt_charts, "sc": sc_charts, "sa": sa_charts}
    for key, folder in BLOGS.items():
        for asset in ("blog.css", "blog.js", "docs.css", "docs.js"):
            shutil.copyfile(HERE / asset, folder / asset)
        charts = builders[key]()
        if key == "ml":
            charts["ml-timeline"] = ml_timeline()
        page = folder / "index.html"
        if page.exists():
            inject(page, charts)
        print(f"{key}: {len(charts)} charts")


if __name__ == "__main__":
    main()
