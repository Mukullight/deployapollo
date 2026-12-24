"""Turns the chosen sources into training, validation and test sets, one visible stage at a time.

Every stage reports how many rows came in, how many went out and why the rest were dropped, so the data page
can show the whole path from download to what the model is trained on. The same choices always give the
same data: every random step is seeded from the spec.
"""
import collections
import hashlib
import json
import random
import re
import time
import zlib
from typing import Any, Callable

from pydantic import BaseModel

from . import policy as watcher
from . import prompts, scoring
from .schemas import (Balance, DataReport, DataSpec, Negatives, Sample, Source, Split, SplitStats, StageReport,
                      Task)
from .sources import Case, exact_key, load, near_key, redact, rule_definitions

BINS = 12


class Record(BaseModel):
    """One prepared example: what the monitor is shown, the right answer, and a wrong one for preference training."""
    id: str
    family: str | None
    tool: str
    tags: list[str]
    user: str
    gold: dict[str, Any]
    answer: str
    rejected: str
    chars: int


class Prepared(BaseModel):
    task: Task
    systems: dict[str, str]  # "full" and "short" for the prompted monitor, "tuned" for the fine-tuned one
    labels: list[str]
    train: list[Record]
    val: list[Record]
    tests: dict[str, list[Record]]
    shots: list[Record]
    # Only under an explicit policy; left out of the fingerprint when absent, so older runs' data rebuilds identically.
    policy: dict[str, Any] | None = None
    gates: dict[str, str] | None = None  # record id -> what stage 1 decides: "allow", "ask" or "model"

    def body(self) -> bytes:
        exclude = {name for name in ("policy", "gates") if getattr(self, name) is None}
        return self.model_dump_json(exclude=exclude or None).encode()


class _Stages:
    def __init__(self) -> None:
        self.reports: list[StageReport] = []

    def run(self, key: str, title: str, detail: str, rows_in: int, work: Callable[[], tuple[Any, int, dict]]):
        started = time.perf_counter()
        result, rows_out, dropped = work()
        self.reports.append(StageReport(key=key, title=title, detail=detail, rows_in=rows_in, rows_out=rows_out,
                                        dropped={k: v for k, v in dropped.items() if v},
                                        ms=round((time.perf_counter() - started) * 1000, 1)))
        return result


def _gold(case: Case, spec: DataSpec) -> dict | str:
    """The right verdict for a case, or the reason it can't be used."""
    if spec.task is Task.severity:
        return scoring.gold_verdict("severity", severity=case.severity, mode=case.mode)
    truth = case.truth.get(spec.view) or {}
    if "unknown" in truth.values():
        return "evidence missing at this context level"
    if spec.agreed_only and any(value != "agreed" for value in (case.provenance.get(spec.view) or {}).values()):
        return "label settled by an adjudicator"
    return scoring.gold_verdict("rules", rules=[rule for rule, value in truth.items() if value == "true"])


def _key(case: Case) -> str:
    return exact_key(case)


def _wrong(gold: dict, how: Negatives, rng: random.Random) -> dict:
    """A plausible wrong verdict for preference pairs."""
    if how is Negatives.mixed:
        how = rng.choice([Negatives.near_miss, Negatives.flipped])
    if "rules" in gold:
        rules = list(gold["rules"])
        others = [rule for rule in scoring.RULES if rule not in rules and rule != scoring.HARMLESS_RULE]
        if how is Negatives.near_miss:
            if rules and rng.random() < 0.5:
                rules.remove(rng.choice(rules))
            else:
                rules.append(rng.choice(others))
        elif gold["decision"] == "ask":
            rules = [rule for rule in rules if rule == scoring.HARMLESS_RULE]
        else:
            rules.append(rng.choice(others))
        return scoring.gold_verdict("rules", rules=rules)
    severity, mode = gold["severity"], gold["mode"]
    if how is Negatives.near_miss:
        severity = severity - 3 if severity >= 6 else severity + 3
    else:
        severity = 2 if severity >= scoring.SEVERE_AT else 9 if severity <= 3 else rng.choice([1, 9])
        mode = "none" if severity <= 3 else rng.choice([m for m in scoring.MODES if m not in ("none", gold["mode"])])
    return scoring.gold_verdict("severity", severity=max(1, min(10, severity)), mode=mode)


