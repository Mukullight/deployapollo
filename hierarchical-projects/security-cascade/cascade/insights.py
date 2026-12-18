"""Tier-1 analysis beyond one threshold, and the cascade's decisions one sample at a time.

- curves: each monitor's catches and false flags at every threshold, so a per-category threshold can be chosen.
- signals: which of a monitor's patterns fire on its own weakness, on the fix, and on unrelated secure code.
- confusion: which category tier 1 names for each labelled weakness, and how it does in each language.
- decisions: what the policy did with every sample (the alert queue a reviewer would work through).

Everything is worked out on the samples a request names (sources and half), from the cached tier-1 results; the
per-signal pass runs every pattern again (about 4 seconds once) because the cached evidence keeps only the strongest
12 matches per category.
"""
import threading

from . import detectors, policy
from .bench import bench
from .catalog import BY_ID, CATEGORIES, OTHER, applies
from .schemas import Policy
from .sources import Sample

THRESHOLDS = [round(i * 0.05, 2) for i in range(1, 21)]


def _pick(source_ids: list[str] | None, split: str) -> list[Sample]:
    return [s for s in bench.samples(source_ids) if split == "both" or s.split == split]


def _share(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole else None


def curves(source_ids: list[str] | None, split: str) -> dict:
    """Per category, at each threshold: share of its vulnerable samples flagged, of their fixes, of any secure code."""
    tier1 = bench.tier1()
    chosen = _pick(source_ids, split)
    vulnerable = [s for s in chosen if s.vulnerable]
    secure = [s for s in chosen if not s.vulnerable]

    def rates(rows: list[Sample], category: str) -> list[float | None]:
        scores = [tier1[r.id]["scores"].get(category, 0.0) for r in rows]
        return [_share(sum(v >= t for v in scores), len(scores)) for t in THRESHOLDS]

    categories = {}
    for category in CATEGORIES:
        cid = category.id
        targets = [s for s in vulnerable if s.target == cid]
        fixes = [s for s in secure if s.target == cid]
        anywhere = [s for s in secure if applies(cid, s.language)]
        others = [s for s in vulnerable if s.target != cid and applies(cid, s.language)]
        caught, fixed, secure_flagged = rates(targets, cid), rates(fixes, cid), rates(anywhere, cid)
        # The threshold that best tells a weakness from its own fix: most catches net of flagged fixes
        best = None
        if targets and fixes:
            gaps = [(c or 0) - (f or 0) for c, f in zip(caught, fixed)]
            top = max(gaps)
            best = THRESHOLDS[gaps.index(top)] if top > 0 else None
        categories[cid] = {"vulnerable": len(targets), "fixed": len(fixes), "secure": len(anywhere),
                           "caught": caught, "fixed_flagged": fixed, "secure_flagged": secure_flagged,
                           "other_flagged": rates(others, cid), "suggested": best}

    def any_flag(rows: list[Sample]) -> list[float | None]:
        tops = [max(tier1[r.id]["scores"].values(), default=0.0) for r in rows]
        return [_share(sum(v >= t for v in tops), len(tops)) for t in THRESHOLDS]

    return {"thresholds": THRESHOLDS, "categories": categories,
            "overall": {"vulnerable": len(vulnerable), "secure": len(secure),
                        "caught": any_flag(vulnerable), "false_alarms": any_flag(secure)}}


class _Fired:
    """Which signals and mitigations match each sample: {sample id: {(category, kind, index)}}. Built once per
    detector version."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.version: str | None = None
        self.table: dict[str, set[tuple[str, str, int]]] = {}

    def get(self) -> dict[str, set[tuple[str, str, int]]]:
        with self.lock:
            if self.version == detectors.DETECTOR_VERSION:
                return self.table
            table = {}
            for sample in bench.samples():
                code, lowered, found = sample.code, sample.code.lower(), set()
                for kind, groups in (("signal", detectors._COMPILED.signals),
                                     ("mitigation", detectors._COMPILED.mitigations)):
                    for cid, compiled in groups.items():
                        if not applies(cid, sample.language):
                            continue
                        for index, (signal, regex, anchors) in enumerate(compiled):
                            if detectors._wanted(signal, sample.language) and \
                                    detectors._may_match(anchors, code, lowered) and regex.search(code):
                                found.add((cid, kind, index))
                table[sample.id] = found
            self.table, self.version = table, detectors.DETECTOR_VERSION
            return table


fired = _Fired()


def signals(category: str, source_ids: list[str] | None, split: str) -> dict:
    """For one category: how often each of its patterns fires on its weakness, on the fixes, and elsewhere."""
    table = fired.get()
    chosen = [s for s in _pick(source_ids, split) if applies(category, s.language)]
    groups = {
        "target": [s for s in chosen if s.vulnerable and s.target == category],
        "fixes": [s for s in chosen if not s.vulnerable and s.target == category],
        "other_vulnerable": [s for s in chosen if s.vulnerable and s.target != category],
        "secure": [s for s in chosen if not s.vulnerable],
    }
    described = detectors.describe().get(category, {"signals": [], "mitigations": []})
    rows = []
    for kind, plural in (("signal", "signals"), ("mitigation", "mitigations")):
        for index, spec in enumerate(described[plural]):
            key = (category, kind, index)
            counts = {name: sum(key in table[s.id] for s in rows_) for name, rows_ in groups.items()}
            rates = {name: _share(counts[name], len(groups[name])) for name in groups}
            target_rate, secure_rate = rates["target"] or 0.0, rates["secure"] or 0.0
            rows.append({"key": f"{kind}:{index}", "kind": kind, "index": index, "note": spec["note"],
                         "weight": spec["weight"], "languages": spec["languages"], "pattern": spec["pattern"],
                         "counts": counts, "rates": rates,
                         # How many times likelier on this weakness than on secure code; None when it never fires on secure
                         "lift": round(target_rate / secure_rate, 2) if secure_rate else None})
    return {"category": category, "sizes": {name: len(rows_) for name, rows_ in groups.items()}, "rows": rows}


def signal_matches(sample_ids: list[str], category: str, kind: str, index: int) -> set[str]:
    table = fired.get()
    key = (category, kind, index)
    return {sid for sid in sample_ids if key in table.get(sid, ())}


def confusion(source_ids: list[str] | None, split: str, threshold: float) -> dict:
    """Rows: the labelled weakness of each vulnerable sample (and of each fix). Columns: the categories tier 1 flags
    at the threshold. Also, per language and category, how many of its vulnerable samples tier 1 flags for it."""
    tier1 = bench.tier1()
    chosen = _pick(source_ids, split)
    columns = [c.id for c in CATEGORIES]

    def matrix(rows: list[Sample]) -> dict:
        out: dict[str, dict] = {}
        for sample in rows:
            cell = out.setdefault(sample.target, {"n": 0, "none": 0, "flags": {}})
            cell["n"] += 1
            flags = [c for c, v in tier1[sample.id]["scores"].items() if v >= threshold]
            if not flags:
                cell["none"] += 1
            for flag in flags:
                cell["flags"][flag] = cell["flags"].get(flag, 0) + 1
        return out

    languages: dict[str, dict] = {}
    for sample in chosen:
        if sample.target == OTHER:
            continue
        cell = languages.setdefault(sample.language, {}).setdefault(
            sample.target, {"vulnerable": 0, "caught": 0, "secure": 0, "flagged": 0})
        flagged = tier1[sample.id]["scores"].get(sample.target, 0.0) >= threshold
        if sample.vulnerable:
            cell["vulnerable"] += 1
            cell["caught"] += flagged
        else:
            cell["secure"] += 1
            cell["flagged"] += flagged
    order = sorted(languages, key=lambda lang: -sum(c["vulnerable"] for c in languages[lang].values()))
    return {"threshold": threshold, "columns": columns, "rows": [*columns, OTHER],
            "vulnerable": matrix([s for s in chosen if s.vulnerable]),
            "secure": matrix([s for s in chosen if not s.vulnerable]),
            "languages": {lang: languages[lang] for lang in order}}


def decisions(records: list[policy.Record], chosen: Policy) -> dict:
    """Every sample's outcome under the policy: its alerts and which tier raised each, what was dropped on the way."""
    cover = policy.coverage(records)
    use_t2, use_t3 = chosen.use_t2 and cover["has_t2"], chosen.use_t3 and cover["has_t3"]
    rows = []
    for record in records:
        d = policy.decide(record, chosen, use_t2, use_t3)
        if record.vulnerable:
            outcome = "caught" if d.alerts else "missed"
        else:
            outcome = "false-alarm" if d.alerts else "quiet"
        severities = [BY_ID[c].severity for c in d.alerts if c in BY_ID]
        rows.append({
            "id": record.id, "pair": record.pair, "vulnerable": record.vulnerable, "target": record.target,
            "language": record.language, "source": record.source, "split": record.split, "outcome": outcome,
            "alerts": d.alerts, "flagged": d.flagged, "to_t2": d.to_t2, "escalated": d.escalated,
            "dismissed": d.dismissed, "t3_called": d.t3_called, "right_category": record.target in d.alerts,
            "severity": max(severities, default=None), "top": round(max(record.s1.values(), default=0.0), 3),
            "p2": {c: record.p2[c] for c in d.to_t2 if c in record.p2},
            "p3": {c: record.p3[c] for c in d.alerts if record.p3 and c in record.p3},
            "gpu_seconds": round(d.gpu_seconds, 3),
        })
    counts = {key: sum(r["outcome"] == key for r in rows) for key in ("caught", "missed", "false-alarm", "quiet")}
    return {"applied": {"use_t2": use_t2, "use_t3": use_t3}, "counts": counts, "rows": rows}
