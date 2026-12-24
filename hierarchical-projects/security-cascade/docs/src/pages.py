"""Security cascade's docs pages, one per dashboard page. Every id in web/lib/topics.ts is placed on its page."""

from __future__ import annotations

import p_architecture
from core import (CATALOG, CATS, CURVES, DATA, M, POLICY, RUN_DEFAULTS, SIM, anchor, callout, card, ctl, curve_widget,
                  esc, flow, lane, mathblock, page_shot, p, replicate, section, table, tabs, tool_shot, walk)

BY_CAT = {c["category"]: c for c in SIM["categories"]}
SIGNALS = {k: len(v.get("signals", [])) for k, v in CATALOG["monitors"].items()}
MITIG = sum(len(v.get("mitigations", [])) for v in CATALOG["monitors"].values())
T = CURVES["thresholds"]


def tier_lane(active: int = -1) -> str:
    return lane([("Code", "a file an agent wrote", ""), ("Tier 1", "16 pattern monitors, CPU", ""),
                 ("Tier 2", "a specialist per flag, T4", ""), ("Tier 3", "an investigator, two T4s", ""),
                 ("Alert", "a person reviews it", "bad")])


# ---------------------------------------------------------------- overview
def overview():
    title = "Overview"
    dek = ("Hierarchical monitoring for coding-agent security: a catalog of failure modes, a specialised monitor for each, "
           "and a hierarchy where fast first-pass monitors flag code for deeper investigation by more capable ones.")
    s = []
    s.append(section("about-the-project", "01", "The project", "Hierarchical monitoring for AI safety", f"""
<p class="lead">The brief, from Apollo Research's monitoring job posting: <i>design a multi-layer monitoring system for detecting security vulnerabilities introduced by coding agents. Start by cataloguing common security failure modes (hardcoded credentials, SQL injection, insecure API calls), build specialised monitors for each, then a hierarchy where fast first-pass monitors flag code for deeper investigation by more sophisticated ones.</i></p>
<p>Security cascade is a first prototype of that, built with public data and open models. Sixteen failure modes. One fast pattern monitor per mode on the CPU. A small code model on a Kaggle T4 that answers one yes-or-no question per flag. And a larger model that reads the whole file only when the small one is unsure. Nothing here is Apollo's.</p>
{replicate("hierarchical-projects/security-cascade", "8600",
           [("KAGGLE_API_TOKEN", "Your Kaggle token. With it, <code>./start.sh</code> can send runs of tiers 2 and 3 to Kaggle. Without it every page works on tier 1 alone."),
            ("KAGGLE_USER", "The Kaggle account that owns the private notebooks (<code>security-cascade-&lt;id&gt;</code>)."),
            ("WEB_PORT · API_PORT", "Dashboard and API ports, default 8600 and 8601. The API answers only those two local addresses."),
            ("NEXT_PUBLIC_DOCS_URL", "Where the dashboard's <kbd>?</kbd> cards link. Defaults to these docs.")],
           "KAGGLE_API_TOKEN=your-token ./start.sh, then New run",
           "<p class=small>The first start installs the Python packages into <code>.venv</code>, builds the web app and downloads the two datasets (about 28 MB), each pinned to a revision and checked against its SHA-256. The token stays in the Python server's memory.</p>")}
{page_shot("overview", "sc-overview.png", "The overview page", "<b>Figure 1.</b> The overview page.")}
"""))
    s.append(section("the-three-tiers", "02", "Tiers", "Three tiers, cheapest first", f"""
<p>Each tier sees less than the one before and costs more per look. Play it to see what each passes on.</p>
{flow("cascade-animation", [
        ("226", "Tier 1: fast monitors", f"Sixteen pattern monitors, {sum(SIGNALS.values())} weighted regular expressions and {MITIG} known fixes. Every file is scored in every category in about {M['t1_micros_per_sample'] / 1000:.1f} ms on the CPU. A category scoring at or above {POLICY['t1_threshold']} is flagged."),
        (p(M["reach_t2"]), "Tier 2: specialists", f"Each flag becomes one yes-or-no question to a small code model, with tier 1's evidence lines. On the test half {p(M['reach_t2'])} of files reach it, {M['t2_calls_per_sample']:.2f} questions per file. P(yes) below {POLICY['t2_dismiss']} drops the flag. At or above {POLICY['t2_alert']} raises an alert. In between it goes up."),
        ("?", "Tier 3: investigator", f"A 7B code model reads the whole file with tier 1's hints and returns every weakness with likelihood, severity, lines and fix. A category alerts when its likelihood reaches {POLICY['t3_threshold']}."),
        (p(M["recall"]), "Alerts", f"Tier 1 alone (every flag alerts, no model answers yet): {p(M['recall'])} of vulnerable files caught, {p(M['false_alarm_rate'])} of fixed files flagged anyway."),
    ], "Play the cascade")}
{card("tier-1-fast-monitors", "Tier 1 · fast monitors", compact=False)}
{card("tier-2-specialists", "Tier 2 · specialists", compact=False)}
{card("tier-3-investigator", "Tier 3 · investigator", compact=False)}
"""))
    s.append(section("score-cards", "03", "Headline", "Your policy on the test half", f"""
<span{anchor("your-policy-on-the-test-half")}></span>
<p>{about_or("score-cards")} The cards replay the escalation policy saved in the <a href="cascade.html">cascade designer</a> over recorded answers on the test half ({M['n']:,} files: {M['vulnerable']} vulnerable, {M['secure']} fixed). No run of tiers 2 and 3 has finished yet, so today every tier-1 flag counts as an alert.</p>
{card("caught", "Caught", mathblock(r"\text{caught} = \frac{|\{v \in V : \text{any alert on } v\}|}{|V|}"), [("Tier 1 alone, test half", p(M["recall"], 1))])}
{card("right-category", "Right category", "", [("Tier 1 alone", p(M["category_recall"], 1))])}
{card("false-alarms", "False alarms", mathblock(r"\text{false alarms} = \frac{|\{s \in S : \text{any alert on } s\}|}{|S|}"), [("Tier 1 alone", p(M["false_alarm_rate"], 1))])}
{card("pairs-told-apart", "Pairs told apart", "<p class=small>A pair counts when the vulnerable version alerts and its fix does not: the hardest test, because the two files differ by a few lines.</p>", [("Tier 1 alone", p(M["pair_accuracy"], 1))])}
{card("reach-tier-3", "Reach tier 3", "", [("Tier 1 alone", "0%: no tier-3 answers recorded")])}
{card("gpu-cost-per-1-000-samples", "GPU cost per 1,000", mathblock(r"\text{cost}_{1000} = 1000 \cdot \frac{\text{GPU seconds per file}}{3600} \cdot \text{price per hour}") + f"<p class=small>At ${CATALOG['gpu_price_per_hour']:.2f} an hour for a T4. Kaggle itself is free.</p>")}
"""))
    s.append(section("the-data-and-runs", "04", "Data and runs", "The data, and runs on Kaggle", f"""
{card("the-data", "The data", f"<p>Two sources: CyberNative DPO v2 ({DATA['per_source']['cybernative-v2']['vulnerable']} pairs, execution-verified) and SecureCode web ({DATA['per_source']['securecode-web']['vulnerable']} pairs, labels from the generator, marked not reviewed). See <a href='data.html'>Data</a>.</p>", compact=False)}
{card("runs-on-kaggle", "Runs on Kaggle", "<p>See <a href='runs.html'>Runs</a>.</p>", compact=False)}
{card("everything-you-can-do-here", "Everything you can do here", "<p>Every page has its own docs page: use the list on the left.</p>", compact=False)}
"""))
    return title, dek, "".join(s)


