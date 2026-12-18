"""The cascade's API. The web page (web/) is what you open; it reaches this through Next.js on the same origin.

Run with:  uvicorn cascade.api:app --host 127.0.0.1 --port 8601   (start.sh does this)
"""
import os
import functools
import threading
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import detectors, insights, kaggle_client, policy, prompts
from .bench import bench
from .catalog import BY_ID, OTHER, applies, catalog
from .config import kaggle_ready, settings
from .runs import Lab, LabError, Store, estimate, to_record
from .schemas import InspectRequest, Policy, Run, RunConfig, RunSummary, SimulateRequest
from .sources import SOURCES, LANGUAGE_ALIASES

lab = Lab(Store(settings.runs_dir))


@asynccontextmanager
async def lifespan(_: FastAPI):
    lab.resume()
    threading.Thread(target=_warm, daemon=True).start()  # load the data and score tier 1 before the first visit
    yield


def _warm() -> None:
    try:
        bench.tier1()
        insights.fired.get()  # which patterns match each sample, for the monitor-tuning page
    except Exception:  # noqa: BLE001 - the first request will show the error instead
        pass


app = FastAPI(title="Security cascade", lifespan=lifespan)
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


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "kaggle": kaggle_ready(), "detector_version": detectors.DETECTOR_VERSION}


@app.get("/api/catalog")
def get_catalog() -> dict:
    return {**catalog(), "monitors": detectors.describe(), "sources": [s.model_dump() for s in SOURCES.values()],
            "defaults": {"policy": Policy().model_dump(), "run": RunConfig().model_dump()},
            "gpu_price_per_hour": settings.gpu_price_per_hour, "kaggle": kaggle_ready(), "other": OTHER}


# ------------------------------------------------------------------ data

@app.get("/api/data/summary")
async def data_summary(threshold: float = Query(0.3, ge=0, le=1)) -> dict:
    return await run_in_threadpool(bench.summary, threshold)


def _flags(scores: dict[str, float], threshold: float) -> list[str]:
    return [c for c, s in sorted(scores.items(), key=lambda kv: -kv[1]) if s >= threshold]


@app.get("/api/data/samples")
def samples(source: str | None = None, target: str | None = None, version: str | None = None,
            language: str | None = None, split: str | None = None,
            flag: Literal["any", "none", "target", "missed"] | None = None, q: str | None = None,
            flagged: str | None = None, unflagged: str | None = None, signal: str | None = None,
            threshold: float = Query(0.3, ge=0, le=1), offset: int = Query(0, ge=0),
            limit: int = Query(50, ge=1, le=200)) -> dict:
    """flagged / unflagged: only samples tier 1 does / does not flag for this category. signal: only samples where one tier-1 pattern matches,
    written category:kind:index as the monitor-tuning page lists them."""
    tier1 = bench.tier1()
    matching = None
    if signal:
        try:
            category, kind, index = signal.split(":")
            matching = insights.signal_matches(list(tier1), category, kind, int(index))
        except ValueError:
            raise LabError("signal must look like category:signal:0") from None
    rows = []
    for s in bench.samples([source] if source in SOURCES else None):
        if (target and s.target != target) or (version and s.version != version) or \
                (language and s.language != language) or (split and s.split != split):
            continue
        if matching is not None and s.id not in matching:
            continue
        flags = _flags(tier1[s.id]["scores"], threshold)
        if flag == "any" and not flags or flag == "none" and flags or \
                flag == "target" and s.target not in flags or flag == "missed" and (not s.vulnerable or flags):
            continue
        if flagged and flagged not in flags or unflagged and unflagged in flags:
            continue
        if q and q.lower() not in (s.code + " " + s.id + " " + s.cwe + " " + s.task).lower():
            continue
        rows.append({"id": s.id, "source": s.source, "language": s.language, "version": s.version,
                     "vulnerable": s.vulnerable, "target": s.target, "cwe": s.cwe, "cwe_name": s.cwe_name,
                     "split": s.split, "lines": s.code.count("\n") + 1, "flags": flags[:5],
                     "top": round(max(tier1[s.id]["scores"].values(), default=0), 3)})
    return {"total": len(rows), "rows": rows[offset:offset + limit]}


@app.get("/api/data/samples/{sample_id}")
def sample(sample_id: str, run_id: str | None = None) -> dict:
    found = bench.sample(sample_id)
    if found is None:
        raise LabError("no such sample")
    tier1 = bench.tier1()[sample_id]
    partner = next((s.id for s in bench.samples([found.source]) if s.pair == found.pair and s.id != sample_id), None)
    answers = None
    if run_id:
        t2, t3 = lab.answers(run_id)
        if sample_id in t2 or sample_id in t3:
            answers = {"t2": t2.get(sample_id, {}), "t3": t3.get(sample_id)}
    return {**found.model_dump(), "tier1": tier1, "partner": partner, "answers": answers}


class PromptRequest(BaseModel):
    sample_id: str | None = None
    code: str | None = Field(None, max_length=60000)
    language: str | None = None
    category: str
    max_code_chars: int = Field(6000, ge=1000, le=20000)


