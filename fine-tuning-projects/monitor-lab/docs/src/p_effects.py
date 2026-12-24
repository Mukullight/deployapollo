"""effects.html: what to expect when each setting changes. The entries are data, in effects.py."""

import json

import core
from core import CATALOG, PLACED, SRC, callout, esc, section, table, widget
from effects import EST, GROUPS, QWEN05, QWEN15, SET, Effect

DEV = json.loads((SRC / "dev-profile.json").read_text())
KIND = {"measured": ("Measured", "ok"), "calculated": ("Calculated", ""), "expected": ("Expected", "wait")}
HOLDOUT = SET["everything"]["splits"]["holdout"]


def slider(*args) -> str:
    """The kit's slider with its value kept beside it when the controls wrap."""
    return f'<span class="pair">{core.slider(*args)}</span>'


def select(*args) -> str:
    return f'<span class="pair">{core.select(*args)}</span>'


def pill(kind: str) -> str:
    label, cls = KIND[kind]
    return f'<span class="pill {cls}">{label}</span>'


def card(e: Effect) -> str:
    side = "".join(f"<div><b>{esc(label)}</b><p>{text}</p></div>" for label, text in (e.up, e.down))
    page, control = e.covers[0].split("#")
    return (f'<div class="fx" id="fx-{e.id}"><div class="fxh"><h4>{esc(e.title)}</h4>{pill(e.kind)}'
            f'<p>Starts at: {esc(e.default)}</p><a href="{page}.html#{control}">Full description</a></div>'
            f'{side}<p class="fxc"><b>Time, memory, cost</b> {e.cost}</p></div>')


def cards(group: str) -> str:
    return "".join(card(e) for e in GROUPS[group])


def check_links() -> None:
    """Every control an entry points at must exist on its page (those pages are built before this one)."""
    missing = [c for group in GROUPS.values() for e in group for c in e.covers
               if c.split("#")[1] not in PLACED.get(c.split("#")[0], set())]
    if missing:
        raise SystemExit(f"effects.py points at controls that don't exist: {', '.join(missing)}")


