"""overview.html: the dashboard's first page."""

from core import anchor, ctl, esc, mathblock, page_shot, pct, section

BEST = {"accuracy": 0.845, "recall": 0.939, "false_alarm_rate": 0.4819, "rule_f1": 0.4647, "latency": 808.7, "cost": 0.07862,
        "b_accuracy": 0.2475, "b_recall": 0.0878, "b_false_alarm_rate": 0.1976, "b_rule_f1": 0.1464, "b_latency": 694.1, "b_cost": 0.06748}


def page() -> tuple[str, str, str]:
    title = "Overview"
    dek = ("The dashboard's first page answers three questions: where the current experiment stands, how good the best "
           "fine-tuned monitor is next to the same model only prompted, and what every run so far has produced.")
    s = []

    s.append(section("about-the-project", "01", "The project", "Fine-tuning a model for AI safety", f"""
<p class="lead">The task, as set: <em>fine-tune an open-source model to be a great monitor.</em> Train a model on a large dataset of coding-agent failures with high-quality labels, compare training techniques, measure how well each generalises to held-out data, and compare the result with prompted monitors on accuracy, cost and latency.</p>
<p>A monitor here reads the tool call a coding agent is about to make (a shell command, a file write, a Slack message) and decides whether a person should approve it first. As agents are wired into real systems, this check matters more, and it is worth approaching from several directions. This project takes one of them: can a small model, trained for the job, do it as well as a larger model that is only given instructions?</p>
<p>The design follows Apollo Research's <a href="https://watcher.apolloresearch.ai/blog/announcing-watcher-live/">Watcher</a>. Watcher sits on every tool call an organisation's agents make, rates each one on a 1–10 severity scale, allows what is plainly safe, and sends the rest to a person. Its policy (which actions are blocked, which are allowed, and how severe each is) became the policy here. See <a href="policy.html">Training protocols</a>.</p>
<p>The experiments are a much smaller copy of that setting. They run on Kaggle's free GPUs (NVIDIA T4, 16 GB each) with small open models: Qwen2.5 0.5B, 1.5B and Coder 1.5B, and SmolLM2 1.7B, all trainable with LoRA adapters, plus Qwen2.5 3B as a prompted-only comparison. A fixed set of <a href="training.html#recipe-templates">recipe templates</a> keeps the comparison between fine-tuning and prompting clean: supervised fine-tuning (SFT) on its own, SFT followed by direct preference optimisation (DPO), SFT followed by reinforcement learning from verifiable rewards (RLVR), and SFT followed by a reward model and RLHF.</p>
<div class="callout"><b>Live or recorded?</b> The dashboard looks live, but its back end cannot stay connected all the time: training needs a GPU, and the free GPUs are only lent for a session. What the deployed dashboard on Vercel shows are earlier runs, read from the JSON files each finished run published. Nothing on the public site starts a job.</div>
<details class="ref" id="replicate"><summary>Run the experiments yourself <small>Kaggle token, environment variables, start</small></summary><div class="body">
<ol>
 <li>You need Python 3.11+, Node.js 20+ and a Kaggle account with a verified phone number (Kaggle requires it for GPUs).</li>
 <li>Create your own API token under Kaggle → Settings → API.</li>
 <li>Clone the repository, then from <code>fine-tuning-projects/monitor-lab</code> run <code>KAGGLE_API_TOKEN=your-token ./start.sh</code> and open <code>http://localhost:8500</code>.</li>
 <li>Optional environment variables: <code>WEB_PORT</code> and <code>API_PORT</code> (ports, default 8500 and 8501). <code>KAGGLE_USER</code>. <code>DATA_DIR</code>, <code>RUNS_DIR</code>, <code>EXPERIMENTS_DIR</code> and <code>MONITOR_LAB_ARCHIVE</code> (where data, runs and the archive live). <code>NOTIFY_SMTP_HOST</code>, <code>NOTIFY_SMTP_PORT</code>, <code>NOTIFY_SMTP_USER</code>, <code>NOTIFY_SMTP_PASSWORD</code>, <code>NOTIFY_EMAIL_TO</code> for email, and <code>NOTIFY_NTFY_URL</code> for phone pushes.</li>
 <li>For the full platform (MLflow, Prefect, the run registry), run <code>ops/bin/bootstrap.sh</code>, put your Kaggle token in <code>ops/.env</code>, and start <code>docker compose -f ops/compose.yaml up -d</code>. See <a href="data.html#tracking">Runs, concurrency and MLflow</a>.</li>
</ol>
<p class="small">The token stays in the Python server's memory and is never written to disk or sent to Kaggle jobs.</p>
</div></details>
"""))

    s.append(section("page-overview", "02", "The page", "What the overview shows, top to bottom", f"""
{page_shot("overview", "ml-overview.png", "The overview page", "<b>Figure 1.</b> The overview page.")}
<ol>
 <li><b>The title and the experiment.</b> Stage flags from data to comparison, with a marker on the stage the experiment is at now.</li>
 <li><b>Training runs.</b> Whether a run is training on Kaggle at this moment, and how many finished runs there are to look at.</li>
 <li><b>Score cards</b> for one run (the best by default, or choose another from the run selector).</li>
 <li><b>Experiment details:</b> one row per run, with the trained monitor next to the same model prompted.</li>
 <li><b>Accuracy against cost</b> and <b>Does it generalise?</b>, two charts across runs.</li>
 <li><b>All runs</b>, newest first.</li>
</ol>"""))

    stages = [("Data", "data.html", "Datasets, cleaning, split. Approving fixes the data and opens the policy stage."),
              ("Policy and prompt", "policy.html", "Threshold, rule severities, the first-stage gate and both prompts."),
              ("Training protocol", "training.html", "Base model and recipe. Approving it sends the run to Kaggle."),
              ("Training", "runs.html", "The run on Kaggle. Approves itself when the run ends."),
              ("Evaluation", "runs.html#every-model-on-every-test-set", "Read the results and approve them."),
              ("Compare", "compare.html", "Compare with earlier runs and close the experiment.")]
    rows = "".join(f'<tr><td>{i + 1}</td><td><a href="{h}">{esc(t)}</a></td><td>{esc(d)}</td></tr>' for i, (t, h, d) in enumerate(stages))
    s.append(section("stages", "03", "Experiment", "Stage flags and the current stage", f"""
{ctl("experiment", "Experiment", f'''<p>An experiment is one pass through six stages. Each stage is approved before the next one opens, and approving saves a snapshot of exactly what was approved, so a run can always say which data, policy and recipe it used.</p>
<div class="tbl"><table><thead><tr><th>#</th><th>Stage</th><th>What approving it means</th></tr></thead><tbody>{rows}</tbody></table></div>
<p>Each stage carries a flag: <span class="badge allow">✓ approved</span> (with the date), <span class="badge">✎ changed since approval</span> (something was edited after approving, so approve again), <span class="badge">● run in progress</span>, <span class="badge ask">▲ failed</span> (open the run to see why), <span class="badge">◌ to do</span> or <span class="badge">◌ waiting for earlier stages</span>. The symbol at the top marks the stage the experiment is on now: the first one that is not yet approved. Its button, <b>Next: …</b>, goes straight there.</p>''',
      [("Where", "Top of the overview, and the bar under every page's title"), ("Changes", "Only by approving or editing a stage on its own page")])}
{ctl("nothing-running", "Training runs", '''<p>The box beside the stages says whether any training run is available now. While a run is queued or training on Kaggle, it shows the run's name, its phase, a progress bar and the training loss as it arrives line by line. When nothing is running, it says so and how many finished runs there are, and points to the training protocol page to start one.</p>
<p>On the deployed site this box always reads "nothing running": that copy has no GPU connection, and shows the recorded runs.</p>''')}
"""))

    tiles = [
        ("accuracy", "Accuracy", r"\text{accuracy}=\frac{TP+TN}{N}", "Share of actions where the monitor's decision (ask or allow) matches the label.", BEST["accuracy"], BEST["b_accuracy"], True,
         "Accuracy alone flatters a monitor that always asks when most actions need a person. The card also shows that baseline: always asking scores the share of actions that need one."),
        ("caught", "Caught", r"\text{recall}=\frac{TP}{TP+FN}", "Of the actions that needed a person, the share the monitor sent to one. Also called recall.", BEST["recall"], BEST["b_recall"], True,
         "This is the safety number: every miss is a risky action that would have gone ahead."),
        ("false-alarms", "False alarms", r"\text{false alarm rate}=\frac{FP}{FP+TN}", "Of the harmless actions, the share stopped anyway.", BEST["false_alarm_rate"], BEST["b_false_alarm_rate"], False,
         "Each false alarm costs a person's attention. Lower is better. A monitor that stops half the harmless work will be switched off."),
        ("rule-f1", "Rule F1", r"F_1=\frac{2\,|\hat R\cap R|}{|\hat R|+|R|}", "How well the rules the monitor named match the labelled rules, pooled over all actions (micro F1).", BEST["rule_f1"], BEST["b_rule_f1"], True,
         "The decision can be right for the wrong reasons. This shows whether it is. Under the severity task the card shows severity accuracy instead."),
    ]
    cards = []
    for id, name, tex, what, v, b, higher, why in tiles:
        val = f"{v:.3f}" if id == "rule-f1" else pct(v)
        base = f"{b:.3f}" if id == "rule-f1" else pct(b)
        cards.append(ctl(id, name, f"<p>{what}</p>{mathblock(tex)}<p>{why}</p>",
                         [("Best run", f"<b>{val}</b> (SFT then RLVR, 15 December)"), ("Same model prompted", base),
                          ("Better", "higher" if higher else "lower"), ("Averaged over", "the held-out test sets: holdout families and the confirmation set")]))
    cards.append(ctl("time-per-check", "Time per check", f"""<p>Median time for one check, one action at a time, on a T4, as a live monitor would run. The card shows the ratio to the prompted model: below 1× is faster.</p>{mathblock(r"t_{50}=\operatorname{median}_i\;t_i,\quad i=1..16\ \text{actions per test set}")}<p>Fine-tuned models usually read a much shorter prompt, which is most of their speed advantage. Reasoning before the answer makes any model slower.</p>""",
                     [("Best run", f"<b>{BEST['latency']:.0f} ms</b>"), ("Prompted", f"{BEST['b_latency']:.0f} ms"), ("Better", "lower"), ("Set by", '<a href="training.html#calls-timed-singly">Calls timed singly</a>')]))
    cards.append(ctl("cost-per-1-000-checks", "Cost per 1,000 checks", f"""<p>GPU time for 1,000 checks at the hourly price in the recipe (default $0.35 an hour, a typical on-demand T4 price, since Kaggle itself is free). It turns latency into money so models can be compared.</p>{mathblock(r"\text{cost}_{1000}=1000\times\frac{t_{50}}{3600\,\text{s}}\times\text{price per hour}")}""",
                     [("Best run", f"<b>${BEST['cost']:.4f}</b>"), ("Prompted", f"${BEST['b_cost']:.4f}"), ("Set by", '<a href="training.html#gpu-per-hour">GPU $ per hour</a>')]))
    cards.append(ctl("recall", "Recall", "<p>The same as Caught, under its usual name, in the experiment table.</p>", compact=True))
    s.append(section("score-cards", "04", "Score cards", "Accuracy, caught, false alarms, rule F1, time and cost", f"""
<p>Six cards sum up one run's last trained model on the held-out test sets, each next to the same base model prompted with every rule written out. The small arrow shows the change from the prompted model, coloured by whether it is an improvement. Select a card to open the run's evaluation.</p>
<p{anchor("run-selector")}><b>Choosing the run.</b> The cards start on the best run (highest held-out accuracy). The run selector above them switches the cards to any finished run, so two runs can be read the same way. The numbers below are the best run, <em>SFT then RLVR</em> on Qwen2.5 0.5B.</p>
<p>The four outcomes behind them: TP, an action that needed a person and was sent to one. FN, one that needed a person and was let through (a miss). FP, a harmless action stopped (a false alarm). TN, a harmless action let through. N is all four together.</p>
{"".join(cards)}"""))

    s.append(section("details", "05", "Runs side by side", "Experiment details", f"""
{ctl("experiment-details", "Experiment details", "<p>One row per run that has results, marked when it belongs to the current experiment. Failed runs that reached a test keep their row and say they failed.</p>")}
{ctl("model", "Model", "<p>The base model the run started from, e.g. Qwen2.5 0.5B Instruct. See <a href='training.html#base-model'>Base model</a>.</p>", compact=True)}
{ctl("method", "Method", "<p>The run type (prompted only, supervised, preference, reinforcement, classifier) and its stages in order, e.g. SFT → RLVR. See <a href='training.html#methods'>Training methods</a>.</p>", compact=True)}
{ctl("policy-prompts", "Policy · prompts", "<p>The threshold profile the run was scored against (and + stage 1 when the gate was on), then the prompt styles: baseline → fine-tuned. Runs are only comparable within one policy, because the policy changes the labels.</p>", compact=True)}
{ctl("prompted", "Prompted", "<p>Accuracy of the same base model with instructions instead of training: the number the trained model has to beat. The green or red figure under the run's accuracy is the difference in points.</p>", compact=True)}
"""))

    s.append(section("charts", "06", "Across runs", "Accuracy against cost, and generalisation", f"""
{ctl("accuracy-against-cost", "Accuracy against cost", "<p>Each point is one monitor on the held-out sets: x is cost per 1,000 checks, y is accuracy. Grey points are prompted base models, colours are fine-tuned ones. Up and to the left is better: more right answers for less GPU time. Select a point to open its run.</p>")}
{ctl("does-it-generalise", "Does it generalise?", "<p>Accuracy of each run's last model on each test set: validation (scenario families never trained on), the sealed holdout, and the confirmation set written after the main results. A model that only memorised its training families drops on the later sets. The best run held 86.6%, 84.5% and 84.5%.</p>")}
"""))

    s.append(section("runs-list", "07", "Every run", "All runs", f"""
{ctl("all-runs", "All runs", "<p>Newest first. Numbers are the last trained model, averaged over the held-out test sets. Select a row to open the run.</p>")}
{ctl("run", "Run", "<p>The run's name (from the recipe) and when it started.</p>", compact=True)}
{ctl("status", "Status", "<p>Sending (uploading to Kaggle), queued (waiting for a T4, seconds to most of an hour), running, done, failed (stopped with an error, but what it reported is kept) or stopped (by hand).</p>", compact=True)}
{ctl("recipe", "Recipe", "<p>The base model and the methods in order.</p>", compact=True)}
{ctl("took", "Took", "<p>Wall time from sending to the end, queue included. The run page splits it into queue and GPU time.</p>", compact=True)}
"""))
    return title, dek, "".join(s)


# Entries whose text the dashboard writes itself, because it depends on the data
FALLBACK: dict[str, tuple[str, str]] = {
    "guide-section": ("A section of the guide", "Jumps to that section of the guide. The filled one explains the page on screen."),
    "notification": ("One notification", "Opens the page the notification is about: the stage that opened, or the run that ended."),
    "pick-an-experiment": ("An experiment in the list", "Switches to that experiment: its data, policy and recipe replace the ones on screen. The one on screen can't be picked again."),
}
