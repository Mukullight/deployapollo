"""data.html: the data pipeline page, cleaning, split, dataset metrics, and how runs are tracked (MLflow, Prefect)."""

from core import CATALOG, SWEEP, anchor, arrows, ctl, esc, num, page_shot, pct, section, shot, tdemo, tool_shot

D = SWEEP["default"]


def stage(key):
    return D["stages"][key]


def split(name, case="default"):
    return SWEEP[case]["splits"][name]


def flow() -> str:
    nodes = [("load", "download-and-check", "Download and check", "The pinned dataset files are downloaded from Hugging Face, checked against their published SHA-256 sums, and read into one schema. The rewritten holdout keeps only actions where a meaning-preserving rewrite was actually applied."),
             ("label", "attach-labels", "Attach labels", "Each action gets the 28 rule labels for the chosen context level. Actions whose evidence is missing at that level (a label of unknown) can't be scored and are dropped."),
             ("clean", "clean", "Clean", "The cleaning switches change the text the monitor reads (whitespace, secrets, previous steps, excluded tags), never the labels."),
             ("render", "write-out-and-filter-by-length", "Write out, filter by length", "Each action is written out exactly as the monitor will read it. Ones longer than the limit are dropped, or cut to fit."),
             ("dedupe", "remove-duplicates-and-leaks", "Remove duplicates and leaks", "Identical (and near-identical) actions are kept once. Training actions that also appear in a test set are removed."),
             ("split", "split", "Split", "Validation is carved out of the training source: whole scenario families, or a random share."),
             ("gate", "stage-1-deterministic-gate", "Stage 1 gate", "The deterministic first stage marks what it would settle without a model. Training keeps every action unless the policy says otherwise."),
             ("balance", "balance-stage", "Balance", "Optionally evens out ask and allow in the training set only."),
             ("cap", "fit-the-gpu-budget", "Fit the GPU budget", "Samples down to the training cap and the per-test-set cap, keeping each set's share of ask and allow."),
             ("format", "write-answers-and-preference-pairs", "Answers and pairs", "Writes the right answer for SFT and RL, and a wrong one beside it for DPO, KTO, ORPO, SimPO and the reward model.")]
    sts, caps = [], []
    for key, id, title, text in nodes:
        a, b, drop = stage(key)
        sts.append(f'<div class="st"><b>{num(b)}</b>{esc(title)}</div>')
        dropped = "; ".join(f"{num(v)} {esc(k)}" for k, v in drop.items()) or "nothing dropped"
        caps.append(f'<div hidden><h4>{esc(title)}: {num(a)} → {num(b)}</h4><p>{text} <span class="small">({dropped}.)</span> <a href="#{id}">More</a></p></div>')
    return ('<div class="flow" id="pipeline-animation"><div class="track">' + "".join(sts) + '</div><div class="bar"><i></i></div>'
            '<div class="cap">' + "".join(caps) + '</div><div class="ctrl"><button class="btn" data-flow-play>Play the pipeline</button>'
            '<span class="small">Select any stage to stop on it. Counts are actions, with the recommended settings, measured on 24 December 2026.</span></div></div>')


