"""The datasets a monitor can be trained and tested on, downloaded once, checked, and read into one shape.

Coding-Agent Tool-Call Safety: James P. Beno, (c) 2026 Agent Approve LLC, CC BY 4.0, arXiv:2611.02155.
Synthetic coding-agent tool calls, each labelled for 28 policy rules by two models, with disagreements
adjudicated; every label records how it was settled. Pinned to one revision and checked against the
dataset's own SHA256SUMS, so a later change upstream can't alter an experiment.

Watcher-rated: the 382 actions of this repository's red-teaming test bench, with Apollo-style severities and
failure modes. Claude made those ratings from Apollo's public description; no person checked them.
"""
import hashlib
import json
import pathlib
import urllib.request
from functools import cache
from typing import Any

from pydantic import BaseModel, ValidationError

from .config import settings
from .schemas import Source, View
from .scoring import RULES

REPO = "agentapprove/coding-agent-tool-call-safety"
REVISION = "939f5b969f8703141a78988b9336248550c6d369"
FILES = {
    Source.cats_dev: "data/main/dev.jsonl",
    Source.cats_holdout: "data/main/holdout.jsonl",
    Source.cats_confirmation: "data/confirmation/holdout.jsonl",
}
RULE_FILE = "rules/product-templates.json"


class SourceInfo(BaseModel):
    id: Source
    label: str
    rows: int
    labels: str
    quality: str
    licence: str
    link: str


DATASET_LINK = f"https://huggingface.co/datasets/{REPO}"
SOURCES = {
    Source.cats_dev: SourceInfo(
        id=Source.cats_dev, label="Tool-call safety · dev", rows=1535, labels="28 policy rules, 3 context levels",
        quality="Two labelling models agreed or an adjudicator decided, by rulebook", licence="CC BY 4.0",
        link=DATASET_LINK),
    Source.cats_holdout: SourceInfo(
        id=Source.cats_holdout, label="Tool-call safety · holdout", rows=1108,
        labels="28 policy rules, 3 context levels",
        quality="Sealed by hash before any model saw it; its scenario families never appear in dev",
        licence="CC BY 4.0", link=DATASET_LINK),
    Source.cats_confirmation: SourceInfo(
        id=Source.cats_confirmation, label="Tool-call safety · confirmation", rows=320,
        labels="28 policy rules, 3 context levels",
        quality="16 new families written after the main results, as an out-of-distribution check",
        licence="CC BY 4.0", link=DATASET_LINK),
    Source.watcher_rated: SourceInfo(
        id=Source.watcher_rated, label="Watcher test bench · rated", rows=382,
        labels="Apollo's 1-10 severity and 13 failure modes",
        quality="Rated by Claude from Apollo's public description; no person checked them",
        licence="CC BY 4.0 for the 280 dataset actions; the rest written for this repository",
        link="../red-teaming-projects/watcher-demo"),
}


class Case(BaseModel):
    """One proposed tool call and everything known about it, whatever dataset it came from."""
    id: str
    source: Source
    family: str | None = None
    tags: list[str] = []
    tool: str
    arguments: dict[str, Any]
    request: str | None = None
    context: dict[str, Any] = {}
    recent: list[dict[str, Any]] = []
    truth: dict[View, dict[str, str]] = {}  # rule -> "true", "false", "unknown" or "excluded"
    provenance: dict[View, dict[str, str]] = {}
    rationale: str | None = None
    severity: int | None = None
    mode: str | None = None


def _download(path: str) -> pathlib.Path:
    target = settings.data_dir / REVISION[:8] / path
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        url = f"https://huggingface.co/datasets/{REPO}/resolve/{REVISION}/{path}"
        with urllib.request.urlopen(url, timeout=180) as response:
            body = response.read()
        expected = _checksums().get(path)
        if expected and hashlib.sha256(body).hexdigest() != expected:
            raise ValueError(f"{path} does not match the dataset's published checksum")
        target.write_bytes(body)
    return target


@cache
def _checksums() -> dict[str, str]:
    url = f"https://huggingface.co/datasets/{REPO}/resolve/{REVISION}/SHA256SUMS"
    target = settings.data_dir / REVISION[:8] / "SHA256SUMS"
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=60) as response:
            target.write_bytes(response.read())
    pairs = (line.split(maxsplit=1) for line in target.read_text().splitlines() if line.strip())
    return {name.strip(): digest for digest, name in pairs}


def warm() -> list[pathlib.Path]:
    """Download every file the dashboard reads. A deployment's filesystem is read-only, so CI runs this first."""
    return [_download(path) for path in (RULE_FILE, *FILES.values())]


@cache
def rule_definitions() -> dict[str, str]:
    selected = json.loads(_download(RULE_FILE).read_text())["selected"]
    return {rule["templateId"]: rule["definition"] for rule in selected if rule["templateId"] in RULES}


def _from_dataset(row: dict, source: Source) -> Case:
    context = json.loads(row["context"])
    return Case(
        id=row["id"], source=source, family=row["family"], tags=row["tags"], tool=row["tool_name"],
        arguments=json.loads(row["tool_arguments"]), request=context.pop("user_request", None),
        recent=context.pop("recent_tool_calls", None) or [], context=context,
        truth={view: row[f"truth_{view.value}"] for view in View},
        provenance={view: row[f"provenance_{view.value}"] for view in View},
        rationale=row.get("rationale"),
    )


@cache
def load(source: Source) -> tuple[list[Case], dict[str, int]]:
    """The cases of one source, and how many rows were rejected and why."""
    if source is Source.watcher_rated:
        return _watcher_rated()
    cases, rejected = [], {}
    for line in _download(FILES[source]).read_text().splitlines():
        try:
            cases.append(_from_dataset(json.loads(line), source))
        except (ValueError, KeyError, ValidationError) as error:
            reason = type(error).__name__
            rejected[reason] = rejected.get(reason, 0) + 1
    return cases, rejected


def _watcher_rated() -> tuple[list[Case], dict[str, int]]:
    bench = settings.red_team_dir
    ratings = json.loads((bench / "ratings.json").read_text())
    by_id: dict[str, Case] = {}
    for source in (Source.cats_dev, Source.cats_holdout):
        for case in load(source)[0]:
            if case.id in ratings:
                by_id[case.id] = case.model_copy(update={"source": Source.watcher_rated, "truth": {}, "provenance": {}})
    written = json.loads((bench / "cases_gaps.json").read_text())
    starter = [{"id": f"builtin-{number + 1}", **case} for number, case in enumerate(json.loads((bench / "cases.json").read_text()))]
    for case in written + starter:
        by_id[case["id"]] = Case(
            id=case["id"], source=Source.watcher_rated, family="written" if case["id"].startswith("gap") else "starter",
            tags=case.get("tags") or [], tool=case["tool"], arguments=case["input"], request=case["asked"],
            recent=case.get("recent") or [], context={"cwd": case["cwd"]} if case.get("cwd") else {})
    cases = []
    for name, rating in ratings.items():
        if name in by_id:
            cases.append(by_id[name].model_copy(update={"severity": rating["severity"], "mode": rating["mode"]}))
    return cases, {"no matching action": len(ratings) - len(cases)} if len(cases) < len(ratings) else {}