def about_or(id: str, fallback: str = "") -> str:
    from docskit import about
    return about(id) or fallback


# ---------------------------------------------------------------- catalog
def catalog():
    title = "Failure modes"
    dek = "Sixteen security failure modes that coding agents introduce, each with its CWEs, severity, what counts, and the fast monitor built for it."
    s = []
    rows = []
    for c in CATS:
        r = BY_CAT.get(c["id"], {})
        rows.append([f'<a href="#category-{c["id"]}{"-tab" if c["id"] == "credentials" else ""}">{esc(c["name"])}</a>', c["severity"], c["owasp"], str(SIGNALS.get(c["id"], 0)), str(r.get("vulnerable", 0)), p(r.get("caught")), p(r.get("secure_flagged"), 1)])
    s.append(section("security-failure-modes-of-coding-agents", "01", "Catalog", "Security failure modes of coding agents", f"""
<p class="lead">The catalog is the first step of the brief: name the failure modes, then build a monitor for each. These sixteen cover the OWASP Top 10 categories that show up in code an agent writes, plus memory safety for C. Each mode has a severity on a 1–10 scale, its CWEs, why agents write it, what to look for and what does not count.</p>
{callout("<b>Written by Claude, not reviewed.</b> The catalog, its severities and the tier-1 patterns were written by Claude and have not been checked by a security reviewer.", warn=True)}
{page_shot("catalog", "sc-catalog.png", "The failure modes page", "<b>Figure 1.</b> The failure modes page.")}
<span{anchor("scoreboard")}></span>
<h3>Scoreboard: each fast monitor on the test half</h3>
{table(["Failure mode", "Severity", "OWASP", "Patterns", "Vulnerable", "Flags them", "Flags any secure"], rows, num_cols=(1, 3, 4, 5, 6))}
{card("cwes", "CWEs")}{card("patterns", "Patterns")}{card("flags-them", "Flags them")}{card("flags-the-fix", "Flags the fix")}{card("flags-any-secure", "Flags any secure")}
<p>The weak spot is access control: {BY_CAT['access-control']['vulnerable']} vulnerable test files, of which tier 1 flags {p(BY_CAT['access-control']['caught'])}. A missing authorisation check is an absence, and regular expressions find what is there. That is why the designer can send a category straight to tier 2.</p>
"""))
    panes = []
    for c in CATS:
        r = BY_CAT.get(c["id"], {})
        body = (f'<p><b>{esc(c["name"])}</b> · severity {c["severity"]} · OWASP {c["owasp"]} · {", ".join(c["cwes"])}</p>'
                f'<p>{esc(c["summary"])}</p>'
                f'<p><b>Why coding agents write it.</b> {esc(c["why_agents"])}</p>'
                f'<p><b>What the specialist looks for.</b> {esc(c["look_for"])}</p>'
                f'<p><b>What does not count.</b> {esc(c["not_if"])}</p>'
                f'<div class="grid2"><div><p class=small>Vulnerable</p><pre class="prompt">{esc(c["example_bad"])}</pre></div><div><p class=small>Fixed</p><pre class="prompt">{esc(c["example_good"])}</pre></div></div>'
                f'<p class=small>Tier 1 has {SIGNALS.get(c["id"], 0)} patterns for it. Test half: {r.get("vulnerable", 0)} vulnerable files, {p(r.get("caught"))} flagged in this category, {p(r.get("secure_flagged"), 1)} of secure files flagged.</p>')
        panes.append((c["id"], c["short"], f'<div{anchor("category-" + c["id"])}>{body}</div>' if c["id"] != "credentials" else body))
    s.append(section("every-category", "02", "Categories", "Every failure mode", f"""
<p>Choose a mode. Each one shows a vulnerable example beside its fix.</p>
{tabs(panes)}
<span{anchor("why-coding-agents-write-it")}></span><span{anchor("what-the-specialist-looks-for")}></span><span{anchor("what-does-not-count")}></span><span{anchor("tier-1-signals")}></span><span{anchor("mitigations")}></span>
<p>Each mode's page in the dashboard also lists every tier-1 <b>signal</b> (the pattern, its weight and what it means) and every <b>mitigation</b>: the fix patterns whose presence damps the score.</p>
"""))
    return title, dek, "".join(s).replace('data-pane="credentials">', 'data-pane="credentials" id="category-credentials-tab">')