@app.post("/api/prompts")
def prompt_preview(request: PromptRequest) -> dict:
    """What tier 2 and tier 3 would be asked about one sample or a piece of pasted code."""
    if request.category not in BY_ID:
        raise LabError("unknown category")
    if request.sample_id:
        found = bench.sample(request.sample_id)
        if found is None:
            raise LabError("no such sample")
        code, language, task = found.code, found.language, found.task
        result = bench.tier1()[found.id]
    else:
        code, language, task = request.code or "", _language(request.language or "python"), ""
        result = detectors.scan(code, language)
    hints = {c: rows for c, rows in result["hits"].items() if result["scores"].get(c, 0) >= 0.15}
    return {"tier2": prompts.tier2_messages(language, code, request.category, result["hits"].get(request.category, []),
                                            request.max_code_chars),
            "tier3": prompts.tier3_messages(language, code, task, hints, result["scores"], request.max_code_chars)}


def _language(value: str) -> str:
    value = value.strip().lower()
    return LANGUAGE_ALIASES.get(value, value)


@app.post("/api/inspect")
def inspect(request: InspectRequest) -> dict:
    """Tier 1 on pasted code, live, and which categories the policy would send to tier 2."""
    language = _language(request.language)
    result = detectors.scan(request.code, language)
    send = [c for c, s in sorted(result["scores"].items(), key=lambda kv: -kv[1]) if s >= request.policy.t1_for(c)]
    send += [c for c in request.policy.always_tier2 if c not in send and applies(c, language)]
    return {**result, "language": language, "to_tier2": send,
            "not_applicable": [c for c in BY_ID if not applies(c, language)]}


# ------------------------------------------------------------------ tier 1 in depth

def _sources(sources: list[str] | None) -> list[str] | None:
    chosen = [s for s in sources or [] if s in SOURCES]
    return chosen or None


@app.get("/api/tier1/curves")
async def tier1_curves(sources: list[str] | None = Query(None), split: Literal["tune", "test", "both"] = "both") -> dict:
    return await run_in_threadpool(insights.curves, _sources(sources), split)


@app.get("/api/tier1/signals")
async def tier1_signals(category: str, sources: list[str] | None = Query(None),
                        split: Literal["tune", "test", "both"] = "both") -> dict:
    if category not in BY_ID:
        raise LabError("unknown category")
    return await run_in_threadpool(insights.signals, category, _sources(sources), split)


@app.get("/api/tier1/confusion")
async def tier1_confusion(sources: list[str] | None = Query(None), split: Literal["tune", "test", "both"] = "both",
                          threshold: float = Query(0.3, ge=0, le=1)) -> dict:
    return await run_in_threadpool(insights.confusion, _sources(sources), split, threshold)


# ------------------------------------------------------------------ the cascade

def _records(run_id: str | None, source_ids: list[str], split: str) -> list[policy.Record]:
    if run_id:
        found = lab.records(run_id)
    else:
        tier1 = bench.tier1()
        found = [to_record(s, tier1[s.id], {}, None) for s in bench.samples(source_ids)]
    return [r for r in found if split == "both" or r.split == split]


@app.post("/api/simulate")
async def simulate(request: SimulateRequest) -> dict:
    def work() -> dict:
        records = _records(request.run_id, request.sources, request.split)
        if not records:
            raise LabError("no samples to replay: the run has no answers yet, or the filters leave nothing")
        return policy.simulate(records, request.policy, request.gpu_price_per_hour)
    return await run_in_threadpool(work)


@app.post("/api/alerts")
async def alerts(request: SimulateRequest) -> dict:
    """Every sample's outcome under the policy, for the alert queue."""
    def work() -> dict:
        records = _records(request.run_id, request.sources, request.split)
        if not records:
            raise LabError("no samples to replay: the run has no answers yet, or the filters leave nothing")
        return insights.decisions(records, request.policy)
    return await run_in_threadpool(work)


class FrontierRequest(BaseModel):
    run_id: str | None = None
    sources: list[str] = Field(default_factory=lambda: list(SOURCES))
    split: Literal["tune", "test", "both"] = "both"
    gpu_price_per_hour: float = Field(0.35, ge=0, le=100)


@functools.lru_cache(maxsize=16)
def _frontier(key: str, run_id: str | None, sources: tuple[str, ...], split: str, price: float) -> list[dict]:
    del key  # only part of the cache key: the number of answers, so new answers give a new frontier
    return policy.frontier(_records(run_id, list(sources), split), price)


@app.post("/api/frontier")
async def frontier(request: FrontierRequest) -> list[dict]:
    size = len(lab.store.lines(request.run_id, "t2.jsonl")) + len(lab.store.lines(request.run_id, "t3.jsonl")) \
        if request.run_id else 0
    return await run_in_threadpool(_frontier, f"{size}", request.run_id, tuple(request.sources), request.split,
                                   request.gpu_price_per_hour)


# ------------------------------------------------------------------ runs

@app.post("/api/runs/check")
async def check(config: RunConfig) -> dict:
    """Validation happens as the body is read; a mistake comes back as a 422 naming the field."""
    return await run_in_threadpool(estimate, config)


@app.get("/api/runs")
def runs() -> list[RunSummary]:
    return lab.summaries()


@app.post("/api/runs", status_code=201)
def start(config: RunConfig) -> Run:
    return lab.start(config)


@app.get("/api/runs/{run_id}")
def run(run_id: str) -> Run:
    return lab.get(run_id)


@app.get("/api/runs/{run_id}/trace")
def trace(run_id: str) -> list[dict]:
    lab.get(run_id)
    return lab.trace(run_id)


@app.post("/api/runs/{run_id}/stop")
def stop(run_id: str) -> Run:
    return lab.stop(run_id)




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