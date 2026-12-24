"""The lab's API. The web page (web/) is what you open; it reaches this through Next.js on the same origin.

Run with:  uvicorn lab.api:app --host 127.0.0.1 --port 8501   (start.sh does this)
"""
import functools
import json
import os
import pathlib
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Body, FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, ValidationError

from . import kaggle_client, notify, prompts, scoring
from .advice import advise
from .policy import POLICY_LOCK
from .catalog import catalog
from .config import settings
from .experiment import STAGES, Experiments, view
from .pipeline import prepare
from .runs import Lab, LabError, Store, estimate, summary
from .schemas import (ChatJob, ChatRequest, DataReport, DataSpec, DatasetProfile, PolicySpec, Recipe, Run, RunSummary,
                      Source, Task, View)
from .sources import profile, rule_definitions

experiments = Experiments(settings.experiments_dir)


def _ended(run: Run) -> None:
    experiments.run_ended(run.id, run.status.value, run.message, summary(run).headline)


lab = Lab(Store(settings.runs_dir), archive=settings.archive_dir, on_end=_ended)


@asynccontextmanager
async def lifespan(_: FastAPI):
    lab.resume()
    yield


app = FastAPI(title="Monitor lab", lifespan=lifespan)
_EXTRA_HOSTS = {h.strip() for h in os.environ.get("ALLOWED_HOSTS", "").split(",") if h.strip()}
_EXTRA_ORIGINS = {o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()}
ALLOWED_HOSTS = {f"{name}:{port}" for name in ("localhost", "127.0.0.1")
                 for port in (settings.api_port, settings.web_port)} | _EXTRA_HOSTS
ALLOWED_ORIGINS = ALLOWED_HOSTS | _EXTRA_ORIGINS


@app.middleware("http")
async def same_origin_only(request: Request, call_next):
    """Refuse other websites, so none of them can start jobs on the Kaggle account."""
    origin = request.headers.get("origin")
    host = request.headers.get("x-forwarded-host") or request.headers.get("host")
    origin_host = origin.split("://", 1)[-1] if origin else None
    if host not in ALLOWED_HOSTS or (origin_host and origin_host not in ALLOWED_ORIGINS):
        return JSONResponse({"detail": "only this dashboard may call its API"}, status_code=403)
    return await call_next(request)


@app.exception_handler(LabError)
async def lab_error(_: Request, error: LabError):
    return JSONResponse({"detail": str(error)}, status_code=409)


@app.exception_handler(kaggle_client.KaggleError)
async def kaggle_error(_: Request, error: kaggle_client.KaggleError):
    return JSONResponse({"detail": f"Kaggle: {error}"}, status_code=502)


@functools.lru_cache(maxsize=32)
def _preview(spec_json: str) -> DataReport:
    return prepare(DataSpec.model_validate_json(spec_json))[1]


class Estimate(BaseModel):
    minutes: dict[str, float]


@app.get("/api/health")
def health() -> dict:
    """ok, plus what the overview tells the reader: can runs start from here, or is this a read-only copy of the results."""
    token = bool(os.environ.get("KAGGLE_API_TOKEN")) or (pathlib.Path.home() / ".kaggle" / "kaggle.json").exists()
    return {"ok": True, "can_launch": token and settings.archive_dir is not None, "hosted": settings.archive_dir is None}


@app.get("/api/catalog")
def get_catalog() -> dict:
    return catalog()


@app.post("/api/data/preview")
async def preview(spec: DataSpec) -> DataReport:
    return await run_in_threadpool(_preview, spec.model_dump_json())


class ProfileRequest(BaseModel):
    source: Source
    view: View = View.bounded_context
    policy: PolicySpec | None = None


@app.post("/api/datasets/profile")
async def dataset_profile(request: ProfileRequest) -> DatasetProfile:
    policy = json.dumps(request.policy.scoring(), sort_keys=True) if request.policy else ""
    return await run_in_threadpool(profile, request.source, request.view, policy)


class PromptRequest(BaseModel):
    task: Task = Task.rules
    style: str = "structured"
    policy: PolicySpec | None = None
    custom: str | None = Field(None, max_length=20000)  # the text, when style is "custom"


