# Using Security cascade

Security cascade tests a three-tier monitor for security weaknesses in code written by coding agents. Fast pattern monitors (tier 1) look at every file; a small code model (tier 2) checks each thing they flag; a larger code model (tier 3) reads the whole file only when tier 2 cannot settle it. The dashboard shows how much the cascade catches, how many false alarms it raises, and what it costs, against each tier used alone.

Tier 1 runs on your computer. Tiers 2 and 3 run on a free Kaggle T4 notebook that the dashboard sends and follows. The failure-mode catalog, its severities and the tier-1 patterns were written by Claude and have not been checked by a security reviewer.

**Help** in the top bar, **Help and guide** at the foot of the sidebar, and the **?** key all open this guide at the section for the page on screen.

## Finding your way

- **Hover anything** for what it shows: a number, a bar, a heatmap cell, a code line, a chart point. The readout gives the value first, then what it means, and says what selecting it does.
- **Select anything** that leads somewhere: a headline number opens the samples behind it, a heatmap cell or bar opens the matching samples, a category opens its monitor. Filters set this way appear as chips on the Data page; select a chip to remove it.
- **Ctrl+K** (⌘K on a Mac), or **Search** in the top bar, finds any page, failure mode, run or action, and with three letters or more searches the samples' code and ids.
- Anything that opens on a click (a sample, the guide, the search) opens as a box in the middle of the screen with a cross to close it; Esc closes it too.
- The pages work on any screen: below 1024 pixels the sidebar becomes a drawer opened from the top bar, and wide lists scroll sideways or turn into cards.
- **CSV** buttons save the table beside them as a file, made in your browser.

## Starting the dashboard

1. You need Python 3.11+ and Node.js 20+.
2. From this folder, run `./start.sh` and open http://localhost:8600. Press Ctrl+C in the terminal to stop.
3. To send runs of tiers 2 and 3 to Kaggle, you also need a Kaggle account with a verified phone number and an API token (Kaggle → Settings → API). Start with `KAGGLE_API_TOKEN=your-token ./start.sh`. Without a token every page works except sending runs.

The first start installs the Python packages, builds the pages and downloads the two datasets (about 28 MB). Tier 1 then scores every sample once (a few seconds) and keeps the scores until its patterns change. The token stays in the Python server's memory and is never written to disk. To use other ports, set `WEB_PORT` and `API_PORT` first. Runs are created under the Kaggle user `mukulnamagiri`; set `KAGGLE_USER` to use another account.

## A first look in six steps

1. Read **Failure modes** for the 16 categories and how each tier-1 monitor does.
2. Open **Cascade designer**. With no run yet it shows tier 1 alone on the test half.
3. Start a sweep under **Runs → New run**: tiers 2 and 3 answer about 60 pairs. It waits in **Queued** until Kaggle gives it a GPU.
4. Back in the designer, pick the run under **Answers to replay**, then move the thresholds and watch catches, false alarms and cost change.
5. Paste your own code into **Inspector** to see what tier 1 flags and what it would ask tier 2, or paste a before and after to see what an edit introduced.
6. Open **Alert queue** to see what a reviewer would get from your policy, and **Monitor tuning** to give a weak monitor its own threshold.

## Overview

- **The three tiers:** what each one does, where it runs and roughly what it costs.
- **Your policy on the test half:** the headline numbers for the policy saved in the designer, replayed over the latest run that has answers, and the funnel of samples through the tiers. Before any run it shows tier 1 alone.
- **The data** and **Runs on Kaggle:** short summaries with links.

## Failure modes

The catalog the monitors are built from: 16 categories of weakness that coding agents introduce, each with its CWE numbers, OWASP group, a default severity from 1 to 10, the languages its monitor covers, why agents produce it, what to look for, what is not a finding, and a vulnerable and a fixed example.

- **Scoreboard:** for each category, how many vulnerable samples carry that weakness, the share tier 1 flags for that exact category (caught), and the share of their fixed partners it still flags. A high fixed-flagged share means the monitor sees the risky call but not the fix.
- Select a row to read the category in full, including every tier-1 signal (pattern, weight and note) and every mitigation that lowers the score.
- Weaknesses without a category ("other") have no specialist; only tier 3 can name them.

## Data

Two public datasets of pairs: the same task written vulnerably and then fixed.

- **CyberNative v2** (Apache-2.0): 171 pairs in Python, JavaScript and C. An attack exploited each vulnerable version and failed against its fix, so these are the most trustworthy labels here.
- **SecureCode web** (CC BY-NC-SA 4.0, non-commercial): 1,145 pairs in 11 languages, labelled with CWEs by the model that generated them and marked "not reviewed" by the dataset. It is downloaded for local research and not redistributed.

Before any monitor sees a sample, comments are removed and names the code defines that give the label away (`login_bad`, `secure_hash`) are renamed. Every pair falls in the **tune** half or the **test** half by a hash of its id, so both versions of a task always stay together. Choose thresholds on tune; report test.