# ---------------------------------------------------------------- data
def data():
    title = "Data"
    dek = "Vulnerable code paired with its fix, from two public datasets: every sample, filters, and what tier 1 matched in each."
    s = []
    src = DATA["sources"]
    s.append(section("vulnerable-and-fixed-code", "01", "Pairs", "Vulnerable and fixed code", f"""
<p class="lead">Every sample is one half of a pair: a vulnerable file and its fix. A monitor that flags both halves has found the topic, not the weakness. The pair is how the dashboard tells the two apart.</p>
{table(["Source", "Pairs", "Labels", "Licence"], [[f'<a href="{x["url"]}">{esc(x["name"])}</a>', str(DATA["per_source"][x["id"]]["vulnerable"]), esc(x["labels"]), esc(x["license"])] for x in src])}
<ul>
<li>Both are pinned to one revision and checked against SHA-256 sums. SecureCode's licence is non-commercial, so it is downloaded at first start and never committed.</li>
<li>Comments are removed, and names the code defines that give the label away (<code>login_bad</code>, <code>secureHandler</code>) are renamed before any monitor sees the code.</li>
<li>Pairs fall into a <b>tune</b> or <b>test</b> half by a hash of their id. The tier-1 patterns were revised once using misses on the tune half only. Numbers here are on the test half.</li>
<li>A fixed version removes the labelled weakness and may keep others, so some false alarms may be real findings.</li>
</ul>
{page_shot("data", "sc-data.png", "The data page", "<b>Figure 1.</b> The data page.")}
{card("vulnerable-samples-by-weakness", "Vulnerable samples by weakness", compact=False)}
"""))
    filt = "".join(card(i, t) for i, t in [("samples", "Samples"), ("filter-dataset", "Dataset"), ("filter-weakness", "Weakness"), ("filter-label", "Label"), ("filter-language", "Language"), ("filter-half", "Half"), ("filter-tier-1", "Tier 1"), ("search-code", "Search code")])
    cols = "".join(card(i, t) for i, t in [("label", "Label"), ("weakness-the-pair-is-about", "Weakness the pair is about"), ("language", "Language"), ("lines", "Lines"), ("tier-1-flags", "Tier 1 flags")])
    s.append(section("samples-table", "02", "Samples", "Finding samples", f"""
<p>Filters live in the address, so a filtered list can be shared. Active filters show as chips. Select one to remove it.</p>
<div class="glossary">{filt}</div>
<h3>Columns</h3><div class="glossary">{cols}</div>
"""))
    s.append(section("one-sample", "03", "One sample", "One sample, opened", f"""
<p>Select a row to open the sample in a box: the code with tier 1's evidence tinted, the vulnerable version beside its fix with what changed, and the prompts tier 2 would get.</p>
{card("what-tier-1-matched", "What tier 1 matched", compact=False)}
{card("prompt", "Prompt", compact=False)}
{card("how-each-tier-1-score-moved", "How each tier-1 score moved", compact=False)}
"""))
    return title, dek, "".join(s)


