"""architecture.html: the parts of Security cascade, where each tier runs, and what happens between a file and an alert.

The four diagrams are the write-up's (docs/blog/img/*.svg). Defaults come from catalog.json, tier-1 timing from the
published tier-1 run in tracking.json.
"""

from core import CATALOG, REPO, callout, code, figure_svg, fold, lane, part, parts, section, table, tabs, term, walk, TRACKING

RUN = CATALOG["defaults"]["run"]
POL = CATALOG["defaults"]["policy"]
T1 = TRACKING["mlflow"]["runs"][0]["metrics"]


def one_file() -> str:
    nodes = [("Tier 1", "patterns, on the CPU", ""), ("Policy", "who gets asked", ""), ("Tier 2", "a small specialist", ""),
             ("Tier 3", "the investigator", ""), ("Alert", "what a reviewer sees", "ok")]
    steps = [
        (0, "Tier 1 scans the file", f"<p>Sixteen pattern monitors, one per category, score the file in about {T1['t1_micros_per_sample'] / 1000:.1f} ms. "
            "Each signal has a weight, and the weights of one category add up with noisy-OR.</p>"),
        (1, "The policy decides who to ask", f"<p>Any category at {POL['t1_threshold']:.2f} or more is sent to tier 2, one question per category. "
            "A category can also be set to always go to tier 2, for the weaknesses tier 1 has no patterns for.</p>"),
        (2, "Tier 2 answers yes or no", f"<p>A small Qwen2.5 Coder model judges exactly one weakness. Below {POL['t2_dismiss']:.2f} the flag is dropped. "
            f"At {POL['t2_alert']:.2f} or more it alerts. Anything in between goes on to tier 3.</p>"),
        (3, "Tier 3 reads the whole file", "<p>The investigator gets the file, every category's one-line summary and tier 1's hints. "
            "It traces where input enters and whether it reaches something dangerous, and returns each weakness with its lines and a fix.</p>"),
        (4, "A reviewer gets the alert", "<p>The alert queue shows the file, the tier that decided, and the evidence lines. "
            "Every answer is kept, so I can replay a different policy over the same run later without touching a GPU.</p>"),
    ]
    return walk(steps, "Follow one file", lane(nodes))


def one_run() -> str:
    nodes = [("Dashboard", "New run page", ""), ("API", "FastAPI, port 8601", ""), ("Kaggle", "two Tesla T4s", ""),
             ("Run folder", "runs/", ""), ("Platform", "gates, then public", "ok")]
    steps = [
        (0, "I pick samples and a policy", f"<p>On the New run page: which datasets, how many pairs (default {RUN['max_pairs']}), and which models for tiers 2 and 3. "
            "The page checks the plan and shows the GPU time before I send it.</p>"),
        (1, "Everything becomes one job", "<p>The API packs the chosen samples, the prompts and the policy into a script and pushes it as a private Kaggle notebook.</p>"),
        (2, "Two T4s answer tiers 2 and 3", "<p>The job prints one JSON line per event: phases, every tier-2 probability and every tier-3 report. Shortened, a run looks like this:</p>" + term(
            '<span class="d">phase</span> loading Qwen2.5-Coder-1.5B-Instruct',
            '<span class="d">t2</span> sample 0042 · sql_injection · p=0.93',
            '<span class="d">t3</span> sample 0042 · 1 finding · line 10',
            '<span class="d">done</span>')),
        (3, "The API writes each line down", "<p>It follows the notebook's log and saves every answer as it arrives. If the connection drops, it reads the log again and skips what it has.</p>"),
        (4, "The platform publishes it", f"<p>The same gates as every project, plus one of its own: enough samples. The result is committed under {code('results/security-cascade/')}.</p>"),
    ]
    return walk(steps, "Follow a run", lane(nodes))


