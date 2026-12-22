"""Serve the runs labkit published (results/monitor-lab, vendored into published/ at deploy time).

A deployment's filesystem is read-only, so the payloads are unpacked once into the run-folder layout that Store
reads (<id>/run.json, metrics.jsonl, predictions.jsonl) under a writable directory.

A run's data.json (its test actions, for /cases and the playground) is not published: it is rebuilt from the pinned
dataset (downloaded into data/ before deploying, see sources.warm) and used only if its fingerprint matches the one
the run recorded. Dataset rows therefore never enter git.
"""

from __future__ import annotations

import json
import logging
import pathlib

from .pipeline import prepare
from .schemas import Run

log = logging.getLogger(__name__)


def materialize(published: pathlib.Path, target: pathlib.Path) -> list[str]:
    """Unpack every published run under target and return their ids. Payloads are validated against Run."""
    (target / "playground").mkdir(parents=True, exist_ok=True)
    ids = []
    for path in sorted((published / "runs").glob("*.json")):
        payload = json.loads(path.read_text())["payload"]
        run = Run.model_validate(payload["run"])
        folder = target / run.id
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "run.json").write_text(run.model_dump_json())
        for name in ("metrics", "predictions"):
            (folder / f"{name}.jsonl").write_text("".join(json.dumps(row) + "\n" for row in payload[name]))
        _rebuild_data(run, folder)
        ids.append(run.id)
    return ids


def _rebuild_data(run: Run, folder: pathlib.Path) -> None:
    """Write the run's data.json if the dataset is at hand and reproduces it exactly; otherwise /cases is empty."""
    try:
        prepared, report = prepare(run.recipe.data)
    except Exception:  # dataset not downloaded: serve the run without its test actions rather than fail to start
        log.warning("run %s: dataset unavailable, serving it without test actions", run.id, exc_info=True)
        return
    if run.data is not None and report.fingerprint != run.data.fingerprint:
        log.warning("run %s: rebuilt data does not match the run's fingerprint; not serving it", run.id)
        return
    (folder / "data.json").write_text(prepared.model_dump_json())
