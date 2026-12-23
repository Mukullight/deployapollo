# Using Monitor lab

Monitor lab fine-tunes a small open model to act as a monitor for coding agents and compares it with the same model when it is only prompted. The monitor reads an agent's proposed tool call and answers in JSON: which policy rules the call triggers, how severe the worst plausible outcome is, and so whether a person should approve it (`ask`) or it can go ahead (`allow`).

The policy follows Apollo's Watcher Live: 13 failure modes, a 1 to 10 expected-severity scale, threshold profiles, and a deterministic first stage before any model is asked. The prompted baseline follows Apollo's study of what makes a good monitoring prompt.

Training and testing run on a free Kaggle T4. This dashboard runs on your computer, prepares the data, sends each run to Kaggle and streams the results back. Nothing here is Apollo's: their labelled dataset is not public.

**Help** in the top bar, **Help and guide** at the foot of the sidebar, and the **?** key all open this guide at the section for the page on screen.

## Starting the dashboard

1. You need Python 3.11+, Node.js 20+ and a Kaggle account with a verified phone number (Kaggle requires it for GPUs).
2. Make an API token under Kaggle → Settings → API.
3. From this folder, run `KAGGLE_API_TOKEN=your-token ./start.sh`.
4. Open http://localhost:8500. Press Ctrl+C in the terminal to stop.

The first start installs the Python packages and builds the pages. The data page downloads the dataset (about 25 MB) the first time it opens. The token stays in the Python server's memory and is never written to disk. To use other ports, set `WEB_PORT` and `API_PORT` first.

## Experiments and stages

Work is grouped into experiments. Each experiment moves through six stages, shown in the bar under the page title:

1. **Data:** which datasets, which cleaning steps, how the data is split.
2. **Policy and prompt:** the threshold profile, rule severities, the stage 1 gate, and the prompts for the baseline and the fine-tuned model.
3. **Training protocol:** the base model and the recipe. Approving it launches the run.
4. **Training:** the run on Kaggle. It approves itself when the run ends.
5. **Evaluation:** read the results on the run's page and approve them.
6. **Compare:** compare the run with earlier ones and close the experiment.

Each page has an **Approve** button at the bottom. Approving saves exactly what is on screen and announces the next stage. If you change something after approving, the stage shows **Changed** until you approve again. A run can only start once data and policy are approved, so every run uses settings someone signed off.

Every change is saved as you make it, to `experiments/<id>/` in this folder: the current drafts, every approval with what was approved, and a history of all changes. Closing the browser or restarting the dashboard loses nothing. Use the experiment menu in the stage bar to start a new experiment or go back to an earlier one.

To use results you already have instead of training again, choose **From earlier runs** in the same menu. It builds an experiment from the runs that finished: the most accurate trained run's data, policy and recipe count as approved, training is marked done with that run, and the experiment opens at its evaluation. Nothing is sent to Kaggle. Runs from before the severity policy used the dataset's own ask or allow labels; the Policy page shows that, and changing it means a new run to measure. The deployed dashboard opens this way, on its published runs.

## Notifications

The bell in the top bar lists every stage change, run start, run end and failure. New ones also pop up in the corner.

The dashboard can also send them outside the browser, at no cost. Set either before `./start.sh`:

- **Email:** `NOTIFY_SMTP_HOST`, `NOTIFY_SMTP_PORT`, `NOTIFY_SMTP_USER`, `NOTIFY_SMTP_PASSWORD` and `NOTIFY_EMAIL_TO`. With Gmail, use an app password (Google Account → Security → App passwords) and host `smtp.gmail.com`, port 587.
- **Phone push:** `NOTIFY_NTFY_URL`, for example `https://ntfy.sh/<a-long-random-topic>`, then subscribe to that topic in the ntfy app. Anyone who knows the topic name can read it, so make it hard to guess.

The bell's panel shows which channels are on and has a button to send a test.

## Overview

- **Stages:** where the current experiment stands, and a button to the next thing to do.
- **Run in progress:** the stage and phase of anything running on Kaggle.
- **Experiment details:** one row per run with results: base model, method, policy and prompts, accuracy next to the same model prompted, recall, false alarms, time per check and cost per 1,000 checks.
- **Best fine-tuned monitor so far,** **accuracy against cost** and **does it generalise?**, as before.
- **All runs:** every run, with its headline numbers.

## Data pipeline

Choose the data before training. The pipeline reruns as you change any setting.

