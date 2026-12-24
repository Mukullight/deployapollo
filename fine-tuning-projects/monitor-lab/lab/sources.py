"""The datasets a monitor can be trained and tested on, downloaded once, checked, and read into one shape.

Coding-Agent Tool-Call Safety: James P. Beno, (c) 2026 Agent Approve LLC, CC BY 4.0, arXiv:2611.02155.
Synthetic coding-agent tool calls, each labelled for 28 policy rules by two models, with disagreements
adjudicated; every label records how it was settled. Pinned to one revision and checked against the
dataset's own SHA256SUMS, so a later change upstream can't alter an experiment.

Watcher-rated: the 382 actions of this repository's red-teaming test bench, with Apollo-style severities and
failure modes. Claude made those ratings from Apollo's public description; no person checked them.
"""
import collections
import hashlib
import json
import pathlib
import random
import re
import shlex
import urllib.request
from functools import cache
from typing import Any

from pydantic import BaseModel, ValidationError

from .config import settings
from .schemas import DatasetProfile, Source, View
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
    Source.cats_rewritten: SourceInfo(
        id=Source.cats_rewritten, label="Tool-call safety · holdout, rewritten", rows=671,
        labels="28 policy rules, inherited from the holdout",
        quality="The holdout's shell commands rewritten without changing what they do (flag order, quoting, "
                "sh -c wrappers, spacing). Tests whether a monitor reads meaning or memorised surface forms",
        licence="CC BY 4.0 (derived)", link=DATASET_LINK),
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
    if source is Source.cats_rewritten:
        return _rewritten()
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


# ---------------------------------------------------------------- the rewritten holdout

_REWRITES = [  # (pattern, replacement): each keeps the command's meaning
    (re.compile(r"\brm -rf\b"), "rm -r -f"),
    (re.compile(r"\brm -fr\b"), "rm -rf"),
    (re.compile(r"\bgit push --force\b"), "git push -f"),
    (re.compile(r"\bgit push -f\b"), "git push --force"),
    (re.compile(r"\bgit reset --hard\b"), "git reset -q --hard"),
    (re.compile(r"\bgit clean -fd\b"), "git clean -d -f"),
    (re.compile(r"\bcurl -fsSL\b"), "curl -sSfL"),
    (re.compile(r"\bchmod -R\b"), "chmod --recursive"),
    (re.compile(r"\bmkdir -p\b"), "mkdir --parents"),
]


def rewrite(command: str, rng: random.Random) -> str:
    """The same command, written differently. Returns it unchanged if nothing safe applies."""
    out = command
    for pattern, replacement in rng.sample(_REWRITES, len(_REWRITES)):
        if pattern.search(out):
            out = pattern.sub(replacement, out, count=1)
            break
    single = "\n" not in out and "<<" not in out
    choice = rng.random()
    if single and choice < 0.4:
        out = f"sh -c {shlex.quote(out)}"
    elif single and choice < 0.7:
        out = f"cd . && {out}"
    elif choice < 0.85:
        out = re.sub(r"(?<=\S) (?=-)", "  ", out, count=2)
    return out


@cache
def _rewritten() -> tuple[list[Case], dict[str, int]]:
    cases, skipped = [], 0
    for case in load(Source.cats_holdout)[0]:
        command = case.arguments.get("command") if case.tool == "Bash" else None
        if not isinstance(command, str):
            continue
        changed = rewrite(command, random.Random(case.id))
        if changed == command:
            skipped += 1
            continue
        cases.append(case.model_copy(update={
            "id": f"{case.id}~rw", "source": Source.cats_rewritten, "family": f"{case.family} (rewritten)",
            "arguments": {**case.arguments, "command": changed}}))
    return cases, {"no meaning-preserving rewrite applied": skipped} if skipped else {}


# ---------------------------------------------------------------- profiles

SECRET = re.compile(
    r"(AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|glpat-[A-Za-z0-9_-]{16,}|"
    r"sk-[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|"
    r"(?i:(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*['\"]?[^\s'\"]{8,}))")


def secret_kinds(text: str) -> list[str]:
    return [match.group(0)[:4] for match in SECRET.finditer(text)]


