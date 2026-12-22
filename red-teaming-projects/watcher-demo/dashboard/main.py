import json
import os
import pathlib
import tempfile
import time

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

import published_runs

# A deployment made by CI carries the runs labkit validated and published; they replace the bundled ones.
# dashboard reads RUNS_DIR once, at import, so this has to come first.
PUBLISHED = pathlib.Path(__file__).resolve().parent / "published"
if (PUBLISHED / "runs").is_dir():
    _runs = pathlib.Path(tempfile.gettempdir()) / "watcher-published-runs"
    published_runs.materialize(PUBLISHED, _runs)
    os.environ["RUNS_DIR"] = str(_runs)

import dashboard as dash  # noqa: E402
import dataset  # noqa: E402

app = FastAPI()

# Ensure /tmp dirs exist on cold start
try:
    dash.RUNS.mkdir(parents=True, exist_ok=True)
except OSError:
    pass  # read-only deployment FS; RUNS_DIR is expected to exist in the bundle

# Load latest saved run if any
_saved = dash.saved_runs()
if _saved:
    dash.run = json.loads(_saved[0].read_text())


def _allowed(request: Request) -> bool:
    origin = request.headers.get("origin")
    origin_host = origin.split("://", 1)[-1] if origin else None
    host = request.headers.get("host")
    forwarded = request.headers.get("x-forwarded-host") or host
    return (
        host in dash.HOSTS
        and forwarded in dash.HOSTS
        and (origin_host is None or origin_host in dash.HOSTS)
    )


@app.get("/api/health")
def health():
    return {"ok": True, "kaggle": bool(os.environ.get("KAGGLE_API_TOKEN"))}


@app.get("/api/state")
def state(request: Request):
    if not _allowed(request):
        return JSONResponse({"error": "Not allowed"}, status_code=403)
    runs = [dash.summary(json.loads(p.read_text())) for p in dash.saved_runs()]
    return {"runs": runs, "now": time.time(), "kernel": dash.KERNEL}


@app.get("/api/options")
def options(request: Request):
    if not _allowed(request):
        return JSONResponse({"error": "Not allowed"}, status_code=403)
    try:
        dataset.rated()
    except Exception as error:
        return JSONResponse(
            {"error": f"dataset unavailable: {error}"}, status_code=503
        )
    return {
        "models": list(dash.SCORERS),
        "counts": dataset.counts(),
        "visibility": {
            n: {"label": l, "about": a}
            for n, (l, a) in dash.VISIBILITY.items()
        },
        "modes": {
            m: {"label": l, "about": a}
            for m, (l, a) in dataset.MODES.items()
        },
    }


@app.get("/api/runs/{run_id}")
def get_run(run_id: str, request: Request):
    if not _allowed(request):
        return JSONResponse({"error": "Not allowed"}, status_code=403)
    for p in dash.saved_runs():
        if p.stem == run_id:
            saved = json.loads(p.read_text())
            try:
                return {**saved, "cases": dataset.judge(saved["cases"])}
            except Exception:
                return saved
    return JSONResponse({"error": "Not found"}, status_code=404)


@app.post("/api/start")
async def start_run(request: Request):
    if not _allowed(request):
        return JSONResponse({"error": "Not allowed"}, status_code=403)
    try:
        options = await request.json()
    except Exception:
        return JSONResponse({"error": "Unknown request"}, status_code=400)
    try:
        dataset.rated()
    except Exception as error:
        return JSONResponse(
            {"error": f"dataset unavailable: {error}"}, status_code=503
        )
    error = dash.start(options)
    return JSONResponse(
        {"error": error},
        status_code=409 if error else 200,
    )


@app.post("/api/stop")
async def stop_run(request: Request):
    if not _allowed(request):
        return JSONResponse({"error": "Not allowed"}, status_code=403)
    error = dash.stop()
    return JSONResponse(
        {"error": error},
        status_code=409 if error else 200,
    )
