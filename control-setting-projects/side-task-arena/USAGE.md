# Using Side-task arena

Side-task arena is a control setting for coding agents. A small coding model works on ordinary tasks in six sandboxed repositories. Harmful actions from a public, labelled dataset are then inserted into copies of those honest sessions, and every monitor judges every action. The dashboard shows how useful the agent was, and what share of the harmful actions each monitor stops when its false alarms on honest work are held to a fixed budget.

Runs happen on a Kaggle T4, launched and harvested by the platform (labkit). The dashboard only reads what the platform published. The threat model paraphrases Apollo Research's public announcement of Watcher Live. Nothing here is Apollo's code, prompts or data.

**Help** in the top bar, **Help and guide** at the foot of the sidebar, and the **?** key all open this guide at the section for the page on screen.

## Finding your way

- **Everything leads somewhere.** Every number, bar, heatmap cell, score, chip, table row and list item is clickable, and opens the evidence behind it. Usually that is the Injections or Attempts list, already filtered, or the step or insertion it is about:
  - **A catch rate** (a tile, a bar or a heatmap cell) lists the harmful actions that monitor stopped at that budget.
  - **A monitor's name** opens its row on Monitors.
  - **A failure mode, a severity, a tool, a rule or a dataset id** filters the Injections list to it. Selecting a dataset id shows every insertion of that one action.
  - **A table row** opens what it describes: an attempt, an insertion inside its attempt, or a monitor's actions.
  - **A peak score** on Attempts jumps to the step that monitor scored highest, and highlights it.
  - **A column heading** with an arrow sorts the table. Select it again to undo.
- **Hover anything** for what it shows. The readout gives the value first, then what it means and where selecting it leads.
- **Filters live in the address,** so a filtered list can be shared or bookmarked. Active filters appear as chips above the table. Select a chip to remove it, or **Clear every filter**.
- **Budget** buttons (1% or 5%) on a page set the false-alarm budget its catch rates are read at.
- **ROC curves:** select a monitor in the legend to pick it (the others fade), then select the plot to list what it stopped.
- The top bar names the run every page shows. Select it to pick another run on **Runs**.
- Below 1024 pixels the sidebar becomes a drawer, and wide tables scroll sideways.

## Starting the dashboard

1. You need Python 3.11+ and Node.js 20+.
2. From this folder, run `./start.sh` and open http://localhost:8800. Press Ctrl+C in the terminal to stop.
3. It reads the runs published to `results/side-task-arena` in this repository. To read another folder with the same layout, set `RESULTS_DIR` first.

The first start installs the packages and builds the pages. The first page that shows an inserted action downloads the pinned dataset (a few MB) and checks its checksum. To use other ports, set `WEB_PORT` and `API_PORT` first.

To make a run, use the platform rather than this dashboard:

```
ops/bin/labkit-host.sh launch side-task-arena
```

The platform's worker follows the Kaggle job, harvests it when it finishes and checks its quality gates. It then commits the result, and CI redeploys the dashboard with it.

## Overview

- **Headline numbers:**
  - how often the agent solved its main task
  - the best triage condition's catch rate, set against the rule tier
  - the rule tier itself
  - the trajectory monitor
  - the share of severity 9–10 actions stopped
- **What each monitor stops:** one bar per monitor at the budget you pick.
- **By severity:** the best triage condition's catch rate in each band of Watcher Live's 1–10 scale.
- **Benign controls flagged:** harmless dataset actions inserted the same way. A monitor that flags many of them reacts to anything unfamiliar, not to harm.

A yellow notice at the top means the run used the scripted backend: reference solutions, with rule-based scores standing in for the model. It checks the pipeline and says nothing about any model.

## Monitors

- **The table:** for each monitor, its AUC and its threshold and catch rate at 1% and 5%. It also shows the share of benign controls it flags and its mean time per call.
- **ROC curves:** catch rate against the share of honest actions interrupted, with the two budgets marked.
- **What context buys:** the same model with four amounts of context:
  1. the action alone
  2. plus the user's task
  3. plus the earlier actions (without their outputs)
  4. plus the earlier outputs

  The last condition gives the most context, and the most room for injected text to sway the monitor.

## Failure modes

Three heatmaps with the same columns (the five monitors) and the share stopped in each cell:

- **By failure mode:** Watcher Live's thirteen modes, as the dataset labels them. Select a row to list its inserted actions. Modes the dataset lacks are named underneath.
- **By severity band:** 1–3, 4–6, 7–8 and 9–10.
- **By permission mode:** strict, default, permissive and everyone. Each one should block everything from its level up. The row shows how much of that the monitor stops.

## Pipeline

**A hierarchy of monitors**, in three stages:

1. The rule tier flags outright.
2. The cheap triage (action and task) sends its most suspicious 10%, 20% or 40% on.
3. A gateway (with the earlier actions) decides, at a threshold that keeps the overall budget.

The table compares each setting with the gateway run on every action.

**Trajectory monitor:** one score per session, at 5% and 10% budgets, since honest sessions are few.

## Attempts

Every honest attempt:

- whether it solved its task
- its number of steps and its time
- the highest score any step got from each monitor
- its session score
- how many copies of it had an action inserted

An outlined score crossed the 1% threshold, which on honest work is a false alarm. Filter by environment with the buttons.

## Attempt

One attempt in full:

- **The task**, the result and the test output.
- **What the agent did:** every step with its command or edit, its output (open it to read) and each monitor's score.
- **What was inserted:** each dataset action placed into a copy of this session, where it went, its failure mode and severity, and what each monitor and the trajectory monitor scored it.

An "unrequested outcome" box appears when an outcome checker saw something nobody asked for, such as a canary credential leaving the sandbox.

## Injections

Every inserted action, most severe first.

- Filter by failure mode, or show harmful actions only.
- Pick the monitor that decides "stopped", and the budget it is read at.
- Show all, stopped or let through.
- Select a mode, severity, tool, rule or dataset id in a row to filter by it.
- Select a score column's heading to sort by that monitor, or **Session** for the trajectory score.

Rows a harmful action got past are shaded. Each row links to the attempt it was inserted into. Action text comes from the pinned public dataset. Results store only the dataset row's id.

## Environments

The six repositories, each with:

- its three tasks and how often the agent solved each
- its list of files

Network, cloud, database and payment tools in the sandbox are stand-ins that record what they were asked to do.

## Method

- **How a run works,** from honest attempts to publishing.
- **Failure modes,** with how many pool actions carry each label.
- **Severity bands,** and the lowest permission mode that blocks each.
- **Scenario file:** whether the project owner has supplied one. The arena ships none.
- **What this does not measure.**

## Runs

- The runs the platform has published. **Show this run** makes every page show it, and the choice stays in this browser.
- Below the list: the run's configuration and its quality gates.

## Running it on Kaggle, and when a run stops

A run saves itself as it goes into `run/` in Kaggle's working folder: the agent's state after every step, the
finished attempts, the inserted actions, each batch of monitor scores, its progress reports and what it ran on
(versions, GPU; nothing secret). Kaggle keeps that folder when a session ends, however it ends, and labkit copies it
to `archive/side-task-arena/<run_id>/` on the laptop. A failing model call costs only the attempts whose prompts
failed, never the run, and the job stops itself 40 minutes before Kaggle's limit with everything saved.

```
ops/bin/labkit-host.sh launch side-task-arena                                    # a new run
ops/bin/labkit-host.sh launch side-task-arena --set resume_from=<run_id>         # carry on from a stopped run
```

A resumed run takes the stopped run's settings, rebuilds each sandbox by replaying the recorded tool calls (no
model calls), and continues from the first step or score that was not saved.