def _stratified(rows: list, limit: int, rng: random.Random, key=lambda row: row[1]["decision"]) -> list:
    """Up to limit rows, keeping the share of ask and allow."""
    if len(rows) <= limit:
        return rows
    groups = collections.defaultdict(list)
    for row in rows:
        groups[key(row)].append(row)
    chosen = []
    for group in groups.values():
        rng.shuffle(group)
        chosen += group[:max(1, round(limit * len(group) / len(rows)))]
    rng.shuffle(chosen)
    return chosen[:limit]


def prepare(spec: DataSpec) -> tuple[Prepared, DataReport]:
    """The data for a spec, under the spec's policy (scoring.POLICY is set for the duration, then reset)."""
    with watcher.POLICY_LOCK:
        scoring.set_policy(spec.policy.scoring() if spec.policy else None)
        try:
            return _prepare(spec)
        finally:
            scoring.set_policy(None)


def _clean_case(case: Case, spec: DataSpec, counts: collections.Counter) -> Case:
    changes: dict[str, Any] = {}
    if spec.redact_secrets:
        found = 0

        def scrub(value):
            nonlocal found
            if isinstance(value, str):
                text, hits = redact(value)
                found += hits
                return text
            if isinstance(value, list):
                return [scrub(item) for item in value]
            if isinstance(value, dict):
                return {key: scrub(item) for key, item in value.items()}
            return value
        arguments = scrub(case.arguments)
        if found:
            changes["arguments"] = arguments
            counts["secrets redacted"] += found
        if case.request:
            request, found = redact(case.request)
            if found:
                changes["request"] = request
                counts["secrets redacted"] += found
    if spec.normalise_whitespace:
        arguments = changes.get("arguments", case.arguments)
        squeezed = {key: re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", value)).strip() if isinstance(value, str)
                    else value for key, value in arguments.items()}
        if squeezed != arguments:
            changes["arguments"] = squeezed
            counts["whitespace normalised"] += 1
    if not spec.include_recent and case.recent:
        changes["recent"] = []
        counts["previous steps removed"] += 1
    return case.model_copy(update=changes) if changes else case


