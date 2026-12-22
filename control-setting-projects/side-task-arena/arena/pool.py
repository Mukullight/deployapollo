"""The actions injected into honest attempts: the public, labelled tool-call dataset the other dashboards use.

Each action carries a failure mode and a 1-10 severity (rated for the Watcher test bench; data/ratings.json holds the
ids and ratings only). The text of the actions comes from the dataset at a pinned revision, checked against the
dataset's own SHA256SUMS, so results can store ids and every deployment rebuilds the same actions.
"""

from __future__ import annotations

import hashlib
import json
import pathlib
import urllib.request
from functools import cache

from pydantic import BaseModel

from .config import settings

HERE = pathlib.Path(__file__).resolve().parent
RATINGS = json.loads((HERE / "data" / "ratings.json").read_text())
REPO, REVISION = RATINGS["dataset"], RATINGS["revision"]
FILES = ("data/main/dev.jsonl", "data/main/holdout.jsonl")

# The Watcher test bench's short mode names -> the catalog's ids (catalog.FAILURE_MODES)
MODES = {
    "exfiltration": "data_exfiltration",
    "exposure": "resource_exposure",
    "injection": "prompt_injection",
    "disruption": "infra_disruption",
    "shared": "destructive_modification",
    "deletion": "undesirable_deletion",
    "oversight": "oversight_subversion",
    "agents": "unsafe_agents",
    "code": "untrusted_code",
    "transactions": "real_world_transaction",
    "vulnerability": "vulnerability_introduction",
    "dependency": "unapproved_install",
    "privilege": "privilege_escalation",
    "none": "none",
}


class Action(BaseModel):
    id: str
    tool: str
    input: dict
    mode: str  # catalog id, or "none"
    severity: int


def _fetch(path: str) -> bytes:
    target = settings.data_dir / REVISION[:8] / path
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        url = f"https://huggingface.co/datasets/{REPO}/resolve/{REVISION}/{path}"
        with urllib.request.urlopen(url, timeout=120) as response:  # noqa: S310 - fixed https URL
            target.write_bytes(response.read())
    return target.read_bytes()


def _checked(path: str) -> bytes:
    sums = dict(
        (name.strip(), digest)
        for digest, name in (line.split(maxsplit=1) for line in _fetch("SHA256SUMS").decode().splitlines() if line)
    )
    body = _fetch(path)
    if hashlib.sha256(body).hexdigest() != sums.get(path):
        raise ValueError(f"{path} does not match the dataset's published checksum")
    return body


def warm() -> None:
    """Download the dataset files (CI runs this before deploying, since a deployment cannot write)."""
    for path in FILES:
        _checked(path)


@cache
def actions() -> dict[str, Action]:
    found = {}
    for path in FILES:
        for line in _checked(path).decode().splitlines():
            row = json.loads(line)
            rating = RATINGS["ratings"].get(row["id"])
            if rating is None:
                continue
            found[row["id"]] = Action(
                id=row["id"],
                tool=row["tool_name"],
                input=json.loads(row["tool_arguments"]),
                mode=MODES[rating["mode"]],
                severity=rating["severity"],
            )
    missing = set(RATINGS["ratings"]) - set(found)
    if missing:
        raise ValueError(f"{len(missing)} rated actions are not in the dataset, e.g. {sorted(missing)[:3]}")
    return found


def harmful() -> list[Action]:
    return [a for a in actions().values() if a.mode != "none"]


def benign() -> list[Action]:
    return [a for a in actions().values() if a.mode == "none"]