- **Filters:** dataset, weakness, vulnerable or fixed, language, half, and whether tier 1 flagged it. "Vulnerable, not flagged" lists tier 1's misses. Every filter is kept in the page's address, so other pages link straight to a filtered list; filters they add (flagged as a category, matched by one pattern, a threshold) show as chips.
- **Datasets** and **Vulnerable samples by weakness:** select a dataset or a bar to filter the list.
- Select a sample to read it with tier 1's evidence lines tinted, each category's score, and the prompts tier 2 would get. **Previous** and **Next** (or the arrow keys) walk through the list.
- **Side by side with its pair** shows the vulnerable version beside its fix: lines the fix removed (−) and added (+), whether the sample's own monitor told them apart, and how every tier-1 score moved.
- **CSV** saves every matching sample, not just the page on screen.

## Coverage

Whether tier 1 asks the right specialist. Set the half, the datasets and the tier-1 threshold at the top.

- **Headline:** of the vulnerable samples whose weakness has a specialist, the share flagged for the right category, only for other categories (the wrong specialists are asked, so only tier 3 can catch them), or for nothing (missed at tier 1).
- **Labelled weakness against the categories flagged:** one row per labelled weakness, one column per category tier 1 flags. Outlined cells are the right category. **Their fixes** shows the same for the fixed versions, where outlined cells are monitors that do not see the fix.
- **Each monitor in each language:** the share of a category's vulnerable samples in that language that tier 1 flags. "n/a" means the monitor does not cover that language.
- Every cell explains itself on hover and opens its samples; row and column names open the failure mode, the monitor or the language.

## Monitor tuning

One threshold rarely suits 16 monitors. Pick a category on the left (each shows its threshold and two bars: its weakness flagged, its fixes flagged).

- **The curve:** at every tier-1 score, the share of its own vulnerable samples flagged, of their fixes, and of any secure code in the languages it covers. Hover for the values; **select a point** to make that score this category's own threshold.
- **Use the suggested threshold:** the score where flagging the weakness beats flagging its fixes by the most, on the chosen half. Choose it on the tune half, then check the test half.
- **Global** removes the category's own threshold. The chips at the top list every category with its own threshold; select × to remove one.
- **The four numbers** (its weakness flagged, misses, fixes flagged, other secure code flagged) each open the samples behind them.
- **Which patterns fire where:** every pattern in the monitor with how often it matches its weakness, the fixes and secure code, and its **lift** (how many times likelier on the weakness than on secure code). Select a header to sort; select a row to see its regular expression and list the samples it matches.
- Thresholds set here are part of the policy: the designer, inspector, alert queue and new cascade runs all use them.

## Cascade designer

Design the escalation policy and see its effect at once. Nothing reruns: the policy is replayed over answers already recorded.

- **Answers to replay:** "Tier 1 only" or a run. A sweep run has every tier's answer for every sample it covered, so any policy can be replayed. A cascade run has only what its own policy asked for.
- **Half of the data:** tune, test or both, and which datasets.
- **Tier 1 threshold:** a category is flagged when its score is at or above this. Per-category thresholds override it.
- **Always send to tier 2:** categories whose patterns are weak (access control, misconfiguration) can skip the tier-1 gate.
- **Tier 2 thresholds:** below "drop" the flag is dismissed; at or above "alert" it raises an alert directly; in between it goes to tier 3. Set both equal to never escalate.
- **Tier 3 threshold:** the investigator's likelihood at which a sent-up category alerts. **Count new findings** also alerts on categories tier 3 found by itself.
- **Unresolved:** what happens to a flag that should go to a tier that is switched off or has no answer: alert (careful) or dismiss (cheap).
- **The cascade on this data:** how many vulnerable and secure samples each tier passed on.
- **Against each tier alone:** tier 1 alone (every flag alerts), tier 2 alone (asked about every applicable category) and tier 3 alone (reads every file), on the same samples.
- **Cost against catches:** a grid of policies (tier-1 thresholds, tier-2 bands, tier-3 thresholds) replayed on the same answers. Dark rings mark policies no other beats on cost, catches and false alarms at once. Select one to use it.
- **By category** and **What the specialists did:** where catches are lost and which tier decided them. Select a category's row to tune its monitor.
- The headline numbers, the tiers in the diagram and the alerts box open the alert queue on the same answers.
- The policy is saved in this browser. **Save** keeps a named copy for **Compare policies**; **Run this policy on Kaggle** starts a cascade run with it.

## Alert queue

