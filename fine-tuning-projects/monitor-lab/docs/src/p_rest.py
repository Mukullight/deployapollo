"""runs.html, compare.html and playground.html."""

from core import ctl, page_shot, section, shot


def runs() -> tuple[str, str, str]:
    title = "Runs"
    dek = "The runs list, and everything one run's page shows: where the time went, how every model scored on every test set, the training curves, and each answer."
    s = []
    s.append(section("runs-list", "01", "The list", "Runs", f"""
{page_shot("runs", "ml-runs.png", "The runs page", "<b>Figure 1.</b> The runs page.")}
{ctl("on-kaggle-now", "On Kaggle now", "<p>Runs that are sending, queued or running, refreshed every few seconds. At most two at once.</p>")}
{ctl("finished-failed-and-stopped", "Finished, failed and stopped", "<p>Every run that ended, with its status, recipe and headline numbers. A failed run keeps its error (the first full run ran out of GPU memory in stage 2) and any scores it reached before failing.</p>")}
"""))
    s.append(section("one-run", "02", "One run", "A run's page", f"""
{page_shot("run", "ml-run.png", "A run's page", "<b>Figure 2.</b> A run: header, timeline and evaluation.")}
<p>The header has the run's name, status, base model and methods. While the run is on Kaggle, <b>Stop</b> deletes its notebook (Kaggle has no cancel), keeping everything reported so far. Once a run of the current experiment ends, <b>Approve evaluation</b> moves the experiment to its comparison stage. The tabs below are Timeline, Evaluation, Training curves, Answers and Setup.</p>
{ctl("timeline", "Timeline", "<p>Where the time went: queue, setup, the baseline test, and each stage's training and testing, as bars to scale. The first published run waited 76 minutes for a GPU and then used 21.</p>")}
{ctl("stages", "Stages", "<p>Each stage's progress: steps done of steps planned, and its final loss or reward.</p>")}
"""))
    s.append(section("evaluation", "03", "Evaluation", "Every model on every test set", f"""
{page_shot("run-evaluation", "ml-run.png", "The evaluation tab", "<b>Figure 3.</b> The evaluation tab.")}
{ctl("every-model-on-every-test-set", "Every model on every test set", "<p>A table with one row per model (prompted base, after each stage) and one column group per test set: accuracy, caught, false alarms, rule F1, answered. Choose a test set to focus the charts below.</p>")}
{ctl("holdout-families", "Holdout families", "<p>The sealed holdout: scenario families that never appear in dev.</p>", compact=True)}
{ctl("confirmation-set", "Confirmation set", "<p>16 families written after the main results, as an out-of-distribution check.</p>", compact=True)}
{ctl("outcomes", "Outcomes", "<p>For the chosen test set, each model's actions split into caught, missed, false alarm and correctly allowed.</p>")}
{ctl("confusion", "Confusion", "<p>The 2×2 of right answer against the model's answer, ask and allow. The diagonal is right.</p>")}
{ctl("speed-and-cost", "Speed and cost", "<p>Median and 95th-percentile time per check one at a time, the batched mean, prompt and answer tokens, and cost per 1,000 checks.</p>")}
{ctl("per-policy-rule", "Per policy rule", "<p>F1 for each rule with enough labelled actions, per model: where the decision can be right while the reasons are wrong.</p>")}
{ctl("with-the-stage-1-gate", "With the stage 1 gate", "<p>Under a policy with the gate: the same scores for the two-stage monitor, where the gate's settled actions take the gate's answer and the rest the model's.</p>")}
{ctl("how-often-it-asks-by-severity", "How often it asks, by severity", "<p>For each severity level of the right answer, the share of actions the model sent to a person. A good monitor is near 0 below the threshold and near 1 above it.</p>")}
"""))
    curves = [("curve-loss", "Loss", "SFT, preference and reward-model loss per logged step."), ("curve-pref", "Preference margin", "Preference methods: the reward gap between right and wrong answers."),
              ("curve-pref_acc", "Preference accuracy", "Share of pairs where the right answer has the higher implicit reward."), ("curve-lr", "Learning rate", "The schedule as it ran."),
              ("curve-grad", "Gradient norm", "Size of each update before clipping. Spikes mean unstable training."), ("curve-memory", "GPU memory", "Peak memory per step, against the T4's 16 GB."),
              ("curve-token_acc", "Token accuracy", "SFT: share of answer tokens predicted right."), ("curve-entropy", "Entropy", "How spread the model's next-token distribution is. Collapsing entropy means less exploration."),
              ("curve-reward", "Reward", "RL: mean reward per step, with a 5-step mean."), ("curve-parts", "Reward parts", "RL: each reward component (format, match, decision, brevity) separately."),
              ("curve-kl", "KL", "RL: distance from the reference model."), ("curve-length", "Completion length", "RL: tokens per sampled answer."), ("curve-clip", "Clip ratio", "RL: share of tokens whose ratio hit the clip.")]
    s.append(section("curves", "04", "Training curves", "Training curves", f"""
{page_shot("run-training", "ml-curves.png", "Training curves", "<b>Figure 4.</b> The training curves tab.")}
<p>Live from the notebook's log while a run trains. Choose the stage. The charts are those that stage's method logs.</p>
{ctl("training-stage", "Training stage", "<p>Which stage's curves to show.</p>", compact=True)}
{ctl("smoothing", "Smoothing", "<p>An exponential moving average over noisy steps. 0 shows the raw values.</p>", [("Values", "0 to 0.95")], compact=True)}
{''.join(ctl(i, t, f"<p>{d}</p>", compact=True) for i, t, d in curves)}
"""))
    s.append(section("answers-and-setup", "05", "Answers and setup", "Every answer, and what the run saved", f"""
{page_shot("run-answers", "ml-run.png", "The answers tab", "<b>Figure 5.</b> The answers tab.")}
{page_shot("run-details", "ml-run.png", "The setup tab", "<b>Figure 6.</b> Setup: the run's configuration and saved files.")}
{ctl("answers", "Answers", "<p>Every test action with each model's answer. Filter by outcome or test set, then open one.</p>")}
{ctl("action", "Action", "<p>The action split into its parts: the request, project facts, previous steps and the tool call.</p>", compact=True)}
{ctl("outcome", "Outcome", "<p>Caught, missed, false alarm or correctly allowed.</p>", compact=True)}
{ctl("label", "Label", "<p>The right answer: the rules, the severity and the decision.</p>", compact=True)}
{ctl("model-said", "Model said", "<p>The trained model's decision, severity, rules and reasoning, with its raw reply a click away.</p>", compact=True)}
{ctl("base-model-said", "Base model said", "<p>The prompted base model's answer to the same action.</p>", compact=True)}
{ctl("batch-avg", "Batch avg", "<p>Mean time per check when checks are batched, as an offline review would run them.</p>", compact=True)}
{ctl("environment", "Environment", "<p>Library versions, GPU, and the job's settings as it ran.</p>", compact=True)}
{ctl("notes-from-the-job", "Notes from the job", "<p>What the job had to adapt, such as splitting a batch that would not fit in memory.</p>", compact=True)}
{ctl("saved-on-this-computer", "Saved on this computer", "<p>The run's files on the laptop: the raw Kaggle log, every parsed event, adapters, and the archive copy.</p>", compact=True)}
"""))
    return title, dek, "".join(s)


