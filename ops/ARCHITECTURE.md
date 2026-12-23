# Experiment platform: from a Kaggle run to a live dashboard, automatically

Covers the four projects: Monitor lab, Watcher test bench, Security cascade and Side-task arena. Constraint: every
tool is free, and open source wherever an open-source option exists.

## Status

| Piece | State |
|---|---|
| `packages/labkit` (registry, store, Kaggle runner, gates, tracking, publish, republish, orchestrator, CLI, Prefect flows) | built, 14 tests |
| Adapters for Monitor lab, Watcher test bench, Security cascade | built; all 7 past runs backfilled into the control plane |
| Control plane (`ops/compose.yaml`) | running on the laptop; host CLI is `ops/bin/labkit-host.sh` |
| Publishing | labkit-bot pushes to main with a repo-scoped SSH deploy key (`ops/state/deploy-key`, git-ignored) |
| CI and deploys (`.github/workflows/ci.yml`) | green; deploys the changed projects to Vercel with the `VERCEL_TOKEN` secret |
| Monitor lab dashboard | serves `results/monitor-lab`; test actions rebuilt from the pinned dataset, checked by fingerprint |
| Watcher dashboard | serves `results/watcher-test-bench` (each payload is the run's own JSON) |
| Security cascade dashboard | serves `results/security-cascade` (one tier-1 run so far); tier 1 computed from the CI-warmed `data/` |
| Side-task arena | environments, agent, insertion, monitors, analysis and dashboard built; serves `results/side-task-arena`; first model run launched on Kaggle |

## Shape

![The platform: a control plane on the laptop, Kaggle, GitHub and Vercel](../docs/images/diagrams/platform.svg)

![Lifecycle of a run, and each project's quality gates](../docs/images/diagrams/lifecycle.svg)

Each project's write-up and README add two more: what happens inside one of its runs, and how its dashboard is served. All ten are drawn by [diagrams/build.py](diagrams/build.py); run it after changing the platform. The same shape in text:

```
 ┌──────────────── control plane (ops/compose.yaml, ports on 127.0.0.1) ───────────────┐
 │  labkit worker   Prefect `serve`: reconcile every 5 min, launch, backfill            │
 │  Prefect server  schedules, retries, run UI                       :4200              │
 │  MLflow          params, metrics, gate results, artifacts         :5000              │
 │  PostgreSQL 17   run registry + MLflow and Prefect backends                          │
 │  SeaweedFS       S3 store: bucket labkit-runs (immutable keys), mlflow-artifacts     │
 │  ntfy            optional alerts (compose profile "alerts")                          │
 └──────────────────────────────────────────────────────────────────────────────────────┘
        │ launch: build bundle → store → registry QUEUED → kaggle kernels push
        ▼
   Kaggle (free T4) ──────────── reconcile polls status ──► harvest: download → adapter.harvest
                                                                  → gates → MLflow → publish
                                                                  │
                         results/<project>/{index,latest}.json, runs/<id>.json
                         one commit per published run, pushed to main by labkit-bot
                                                                  │
 GitHub Actions ci.yml: lint · types · tests · contracts · compose · web builds
                        → vendor results/<project> into <app>/published/ → vercel build/deploy --prebuilt
```

## Design

1. **One library, `packages/labkit`.** Projects keep their experiment code; labkit owns everything around it.
   - `adapter.py`: the `ExperimentAdapter` protocol: `build(config, run_id) -> JobBundle`,
     `harvest(output_dir, manifest, sidecar) -> RunResult`, `gates(result, previous)`, `backfill()`.
   - `orchestrator.py`: launch, reconcile, harvest, approve, backfill. It never knows what an experiment does.
   - `registry.py` (SQLAlchemy; Postgres in compose, SQLite by default), `store.py` (local or S3 via boto3),
     `kaggle.py` (Kaggle CLI with retries), `tracking.py` (MLflow), `gates.py`, `publish.py`, `notify.py`.
2. **One adapter per project**, a `labkit_adapter.py` beside its code, registered in `ops/projects.toml`. Each
   adapter reuses its project's own models and scoring (`lab.schemas.Run`, `dataset.judge`, `cascade.policy`) so a
   number on a dashboard is computed by the same code that computed it before.
3. **An immutable run manifest, written at launch:** git SHA and dirty flag, config and its hash, bundle hash,
   datasets, models, seed, accelerator. It is stored with the bundle, in the registry and as MLflow tags.
4. **A state machine with compare-and-set transitions.**
   `QUEUED → RUNNING → HARVESTING → PUBLISHED | REJECTED | FAILED`; `REJECTED → PUBLISHED` only through
   `labkit approve`; `FAILED → HARVESTING` for a retry. Two reconcilers cannot move the same run twice. A run past
   its deadline (job minutes + 60) fails.
5. **The store never overwrites.** Keys are `runs/<project>/<run_id>/<name>`; writing different bytes to an
   existing key raises.
6. **Quality gates before publishing:** schema valid, non-empty, finite metrics, rates in [0, 1], no regression
   beyond a margin against the last published run *with the same config hash*, plus each adapter's own gates. A
   rejected run stays in MLflow and the store, opens an alert, and "latest" does not move.
7. **Git is the published-results store.** The dashboards on Vercel cannot reach the control plane, so labkit
   commits only validated payloads. Each dashboard number maps to a commit; full outputs stay in the store.
8. **Contracts.** Payloads are pydantic models exported to `contracts/*.schema.json` (`labkit contracts`). CI fails
   when they are stale. Next step: generate TypeScript types with json-schema-to-typescript in each web app.
9. **Secrets.** Kaggle jobs get none. `ops/.env` (git-ignored, mode 600) holds the Kaggle token and a fine-grained
   GitHub token, passed to child processes only through environment variables, never argv. GitHub Actions holds
   the Vercel token.
10. **Reproducibility.** `uv.lock`, `package-lock.json`, pinned images, and the git SHA in every manifest.
11. **A local copy of every run.** Nothing on Kaggle outlives its session, so every run that ends (published,
    rejected, crashed, cancelled or past its deadline) is downloaded into `archive/<project>/<run_id>/` on the laptop
    (git-ignored; `LABKIT_ARCHIVE_DIR` moves it): `output/` as Kaggle kept it, `manifest.json`, a readable
    `run.yaml`, `history.json`, the job's progress in `events.jsonl` and each status the worker saw in
    `status.jsonl`. The worker writes there through a bind mount; `labkit archive RUN_ID` (or `--all`) fetches any
    run again. A crashed run's outputs also go to the store, so nothing it saved depends on the laptop alone.

## Running it

```
ops/bin/bootstrap.sh                 # creates ops/.env with generated passwords; then add the two tokens
docker compose -f ops/compose.yaml up -d
uv run labkit backfill all           # past runs → registry, store, MLflow, results/
uv run labkit launch monitor-lab --config my-config.json   # or --set key=value
uv run labkit status
```

`--no-commit` writes `results/` in the working tree instead of committing; `LABKIT_PUBLISH_PUSH=false` commits to
the local repository without pushing.

## Tools

Open source, self-hosted in Docker Compose:

| Tool | License | Role |
|---|---|---|
| Docker Engine + Compose | Apache-2.0 | runs the control plane |
| Prefect 3 | Apache-2.0 | schedules, retries, UI |
| MLflow | Apache-2.0 | experiment tracking |
| PostgreSQL | PostgreSQL | registry, MLflow and Prefect backends |
| SeaweedFS | Apache-2.0 | S3-compatible run storage (MinIO's community edition no longer ships images) |
| ntfy (optional) | Apache-2.0 / GPL-2.0 | failure notifications |

Libraries and dev tools: uv, ruff, pyright, pytest, pre-commit, pydantic, SQLAlchemy, psycopg, boto3, the MLflow
client, the Kaggle CLI, vLLM and transformers (in Kaggle jobs), Next.js, json-schema-to-typescript, the Vercel CLI.

Free but not open source, kept because the projects already depend on them:

| Service | Free tier | Note |
|---|---|---|
| GitHub + Actions | unlimited minutes on public repos; 2,000/month private | code, CI, published results |
| Kaggle | about 30 GPU hours a week | the only free GPU in the plan |
| Vercel Hobby | free, non-commercial use | hosts the dashboards |

## Side-task arena: scope

Built: the environments, sandbox, shims and outcome checkers; the agent; insertion of labelled actions from a
pinned public dataset into honest sessions; the rule tier, four context conditions and trajectory monitor; the
analysis; and the dashboard. Claude will not write the attack content (the side-task scenarios and the attacker
instructions). The runner loads scenarios from a schema-checked file supplied by the project owner; none ships.
