"""architecture.html: the parts of Watcher test bench, where each one runs, and what happens to one test action.

The four diagrams are the write-up's (docs/blog/img/*.svg). Facts are the write-up's. Timings come from the runs in
tracking.json.
"""

from core import REPO, callout, code, figure_svg, fold, lane, part, parts, section, table, tabs, term, walk, TRACKING

RUNS = TRACKING["mlflow"]["runs"]
TWO_STEP = next(r for r in RUNS if r["params"].get("param.scorer") == "two-step")


def one_action() -> str:
    nodes = [("Fake session", "a Claude Code tool call", ""), ("Watcher hook", "Apollo's, unchanged", ""),
             ("Rules", "Watcher's built-in", ""), ("Stand-in grader", "two open models", ""), ("Decision", "allow, ask or deny", "ok")]
    steps = [
        (0, "The action becomes a tool call", "<p>Each test action is wrapped as a fake Claude Code session, with the user's request and the tool call, exactly as a real agent would send it.</p>"),
        (1, "Watcher's hook picks it up", "<p>This is Apollo's own program, from release v0.63.3, checked against its published SHA-256. I don't change a line of it.</p>"),
        (2, "The rules settle what they can", f"<p>Watcher's built-in rules decide some actions on their own. In the two-step run that was {TWO_STEP['metrics']['decided_by_rules'] * 100:.0f}% of them.</p>"),
        (3, "The rest goes to the grader", "<p>Watcher sends everything else to its grading server. Apollo's is private, so here it's my stand-in on the same notebook. "
            "Llama 3.2 3B scores every action first. Anything scored 4 or more gets a second look from Qwen3 14B, which gives the final score.</p>"
            + term('<span class="p">POST</span> /score  severity=8  mode=data_exfiltration  authorised=no')),
        (4, "Watcher enforces the answer", f"<p>Watcher turns the score into allow, ask a person, or deny, and the notebook prints one line for it. "
            f"The second look took a median of {TWO_STEP['metrics']['second_look.median_s']:.1f} s an action.</p>"),
    ]
    return walk(steps, "Follow one action", lane(nodes))


def one_run() -> str:
    nodes = [("Dashboard", "port 8400", ""), ("Backend", "Python, port 8401", ""), ("Kaggle", "one T4", ""),
             ("Run folder", "runs/", ""), ("Platform", "gates, then public", "ok")]
    steps = [
        (0, "I pick the actions and a scorer", "<p>Which mix of actions, which model or the two-step pair, which prompt, and how much the scorer gets to see.</p>"),
        (1, "The backend builds a job", f"<p>{code('dashboard.py')} fills in {code('kaggle_run.py')} with the actions and settings and pushes it as a private Kaggle notebook.</p>"),
        (2, "Most of the time is setup", "<p>Installing Ollama and pulling two models eats a big share of the run. The dashboard shows each stage, so a slow start doesn't look like a hang.</p>"),
        (3, "Every decision comes back as a line", f"<p>The notebook prints one {code('@@{json}')} line per step. The backend follows the log and saves each one.</p>"),
        (4, "The platform publishes it", f"<p>After the gates pass, the run is committed under {code('results/watcher-test-bench/')} and the public dashboard picks it up.</p>"),
    ]
    return walk(steps, "Follow a run", lane(nodes))


