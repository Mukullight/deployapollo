"""architecture.html: the parts of Monitor lab, where each one runs, and what happens between Launch and a score.

The four diagrams are the write-up's (docs/blog/img/*.svg). Log lines in the walk-through are from the first full run,
20261215-021118, shortened. They carry no dataset text.
"""

from core import REPO, callout, esc, fold, lane, section, table, tabs, walk


def code(text: str) -> str:
    return f"<code>{esc(text)}</code>"


def fx(id: str, label: str) -> str:
    return f'<a href="effects.html#fx-{id}">{label}</a>'


def part(color: int, icon: str, title: str, text: str, never: str, tag: str) -> str:
    return (f'<div class="card" style="--c:var(--s{color})"><h4><span class="ic">{icon}</span>{title}</h4><p>{text}</p>'
            f'<p style="margin-top:8px"><b>Never:</b> {never}</p><span class="tag">{esc(tag)}</span></div>')


def term(*lines: str) -> str:
    """Log lines that type themselves out. Markup inside a line is kept, so escape anything that isn't ours."""
    return '<div class="term" data-type>' + "\n".join(lines) + "</div>"


def event(n: int, kind: str, rest: str) -> str:
    return f'<span class="d">n={n}</span> <span class="p">{kind}</span> {esc(rest)}'


def figure(name: str, width: int, height: int, alt: str, caption: str) -> str:
    return (f'<figure><a class="zoom" href="img/{name}.svg"><img src="img/{name}.svg" alt="{esc(alt)}" loading="lazy" '
            f'width="{width}" height="{height}"></a><figcaption>{caption} Select to enlarge.</figcaption></figure>')


def from_dashboard() -> str:
    nodes = [("Browser", "Next.js page", ""), ("API", "FastAPI, port 8501", ""), ("Kaggle", "one Tesla T4", ""),
             ("Run folder", "runs/ and archive/", ""), ("Experiment", "stages, notices", "ok")]
    steps = [
        (0, "You press Launch", f"<p>The page sends the recipe to {code('POST /api/runs?experiment=current')}. The API refuses "
            "if data or policy isn't approved, if the recipe can't work, or if two runs are already going.</p>"),
        (1, "The data is built again", "<p>The API runs the same pipeline that made the preview, on the processor, in about a second. "
            f"The exact result is saved as {code('data.json')}, so the run can always be traced to its data.</p>"),
        (1, "Everything becomes one script", f"<p>The settings, the data and the scoring code are compressed into {code('job.py')}. "
            "For the first full run that file was 743 KB. Kaggle needs nothing else from the laptop.</p>"),
        (2, "Kaggle queues it", f"<p>The script is pushed as a private notebook, named after the run, with your time limit. "
            "The first full run waited 76 minutes for a GPU. The estimate on the launch card leaves this wait out.</p>"),
        (2, "The job reports as it goes", "<p>Every step prints one line of JSON to Kaggle's log. Shortened, the first run began like this:</p>" + term(
            event(1, "phase", "Setting up: start"),
            event(2, "environment", "Tesla T4, 14.6 GB, transformers 4.56.2, trl 0.23.0"),
            event(39, "note", "Stage 1: batch 4 x 4 runs as 2 x 8"),
            event(41, "log", "stage 1, sft, step 1 of 50, loss 0.8203, 5.88 GB"),
            event(278, "done", ""))),
        (3, "The API writes each line down", "<p>It follows the log on a background thread. Lines are numbered, so after a dropped connection "
            "it reads again and skips what it already has. The page asks the API for news every few seconds.</p>"),
        (3, "The result files replace the live copy", f"<p>When the job ends, the API downloads {code('results.json')}, the curves, the "
            "answers and the trained adapters. If the live log missed anything, these files fill it in.</p>"),
        (4, "The experiment moves on", "<p>Evaluation opens for you to read and approve, and you get a notification, by email or phone too if you set that up.</p>"),
    ]
    return walk(steps, "Follow a run", lane(nodes))