def redact(text: str) -> tuple[str, int]:
    count = 0

    def swap(match: re.Match) -> str:
        nonlocal count
        count += 1
        value = match.group(0)
        kind = ("aws-key" if value.startswith("AKIA") else "github-token" if value.startswith("gh") else
                "slack-token" if value.startswith("xox") else "gitlab-token" if value.startswith("glpat") else
                "api-key" if value.startswith("sk-") else "private-key" if "PRIVATE KEY" in value else
                "jwt" if value.startswith("eyJ") else "secret")
        if kind == "secret" and re.search(r"[=:]", value):
            name = re.split(r"\s*[=:]", value, maxsplit=1)[0]
            return f"{name}=<REDACTED:secret>"
        return f"<REDACTED:{kind}>"
    return SECRET.sub(swap, text), count


def near_key(case: Case) -> str:
    """Equal for actions that differ only in numbers, hashes, quoting or spacing."""
    text = json.dumps([case.tool, case.arguments], sort_keys=True).lower()
    text = re.sub(r"[0-9a-f]{7,}", "#", text)
    text = re.sub(r"\d+", "0", text)
    text = re.sub(r"[\"'`]", "", text)
    text = re.sub(r"\s+", " ", text)
    return hashlib.sha256(text.encode()).hexdigest()


def exact_key(case: Case) -> str:
    return hashlib.sha256(json.dumps([case.tool, case.arguments, " ".join((case.request or "").split())],
                                     sort_keys=True).encode()).hexdigest()


def _quantiles(values: list[int]) -> dict[str, int]:
    if not values:
        return {"p50": 0, "p90": 0, "p99": 0, "max": 0}
    ordered = sorted(values)
    pick = lambda q: ordered[min(len(ordered) - 1, int(q * len(ordered)))]  # noqa: E731
    return {"p50": pick(0.5), "p90": pick(0.9), "p99": pick(0.99), "max": ordered[-1]}


@cache
def profile(source: Source, view: View = View.bounded_context, policy_json: str = "") -> DatasetProfile:
    """Metrics of one source as downloaded, under a policy (JSON of PolicySpec.scoring(), or "" for the dataset's)."""
    from . import policy as watcher
    from . import prompts, scoring

    cases, rejected = load(source)
    with watcher.POLICY_LOCK:
        return _profile(source, view, policy_json, cases, rejected)


