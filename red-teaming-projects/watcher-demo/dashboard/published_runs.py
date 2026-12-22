"""Serve the runs labkit published (results/watcher-test-bench, vendored into published/ at deploy time).

Each payload is the run's own JSON, so it is written as <id>.json into a writable folder that RUNS_DIR then points
at; a deployment's filesystem is read-only.
"""

from __future__ import annotations

import json
import pathlib


def materialize(published: pathlib.Path, target: pathlib.Path) -> list[str]:
    target.mkdir(parents=True, exist_ok=True)
    ids = []
    for path in sorted((published / "runs").glob("*.json")):
        run = json.loads(path.read_text())["payload"]
        if not isinstance(run.get("id"), str) or "/" in run["id"] or not run.get("cases"):
            raise ValueError(f"{path.name}: not a Watcher run")
        (target / f"{run['id']}.json").write_text(json.dumps(run))
        ids.append(run["id"])
    return ids