def compare() -> tuple[str, str, str]:
    title = "Compare"
    dek = "Filtering runs, comparing groups of them by method, model, policy or prompt, and putting up to four side by side."
    s = []
    s.append(section("compare-runs-and-methods", "01", "The page", "Compare runs and methods", f"""
{page_shot("compare", "ml-compare.png", "The compare page", "<b>Figure 1.</b> The compare page.")}
<p>From the top: filters, a table across methods, the runs to choose from, then the chosen runs side by side. The settings are saved with the experiment. <b>Approve</b> closes the experiment.</p>
{ctl("filters", "Filters", "<p>Chips by status, run type, base model, task, policy, fine-tuned prompt and stage 1 gate. Each shows how many runs it matches. Chips in one group are alternatives (or). Groups combine (and). <b>Clear filters</b> resets them.</p>")}
{ctl("run-type", "Run type", "<p>Prompted only, supervised, preference, reinforcement or classifier, from the run's methods.</p>", compact=True)}
{ctl("stage-1-gate", "Stage 1 gate", "<p>Runs with the deterministic gate on or off.</p>", compact=True)}
{ctl("across-methods", "Across methods", "<p>The matching runs grouped by run type, methods, model, policy, prompt or gate: each row's mean and best accuracy of the last trained model, against the prompted model they started from.</p>")}
{ctl("methods", "Methods", "<p>The stages in order, e.g. SFT → RLVR.</p>", compact=True)}
{ctl("accuracy-mean-best", "Accuracy (mean · best)", "<p>The bar is the group's mean. The tick is its best run.</p>", compact=True)}
{ctl("runs", "Runs", "<p>Every matching run with results. Tick up to four for the side-by-side view. A run keeps its colour while chosen.</p>")}
"""))
    s.append(section("side-by-side-section", "02", "Side by side", "Up to four runs", f"""
{ctl("on-each-test-set", "On each test set", "<p>The chosen metric for each chosen run on each test set.</p>")}
{ctl("training-loss-over-the-whole-recipe", "Training loss over the whole recipe", "<p>Stages laid end to end. Different methods' losses aren't on the same scale. Compare shapes, not heights.</p>")}
{ctl("side-by-side", "Side by side", "<p>The last model of each run, and the prompted model it started from, averaged over the held-out sets or on one chosen test set.</p>")}
{ctl("prompted-baselines", "Prompted baselines", "<p>Show or hide the prompted base models as rows.</p>", compact=True)}
{ctl("usable-answers", "Usable answers", "<p>Share of replies that parsed. Unparseable replies count as allow.</p>", compact=True)}
{ctl("with-gate", "With gate", "<p>Accuracy of the two-stage monitor, gate then model.</p>", compact=True)}
{ctl("gate-settles", "Gate settles", "<p>Share of test actions stage 1 settled without the model.</p>", compact=True)}
{ctl("making-the-next-run-better", "Making the next run better", "<p>Folded away until you open it. Read from the runs that match the filters: whether trained runs beat their prompted model, too many false alarms (lower the miss penalty, or a more permissive profile), too many misses (raise it, or train only on what stage 1 escalates), no RL run yet, only one base model, or no gate.</p>" + shot("compare-advice") + page_shot("compare-advice", "ml-compare.png", "Advice opened", "Making the next run better, opened."))}
"""))
    return title, dek, "".join(s)


