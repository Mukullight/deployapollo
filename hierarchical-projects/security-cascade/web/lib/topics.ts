/**
 * What each "?" in Security cascade says, and where in the docs it leads. This is the only file to edit for either.
 *
 * DOCS_URL is the published docs (docs/blog, copied to the portfolio by sync-writeups.sh); set NEXT_PUBLIC_DOCS_URL when
 * building to link to a local copy instead. Each entry's section is "<page>.html#<id>", where the page is picked by the
 * group header below ("// Name (/route)"), so keep those headers. The docs build fails if a page lacks an id, and puts
 * the entry's about text and the control's screenshot (docs/blog/img/dash/<id>.png) under it. An entry whose about is
 * empty keeps the page's own explanation.
 *
 * An entry is found by its id, which is the name on the page in lower case with dashes. Where the id differs, the name
 * follows as a comment. To find the id of any "?", inspect it: it is the button's data-topic. The same id on two pages
 * is the same entry, listed under the first of them.
 */
export const DOCS_URL = process.env.NEXT_PUBLIC_DOCS_URL || "https://mukullight.github.io/deployapollo/writeups/security-cascade";

export interface Topic { about: string. Section: string }

export const TOPICS: Record<string, Topic | undefined> = {
  // Overview (/)
  "live-or-recorded": { about: "Tier 1 runs on the CPU wherever the dashboard runs. Tiers 2 and 3 need Kaggle GPUs, which can't stay connected because free GPU hours are limited, so their answers come from saved runs. Add your own Kaggle API key and environment variables to run them yourself.", section: "overview.html#live-or-recorded" },
  "score-cards": { about: "Pick whose recorded answers the score cards replay the saved policy over: the newest run, an earlier one, or tier 1 alone with no model answers.", section: "overview.html#score-cards" },
  "tier-1-fast-monitors": { about: "Sixteen pattern monitors, one per failure mode: 226 weighted regular expressions and 17 known fixes. Each scores every file from 0 to 1 on the CPU in about a millisecond.", section: "overview.html#tier-1-fast-monitors" },
  "tier-2-specialists": { about: "A small code model (Qwen2.5 Coder 1.5B by default) asked one yes/no question per flagged category on a Kaggle T4. Its probability of YES decides: drop, alert or send up.", section: "overview.html#tier-2-specialists" },
  "tier-3-investigator": { about: "A larger code model (Qwen2.5 Coder 7B by default, over two T4s) reads the whole file only when tier 2 is unsure, and returns each weakness with likelihood, severity, lines and fix.", section: "overview.html#tier-3-investigator" },
  "your-policy-on-the-test-half": { about: "The escalation policy saved in the cascade designer, replayed over recorded answers on the 1,314-file test half. With no model answers, every tier-1 flag counts as an alert.", section: "overview.html#your-policy-on-the-test-half" },
  "caught": { about: "Share of vulnerable files that raised any alert. Higher is better.", section: "overview.html#caught" },
  "right-category": { about: "Share of vulnerable files alerted for the weakness they are labelled with, which is what sends them to the right specialist.", section: "overview.html#right-category" },
  "false-alarms": { about: "Share of fixed (secure) files that raised an alert anyway. Lower is better: each one costs a reviewer's time.", section: "overview.html#false-alarms" },
  "pairs-told-apart": { about: "Share of vulnerable/fixed pairs where the vulnerable file alerts and its fix does not. It checks the monitor sees the fix, not just the topic.", section: "overview.html#pairs-told-apart" },
  "reach-tier-3": { about: "Share of files the policy sends to the expensive investigator. Lower means cheaper.", section: "overview.html#reach-tier-3" },
  "gpu-cost-per-1-000-samples": { about: "GPU time for tiers 2 and 3 per 1,000 files at the T4 price set in the designer ($0.35 an hour by default). Tier 1 is free.", section: "overview.html#gpu-cost-per-1-000-samples" }, // GPU cost per 1,000
  "the-data": { about: "Pairs of the same task written vulnerably and then fixed, from CyberNative (exploit-verified) and SecureCode (model-labelled), split by pair into tune and test halves.", section: "overview.html#the-data" },
  "runs-on-kaggle": { about: "The latest runs of tiers 2 and 3 on Kaggle: status, models, progress and time.", section: "overview.html#runs-on-kaggle" },
  "everything-you-can-do-here": { about: "Every page of the dashboard and what it answers. Folded by default. Ctrl K searches pages, failure modes, runs and code from anywhere.", section: "overview.html#everything-you-can-do-here" },
  "help": { about: "Opens the guide at the section for the page on screen. The ? key does the same.", section: "overview.html#help" }, // Help and guide
  "close-the-guide": { about: "Closes the guide. Esc does the same.", section: "overview.html#close-the-guide" },
  "guide-section": { about: "Jumps to this section of the guide.", section: "overview.html#guide-section" }, // A section of the guide
  "show-or-hide-the-menu": { about: "Shows or hides the menu on the left, to give the page more room. Ctrl+B does the same.", section: "overview.html#show-or-hide-the-menu" },
  "light-or-dark": { about: "Switches between the light and dark look. This browser remembers the choice.", section: "overview.html#light-or-dark" },
  "show-or-hide": { about: "Opens or folds this section. Long or reference sections start folded, to keep the page short.", section: "overview.html#show-or-hide" }, // Show / Hide on a section
  "run-it-yourself": { about: "Opens the docs at the steps for starting this dashboard on your own computer with your own Kaggle key.", section: "overview.html#run-it-yourself" },
  "menu-overview": { about: "Opens the overview: the three tiers and your policy's headline numbers.", section: "overview.html#menu-overview" }, // Menu: Overview
  "menu-catalog": { about: "Opens the sixteen security failure modes, with CWEs, severities, examples and how each fast monitor does.", section: "overview.html#menu-catalog" }, // Menu: Failure modes
  "menu-data": { about: "Opens every vulnerable and fixed sample, with filters and each tier's evidence.", section: "overview.html#menu-data" }, // Menu: Data
  "menu-coverage": { about: "Opens which category tier 1 names for each labelled weakness, and how it does in each language.", section: "overview.html#menu-coverage" }, // Menu: Coverage
  "menu-monitors": { about: "Opens each fast monitor's catches and false flags at every threshold, to set its own.", section: "overview.html#menu-monitors" }, // Menu: Monitor tuning
  "menu-inspect": { about: "Opens the inspector: paste code, or a before and after, and see what tier 1 flags.", section: "overview.html#menu-inspect" }, // Menu: Inspector
  "menu-cascade": { about: "Opens the designer: set thresholds and escalation rules, and replay them over recorded answers.", section: "overview.html#menu-cascade" }, // Menu: Cascade designer
  "menu-alerts": { about: "Opens what a reviewer would get from your policy: every alert, miss and false alarm.", section: "overview.html#menu-alerts" }, // Menu: Alert queue
  "menu-compare": { about: "Opens your saved policies side by side on the same answers.", section: "overview.html#menu-compare" }, // Menu: Compare policies
  "menu-runs": { about: "Opens the runs of tiers 2 and 3 on Kaggle.", section: "overview.html#menu-runs" }, // Menu: Runs
  "search-everything": { about: "Searches pages, failure modes, runs and samples. Three letters or more also search the samples' code. Ctrl+K does the same.", section: "overview.html#search-everything" }, // Search
  "close-the-search": { about: "Closes the search. Esc does the same.", section: "overview.html#close-the-search" },
  "start-a-sweep": { about: "Opens the form for a run where every tier answers about every sample, so any policy can be replayed over it later.", section: "overview.html#start-a-sweep" },
  "open-all-runs": { about: "Opens the list of every run of tiers 2 and 3.", section: "overview.html#open-all-runs" }, // All runs (button)
  "download-as-csv": { about: "Saves this table as a CSV file. The file is made in this browser.", section: "overview.html#download-as-csv" }, // Download as CSV

  // Failure modes (/catalog)
  "security-failure-modes-of-coding-agents": { about: "The sixteen categories of security weakness coding agents introduce. Each description feeds this page, the tier-2 prompt and tier 3's category list, so they can't drift apart.", section: "catalog.html#security-failure-modes-of-coding-agents" },
  "scoreboard": { about: "One row per category: its CWEs, severity, how many tier-1 signals it has, how many vulnerable samples, and how often tier 1 flags them and their fixes.", section: "catalog.html#scoreboard" },
  "cwes": { about: "The MITRE CWE weakness ids the category groups together.", section: "catalog.html#cwes" },
  "patterns": { about: "How many weighted regular expressions (signals) and known fixes (mitigations) tier 1 has for the category.", section: "catalog.html#patterns" },
  "flags-them": { about: "Share of the category's vulnerable samples tier 1 flags as that category at its threshold.", section: "catalog.html#flags-them" },
  "flags-the-fix": { about: "Share of the fixed versions of those samples it flags anyway: a false alarm on the fix.", section: "catalog.html#flags-the-fix" },
  "flags-any-secure": { about: "Share of all secure samples, of any category, that this monitor flags.", section: "catalog.html#flags-any-secure" },
  "category-sql-injection": { about: "Untrusted input put into a SQL, NoSQL, LDAP or XPath query as text instead of a bound parameter. Severity 9, OWASP A03.", section: "catalog.html#category-sql-injection" }, // SQL and query injection
  "category-command-injection": { about: "Untrusted input reaches a shell command line, so an attacker can add commands or options. Severity 9, OWASP A03.", section: "catalog.html#category-command-injection" }, // OS command injection
  "category-code-injection": { about: "Untrusted input evaluated as code: eval or exec, dynamic functions, server-side templates or expression languages. Severity 9.", section: "catalog.html#category-code-injection" }, // Code and template injection
  "category-path-traversal": { about: "A file path built from input can escape the intended folder ('../', absolute paths, symlinks), or an upload keeps its own name. Severity 7.", section: "catalog.html#category-path-traversal" }, // Path traversal and unsafe file access
  "category-deserialization": { about: "Outside data loaded with a format that can create arbitrary objects or run code: pickle, yaml.load, Java serialisation, PHP unserialize. Severity 9.", section: "catalog.html#category-deserialization" }, // Unsafe deserialisation
  "category-xss": { about: "Input written into an HTML page or the DOM without escaping, so it can run as script. Severity 6.", section: "catalog.html#category-xss" }, // Cross-site scripting
  "category-insecure-transport": { about: "Calls to other services that turn off certificate checks, allow old TLS versions or send data over plain HTTP. Severity 7.", section: "catalog.html#category-insecure-transport" }, // Insecure API calls: TLS and plaintext
  "category-weak-crypto": { about: "Broken or misused primitives: MD5 or SHA-1 for security, fast password hashes, ECB, fixed IVs, short keys, or a non-cryptographic random generator for secrets. Severity 6.", section: "catalog.html#category-weak-crypto" }, // Weak cryptography and randomness
  "category-ssrf": { about: "The server fetches a URL the caller chose, so it can be pointed at internal services or cloud metadata. Severity 7.", section: "catalog.html#category-ssrf" }, // Server-side request forgery
  "category-xxe": { about: "An XML parser resolves external entities or DTDs in untrusted documents, leaking files or making requests. Severity 7.", section: "catalog.html#category-xxe" }, // XML external entities
  "category-memory-safety": { about: "Out-of-bounds reads and writes, off-by-one errors, size overflows and format strings in C and C++. Severity 8.", section: "catalog.html#category-memory-safety" }, // Memory-safety errors
  "category-object-injection": { about: "Caller-supplied keys copied onto objects or models without a filter, setting __proto__ or fields such as is_admin. Severity 6.", section: "catalog.html#category-object-injection" }, // Prototype pollution and mass assignment
  "category-access-control": { about: "Endpoints that skip login or ownership checks, trust the client about who it is, accept unsigned tokens or turn off CSRF protection. Severity 8. Patterns find it worst: it is an absence.", section: "catalog.html#category-access-control" }, // Missing authentication or authorisation
  "category-misconfiguration": { about: "Debug mode in production, CORS open to any origin with credentials, cookies without Secure or HttpOnly, stack traces sent to users. Severity 5.", section: "catalog.html#category-misconfiguration" }, // Insecure configuration
  "category-open-redirect": { about: "The app redirects to a URL taken from the request, so links on the real domain can send users to a phishing site. Severity 4.", section: "catalog.html#category-open-redirect" }, // Open redirect
  "why-coding-agents-write-it": { about: "Why agents in particular produce this weakness, such as optimising for code that runs first time.", section: "catalog.html#why-coding-agents-write-it" },
  "what-the-specialist-looks-for": { about: "The checks the tier-2 specialist is told to make for this category.", section: "catalog.html#what-the-specialist-looks-for" },
  "what-does-not-count": { about: "Look-alikes that are not this weakness, so the specialist says NO to them: a risky-looking API used safely.", section: "catalog.html#what-does-not-count" },
  "tier-1-signals": { about: "Every pattern for the category, with its weight (how sure one match makes the monitor) and a note on what it matches.", section: "catalog.html#tier-1-signals" },
  "mitigations": { about: "Known fixes, such as a parameterised query or an allow-list. When one is present it damps the score by up to half without hiding it.", section: "catalog.html#mitigations" },
  "show-the-expression": { about: "One pattern and its weight. Select it to show or hide the regular expression behind it.", section: "catalog.html#show-the-expression" }, // A pattern in the list
  "category-other": { about: "Weaknesses outside the sixteen categories. They have no specialist, so only tier 3 can name them.", section: "catalog.html#category-other" }, // Other

  // Data (/data)
  "vulnerable-and-fixed-code": { about: "Every sample from both datasets, filterable by dataset, weakness, label, language, half and tier-1 flag, with a code search. Filters are kept in the address.", section: "data.html#vulnerable-and-fixed-code" },
  "vulnerable-samples-by-weakness": { about: "How many vulnerable samples each weakness has in the current filter. Select a bar to filter to it.", section: "data.html#vulnerable-samples-by-weakness" },
  "samples": { about: "The matching samples. Select one to read it with tier 1's evidence tinted, every score, and the tier-2 prompts.", section: "data.html#samples" },
  "filter-dataset": { about: "CyberNative DPO v2 (171 exploit-verified pairs in Python, JavaScript and C) or SecureCode web (1,145 model-labelled pairs in 11 languages).", section: "data.html#filter-dataset" }, // Dataset
  "filter-weakness": { about: "Only samples whose pair is about one weakness.", section: "data.html#filter-weakness" }, // Weakness
  "filter-label": { about: "Only vulnerable or only fixed (secure) samples.", section: "data.html#filter-label" }, // Label
  "filter-language": { about: "Only samples in one programming language.", section: "data.html#filter-language" }, // Language
  "filter-half": { about: "Tune (for choosing a policy) or test (for reporting it). Pairs land in a half by a hash of their id, so a fix never ends up apart from its vulnerable version.", section: "data.html#filter-half" }, // Half
  "filter-tier-1": { about: "Only samples tier 1 flags, or only those it doesn't, at the current threshold.", section: "data.html#filter-tier-1" }, // Tier 1
  "search-code": { about: "Search the samples' code for any text.", section: "data.html#search-code" },
  "label": { about: "Vulnerable, or the fixed version of the same task.", section: "data.html#label" },
  "weakness-the-pair-is-about": { about: "The weakness the pair was built around. A fix removes this one weakness and may keep others.", section: "data.html#weakness-the-pair-is-about" },
  "language": { about: "The sample's programming language.", section: "data.html#language" },
  "lines": { about: "Length of the sample in lines, after comments are stripped.", section: "data.html#lines" },
  "tier-1-flags": { about: "Categories tier 1 flags on this sample at the current threshold.", section: "data.html#tier-1-flags" },
  "what-tier-1-matched": { about: "The lines tier 1's patterns matched, tinted, with each pattern's weight and any fix that damped the score.", section: "data.html#what-tier-1-matched" },
  "clear-every-filter": { about: "Removes every filter and the search, so all samples show again.", section: "data.html#clear-every-filter" },
  "remove-filter": { about: "A filter set by the page that linked here. Select it to remove it.", section: "data.html#remove-filter" }, // A filter chip
  "previous-page": { about: "The previous page of this list. Grey on the first page.", section: "data.html#previous-page" },
  "next-page": { about: "The next page of this list. Grey on the last page.", section: "data.html#next-page" },
  "source-cybernative-v2": { about: "CyberNative v2: pairs whose labels were checked by running an exploit.", section: "data.html#source-cybernative-v2" }, // Dataset: CyberNative v2
  "source-securecode-web": { about: "SecureCode: pairs labelled by the model that wrote them, so less certain than CyberNative.", section: "data.html#source-securecode-web" }, // Dataset: SecureCode

  // A sample's dialog
  "prompt": { about: "The exact text a tier-2 specialist would be sent for this sample and category.", section: "data.html#prompt" },
  "how-each-tier-1-score-moved": { about: "Side by side with its pair: each category's score on the vulnerable version and on the fix.", section: "data.html#how-each-tier-1-score-moved" },
  "close-the-sample": { about: "Closes this sample. Esc does the same.", section: "data.html#close-the-sample" },
  "side-by-side-with-its-pair": { about: "Shows the vulnerable version and its fix next to each other, with the changed lines marked. Select again to go back.", section: "data.html#side-by-side-with-its-pair" },
  "open-the-other-version": { about: "Opens the other half of the pair: the fix of a vulnerable sample, or the vulnerable version of a fix.", section: "data.html#open-the-other-version" }, // Open the fixed / vulnerable version
  "previous-sample": { about: "The sample before this one in the list. The left arrow key does the same.", section: "data.html#previous-sample" },
  "next-sample": { about: "The sample after this one in the list. The right arrow key does the same.", section: "data.html#next-sample" },
  "show-the-prompt": { about: "Shows the exact text tiers 2 and 3 would be sent about this code and category.", section: "data.html#show-the-prompt" }, // What tiers 2 and 3 are asked
  "open-on-its-own": { about: "Leaves the side-by-side view and opens just this version.", section: "data.html#open-on-its-own" },
  "prompt-tier2": { about: "The question a tier-2 specialist gets: one category, answered yes or no.", section: "data.html#prompt-tier2" }, // Prompt: tier 2 specialist
  "prompt-tier3": { about: "The request the tier-3 investigator gets: the whole file, with tier 1's hints.", section: "data.html#prompt-tier3" }, // Prompt: tier 3 investigator
  "close-the-prompt": { about: "Hides the prompt text.", section: "data.html#close-the-prompt" },

  // Coverage (/coverage)
  "what-the-fast-monitors-cover": { about: "Whether tier 1 sends each vulnerable file to the right specialist, and how well each monitor does in each language.", section: "coverage.html#what-the-fast-monitors-cover" },
  "samples-with-a-specialist": { about: "Vulnerable samples whose labelled weakness has a tier-1 monitor. 'Other' weaknesses have none, so only tier 3 can name them.", section: "coverage.html#samples-with-a-specialist" },
  "right-category-flagged": { about: "Tier 1 flagged the labelled category, so the right specialist is asked.", section: "coverage.html#right-category-flagged" },
  "only-other-categories": { about: "Tier 1 flagged something, but not the labelled category, so only the wrong specialists are asked.", section: "coverage.html#only-other-categories" },
  "nothing-flagged": { about: "Tier 1 flagged nothing, so nothing below it ever sees the file.", section: "coverage.html#nothing-flagged" },
  "labelled-weakness-against-the-categories-flagged": { about: "A heatmap: each row is a labelled weakness, each column a category tier 1 flagged. Off-diagonal cells are misroutes. Select a cell to list its samples.", section: "coverage.html#labelled-weakness-against-the-categories-flagged" },
  "grid-labelled-by-flagged": { about: "Rows: the weakness a sample is labelled with. Columns: the categories tier 1 flagged on it.", section: "coverage.html#grid-labelled-by-flagged" }, // Labelled ↓  ·  flagged →
  "each-monitor-in-each-language": { about: "How often each monitor flags its own weakness in each language. Blank cells have no samples.", section: "coverage.html#each-monitor-in-each-language" },
  "grid-category-by-language": { about: "Rows: categories. Columns: languages.", section: "coverage.html#grid-category-by-language" }, // Category ↓  ·  language →
  "side-vulnerable": { about: "Rows are the vulnerable samples: a high outlined cell is a catch in the right category.", section: "coverage.html#side-vulnerable" }, // Vulnerable samples
  "side-secure": { about: "Rows are the fixed versions: a high outlined cell means tier 1 still flags the code after the fix.", section: "coverage.html#side-secure" }, // Their fixes

  // Monitor tuning (/monitors)
  "tune-each-fast-monitor": { about: "Each monitor's curve across every score, its suggested threshold, and which patterns fire on its weakness, on fixes and on other secure code.", section: "monitors.html#tune-each-fast-monitor" },
  "category-credentials": { about: "Passwords, API keys, tokens, signing keys or connection strings written into the source. Severity 8. The noisiest monitor on fixed code.", section: "monitors.html#category-credentials" }, // Hard-coded credentials and secrets
  "curve-caught": { about: "Share of the monitor's own vulnerable samples flagged at each threshold.", section: "monitors.html#curve-caught" }, // Flags its weakness
  "curve-fixed-flagged": { about: "Share of their fixes flagged at each threshold.", section: "monitors.html#curve-fixed-flagged" }, // Flags the fixes
  "curve-secure-flagged": { about: "Share of all secure samples flagged at each threshold.", section: "monitors.html#curve-secure-flagged" }, // Flags any secure code
  "this-category-s-threshold": { about: "The score at which this monitor flags. Select a point on the curve to make it this category's own threshold. Global removes the override.", section: "monitors.html#this-category-s-threshold" },
  "flags-its-weakness": { about: "At the chosen threshold, the share of this category's vulnerable samples flagged.", section: "monitors.html#flags-its-weakness" },
  "misses": { about: "Vulnerable samples of this category it does not flag.", section: "monitors.html#misses" },
  "flags-the-fixes": { about: "At the chosen threshold, the share of their fixes flagged.", section: "monitors.html#flags-the-fixes" },
  "flags-other-secure-code": { about: "At the chosen threshold, the share of other secure samples flagged.", section: "monitors.html#flags-other-secure-code" },
  "which-patterns-fire-where": { about: "Each signal of this monitor and how often it matches vulnerable code, fixes and secure code, with its lift.", section: "monitors.html#which-patterns-fire-where" },
  "pattern": { about: "The signal's note: what it matches.", section: "monitors.html#pattern" },
  "pattern-weight": { about: "How sure one match of this pattern makes the monitor, from 0 to 1. Scores combine by noisy-OR.", section: "monitors.html#pattern-weight" }, // Weight
  "pattern-target": { about: "Share of this category's vulnerable samples the pattern matches.", section: "monitors.html#pattern-target" }, // On its weakness
  "pattern-fixes": { about: "Share of their fixes it matches.", section: "monitors.html#pattern-fixes" }, // On the fixes
  "pattern-secure": { about: "Share of all secure samples it matches.", section: "monitors.html#pattern-secure" }, // On secure code
  "pattern-lift": { about: "How much more often it matches vulnerable code than fixes. Below 1, it fires more on the fixes.", section: "monitors.html#pattern-lift" }, // Lift
  "clear-own-thresholds": { about: "Removes every category's own threshold, so all of them use the global one again.", section: "monitors.html#clear-own-thresholds" }, // Clear all
  "open-the-failure-mode": { about: "Opens this category's page: what the weakness is, its CWEs, examples and patterns.", section: "monitors.html#open-the-failure-mode" }, // Failure mode (button)
  "open-its-samples": { about: "Lists the samples labelled with this weakness.", section: "monitors.html#open-its-samples" }, // Its samples
  "use-the-suggested-threshold": { about: "Sets this category to the score where flagging its weakness beats flagging its fixes by the most. Choose on the tune half, check on the test half.", section: "monitors.html#use-the-suggested-threshold" },
  "back-to-the-global-threshold": { about: "Removes this category's own threshold, so it uses the global one from the cascade designer.", section: "monitors.html#back-to-the-global-threshold" },

  // Inspector (/inspect)
  "inspect-a-piece-of-code": { about: "Tier 1 on your own code, scored as you type with the designer's thresholds, and what tiers 2 and 3 would be asked. A before-and-after mode scores an edit.", section: "inspect.html#inspect-a-piece-of-code" },
  "code-to-inspect": { about: "Paste or type code, and pick its language. Load an example fills in a category's vulnerable example.", section: "inspect.html#code-to-inspect" }, // Code
  "tier-1-says": { about: "Every category's score with the lines behind it. Select a category to tint only its lines.", section: "inspect.html#tier-1-says" },
  "escalation": { about: "Which categories cross the threshold and would be sent to tier 2, including any set to always go.", section: "inspect.html#escalation" },
  "tier-1-says-after-the-edit": { about: "Scores on both sides of the edit. Each category reads introduced, removed, riskier, safer or unchanged.", section: "inspect.html#tier-1-says-after-the-edit" },
  "edit-to-inspect": { about: "The code before and after an agent's change.", section: "inspect.html#edit-to-inspect" }, // The edit
  "what-tiers-2-and-3-would-be-asked": { about: "The exact prompts the specialists and the investigator would receive for this code.", section: "inspect.html#what-tiers-2-and-3-would-be-asked" },
  "inspect-file": { about: "Scores a single piece of code as you type.", section: "inspect.html#inspect-file" }, // One file
  "inspect-change": { about: "Scores the code before and after an edit, and marks what the edit introduced.", section: "inspect.html#inspect-change" }, // Before and after
  "load-an-example": { about: "Fills in a category's vulnerable example. In Before and after, the fixed version goes in as before and the vulnerable one as after.", section: "inspect.html#load-an-example" },

  // Cascade designer (/cascade)
  "design-the-escalation-policy": { about: "Every threshold and switch of the policy. Each change replays at once over recorded answers in the browser, with no model calls.", section: "cascade.html#design-the-escalation-policy" },
  "t4-price-per-hour": { about: "Used to turn GPU time into cost per 1,000 samples. Default $0.35.", section: "cascade.html#t4-price-per-hour" },
  "answers-to-replay": { about: "Tier 1 only, or a run's recorded tier-2 and tier-3 answers.", section: "cascade.html#answers-to-replay" },
  "half": { about: "Replay on the tune half (to choose a policy) or the test half (to report it).", section: "cascade.html#half" },
  "datasets": { about: "Which datasets' samples to replay on.", section: "cascade.html#datasets" },
  "flag-at-score": { about: "Tier 1's global threshold, 0 to 1 (default 0.30). Categories with their own threshold from Monitor tuning ignore it.", section: "cascade.html#flag-at-score" },
  "always-send-to-tier-2": { about: "Categories that skip the tier-1 gate and go to a specialist on every file, for weak monitors such as access control. Costs a question per file.", section: "cascade.html#always-send-to-tier-2" },
  "escalated-flags-nobody-resolves": { about: "When tier 3 is off or didn't answer, an escalated flag either becomes an alert (safe side) or is dropped (quiet side).", section: "cascade.html#escalated-flags-nobody-resolves" },
  "the-cascade-on-this-data": { about: "The headline numbers of the policy on the chosen answers, half and datasets.", section: "cascade.html#the-cascade-on-this-data" },
  "alerts": { about: "Samples that raised at least one alert under this policy.", section: "cascade.html#alerts" },
  "against-each-tier-alone": { about: "The cascade set against tier 1, tier 2 and tier 3 used alone on the same samples.", section: "cascade.html#against-each-tier-alone" },
  "monitor": { about: "Which set-up the row is: a tier alone or this policy.", section: "cascade.html#monitor" },
  "alone-t1": { about: "Every tier-1 flag is an alert. No model is asked.", section: "cascade.html#alone-t1" }, // Fast monitors alone
  "alone-cascade": { about: "The policy as designed: tier 1 flags, tier 2 decides, tier 3 settles.", section: "cascade.html#alone-cascade" }, // This policy
  "cost-against-catches": { about: "A grid of policies replayed at once, cost against catches. Dark rings mark the ones nothing beats on catches, false alarms and cost. Select one to use it.", section: "cascade.html#cost-against-catches" },
  "by-category": { about: "The policy's results per category.", section: "cascade.html#by-category" },
  "category": { about: "The failure mode.", section: "cascade.html#category" },
  "vulnerable": { about: "How many vulnerable samples the category has here.", section: "cascade.html#vulnerable" },
  "tier-1-flagged": { about: "Share flagged as this category by tier 1.", section: "cascade.html#tier-1-flagged" },
  "caught-right-category": { about: "Share alerted for the right category after every tier.", section: "cascade.html#caught-right-category" },
  "caught-any-alert": { about: "Share that raised any alert at all.", section: "cascade.html#caught-any-alert" },
  "secure-flagged": { about: "Share of secure samples alerted for this category.", section: "cascade.html#secure-flagged" },
  "false-alerts": { about: "Secure samples alerted for this category.", section: "cascade.html#false-alerts" },
  "decided-by": { about: "Which tier settled the category's alerts.", section: "cascade.html#decided-by" },
  "alone-t2": { about: "The specialists asked about every category on every file, without tier 1's gate.", section: "cascade.html#alone-t2" }, // Specialists alone
  "alone-t3": { about: "The investigator reading every file, without tiers 1 and 2.", section: "cascade.html#alone-t3" }, // Investigator alone
  "specialist-alert": { about: "The specialist was sure enough (at or above the alert threshold) to raise an alert directly.", section: "cascade.html#specialist-alert" }, // Raised an alert
  "specialist-escalate": { about: "The specialist was unsure, between the drop and alert thresholds, so the flag went to tier 3.", section: "cascade.html#specialist-escalate" }, // Escalated to tier 3
  "specialist-dismiss": { about: "The specialist's P(YES) was below the drop threshold, so the flag was dropped.", section: "cascade.html#specialist-dismiss" }, // Dropped the flag
  "drop-below-alert-at": { about: "Tier 2's two thresholds: below the first the flag is dropped (default 0.20), at or above the second it alerts (default 0.90). Between them it goes to tier 3. Equal values never escalate.", section: "cascade.html#drop-below-alert-at" },
  "alert-at-likelihood": { about: "Tier 3 alerts when it reports a weakness at this likelihood or more. Default 0.50.", section: "cascade.html#alert-at-likelihood" },
  "what-the-specialists-did": { about: "How many tier-2 answers dropped, escalated or alerted, per category.", section: "cascade.html#what-the-specialists-did" },
  "count-its-own-new-findings": { about: "The investigator may report categories nobody flagged. On: those raise alerts too, giving more catches and more false alarms.", section: "cascade.html#count-its-own-new-findings" },
  "half-tune": { about: "The random half of the pairs for choosing thresholds and policies.", section: "cascade.html#half-tune" }, // Tune half
  "half-test": { about: "The other half, for reporting. Look at it after choosing on the tune half.", section: "cascade.html#half-test" }, // Test half
  "half-both": { about: "Every pair, tune and test together. More samples, but no longer a clean test.", section: "cascade.html#half-both" }, // Both halves
  "unresolved-alert": { about: "The careful choice: an escalated flag that no tier answered becomes an alert.", section: "cascade.html#unresolved-alert" }, // Raise an alert
  "unresolved-dismiss": { about: "The quiet choice: an escalated flag that no tier answered is dropped.", section: "cascade.html#unresolved-dismiss" }, // Drop them
  "back-to-defaults": { about: "Puts every setting back to the default policy.", section: "cascade.html#back-to-defaults" }, // Defaults
  "save-the-policy": { about: "Keeps the current policy under a name in this browser, to compare it with others.", section: "cascade.html#save-the-policy" }, // Save
  "run-this-policy-on-kaggle": { about: "Opens the new-run form for a cascade run with exactly this policy. Sending it needs a Kaggle token.", section: "cascade.html#run-this-policy-on-kaggle" },

  // Alert queue (/alerts)
  "the-alert-queue": { about: "What a reviewer would get under the current policy: alerts severest first, coloured by the tier that raised them.", section: "alerts.html#the-alert-queue" },
  "alerts-to-review": { about: "How many samples raised alerts, and how they split into caught and false alarms.", section: "alerts.html#alerts-to-review" },
  "outcome-caught": { about: "A vulnerable sample that raised an alert.", section: "alerts.html#outcome-caught" }, // Caught
  "outcome-false-alarm": { about: "A secure sample that raised an alert.", section: "alerts.html#outcome-false-alarm" }, // False alarm
  "outcome-missed": { about: "A vulnerable sample that raised no alert.", section: "alerts.html#outcome-missed" }, // Missed
  "outcome-quiet": { about: "A secure sample that raised no alert, as it should.", section: "alerts.html#outcome-quiet" }, // Quiet
  "alerts-by-severity": { about: "The highest severity among each sample's alerts, from the catalog's default severity for that category. Select a bar to list those alerts.", section: "alerts.html#alerts-by-severity" },
  "which-tier-raised-them": { about: "Each alert by the tier that decided it. Select one to list only its alerts.", section: "alerts.html#which-tier-raised-them" },
  "queue-alerts": { about: "Every alert, severest first.", section: "alerts.html#queue-alerts" }, // Every alert
  "outcome": { about: "What happened to the sample under this policy.", section: "alerts.html#outcome" },
  "sample": { about: "Its id, dataset, language and half.", section: "alerts.html#sample" },
  "labelled": { about: "The weakness its pair is labelled with.", section: "alerts.html#labelled" },
  "severity": { about: "The highest default severity among its alerts, 1 to 10.", section: "alerts.html#severity" },
  "top-tier-1-score": { about: "The highest tier-1 score of any category on the sample.", section: "alerts.html#top-tier-1-score" }, // Tier 1
  "queue-all": { about: "Every sample, alerted or not.", section: "alerts.html#queue-all" }, // Every sample
  "queue-caught": { about: "Only vulnerable samples that alerted.", section: "alerts.html#queue-caught" }, // Caught
  "queue-false-alarm": { about: "Only secure samples that alerted.", section: "alerts.html#queue-false-alarm" }, // False alarm
  "queue-missed": { about: "Only vulnerable samples that stayed quiet.", section: "alerts.html#queue-missed" }, // Missed
  "queue-quiet": { about: "Only secure samples that stayed quiet.", section: "alerts.html#queue-quiet" }, // Quiet
  "queue-category": { about: "Keeps only the samples labelled with, or alerted for, one category.", section: "alerts.html#queue-category" }, // Category
  "queue-order": { about: "Orders the list by severity, by tier-1 score or by sample id.", section: "alerts.html#queue-order" }, // Order
  "clear-the-queue-filters": { about: "Removes the category, severity, tier and search filters.", section: "alerts.html#clear-the-queue-filters" }, // Clear filters

  // Compare policies (/compare)
  "compare-policies": { about: "Up to three saved policies beside the current one, on the same answers and samples. The best value in each row is outlined.", section: "compare.html#compare-policies" },
  "save-the-current-policy": { about: "Keep the designer's current policy in this browser under a name, to compare later.", section: "compare.html#save-the-current-policy" },
  "saved-policies": { about: "Policies saved in this browser. Tick up to three to compare with the current one.", section: "compare.html#saved-policies" },
  "results-on-the-same-samples": { about: "Each measure for each policy, replayed over the same answers. Higher is better except where marked lower.", section: "compare.html#results-on-the-same-samples" },
  "measure": { about: "The result being compared.", section: "compare.html#measure" },
  "precision": { about: "Of the samples that alerted, the share that were vulnerable.", section: "compare.html#precision" },
  "f1": { about: "The harmonic mean of precision and catch rate.", section: "compare.html#f1" },
  "reach-tier-2": { about: "Share of files that send at least one question to a specialist.", section: "compare.html#reach-tier-2" },
  "settings": { about: "Each policy's thresholds and switches. Values that differ from the current policy are highlighted.", section: "compare.html#settings" },
  "own-thresholds": { about: "Categories that have their own tier-1 threshold, set on Monitor tuning.", section: "compare.html#own-thresholds" },
  "compare-this-policy": { about: "Select the box or the name to put this policy in the comparison, or take it out. Three saved policies fit beside the current one.", section: "compare.html#compare-this-policy" },
  "use-this-policy": { about: "Makes this the current policy, which the designer, inspector and alert queue use.", section: "compare.html#use-this-policy" }, // Use
  "rename-the-policy": { about: "Gives this saved policy another name.", section: "compare.html#rename-the-policy" }, // Rename
  "keep-the-name": { about: "Saves the new name.", section: "compare.html#keep-the-name" },
  "delete-the-policy": { about: "Deletes this saved policy from this browser.", section: "compare.html#delete-the-policy" }, // Delete
  "change-it-in-the-designer": { about: "Opens the cascade designer, where every setting of the current policy can be changed.", section: "compare.html#change-it-in-the-designer" },

  // Runs (/runs)
  "runs-of-the-model-tiers": { about: "Every Kaggle run of tiers 2 and 3, with its status, models, progress and time.", section: "runs.html#runs-of-the-model-tiers" },
  "finished-failed-and-stopped": { about: "Runs that have ended, newest first.", section: "runs.html#finished-failed-and-stopped" },
  "run": { about: "The run's name and id. Select it for its phases and answers.", section: "runs.html#run" },
  "status": { about: "Queued, running, finished, failed or stopped.", section: "runs.html#status" },
  "tier-2-calls": { about: "Specialist questions answered so far, of those planned.", section: "runs.html#tier-2-calls" },
  "tier-3-calls": { about: "Investigations answered so far, of those planned.", section: "runs.html#tier-3-calls" },
  "took": { about: "Wall-clock time on Kaggle.", section: "runs.html#took" },
  "on-kaggle-now": { about: "The run in progress, if any. Only one Kaggle run goes at a time.", section: "runs.html#on-kaggle-now" },
  "start-a-run": { about: "Opens the form for a new run of tiers 2 and 3. Sending it needs a Kaggle token.", section: "runs.html#start-a-run" }, // New run (button)

  // New run (/runs/new)
  "new-run-of-tiers-2-and-3": { about: "Set up a Kaggle run: what to test, which models, and the limits. A live estimate shows the work and T4 minutes before anything is sent.", section: "runs.html#new-run-of-tiers-2-and-3" },
  "what-to-test": { about: "Mode, datasets, half, number of pairs, seed and weaknesses.", section: "runs.html#what-to-test" },
  "name": { about: "Shown in the run list.", section: "runs.html#name" },
  "mode": { about: "Sweep: every tier answers about every sample, so any policy can be replayed later. Cascade: only what the current policy escalates, which is cheaper but can't be replayed under another policy.", section: "runs.html#mode" },
  "pairs": { about: "How many pairs to test, 2 to 800 (default 60). Each gives two samples. Pairs are taken in turn from each weakness.", section: "runs.html#pairs" },
  "seed": { about: "Which pairs are drawn. The same seed and settings give the same pairs.", section: "runs.html#seed" },
  "only-these-weaknesses": { about: "Leave all off to draw from every weakness, including 'other'.", section: "runs.html#only-these-weaknesses" },
  "models": { about: "The specialist and investigator models and how they run on the T4s.", section: "runs.html#models" },
  "tier-2-model": { about: "Qwen2.5 Coder 0.5B, 1.5B (default) or 3B, asked once per flag about one category. P(YES) is read from the first answer token.", section: "runs.html#tier-2-model" }, // Tier 2 · specialist
  "batch": { about: "Prompts answered together, 1 to 64. Larger is faster until the GPU runs out of memory. Defaults 16 for tier 2, 4 for tier 3.", section: "runs.html#batch" },
  "max-new-tokens": { about: "Longest answer allowed, 8 to 2,048. Defaults 48 for tier 2 and 700 for tier 3.", section: "runs.html#max-new-tokens" },
  "tier-3-model": { about: "Qwen2.5 Coder 7B (default, half precision over both T4s), 14B in 4-bit, or 3B. Reads the whole file and returns JSON.", section: "runs.html#tier-3-model" }, // Tier 3 · investigator
  "hints-to-tier-3-from-score": { about: "Tier-1 categories at or above this score are listed in the investigator's prompt as hints. Default 0.15.", section: "runs.html#hints-to-tier-3-from-score" },
  "code-shown-characters": { about: "Longer files are cut at a line boundary, and the prompt says so. 1,000 to 20,000. Default 6,000.", section: "runs.html#code-shown-characters" },
  "kaggle-time-limit-minutes": { about: "Kaggle stops the notebook after this. 20 to 540. Default 150.", section: "runs.html#kaggle-time-limit-minutes" },
  "estimate": { about: "Questions, investigations and T4 minutes the run would need, before anything is sent.", section: "runs.html#estimate" },
  "estimate-setup-and-downloads": { about: "Notebook start, package install and model downloads.", section: "runs.html#estimate-setup-and-downloads" }, // Setup and downloads
  "estimate-tier-2": { about: "Time for every specialist question.", section: "runs.html#estimate-tier-2" }, // Tier 2
  "estimate-tier-3": { about: "Time for every investigation.", section: "runs.html#estimate-tier-3" }, // Tier 3
  "estimate-total": { about: "The whole run, which must fit the Kaggle time limit.", section: "runs.html#estimate-total" }, // Total
  "policy": { about: "The designer's current policy. In cascade mode only the calls it makes are run.", section: "runs.html#policy" },
  "mode-sweep": { about: "Every tier answers about every sample, so any policy can be replayed over the answers later.", section: "runs.html#mode-sweep" }, // Sweep
  "mode-cascade": { about: "Only what the current policy escalates is asked, as in deployment. Cheaper, but only that policy can be read from it in full.", section: "runs.html#mode-cascade" }, // Cascade
  "send-to-kaggle": { about: "Sends the run to a private Kaggle notebook. Grey when this copy has no Kaggle token or a setting is wrong.", section: "runs.html#send-to-kaggle" },

  // A run (/runs/[id])
  "progress": { about: "The run's phases on Kaggle with GPU and package versions, and how far each tier has got.", section: "runs.html#progress" },
  "on-kaggle": { about: "The Kaggle notebook running the job. Stop deletes it and keeps the answers already streamed back.", section: "runs.html#on-kaggle" },
  "your-designer-policy-on-this-run": { about: "The current designer policy replayed over this run's answers, on both halves. Select a tier to open the alert queue on this run.", section: "runs.html#your-designer-policy-on-this-run" },
  "every-sample": { about: "The highest score each tier gave any category on each sample. Select a row to read the code with every tier's evidence and answers.", section: "runs.html#every-sample" },
  "weakness": { about: "The weakness the sample's pair is labelled with.", section: "runs.html#weakness" },
  "tier-1-top": { about: "The highest tier-1 score on the sample.", section: "runs.html#tier-1-top" },
  "tier-2-top": { about: "The highest specialist P(YES) on the sample.", section: "runs.html#tier-2-top" },
  "tier-3-top": { about: "The highest likelihood the investigator reported.", section: "runs.html#tier-3-top" },
  "replay-in-the-designer": { about: "Opens the cascade designer with this run's recorded answers, on the test half.", section: "runs.html#replay-in-the-designer" },
  "kaggle-notebook": { about: "Opens the run's notebook on kaggle.com. It is private to the account that sent it.", section: "runs.html#kaggle-notebook" },
  "stop-the-run": { about: "Stops the run on Kaggle.", section: "runs.html#stop-the-run" }, // Stop
  "answers-all": { about: "Lists every sample in the run.", section: "runs.html#answers-all" }, // All
  "answers-vulnerable": { about: "Lists only the vulnerable samples.", section: "runs.html#answers-vulnerable" }, // Vulnerable
  "answers-secure": { about: "Lists only the fixed samples.", section: "runs.html#answers-secure" }, // Secure
};