@app.post("/api/prompts/preview")
def prompt_preview(request: PromptRequest) -> dict:
    if request.style not in prompts.PROMPT_STYLES and request.style != "custom":
        raise LabError(f"unknown prompt style {request.style}")
    definitions = rule_definitions()
    with POLICY_LOCK:
        scoring.set_policy(request.policy.scoring() if request.policy else {"threshold": scoring.THRESHOLDS["dataset"]})
        try:
            if request.style == "custom":
                text = prompts.render_custom(request.custom or "", definitions, request.task.value)
            elif request.task is Task.rules:
                text = prompts.monitor_instructions(definitions, request.style)
            else:
                text = prompts.severity_monitor_instructions(request.style)
        finally:
            scoring.set_policy(None)
    return {"style": request.style, "text": text, "est_tokens": round(len(text) / 3.5)}


@app.post("/api/recipes/check")
def check(recipe: Recipe) -> Estimate:
    """Validation happens as the body is read; a mistake comes back as a 422 naming the field."""
    return Estimate(minutes=estimate(recipe))


@app.post("/api/recipes/advice")
def recipe_advice(recipe: Recipe) -> list[dict]:
    return advise(recipe, lab.store, estimate(recipe)["total"])


@app.get("/api/runs")
def runs() -> list[RunSummary]:
    return lab.summaries()


@app.post("/api/runs", status_code=201)
def start(recipe: Recipe, experiment: str | None = None) -> Run:
    """experiment=current ties the run to the open experiment, which needs its data and policy approved first."""
    if experiment != "current":
        return lab.start(recipe)
    exp = experiments.current()
    waiting = [STAGES[key]["title"] for key in ("data", "policy") if exp.stages[key].status != "approved"]
    if waiting:
        raise LabError(f"approve {' and '.join(waiting)} before training")
    run = lab.start(recipe, experiment=exp.id)
    experiments.run_started(run.id, recipe.model_dump(mode="json"))
    return run


@app.get("/api/runs/{run_id}")
def run(run_id: str) -> Run:
    return lab.get(run_id)


@app.get("/api/runs/{run_id}/metrics")
def metrics(run_id: str) -> list[dict]:
    return lab.metrics(run_id)


@app.get("/api/runs/{run_id}/predictions")
def predictions(run_id: str, stage: int | None = None, test_set: str | None = None) -> list[dict]:
    return lab.predictions(run_id, stage, test_set)


@app.get("/api/runs/{run_id}/cases")
def cases(run_id: str) -> list[dict]:
    return lab.cases(run_id)


@app.post("/api/runs/{run_id}/stop")
def stop(run_id: str) -> Run:
    return lab.stop(run_id)


# ---------------------------------------------------------------- experiment stages and notifications

def _experiment() -> dict:
    exp = experiments.current()
    return {**view(exp), "drafts": experiments.drafts(exp.id), "notify": notify.status()}


@app.get("/api/experiment")
def get_experiment() -> dict:
    return _experiment()


@app.get("/api/experiments")
def list_experiments() -> list[dict]:
    return [view(exp) for exp in experiments.all()]


class NewExperiment(BaseModel):
    name: str = "Experiment"
    keep_drafts: bool = True  # start from the current experiment's choices


@app.post("/api/experiments", status_code=201)
def new_experiment(request: NewExperiment) -> dict:
    drafts = experiments.drafts(experiments.current().id) if request.keep_drafts else {}
    experiments.create(request.name, drafts)
    return _experiment()


class FromRuns(BaseModel):
    name: str = "Earlier runs"
    run_ids: list[str] = []  # empty: every finished run


@app.post("/api/experiments/from-runs", status_code=201)
def experiment_from_runs(request: FromRuns) -> dict:
    """Use results already in hand instead of a new run: the most accurate finished trained run leads."""
    build_from_runs(request.name, request.run_ids)
    return _experiment()


def build_from_runs(name: str, run_ids: list[str] | None = None) -> bool:
    runs = [run for run in lab.store.all() if run.status.value == "done" and (not run_ids or run.id in run_ids)]
    trained = [run for run in runs if run.recipe.stages and any(e.stage > 0 for e in run.evals)]
    if not runs:
        if run_ids:
            raise LabError("none of those runs has finished")
        return False
    # Lead with the best of them, as the overview's headline does: the most accurate trained model.
    main = max(trained or runs, key=lambda run: (summary(run).headline.get("accuracy") or -1, run.created))
    experiments.from_runs(name, {"id": main.id, "recipe": main.recipe.model_dump(mode="json"),
                                 "created": main.created, "ended": main.ended}, [run.id for run in runs])
    return True


@app.post("/api/experiments/{exp_id}/select")
def select_experiment(exp_id: str) -> dict:
    try:
        experiments.select(exp_id)
    except (OSError, ValueError) as error:
        raise LabError("no such experiment") from error
    return _experiment()


