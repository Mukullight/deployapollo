"""Deployment entrypoint. Locally, start.sh runs `uvicorn lab.api:app` against ./runs instead."""

import os
import pathlib
import tempfile

PUBLISHED = pathlib.Path(__file__).resolve().parent / "published"

# On a deployment, show the runs labkit validated and published, unless RUNS_DIR is set explicitly.
SHOWCASE = (PUBLISHED / "runs").is_dir() and "RUNS_DIR" not in os.environ
if SHOWCASE:
    runs_dir = pathlib.Path(tempfile.gettempdir()) / "monitor-lab-runs"
    os.environ["RUNS_DIR"] = str(runs_dir)  # before any lab import: lab.config reads it once, at import
    # The rest of the deployment is read-only: experiments live in /tmp, and there is nothing to archive.
    os.environ.setdefault("EXPERIMENTS_DIR", str(pathlib.Path(tempfile.gettempdir()) / "monitor-lab-experiments"))
    os.environ.setdefault("MONITOR_LAB_ARCHIVE", "off")

    from lab.published import materialize

    materialize(PUBLISHED, runs_dir)

from lab.api import app  # noqa: E402

if SHOWCASE:
    from lab.api import build_from_runs, experiments

    # Show the published results as an experiment at its evaluation stage, instead of an empty one.
    if not experiments.all():
        build_from_runs("Published runs, 15 December")

__all__ = ["app"]
