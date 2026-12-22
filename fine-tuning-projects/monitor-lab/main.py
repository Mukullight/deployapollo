"""Deployment entrypoint. Locally, start.sh runs `uvicorn lab.api:app` against ./runs instead."""

import os
import pathlib
import tempfile

PUBLISHED = pathlib.Path(__file__).resolve().parent / "published"

# On a deployment, show the runs labkit validated and published, unless RUNS_DIR is set explicitly.
if (PUBLISHED / "runs").is_dir() and "RUNS_DIR" not in os.environ:
    runs_dir = pathlib.Path(tempfile.gettempdir()) / "monitor-lab-runs"
    os.environ["RUNS_DIR"] = str(runs_dir)  # before any lab import: lab.config reads it once, at import

    from lab.published import materialize

    materialize(PUBLISHED, runs_dir)

from lab.api import app  # noqa: E402

__all__ = ["app"]
