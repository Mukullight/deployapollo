"""Deployment entrypoint. Locally, start.sh runs `uvicorn arena.api:app`, which reads ../../results/ directly."""

import os
import pathlib

HERE = pathlib.Path(__file__).resolve().parent

# A deployment made by CI carries the pinned dataset (downloaded and checked in CI) in data/; use it rather than
# downloading on every cold start. arena.config reads DATA_DIR once, at import, so this comes first.
if (HERE / "data").is_dir() and any((HERE / "data").rglob("*.jsonl")):
    os.environ["DATA_DIR"] = str(HERE / "data")

from arena.api import app  # noqa: E402

__all__ = ["app"]