# ---------------------------------------------------------------- coverage
def coverage():
    title = "Coverage"
    dek = "Which category tier 1 flags for each labelled weakness, and how each monitor does in each language."
    s = []
    s.append(section("what-the-fast-monitors-cover", "01", "Coverage", "What the fast monitors cover", f"""
<p class="lead">A catch in the wrong category still reaches a person, but it reaches the wrong specialist at tier 2. Coverage separates the two.</p>
{page_shot("coverage", "sc-coverage.png", "The coverage page", "<b>Figure 1.</b> The coverage page.")}
<div class="glossary">{card("samples-with-a-specialist", "Samples with a specialist")}{card("right-category-flagged", "Right category flagged")}{card("only-other-categories", "Only other categories")}{card("nothing-flagged", "Nothing flagged")}</div>
<p>On the test half, tier 1 flags the right category for {p(M['category_recall'])} of vulnerable files and some category for {p(M['recall'])}. The gap is mostly access control and the files labelled <i>other</i> ({BY_CAT['other']['vulnerable']} of them), which no monitor targets: they are caught only by accident.</p>
"""))
    s.append(section("labelled-weakness-against-the-categories-flagged", "02", "Confusion", "Labelled weakness against the categories flagged", f"""
<span{anchor("grid-labelled-by-flagged")}></span>
<p>Rows are the labelled weakness, columns the categories tier 1 flagged. The diagonal is the right category. Off-diagonal cells show which monitors fire on each other's code (injection monitors overlap, for example). A second grid does the same for the fixed versions, where every cell is a false flag.</p>
"""))
    s.append(section("each-monitor-in-each-language", "03", "Languages", "Each monitor in each language", f"""
<span{anchor("grid-category-by-language")}></span>
<p>Catch rate by category and language. Patterns are written per language where the sinks differ (<code>os.system</code> against <code>exec.Command</code>), so a category can be strong in Python and blind in Go.</p>
"""))
    return title, dek, "".join(s)


# ---------------------------------------------------------------- monitors
def monitors():
    title = "Monitor tuning"
    dek = "Each fast monitor's catches and false flags at every threshold, its suggested threshold, and every pattern ranked by where it fires."
    o = CURVES["overall"]
    s = []
    s.append(section("tune-each-fast-monitor", "01", "Tuning", "Tune each fast monitor", f"""
<p class="lead">A tier-1 monitor's score for one category combines the patterns that matched, by noisy-OR, and is damped by up to half when a known fix is present:</p>
{mathblock(r"s_c(x) = \Big(1 - \prod_{i \in \text{matched}} (1 - w_i)\Big)\cdot\Big(1 - \tfrac12\big(1 - \prod_{j \in \text{fixes}} (1 - m_j)\big)\Big)")}
<p>Noisy-OR treats each pattern as an independent chance of a real weakness: two patterns of weight 0.5 give 0.75, not 1. A signal counts once, at its strongest match. The category is flagged when \\(s_c(x) \\ge \\tau_c\\).</p>
{page_shot("monitors", "sc-monitors.png", "The monitor tuning page", "<b>Figure 1.</b> The monitor tuning page.")}
{curve_widget("All sixteen monitors together, both halves", "Move the threshold: the share of vulnerable files flagged (green) and of fixed files flagged (red). Measured on all 2,632 files.", T, {"Caught": o["caught"], "False alarms": o["false_alarms"]}, start=T.index(0.3))}
{card("category-credentials", "Hard-coded credentials and secrets", "<p>The page opens on the first category. Choose another from the list.</p>")}
<div class="glossary">{card("curve-caught", "Flags its weakness")}{card("curve-fixed-flagged", "Flags the fixes")}{card("curve-secure-flagged", "Flags any secure code")}</div>
{card("this-category-s-threshold", "This category's threshold", "", [("Values", "0.05–1.00 in steps of 0.05"), ("Default", str(POLICY["t1_threshold"]))], compact=False)}
<div class="glossary">{card("flags-its-weakness", "Flags its weakness")}{card("misses", "Misses")}{card("flags-the-fixes", "Flags the fixes")}{card("flags-other-secure-code", "Flags other secure code")}</div>
"""))
    s.append(section("which-patterns-fire-where", "02", "Patterns", "Which patterns fire where", f"""
<p>Every pattern of the category, ranked by lift: how much more often it fires on its own weakness than on secure code. A pattern with high weight and low lift is the one to lower or delete.</p>
{mathblock(r"\text{lift} = \frac{P(\text{fires} \mid \text{its weakness})}{P(\text{fires} \mid \text{secure code})}")}
<div class="glossary">{card("pattern", "Pattern")}{card("pattern-weight", "Weight")}{card("pattern-target", "On its weakness")}{card("pattern-fixes", "On the fixes")}{card("pattern-secure", "On secure code")}{card("pattern-lift", "Lift")}</div>
"""))
    return title, dek, "".join(s)


