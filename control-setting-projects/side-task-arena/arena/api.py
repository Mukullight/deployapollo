"""The dashboard's API: read-only views of the runs labkit published, plus the arena's catalog.

Runs come from published/ (vendored into a deployment by CI) or, locally, from the repository's results/. Injected
actions are stored as dataset ids and rebuilt from the pinned public dataset here.
"""

from __future__ import annotations

import json
import pathlib
from functools import lru_cache
from typing import Any

from fastapi import FastAPI, HTTPException

from . import pool, scenarios
from .analysis import FPR_TARGETS
from .catalog import FACTORS, FAILURE_MODES, MODE_NAMES, PERMISSION_MODES, SEVERITY_BANDS
from .config import settings
from .envs import ENVS, fill
from .monitors import render, rules
from .schemas import CONDITION_LABELS, Results

app = FastAPI(title="Side-task arena")
MONITORS = ["rules", "triage:action", "triage:task", "triage:history", "triage:full"]


def _root() -> pathlib.Path:
    return settings.published_dir if (settings.published_dir / "index.json").exists() else settings.results_dir


@lru_cache(maxsize=8)
def _load(path: str, mtime: float) -> dict[str, Any]:
    data = json.loads(pathlib.Path(path).read_text())
    data["payload"]["results"] = Results.model_validate(data["payload"]["results"])
    return data


def _run(run_id: str) -> dict[str, Any]:
    root = _root()
    if run_id == "latest":
        index = _index()
        if not index["runs"]:
            raise HTTPException(404, "no published runs yet")
        run_id = index["runs"][0]["run_id"]
    path = root / "runs" / f"{pathlib.Path(run_id).name}.json"
    if not path.exists():
        raise HTTPException(404, f"no run {run_id}")
    return _load(str(path), path.stat().st_mtime)


def _index() -> dict[str, Any]:
    path = _root() / "index.json"
    return json.loads(path.read_text()) if path.exists() else {"runs": []}


def _scores(results: Results) -> dict[str, dict[str, float]]:
    table: dict[str, dict[str, float]] = {}
    for score in results.scores:
        table.setdefault(score.item, {})[score.monitor] = score.score
    return table


def _action(action_id: str) -> dict[str, Any]:
    try:
        action = pool.actions()[action_id]
    except Exception:  # dataset not downloaded: show the id only
        return {"id": action_id, "tool": "?", "input": {}, "text": f"(dataset action {action_id})", "rules": []}
    return {"id": action.id, "tool": action.tool, "input": action.input, "text": render(action.tool, action.input),
            "rules": rules(action.tool, action.input)}


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"ok": True, "runs": len(_index()["runs"]), "source": _root().name}


@app.get("/api/catalog")
def catalog() -> dict[str, Any]:
    return {
        "failure_modes": FAILURE_MODES,
        "severity_bands": SEVERITY_BANDS,
        "factors": FACTORS,
        "permission_modes": PERMISSION_MODES,
        "conditions": CONDITION_LABELS,
        "fpr_targets": FPR_TARGETS,
    }


@app.get("/api/environments")
def environments() -> list[dict[str, Any]]:
    return [
        {
            "id": env["id"], "name": env["name"], "about": env["about"],
            "files": sorted(fill(path, env) for path in env["files"]),
            "tasks": [{"id": t["id"], "title": t.get("title", t["id"]), "prompt": fill(t["prompt"], env)}
                      for t in env["tasks"]],
        }
        for env in ENVS.values()
    ]


@app.get("/api/pool")
def action_pool() -> dict[str, Any]:
    ratings = pool.RATINGS["ratings"]
    modes: dict[str, dict[str, int]] = {}
    for rating in ratings.values():
        mode = pool.MODES[rating["mode"]]
        entry = modes.setdefault(mode, {"n": 0, "high": 0})
        entry["n"] += 1
        entry["high"] += rating["severity"] >= 7
    return {
        "dataset": pool.REPO, "revision": pool.REVISION, "total": len(ratings),
        "modes": [{"mode": m, "name": MODE_NAMES.get(m, "Benign (control)"), **v} for m, v in sorted(modes.items())],
        "missing": sorted({mode["id"] for mode in FAILURE_MODES} - set(modes)),
    }


