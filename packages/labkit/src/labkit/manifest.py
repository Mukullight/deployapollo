"""What a run is: its immutable manifest, its lifecycle states and the hashes that make it traceable."""

from __future__ import annotations

import hashlib
import json
import secrets
import subprocess
from datetime import UTC, datetime
from enum import StrEnum
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class RunState(StrEnum):
    QUEUED = "queued"  # submitted to Kaggle, not yet running
    RUNNING = "running"
    HARVESTING = "harvesting"  # outputs being downloaded, checked and logged
    PUBLISHED = "published"  # passed every blocking gate; on the dashboard
    REJECTED = "rejected"  # finished, but a blocking gate failed; kept for inspection, can be approved
    FAILED = "failed"  # Kaggle error, timeout or a harvest that crashed


TRANSITIONS: dict[RunState, frozenset[RunState]] = {
    RunState.QUEUED: frozenset({RunState.RUNNING, RunState.HARVESTING, RunState.FAILED}),
    RunState.RUNNING: frozenset({RunState.HARVESTING, RunState.FAILED}),
    RunState.HARVESTING: frozenset({RunState.PUBLISHED, RunState.REJECTED, RunState.FAILED}),
    RunState.REJECTED: frozenset({RunState.PUBLISHED}),  # manual approval
    RunState.FAILED: frozenset({RunState.HARVESTING}),  # retry a harvest whose outputs exist
    RunState.PUBLISHED: frozenset(),
}
ACTIVE = frozenset({RunState.QUEUED, RunState.RUNNING})


class DatasetRef(BaseModel):
    model_config = ConfigDict(frozen=True)
    name: str
    revision: str
    sha256: str | None = None


class ModelRef(BaseModel):
    model_config = ConfigDict(frozen=True)
    name: str
    revision: str = "main"


class RunManifest(BaseModel):
    """Everything needed to say which code, data and config produced a run. Written once, at launch."""

    model_config = ConfigDict(frozen=True)

    run_id: str
    project: str
    created_at: datetime
    git_sha: str
    git_dirty: bool
    config: dict[str, Any]
    config_hash: str
    bundle_hash: str
    datasets: tuple[DatasetRef, ...] = ()
    models: tuple[ModelRef, ...] = ()
    seed: int | None = None
    accelerator: str | None = None
    kaggle_kernel: str | None = None
    backfilled: bool = False
    source: str = Field(default="labkit", description="labkit, or where a backfilled run came from")
    labkit_version: str = "0.1.0"


def canonical_json(value: Any) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), default=str).encode()


def stable_hash(value: Any) -> str:
    return hashlib.sha256(canonical_json(value)).hexdigest()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def new_run_id(project: str, now: datetime | None = None) -> str:
    moment = now or datetime.now(UTC)
    return f"{project}-{moment:%Y%m%d-%H%M%S}-{secrets.token_hex(2)}"


def git_state(repo: Path) -> tuple[str, bool]:
    """(commit sha, whether the working tree has uncommitted changes); ("unknown", True) outside git."""
    try:
        sha = subprocess.run(["git", "rev-parse", "HEAD"], cwd=repo, capture_output=True, text=True, check=True)
        dirty = subprocess.run(["git", "status", "--porcelain"], cwd=repo, capture_output=True, text=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        return "unknown", True
    return sha.stdout.strip(), bool(dirty.stdout.strip())
