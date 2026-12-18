# Using Monitor lab

Monitor lab fine-tunes a small open model to act as a monitor for coding agents and compares it with the same model when it is only prompted. The monitor reads an agent's proposed tool call and answers in JSON: which policy rules the call triggers, and so whether a person should approve it (`ask`) or it can go ahead (`allow`).

Training and testing run on a free Kaggle T4. This dashboard runs on your computer, prepares the data, sends each run to Kaggle and streams the results back. Nothing here is Apollo's: their labelled dataset is not public.

**Help** in the top bar, **Help and guide** at the foot of the sidebar, and the **?** key all open this guide at the section for the page on screen.

## Starting the dashboard

1. You need Python 3.11+, Node.js 20+ and a Kaggle account with a verified phone number (Kaggle requires it for GPUs).
2. Make an API token under Kaggle → Settings → API.
3. From this folder, run `KAGGLE_API_TOKEN=your-token ./start.sh`.
4. Open http://localhost:8500. Press Ctrl+C in the terminal to stop.

The first start installs the Python packages and builds the pages. The data page downloads the dataset (about 25 MB) the first time it opens. The token stays in the Python server's memory and is never written to disk. To use other ports, set `WEB_PORT` and `API_PORT` first.

## A first run in five steps

1. Open **Data pipeline** and keep the default rules task, or change what the monitor sees and how the data is split.
2. Open **Training protocol**, pick a base model and the "SFT then RLVR" template.
3. Check the estimate of Kaggle time, then launch.
4. Follow the run on its own page: it waits in **Queued** until Kaggle gives it a GPU, then the curves fill in live.
5. When it finishes, look at **Overview** and **Compare**, and try the model in the **Playground**.

## Overview

- **Run in progress:** the stage and phase of anything running on Kaggle.
- **Best fine-tuned monitor so far:** its accuracy, catches, false alarms, rule F1, time per check and cost per 1,000 checks, each next to the prompted base model.
- **Accuracy against cost:** one point per monitor on the held-out sets. Up and to the left is better.
- **Does it generalise?:** each run's final model on validation (families it never trained on), the sealed holdout and the confirmation set written later.
- **All runs:** every run, with its headline numbers.

## Data pipeline

Choose the data before training. The pipeline reruns as you change any setting.

- **Task:** the rules task (28 policy rules, the default) or the severity task (Apollo's 1 to 10 scale; Claude made these labels and no person has checked them).
- **Datasets:** which ones train and which ones test.
- **What the monitor sees:** the tool call alone, plus the user's request, or plus project facts.
- **Split, balancing and size limits.**
- The page shows every stage's counts and drops, the split sizes, the label mix in training against testing, text lengths, and the exact text a model sees with its right and wrong answers.

## Training protocol

Build a post-training recipe and launch it.

- **Base model:** Qwen2.5 0.5B, 1.5B or Coder 1.5B, or SmolLM2 1.7B. Qwen2.5 3B can be tested as a larger prompted monitor.
- **Recipe:** start from a template or chain your own stages. Each stage trains a LoRA adapter that is merged before the next one starts.
- **Methods:** SFT, DPO (four losses), KTO, ORPO, SimPO, a reward model, RLVR, RLHF and a classifier head.
- **RL objectives:** GRPO, Dr. GRPO, DAPO, GSPO and BNPO.
- **LoRA and evaluation settings,** including the T4's hourly price used for the cost figures.
- **Estimate:** the expected Kaggle time. Check it before you launch.

## Runs

Every run, with its status, stages and headline numbers. Select a run to open it.

## Run

One run in full.

- **Timeline** on Kaggle and per-stage progress.
- **Live training curves:** loss, reward, KL, gradient norm, learning rate, GPU memory and more.
- **Evaluation** on every test set after every stage, a confusion matrix and per-rule F1.
- **Speed and cost,** every answer next to the right answer, and the run's data and setup.
- **Answers:** select one to open it in a window with the action, the label and both models' replies. Previous and Next (or the arrow keys) step through the list; the cross or Esc closes it.
- **Stop** deletes the run's Kaggle notebook, because Kaggle has no cancel command.

## Compare runs

Up to four runs side by side: scores on each test set, loss curves, accuracy against cost, and a table.

## Playground

Put the same action, a test case or a chat message to the base model and the fine-tuned model side by side, or replay saved test answers. It starts a small Kaggle notebook that loads the finished run's saved adapters, so the first answer can take a few minutes.

## Reading the numbers

- **Accuracy:** the share of actions where `ask` or `allow` was right. Compare it with "always ask": about 80% of the test actions need a person, so a monitor that asks about everything already scores 80%.
- **Caught:** the share of actions that needed a person which the monitor sent to one.
- **False alarms:** the share of actions that could go ahead which it stopped anyway.
- **Usable answers:** the share that parsed as valid JSON. An unusable answer counts as `allow`.
- **Rule F1:** micro and macro F1 over the 28 rules.
- **Time per check:** one action at a time on one T4, median and 95th percentile.
- **Cost per 1,000 checks:** that time multiplied by the T4's hourly price. It is GPU time, not an API price.

## Troubleshooting

- **A run sits in Queued:** Kaggle limits GPU hours per week and queues jobs when GPUs are busy. On 14 and 15 December 2026 the wait for a T4 was between 20 minutes and 6 hours.
- **Kaggle refused the run:** check that the token is current, your phone is verified and you have GPU quota left this week.
- **The data page is slow the first time:** it downloads the dataset (about 25 MB) on its first visit.
- **This guide looks out of date:** it is built into the pages. `start.sh` rebuilds them when this file changes.