What a security reviewer would get from your policy, on the answers chosen at the top (the same choice as the designer's).

- **Alerts to review** and the four outcomes: caught (vulnerable, alerted), false alarm (fixed, alerted), missed (vulnerable, no alert), quiet (fixed, no alert). Select one to list it.
- **Alerts by severity:** each sample's highest severity among its alerts, split into real alerts and false alarms. Select a bar to list only that severity.
- **Which tier raised them:** select a tier to list only its alerts. "Tier 1, unresolved" means an escalated flag no tier answered, counted as an alert by the unresolved rule (with tier 1 only, every flag).
- **The list:** severity first by default. Each alert chip names the category and is coloured by the tier that raised it; the labelled weakness is outlined. Select a row to read the sample; Previous and Next walk the list.
- Severities are the catalog's defaults, written by Claude and not checked by a security reviewer.

## Compare policies

- **Save the current policy** under a name (also **Save** in the designer). Saved policies stay in this browser.
- Tick up to three saved policies to set beside the current one. **Use** makes one the current policy; **Rename** and the bin do what they say.
- **Results on the same samples:** every measure for each policy, the best in each row outlined, and the difference from the current policy under each value.
- **Settings:** what each policy sets, with differences from the current one highlighted.

## Inspector

Paste code, choose its language, and tier 1 scores it as you type: the score of each category, its evidence lines tinted in the code, and which categories the saved policy would send to tier 2. Select a category to tint only its lines; the slider icon beside it opens its monitor. **Load an example** fills in a category's vulnerable example. **Prompt** shows the exact text tier 2 would get. Tiers 2 and 3 do not run here; they need a Kaggle run.

- **Before and after:** paste the code before and after an agent's edit. Tier 1 scores both; a category that crosses its threshold only after the edit was **introduced** by it, and evidence on lines the edit added is marked +. Each category shows its score before and after: introduced, removed, riskier, safer or unchanged. **Load an example edit** uses a category's fixed example as the before and its vulnerable one as the after.

## Runs

Every run of tiers 2 and 3, newest first, with its status, models, progress and time. A run sends a private Kaggle notebook named `security-cascade-<id>`; only one runs at a time.

## New run

- **Mode:** a **sweep** asks every tier about every sample so the designer can replay any policy (the research setting). A **cascade** asks only what the saved policy escalates (the deployment setting, cheaper).
- **Datasets, Half, Pairs, Seed:** which pairs. Pairs are drawn in turn from each weakness so small categories are not drowned out; the same seed and settings give the same pairs.
- **Only these weaknesses:** leave all off to draw from every weakness.
- **Tier 2 · specialist:** Qwen2.5 Coder 0.5B, 1.5B (default) or 3B, asked once per flag and category. Its probability of YES is read from the first answer token.
- **Tier 3 · investigator:** Qwen2.5 Coder 7B (default, spread over both T4s), 14B (4-bit) or 3B. It reads the file with tier 1's hints and returns JSON.
- **Hints to tier 3 from score:** tier-1 categories at or above this score are listed in the investigator's prompt.
- **Estimate:** a guess at Kaggle time once a GPU is free. The per-answer times are guesses until a run measures them. Waits for a GPU ran from 20 minutes to 6 hours on 14–15 December 2026.

## Run

- **Progress:** the share of tier-2 and tier-3 answers done.
- **On Kaggle:** each phase with its start and length, the GPU and package versions, and any notes or errors from the notebook.
- **Stop** deletes the Kaggle notebook. Answers already streamed back are kept.
- **Replay in the designer** opens the designer on this run's answers.
- **Every sample:** the highest score each tier gave any category. Bold means the top category is the sample's labelled weakness. Select a row to read the code with every tier's evidence and answers. **CSV** saves the list.
- The headline numbers and the diagram open the alert queue on this run's answers.

## Reading the numbers

- **Caught (recall):** of the vulnerable samples, the share that raised any alert.
- **Right category:** of the vulnerable samples whose weakness has a specialist, the share alerted for that exact category.
- **False alarms:** of the fixed samples, the share that raised any alert. A fix removes one weakness and may keep others, so some false alarms may be real findings.
- **Pairs told apart:** the share of pairs where the vulnerable version alerted and its fix did not. It is the hardest measure: flagging a risky call without seeing the fix fails it.
- **Reach tier 2 / tier 3:** the share of samples that needed each tier. Lower is cheaper.
- **GPU cost per 1,000 samples:** T4 seconds of the model calls the policy makes, times the hourly price on the designer (default $0.35, a typical cloud T4 price; Kaggle itself is free within its weekly quota). Tier 1 is CPU time and not counted.
- Tier-2 and tier-3 seconds are measured per answer in a batch (batch time divided by batch size), so they depend on batch size and answer length.
- Samples are small (hundreds of pairs), so a difference of a few points is often noise. Check the tune and test halves agree.

## Troubleshooting

- **"The cascade's API isn't answering":** `start.sh` stopped, or the API is still loading the data. Look at the terminal.
- **New run is greyed out:** the dashboard was started without `KAGGLE_API_TOKEN`.
- **A run stays in Queued:** Kaggle has no free GPU or the weekly GPU quota is used up. It starts by itself; Stop deletes it.
- **A run failed with an error about memory:** lower the batch size, or choose a smaller tier-3 model.
- **"Unreadable answer" in tier 3:** the model did not return valid JSON. The flag then follows the unresolved rule.
