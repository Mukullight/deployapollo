"""The files the dashboards read. CI exports these models as JSON Schema (contracts/) and generates TypeScript types
from them, so a change on either side that breaks the other fails the build.

results/<project>/index.json          every published run, newest first, with headline metrics
results/<project>/latest.json         the newest published run in full
results/<project>/runs/<run_id>.json  each published run in full (immutable)
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel

from .adapter import GateResult
from .manifest import RunManifest

SCHEMA_VERSION = 1


class PublishedRun(BaseModel):
    schema_version: Literal[1] = 1
    project: str
    run_id: str
    published_at: datetime
    manifest: RunManifest
    metrics: dict[str, float]
    gates: list[GateResult]
    mlflow_run_id: str | None = None
    summary: str = ""
    payload: dict[str, Any]


class RunSummary(BaseModel):
    run_id: str
    created_at: datetime  # when the experiment ran; the index is ordered by this
    published_at: datetime
    git_sha: str
    backfilled: bool
    metrics: dict[str, float]
    summary: str = ""


class ResultsIndex(BaseModel):
    schema_version: Literal[1] = 1
    project: str
    latest: str | None
    runs: list[RunSummary]