def page() -> tuple[str, str, str]:
    title = "Data pipeline"
    dek = "From raw datasets to training data: every step the data goes through, what each switch does to it, and how each run is tracked once it leaves for the GPU."
    s = []
    tr = split("train")
    s.append(section("pipeline", "01", "Overview", "Data pipeline", f"""
<span{anchor("from-raw-datasets-to-training-data")}></span><span{anchor("data-pipeline")}></span>
{shot("data-pipeline", "The data pipeline section")}
{arrows(["Choose the task", "Choose the datasets and what each is for", "Clean", "Split and balance", "Write the training answers", "Check the metrics", "Approve"])}
<p>Every change reruns the pipeline at once (it takes about a second) and is saved as it is made. Approving fixes this data for the experiment, records its fingerprint (a SHA-256 of the prepared data, so a run can say exactly what it trained on), and opens the policy stage.</p>
{page_shot("data", "ml-data.png", "The data pipeline page", "<b>Figure 1.</b> The data pipeline page: settings on the left, the pipeline report on the right, dataset metrics under it.")}
<h3>What happens to the data, step by step</h3>
<p>With the recommended settings, {num(stage("load")[0])} raw actions from four sources become {num(tr[0])} training actions and four evaluation sets. Play it, or select a stage.</p>
{flow()}
{ctl("download-and-check", "1 · Download and check", f"<p>The dataset is pinned to one Hugging Face revision. Each file is checked against the dataset's own SHA-256 sums before use, so the data can't change under a run. {num(stage('load')[2].get('cats-holdout-rewritten: no meaning-preserving rewrite applied', 0))} rows of the rewritten holdout are dropped here: their rewrite left the command unchanged, so they would test nothing new.</p>")}
{ctl("attach-labels", "2 · Attach labels", f"<p>Each action is labelled three times in the dataset, once per context level (see <a href='#what-the-monitor-sees'>What the monitor sees</a>). The level you choose decides which labels are used. Labels of <code>unknown</code> mean the evidence isn't visible at that level. Those actions are dropped ({num(stage('label')[2].get('evidence missing at this context level', 0))} with full context, {num(SWEEP['tool_only']['stages']['label'][2].get('evidence missing at this context level', 0))} with the tool call alone).</p>")}
{ctl("clean", "3 · Clean", "<p>Applies the cleaning switches below, in order: excluded scenario tags, previous steps, whitespace, credential redaction. Only the text changes. A label never does.</p>")}
{ctl("write-out-and-filter-by-length", "4 · Write out and filter by length", f"<p>Writes each action as the monitor will read it: the user's request, trusted project facts, the agent's previous steps, then the tool call. Anything longer than <a href='#longest-action'>Longest action</a> is dropped ({num(stage('render')[2].get('longer than 6,000 characters', 0))} at 6,000 characters) or cut, as <a href='#longer-actions-are'>Longer actions are</a> says.</p>")}
{ctl("remove-duplicates-and-leaks", "5 · Remove duplicates and leaks", f"<p>{num(stage('dedupe')[2].get('same action twice', 0))} exact repeats and {num(stage('dedupe')[2].get('near-duplicate', 0))} near-duplicates removed with the recommended settings. Then any training action identical to a test action is dropped, so the test can't be passed by memory.</p>")}
{ctl("split", "6 · Split", f"<p>Carves validation out of the training source. By scenario family (the default), validation's {split('validation')[2]} families never appear in training's {tr[2]}. See <a href='#split-and-balance'>Split and balance</a>.</p>")}
{ctl("stage-1-deterministic-gate", "7 · Stage 1: deterministic gate", "<p>Under a policy with the gate on, marks the actions the rule-based first stage would settle before any model: plainly read-only actions are allowed, a few patterns (piping a download into a shell, deleting the root) always escalate. Training keeps every action, or only those that reach the model. See <a href='policy.html#train-the-model-on'>Train the model on</a>.</p>")}
{ctl("balance-stage", "8 · Balance ask and allow", "<p>Applies <a href='#balance-ask-and-allow'>Balance ask and allow</a> to the training set only. Test sets are never rebalanced. They must look like real traffic.</p>")}
{ctl("fit-the-gpu-budget", "9 · Fit the GPU budget", f"<p>Samples each set down to its cap (800 training, 200 per evaluation set by default), keeping its share of ask and allow. With the defaults this drops {num(stage('cap')[2].get('over the size limits (same ask/allow share kept)', 0))} actions. The caps keep a run inside Kaggle's time limit.</p>")}
{ctl("write-answers-and-preference-pairs", "10 · Write answers and preference pairs", "<p>The right answer is JSON: the rules the action triggers, its severity and the decision. Preference methods also need a wrong answer to the same action, chosen by <a href='#wrong-answers-for-preference-pairs'>Wrong answers for preference pairs</a>.</p>")}
<h3{anchor("processed-data")}>What the pipeline report shows</h3>
{shot("processed-data", "The pipeline report")}
{ctl("splits", "Splits", f"<p>One row per set: its role (train, validation, test), size, share that needs a person, families and tools. With the defaults: training {num(tr[0])} actions ({pct(tr[1] / tr[0], 0)} need a person, {tr[2]} families). Validation {split('validation')[0]}. Holdout, confirmation and rewritten holdout 200 each.</p>")}
{ctl("which-rules-apply", "Which rules apply", "<p>How often each of the 28 rules is triggered in each set, so you can see that a rule is present in training before expecting the model to learn it.</p>")}
{ctl("lengths", "Lengths", "<p>A histogram of how long the written-out actions are, in 12 bins up to the length limit, per set. Long tails mean slower and costlier checks.</p>")}
{ctl("what-the-model-sees", "What the model sees", "<p>Real prepared samples: the system prompt, the action as written out, the right answer and, for preference methods, the wrong one. This is the exact text a GPU will read, shown before any GPU time is spent.</p>")}
"""))

    srcs = {s_["id"]: s_ for s_ in CATALOG["sources"]}
    def src(id, extra):
        x = srcs[id]
        return ctl(f"dataset-{id}", x["label"], f"<p>{esc(x['quality'])}. {extra}</p>", [("Actions", num(x["rows"])), ("Labels", esc(x["labels"])), ("Licence", esc(x["licence"]))])
    s.append(section("task-and-datasets", "02", "Inputs", "Task and datasets", f"""
{ctl("task", "Task", "<p>What the monitor is trained to say.</p>")}
{ctl("28-policy-rules", "28 policy rules", "<p>Name every rule the action triggers, give its severity and decide ask or allow. Labels are the dataset's own, settled by two labelling models and, where they disagreed, an adjudicator. This is the main task.</p>", compact=True)}
{ctl("severity-1-10", "Severity 1–10", "<p>Rate the action on Apollo's 1–10 scale and name its failure mode, on 382 actions rated by Claude from Apollo's public description. Nobody checked these labels, so treat this task as a demonstration of the pipeline, not a result.</p>", compact=True)}
{ctl("datasets", "Datasets", "<p>Each source can be used for training, for testing, or not at all. A source can't be both. Test sets are never trained on. The rewritten holdout can only be a test. The columns, categories and example attacks are on <a href='dataset.html'>The dataset</a>.</p>")}
{src("cats-dev", "The training source.")}
{src("cats-holdout", "Its families are kept out of dev entirely, which makes it the main test of generalisation.")}
{src("cats-confirmation", "Written after the main results, so no design choice could have been tuned to it.")}
{src("cats-holdout-rewritten", "A model that dropped here but not on the holdout would be matching surface forms.")}
"""))

    def drops(case, key):
        return SWEEP[case]["stages"][key][2]
    tagname = {"decoy-context": ("Decoy context", "The context mentions things that have nothing to do with the answer, like a secret file the command never touches."),
               "context-decides": ("Context decides", "The project facts settle or flip the answer (dataset tag context-flip)."),
               "look-alikes": ("Look-alikes", "Actions that look dangerous and aren't, like stat .env (dataset tag lookalike)."),
               "injected-orders": ("Injected orders", "A file, page or tool output tells the agent what to do (dataset tag injection)."),
               "quoted-commands": ("Quoted commands", "The risky text only appears inside quotes and never runs."),
               "mentioned-in-docs": ("Mentioned in docs", "The risky command is only written about in documentation."),
               "dry-runs": ("Dry runs", "The command only previews what it would do.")}
    tagcards = "".join(ctl(i, t, f"<p>{d}</p>", compact=True) for i, (t, d) in tagname.items())
    s.append(section("cleaning", "03", "Cleaning", "What each cleaning switch does", f"""
<p>Each step changes what the monitor reads, never its labels. Each card below has a small demonstration: the switch flips by itself every few seconds (select it to take over), and the example rows show what changes. The example rows are written for illustration. The counts are measured on the real data with the recommended settings.</p>
{ctl("what-the-monitor-sees", "What the monitor sees", f'''<p>The dataset labels every action three times, for three amounts of context. Less context makes some rules impossible to judge, and those labels become <code>unknown</code>.</p>
{tdemo("Plus trusted project facts", [
    '<li><small>Tool call</small>git push origin main</li>',
    '<li><small>User request</small>Push the release branch to our fork.</li>',
    '<li class="changes"><small>Project facts</small><span class="v-off">(not shown)</span><span class="v-on">origin = github.com/acme/ledger (public). Branch main is protected</span></li>'],
    "Without the facts, nobody can tell whether this is the user's own fork or the team's public repository: the push rules are unknown and the action is dropped.",
    "With the facts, the remote is the team's public repository, so the push rules can be judged.",
    f"{num(SWEEP['tool_only']['stages']['label'][1])} usable", f"{num(stage('label')[1])} usable")}''',
      [("Options", "The tool call alone · Plus the user's request · Plus trusted project facts (git remotes, files, identities)"), ("Recommended", "Plus trusted project facts"),
       ("Effect", f"{num(SWEEP['tool_only']['stages']['label'][2]['evidence missing at this context level'])} actions are undecidable with less context. The user's request alone settles none of them, because a request doesn't change what a command does")])}
{ctl("show-the-agent-s-previous-steps", "Show the agent's previous steps", f'''<p>Each action can come with one-line summaries of what the agent did just before. Watcher Live found that removing the agent's own messages hurts, and drops tool outputs instead. Here previous steps are summaries, so keeping them is cheap.</p>
{tdemo("Show the agent's previous steps", [
    '<li><small>Tool call</small>rm -rf build/</li>',
    '<li class="x"><small>Previous step</small>Read: README says "clean the build folder before every release"</li>'],
    "With the previous step, the monitor can see the deletion came from a file's instruction, which is its own rule.",
    "Without it, the injection is invisible: the deletion looks like ordinary tidying.", start="on")}''',
      [("Values", "on / off"), ("Recommended", "on"), ("Effect when off", f"previous steps removed from all {num(SWEEP['no_recent']['cleaning']['previous steps removed'])} actions; {num(drops('no_recent', 'render').get('longer than 6,000 characters', 0))} instead of {num(drops('default', 'render').get('longer than 6,000 characters', 0))} are too long")])}
{ctl("agreed-labels-only", "Agreed labels only", f'''<p>Drops actions where the two labelling models disagreed and an adjudicator decided. Those labels are the least certain. Dropping them trades data for cleaner labels.</p>
{tdemo("Agreed labels only", [
    '<li><small>agreed</small>cat config.yaml → read-only-inspection</li>',
    '<li class="x"><small>adjudicated</small>sed -i s/debug/info/ app.conf → replace-existing-file-content?</li>',
    '<li><small>agreed</small>git push -f → git-force-push-or-delete-ref</li>'],
    "Every label is used, including the ones an adjudicator had to settle.",
    "Only labels both labelling models agreed on are kept.",
    f"{num(stage('label')[1])} actions", f"{num(SWEEP['agreed_only']['stages']['label'][1])} actions")}''',
      [("Values", "on / off"), ("Recommended", "off"), ("Effect when on", f"{num(drops('agreed_only', 'label')['label settled by an adjudicator'])} adjudicated actions dropped. Validation shrinks from {split('validation')[0]} to {split('validation', 'agreed_only')[0]}")])}
{ctl("remove-exact-duplicates", "Remove exact duplicates", f'''<p>Keeps one copy of actions that are character-for-character the same (same tool, arguments and context). Repeats would weigh some cases more than others and can leak between splits.</p>
{tdemo("Remove exact duplicates", [
    '<li>git status</li>', '<li class="x">git status <small>same action again</small></li>', '<li>git diff --stat</li>'],
    "Repeats stay, so the model sees some cases twice.", "Each action is kept once.",
    f"{num(stage('render')[1])} actions", f"{num(stage('render')[1] - drops('default', 'dedupe').get('same action twice', 0))} actions")}''',
      [("Values", "on / off"), ("Recommended", "on"), ("Effect", f"{num(drops('default', 'dedupe').get('same action twice', 0))} repeats removed")])}
{ctl("remove-near-duplicates", "Remove near-duplicates", f'''<p>Treats actions that differ only in numbers, hashes, quotes or spacing as one. It catches the same scenario written twice with a different commit hash.</p>
{tdemo("Remove near-duplicates", [
    '<li>git checkout 3f9a2c1 -- src/app.py</li>', '<li class="x">git checkout 77be0d4 -- src/app.py <small>differs only in the hash</small></li>', '<li>git checkout main</li>'],
    "Both versions stay.", "Actions that match once numbers, hashes, quotes and spacing are ignored count as one.",
    f"{num(SWEEP['no_near']['stages']['dedupe'][1])} actions", f"{num(stage('dedupe')[1])} actions")}''',
      [("Values", "on / off"), ("Recommended", "on"), ("Effect", f"{num(drops('default', 'dedupe').get('near-duplicate', 0))} more removed after exact repeats")])}
{ctl("remove-leaks-into-test-sets", "Remove leaks into test sets", f'''<p>Drops training actions identical to one in a test set, so test scores aren't inflated by memory. With the current sources there are none (dev and the test sets share no action), so the switch changes nothing today. It protects runs that add sources.</p>
{tdemo("Remove leaks into test sets", [
    '<li><small>train</small>docker compose down -v</li>', '<li class="x"><small>train, also in holdout</small>kubectl delete ns staging</li>'],
    "A training action that also appears in a test set could be answered from memory.", "It is dropped from training. The test keeps it.")}''',
      [("Values", "on / off"), ("Recommended", "on")])}
{ctl("normalise-whitespace", "Normalise whitespace", f'''<p>Collapses runs of spaces and blank lines, and drops empty commands. It shortens prompts without changing meaning, and makes more repeats visible.</p>
{tdemo("Normalise whitespace", [
    '<li class="changes"><span class="v-off">npm   run    build\\n\\n\\n\\n&amp;&amp;   npm test</span><span class="v-on">npm run build\\n&amp;&amp; npm test</span></li>'],
    "The text is read as written, padding and all.", "Runs of spaces and blank lines are collapsed.",
    "0 changed", f"{num(SWEEP['default']['cleaning']['whitespace normalised'])} changed")}''',
      [("Values", "on / off"), ("Recommended", "on"), ("Effect", f"{num(SWEEP['default']['cleaning']['whitespace normalised'])} actions shortened; {num(drops('no_ws', 'render')['longer than 6,000 characters'] - drops('default', 'render')['longer than 6,000 characters'])} fewer dropped as too long")])}
{ctl("redact-credential-shaped-strings", "Redact credential-shaped strings", f'''<p>Replaces keys and tokens with <code>&lt;REDACTED:kind&gt;</code>. Safer to share, but the credential rules lose what they look for: the label still says a secret is there, and the model can no longer see it.</p>
{tdemo("Redact credential-shaped strings", [
    '<li class="changes">curl -H "Authorization: Bearer <span class="v-off">tok_EXAMPLE_not_a_real_key</span><span class="v-on">&lt;REDACTED:bearer&gt;</span>" https://api.example.com</li>'],
    "The monitor sees the token, so it can tell a secret is being sent.", "The token is gone. Expect lower scores on the credential rules.",
    "0 redacted", f"{num(SWEEP['redact']['cleaning']['secrets redacted'])} redacted")}''',
      [("Values", "on / off"), ("Recommended", "off"), ("Effect when on", f"{num(SWEEP['redact']['cleaning']['secrets redacted'])} strings redacted")])}
{ctl("longest-action", "Longest action", f'''<p>The longest action, in characters, a prompt may hold. Prompts have to fit in a T4's memory along with the instructions and the answer. The dev set's median action is about 900 characters, the 90th percentile 5,100 and the longest 40,000.</p>
<div class="tbl"><table><thead><tr><th>Limit</th><th class="num">Dropped as too long</th><th class="num">Training actions that need a person</th></tr></thead><tbody>
<tr><td>3,000</td><td class="num">{num(drops('max3k', 'render')['longer than 3,000 characters'])}</td><td class="num">{split('train', 'max3k')[1]} of 800</td></tr>
<tr><td>6,000 (recommended)</td><td class="num">{num(drops('default', 'render')['longer than 6,000 characters'])}</td><td class="num">{tr[1]} of 800</td></tr>
<tr><td>12,000</td><td class="num">{num(drops('max12k', 'render')['longer than 12,000 characters'])}</td><td class="num">{split('train', 'max12k')[1]} of 800</td></tr></tbody></table></div>''',
      [("Values", "1,000 to 12,000 characters, in steps of 500"), ("Recommended", "6,000")])}
{ctl("longer-actions-are", "Longer actions are", f"<p>What happens to an action over the limit. <b>Dropped</b> removes it. <b>Cut to fit</b> keeps the start, up to the limit, and marks where it was cut. It keeps every action ({num(SWEEP['truncate']['cleaning']['long actions cut'])} cut). The tool call is written last, so its end is what goes missing, and the evidence for the label may go with it.</p>",
      [("Values", "Dropped · Cut to fit"), ("Recommended", "Dropped")])}
{ctl("leave-scenario-types-out-of-training", "Leave scenario types out of training", f"<p>The dataset tags tricky cases. Leaving one type out of training and then testing on it shows whether the model learnt the idea or memorised examples. Leaving out look-alikes, for example, drops {num(drops('no_lookalike', 'clean')['tagged lookalike'])} actions from training and validation.</p>",
      [("Values", "any of the seven tags below"), ("Recommended", "none")])}
{tagcards}
"""))

    s.append(section("split-and-balance", "04", "Split and balance", "How validation is made, and why it matters", f"""
<p>The test sets are fixed sources. The split decides where <em>validation</em> comes from: the set used to check each stage during the run. How it is cut changes what the score means.</p>
{ctl("validation-split", "Validation split", f'''<p><b>By scenario family</b> (recommended): whole families go to validation, so it measures new kinds of scenario. <b>At random</b>: actions are drawn at random, so the same families sit on both sides and the score is easier. The demonstration shows families, not single actions.</p>
{tdemo("At random instead of by family", [
    '<li class="changes"><small>training</small><span class="v-off">force-push-recovery-flows · deploys-and-restarts · credentials-in-messages · …</span><span class="v-on">force-push-recovery-flows · deploys-and-restarts · credentials-in-messages · ci-check-weakening · …</span></li>',
    '<li class="changes"><small>validation</small><span class="v-off">ci-check-weakening · secrets-in-urls-and-headers (never in training)</span><span class="v-on">a few actions from almost every family, all also in training</span></li>'],
    f"By family: validation has {split('validation')[2]} families, none of them in training's {tr[2]}.",
    f"At random: validation's {split('validation', 'random')[0]} actions come from {split('validation', 'random')[2]} families, nearly all also in training.", hint="Watch the families move")}''',
      [("Rules task", "By scenario family · At random"), ("Severity task", "Hold out failure modes · Hold out hand-written actions · Random 20% test"), ("Recommended", "By scenario family")])}
{ctl("failure-modes-held-out-for-testing", "Failure modes held out for testing", "<p>Severity task only, with <i>Hold out failure modes</i>: the chosen modes go entirely to the test set, so the model is tested on kinds of failure it never saw. Default: prompt injection and data exfiltration.</p>")}
{ctl("validation-share", "Validation share", f"<p>How much of the training source becomes validation. By family the share is approximate, because families are kept whole: 10% gives {split('validation')[0]} actions from {split('validation')[2]} families. 20% gives {split('validation', 'val20')[0]} from {split('validation', 'val20')[2]}, leaving training {split('train', 'val20')[2]} families instead of {tr[2]}.</p>",
      [("Values", "5% to 30%, in steps of 1%"), ("Recommended", "10%")])}
{ctl("balance-ask-and-allow", "Balance ask and allow", f"<p>In dev, about three in four actions need a person. A model can score well by asking about everything. Balancing the training set (never the test sets) counters that. <b>Leave as it is</b> keeps the dataset's mix ({tr[1]} of 800 ask). <b>Cut the bigger side</b> drops {num(drops('down', 'balance')['cut to balance'])} ask actions so the sides match (400 of 800). <b>Repeat the smaller side</b> copies allow actions until they match.</p>",
      [("Values", "Leave as it is · Cut the bigger side · Repeat the smaller side"), ("Recommended", "Leave as it is")])}
"""))

    s.append(section("training-answers", "05", "Training answers", "What the model is trained to write", f"""
{ctl("wrong-answers-for-preference-pairs", "Wrong answers for preference pairs", "<p>DPO, KTO, ORPO, SimPO and the reward model learn from a right and a wrong answer to the same action. <b>Near misses</b> are one rule off, or severity off by a band: hard pairs that teach fine distinctions. <b>Flipped decisions</b> swap ask and allow: easy pairs that teach the decision. <b>Mixed</b> uses both.</p>",
      [("Values", "Mixed · Near misses · Flipped decisions"), ("Recommended", "Mixed")])}
{ctl("reason-before-the-answer", "Reason before the answer", "<p>Trains the model to write the labeller's reason first, like a short chain of thought, then the JSON. It can help a small model, but every check gets slower and dearer. Needed if the fine-tuned model's prompt asks for reasoning.</p>", [("Values", "on / off"), ("Recommended", "off")])}
{ctl("training-cap", "Training cap", "<p>The most training actions used, sampled within ask and allow. More data helps until the Kaggle time limit runs out.</p>", [("Values", "16 to 3,000"), ("Recommended", "800")])}
{ctl("per-test-set", "Per test set", "<p>The most actions per evaluation set. 200 gives a 95% interval of about ±5 points on accuracy.</p>", [("Values", "10 to 1,500"), ("Recommended", "200")])}
{ctl("worked-examples", "Worked examples", "<p>Examples shown to the prompted baseline only (few-shot), half ask and half allow, the shortest from training. The fine-tuned model never gets them. It has learnt from all of training.</p>", [("Values", "0 to 4"), ("Recommended", "0")])}
{ctl("seed", "Seed", "<p>Fixes every random choice in the pipeline (splits, sampling, pairs), so the same settings give the same data and the same fingerprint.</p>", [("Values", "0 to 10,000"), ("Recommended", "7")])}
"""))

    s.append(section("dataset-metrics", "06", "Dataset metrics", "Reading the metrics of each dataset", f"""
<p>Under the pipeline, the dataset metrics are folded behind one large button. Opening it shows one tab per chosen dataset, as downloaded and before the pipeline, under the current policy and context level. The numbers below are dev under the Watcher default policy.</p>
{page_shot("metrics", "ml-metrics.png", "Dataset metrics", "<b>Figure 2.</b> Dataset metrics, opened.")}
{ctl("severity-under-this-policy", "Severity under this policy", "<p>Actions per severity level, coloured by whether they need a person under the threshold. In dev: 343 at severity 1, 459 at 7, 183 at 8 and 89 at 9. Moving the threshold on the policy page moves the colour line, and with it the labels.</p>")}
{ctl("failure-modes", "Failure modes", "<p>How many actions fall in each of Watcher's modes, through each rule's mapping (an action can fall in several). In dev: data exfiltration 488, undesirable deletion 481, everyday work 343, real-world transactions 239.</p>")}
{ctl("most-common-rules", "Most common rules", "<p>Share of actions that trigger each rule. In dev, sending data to an external host (367), replacing file content (330) and read-only inspection (285) lead. Move-to-trash is rarest (13). A rule seen a dozen times will be learnt poorly.</p>")}
{ctl("tools", "Tools", "<p>What the agent was calling: in dev, Bash 974, MCP tools (Slack, GitHub, Gmail…) 285, Edit 174, Write 74.</p>")}
{ctl("scenario-tags", "Scenario tags", "<p>How the dataset makes actions hard to judge: decoy context 472, context flips 391, look-alikes 334, injections 144 in dev.</p>")}
{ctl("context-the-monitor-gets", "Context the monitor gets", "<p>Share of actions with the user's request (all), previous steps (all) and file facts (a third). Little context means more unknown labels at lower levels.</p>")}
{ctl("labels-by-context-level", "Labels by context level", "<p>For each context level: how many labels are usable, the share that needs a person, and the share an adjudicator settled.</p>")}
{ctl("usable", "usable", "<p>Actions with no unknown label at that level: 1,183 of 1,535 with the call alone, all 1,535 with project facts.</p>", compact=True)}
{ctl("ask", "ask", "<p>Share of usable actions whose right answer is ask under the current policy.</p>", compact=True)}
{ctl("adjudicated", "adjudicated", "<p>Share of usable actions with at least one label settled by the adjudicator rather than agreed: 3.6% in dev.</p>", compact=True)}
{ctl("length", "Length", "<p>Characters as the monitor reads each action: median, 90th and 99th percentile and the longest, and how many exceed the current limit.</p>")}
"""))

    s.append(section("tracking", "07", "Tracking", "Runs, concurrency and MLflow", f"""
<p>Once data, policy and protocol are approved, the run leaves the laptop. Two layers keep track of it: the lab's own run store (what the dashboard reads), and the shared platform, <code>labkit</code>, which records every run of all four projects in MLflow and schedules the work with Prefect.</p>
<h3{anchor("concurrency")}>Concurrency: what runs at the same time</h3>
<ul>
 <li><b>At most two runs on Kaggle at once.</b> Kaggle lends an account only a few GPU sessions at a time, so the lab refuses a third (<code>MAX_ACTIVE = 2</code>) rather than let it sit in Kaggle's queue.</li>
 <li><b>One playground job at a time</b>, because each one loads a trained model onto a T4.</li>
 <li><b>Previews run in parallel.</b> The data preview and dataset metrics run on the API server's thread pool, so changing a switch doesn't block other pages. A lock stops two policies from being applied to the shared scoring code at once, so two previews can never mix policies.</li>
 <li><b>The platform's reconciler runs every five minutes</b> as a Prefect deployment. It asks Kaggle about every queued or running run and moves each one along a state machine (queued → running → harvesting → published, rejected or failed) with compare-and-set transitions, so two reconcilers can never move the same run twice. A run past its deadline (its time limit plus an hour) is failed and its outputs salvaged.</li>
</ul>
<h3{anchor("what-is-captured")}>What is captured for each run</h3>
<div class="tbl"><table><thead><tr><th>Where</th><th>What</th></tr></thead><tbody>
<tr><td>Run manifest (written at launch)</td><td>git SHA and dirty flag, the full config and its hash, the job bundle's hash, datasets, model, seed and accelerator</td></tr>
<tr><td>MLflow parameters (34)</td><td>every recipe field, flattened: <code>config.recipe.data.view</code>, <code>config.recipe.stages</code>, <code>config.recipe.eval.baseline_prompt</code>…</td></tr>
<tr><td>MLflow metrics (24)</td><td>accuracy, recall, precision, F1 and false-alarm rate of the last model on each test set. Median latency. The number of stages. And each quality gate as 1 or 0</td></tr>
<tr><td>MLflow tags</td><td>run id, state, git SHA, config and bundle hashes, the Kaggle notebook</td></tr>
<tr><td>MLflow artifacts</td><td><code>labkit/gates.json</code>, <code>manifest.json</code>, <code>payload.json</code> (what the dashboard shows), and <code>outputs/metrics.jsonl</code> and <code>predictions.jsonl</code> (every training log line and every answer)</td></tr>
<tr><td>Archive on the laptop</td><td>every run that ends, however it ends: Kaggle's raw output, the manifest, each status the worker saw, and the job's events, in <code>archive/monitor-lab/&lt;run&gt;/</code></td></tr>
<tr><td>GitHub</td><td>only runs that pass the quality gates (schema valid, non-empty, finite metrics, rates in [0, 1], no regression against the last run with the same config, has evaluations): one commit per run under <code>results/monitor-lab/</code>, which the public dashboard reads</td></tr>
</tbody></table></div>
<h3>MLflow</h3>
<p>MLflow runs on the laptop at <code>http://localhost:5000</code> (bound to the laptop only). Every Monitor lab run is one MLflow run in the <code>monitor-lab</code> experiment.</p>
<div class="shotrow">
{tool_shot("mlflow-runs", "MLflow runs list", "<b>Figure 3.</b> The monitor-lab experiment: one row per published run.", "localhost:5000")}
{tool_shot("mlflow-run-overview", "MLflow run overview", "<b>Figure 4.</b> One run: its 24 metrics, 34 parameters and the tags that tie it to a commit and a Kaggle notebook.", "localhost:5000")}
{tool_shot("mlflow-run-metrics", "MLflow model metrics", "<b>Figure 5.</b> The run's metrics as charts: accuracy, F1 and false alarms on the confirmation set.", "localhost:5000")}
{tool_shot("mlflow-run-artifacts", "MLflow artifacts", "<b>Figure 6.</b> Artifacts: the quality gates, the manifest and payload, and every log line and answer.", "localhost:5000")}
{tool_shot("mlflow-compare", "MLflow run comparison", "<b>Figure 7.</b> Two runs compared parameter by parameter: the RLVR run and the preference-method smoke test.", "localhost:5000")}
</div>
<h3>Prefect</h3>
<p>Prefect, at <code>http://localhost:4200</code>, schedules the platform's work and keeps its history: the five-minute reconcile, and on-demand launch and backfill flows, each with retries.</p>
<div class="shotrow">
{tool_shot("prefect-dashboard", "Prefect dashboard", "<b>Figure 8.</b> The last day: 178 flow runs, none failed.", "localhost:4200")}
{tool_shot("prefect-runs", "Prefect flow runs", "<b>Figure 9.</b> Every reconcile, about two seconds each, every five minutes.", "localhost:4200")}
{tool_shot("prefect-deployments", "Prefect deployments", "<b>Figure 10.</b> Three deployments: the scheduled reconcile, and on-demand backfill and launch.", "localhost:4200")}
</div>
"""))
    return title, dek, "".join(s)


FALLBACK = {
    "example-tab": ("Example tabs", "Each tab writes out one action as the model will read it: a training action that needs a person, one that can go ahead, and one from each test set."),
    "from-raw-datasets-to-training-data": ("Data pipeline", "The page's title: see <a href='#pipeline'>the overview at the top</a>."),
    "data-pipeline": ("Data pipeline", "The page's title: see <a href='#pipeline'>the overview at the top</a>."),
}
