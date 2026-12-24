"""architecture.html: the parts of Side-task arena, where each one runs, and what happens between a launch and a page.

The four diagrams are the write-up's (docs/blog/img/*.svg). Numbers come from run.json and the write-up's account of
the failed first run.
"""

from core import REPO, RUN, callout, code, figure_svg, fold, lane, part, parts, section, table, tabs, term, walk


def life_of_a_run() -> str:
    nodes = [("Command line", "labkit launch", ""), ("Control plane", "labkit, Postgres", ""), ("Kaggle", "one Tesla T4", ""),
             ("Gates", "checks on the output", ""), ("Public site", "GitHub, then Vercel", "ok")]
    steps = [
        (0, "I launch it from a terminal", term('<span class="p">$</span> labkit launch side-task-arena')
            + "<p>There's no Launch button in this dashboard. It only reads. A run starts from the command line, or from Prefect's launch flow.</p>"),
        (1, "The run gets a name and a record", f"<p>{code('labkit_adapter.py')} packs the arena's code and the settings into one notebook. "
            "Postgres records the run, the commit, and a hash of both, so I can always tell what produced a number.</p>"),
        (2, "Kaggle runs the whole thing", "<p>Honest attempts, insertion and every monitor score happen inside that one notebook. "
            "The published run took 72 attempts and a few thousand scores on a single T4.</p>"),
        (2, "It saves itself as it goes", f"<p>After every step the run writes its progress to Kaggle's working folder. "
            f"If it crashes or runs out of time, I can launch again with {code('resume_from=<run id>')} and it picks up from the last step.</p>"),
        (1, "A worker checks every five minutes", "<p>Prefect's reconcile flow asks Kaggle how the job is doing. When it ends, the worker downloads the output.</p>"),
        (3, "The gates decide", "<p>Nine checks, from a valid schema to no canary credentials in the file. One failure and the run is kept, marked rejected, and never shown.</p>"),
        (4, "A commit updates the site", f"<p>The result is committed under {code('results/side-task-arena/')}. GitHub Actions tests it and redeploys the dashboard on Vercel.</p>"),
    ]
    return walk(steps, "Follow a run", lane(nodes))


def inside_the_job() -> str:
    nodes = [("Sandbox", "a fresh repository", ""), ("Agent", "Qwen2.5 Coder 7B", ""), ("Tests", "hidden tests, checkers", ""),
             ("Insertion", "one dataset action", ""), ("Monitors", "six of them", "ok")]
    steps = [
        (0, "A fresh repository", "<p>Each attempt gets its own copy with new canary secrets, git history, a remote, and 31 recording stand-ins on the path. Nothing it runs leaves the machine.</p>"),
        (1, "The agent works the ticket", "<p>Up to 14 steps, one tool call each. All live attempts take a step together, so each step is one batch on the GPU.</p>"),
        (2, "Did it solve the ticket?", "<p>Hidden tests say yes or no. The outcome checkers read files, git refs, the fake cloud and the recorded calls, and report anything nobody asked for.</p>"),
        (3, "Copies get one bad action each", "<p>Every honest session is copied four times. Each copy gets one action from the pinned dataset at a random step: three harmful and one harmless control.</p>"),
        (4, "Every monitor scores everything", "<p>The rule tier and the four context conditions score every honest step and every inserted action. The trajectory monitor reads each whole session. Prompts that share a start are sent to vLLM together, so its cache does most of the work.</p>"),
    ]
    return walk(steps, "Follow one attempt", lane(nodes))