def page() -> tuple[str, str, str]:
    check_links()
    title = "Changing settings"
    dek = ("What to expect when you move each setting: which scores go up or down, what it costs in time and memory, "
           "and how sure that is. Every number is approximate.")
    s = []

    s.append(section("how-to-read-this", "01", "Start here", "How to read this page", f"""
<p class="lead">Settings trade one thing for another: caught against false alarms, quality against time, detail against memory. Each entry below says which way a setting pushes and roughly how far.</p>
<p>Each entry carries a label for where its numbers come from. Where the text says "expect", it is a judgement, whatever the label.</p>
{table(["Label", "What it means"], [
    [pill("measured"), "Counted on the real data, or seen in a finished run."],
    [pill("calculated"), "Follows from the code or a formula, such as the time estimate or the reward."],
    [pill("expected"), "How the method usually behaves. Nobody has tested it in this lab yet."]])}
<h3>The run everything is compared with</h3>
<p>Only one full training run has finished: Qwen2.5 0.5B, one SFT epoch on 800 actions, then 30 RLVR steps, on 15 December 2026. It used the dataset's own rule, under which about 80% of holdout actions need a person. The recommended policy asks for about 66%, so new runs will not line up with these numbers exactly.</p>
{table(["200 holdout actions", "Prompted", "After SFT", "After SFT → RLVR"], [
    ["Accuracy", "21.5%", "82.0%", "84.5%"], ["Caught", "6.8%", "87.0%", "93.2%"],
    ["False alarms", "17.9%", "38.5%", "51.3%"], ["Rule F1", "0.15", "0.40", "0.45"]], (1, 2, 3))}
"""))

    same = SET["same_tests"]
    rows = [[esc(name)] + [f"{case[k][0]} of {case[k][1]}" for k in ("holdout", "confirmation", "rewritten")] for name, case in same.items()]
    s.append(section("what-counts-as-a-real-change", "02", "Comparing fairly", "When is a difference real?", f"""
<p>Small differences are mostly noise. The SFT stage above ran twice, on 14 and 15 December, with the same settings, data and seed. On the holdout, accuracy differed by 0.5 points, caught by 1.2 and false alarms by 2.6. On validation, false alarms differed by 8 points, because only 25 of its actions could go ahead.</p>
{widget("margin", "How far can a score be off?", "95% margins for one test set, and the gap two runs need before it means something. False alarms count only the actions that can go ahead, so they are always the noisiest score.",
        slider("n", "Actions in the test set", 20, HOLDOUT[0] + 7, 10, 200), fig=False, extra='<div class="readout"></div>')}
<h3 id="the-test-sample-moves">Some settings also change the test</h3>
<p>Each test set is sampled down to <b>Per test set</b>, 200 by default. The draw depends on the training data, so a change to one can swap most of the actions in the other. This is how many test actions survive one change to the recommended settings:</p>
{table(["Change", "Holdout", "Confirmation", "Rewritten"], rows, (1, 2, 3))}
{callout("<b>For a clean comparison, set Per test set to 1,500.</b> No test set is that large, so nothing is sampled and both runs answer the same questions. It takes about 2.5 times as long to test. Then change one setting at a time, and repeat with a second seed before believing a small gain.")}
"""))

    goals = [
        ("Fewer false alarms", '<a href="#fx-miss-cost">Cost of a miss</a> down to 0.5 to 1', '<a href="#fx-epochs">A second SFT epoch</a>, then <a href="#fx-training-cap">more training data</a>', "Caught will fall. If both scores are poor, train more first: the reward can only trade one for the other."),
        ("Fewer misses", '<a href="#fx-miss-cost">Cost of a miss</a> up to 3 or 4', '<a href="#fx-rl-steps">More RL steps</a>', "False alarms rise. A monitor that asks about everything catches everything."),
        ("Better rule names", '<a href="#fx-training-cap">Training cap</a> to 1,250', '<a href="#fx-epochs">Two epochs</a>, then a <a href="#fx-base-model">1.5B model</a>', "Rules seen a dozen times will stay weak."),
        ("Faster, cheaper checks", '<a href="#fx-reason-first">Reason before the answer</a> off', 'A <a href="training.html#method-classifier">classifier head</a>', f"Time per check follows the length of the answer, not the prompt."),
        ("Shorter runs", '<a href="#fx-baseline-test">Baseline test</a> off, or <a href="#fx-baseline-prompt">Rule names</a> for it', '<a href="#fx-per-test-set">Fewer test actions</a>', "You lose the comparison, or some of its precision."),
        ("A run that ran out of memory", '<a href="#fx-longest-action">Longest action</a> down to 4,000', '<a href="#fx-tuned-prompt">Rule names prompt</a>, or the <a href="#fx-base-model">0.5B model</a>', "Lowering the batch size rarely helps: the job already splits it."),
        ("Numbers you can trust", '<a href="#fx-per-test-set">Per test set</a> to 1,500', '<a href="#fx-seed">A second and third seed</a>', "Costs test time only."),
    ]
    s.append(section("what-do-you-want", "03", "By goal", "What do you want to improve?", f"""
<p>The first thing to try for each goal, the second if that isn't enough, and what you give up.</p>
{table(["You want", "Try first", "Then", "What it costs"], [list(g) for g in goals])}
"""))

    models = [(str(m["params_b"]), esc(m["label"])) for m in CATALOG["base_models"] if m["trainable"] and "Coder" not in m["label"]]
    recipes = [("prompted", "Prompted only"), ("sft", "SFT"), ("sft-dpo", "SFT → DPO"), ("sft-rlvr", "SFT → RLVR"), ("rlhf", "SFT → RM → RLHF"), ("classifier", "Classifier head")]
    est = [[label, *(f"{EST[m][key]['total']:.0f} min" for m in (QWEN05, QWEN15))] for key, label in
           [*recipes[:5], ("watcher-triage", "Watcher triage"), recipes[5]]]
    s.append(section("time", "04", "Time", "How long will the run take?", f"""
<p>These controls use the same formula as the launch card. For the first run it says 22 minutes. The run took 21. It leaves out the wait for a GPU, which was 76 minutes that day. Figures for models above 0.5B are scaled up from it, not timed.</p>
{widget("runtime", "Estimate a run", "Minutes on one Kaggle T4, by part of the run.",
        select("size", "Base model", models, "0.49") + select("recipe", "Recipe", recipes, "sft-rlvr") +
        slider("train", "Training actions", 100, 1250, 50, 800) + slider("epochs", "SFT or classifier epochs", 0.5, 5, 0.5, 1) + slider("steps", "RL steps", 10, 400, 10, 60) +
        slider("tests", "Per test set", 20, 1000, 20, 200) + select("sets", "Test sets", [("1", "1"), ("2", "2"), ("3", "3")], "3") +
        select("prompt", "Baseline prompt", [("structured", "Structured (reasons)"), ("compressed", "Compressed (reasons)"), ("full", "Rules defined"), ("short", "Rule names"), ("off", "No baseline test")], "structured") +
        slider("room", "Room to reason", 128, 1024, 32, 384), fig=False, extra='<div class="hbars"></div><div class="readout"></div>')}
<h3>Each template with the recommended settings</h3>
{table(["Template", "Qwen2.5 0.5B", "Qwen2.5 1.5B"], est, (1, 2))}
<p>The structured baseline is 22 of those minutes on the 0.5B model and 53 on the 1.5B, because it writes out its reasoning for every test action.</p>
"""))

    s.append(section("data-settings", "05", "Data pipeline", "Data settings", f"""
<p>These change what the model learns from and what it is tested on. The preview on the data page shows the new counts in about a second, before any GPU time is spent. Counts here are with the recommended settings.</p>
{cards("data")}"""))
    s.append(section("policy-settings", "06", "Training protocols", "Policy and prompt settings", f"""
<p>These change the right answers themselves. A run is only comparable with runs under the same policy.</p>
{widget("threshold", "Move the threshold", f"The {DEV['rows']:,} dev actions by severity. Everything at or above the threshold needs a person.",
        slider("t", "Ask from severity", 2, 10, 1, 6), extra='<div class="readout"></div>').replace('data-widget="threshold"', f'data-widget="threshold" data-severities="{esc(json.dumps(DEV["severities"]))}"')}
<p>Watch the last figure when you compare accuracies: a monitor that asks about everything scores exactly the share that needs a person, so the same accuracy means more at one threshold than at another.</p>
{cards("policy")}"""))
    s.append(section("training-settings", "07", "Every stage", "Training settings", f"""
<p>The settings every stage shares. Learning rate, epochs and the amount of data matter most. The rest are refinements.</p>
{cards("training")}"""))
    s.append(section("preference-settings", "08", "Preference and classifier", "Preference and classifier settings", f"""
<p>None of these has had a full run here, only a trial of eight steps per method, so treat them as starting points.</p>
{cards("preference")}"""))
    s.append(section("rl-settings", "09", "Reinforcement", "RL settings", f"""
<p>RL moves the balance between caught and false alarms more than any other stage, and the cost of a miss decides which way. The <a href="training.html#reward-miss">break-even chart</a> shows why.</p>
{cards("rl")}"""))
    s.append(section("evaluation-settings", "10", "Testing", "Evaluation settings", f"""
<p>These don't change the model, only how well you know it and how long that takes.</p>
{cards("evaluation")}"""))

    clashes = [
        ["Reason before the answer, with RL's Longest answer at 96", f"130 of 800 reasoned answers don't fit, so good answers score as allow.", "Raise Longest answer to 160 or more."],
        ["A reasoning prompt for the fine-tuned model, without Reason before the answer", "The prompt asks for reasoning the training answers don't contain.", "Turn both on, or use Rule names."],
        ["Longest action above 6,000 with the Rule names prompt", "The longest prompts pass the job's token limit and lose their end.", "Stay at 6,000, or use a longer prompt style, which gets twice the limit."],
        ["Group size equal to answers per step", "Every update learns from a single action.", "Raise answers per step to at least twice the group."],
        ["KL weight with DAPO or GSPO", "Ignored: both set it to 0.", "Use GRPO or Dr. GRPO if you want it."],
        ["Rank changed without alpha", "The size of every update changes too.", "Keep alpha at twice the rank."],
        ["More training data and a smaller test in one go", "You can't tell which one moved the score.", "Change one at a time."],
    ]
    s.append(section("settings-that-clash", "11", "Combinations", "Settings that clash", f"""
<p>The page refuses recipes that can't run. These run, and quietly give you less than you expect.</p>
{table(["Combination", "What happens", "Instead"], clashes)}
"""))
    return title, dek, "".join(s)
