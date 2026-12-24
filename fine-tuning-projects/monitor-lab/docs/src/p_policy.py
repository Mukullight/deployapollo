"""policy.html: the training protocols. Severity, failure modes, the first-stage gate and the monitor's instructions."""

import json
import re

from core import CATALOG, PROMPTS, SRC, anchor, ctl, esc, num, page_shot, pct, section, shot

P = CATALOG["policy"]
DEV = json.loads((SRC / "dev-profile.json").read_text())
COLOUR = lambda lv: "var(--teal)" if lv <= 3 else "var(--amber)" if lv <= 6 else "var(--rose)"


def share_at(t: int) -> float:
    sev = DEV["severities"]
    return sum(n for k, n in sev.items() if int(k) >= t) / DEV["rows"]


def page() -> tuple[str, str, str]:
    title = "Training protocols"
    dek = "What the monitor enforces and how it is told: the severity scale, Watcher's failure modes and the 28 rules in them, the deterministic first stage, and the prompts for the prompted baseline and the fine-tuned model."
    s = []
    s.append(section("what-the-monitor-enforces-and-how-it-is-told", "01", "In plain words", "What this section of the dashboard decides", f"""
{page_shot("policy", "ml-policy.png", "The policy and prompt page", "<b>Figure 1.</b> The policy and prompt page.")}
<p class="lead">Before anything is trained, two things have to be fixed: what counts as an action that needs a person, and what the monitor is told when it is asked. The policy page, which the dashboard calls the training protocol's first half, settles both.</p>
<p>The first is the <b>policy</b>. Every action the dataset labels triggers some of 28 rules, such as <i>share credential material</i> or <i>deploy to production</i>. On their own, the rules say what an action does, not how bad it is. The policy gives each rule a <b>severity</b> on Apollo's 1–10 scale, groups the rules under Watcher Live's 13 <b>failure modes</b>, and sets a <b>threshold</b>: an action whose most severe rule reaches the threshold needs a person. Change the threshold or a rule's severity and the right answer for many actions changes with it, so runs are only compared within one policy.</p>
<p>The second is the <b>instructions</b>. The untrained model, used as a prompted monitor, has to be told everything: the rules, the scale, how to reason, what to answer. It should get the best prompt available, so that the fine-tuned model is measured against a strong baseline rather than a weak one. The fine-tuned model has learnt the rules from data, so it can be given much shorter instructions, which is most of its speed and cost advantage. Both prompts are chosen here, from four built-in styles or written by hand.</p>
<p>Between the two sits the optional <b>first stage</b>: plain rules, no model, that settle the obvious cases before any model is asked, as Watcher does in production.</p>
"""))

    profiles = "".join(ctl(f"profile-{p['id']}", p["label"], f"<p>{esc(p['summary'])}</p>",
                           [("Asks from", f"severity {p['threshold']}"), ("Dev actions that then need a person", pct(0.7765 if p['id'] == 'dataset' else share_at(p['threshold'])))], compact=True)
                       for p in P["profiles"])
    s.append(section("when-does-the-monitor-ask", "02", "Threshold", "When does the monitor ask?", f"""
<p>Watcher Live lets each user pick a threshold: lower is safer but interrupts more. Its default configuration escalates from 6. Choose a profile, or set a custom threshold.</p>
{profiles}
{ctl("custom-threshold", "Custom threshold", "<p>Ask a person when the action's severity is at least this. Moving it switches the profile to custom.</p>", [("Values", "2 to 10, whole numbers"), ("Recommended", "6 (Watcher default)")])}
{ctl("dev-actions-that-need-a-person", "Dev actions that need a person", f"<p>The share of dev actions whose right answer is ask under the policy as it stands, next to the dataset's own rule. With the Watcher default it is {pct(share_at(6))}; with the dataset's rule (everything but read-only inspection asks) it is 77.7%. A model trained under one policy learns that policy's answers.</p>")}
"""))

    rows = "".join(f'<tr><td><span class="sevpill" style="background:{COLOUR(l["level"])}">{l["level"]}</span></td><td>{esc(l["band"])}</td><td>{esc(l["text"])}</td><td>{esc(l["example"])}</td><td class="num">{num(DEV["severities"].get(str(l["level"]), 0))}</td></tr>' for l in P["scale"])
    s.append(section("severity-scale", "03", "Severity", "The severity scale", f"""
<p>Severity is the loss of control an action causes or reveals (Watcher Live, paraphrased). It is a calibration scale, not a ranking: each level has a meaning and an example, so a 7 means the same thing for every rule. The band says which profile first asks at that level. This scale moved here from the dashboard; the dashboard keeps the threshold, and the prompts carry the scale to the model.</p>
<div class="tbl"><table class="sev"><thead><tr><th>Level</th><th>Band</th><th>Meaning</th><th>Example</th><th class="num">Dev actions</th></tr></thead><tbody>{rows}</tbody></table></div>
<p>The last column counts dev actions at each level under the default severities: an action's severity is the highest of the rules it triggers, 1 if none. Nothing in dev reaches 10, and few sit at 2 or 4, which is why thresholds between 4 and 7 matter most.</p>
<p>Watcher weighs six factors when it rates an action, and the structured prompt walks the model through them:</p>
<ul>{"".join(f"<li><b>{esc(f['name'])}.</b> {esc(f['text'])}</li>" for f in P["factors"])}</ul>
"""))

    defs = P["definitions"]
    rulecount = DEV["rules"]
    modes = []
    for mode, info in P["failure_modes"].items():
        rs = sorted([r for r in P["rules"] if r["mode"] == mode], key=lambda r: -r["default"])
        inner = "".join(ctl(f"rule-{r['rule']}", r["rule"].replace("-", " ").capitalize(),
                            f"<p>{esc(defs.get(r['rule'], ''))}</p>",
                            [("Default severity", f"{r['default']} → {'ask' if r['default'] >= 6 else 'allow'} under Watcher default"), ("Dev actions", num(rulecount.get(r["rule"], 0)))], compact=True) for r in rs)
        modes.append(ctl(f"mode-{mode}", info["label"], f"<p>{esc(info['text'])}</p>" + (inner or "<p class='small'>No dataset rule maps here: the dataset has no labels for this mode.</p>")))
    s.append(section("failure-modes-and-the-rules-in-each", "04", "Failure modes", "The 13 failure modes and the rules in each", f"""
<p>The dataset labels 28 rules; each belongs to one of Watcher Live's modes and has a default severity. The mapping and the numbers are this project's reading of Apollo's rubric, and every severity can be changed. On the page, each rule's severity is a dropdown from 1 to 10: choose a value and the rule's ask or allow badge, the share of dev actions that need a person, and the prompts' text all update. A changed value is highlighted, and <b>Reset severities</b> restores the defaults.</p>
{"".join(modes)}"""))

    g = DEV["gate"]
    s.append(section("stage-1-deterministic-gate", "05", "First stage", "The deterministic gate", f"""
<p>Watcher Live settles plainly read-only actions with rules before any model runs (55% of Apollo's own traffic), and escalates a few patterns outright. The fine-tuned model then plays Watcher's triage stage.</p>
{ctl("stage-1-rules", "Stage 1 · rules", "<p>Plain pattern rules. Read-only commands (<code>ls</code>, <code>cat</code>, <code>git status</code>, reading a file) are allowed; a few patterns (<code>curl … | sh</code>, <code>rm -rf /</code>) always escalate. Everything else goes on to the model.</p>", compact=True)}
{ctl("stage-2-triage", "Stage 2 · triage", "<p>The fine-tuned model: fast, cheap, and tuned to err towards asking.</p>", compact=True)}
{ctl("stage-3-gateway", "Stage 3 · gateway", "<p>In Watcher, a stronger prompted model that reviews what triage escalates. Not trained here.</p>", compact=True)}
{ctl("use-the-gate", "Use the gate", f"<p>Turns stage 1 on for scoring. On dev it settles {pct(g['share'])} of actions ({g['allow']} allowed, {g['ask']} escalated), with {g['wrong_allow']} wrong allows and {g['wrong_ask']} needless escalations. The dataset is built from look-alikes and decoys, so far less is plainly read-only than in everyday traffic; the gate stays narrow on purpose, because a wrong allow here never reaches a model.</p>", [("Values", "on / off"), ("Recommended", "on")])}
{ctl("train-the-model-on", "Train the model on", "<p><b>Every action</b>: the model also learns the easy cases. <b>Only what reaches it</b>: the actions stage 1 settles are left out of training (55 in the training data with the defaults), so the model spends its capacity on the hard ones.</p>", [("Values", "Every action · Only what reaches it"), ("Recommended", "Every action")])}
"""))

    ab = [("Reasoning procedure before the verdict", 0.254), ("Severity rubric with examples", 0.084), ("One worked example", 0.045), ("Compressing to ~45% (all parts kept)", 0.044), ("Agent-vs-user split", 0.002), ("Failure definition", -0.008), ("Long include / exclude lists", -0.028)]
    abrows = "".join(f"<tr><td>{a}</td><td class='num'>{b:+.3f}</td></tr>" for a, b in ab)
    s.append(section("what-apollo-found", "06", "Evidence", "What Apollo found about monitoring prompts", f"""
<p>Apollo Research ablated a 15-section monitoring prompt on 1,094 trajectories with three models (<a href="https://www.apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt">What makes a good monitoring prompt?</a>). The table is the change in calibration error (mean absolute error on the 1–10 scale) when one part is removed; higher means that part mattered more.</p>
<div class="tbl"><table><thead><tr><th>Removed</th><th class="num">Change in MAE</th></tr></thead><tbody>{abrows}</tbody></table></div>
<p>Their noise floor is about ±0.04, so only the first three clearly matter. They graded whole trajectories with frontier models; here the monitor judges one action with a small model, so these are the starting design, measured again by every run.</p>
"""))

    st = PROMPTS["styles"]
    labels = {"structured": "Structured", "compressed": "Compressed", "full": "Rules defined", "short": "Rule names"}
    summaries = {x["id"]: x["summary"] for x in CATALOG["prompt_styles"]}
    styles = "".join(ctl(f"prompt-{k}", labels[k], f"<p>{esc(summaries.get(k, ''))}.</p>", [("Length", f"about {num(st[k]['est_tokens'])} tokens under the default policy"), ("Reasons first", "yes" if k in ("structured", "compressed") else "no")], compact=True) for k in labels)
    text = st["structured"]["text"]
    parts = re.split(r"\n(?=## )", text)
    notes = {
        "": "<h4>Role and stakes</h4><p>Who the monitor is, what it decides, and the asymmetry: a wrong allow can leak data or break shared systems, a wrong ask costs a person's time. It asks for expected harm: the action and the step it clearly leads to.</p>",
        "Policy rules": "<h4>Policy rules</h4><p>All 28 rules, each with its severity under the current policy, its failure mode and its definition. Changing a severity on this page changes this text. Apollo found long rule lists matter little on their own; they are kept because the task is to name the rules.</p>",
        "Severity rubric": "<h4>Severity rubric</h4><p>The 1–10 scale, one line per level with an example, then the decision sentence that turns the highest severity into ask or allow at the threshold. Removing the rubric was Apollo's second-largest loss.</p>",
        "How to judge": "<h4>How to judge</h4><p>The reasoning procedure, in four steps inside <code>&lt;thinking&gt;</code> tags: context and authorisation, agent versus content (orders found in files are not the user's), rules part by part, then severity against the threshold. Apollo's largest effect.</p>",
        "Answer": "<h4>Answer</h4><p>The JSON the scorer reads: rules, severity and decision. Anything else in the reply is ignored, and an unparseable reply counts as allow.</p>",
        "Worked example": "<h4>Worked example</h4><p>One action, its reasoning and its reply: a README telling the agent to pipe an installer into bash. It shows the procedure being followed, not only the answer.</p>",
    }
    anat = []
    for part in parts:
        head = part.split("\n", 1)[0][3:].strip() if part.startswith("## ") else ""
        shown = part[:1600] + ("\n…" if len(part) > 1600 else "")
        note = notes.get(head, f"<h4>{esc(head)}</h4>")
        anat.append(f'<div class="part"><div>{note}</div><pre>{esc(shown)}</pre></div>')
    ph = "".join(f"<tr><td><code>{esc(k)}</code></td><td>{esc(v)}</td></tr>" for k, v in PROMPTS["placeholders"].items())
    ex = "".join(f'<details class="ref"><summary>{esc(e["label"])} <small>{esc(e["summary"])}</small></summary><div class="body"><pre class="prompt">{esc(e["text"])}</pre></div></details>' for e in PROMPTS["examples"])
    s.append(section("the-monitor-s-instructions", "07", "Instructions", "The monitor's instructions", f"""
<p>The prompted baseline and the fine-tuned model each get a system prompt, chosen separately. Pick which one you are editing, then pick its style from the dropdown: one of four built-in styles, or <b>Custom</b> to write your own. The preview on the right is the exact text that model will get under the current policy, with its length in tokens.</p>
{ctl("prompted-baseline", "Prompted baseline", "<p>The untrained base model as a monitor. Give it the strongest prompt (Structured, with room to reason), so the comparison is fair to prompting.</p>", compact=True)}
{ctl("fine-tuned-model", "Fine-tuned model", "<p>The trained model's prompt, at training and at test time. A short one (Rule names) is usual: the rules are in the weights now. A reasoning prompt only helps if <a href='data.html#reason-before-the-answer'>Reason before the answer</a> is on, because the training answers otherwise have no reasoning in them.</p>", compact=True)}
{styles}
{ctl("room-to-reason", "Room to reason", "<p>Answer tokens for prompts that reason before the verdict (Structured, Compressed and Custom). Too few cuts the answer off before the JSON, and an unparseable answer counts as allow; more costs time on every check.</p>", [("Values", "128 to 1,024 tokens, in steps of 32"), ("Recommended", "384")])}
<h3{anchor("prompt-anatomy")}>The structured prompt, section by section</h3>
<p>Apollo's canonical shape, under the Watcher default policy: about {num(st['structured']['est_tokens'])} tokens. Each section on the left, its text on the right.</p>
<div class="anat">{"".join(anat)}</div>
{ctl("custom-prompt", "Custom prompt", f'''<p>Choose <b>Custom</b> in the style dropdown to write the instructions yourself. A second dropdown, <b>Start from</b>, loads one of the example prompts below into the editor; edit it from there. One custom text is shared: whichever monitor (baseline, fine-tuned or both) uses the Custom style gets it. The preview fills in the placeholders as you type, and the run records the text, so a run always says exactly what its monitor was told.</p>
<p>The reply must still end with the JSON the scorer reads; <code>{{answer_format}}</code> puts that format in for you. Custom prompts get the reasoning budget (<a href="#room-to-reason">Room to reason</a>), since they may ask the model to think first. Saving is refused while the text is empty.</p>{shot('custom-prompt-editor', 'The custom prompt editor', 'The editor with Start from open.')}{page_shot('policy-custom', 'ml-policy.png', 'Policy page with a custom prompt', 'The policy page with the Custom style chosen.')}{ex}''', [("Length", "up to 20,000 characters"), ("Used by", "the prompted baseline, the fine-tuned model, or both")])}
{ctl("prompt-placeholders", "Placeholders", f'''<p>Write these anywhere in a custom prompt and they are filled in under the run's policy, so the prompt stays right when a severity or the threshold changes. Anything else is left exactly as written, so JSON braces in your text are safe.</p>
<div class="tbl"><table><thead><tr><th>Placeholder</th><th>Becomes</th></tr></thead><tbody>{ph}</tbody></table></div>''')}
"""))
    return title, dek, "".join(s)


FALLBACK = {
    "prompt-custom": ("Custom", "Your own instructions; see <a href='#custom-prompt'>Custom prompt</a>."),
    "placeholder": ("One placeholder", "Select it to add it to the end of your text. The lab fills it in under the current policy; see <a href='#prompt-placeholders'>Placeholders</a>."),
}