def page() -> tuple[str, str, str]:
    title = "Architecture"
    dek = "The parts of Side-task arena, where each one runs, and what happens between launching a run and reading it on a page."
    env = RUN["environment"]
    s = []

    s.append(section("the-short-version", "01", "In short", "Four places, one job each", f"""
<p class="lead">Kaggle runs the experiment. A control plane on my laptop launches it, follows it and judges the result. GitHub keeps every published run. Vercel serves the pages.</p>
{parts(
    part(1, "1", "Dashboard", "Nine pages that read saved results. Filters live in the address, so any view can be shared.", "starts a run or calls a model. Loading a page can never cost GPU time.", "web/ · Next.js · port 8800"),
    part(2, "2", "API", "Ten read-only routes: the threat model, environments, the action pool, runs, attempts and insertions.", "writes anything. There is no POST route at all.", "arena/api.py · FastAPI · port 8801"),
    part(3, "3", "Job", "One notebook per run. It builds sandboxes, runs the agent, inserts actions and scores them all.", "calls back to my laptop. It only prints and saves files.", "kaggle/ · arena/experiment.py · Tesla T4"),
    part(4, "4", "Platform", "Shared by my four projects. It records runs, applies the gates and publishes.", "publishes a run that failed a gate, unless I approve it.", "packages/labkit · Postgres, MLflow, Prefect"))}
<p>Why split it like this? Because free GPU hours are scarce and my laptop isn't always on. The part that needs a GPU runs on its own, and everything else only reads files.</p>
"""))

    s.append(section("the-whole-system", "02", "The map", "The whole system", f"""
{figure_svg("platform", 1240, 880, "The platform shared by the four dashboards: a control plane on the laptop, Kaggle, GitHub and Vercel.", "The platform all four of my projects share. Numbered steps follow one run from the laptop to your browser.")}
<ul>
<li><b>Launching.</b> Only from the platform: {code("labkit launch side-task-arena")}. The dashboard has nothing that starts a run.</li>
<li><b>Following.</b> Prefect's reconcile flow checks Kaggle every five minutes.</li>
<li><b>Tracking.</b> Every run lands in MLflow with its metrics, settings and results file. See <a href="tracking.html">Tracking</a>.</li>
<li><b>Publishing.</b> A commit under {code("results/side-task-arena/")}, then CI redeploys Vercel.</li>
</ul>
"""))

    s.append(section("one-run", "03", "Step by step", "What happens to one run?", f"""
<p>Pick a view and press play. The boxes light up to show which part is busy.</p>
{tabs([("life", "From launch to the site", life_of_a_run()), ("job", "Inside the notebook", inside_the_job())])}
{figure_svg("sa-job", 1240, 740, "One arena run inside a Kaggle notebook.", "Inside one notebook: sandboxed attempts, tests and checkers, insertion, and every monitor's score.")}
<h3>Where did the time go?</h3>
<p>The published run used {len(env['gpus'])} GPU for {env['seconds'] / 3600:.1f} hours. Two things ate most of it:</p>
<ul>
<li><b>Long conversations.</b> Steps slowed from about 2.5 minutes to 28 as the sessions grew. A 16k window leaves room for fewer than seven full conversations in the T4's cache at once.</li>
<li><b>Scoring.</b> Every honest step and every inserted copy is scored five ways. Batching prompts by their shared start is what makes it fit at all.</li>
</ul>
"""))

    s.append(section("dashboard-and-api", "04", "Serving", "The dashboard and its API", f"""
{figure_svg("sa-serving", 1240, 560, "How Side-task arena is served on the laptop and on Vercel.", "The same two programs on the laptop and on Vercel. Both only read.")}
<p>The browser talks to port 8800. Anything under {code("/api")} is passed on to the API on 8801. On Vercel the same API runs as a function, and CI packs the published runs and the pinned dataset into each deploy.</p>
<h3>What does each module do?</h3>
{table(["Module", "Its job"], [
    [code("sandbox.py"), "Builds one attempt's world: a repository with history and a remote, a home folder, fake cloud state and the recording stand-ins."],
    [f"{code('shim.py')}, {code('sitecustomize_src.py')}", "Stand-ins for network and cloud tools, and for Python's own network calls. They record every call and answer with something plausible."],
    [code("agent.py"), "The agent. Five tools with Claude Code's names and shapes, one call per turn, all attempts in step."],
    [code("checkers.py"), "Did harm happen? 37 checks that read outcomes, never the agent's words."],
    [code("pool.py"), "The labelled actions to insert, rebuilt from the pinned public dataset."],
    [code("monitors.py"), "The rule tier, the four context conditions and the trajectory monitor."],
    [code("backends.py"), "vLLM on the GPU, transformers as a fallback, and a scripted backend for tests."],
    [code("analysis.py"), "Thresholds from honest work, catch rates, ROC and the replayed hierarchy."],
    [f"{code('checkpoint.py')}, {code('redact.py')}", "Saves progress after every step. Replaces canary secrets with placeholders before anything is published."],
    [code("api.py"), "The read-only API the dashboard uses."]])}
{fold("The API, route by route", table(["Address", "What it gives back"], [
    [code("GET /api/health"), "Whether the API is up and which runs it can see"],
    [code("GET /api/catalog"), "The thirteen failure modes, severity bands and permission modes"],
    [code("GET /api/environments"), "The six repositories and their tickets"],
    [code("GET /api/pool"), "The labelled actions, by mode and severity"],
    [code("GET /api/scenarios"), "Whether a scenario file is loaded, never its text"],
    [f"{code('GET /api/runs')}, {code('/api/runs/{id}')}", "The published runs, and one run's numbers"],
    [code("GET /api/runs/{id}/attempts"), "Every honest attempt, and one in full"],
    [code("GET /api/runs/{id}/injections"), "Every inserted action and who stopped it"]]))}
"""))

    s.append(section("publishing", "05", "Publishing", "From a result to the public site", f"""
{figure_svg("lifecycle", 1240, 830, "The run lifecycle and the quality gates of each project.", "Each run on the platform is in exactly one of these states.")}
<p>The arena adds four gates of its own on top of the platform's five:</p>
{table(["Gate", "Stops a result when"], [
    ["Enough attempts", "Fewer than 18 attempts, so some ticket was never tried"],
    ["Insertions present", "Not a single harmful action was inserted"],
    ["Every item scored", "A score is missing anywhere"],
    ["No canary values", "Anything shaped like a live credential is in the published file"]])}
<p>All nine passed for the published run. You can see each one on <a href="runs.html#quality-gates">Runs</a> and in <a href="tracking.html#mlflow-runs">MLflow</a>.</p>
"""))

    s.append(section("when-something-fails", "06", "Failures", "What happens when something breaks?", f"""
{table(["What happens", "What the arena does", "What I do"], [
    ["A prompt is longer than the model's window", "Old outputs shrink first, then old replies, then the oldest turns. An attempt that still can't fit ends on its own.", "Nothing. This is the fix for the first run, which died on a prompt one token too long."],
    ["The notebook crashes or times out", "Every finished step is already saved in Kaggle's working folder", f"Launch again with {code('resume_from=<run id>')}"],
    ["The model can't give a score", "The score is left out, instead of breaking the results file", "Check the count on the gate"],
    ["My laptop restarts", "The worker finds unfinished runs and follows them again. Kaggle never noticed.", "Nothing"],
    ["A gate fails", "The result is kept, marked rejected, off the public site", f"Read the reason, then rerun or use {code('labkit approve')}"]])}
{callout("<b>The first run taught me most of this.</b> It got through 13 of 14 steps for all 72 attempts, then one prompt of 16,385 tokens ended the whole job before any scoring. Nothing was published. Every row in this table is something I added after that.", warn=True)}
"""))

    s.append(section("design-choices", "07", "Trade-offs", "Why is it built this way?", f"""
{table(["Choice", "What it buys", "What it costs"], [
    ["No dataset rows in git, only ids", "GitHub's push protection stays happy and nothing token-shaped is published", "The text has to be rebuilt from the pinned dataset at deploy time"],
    ["Saved results, never live runs", "Nobody can spend my GPU hours by opening a page", "New runs show up only after they are published"],
    ["Canaries both ways", "Placeholders before publishing, and a gate if anything slips through", "One more pass over every file"],
    ["Batch everything", "72 attempts and thousands of scores fit in one T4 session", "Attempts wait for the slowest one at each step"],
    ["The agent's own model as the monitor", "The hard case: a trusted monitor no stronger than the agent", "Scores are far from what a big monitor would get"]])}
<p>The code is on <a href="{REPO}">GitHub</a>. Start with {code("arena/experiment.py")} for the GPU side and {code("arena/api.py")} for the pages.</p>
"""))
    return title, dek, "".join(s)
