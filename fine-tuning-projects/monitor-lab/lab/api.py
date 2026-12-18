"""The lab's API. The web page (web/) is what you open; it reaches this through Next.js on the same origin.

Run with:  uvicorn lab.api:app --host 127.0.0.1 --port 8501   (start.sh does this)
"""
import os
import functools
import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from . import kaggle_client
from .catalog import catalog
from .config import settings
from .pipeline import prepare
from .runs import Lab, LabError, Store, estimate
from .schemas import ChatJob, ChatRequest, DataReport, DataSpec, Recipe, Run, RunSummary

lab = Lab(Store(settings.runs_dir))


@asynccontextmanager
async def lifespan(_: FastAPI):
    lab.resume()
    yield


app = FastAPI(title="Monitor lab", lifespan=lifespan)
ALLOWED_HOSTS = {f"{name}:{port}" for name in ("localhost", "127.0.0.1") for port in (settings.api_port, settings.web_port)}


@app.middleware("http")
async def same_origin_only(request: Request, call_next):
    """Refuse other websites, so none of them can start jobs on the Kaggle account."""
    origin = request.headers.get("origin")
    host = request.headers.get("x-forwarded-host") or request.headers.get("host")
    if host not in ALLOWED_HOSTS or (origin and origin.split("://", 1)[-1] not in ALLOWED_HOSTS):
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
    return {"ok": True}


@app.get("/api/catalog")
def get_catalog() -> dict:
    return catalog()


@app.post("/api/data/preview")
async def preview(spec: DataSpec) -> DataReport:
    return await run_in_threadpool(_preview, spec.model_dump_json())


@app.post("/api/recipes/check")
def check(recipe: Recipe) -> Estimate:
    """Validation happens as the body is read; a mistake comes back as a 422 naming the field."""
    return Estimate(minutes=estimate(recipe))


@app.get("/api/runs")
def runs() -> list[RunSummary]:
    return lab.summaries()


@app.post("/api/runs", status_code=201)
def start(recipe: Recipe) -> Run:
    return lab.start(recipe)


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


_EXTRA_HOSTS = {
    h.strip()
    for h in os.environ.get("ALLOWED_HOSTS", "").split(",")
    if h.strip()
}
_EXTRA_ORIGINS = {
    o.strip()
    for o in os.environ.get("ALLOWED_ORIGINS", "").split(",")
    if o.strip()
}

ALLOWED_HOSTS = {
    f"{name}:{port}"
    for name in ("localhost", "127.0.0.1")
    for port in (settings.api_port, settings.web_port)
} | _EXTRA_HOSTS

ALLOWED_ORIGINS = ALLOWED_HOSTS | _EXTRA_ORIGINS


@app.middleware("http")
async def same_origin_only(request: Request, call_next):
    origin = request.headers.get("origin")
    host = request.headers.get("x-forwarded-host") or request.headers.get("host")
    origin_host = origin.split("://", 1)[-1] if origin else None

    if host not in ALLOWED_HOSTS or (
        origin_host and origin_host not in ALLOWED_ORIGINS
    ):
        return JSONResponse(
            {"detail": "only this dashboard may call its API"},
            status_code=403,
        )

    return await call_next(request)