def page() -> tuple[str, str, str]:
    title = "Architecture"
    dek = "The parts of Security cascade, where each tier runs, and what happens between a file of code and an alert."
    s = []

    s.append(section("the-short-version", "01", "In short", "Cheapest first", f"""
<p class="lead">Tier 1 runs on my laptop in about a millisecond a file. Tiers 2 and 3 need a GPU, so they run on Kaggle. Any policy can be replayed afterwards in the browser, because every answer is kept.</p>
{parts(
    part(1, "1", "Dashboard", "Twelve pages: the catalog, data, tuning, the inspector, the cascade designer, alerts and runs.", "talks to Kaggle, or sees a token.", "web/ · Next.js · port 8600"),
    part(2, "2", "API", "Runs tier 1, replays policies, sends tier-2 and tier-3 jobs to Kaggle and follows them.", "runs a model itself. The laptop only does patterns.", "cascade/ · FastAPI · port 8601"),
    part(3, "3", "Job", "One notebook per run with two T4s. It loads the tier-2 and tier-3 models and answers every question.", "calls back to my laptop. It only prints and saves files.", "kaggle/job.py · 2 × Tesla T4"),
    part(4, "4", "Platform", "Shared by my four projects. It records runs, applies the gates and publishes.", "publishes a run that failed a gate, unless I approve it.", "packages/labkit · Postgres, MLflow, Prefect"))}
<p>Why three tiers? Because a GPU minute costs far more than a CPU millisecond. If cheap patterns can clear most files, the big model only has to read the hard ones.</p>
"""))

    s.append(section("the-whole-system", "02", "The map", "The whole system", f"""
{figure_svg("platform", 1240, 880, "The platform shared by the four dashboards: a control plane on the laptop, Kaggle, GitHub and Vercel.", "The platform all four of my projects share. Numbered steps follow one run from the laptop to your browser.")}
<p>There are two ways a cascade run gets made:</p>
{table(["", "From the dashboard", "From the platform"], [
    ["Started by", "Send on the New run page", code("labkit launch security-cascade")],
    ["Watching it", "Live, every answer as it arrives", "Checked every five minutes by Prefect"],
    ["Results go to", f"{code('runs/')} on the laptop", f"{code('results/')} in the repository, and MLflow"],
    ["Public site", f"After {code('labkit backfill security-cascade')}", "Once the gates pass"]])}
<p>The one published run is tier 1 only, computed by the platform itself. No run of tiers 2 and 3 has finished yet, so <a href="tracking.html">Tracking</a> shows a single row.</p>
"""))

    s.append(section("one-run", "03", "Step by step", "What happens to one file, and one run?", f"""
<p>Pick a view and press play. The boxes light up to show which part is busy.</p>
{tabs([("file", "One file through the tiers", one_file()), ("run", "One run on Kaggle", one_run())])}
{figure_svg("sc-job", 1240, 730, "One security cascade run, tier 1 on the CPU and tiers 2 and 3 on two T4s.", "Cheapest first: tier 1 and every prompt are prepared on the CPU, two T4s answer tiers 2 and 3.")}
<h3>Which models can each tier use?</h3>
{table(["Tier", "Choices", "Default"], [
    ["Tier 1", "Pattern monitors, 226 signals over 16 categories", "Always on"],
    ["Tier 2", "Qwen2.5 Coder 0.5B, 1.5B or 3B", RUN["tier2"]["model"].split("/")[-1]],
    ["Tier 3", "Qwen2.5 Coder 7B in half precision over both T4s, 14B in 4-bit, or 3B", RUN["tier3"]["model"].split("/")[-1]]])}
<p>A run has a time limit of {RUN['time_limit_minutes']} minutes by default. Code longer than {RUN['max_code_chars']:,} characters is cut before a model sees it.</p>
"""))

    s.append(section("dashboard-and-api", "04", "Serving", "The dashboard and its API", f"""
{figure_svg("sc-serving", 1240, 560, "How Security cascade is served on the laptop and on Vercel.", "The same programs on the laptop and on Vercel. Only the laptop can start runs.")}
<p>The browser talks to port 8600, which passes {code("/api")} on to 8601. The API only answers requests from its own host and ports, so another website open in your browser can't start a Kaggle job.</p>
<h3>What does each module do?</h3>
{table(["Module", "Its job"], [
    [code("catalog.py"), "Sixteen categories, 226 signals and 17 mitigations, each with a weight and a note"],
    [code("detectors.py"), "Tier 1: one pattern monitor per category"],
    [code("sources.py"), "The two pinned datasets, checked against SHA-256 sums on every start"],
    [code("bench.py"), "Every sample with its tier-1 scores, cached on disk"],
    [code("policy.py"), "Replays a policy over recorded answers: catches, false alarms, reach, GPU cost and the frontier"],
    [code("insights.py"), "Tier-1 analysis beyond one threshold, and the cascade's decision for one sample"],
    [code("prompts.py"), "What tiers 2 and 3 are asked, and how their answers are read"],
    [f"{code('runs.py')}, {code('kaggle_client.py')}", "Starts runs on Kaggle, follows the log, fetches results, deletes notebooks"],
    [code("published.py"), "Serves the runs the platform published"],
    [code("api.py"), "The API the dashboard uses"]])}
{fold("The API, route by route", table(["Address", "What it does"], [
    [f"{code('GET /api/health')}, {code('/api/catalog')}", "Whether runs can be sent. The categories and defaults"],
    [f"{code('GET /api/data/summary')}, {code('/api/data/samples')}", "The data, and one sample"],
    [f"{code('POST /api/prompts')}, {code('/api/inspect')}", "The prompts a sample would get. Tier 1 on your own code"],
    [f"{code('GET /api/tier1/curves')}, {code('/signals')}, {code('/confusion')}", "Tier 1's scoreboard"],
    [f"{code('POST /api/simulate')}, {code('/api/alerts')}, {code('/api/frontier')}", "Replay a policy, list its alerts, find the policies nothing beats"],
    [f"{code('POST /api/runs/check')}, {code('POST /api/runs')}", "Check a plan. Send it"],
    [f"{code('GET /api/runs/{id}')}, {code('/trace')}, {code('POST /stop')}", "One run, its log, and stopping it"]]))}
"""))

    s.append(section("keeping-it-honest", "05", "Honesty", "How is the test kept fair?", """
<ul>
<li><b>No give-aways.</b> Comments are stripped, and names that give the label away (like <code>login_bad</code>) are renamed before any monitor sees the code.</li>
<li><b>Pairs stay together.</b> Each vulnerable file and its fix land in the same half, by a hash of the pair's id.</li>
<li><b>Tune on one half, report the other.</b> I adjusted patterns and thresholds on the tune half only.</li>
<li><b>Pinned data.</b> Both datasets are pinned to one revision and checked on every start.</li>
</ul>
"""))

    s.append(section("publishing", "06", "Publishing", "From a result to the public site", f"""
{figure_svg("lifecycle", 1240, 830, "The run lifecycle and the quality gates of each project.", "Each run on the platform is in exactly one of these states.")}
<p>The cascade's own gate is <b>enough samples</b>: a run that scored too few files can't be compared with anything. The published tier-1 run passed all six gates. See <a href="tracking.html#mlflow-runs">Tracking</a>.</p>
"""))

    s.append(section("when-something-fails", "07", "Failures", "What happens when something breaks?", f"""
{table(["What happens", "What the cascade does", "What I do"], [
    ["There is no Kaggle token", "Tier 1, the designer and replay all work. Sending a run stops with a message.", f"Restart with {code('KAGGLE_API_TOKEN')} set"],
    ["The connection to Kaggle drops", "Reads the log again and skips lines it has", "Nothing"],
    ["A flag has no tier-3 answer", "It is unresolved, and the policy decides: alert (the default) or drop it", "Pick which you prefer in the cascade designer"],
    ["You press Stop", "Deletes the notebook, because Kaggle has no cancel. Answers so far are kept.", "Replay what came back"],
    ["A dataset's checksum differs", "Refuses to start", "Delete the cached file and let it download again"]])}
{callout("<b>The catalog is Claude's, not an expert's.</b> The categories and tier-1 patterns were written by Claude and not checked by a security reviewer. Treat a miss as a gap to fill, not a finding.", warn=True)}
"""))

    s.append(section("design-choices", "08", "Trade-offs", "Why is it built this way?", f"""
{table(["Choice", "What it buys", "What it costs"], [
    ["Keep every answer", "Any policy can be replayed later for free", "Runs store more than they need for one policy"],
    ["One question per category", "Tier 2 only has to know one weakness at a time", "A file with three flags costs three questions"],
    ["Tier 1 on the CPU", "About a millisecond a file, no GPU at all", "Patterns miss whatever they don't describe"],
    ["One Kaggle run at a time", "Free GPU hours last longer", "A second plan waits for the first"]])}
<p>The code is on <a href="{REPO}">GitHub</a>. Start with {code("cascade/detectors.py")} for tier 1 and {code("kaggle/job.py")} for tiers 2 and 3.</p>
"""))
    return title, dek, "".join(s)