def from_platform() -> str:
    nodes = [("Command line", "labkit launch", ""), ("Control plane", "labkit, Postgres", ""), ("Kaggle", "one Tesla T4", ""),
             ("Gates", "checks on the result", ""), ("Public site", "GitHub, then Vercel", "ok")]
    steps = [
        (0, "You launch from a terminal", term('<span class="p">$</span> labkit launch monitor-lab --config recipe.json')
            + "<p>The recipe is the same one the dashboard sends. No experiment or approval is involved.</p>"),
        (1, "The run is registered", f"<p>{code('labkit_adapter.py')} builds the same {code('job.py')} with the lab's own code. Postgres records the run, "
            "the commit, and a hash of the settings and of the script.</p>"),
        (2, "The same job runs", "<p>Nothing in the job knows which path started it.</p>"),
        (1, "A worker checks every five minutes", "<p>It doesn't follow the log live. It asks Kaggle for the run's state, and collects the output once the run ends. "
            "A run that passes its time limit by an hour is marked failed.</p>"),
        (3, "The gates decide", "<p>Every gate must pass before a result is published. One that fails is kept, marked rejected, and needs a written reason to publish.</p>"),
        (4, "A commit updates the site", f"<p>The result is committed under {code('results/monitor-lab/')}. GitHub Actions tests it and deploys the public dashboard.</p>"),
    ]
    return walk(steps, "Follow a run", lane(nodes))