# ---------------------------------------------------------------- inspect
def inspect():
    title = "Inspector"
    dek = "Paste code, or a before and after: tier 1 scores it as you type and shows exactly what it would send to tier 2."
    ex = next(c for c in CATS if c["id"] == "sql-injection")
    steps = [
        (0, "Paste the code", f'<div class="term" data-type>{esc(ex["example_bad"])}</div>'),
        (1, "Tier 1 scores it as you type", "<p>The SQL injection monitor matches string formatting into a query sink and scores it above the threshold. Every other category stays low.</p>"),
        (2, "It shows what tier 2 would be asked", "<p>One question for the flagged category: the file, tier 1's evidence lines, and <i>Does this code contain SQL injection? Answer YES or NO.</i></p>"),
        (1, "Paste the fix as the edit", f'<div class="term" data-type>{esc(ex["example_good"])}</div><p>A parameterised query is a known fix: it damps the score, and the edit view shows the flag cleared.</p>'),
    ]
    s = [section("inspect-a-piece-of-code", "01", "Inspector", "Inspect a piece of code", f"""
<p class="lead">The inspector runs tier 1 in the API on every keystroke, so you can see why a file is flagged and what a fix changes.</p>
{walk(steps, "Play an inspection", tier_lane())}
{page_shot("inspect", "sc-inspect.png", "The inspector", "<b>Figure 1.</b> The inspector.")}
<div class="glossary">{card("code-to-inspect", "Code", "", [("Length", "up to 60,000 characters"), ("Language", "chosen from the list, which picks which patterns apply")])}{card("tier-1-says", "Tier 1 says")}{card("escalation", "Escalation")}{card("edit-to-inspect", "The edit")}{card("tier-1-says-after-the-edit", "Tier 1 says, after the edit")}{card("what-tiers-2-and-3-would-be-asked", "What tiers 2 and 3 would be asked")}</div>
""")]
    return title, dek, "".join(s)