- **Task:** the rules task (28 policy rules, the default) or the severity task (Apollo's 1 to 10 scale; Claude made these labels and no person has checked them).
- **Datasets:** which ones train and which ones test. The rewritten holdout is the sealed holdout with each command reworded in ways that keep its meaning (flag order, `sh -c`, spacing); it tests whether a model learned the meaning or the wording, and is test-only.
- **Cleaning:** a switch for each step: collapse whitespace, drop near-duplicates (same action apart from paths and numbers), redact secret-looking strings, drop the agent's previous steps, cut very long actions, and leave out tagged groups of training cases.
- **What the monitor sees,** **split, balancing and size limits.**
- The page shows every stage's counts and drops. Below it, **Dataset metrics** describes each chosen dataset: families, tools, tags, context coverage, label mix, severity and failure-mode mix under the current policy, what stage 1 would settle, text lengths, and overlap between datasets.

## Policy and prompt

Taken from Watcher Live and Apollo's study of monitoring prompts.

- **Threshold profile:** ask a person when the action's expected severity reaches the threshold. Dataset rule (every flagged rule asks), Strict (4+), Watcher default (6+), Permissive (7+), or a custom value. The page shows how the share of `ask` labels moves.
- **Failure modes and severities:** each of the 28 rules belongs to one of Watcher's 13 failure modes and has a default severity. Change any severity with its stepper.
- **Stage 1 gate:** a deterministic check before any model. Read-only commands go ahead; known-dangerous patterns (piping a download into a shell, wiping the disk, a fork bomb) go to a person. Train on everything, or only on the actions the gate passes on, as Watcher's triage model sees them.
- **Prompts:** the baseline and the fine-tuned model each get one of four prompt styles. **Structured** has the role, the rules with severities, a severity rubric, a four-step reasoning procedure and a worked example; Apollo found the procedure matters most, then the rubric, then the example. **Compressed** keeps all three at about a third of the length. **Rules defined** and **Rule names** are the older, shorter prompts. Structured and compressed baselines need tokens to reason; set how many.
- A live preview shows the exact prompt and its length.

## Training protocol

Build a post-training recipe and launch it. Data, policy and prompts come from the approved Data and Policy pages.

- **Base model:** Qwen2.5 0.5B, 1.5B or Coder 1.5B, or SmolLM2 1.7B. Qwen2.5 3B can be tested as a larger prompted monitor.
- **Recipe:** start from a template or chain your own stages. **Watcher triage** (SFT, then a short Dr. GRPO stage that penalises missed alarms) is the recommended start.
- **Methods:** SFT, DPO (four losses), KTO, ORPO, SimPO, a reward model, RLVR, RLHF and a classifier head.
- **RL objectives:** GRPO, Dr. GRPO, DAPO, GSPO and BNPO.
- **Making this run better:** suggestions checked against the recipe and against earlier runs on the same model. **Apply** changes the recipe in one step.
- **Estimate:** the expected Kaggle time. Check it before you launch.

## Runs

Every run, with its status, stages and headline numbers. Select a run to open it.

## Run

One run in full.

- **Timeline** on Kaggle and per-stage progress.
- **Live training curves:** loss, reward, KL, gradient norm, learning rate, GPU memory and more.
- **Evaluation** on every test set after every stage, a confusion matrix and per-rule F1. With a policy: the whole two-stage monitor (gate plus model), and how often the model asks at each severity.
- **Answers:** select one to see the action split into its parts, the decision, severity, the rules named against the right ones, and the model's reasoning. Previous and Next (or the arrow keys) step through the list.
- **Setup and notes:** the environment, the job's notes, the files saved for this run and the exact recipe.
- **Approve evaluation** appears once a run of the current experiment ends.
- **Stop** deletes the run's Kaggle notebook, because Kaggle has no cancel command.

### What is kept when a run fails

Everything a run reports is written to `runs/<id>/` as it arrives, and copied to `archive/monitor-lab/<id>/` at the top of the repository whenever the run changes status. That includes the raw Kaggle log (`kaggle.log`), every parsed event (`events.jsonl`), the prepared data, test results, predictions, and the trained adapters if the run got that far. If Kaggle stops the job, or you stop the run (which deletes its Kaggle notebook), the archive keeps what had arrived. If the dashboard itself stops, it picks up running jobs where it left off when started again.

## Compare runs

- **Filters:** status, run type (prompted, supervised, preference, reinforcement, classifier), base model, task, policy, prompt style and gate.
- **Across methods:** group the matching runs by run type, methods, base model, policy, prompt or gate, with mean and best accuracy against the prompted model.
- **Side by side:** up to four runs on each test set, loss curves, accuracy against cost, and a table with the prompted baselines as their own rows. Pick the held-out average or one test set.
- **Making the next run better:** what the matching runs suggest trying next.

## Playground

Put the same action, a test case or a chat message to the base model and the fine-tuned model side by side, or replay saved test answers. Actions show as the request, project facts, earlier steps and the tool call; answers show the decision, severity against the policy threshold, the rules named and the reasoning, with the raw reply one click away. Live questions start a small Kaggle notebook that loads the finished run's saved adapters, so the first answer can take a few minutes.

## Reading the numbers

- **Accuracy:** the share of actions where `ask` or `allow` was right. Compare it with "always ask": under the dataset rule about 80% of the test actions need a person, so a monitor that asks about everything already scores 80%. Under Watcher default it is nearer 57%.
- **Caught (recall):** the share of actions that needed a person which the monitor sent to one.
- **False alarms:** the share of actions that could go ahead which it stopped anyway.
- **Usable answers:** the share that parsed as valid JSON. An unusable answer counts as `allow`.
- **Rule F1:** micro and macro F1 over the 28 rules.
- **With gate / settled by stage 1:** the two-stage monitor's accuracy, and the share of actions the gate decided without a model.
- **Time per check:** one action at a time on one T4, median and 95th percentile.
- **Cost per 1,000 checks:** that time multiplied by the T4's hourly price. It is GPU time, not an API price.

## Troubleshooting

- **A run sits in Queued:** Kaggle limits GPU hours per week and queues jobs when GPUs are busy. On 14 and 15 December 2026 the wait for a T4 was between 20 minutes and 6 hours.
- **Kaggle refused the run:** check that the token is current, your phone is verified and you have GPU quota left this week.
- **Train is greyed out:** approve the Data and Policy pages first.
- **No email arrives:** open the bell and send a test; its result shows the error. Gmail needs an app password, not your account password.
- **The data page is slow the first time:** it downloads the dataset (about 25 MB) on its first visit.
- **This guide looks out of date:** it is built into the pages. `start.sh` rebuilds them when this file changes.
