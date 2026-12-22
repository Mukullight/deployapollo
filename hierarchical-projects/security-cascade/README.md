# Security cascade

A local dashboard for one of the representative projects in Apollo Research's monitoring job posting:

> Design a multi-layer monitoring system for detecting security vulnerabilities introduced by coding agents. Start by cataloging common security failure modes (e.g., hardcoded credentials, SQL injection vulnerabilities, insecure API calls). Build specialized monitors for each category, then create a hierarchical system where fast, efficient first-pass monitors flag potentially problematic code for deeper investigation by more sophisticated monitors.

This is an initial prototype. Nothing here is Apollo's: it is a take on the project built with public data and open models. **The failure-mode catalog, its severities and the tier-1 patterns were written by Claude and have not been checked by a security reviewer.**

## The cascade

| Tier | What it is | Where it runs | Sees |
|---|---|---|---|
| 1 · fast monitors | One pattern monitor per category: weighted regular expressions for risky sinks and sources, combined by noisy-OR, discounted when a known fix is present | this computer's CPU, about 1 ms per file | every file |
| 2 · specialists | Qwen2.5 Coder (0.5B, 1.5B or 3B) asked one yes/no question about one category, with tier 1's evidence lines. Its score is P(YES) at the first answer token | Kaggle T4 | each tier-1 flag |
| 3 · investigator | Qwen2.5 Coder (7B, 14B in 4-bit, or 3B) reads the whole file with tier 1's hints and returns JSON: each weakness, likelihood, severity, lines, fix | Kaggle, two T4s | what tier 2 cannot settle |

The escalation policy: tier 1 flags a category at a score threshold (per-category overrides, and categories that always go to tier 2); tier 2 dismisses below one probability, alerts above another, and sends the band in between to tier 3; tier 3 alerts above its own threshold and may add categories it found itself. Flags that reach a tier that is switched off follow an "unresolved" rule (alert or dismiss).

A **sweep** run records every tier's answer on every sample, so any policy can be replayed offline: catches, false alarms and GPU cost, against each tier alone, and a frontier of policies on cost against catches. A **cascade** run asks only what one policy escalates, as in deployment.

## System design

Four diagrams, from the platform all four dashboards share down to Security cascade itself. They are drawn by [ops/diagrams/build.py](../../ops/diagrams/build.py) and appear in the write-up too.

![The platform: a control plane on the laptop, Kaggle, GitHub and Vercel](docs/blog/img/platform.svg)

![Lifecycle of a run, and each project's quality gates](docs/blog/img/lifecycle.svg)

![Security cascade: what happens inside one run](docs/blog/img/sc-job.svg)

![Security cascade: how the dashboard is served on the laptop and on Vercel](docs/blog/img/sc-serving.svg)

## Start

You need Python 3.11+ and Node.js 20+.

```bash
./start.sh                                # every page; tier 1 only
KAGGLE_API_TOKEN=your-token ./start.sh    # also sends runs of tiers 2 and 3 to Kaggle
```

Open http://localhost:8600. The first start installs the Python packages into `.venv`, installs and builds the web app, and downloads the datasets (about 28 MB). The token stays in the Python server's memory; it is never written to disk or sent to the web app. Runs use the Kaggle account `mukulnamagiri` unless `KAGGLE_USER` says otherwise; each run is a private notebook named `security-cascade-<id>`.

Ports: `WEB_PORT` (default 8600) and `API_PORT` (default 8601). The API only answers requests from those two local addresses.

## Pages

| Page | What it does |
|---|---|
| **Overview** | The three tiers, the saved policy's headline numbers on the test half, the funnel of samples through the tiers, and every page |
| **Failure modes** | The 16 categories with CWEs, OWASP group, severity, why agents write them, what counts and what does not, examples, every tier-1 signal and mitigation, and a scoreboard of each fast monitor on the data |
| **Data** | Every sample, filterable (filters live in the address), with tier 1's evidence tinted, the vulnerable version beside its fix with what changed, and the prompts tier 2 would get |
| **Coverage** | Which category tier 1 flags for each labelled weakness (and for each fix), and each monitor's catch rate in each language |
| **Monitor tuning** | Each monitor's catches and false flags at every threshold, a suggested threshold, per-category thresholds, and every pattern ranked by where it fires |
| **Inspector** | Paste code, or a before and after; tier 1 scores it as you type, shows what an edit introduced, and what it would send to tier 2, with the exact prompts |
| **Cascade designer** | Thresholds and escalation rules, replayed live over recorded answers: headline numbers, the cascade diagram, each tier alone, cost against catches, per-category results |
| **Alert queue** | What a reviewer gets from the policy: every alert by severity with the tier that raised it, the misses, and the false alarms |
| **Compare policies** | Named policies saved in the browser, side by side on the same answers |
| **Runs, New run, Run** | Send a sweep or cascade run to Kaggle with a time estimate, follow it live, read every sample's answers from each tier |

Every number, bar, cell and code line explains itself on hover, and anything that leads somewhere opens on a click; details open as a centred box. **Ctrl+K** searches pages, failure modes, runs and the samples' code. Tables have a **CSV** button.

The **?** key or **Help** opens [USAGE.md](USAGE.md) at the section for the page on screen.

## Data

| Source | Pairs | Labels |
|---|---|---|
| [CyberNative Code Vulnerability Security DPO v2](https://huggingface.co/datasets/CyberNative/Code_Vulnerability_Security_DPO_v2) (Apache-2.0) | 171, in Python, JavaScript and C | an attack exploited the vulnerable version and failed against the fix |
| [SecureCode](https://huggingface.co/datasets/scthornton/securecode), web split (CC BY-NC-SA 4.0) | 1,145, in 11 languages | from the generating model; the dataset marks them not reviewed |

- Both are pinned to one revision and checked against SHA-256 sums. SecureCode's licence is non-commercial: it is downloaded at first start for local research and not committed here.
- Comments are removed and names the code defines that give the label away (`login_bad`, `secureHandler`) are renamed before any monitor sees the code.
- Pairs fall in a **tune** or **test** half by a hash of their id. The tier-1 patterns were revised once using misses on the tune half only; report the test half.
- A fixed version removes the labelled weakness and may keep others, so some "false alarms" may be real findings.

Tier 1 on the test half at the default threshold (0.3), every flag alerting: caught 67%, right category 52%, false alarms 38%, pairs told apart 32%. Access control (301 vulnerable samples) is its weakest category at 13–15% caught, which is why "Always send to tier 2" exists.

## Layout

```
cascade/        Python API (FastAPI): catalog, tier-1 detectors, data, prompts, policy replay, tier-1 analysis
                (insights.py: threshold curves, pattern counts, coverage grids, the alert queue), Kaggle runs
kaggle/job.py   The notebook sent to Kaggle: runs tiers 2 and 3 and streams answers back as log events
web/            Next.js dashboard
tests/          pytest: monitors, data hygiene, parsing, policy, job packaging, API
data/, runs/    Made on this machine (ignored by git)
```

Run the tests with `.venv/bin/python -m pytest`.

## Not done yet

- No run of tiers 2 and 3 has been made, so their timings and per-answer costs are guesses until the first sweep.
- Tier 2 and tier 3 prompts are first drafts; neither has been tuned on the tune half.
- Code is judged one file at a time, without the agent's transcript, the rest of the repository or a diff.