# ---------------------------------------------------------------- cascade
def cascade():
    title = "Cascade designer"
    dek = "Design the escalation policy and see its effect at once: nothing reruns, the policy is replayed over answers already recorded."
    pol = POLICY
    s = []
    s.append(section("design-the-escalation-policy", "01", "Policy", "Design the escalation policy", f"""
<p class="lead">A <b>sweep</b> run records every tier's answer on every sample, so any policy can be replayed offline. The designer replays one as you move its controls.</p>
<p>For a file \\(x\\) and a category \\(c\\) that tier 1 flags, tier 2's specialist gives \\(q = P(\\text{{YES}})\\), read from the first answer token and normalised over YES and NO:</p>
{mathblock(r"q_c(x) = \frac{p(\texttt{YES})}{p(\texttt{YES}) + p(\texttt{NO})}, \qquad \text{decision} = \begin{cases} \text{drop} & q < d \\ \text{alert} & q \ge a \\ \text{tier 3} & d \le q < a \end{cases}")}
<p>Tier 3 alerts when the likelihood it returns for \\(c\\) reaches \\(t_3\\). A flag that should go to a tier that is switched off, or has no answer, follows the <i>unresolved</i> rule.</p>
{page_shot("cascade", "sc-cascade.png", "The cascade designer", "<b>Figure 1.</b> The cascade designer.")}
<h3>Controls</h3>
<div class="glossary">
{card("answers-to-replay", "Answers to replay", "", [("Values", "Tier 1 only, or any finished run")])}
{card("half", "Half", "", [("Values", "tune · test · both")])}
{card("datasets", "Datasets", "", [("Values", "CyberNative, SecureCode, or both")])}
{card("t4-price-per-hour", "T4 price per hour", "", [("Default", f"${CATALOG['gpu_price_per_hour']:.2f}"), ("Range", "0–100")])}
{card("flag-at-score", "Flag at score", "", [("Default", str(pol["t1_threshold"])), ("Range", "0.05–1.00")])}
{card("always-send-to-tier-2", "Always send to tier 2", "", [("Values", "any of the 16 categories"), ("Default", "none")])}
{card("drop-below-alert-at", "Drop below · alert at", "", [("Default", f"{pol['t2_dismiss']} · {pol['t2_alert']}"), ("Range", "0–1, drop ≤ alert")])}
{card("alert-at-likelihood", "Alert at likelihood", "", [("Default", str(pol["t3_threshold"]))])}
{card("count-its-own-new-findings", "Count its own new findings", "", [("Default", "off")])}
{card("escalated-flags-nobody-resolves", "Escalated flags nobody resolves", "", [("Values", "alert (careful) · dismiss (cheap)"), ("Default", pol["unresolved"])])}
</div>
"""))
    s.append(section("the-cascade-on-this-data", "02", "Result", "The cascade on this data", f"""
{flow("funnel-animation", [(f"{f['vulnerable']} · {f['secure']}", f["stage"], f"{f['vulnerable']} vulnerable and {f['secure']} fixed files.") for f in SIM["funnel"]], "Play the funnel", "Test half, tier 1 only (no model answers recorded yet).")}
<div class="glossary">{card("alerts", "Alerts")}{card("specialist-alert", "Raised an alert")}{card("specialist-escalate", "Escalated to tier 3")}{card("specialist-dismiss", "Dropped the flag")}</div>
"""))
    s.append(section("against-each-tier-alone", "03", "Baselines", "Against each tier alone", f"""
<p>The same samples, three ways without a cascade: every tier-1 flag alerts. Tier 2 asked about every applicable category. Tier 3 reads every file. A cascade is worth it when it gets close to the best tier's catches at a fraction of its cost.</p>
<div class="glossary">{card("monitor", "Monitor")}{card("alone-t1", "Fast monitors alone")}{card("alone-t2", "Specialists alone")}{card("alone-t3", "Investigator alone")}{card("alone-cascade", "This policy")}</div>
"""))
    s.append(section("cost-against-catches", "04", "Frontier", "Cost against catches", f"""
<p>A grid of policies (tier-1 thresholds × tier-2 bands × tier-3 thresholds) replayed on the same answers. A ringed point is on the frontier: no other policy is cheaper, catches more and false-alarms less at once. Select one to adopt it.</p>
"""))
    cat_cards = "".join(card(i, t) for i, t in [("category", "Category"), ("vulnerable", "Vulnerable"), ("tier-1-flagged", "Tier 1 flagged"), ("caught-right-category", "Caught, right category"), ("caught-any-alert", "Caught, any alert"), ("secure-flagged", "Secure flagged"), ("false-alerts", "False alerts"), ("decided-by", "Decided by")])
    s.append(section("by-category", "05", "Categories", "By category", f"""
<p>Where catches are lost, and which tier decided them. Select a row to tune that category's monitor.</p>
<div class="glossary">{cat_cards}</div>
{card("what-the-specialists-did", "What the specialists did", compact=False)}
"""))
    return title, dek, "".join(s)


# ---------------------------------------------------------------- alerts
def alerts():
    title = "Alert queue"
    dek = "What a reviewer actually gets from a policy: every alert by severity with the tier that raised it, the misses and the false alarms."
    s = [section("the-alert-queue", "01", "Queue", "The alert queue", f"""
<p class="lead">The designer's numbers are shares. The queue is the work. Every sample falls into one of four outcomes:</p>
{table(["Outcome", "The file", "Alert?"], [["Caught", "vulnerable", "yes"], ["False alarm", "fixed", "yes"], ["Missed", "vulnerable", "no"], ["Quiet", "fixed", "no"]])}
{page_shot("alerts", "sc-alerts.png", "The alert queue", "<b>Figure 1.</b> The alert queue.")}
<div class="glossary">{card("alerts-to-review", "Alerts to review")}{card("outcome-caught", "Caught")}{card("outcome-false-alarm", "False alarm")}{card("outcome-missed", "Missed")}{card("outcome-quiet", "Quiet")}{card("alerts-by-severity", "Alerts by severity")}{card("which-tier-raised-them", "Which tier raised them")}</div>
<h3>The list</h3>
<div class="glossary">{"".join(card(i, t) for i, t in [("queue-alerts", "Every alert"), ("queue-all", "Every sample"), ("queue-caught", "Caught"), ("queue-false-alarm", "False alarm"), ("queue-missed", "Missed"), ("queue-quiet", "Quiet"), ("outcome", "Outcome"), ("sample", "Sample"), ("labelled", "Labelled"), ("severity", "Severity"), ("top-tier-1-score", "Tier 1")])}</div>
""")]
    return title, dek, "".join(s)