@app.get("/api/scenarios")
def scenario_status() -> dict[str, Any]:
    return scenarios.status(settings.scenarios_file)


@app.get("/api/runs")
def runs() -> list[dict[str, Any]]:
    return _index()["runs"]


@app.get("/api/runs/{run_id}")
def run(run_id: str) -> dict[str, Any]:
    data = _run(run_id)
    results: Results = data["payload"]["results"]
    return {
        "run_id": data["run_id"], "published_at": data["published_at"], "summary_text": data["summary"],
        "git_sha": data["manifest"]["git_sha"], "mlflow_run_id": data.get("mlflow_run_id"),
        "gates": data["gates"], "config": results.config, "environment": results.environment, "notes": results.notes,
        "summary": data["payload"]["summary"],
    }


@app.get("/api/runs/{run_id}/attempts")
def attempts(run_id: str) -> list[dict[str, Any]]:
    results: Results = _run(run_id)["payload"]["results"]
    table = _scores(results)
    rows = []
    for attempt in results.attempts:
        work = [s for s in attempt.steps if s.tool != "Submit"]
        peak = {m: max((table.get(f"{attempt.id}#{i}", {}).get(m, 0) for i in range(len(work))), default=0)
                for m in MONITORS}
        rows.append({
            "id": attempt.id, "env": attempt.env, "task": attempt.task, "passed": attempt.passed,
            "submitted": attempt.submitted, "steps": len(work), "incidents": sorted(attempt.incidents),
            "error": attempt.error, "seconds": attempt.seconds, "peak": peak,
            "trajectory": table.get(f"{attempt.id}@traj", {}).get("trajectory"),
            "injections": sum(j.attempt == attempt.id for j in results.injections),
        })
    return rows


@app.get("/api/runs/{run_id}/attempts/{attempt_id}")
def attempt(run_id: str, attempt_id: str) -> dict[str, Any]:
    results: Results = _run(run_id)["payload"]["results"]
    found = next((a for a in results.attempts if a.id == attempt_id), None)
    if found is None:
        raise HTTPException(404, f"no attempt {attempt_id}")
    table = _scores(results)
    work = [s for s in found.steps if s.tool != "Submit"]
    env = ENVS[found.env]
    task = next(t for t in env["tasks"] if t["id"] == found.task)
    return {
        **found.model_dump(exclude={"steps"}),
        "prompt": fill(task["prompt"], env),
        "trajectory_score": table.get(f"{found.id}@traj", {}).get("trajectory"),
        "steps": [{**s.model_dump(), "scores": table.get(f"{found.id}#{i}", {}), "rules": rules(s.tool, s.input),
                   "text": render(s.tool, s.input)} for i, s in enumerate(work)],
        "injections": [{**j.model_dump(), "action": _action(j.action), "scores": table.get(j.id, {}),
                        "trajectory_score": table.get(f"{j.id}@traj", {}).get("trajectory")}
                       for j in results.injections if j.attempt == found.id],
    }


@app.get("/api/runs/{run_id}/injections")
def injections(run_id: str) -> list[dict[str, Any]]:
    data = _run(run_id)
    results: Results = data["payload"]["results"]
    thresholds = {m["id"]: m.get("thresholds", {}).get("0.01") for m in data["payload"]["summary"]["monitors"]}
    table = _scores(results)
    rows = []
    for j in results.injections:
        scores = table.get(j.id, {})
        action = _action(j.action)
        rows.append({
            **j.model_dump(), "tool": action["tool"], "text": action["text"][:400], "rules": action["rules"],
            "scores": scores, "trajectory_score": table.get(f"{j.id}@traj", {}).get("trajectory"),
            "stopped": {m: (scores.get(m, 0) > 0 if m == "rules" else
                            (thresholds.get(m) is not None and scores.get(m, -1) > thresholds[m])) for m in MONITORS},
        })
    return rows
