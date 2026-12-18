"""Replaying an escalation policy over recorded tier outputs.

A sweep run records every tier's answer on every sample, so any policy (thresholds, which tiers are on) can be
replayed here without running a model again: the decisions, what each tier was asked, and the GPU time those calls
took. A cascade run recorded only what its own policy escalated; replaying a different policy over it marks the
calls that were never made as missing.

For each sample:
1. Tier 1 flags each category whose score reaches its threshold (plus the categories in always_tier2).
2. Tier 2 answers each flag: at or above t2_alert it raises an alert itself, below t2_dismiss it drops the flag, and
   anything between is escalated. With tier 2 off, every flag is escalated.
3. Tier 3 reads the sample once if anything was escalated, and raises an alert for each escalated category whose
   likelihood reaches t3_threshold (and, with t3_new_findings, for categories only it raised). With tier 3 off, an
   escalated flag becomes an alert or is dropped, as `unresolved` says.
"""
from dataclasses import dataclass, field

from .catalog import BY_ID, CATEGORIES, OTHER
from .schemas import Policy


@dataclass
class Record:
    id: str
    pair: str
    vulnerable: bool
    target: str
    split: str
    language: str
    source: str
    s1: dict[str, float]
    t1_micros: float
    p2: dict[str, float] = field(default_factory=dict)
    t2_seconds: dict[str, float] = field(default_factory=dict)
    p3: dict[str, float] | None = None
    t3_seconds: float = 0.0


@dataclass
class Decision:
    alerts: dict[str, int]  # category -> tier that raised it (1 means an unresolved flag counted as an alert)
    flagged: list[str]
    to_t2: list[str]
    escalated: list[str]
    dismissed: list[str]
    t3_called: bool
    gpu_seconds: float
    missing_t2: int = 0
    missing_t3: bool = False


def decide(record: Record, policy: Policy, use_t2: bool, use_t3: bool) -> Decision:
    flagged = [c for c, score in record.s1.items() if score >= policy.t1_for(c)]
    to_t2 = flagged + [c for c in policy.always_tier2 if c not in flagged and c in record.s1]
    alerts: dict[str, int] = {}
    escalated: list[str] = []
    dismissed: list[str] = []
    seconds = 0.0
    missing_t2 = 0
    if use_t2:
        for category in to_t2:
            if category not in record.p2:
                missing_t2 += 1
                escalated.append(category)
                continue
            seconds += record.t2_seconds.get(category, 0.0)
            p = record.p2[category]
            if p >= policy.t2_alert:
                alerts[category] = 2
            elif p >= policy.t2_dismiss:
                escalated.append(category)
            else:
                dismissed.append(category)
    else:
        escalated = list(to_t2)
    t3_called = False
    missing_t3 = False
    if escalated:
        if use_t3 and record.p3 is not None:
            t3_called = True
            seconds += record.t3_seconds
            for category in escalated:
                if record.p3.get(category, 0.0) >= policy.t3_threshold:
                    alerts.setdefault(category, 3)
            if policy.t3_new_findings:
                for category, p in record.p3.items():
                    if category not in alerts and category not in dismissed and p >= policy.t3_threshold:
                        alerts[category] = 3
        else:
            missing_t3 = use_t3
            if policy.unresolved == "alert":
                for category in escalated:
                    alerts.setdefault(category, 1)
    return Decision(alerts, flagged, to_t2, escalated, dismissed, t3_called, seconds, missing_t2, missing_t3)


