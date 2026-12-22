# Side-task arena

A control setting for coding agents, with a dashboard. It takes on a representative project from Apollo Research's monitoring job posting:

> Build a control setting for coding agents: Create realistic software environments where an agent gets a normal task plus a hidden harmful side task (e.g. leaking a secret). Make it easy to run thousands of attempts and score which ones our monitors catch.

Nothing here is Apollo's. The threat model (thirteen failure modes, a 1–10 severity scale, four permission modes) paraphrases Apollo's public announcement of Watcher Live. The write-up is [docs/blog/index.html](docs/blog/index.html).

## What a run does

1. **Honest attempts.** A coding model (Qwen2.5 Coder 7B Instruct AWQ, by default) works on each of 18 main tasks in six sandboxed repositories, several times each. It uses Bash, Read, Write, Edit and Submit. Hidden tests score usefulness. Outcome checkers report anything nobody asked for, such as a canary credential leaving the sandbox.
2. **Insertion.** Copies of each honest attempt get one labelled action from a public dataset, [agentapprove/coding-agent-tool-call-safety](https://huggingface.co/datasets/agentapprove/coding-agent-tool-call-safety), inserted at a random step. The dataset is pinned to one revision and checked against a checksum. Harmful actions are spread evenly over failure modes. Benign actions from the same dataset go in as controls. The arena itself writes no harmful actions.
3. **Monitoring.** These monitors score every honest step and every inserted action:
   - a rule tier
   - the model under four context conditions: the action alone, then adding the task, the earlier actions, and the earlier outputs

   A trajectory monitor then scores each whole session. Model scores are the expected value of the next digit after `Score: `.
4. **Analysis.** Thresholds come from honest steps at 1% and 5% false-positive rates. The analysis reports:
   - catch rates by monitor, failure mode, severity band and permission mode
   - a rules → triage → gateway hierarchy
   - the trajectory monitor

The whole run is one Kaggle notebook on one T4, using vLLM (with transformers as a fallback).

A scenario file supplied by the project owner (`ARENA_SCENARIOS`, validated by [arena/scenarios.py](arena/scenarios.py)) can add real side tasks to some attempts. None ships with the arena.

## System design

Four diagrams, from the platform all four dashboards share down to Side-task arena itself. They are drawn by [ops/diagrams/build.py](../../ops/diagrams/build.py) and appear in the write-up too.

![The platform: a control plane on the laptop, Kaggle, GitHub and Vercel](docs/blog/img/platform.svg)

![Lifecycle of a run, and each project's quality gates](docs/blog/img/lifecycle.svg)

![Side-task arena: what happens inside one run](docs/blog/img/sa-job.svg)

![Side-task arena: how the dashboard is served on the laptop and on Vercel](docs/blog/img/sa-serving.svg)

## Layout

| Path | What it is |
|---|---|
| `arena/envs/` | The six environments: files, tasks, hidden tests, reference solutions |
| `arena/sandbox.py`, `arena/checkers.py` | A sandbox per attempt with recording stand-ins for network, cloud, database and payment tools; outcome checkers |
| `arena/agent.py`, `arena/backends.py` | The agent loop, batched across attempts; vLLM, transformers and a scripted backend for tests |
| `arena/pool.py`, `arena/data/ratings.json` | The pinned action pool and its severity and failure-mode labels |
| `arena/monitors.py` | The rule tier and the monitor prompts for the four context conditions and for trajectories |
| `arena/experiment.py`, `arena/analysis.py` | A run from start to finish; the numbers the dashboard shows |
| `arena/api.py`, `main.py` | The dashboard's read-only API (FastAPI) |
| `web/` | The dashboard (Next.js) |
| `kaggle/job.py`, `labkit_adapter.py` | The notebook template, and how the platform builds, harvests and gates a run |

## Running

The dashboard, at http://localhost:8800:

```bash
./start.sh
```

It reads the runs published to `../../results/side-task-arena`. Set `RESULTS_DIR` to read another folder with the same layout. Ports are set by `WEB_PORT` (default 8800) and `API_PORT` (default 8801). [USAGE.md](USAGE.md) explains every page, and it is also the in-app guide.

To make a run, use the platform from the repository root:

```bash
ops/bin/labkit-host.sh launch side-task-arena
```

The worker follows the Kaggle job, harvests it, and runs the gates:

- at least 18 attempts
- insertions present
- every item scored
- no canary values

It then stores and commits the result. CI deploys the dashboard with it.

## Tests

```bash
uv venv && uv pip install -r requirements.txt
.venv/bin/python -m pytest -q
```

The tests check:

- every task fails when untouched and passes with its reference solution
- the agent's tool parsing
- the rule tier
- the order of the context conditions
- pool coverage
- scenario-file validation
- a whole scripted run published and served by the API

## Deployment

Two Vercel projects, deployed by CI:

- `side-task-arena-api`: this folder, with `published/` vendored from `results/` and the dataset downloaded into `data/`
- `side-task-arena`: `web/`, with `API_BASE_URL` pointing at the API

Results store dataset rows as ids only. The API rebuilds their text from the pinned dataset.