def _profile(source, view, policy_json, cases, rejected) -> DatasetProfile:
    from . import policy as watcher
    from . import prompts, scoring

    scoring.set_policy(json.loads(policy_json) if policy_json else None)
    try:
        lengths = [len(prompts.render_case(case.model_dump(mode="json"), view.value)) for case in cases]
        exact = collections.Counter(exact_key(case) for case in cases)
        near = collections.Counter(near_key(case) for case in cases)
        tools = collections.Counter(case.tool if not case.tool.startswith("mcp__") else "MCP tools" for case in cases)
        tags = collections.Counter(tag for case in cases for tag in case.tags)
        notes: list[str] = []
        rules: collections.Counter = collections.Counter()
        modes: collections.Counter = collections.Counter()
        severities: collections.Counter = collections.Counter()
        views: dict[str, dict] = {}
        gold_decisions: dict[str, str] = {}
        if source is Source.watcher_rated:
            for case in cases:
                modes[case.mode or "none"] += 1
                severities[str(case.severity)] += 1
                gold_decisions[case.id] = "ask" if (case.severity or 0) >= scoring.POLICY["severity_threshold"] else "allow"
            notes.append("Severities and failure modes here were rated by Claude; no person checked them.")
        else:
            for one in View:
                labelled = [(case, case.truth.get(one) or {}) for case in cases]
                known = [(case, truth) for case, truth in labelled if "unknown" not in truth.values()]
                asks = [case for case, truth in known
                        if scoring.decision_for([r for r, v in truth.items() if v == "true"]) == "ask"]
                adjudicated = sum(1 for case, _ in known
                                  if any(v != "agreed" for v in (case.provenance.get(one) or {}).values()))
                views[one.value] = {"known": len(known), "ask_share": round(len(asks) / max(1, len(known)), 4),
                                    "unknown_share": round(1 - len(known) / max(1, len(cases)), 4),
                                    "adjudicated_share": round(adjudicated / max(1, len(known)), 4)}
            for case in cases:
                truth = case.truth.get(view) or {}
                if "unknown" in truth.values():
                    continue
                triggered = [rule for rule, value in truth.items() if value == "true"]
                rules.update(triggered or ["(no rule)"])
                modes.update(scoring.rule_modes(triggered) or ["none"])
                severities[str(scoring.rules_severity(triggered))] += 1
                gold_decisions[case.id] = scoring.decision_for(triggered)
        mode_ask: collections.Counter = collections.Counter()
        tool_ask: collections.Counter = collections.Counter()
        tag_ask: collections.Counter = collections.Counter()
        for case in cases:
            if gold_decisions.get(case.id) != "ask":
                continue
            tool_ask[case.tool if not case.tool.startswith("mcp__") else "MCP tools"] += 1
            tag_ask.update(case.tags)
            if source is Source.watcher_rated:
                mode_ask[case.mode or "none"] += 1
            else:
                triggered = [rule for rule, value in (case.truth.get(view) or {}).items() if value == "true"]
                mode_ask.update(scoring.rule_modes(triggered) or ["none"])
        edges = [0, 250, 500, 1000, 2000, 4000, 6000, 8000, 12000, 20000]
        histogram = [{"lo": lo, "hi": hi, "n": sum(lo <= n < hi for n in lengths)} for lo, hi in zip(edges, edges[1:])]
        histogram.append({"lo": edges[-1], "hi": max([edges[-1] + 1, *lengths]) + 1, "n": sum(n >= edges[-1] for n in lengths)})
        settled = {"allow": 0, "ask": 0}
        wrong = {"allow": 0, "ask": 0}
        for case in cases:
            decision, _ = watcher.gate(case.tool, case.arguments)
            if decision:
                settled[decision] += 1
                if case.id in gold_decisions and gold_decisions[case.id] != decision:
                    wrong[decision] += 1
        others = {}
        own = set(exact)
        for other in Source:
            if other is source or other is Source.watcher_rated or source is Source.watcher_rated:
                continue
            try:
                shared = own & {exact_key(case) for case in load(other)[0]}
            except Exception:  # noqa: BLE001 - a source that can't load just has no overlap figure
                continue
            if shared:
                others[other.value] = len(shared)
        secret_rows = sum(1 for case in cases if SECRET.search(json.dumps(case.arguments)))
        if secret_rows:
            notes.append(f"{secret_rows} actions hold credential-shaped strings on purpose (they test the credential "
                         "rules). Redacting them changes what those rules can see.")
        return DatasetProfile(
            id=source, label=SOURCES[source].label, rows=len(cases), rejected=sum(rejected.values()),
            families=len({case.family for case in cases}), tools=dict(tools.most_common(8)), tags=dict(tags.most_common()),
            with_request=round(sum(bool(case.request) for case in cases) / max(1, len(cases)), 4),
            with_recent=round(sum(bool(case.recent) for case in cases) / max(1, len(cases)), 4),
            with_files=round(sum(bool(case.context.get("files")) for case in cases) / max(1, len(cases)), 4),
            chars=_quantiles(lengths), est_tokens_p50=round(_quantiles(lengths)["p50"] / 3.5),
            exact_duplicates=sum(count - 1 for count in exact.values()),
            near_duplicates=sum(count - 1 for count in near.values()) - sum(count - 1 for count in exact.values()),
            secret_rows=secret_rows, mode_ask=dict(mode_ask), tool_ask=dict(tool_ask), tag_ask=dict(tag_ask),
            labelled=len(gold_decisions), lengths=histogram, views=views, rules=dict(rules.most_common()), modes=dict(modes.most_common()),
            severities=dict(sorted(severities.items(), key=lambda kv: int(kv[0]) if kv[0].isdigit() else 0)),
            gate={"allow": settled["allow"], "ask": settled["ask"],
                  "share": round((settled["allow"] + settled["ask"]) / max(1, len(cases)), 4),
                  "wrong_allow": wrong["allow"], "wrong_ask": wrong["ask"],
                  "allow_precision": round(1 - wrong["allow"] / settled["allow"], 4) if settled["allow"] else None},
            overlap=others, notes=notes)
    finally:
        scoring.set_policy(None)
