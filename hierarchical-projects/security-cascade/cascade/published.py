"""Serve the runs labkit published (results/security-cascade, vendored into published/ at deploy time).

Kaggle runs are unpacked into the run-folder layout Store reads (<id>/run.json, plan.json, t2.jsonl, t3.jsonl) under
a writable directory, since a deployment's filesystem is read-only. The published tier-1 baseline is not unpacked:
the dashboard computes tier 1 itself from the same pinned data.
"""

from __future__ import annotations

import json
import pathlib

from .runs import Store
from .schemas import Run


def materialize(published: pathlib.Path, target: pathlib.Path) -> list[str]:
    store = Store(target)
    ids = []
    for path in sorted((published / "runs").glob("*.json")):
        payload = json.loads(path.read_text())["payload"]
        if payload.get("kind") != "kaggle" or not payload.get("run"):
            continue
        run = Run.model_validate(payload["run"])
        store.save(run)
        (store.folder(run.id) / "plan.json").write_text(json.dumps(payload.get("plan") or {"samples": []}))
        for tier in ("t2", "t3"):
            store.append(run.id, f"{tier}.jsonl", payload.get(tier) or [])
        ids.append(run.id)
    return ids