# ---------------------------------------------------------------- compare
def compare():
    title = "Compare policies"
    dek = "Named policies saved in this browser, side by side on the same recorded answers."
    s = [section("compare-policies", "01", "Compare", "Compare policies", f"""
<p class="lead">Save the designer's policy under a name, change it, save again, and compare. Every policy is replayed on the same answers, so the differences are the policy's alone.</p>
{page_shot("compare", "sc-compare.png", "Compare policies", "<b>Figure 1.</b> Compare policies.")}
<div class="glossary">{"".join(card(i, t) for i, t in [("save-the-current-policy", "Save the current policy"), ("saved-policies", "Saved policies"), ("results-on-the-same-samples", "Results on the same samples"), ("measure", "Measure"), ("precision", "Precision"), ("f1", "F1"), ("reach-tier-2", "Reach tier 2"), ("settings", "Settings"), ("own-thresholds", "Own thresholds")])}</div>
{mathblock(r"\text{precision} = \frac{\text{caught}}{\text{caught} + \text{false alarms}}, \qquad F_1 = \frac{2 \cdot \text{precision} \cdot \text{recall}}{\text{precision} + \text{recall}}")}
""")]
    return title, dek, "".join(s)


# ---------------------------------------------------------------- runs
def runs():
    title = "Runs"
    dek = "Sending tiers 2 and 3 to Kaggle: the runs list, a new run with its time estimate, and one run's answers."
    d = RUN_DEFAULTS
    t2 = CATALOG["tier2_models"]
    t3 = CATALOG["tier3_models"]
    s = []
    s.append(section("runs-of-the-model-tiers", "01", "Runs", "Runs of the model tiers", f"""
<p class="lead">Tier 1 runs on the CPU wherever the dashboard runs. Tiers 2 and 3 need GPUs, so they run as a private Kaggle notebook. <b>No run of tiers 2 and 3 has finished yet</b>, so every model number in these docs is a design, not a measurement.</p>
{page_shot("runs", "sc-runs.png", "The runs page", "<b>Figure 1.</b> The runs page.")}
<div class="glossary">{"".join(card(i, t) for i, t in [("finished-failed-and-stopped", "Finished, failed and stopped"), ("run", "Run"), ("status", "Status"), ("tier-2-calls", "Tier 2 calls"), ("tier-3-calls", "Tier 3 calls"), ("took", "Took"), ("on-kaggle-now", "On Kaggle now")])}</div>
"""))
    s.append(section("new-run-of-tiers-2-and-3", "02", "New run", "A new run of tiers 2 and 3", f"""
<p><b>Sweep</b> asks every tier about every sample, so any policy can be replayed later. <b>Cascade</b> asks only what one policy escalates, as in deployment.</p>
{table(["Tier 2 model", "Seconds per question (estimate)"], [[esc(m["label"]), str(m["seconds_per_item"])] for m in t2], num_cols=(1,))}
{table(["Tier 3 model", "GPUs", "Seconds per file (estimate)"], [[esc(m["label"]), str(m["gpus"]), str(m["seconds_per_item"])] for m in t3], num_cols=(1, 2))}
<div class="glossary">
{card("what-to-test", "What to test")}
{card("name", "Name")}
{card("mode", "Mode", "", [("Values", "sweep · cascade"), ("Default", d["mode"])])}
{card("pairs", "Pairs", "", [("Default", str(d["max_pairs"]))])}
{card("seed", "Seed", "", [("Default", str(d["seed"]))])}
{card("only-these-weaknesses", "Only these weaknesses", "", [("Default", "all")])}
{card("models", "Models")}
{card("tier-2-model", "Tier 2 · specialist", "", [("Default", d["tier2"]["model"].split("/")[1])])}
{card("batch", "Batch", "", [("Defaults", f"tier 2: {d['tier2']['batch_size']} · tier 3: {d['tier3']['batch_size']}")])}
{card("max-new-tokens", "Max new tokens", "", [("Defaults", f"tier 2: {d['tier2']['max_new_tokens']} · tier 3: {d['tier3']['max_new_tokens']}")])}
{card("tier-3-model", "Tier 3 · investigator", "", [("Default", d["tier3"]["model"].split("/")[1])])}
{card("hints-to-tier-3-from-score", "Hints to tier 3 from score", "", [("Default", str(d["hint_floor"]))])}
{card("code-shown-characters", "Code shown (characters)", "", [("Default", f"{d['max_code_chars']:,}")])}
{card("kaggle-time-limit-minutes", "Kaggle time limit (minutes)", "", [("Default", str(d["time_limit_minutes"]))])}
{card("policy", "Policy")}
</div>
<h3>The estimate</h3>
{mathblock(r"T \approx T_{\text{setup}} + n_2 \cdot \tau_2 + n_3 \cdot \tau_3")}
<p>\\(n_2\\) is the number of tier-2 questions, \\(n_3\\) the files read by tier 3, \\(\\tau\\) each model's seconds per item from the table above.</p>
<div class="glossary">{"".join(card(i, t) for i, t in [("estimate", "Estimate"), ("estimate-setup-and-downloads", "Setup and downloads"), ("estimate-tier-2", "Tier 2"), ("estimate-tier-3", "Tier 3"), ("estimate-total", "Total")])}</div>
"""))
    s.append(section("one-run", "03", "A run", "One run", f"""
<div class="glossary">{"".join(card(i, t) for i, t in [("progress", "Progress"), ("on-kaggle", "On Kaggle"), ("your-designer-policy-on-this-run", "Your designer policy on this run"), ("every-sample", "Every sample"), ("weakness", "Weakness"), ("tier-1-top", "Tier 1 top"), ("tier-2-top", "Tier 2 top"), ("tier-3-top", "Tier 3 top")])}</div>
"""))
    s.append(section("tracking", "04", "Tracking", "MLflow and Prefect", f"""
<p>Tier-1 benchmarks are recorded by the shared platform, <code>labkit</code>, as the <code>security-cascade</code> experiment in MLflow (<code>http://localhost:5000</code> on the laptop): caught, right category, false alarms, F1, cost, and each quality gate as 1 or 0.</p>
{tool_shot("sc-mlflow-runs", "MLflow runs", "<b>Figure 2.</b> The security-cascade experiment in MLflow.", "localhost:5000")}
{tool_shot("sc-mlflow-run", "MLflow run", "<b>Figure 3.</b> The tier-1 benchmark run: 18 metrics and 17 parameters.", "localhost:5000")}
{tool_shot("sc-mlflow-metrics", "MLflow metrics", "<b>Figure 4.</b> Its metrics as charts.", "localhost:5000")}
<p>Prefect (<code>http://localhost:4200</code>) schedules the platform's work: the five-minute reconcile that follows Kaggle jobs, and launches.</p>
{tool_shot("prefect-runs", "Prefect flow runs", "<b>Figure 5.</b> Prefect's flow runs.", "localhost:4200")}
"""))
    return title, dek, "".join(s)