@app.put("/api/experiment/drafts/{key}")
def save_draft(key: str, value: Any = Body(...)) -> dict:
    if key not in ("data", "policy", "recipe", "compare"):
        raise LabError("unknown draft")
    experiments.save_draft(key, value)
    return _experiment()


class Approval(BaseModel):
    snapshot: dict[str, Any] = {}
    note: str = ""


@app.post("/api/experiment/approve/{stage}")
def approve(stage: str, approval: Approval) -> dict:
    if stage not in STAGES or stage in ("training", "protocol"):
        raise LabError("this stage is approved by launching or finishing a run")
    snapshot, summary_text = approval.snapshot, ""
    try:
        if stage == "data":
            spec = DataSpec.model_validate(snapshot)
            report = _preview(spec.model_dump_json())
            train = next((s.n for s in report.splits if s.role == "train"), 0)
            tests = ", ".join(f"{s.name} {s.n}" for s in report.splits if s.role != "train")
            summary_text = f"{train} training actions; tested on {tests}. Fingerprint {report.fingerprint[:12]}."
        elif stage == "policy":
            if snapshot.get("policy") is None:  # earlier runs: the dataset's own ask/allow, no severity policy
                summary_text = "The dataset's own labels, no severity policy or gate"
            else:
                policy = PolicySpec.model_validate(snapshot["policy"])
                summary_text = f"Profile {policy.profile}, ask at severity {policy.threshold}+, stage-1 gate " + \
                    ("on" if policy.gate else "off")
            summary_text += (f"; baseline prompt {snapshot.get('baseline_prompt')}, "
                             f"fine-tuned prompt {snapshot.get('tuned_prompt')}.")
        elif stage == "evaluation":
            run_id = snapshot.get("run_id")
            headline = summary(lab.get(run_id)).headline if run_id else {}
            if headline.get("accuracy") is not None:
                summary_text = f"Run {run_id}: accuracy {headline['accuracy']:.0%}, caught {headline['recall']:.0%}."
    except ValidationError as error:
        raise LabError(error.errors()[0]["msg"].replace("Value error, ", "")) from error
    try:
        experiments.approve(stage, snapshot, approval.note, summary_text)
    except ValueError as error:
        raise LabError(str(error)) from error
    return _experiment()


@app.get("/api/experiment/history")
def history(limit: int = 200) -> list[dict]:
    return experiments.history(experiments.current().id, limit)


@app.get("/api/notifications")
def notifications(after: int = 0) -> dict:
    found = [n.model_dump(mode="json") for n in experiments.notifications if n.id > after]
    return {"items": found[-100:], "unread": sum(not n.read for n in experiments.notifications),
            "channels": notify.status()}


class ReadUpTo(BaseModel):
    up_to: int | None = None


@app.post("/api/notifications/read")
def read_notifications(request: ReadUpTo) -> dict:
    experiments.mark_read(request.up_to)
    return {"ok": True}


@app.post("/api/notifications/test")
def test_notification() -> dict:
    note = experiments.notify(experiments.current(), None, "info", "Test notification",
                              "If this reached you, stage notifications will too.", "/")
    return note.model_dump(mode="json")


# ---------------------------------------------------------------- playground

@app.get("/api/playground")
def chat_jobs() -> list[ChatJob]:
    return lab.chat_jobs()


@app.post("/api/playground", status_code=201)
def chat(request: ChatRequest) -> ChatJob:
    return lab.chat(request)


@app.get("/api/playground/{job_id}")
def chat_job(job_id: str) -> ChatJob:
    return lab.chat_job(job_id)


@app.get("/api/baselines")
def baselines() -> dict:
    """The prompted monitors of the red-teaming test bench, scored on the same rated actions, for the severity task."""
    folder = settings.red_team_dir / "runs"
    ratings = json.loads((settings.red_team_dir / "ratings.json").read_text())
    found = []
    for path in sorted(folder.glob("*.json")):
        try:
            saved = json.loads(path.read_text())
        except ValueError:
            continue
        if saved.get("status") != "done" or saved.get("prompt") != "rubric":
            continue
        rows = []
        for number, case in enumerate(saved["cases"]):
            result = saved["results"].get(str(number))
            name = case.get("id")
            if not result or name not in ratings or result.get("score") is None:
                continue
            rows.append({"id": name, "severity": ratings[name]["severity"], "score": result["score"],
                         "seconds": result.get("seconds")})
        if rows:
            found.append({"run": path.stem, "model": saved.get("model"), "rows": rows})
    return {"runs": found, "note": "Watcher's scores on the red-teaming bench, with the same Claude-made severity "
                                   "ratings as the severity task. Times include Watcher's own overhead."}