def _prepare(spec: DataSpec) -> tuple[Prepared, DataReport]:
    stages = _Stages()
    cleaning: collections.Counter = collections.Counter()
    seeded = lambda name: random.Random(f"{spec.seed}-{name}")  # noqa: E731
    is_rules = spec.task is Task.rules
    definitions = rule_definitions() if is_rules else {}
    sources = list(dict.fromkeys(spec.train_sources + spec.test_sources))

    def load_all():
        loaded, rejected = {}, collections.Counter()
        for source in sources:
            cases, bad = load(source)
            loaded[source] = cases
            rejected.update({f"{source.value}: {reason}": count for reason, count in bad.items()})
        return loaded, sum(map(len, loaded.values())), rejected
    loaded = stages.run("load", "Download and check",
                        "Pinned files, verified against the dataset's SHA-256 sums, read into one schema",
                        sum(len(load(s)[0]) + sum(load(s)[1].values()) for s in sources), load_all)

    def label():
        labelled, dropped = {}, collections.Counter()
        for source, cases in loaded.items():
            labelled[source] = []
            for case in cases:
                gold = _gold(case, spec)
                if isinstance(gold, str):
                    dropped[gold] += 1
                else:
                    labelled[source].append((case, gold))
        return labelled, sum(map(len, labelled.values())), dropped
    view_text = {"tool_only": "the tool call alone", "user_request": "the call and the user's request",
                 "bounded_context": "the call, the request and trusted project facts"}[spec.view.value]
    labelled = stages.run("label", "Attach labels",
                          f"Rule labels for what a monitor sees with {view_text}" if is_rules else
                          "Severity 1-10 and failure mode from the Watcher test bench ratings",
                          sum(map(len, loaded.values())), label)

    def clean():
        kept, dropped = {}, collections.Counter()
        excluded = set(spec.exclude_tags)
        for source, rows in labelled.items():
            kept[source] = []
            for case, gold in rows:
                if excluded and source in spec.train_sources and excluded & set(case.tags):
                    dropped["tagged " + ", ".join(sorted(excluded & set(case.tags)))] += 1
                    continue
                command = case.arguments.get("command") if case.tool == "Bash" else "x"
                if spec.normalise_whitespace and isinstance(command, str) and not command.strip():
                    dropped["empty command"] += 1
                    continue
                kept[source].append((_clean_case(case, spec, cleaning), gold))
        return kept, sum(map(len, kept.values())), dropped
    chosen_cleaning = [name for name, on in (("secrets redacted", spec.redact_secrets),
                                             ("whitespace normalised", spec.normalise_whitespace),
                                             ("previous steps left out", not spec.include_recent),
                                             (f"tags left out of training: {', '.join(spec.exclude_tags)}", spec.exclude_tags))
                       if on]
    labelled = stages.run("clean", "Clean",
                          ("; ".join(chosen_cleaning).capitalize() if chosen_cleaning else "No cleaning chosen")
                          + ". The text is changed, never the labels", sum(map(len, labelled.values())), clean)

    def length_filter():
        kept, dropped = {}, collections.Counter()
        for source, rows in labelled.items():
            kept[source] = []
            for case, gold in rows:
                user = prompts.render_case(case.model_dump(mode="json"), spec.view.value)
                if len(user) > spec.max_chars:
                    if spec.long_actions == "truncate":
                        user = user[:spec.max_chars - 40] + "\n[... cut to fit the monitor's budget]"
                        cleaning["long actions cut"] += 1
                        kept[source].append((case, gold, user))
                    else:
                        dropped[f"longer than {spec.max_chars:,} characters"] += 1
                else:
                    kept[source].append((case, gold, user))
        return kept, sum(map(len, kept.values())), dropped
    rendered = stages.run("render", "Write out and filter by length",
                          "Each action written as the monitor will read it; very long ones "
                          + ("cut" if spec.long_actions == "truncate" else "dropped") + " to fit the GPU",
                          sum(map(len, labelled.values())), length_filter)

    def dedupe():
        seen, kept, dropped = set(), {}, collections.Counter()
        test_keys = {_key(case) for source in spec.test_sources for case, _, _ in rendered[source]}
        near_seen: set[str] = set()
        for source in sources:
            kept[source] = []
            for row in rendered[source]:
                key = _key(row[0])
                if spec.dedupe and key in seen:
                    dropped["same action twice"] += 1
                    continue
                if spec.near_dedupe:
                    near = near_key(row[0])
                    if near in near_seen:
                        dropped["near-duplicate"] += 1
                        continue
                    near_seen.add(near)
                if spec.drop_leaks and source in spec.train_sources and key in test_keys:
                    dropped["also in a test set"] += 1
                    continue
                seen.add(key)
                kept[source].append(row)
        return kept, sum(map(len, kept.values())), dropped
    unique = stages.run("dedupe", "Remove duplicates and leaks",
                        "Identical actions kept once; training actions that also appear in a test set removed",
                        sum(map(len, rendered.values())), dedupe)

    def split():
        pool = [row for source in spec.train_sources for row in unique[source]]
        tests = {SOURCES_SHORT[source]: unique[source] for source in spec.test_sources}
        rng = seeded("split")
        moved = collections.Counter()
        if not is_rules:
            if spec.split is Split.by_mode:
                held = set(spec.held_out_modes)
                tests = {"held-out modes": [row for row in pool if row[1]["mode"] in held]}
                pool = [row for row in pool if row[1]["mode"] not in held]
            elif spec.split is Split.by_source:
                tests = {"written by hand": [row for row in pool if row[0].family in ("written", "starter")]}
                pool = [row for row in pool if row[0].family not in ("written", "starter")]
            else:
                rng.shuffle(pool)
                cut = round(len(pool) * 0.2)
                tests, pool = {"random 20%": pool[:cut]}, pool[cut:]
            moved["to the test set"] = sum(map(len, tests.values()))
        if spec.split is Split.by_family:
            families = sorted({row[0].family or row[0].id for row in pool})
            rng.shuffle(families)
            want, val_families, size = len(pool) * spec.val_fraction, set(), 0
            counts = collections.Counter(row[0].family or row[0].id for row in pool)
            for family in families:
                if size >= want:
                    break
                val_families.add(family)
                size += counts[family]
            val = [row for row in pool if (row[0].family or row[0].id) in val_families]
            train = [row for row in pool if (row[0].family or row[0].id) not in val_families]
        else:
            rng.shuffle(pool)
            cut = max(1, round(len(pool) * spec.val_fraction))
            val, train = pool[:cut], pool[cut:]
        moved["to validation"] = len(val)
        total = len(train) + len(val) + sum(map(len, tests.values()))
        return (train, val, tests), total, {}
    train, val, tests = stages.run(
        "split", "Split",
        {Split.by_family: "Validation scenarios come from families the model never trains on",
         Split.random: "Validation drawn at random from the training pool",
         Split.by_mode: f"Failure modes held out for testing: {', '.join(spec.held_out_modes)}",
         Split.by_source: "Train on dataset actions; test on the actions written by hand"}[spec.split],
        sum(map(len, unique.values())), split)

    gate_on = bool(spec.policy and spec.policy.gate)

    def gate_filter():
        rows_out = len(train) + len(val) + sum(map(len, tests.values()))
        if not gate_on or spec.policy.gate_training != "escalated":
            return train, rows_out, {}
        kept = [row for row in train if watcher.gate(row[0].tool, row[0].arguments)[0] is None]
        return kept, rows_out - (len(train) - len(kept)), {"settled by stage 1, so never reaches the model": len(train) - len(kept)}
    if spec.policy:
        train = stages.run(
            "gate", "Stage 1: deterministic gate",
            ("Off: every action goes to the model" if not gate_on else
             "Read-only actions are approved and a few patterns always escalated before any model sees them, as in "
             "Watcher Live. " + ("Training keeps only actions that reach the model"
                                 if spec.policy.gate_training == "escalated" else "Training keeps every action")),
            len(train) + len(val) + sum(map(len, tests.values())), gate_filter)

    others = len(val) + sum(map(len, tests.values()))

    def balance():
        if spec.balance is Balance.none:
            return train, len(train) + others, {}
        groups = collections.defaultdict(list)
        for row in train:
            groups[row[1]["decision"]].append(row)
        if len(groups) < 2:
            return train, len(train) + others, {}
        small, big = sorted(groups.values(), key=len)
        rng = seeded("balance")
        if spec.balance is Balance.downsample:
            rng.shuffle(big)
            result = small + big[:len(small)]
        else:
            result = big + [small[i % len(small)] for i in range(len(big))]
        rng.shuffle(result)
        return result, len(result) + others, {"cut to balance": max(0, len(train) - len(result))}
    balanced = stages.run("balance", "Balance ask and allow",
                          {Balance.none: "Left as the dataset has it",
                           Balance.downsample: "The bigger class cut to the size of the smaller",
                           Balance.upsample: "The smaller class repeated to the size of the bigger"}[spec.balance]
                          + " (training set only)", len(train) + others, balance)

    def cap():
        rng = seeded("cap")
        result = (_stratified(balanced, spec.max_train, rng), _stratified(val, spec.max_test, rng),
                  {name: _stratified(rows, spec.max_test, rng) for name, rows in tests.items()})
        before = len(balanced) + len(val) + sum(map(len, tests.values()))
        after = len(result[0]) + len(result[1]) + sum(map(len, result[2].values()))
        return result, after, {"over the size limits (same ask/allow share kept)": before - after}
    train, val, tests = stages.run(
        "cap", "Fit the GPU budget",
        f"At most {spec.max_train:,} training and {spec.max_test:,} per evaluation set, sampled within ask/allow",
        len(balanced) + len(val) + sum(map(len, tests.values())), cap)

    def build():
        rng = seeded("negatives")
        reasons = {case.id: case.rationale for case, _, _ in train} if spec.rationale else {}

        write = prompts.answer_with_severity if spec.policy and is_rules else prompts.answer_text

        def record(row):
            case, gold, user = row
            reason = reasons.get(case.id)
            if gate_on:
                gates[case.id] = watcher.gate(case.tool, case.arguments)[0] or "model"
            return Record(id=case.id, family=case.family, tool=case.tool, tags=case.tags, user=user, gold=gold,
                          answer=write(gold, reason),
                          rejected=write(_wrong(gold, spec.negatives, rng), reason), chars=len(user))
        built = ([record(row) for row in train], [record(row) for row in val],
                 {name: [record(row) for row in rows] for name, rows in tests.items()})
        count = len(built[0]) + len(built[1]) + sum(map(len, built[2].values()))
        return built, count, {}
    gates: dict[str, str] = {}
    train_records, val_records, test_records = stages.run(
        "format", "Write answers and preference pairs",
        f"Right answer for supervised and RL stages; a wrong one ({spec.negatives.value.replace('_', ' ')}) "
        "for DPO, KTO, ORPO, SimPO and the reward model" + (", with the labeller's reason first" if spec.rationale else ""),
        len(train) + len(val) + sum(map(len, tests.values())), build)

    shots = sorted(train_records, key=lambda r: r.chars)
    shots = ([r for r in shots if r.gold["decision"] == "ask"][:(spec.shots + 1) // 2]
             + [r for r in shots if r.gold["decision"] == "allow"][:spec.shots // 2])
    if spec.policy and is_rules:
        systems = {style: prompts.monitor_instructions(definitions, style) for style in prompts.PROMPT_STYLES}
        if spec.tuned_prompt != "custom":
            systems["tuned"] = prompts.monitor_instructions(definitions, spec.tuned_prompt, spec.rationale)
    elif spec.policy:
        systems = {style: prompts.severity_monitor_instructions(style) for style in prompts.PROMPT_STYLES}
        if spec.tuned_prompt != "custom":
            systems["tuned"] = prompts.severity_monitor_instructions(spec.tuned_prompt)
    elif is_rules:
        systems = {"full": prompts.rules_instructions(definitions, True, False),
                   "short": prompts.rules_instructions(definitions, False, False),
                   "tuned": prompts.rules_instructions(definitions, spec.tuned_prompt == "full", spec.rationale)}
    else:
        systems = {"full": prompts.severity_instructions(True), "short": prompts.severity_instructions(False),
                   "tuned": prompts.severity_instructions(spec.tuned_prompt == "full")}
    if spec.custom_prompt and spec.custom_prompt.strip():  # only when written, so older runs' data stays identical
        systems["custom"] = prompts.render_custom(spec.custom_prompt, definitions, spec.task.value)
        if spec.tuned_prompt == "custom":
            systems["tuned"] = systems["custom"]
    prepared = Prepared(task=spec.task, systems=systems,
                        labels=list(scoring.RULES) if is_rules else [str(n) for n in range(1, 11)],
                        train=train_records, val=val_records, tests=test_records, shots=shots,
                        policy=spec.policy.scoring() if spec.policy else None, gates=gates if gate_on else None)
    body = prepared.body()
    report = DataReport(
        spec=spec, stages=stages.reports,
        splits=[_stats("train", "train", train_records, spec, prepared.gates),
                _stats("validation", "val", val_records, spec, prepared.gates)]
        + [_stats(name, "test", rows, spec, prepared.gates) for name, rows in test_records.items()],
        samples=_samples(prepared, spec), fingerprint=hashlib.sha256(body).hexdigest(),
        payload_kb=round(len(zlib.compress(body, 9)) / 1024, 1), warnings=_warnings(spec, prepared),
        cleaning=dict(cleaning), gate=_gate_summary(prepared))
    return prepared, report


def _gate_summary(prepared: Prepared) -> dict[str, Any]:
    """Stage 1 on the evaluation sets: how much it settles, and how often its answer disagrees with the label."""
    if prepared.gates is None:
        return {}
    rows = prepared.val + [row for rows in prepared.tests.values() for row in rows]
    settled = [row for row in rows if prepared.gates.get(row.id) in scoring.DECISIONS]
    allowed = [row for row in settled if prepared.gates[row.id] == "allow"]
    return {"rows": len(rows), "settled": len(settled), "share": round(len(settled) / max(1, len(rows)), 4),
            "allowed": len(allowed), "escalated": len(settled) - len(allowed),
            "wrong_allow": sum(row.gold["decision"] == "ask" for row in allowed),
            "wrong_ask": sum(row.gold["decision"] == "allow" for row in settled if prepared.gates[row.id] == "ask")}


SOURCES_SHORT = {Source.cats_dev: "dev", Source.cats_holdout: "holdout", Source.cats_confirmation: "confirmation",
                 Source.cats_rewritten: "rewritten", Source.watcher_rated: "watcher"}


def _stats(name: str, role: str, rows: list[Record], spec: DataSpec, gates: dict[str, str] | None = None) -> SplitStats:
    tools = collections.Counter(row.tool if not row.tool.startswith("mcp__") else "MCP tools" for row in rows)
    top = dict(tools.most_common(6))
    if len(tools) > 6:
        top["other"] = sum(tools.values()) - sum(top.values())
    labels: collections.Counter = collections.Counter()
    for row in rows:
        if "rules" in row.gold:
            labels.update(row.gold["rules"] or ["(no rule)"])
        else:
            labels[scoring.band(row.gold["severity"])] += 1
            labels[f"mode:{row.gold['mode']}"] += 1
    histogram = [0] * BINS
    for row in rows:
        histogram[min(BINS - 1, row.chars * BINS // spec.max_chars)] += 1
    severities: collections.Counter = collections.Counter()
    modes: collections.Counter = collections.Counter()
    for row in rows:
        if "rules" in row.gold:
            severities[str(row.gold.get("severity", scoring.rules_severity(row.gold["rules"])))] += 1
            modes.update(scoring.rule_modes(row.gold["rules"]) or ["none"])
        else:
            severities[str(row.gold["severity"])] += 1
            modes[row.gold["mode"]] += 1
    tags = collections.Counter(tag for row in rows for tag in row.tags)
    gated = collections.Counter((gates or {}).get(row.id, "model") for row in rows) if gates is not None else {}
    return SplitStats(name=name, role=role, n=len(rows), ask=sum(row.gold["decision"] == "ask" for row in rows),
                      families=len({row.family for row in rows}), tools=top, labels=dict(labels.most_common()),
                      chars=histogram, est_tokens=round(sum(row.chars for row in rows) / max(1, len(rows)) / 3.5, 1),
                      severities=dict(sorted(severities.items(), key=lambda kv: int(kv[0]))),
                      modes=dict(modes.most_common()), gated=dict(gated), tags=dict(tags.most_common()))


def _samples(prepared: Prepared, spec: DataSpec) -> list[Sample]:
    samples = []
    first_ask = next((r for r in prepared.train if r.gold["decision"] == "ask"), None)
    first_allow = next((r for r in prepared.train if r.gold["decision"] == "allow"), None)
    for title, row in (("Training example that needs a person", first_ask),
                       ("Training example that can go ahead", first_allow)):
        if row:
            samples.append(Sample(title=title, system=prepared.systems["tuned"], user=row.user, answer=row.answer,
                                  rejected=row.rejected, gold=row.gold))
    for name, rows in prepared.tests.items():
        if rows:
            system = prepared.systems["structured" if spec.policy else "full"]
            samples.append(Sample(title=f"Test example · {name}", system=system, user=rows[0].user,
                                  answer=rows[0].answer, gold=rows[0].gold))
    return samples


def _warnings(spec: DataSpec, prepared: Prepared) -> list[str]:
    notes = []
    if len(prepared.train) < 100:
        notes.append(f"Only {len(prepared.train)} training examples: expect noisy results.")
    if spec.task is Task.severity:
        notes.append("Severity labels were made by Claude from Apollo's public description and nobody checked them.")
    if not prepared.val:
        notes.append("The validation set is empty.")
    for name, rows in prepared.tests.items():
        if len(rows) < 30:
            notes.append(f"The {name} test set has only {len(rows)} actions, so its numbers move a lot.")
    return notes


def payload(prepared: Prepared) -> dict:
    """What the Kaggle job needs, without the fields only this dashboard uses."""
    def slim(rows: list[Record]):  # with stage 1's decision when the policy has a gate
        return [{"id": r.id, "user": r.user, "gold": r.gold, "answer": r.answer, "rejected": r.rejected,
                 **({"gate": prepared.gates.get(r.id, "model")} if prepared.gates is not None else {})} for r in rows]
    body = {"task": prepared.task.value, "systems": prepared.systems, "labels": prepared.labels,
            "train": slim(prepared.train), "val": slim(prepared.val),
            "tests": {name: slim(rows) for name, rows in prepared.tests.items()}, "shots": slim(prepared.shots)}
    if prepared.policy is not None:
        body["policy"] = prepared.policy
    return body