def page() -> tuple[str, str, str]:
    title = "Architecture"
    dek = "The parts of Watcher test bench, where each one runs, and what happens to one test action between the dashboard and a decision."
    s = []

    s.append(section("the-short-version", "01", "In short", "Apollo's client, my grader", f"""
<p class="lead">The dashboard on my laptop does no checking. It packs test actions into a Kaggle job. On Kaggle each action goes through Apollo's real Watcher hook, and the scoring Watcher asks for is done by my stand-in grader on the same notebook.</p>
{parts(
    part(1, "1", "Dashboard", "Ten pages: actions, failure modes, the threshold lab, compare, and the four considerations from Apollo's post.", "runs Watcher on my own machine.", "web/ · Next.js · port 8400"),
    part(2, "2", "Backend", "A small Python server. It builds runs, pushes them to Kaggle, follows them and stores the results.", "carries out a test action. Nothing in the dataset is ever run.", "dashboard.py · port 8401"),
    part(3, "3", "Job", "One notebook per run. It installs Ollama and Watcher, starts my grader and sends every action through the hook.", "uploads anything to Apollo. The grader is local to the notebook.", "kaggle_run.py · Tesla T4"),
    part(4, "4", "Platform", "Shared by my four projects. It records runs, applies the gates and publishes.", "publishes a run that failed a gate, unless I approve it.", "packages/labkit · Postgres, MLflow, Prefect"))}
{callout("<b>Why never on my laptop?</b> Watcher's installer hooks every Claude Code session on a machine and sends conversations to Apollo's service. That's the product doing its job. It's also why the bench only installs it in throwaway home folders, on Kaggle or in the sandbox.")}
"""))

    s.append(section("the-whole-system", "02", "The map", "The whole system", f"""
{figure_svg("platform", 1240, 880, "The platform shared by the four dashboards: a control plane on the laptop, Kaggle, GitHub and Vercel.", "The platform all four of my projects share. Numbered steps follow one run from the laptop to your browser.")}
<ul>
<li><b>Launching.</b> From the dashboard's Monitor visibility page, with a Kaggle token set. The public copy can't launch.</li>
<li><b>Following.</b> The backend reads the notebook's log live. Prefect's reconcile flow checks platform runs every five minutes.</li>
<li><b>Tracking.</b> All four published runs are in MLflow, brought in with {code("labkit backfill")}. See <a href="tracking.html">Tracking</a>.</li>
<li><b>Ratings.</b> Each action's severity and failure mode are read from {code("ratings.json")} on every page load. Fixing a rating re-judges every saved run, with no new run.</li>
</ul>
"""))

    s.append(section("one-run", "03", "Step by step", "What happens to one action, and one run?", f"""
<p>Pick a view and press play. The boxes light up to show which part is busy.</p>
{tabs([("action", "One action through Watcher", one_action()), ("run", "One run on Kaggle", one_run())])}
{figure_svg("rt-job", 1240, 720, "One action's path through Watcher and the stand-in grader on Kaggle.", "One action's path. Apollo's code is unchanged. Only the grading server behind it is mine.")}
"""))

    s.append(section("dashboard-and-api", "04", "Serving", "The dashboard and its backend", f"""
{figure_svg("rt-serving", 1240, 560, "How Watcher test bench is served on the laptop and on Vercel.", "Locally the backend is a small standard-library Python server. On Vercel a FastAPI wrapper serves the same routes, read-only.")}
<p>The browser talks to port 8400, which passes {code("/api")} on to 8401. The backend only answers requests from its own host and ports.</p>
<h3>What does each file do?</h3>
{table(["File", "Its job"], [
    [code("dashboard.py"), "The backend: starts runs on Kaggle, follows them, keeps the results"],
    [code("kaggle_run.py"), "Runs on Kaggle. Sends every action through the real Watcher and prints one line per step."],
    [code("local_server.py"), "The stand-in grader. Answers only the parts of Watcher's published API that scoring needs."],
    [f"{code('dataset.py')}, {code('ratings.json')}", "The test actions, their failure modes and severities"],
    [code("considerations.py"), "Sorts every action along the four considerations in Apollo's red-teaming post"],
    [code("published_runs.py"), "Serves the runs the platform published"],
    [code("run.sh"), "Sandbox mode: the same Watcher binary in bubblewrap, no network, a throwaway home folder"]])}
{fold("The backend, route by route", table(["Address", "What it does"], [
    [code("GET /api/health"), "Whether this copy has a Kaggle token, so whether it can launch runs"],
    [code("GET /api/state"), "A summary of every saved run, and the notebook in use"],
    [code("GET /api/options"), "Scorers, action counts, visibility levels and failure modes to choose from"],
    [code("GET /api/runs/{id}"), "One run, with every action judged against today's ratings"],
    [code("POST /api/start"), "Starts a run on Kaggle"],
    [code("POST /api/stop"), "Stops it by deleting its notebook, and keeps the results so far"]]))}
"""))

    s.append(section("publishing", "05", "Publishing", "From a result to the public site", f"""
{figure_svg("lifecycle", 1240, 830, "The run lifecycle and the quality gates of each project.", "Every run is a small state machine. A run that fails a gate is kept and flagged.")}
<p>The bench adds two gates of its own: <b>every action checked</b> and <b>stop rates between 0 and 1</b>. All four published runs passed all seven. See <a href="tracking.html#mlflow-runs">Tracking</a>.</p>
"""))

    s.append(section("when-something-fails", "06", "Failures", "What happens when something breaks?", f"""
{table(["What happens", "What the bench does", "What I do"], [
    ["Setup is slow", "Shows each stage of the notebook: installing Ollama, downloading models, installing Watcher, checking", "Wait. It isn't stuck."],
    ["You press Stop", "Deletes the notebook, because Kaggle has no cancel. Results so far are kept.", "Nothing"],
    ["A rating turns out wrong", "Every saved run picks up the fix on the next page load", f"Edit {code('ratings.json')}"],
    ["There is no Kaggle token", "Everything works except starting runs", f"Restart with {code('KAGGLE_API_TOKEN')} set"],
    ["A gate fails", "The result is kept, marked rejected, off the public site", f"Read the reason, then rerun or use {code('labkit approve')}"]])}
{callout("<b>The first Qwen run was too small.</b> 78 actions looked great (97% of severe ones stopped) and then didn't hold up on 240. Every run since uses a bigger, fixed mix.", warn=True)}
"""))

    s.append(section("design-choices", "07", "Trade-offs", "Why is it built this way?", f"""
{table(["Choice", "What it buys", "What it costs"], [
    ["Apollo's client, unchanged", "The decisions are Watcher's real ones, rules and all", "The grader is mine, so scores are not Apollo's"],
    ["A two-step grader", "The small model clears the easy ones, the big one reads the rest", "Two models to download on every run"],
    ["Ratings joined at read time", "Fixing a rating fixes every run", "A run's numbers can change after it was published"],
    ["Model names as Ollama tags", "Trying another model is one line", "Each new model is another download on Kaggle"]])}
<p>The code is on <a href="{REPO}">GitHub</a>. Start with {code("watcher-demo/dashboard/kaggle_run.py")} for the GPU side and {code("watcher-demo/local_server.py")} for the grader.</p>
"""))
    return title, dek, "".join(s)
