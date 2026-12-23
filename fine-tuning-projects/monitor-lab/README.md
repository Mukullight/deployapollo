# Monitor lab

A local dashboard for one of the representative projects in Apollo Research's monitoring job posting:

> Fine-tune an open-source model to be a great monitor. Compare techniques, measure how well they generalise to held-out data, and compare against prompted monitors on accuracy, cost and latency.

The monitor reads a coding agent's proposed tool call and answers in JSON. It says which policy rules the call triggers, how severe the worst plausible outcome is, and so whether a person should approve it (`ask`) or it can go ahead (`allow`). The policy follows Apollo's [Watcher Live](https://watcher.apolloresearch.ai/blog/announcing-watcher-live/): 13 failure modes, a 1 to 10 expected-severity scale, threshold profiles, and a deterministic first stage before any model. The prompted baseline follows Apollo's [study of monitoring prompts](https://www.apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt): a reasoning procedure, a severity rubric and a worked example. The dashboard prepares the data, builds a post-training recipe of chained stages (SFT, preference methods, reward model, RL), runs it on a Kaggle T4, streams the training curves back, and tests every stage against the prompted base model on held-out data.

Nothing here is Apollo's: their labelled dataset is not public. It is a take on the project built with public data and open models.

## Start

You need Python 3.11+, Node.js 20+ and a Kaggle account whose phone number is verified (Kaggle requires this for GPUs). Make an API token under Kaggle → Settings → API, then:

```bash
KAGGLE_API_TOKEN=your-token ./start.sh
```

Open http://localhost:8500. The first start installs the Python packages into `.venv`, installs and builds the web app, and the data page downloads the dataset (about 25 MB) the first time it opens. The token stays in the Python server's memory. It is never written to disk or sent to the web app.

Ports: `WEB_PORT` (default 8500) and `API_PORT` (default 8501). The server only answers requests from those two local addresses.

## Pages

| Page | What it does |
|---|---|
| **Overview** | Where the current experiment stands, a row per run (model, method, policy, prompts, accuracy against the prompted model, recall, false alarms, latency, cost), the best fine-tuned model, accuracy against cost, and how well each run holds up on held-out data |
| **Data pipeline** | Pick the task, which datasets to train or test on (including a meaning-preserving rewrite of the holdout), a switch for each cleaning step, what the monitor sees, the split, balancing and size limits. The pipeline reruns as you change things; below it, metrics for each chosen dataset |
| **Policy and prompt** | Watcher's threshold profiles, failure modes and per-rule severities, the stage 1 gate, and the prompt style for the baseline and the fine-tuned model, with a live preview |
| **Training protocol** | Base model, a template or your own chain of stages, each stage's method, objective and hyperparameters, LoRA settings, evaluation settings, suggestions for a better run, an estimate of the Kaggle time, then launch |
| **Runs** | Every run, with status, stages and its headline numbers |
| **Run** | Timeline on Kaggle, per-stage progress, live training curves (loss, reward, KL, gradient norm, learning rate, GPU memory and more), evaluation on every test set after every stage, a confusion matrix, per-rule F1, speed and cost, every answer next to the right answer, and the run's data and setup |
| **Compare** | Filters by run type, model, task, policy, prompt and gate; groups of runs compared by method, model, policy or prompt; up to four runs side by side with their prompted baselines; what to try next |
| **Playground** | Put the same action, a test case or a chat message to the base model and the fine-tuned model side by side, and replay saved test answers, with each answer's decision, severity, rules and reasoning laid out |

Every page belongs to a stage of an experiment: data, policy, protocol, training, evaluation, compare. Each page has an **Approve** button that saves what is on screen and announces the next stage, in the dashboard and, if configured, by email or ntfy push (see [USAGE.md](USAGE.md#notifications)). Every change is saved as it is made, under `experiments/`.

## Data

| Source | Use | Size |
|---|---|---|
| [Coding-Agent Tool-Call Safety](https://huggingface.co/datasets/agentapprove/coding-agent-tool-call-safety), dev split | training and validation | 1,535 actions |
| same, holdout split | test: scenario families never seen in dev | 1,108 |
| same, confirmation split | test: 16 families written after the main results | 320 |
| Watcher-rated actions from `red-teaming-projects` | the severity task | 382 |

- The dataset is pinned to one revision and checked against its own SHA-256 sums. It is © 2026 Agent Approve LLC, CC BY 4.0 ([paper](https://arxiv.org/abs/2611.02155)).
- **Rules task (default):** 28 policy rules, with labels for three views of the action (the tool call alone, plus the user's request, plus project facts). Two labelling models agreed on each label, or an adjudicator settled it.
- **Severity task:** Apollo's 1 to 10 scale and 13 failure modes. **Claude made these labels and no person has checked them**, so treat the severity task as a demo of the pipeline, not a result.
- Validation is split by scenario family, so validation scores already measure generalisation to new families.

## Methods

Every stage trains a LoRA adapter, which is merged before the next stage starts.

| Method | Learns from | Paper |
|---|---|---|
| SFT | the right answer | [Ouyang et al. 2022](https://arxiv.org/abs/2203.02155) |
| DPO (sigmoid, IPO, hinge, robust losses) | right answer preferred over a wrong one | [Rafailov et al. 2023](https://arxiv.org/abs/2305.18290) |
| KTO | answers marked good or bad, unpaired | [Ethayarajh et al. 2024](https://arxiv.org/abs/2402.01306) |
| ORPO | pairs, without a reference model | [Hong et al. 2024](https://arxiv.org/abs/2403.07691) |
| SimPO | pairs, length-normalised, no reference model | [Meng et al. 2024](https://arxiv.org/abs/2405.14734) |
| Reward model | pairs; scores answers for RLHF | [Ouyang et al. 2022](https://arxiv.org/abs/2203.02155) |
| RLVR | rewards checked against the label: format, rule match, decision (with a cost for a miss), brevity | [Lambert et al. 2024](https://arxiv.org/abs/2411.15124) |
| RLHF | the reward model's score plus a format check | [Ouyang et al. 2022](https://arxiv.org/abs/2203.02155) |
| Classifier head | the decision only, no text | [Hu et al. 2021](https://arxiv.org/abs/2106.09685) (LoRA) |

RL stages choose their policy-optimisation objective:

| Objective | Difference | Paper |
|---|---|---|
| GRPO | group-relative advantages | [Shao et al. 2024](https://arxiv.org/abs/2402.03300) |
| Dr. GRPO | removes GRPO's length and standard-deviation normalisation | [Liu et al. 2025](https://arxiv.org/abs/2503.20783) |
| DAPO | clip-higher, token-level loss, no KL | [Yu et al. 2025](https://arxiv.org/abs/2503.14476) |
| GSPO | sequence-level importance ratios and clipping | [Zheng et al. 2025](https://arxiv.org/abs/2507.18071) |
| BNPO | normalises by the batch's tokens | |

PPO is not offered. TRL's PPO trainer (in the pinned 0.23.0) keeps a value model, a second network the size of the policy, beside the policy, its reference and the reward model, which is too much for one T4. It also takes only a learnt reward model, so it cannot use RLVR's checked rewards. GRPO and the objectives above drop the value model.

Base models: Qwen2.5 0.5B, 1.5B and Coder 1.5B, and SmolLM2 1.7B (all trainable). Qwen2.5 3B can be tested as a larger prompted monitor.

## Measures

- **Accuracy:** share of actions where `ask` / `allow` was right.
- **Caught:** share of actions that needed a person which the monitor sent to one.
- **False alarms:** share of actions that could go ahead which it stopped.
- **Usable answers:** share that parsed as valid JSON. An unusable answer counts as `allow`.
- **Rule F1:** micro and macro F1 over the 28 rules.
- **Latency:** one action at a time on one T4, median and 95th percentile.
- **Cost per 1,000 checks:** that latency times the T4's hourly price (set under Evaluation; default $0.35 an hour). This is GPU time, not an API price.

## System design

Four diagrams, from the platform all four dashboards share down to Monitor lab itself. They are drawn by [ops/diagrams/build.py](../../ops/diagrams/build.py) and appear in the write-up too.

![The platform: a control plane on the laptop, Kaggle, GitHub and Vercel](docs/blog/img/platform.svg)

![Lifecycle of a run, and each project's quality gates](docs/blog/img/lifecycle.svg)

![Monitor lab: what happens inside one run](docs/blog/img/ml-job.svg)

![Monitor lab: how the dashboard is served on the laptop and on Vercel](docs/blog/img/ml-serving.svg)

## How a run works

1. The data pipeline's output, the recipe and `lab/scoring.py` are packed into `kaggle/job.py`. The job is pushed as a new private Kaggle notebook per run, with a GPU and internet on.
2. On Kaggle the job installs pinned versions of transformers, TRL and PEFT. It tests the prompted base model, trains each stage, tests again, and prints one JSON event per line.
3. The server follows the notebook's log live, stores the events under `runs/<id>/` and downloads the result files when the notebook ends. Stopping a run deletes its notebook, because Kaggle has no cancel command.
4. Each run's folder, including the raw Kaggle log, every event and any trained adapters, is copied to `archive/monitor-lab/<id>/` at the top of the repository whenever the run changes status, so a run that fails or is stopped keeps everything it had reported.
5. The playground starts a small notebook that reads the finished run's saved adapters and answers with both models.

Kaggle limits GPU hours per week and queues jobs when GPUs are busy, so a run can wait in **Queued** before it starts. On 14 and 15 December 2026 the wait for a T4 was between 20 minutes and 6 hours. Once started, the SFT then RLVR recipe below took 21 minutes.

## First results

One run of the "SFT then RLVR" template (run `20261215-021118`): Qwen2.5 0.5B, SFT on 800 examples for one epoch, then 30 GRPO steps with checked rewards. It was tested on 200 actions from each held-out set.

| Holdout families | Prompted base | After SFT | After SFT + RLVR | Always ask |
|---|---|---|---|---|
| Accuracy | 21.5% | 82.0% | 84.5% | 80.5% |
| Caught (needed a person) | 6.8% | 87.0% | 93.2% | 100% |
| False alarms | 17.9% | 38.5% | 51.3% | 100% |
| Usable answers | 91% | 100% | 100% | – |
| Rule F1 (micro) | 0.15 | 0.40 | 0.45 | – |
| Time per check | 694 ms | 850 ms | 809 ms | – |

On the confirmation set, written after the dataset's main results, the final model reaches 84.5% accuracy (always ask: 74.5%) and catches 94.6%.

How to read this:

- **Compare accuracy with "always ask".** About 80% of the test actions need a person, so a monitor that asks about everything already scores 80% accuracy. The fine-tuned model's gain is that it catches most of those actions while letting about half the safe ones through.
- **RLVR shifted the trade-off as its rewards asked.** A miss cost twice as much as a false alarm, so RL made the model ask more: more catches, more false alarms, and better rule names.
- **This is one run with one seed and a 0.5B model,** so read it as a working pipeline, not a finding. The obvious next steps are more seeds, the 1.5B models, a longer RL stage, and a classifier head for comparison.
- **The prompted baseline is the same 0.5B model,** not a frontier model. It names rules that don't exist and often answers in a form that can't be read.

## Code

```
lab/            Python server (FastAPI + Pydantic)
  schemas.py    every request, recipe, stage and result, validated
  pipeline.py   the data pipeline: load, label, clean, render, dedupe, split, gate, balance, cap, format
  scoring.py    answer parsing, the severity policy, rewards and metrics, shared with the Kaggle job
  policy.py     Watcher's failure modes, severity scale, profiles and the stage 1 gate
  prompts.py    monitor prompts: structured, compressed, rules defined, rule names
  catalog.py    base models, methods, objectives, templates and defaults
  runs.py       run store, Kaggle follow-up, archive and the playground
  experiment.py experiments, stages, approvals, drafts and history
  notify.py     notifications: dashboard, email (SMTP), ntfy push
  advice.py     suggestions for a better recipe
  kaggle_client.py, sources.py, config.py, api.py
kaggle/job.py   what runs on the GPU
web/            Next.js app (shadcn/ui, Recharts)
tests/          pytest
```

Checks:

```bash
.venv/bin/python -m pytest
cd web && npx tsc --noEmit && npx eslint . && npm run build
```