def page() -> tuple[str, str, str]:
    title = "Architecture"
    dek = ("The parts of Monitor lab, where each one runs, and what happens between pressing Launch and reading a score. "
           "It also shows which part each setting reaches.")
    s = []

    s.append(section("the-short-version", "01", "In short", "Four parts, one direction", f"""
<p class="lead">You design a run in the browser. An API on the laptop turns it into one script. Kaggle runs the script on a free GPU and sends results back. A separate platform checks results before they go public.</p>
<div class="cards" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))">
{part(1, "1", "Dashboard", "The pages you see. It holds no results of its own and asks the API for everything.", "talks to Kaggle, or sees a token.", "web/ · Next.js · port 8500")}
{part(2, "2", "API", "Checks settings, builds the data, sends jobs, follows them, stores results.", "trains or runs a model. The laptop has no part in GPU work.", "lab/ · FastAPI · port 8501")}
{part(3, "3", "Job", "One script per run. It tests the base model, trains each stage and tests again.", "calls back to the laptop, or carries a token. It only prints and saves files.", "kaggle/job.py · Tesla T4")}
{part(4, "4", "Platform", "Shared by the four projects. It records runs, applies the gates and publishes.", "publishes a result that failed a gate, unless a person approves it.", "packages/labkit · Postgres, MLflow, Prefect")}
</div>
<p>The parts share very little: a recipe goes in, numbered events and result files come out. That is why the laptop can restart in the middle of a run and pick it up again.</p>
"""))

    s.append(section("the-whole-system", "02", "The map", "The whole system", f"""
{figure("platform", 1240, 880, "The platform shared by the four dashboards: a control plane on the laptop, Kaggle, GitHub and Vercel.", "The platform all four projects share. Numbered steps follow one run from the laptop to a visitor's browser.")}
<p>There are two ways to start a run. Both build the same script from the same code, so the results can be compared.</p>
{table(["", "From the dashboard", "From the platform"], [
    ["Started by", "Launch on the Train page", code("labkit launch")],
    ["Needs", "A Kaggle token. Nothing else has to run.", "A Kaggle token and the platform's containers"],
    ["Watching it", "Live: curves and answers within seconds", "Checked every five minutes"],
    ["Approvals", "Data and policy, before launch", "Gates, after the run"],
    ["Results go to", f"{code('runs/')} and {code('archive/')} on the laptop", f"{code('results/')} in the repository, and MLflow"],
    ["Public site", f"After {code('labkit backfill monitor-lab')}", "Once the gates pass"]])}
<p>Both runs on the public site were started from the dashboard and brought in with {code("labkit backfill")}.</p>
"""))

    s.append(section("one-run", "03", "Step by step", "One run, from Launch to a score", f"""
<p>Choose a path and play it. The boxes show which part is busy.</p>
{tabs([("dash", "From the dashboard", from_dashboard()), ("platform", "From the platform", from_platform())])}
<h3>Where the time goes</h3>
<p>The first full run used the 0.5B model, with one SFT epoch on 800 actions and then 30 RLVR steps:</p>
{table(["Phase", "Minutes"], [["Set up: install libraries, load the data", "0.8"], ["Test the prompted base model", "4.0"], ["Train SFT", "6.6"],
    ["Test after SFT", "2.7"], ["Train RLVR", "3.9"], ["Test after RLVR", "2.7"], ["<b>On the GPU</b>", "<b>20.8</b>"], ["Waiting for the GPU, before all that", "76"]], (1,))}
<p>Testing took almost as long as training. <a href="effects.html#time">Estimate your own run</a> before you launch it.</p>
"""))

    s.append(section("dashboard-and-api", "04", "On the laptop", "The dashboard and its API", f"""
{figure("ml-serving", 1240, 560, "How Monitor lab is served on the laptop and on Vercel.", "The same two programs run on the laptop and on Vercel. Only the laptop copy can reach Kaggle.")}
<p>The browser only ever talks to port 8500. The dashboard forwards anything under {code("/api")} to the API, which answers with status 403 if the request came from another website. Without that check, any page open in your browser could start jobs on your Kaggle account.</p>
<h3>What each module does</h3>
{table(["Module", "Its job"], [
    [code("schemas.py"), "Defines every setting with its limits. A recipe that breaks one is refused here."],
    [code("sources.py"), "Downloads the pinned dataset once and compares its checksum."],
    [code("pipeline.py"), "Cleans, labels, splits, balances and formats the data. Gives the result a fingerprint."],
    [code("policy.py"), "Severities, failure modes, thresholds and the first-stage gate."],
    [code("prompts.py"), "Writes the instructions the model reads."],
    [code("scoring.py"), "Reads an answer and scores it. Also packed into the job, so RL rewards and test scores use the same code."],
    [code("runs.py"), "Sends, follows, stops and archives runs. Holds the time estimate and the playground."],
    [code("experiment.py"), "Stages, approvals and drafts."],
    [f"{code('catalog.py')}, {code('advice.py')}", "Models, methods and templates to choose from. Suggestions for the next recipe."],
    [code("kaggle_client.py"), "The only module that talks to Kaggle."]])}
{fold("The API, by what it is for", table(["Address", "What it does"], [
    [f"{code('GET /api/catalog')}, {code('/api/baselines')}", "Models, methods, templates and limits. Scores to compare against"],
    [code("POST /api/data/preview"), "Runs the pipeline and returns the counts. The last 32 are remembered."],
    [code("POST /api/datasets/profile"), "Severity and failure-mode counts for the policy page"],
    [code("POST /api/prompts/preview"), "The full text of a prompt, and its length"],
    [f"{code('POST /api/recipes/check')}, {code('/advice')}", "Time estimate and warnings. Suggestions"],
    [f"{code('GET')} and {code('POST /api/runs')}", "Lists runs. Starts one"],
    [code("GET /api/runs/{id}"), f"One run. Add {code('/metrics')}, {code('/predictions')} or {code('/cases')} for the rest of it."],
    [code("POST /api/runs/{id}/stop"), "Stops it by deleting its Kaggle notebook"],
    [f"{code('/api/experiment')}, {code('/api/experiments')}", "Stages, drafts, approvals and history"],
    [code("/api/playground"), "Asks a trained run about your own actions, as a separate short job"],
    [code("/api/notifications"), "The bell in the header"],
    [code("GET /api/health"), "Says whether this copy can launch runs or only shows published ones"]]))}
"""))

    memory = [["SFT", "10.2 GB", "2"], ["RLVR", "3.4 GB", "4"], ["DPO", "9.6 GB", "1"], ["SimPO", "9.6 GB", "1"], ["ORPO", "10.8 GB", "1"], ["KTO", "12.0 GB", "2"]]
    s.append(section("inside-the-job", "05", "On Kaggle", "Inside the job", f"""
{figure("ml-job", 1240, 770, "One Monitor lab run, from the pinned dataset to the harvested results.", "What one run does. The dashed loop repeats for each stage, up to four.")}
<p>The order never changes: test the base model with a prompt, then for each stage train a small LoRA adapter, merge it into the model and test on every set. The next stage starts from the merged model. By default every stage is tested, so you can see which one helped and which one hurt.</p>
<h3>Fitting a small GPU</h3>
<p>Kaggle's T4 has 14.6 GB of usable memory. The job splits a batch that wouldn't fit into smaller pieces and adds up their gradients, so your batch size keeps its meaning. This is the most memory each method used on the 0.5B model:</p>
{table(["Method", "Peak memory", "Actions at once"], memory, (1, 2))}
<p>Models of 1B and above halve the last column, but never go below 1. Prompts are cut at 2,048 tokens, or 4,096 with the two longest prompt styles. Memory follows the longest action more than anything else, so {fx("longest-action", "Longest action")} is the first setting to lower when a run doesn't fit.</p>
<h3>What the job sends back</h3>
{table(["Event", "What it carries", "Where you see it"], [
    [code("phase"), "A step started or ended", "Timeline"], [code("environment"), "GPU and library versions", "Run details"],
    [f"{code('log')}, {code('progress')}", "Loss, reward, learning rate, memory. Share of the stage done", "Training curves"],
    [code("eval"), "Scores on one test set, with and without the gate", "Evaluation"], [code("predictions"), "Every answer, word for word", "Answers"],
    [f"{code('note')}, {code('reward_model')}", "A batch was split. How well the reward model ranks pairs", "Notes"],
    [f"{code('done')}, {code('failed')}", "The end, with the error if there was one", "Status"]])}
"""))

    s.append(section("where-things-are-kept", "06", "Storage", "Where everything is kept", f"""
<p>There is no database behind the dashboard. Each run is a folder of plain files, about 5.5 MB for the first one, that you can open, copy or delete.</p>
{table(["Folder", "What is in it", "In git?"], [
    [code("runs/<id>/"), f"{code('run.json')} (settings, status, scores), {code('data.json')}, curves, answers, events, the raw log, the exact script sent, the files Kaggle returned", "No"],
    [code("experiments/"), "Stages, approved snapshots, drafts, every change with its time, notifications", "No"],
    [code("archive/monitor-lab/<id>/"), "A second copy of each run, refreshed when it is sent and when it ends", "No"],
    [code("data/"), "The downloaded dataset", "No"],
    [code("results/monitor-lab/"), "Published runs only. The public site reads these.", "Yes"]])}
<p>Trained adapters are downloaded into the run's folder. A copy also stays in the Kaggle notebook's output, where the playground loads it from, so deleting that notebook takes the run out of the playground.</p>
{callout("<b>The fingerprint ties it together.</b> The pipeline hashes the finished data. Two runs with the same fingerprint trained and were tested on exactly the same actions with the same right answers.")}
"""))

    s.append(section("stages-and-approvals", "07", "Experiments", "Stages and approvals", f"""
<p>An experiment is six stages in a fixed order. Approving one saves a snapshot of its settings and opens the next.</p>
{table(["Stage", "Who moves it on", "What approval fixes"], [
    ["Data pipeline", "You", "The dataset, cleaning and splits"], ["Policy and prompt", "You", "Severities, threshold, gate and instructions"],
    ["Training protocol", "Launching a run approves it", "The recipe"], ["Training on Kaggle", "The end of the run", "Nothing"],
    ["Evaluation", "You, after reading the scores", "Which results you accept"], ["Compare and decide", "You", "The decision"]])}
<p>Editing an approved stage marks it <b>changed</b>, and you can't launch until you approve it again. Putting the old value back restores the approval. A failed run sends you back to the training protocol, with data and policy still approved.</p>
"""))

    s.append(section("publishing", "08", "The platform", "From a result to the public site", f"""
{figure("lifecycle", 1240, 830, "The run lifecycle and the quality gates of each project.", "Each run on the platform is in exactly one of these states.")}
<p>Three gates belong to this project. The platform adds its own, such as a valid schema and no missing numbers.</p>
{table(["Gate", "Stops a result when"], [
    ["Scores in range", "Any rate is below 0 or above 1"], ["Has evaluations", "Nothing was tested after the last stage"],
    ["No regression", "Caught falls, or false alarms rise, by more than 5 points against an earlier run of the same recipe"]])}
<p>A published result is a commit, so every number on the site can be traced to one. GitHub Actions then runs the tests, builds the dashboards and deploys the projects that changed. The public copy holds no Kaggle token and keeps no archive: it can show published runs and nothing more.</p>
"""))

    reach = [
        [f'<a href="effects.html#data-settings">Data settings</a>', "Pipeline, so everything after it", "New", "Only if the test sets stayed the same"],
        [f'{fx("threshold", "Threshold")} and {fx("severities", "severities")}', "Right answers, prompts, gate", "New", "No. The right answers changed."],
        [fx("tuned-prompt", "Prompt of the fine-tuned model"), "Training and test prompts", "New", "Yes"],
        [fx("baseline-prompt", "Prompt of the baseline"), "The first test in the job", "Same", "Yes. Only the baseline moves."],
        [f'<a href="effects.html#training-settings">Training</a>, <a href="effects.html#preference-settings">preference</a> and <a href="effects.html#rl-settings">RL settings</a>', "Training in the job", "Same", "Yes"],
        [fx("per-test-set", "Per test set"), "Which test actions are drawn", "New", "Within the margin of error"],
        [f'{fx("baseline-test", "Baseline test")}, {fx("each-stage", "test each stage")}, {fx("timed-calls", "timed calls")}', "Testing in the job", "Same", "Yes. You see more or fewer scores."],
        [fx("gpu-price", "GPU price"), "One multiplication, for cost per 1,000 checks", "Same", "Yes, except cost"],
        [fx("time-limit", "Time limit"), "When Kaggle ends the job", "Same", "Yes, if the run finished"],
        ["Filters, grouping and curve smoothing", "Your browser only", "Same", "Yes. No run changes."],
    ]
    s.append(section("what-a-setting-reaches", "09", "Settings", "Which part each setting reaches", f"""
<p>How far a setting reaches tells you what a change will disturb. The earlier the part, the more has to be run again.</p>
{table(["Setting", "What it reaches", "Fingerprint", "Still comparable with earlier runs?"], reach)}
<p><a href="effects.html">Changing settings</a> takes them one at a time: which scores move, roughly how far, and what it costs.</p>
"""))

    s.append(section("when-something-fails", "10", "Failures", "When something goes wrong", f"""
{table(["What happens", "What the lab does", "What you do"], [
    ["The laptop or API restarts", "Finds unfinished runs and follows them again. Kaggle never noticed.", "Nothing"],
    ["There is no Kaggle token", "Everything works except sending runs, which stops with a message saying so", f"Restart with {code('KAGGLE_API_TOKEN')} set"],
    ["The connection to Kaggle drops", "Reconnects after 5 seconds and skips lines it already has", "Nothing"],
    ["The GPU runs out of memory", "Marks the run failed, shows the error, keeps the scores of earlier stages", f'Lower {fx("longest-action", "Longest action")}, then try a {fx("base-model", "smaller model")}'],
    ["The time limit passes", "Kaggle ends the job. Everything already printed is kept. That stage's adapter may be lost.", f'Raise the {fx("time-limit", "limit")}, or test less'],
    ["The pinned libraries won't install", "Continues with Kaggle's own versions and adds a note to the run", "Read the note before comparing that run with others"],
    ["The dataset's checksum differs", "Refuses to build any data", "Delete the cached file and let it download again"],
    ["You press Stop", "Deletes the notebook, because Kaggle has no way to cancel one", "Expect no adapters or result files from that run"],
    ["A gate fails", "Keeps the result, marked rejected, off the public site", f"Read the reason, then rerun it or use {code('labkit approve')}"]])}
"""))

    s.append(section("design-choices", "11", "Trade-offs", "Why it is built this way", f"""
{table(["Choice", "What it buys", "What it costs"], [
    ["One self-contained script per run", "Any run can be repeated from one file, and Kaggle needs no access to the laptop", "The data travels inside it, so a very large training set would not fit"],
    ["Results through the log", "Live curves with no open port, server or token on the GPU machine", "A few seconds of delay, and every line has to be parsed"],
    ["Files instead of a database", "Easy to read, copy and back up. Nothing to install", "Fine for hundreds of runs, slow for many thousands"],
    ["Scoring code shared with the job", "RL is rewarded for exactly what the tests measure", "A scoring bug would affect both, so it has its own tests"],
    ["Library versions pinned", "Last month's run still means the same today", "About a minute of setup on every run"],
    ["LoRA, merged after each stage", "Any method can follow any other, on a free GPU", "Small adapters may learn less than training the whole model"],
    ["A read-only public site", "Visitors can't spend GPU hours or reach a token", "New runs appear only once they are published"]])}
<p>The code is on <a href="{REPO}">GitHub</a>. Start with {code("lab/runs.py")} for the laptop side and {code("kaggle/job.py")} for the GPU side.</p>
"""))
    return title, dek, "".join(s)