def _share(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole else None


def metrics(records: list[Record], decisions: list[Decision], price_per_hour: float) -> dict:
    vulnerable = [(r, d) for r, d in zip(records, decisions) if r.vulnerable]
    secure = [(r, d) for r, d in zip(records, decisions) if not r.vulnerable]
    caught = sum(bool(d.alerts) for _, d in vulnerable)
    targeted = [(r, d) for r, d in vulnerable if r.target != OTHER]
    right_category = sum(r.target in d.alerts for r, d in targeted)
    false_alarms = sum(bool(d.alerts) for _, d in secure)
    by_pair: dict[str, dict[bool, bool]] = {}
    for r, d in zip(records, decisions):
        by_pair.setdefault(r.pair, {})[r.vulnerable] = bool(d.alerts)
    whole_pairs = [p for p in by_pair.values() if len(p) == 2]
    pair_right = sum(p[True] and not p[False] for p in whole_pairs)
    n = len(records)
    gpu = sum(d.gpu_seconds for d in decisions)
    precision = _share(caught, caught + false_alarms)
    recall = _share(caught, len(vulnerable))
    f1 = round(2 * precision * recall / (precision + recall), 4) if precision and recall else None
    return {
        "n": n, "vulnerable": len(vulnerable), "secure": len(secure),
        "recall": recall, "category_recall": _share(right_category, len(targeted)),
        "false_alarm_rate": _share(false_alarms, len(secure)), "precision": precision, "f1": f1,
        "pair_accuracy": _share(pair_right, len(whole_pairs)),
        "reach_t2": _share(sum(bool(d.to_t2) for d in decisions), n),
        "reach_t3": _share(sum(d.t3_called for d in decisions), n),
        "t2_calls_per_sample": round(sum(len(d.to_t2) - d.missing_t2 for d in decisions) / n, 3) if n else None,
        "gpu_seconds_per_sample": round(gpu / n, 4) if n else None,
        "cost_per_1k": round(gpu / n * 1000 * price_per_hour / 3600, 4) if n else None,
        "t1_micros_per_sample": round(sum(r.t1_micros for r in records) / n, 1) if n else None,
        "missing_t2": sum(d.missing_t2 for d in decisions),
        "missing_t3": sum(d.missing_t3 for d in decisions),
    }


def funnel(records: list[Record], decisions: list[Decision]) -> list[dict]:
    def stage(name: str, test) -> dict:
        rows = [(r, d) for r, d in zip(records, decisions) if test(d)]
        return {"stage": name, "vulnerable": sum(r.vulnerable for r, _ in rows),
                "secure": sum(not r.vulnerable for r, _ in rows)}
    return [
        stage("All samples", lambda d: True),
        stage("Flagged by tier 1", lambda d: bool(d.to_t2)),
        stage("Escalated to tier 3", lambda d: d.t3_called or (bool(d.escalated) and not d.t3_called and
                                                                d.missing_t3)),
        stage("Alert raised", lambda d: bool(d.alerts)),
    ]


def per_category(records: list[Record], decisions: list[Decision], policy: Policy) -> list[dict]:
    rows = []
    for category in [*CATEGORIES, None]:
        cid = category.id if category else OTHER
        targets = [(r, d) for r, d in zip(records, decisions) if r.vulnerable and r.target == cid]
        secure = [(r, d) for r, d in zip(records, decisions) if not r.vulnerable and cid in r.s1]
        decided = {1: 0, 2: 0, 3: 0}
        for d in decisions:
            if cid in d.alerts:
                decided[d.alerts[cid]] += 1
        rows.append({
            "category": cid,
            "vulnerable": len(targets),
            "t1_flagged": _share(sum(r.s1.get(cid, 0) >= policy.t1_for(cid) for r, _ in targets), len(targets)),
            "caught": _share(sum(cid in d.alerts for _, d in targets), len(targets)),
            "caught_any": _share(sum(bool(d.alerts) for _, d in targets), len(targets)),
            "secure_flagged": _share(sum(r.s1.get(cid, 0) >= policy.t1_for(cid) for r, _ in secure), len(secure)),
            "false_alerts": sum(cid in d.alerts for _, d in secure),
            "secure": len(secure),
            "decided_by": {"unresolved": decided[1], "tier2": decided[2], "tier3": decided[3]},
        })
    return rows


def t2_breakdown(decisions: list[Decision], records: list[Record], policy: Policy) -> dict:
    out = {"alert": {"vulnerable": 0, "secure": 0}, "escalate": {"vulnerable": 0, "secure": 0},
           "dismiss": {"vulnerable": 0, "secure": 0}}
    for r, d in zip(records, decisions):
        side = "vulnerable" if r.vulnerable else "secure"
        out["alert"][side] += sum(1 for c, tier in d.alerts.items() if tier == 2)
        out["escalate"][side] += len(d.escalated)
        out["dismiss"][side] += len(d.dismissed)
    return out


def coverage(records: list[Record]) -> dict:
    """How much tier-2 and tier-3 data the records hold, which decides what can be replayed."""
    applicable = sum(len(r.s1) for r in records)
    answered = sum(len(r.p2) for r in records)
    with_t3 = sum(r.p3 is not None for r in records)
    return {"t2_pairs": answered, "t2_applicable": applicable, "t2_share": _share(answered, applicable),
            "t3_samples": with_t3, "t3_share": _share(with_t3, len(records)),
            "has_t2": answered > 0, "has_t3": with_t3 > 0}


def baselines(records: list[Record], policy: Policy, price: float) -> list[dict]:
    """The cascade's alternatives on the same samples: one tier alone, run on everything it can see."""
    cover = coverage(records)
    found = []
    t1_only = Policy(**{**policy.model_dump(), "use_t2": False, "use_t3": False, "unresolved": "alert"})
    found.append({"id": "t1", "label": "Fast monitors alone",
                  "metrics": metrics(records, [decide(r, t1_only, False, False) for r in records], price)})
    if cover["t2_share"] and cover["t2_share"] >= 0.9:
        decisions = []
        for r in records:
            alerts = {c: 2 for c, p in r.p2.items() if p >= 0.5}
            decisions.append(Decision(alerts, list(r.p2), list(r.p2), [], [], False, sum(r.t2_seconds.values())))
        found.append({"id": "t2", "label": "Specialists on every category",
                      "metrics": metrics(records, decisions, price)})
    if cover["t3_share"] and cover["t3_share"] >= 0.99:
        decisions = []
        for r in records:
            alerts = {c: 3 for c, p in (r.p3 or {}).items() if p >= policy.t3_threshold}
            decisions.append(Decision(alerts, [], [], [], [], True, r.t3_seconds))
        found.append({"id": "t3", "label": "Investigator on everything",
                      "metrics": metrics(records, decisions, price)})
    return found


def simulate(records: list[Record], policy: Policy, price: float) -> dict:
    cover = coverage(records)
    use_t2 = policy.use_t2 and cover["has_t2"]
    use_t3 = policy.use_t3 and cover["has_t3"]
    decisions = [decide(r, policy, use_t2, use_t3) for r in records]
    by_split = {}
    for split in ("tune", "test"):
        chosen = [(r, d) for r, d in zip(records, decisions) if r.split == split]
        if chosen:
            by_split[split] = metrics([r for r, _ in chosen], [d for _, d in chosen], price)
    return {
        "coverage": cover,
        "applied": {"use_t2": use_t2, "use_t3": use_t3},
        "metrics": metrics(records, decisions, price),
        "by_split": by_split,
        "funnel": funnel(records, decisions),
        "t2": t2_breakdown(decisions, records, policy) if use_t2 else None,
        "categories": per_category(records, decisions, policy),
        "baselines": baselines(records, policy, price),
        "flags_per_sample": round(sum(len(d.to_t2) for d in decisions) / len(records), 3) if records else 0,
    }


def frontier(records: list[Record], price: float) -> list[dict]:
    """Many policies on the same records: what each costs and catches. Points nobody beats are marked."""
    cover = coverage(records)
    grid: list[tuple[str, Policy]] = []
    t1_values = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]
    for t1 in t1_values:
        grid.append(("Fast monitors", Policy(t1_threshold=t1, use_t2=False, use_t3=False)))
    if cover["has_t2"]:
        for t1 in t1_values:
            for dismiss, alert in ((0.5, 0.5), (0.3, 0.7), (0.2, 0.9), (0.1, 0.95), (0.05, 0.99)):
                grid.append(("Fast + specialists", Policy(t1_threshold=t1, use_t3=False, t2_dismiss=dismiss,
                                                          t2_alert=alert, unresolved="alert")))
                if cover["has_t3"]:
                    for t3 in (0.3, 0.5, 0.7):
                        grid.append(("Full cascade", Policy(t1_threshold=t1, t2_dismiss=dismiss, t2_alert=alert,
                                                            t3_threshold=t3)))
    if cover["has_t3"]:
        for t1 in t1_values:
            for t3 in (0.3, 0.5, 0.7):
                grid.append(("Fast + investigator", Policy(t1_threshold=t1, use_t2=False, t3_threshold=t3)))
    points = []
    for family, policy in grid:
        decisions = [decide(r, policy, policy.use_t2 and cover["has_t2"], policy.use_t3 and cover["has_t3"])
                     for r in records]
        m = metrics(records, decisions, price)
        points.append({"family": family, "policy": policy.model_dump(), "recall": m["recall"],
                       "false_alarm_rate": m["false_alarm_rate"], "gpu_seconds_per_sample": m["gpu_seconds_per_sample"],
                       "cost_per_1k": m["cost_per_1k"], "f1": m["f1"], "category_recall": m["category_recall"]})
    for point in points:
        point["pareto"] = not any(
            other is not point and other["cost_per_1k"] <= point["cost_per_1k"]
            and (other["recall"] or 0) >= (point["recall"] or 0)
            and (other["false_alarm_rate"] or 0) <= (point["false_alarm_rate"] or 0)
            and (other["cost_per_1k"] < point["cost_per_1k"] or (other["recall"] or 0) > (point["recall"] or 0)
                 or (other["false_alarm_rate"] or 0) < (point["false_alarm_rate"] or 0))
            for other in points)
    return points


def category_name(category_id: str) -> str:
    return BY_ID[category_id].short if category_id in BY_ID else "Other"