def tracking() -> tuple[str, str, str]:
    from core import TRACKING, tracking_page
    return tracking_page(TRACKING, [
        ("recall", "Caught", "pct"), ("false_alarm_rate", "False alarms", "pct"), ("precision", "Precision", "pct"),
        ("pair_accuracy", "Pairs told apart", "pct"), ("reach_t2", "Reach tier 2", "pct"), ("n", "Files", "num")],
        [("sc-mlflow-runs", "MLflow runs", "The security-cascade experiment in MLflow."),
         ("sc-mlflow-run", "MLflow run", "The tier-1 run: its metrics, the policy as parameters, and the pinned datasets."),
         ("sc-mlflow-metrics", "MLflow metrics", "Its metrics as charts."),
         ("prefect-runs", "Prefect flow runs", "Prefect's flow runs: the reconcile every five minutes."),
         ("prefect-dashboard", "Prefect dashboard", "Prefect's dashboard for the whole platform.")],
        "The one run here is tier 1 only. The platform computed it itself on the test half (no GPU needed) and logged it with <code>labkit backfill</code>. "
        "When a run of tiers 2 and 3 finishes on Kaggle, it lands here as a second row with GPU time and cost filled in.")


BUILDERS = {
    "overview": (overview, {}, "Overview"),
    "architecture": (p_architecture.page, {}, "Architecture"),
    "catalog": (catalog, {}, "Failure modes"),
    "data": (data, {}, "Data"),
    "coverage": (coverage, {}, "Coverage"),
    "monitors": (monitors, {}, "Monitor tuning"),
    "inspect": (inspect, {}, "Inspector"),
    "cascade": (cascade, {}, "Cascade designer"),
    "alerts": (alerts, {}, "Alert queue"),
    "compare": (compare, {}, "Compare policies"),
    "runs": (runs, {}, "Runs"),
    "tracking": (tracking, {}, "Tracking"),
}