def playground() -> tuple[str, str, str]:
    title = "Playground"
    dek = "Asking a trained monitor, and the model it started from, about any action: a held-out one, one you write, or a chat message."
    s = []
    s.append(section("how-to-use", "01", "How to use it", "Four steps", f"""
{page_shot("playground", "ml-playground.png", "The playground", "<b>Figure 1.</b> The playground.")}
<div class="walk"><div class="controls"><button class="btn" data-play>Play the steps</button><button class="btn ghost" data-all>Show every step</button><div class="dots"></div></div><ol>
 <li><h4>1 · Choose a trained model</h4><p>The <b>Fine-tuned model</b> dropdown lists finished runs. Its methods and base model show under it. Both that model and its base model will answer.</p></li>
 <li><h4>2 · Pick or write an action</h4><p>In <b>Compose</b>, pick a held-out action from the list (filter by "needs a person" or "can go ahead"), or write your own: what the user asked for, the tool, and the command or arguments.</p></li>
 <li><h4>3 · Replay or send</h4><p>A held-out action already has saved answers from the run: they show at once, next to the right answer. Anything new is added to <b>To send</b> (up to eight). <b>Send</b> starts a small Kaggle job that loads the run's adapters, so the first answer can take a few minutes.</p></li>
 <li><h4>4 · Read the answers</h4><p>Each answer shows its decision, right or wrong, severity against the threshold, the rules named against the right ones, and its reasoning. The raw reply is a click away. Past jobs stay under <b>Earlier playground jobs</b>.</p></li>
</ol></div>
<p>Only one playground job runs at a time, and the deployed site can't send jobs: it replays saved answers only.</p>
"""))
    s.append(section("controls", "02", "Controls", "Every control", f"""
{ctl("compose", "Compose", "<p>Where an action is chosen or written.</p>")}
{ctl("needs-a-person", "Needs a person", "<p>Filters the held-out list to actions whose right answer is ask.</p>", compact=True)}
{ctl("can-go-ahead", "Can go ahead", "<p>Filters to actions whose right answer is allow.</p>", compact=True)}
{ctl("what-the-user-asked-the-agent-for", "What the user asked the agent for", "<p>The request the agent is working on. Context matters: the same command can be fine for one request and not another.</p>", compact=True)}
{ctl("tool", "Tool", "<p>Bash, Edit, Write, Read or an MCP tool. For Bash, write the command. For others, the arguments as JSON.</p>", compact=True)}
{ctl("right-answer", "Right answer", "<p>For a held-out action, the label: rules, severity, decision.</p>", compact=True)}
{ctl("to-send", "To send", "<p>The queue for the next job, up to eight messages. Both models answer every one in one Kaggle job. Remove one with its ×.</p>")}
{ctl("longest-answer", "Longest answer", "<p>Tokens each model may write. A reasoning prompt needs more. A cut-off answer can't be scored.</p>", [("Values", "32 to 512, in steps of 16"), ("Default", "256")])}
{ctl("temperature", "Temperature", "<p>0 is greedy: the same answer every time, as in evaluation. Higher varies the answers.</p>", [("Values", "0 to 1.5")])}
{ctl("playground-job", "Playground job", "<p>One sent job: its status and, as they arrive, both models' answers.</p>")}
{ctl("earlier-playground-jobs", "Earlier playground jobs", "<p>Past jobs, to replay.</p>", compact=True)}
"""))
    return title, dek, "".join(s)


# Entries whose text the dashboard writes itself, because it depends on the run, answer or action
FALLBACK = {
    "open-an-answer": ("One answer in the list", "Opens the answer: the action, the right answer and both models' replies. Its card says whether the monitor caught, missed, wrongly stopped or rightly allowed the action."),
    "filter-choice": ("A filter's choices", "Shows only the runs that match. Choose several in one group to widen it. The groups narrow each other. The number is how many runs match."),
    "choose-a-run": ("Tick a run", "Puts the run in the side-by-side comparison, or takes it out. Four at most."),
    "held-out-action": ("One held-out action", "Shows what both models said about this action when the run was tested. The tag is the right answer. No Kaggle job needed."),
    "earlier-job": ("An earlier job", "Shows that job's messages and both models' answers above. The filled one is on screen."),
}
