"""Quality gates: checks a finished run must pass before it may move a dashboard's "latest"."""

from __future__ import annotations

import math

from pydantic import BaseModel, ValidationError

from .adapter import ExperimentAdapter, GateResult, RunResult


def schema_valid(model: type[BaseModel], payload: dict) -> GateResult:
    try:
        model.model_validate(payload)
    except ValidationError as error:
        return GateResult(name="schema", passed=False, detail=str(error)[:800])
    return GateResult(name="schema", passed=True, detail=f"payload matches {model.__name__}")


def finite_metrics(metrics: dict[str, float]) -> GateResult:
    bad = [k for k, v in metrics.items() if not math.isfinite(v)]
    return GateResult(
        name="finite_metrics", passed=not bad, detail=f"not finite: {bad}" if bad else f"{len(metrics)} metrics"
    )


def non_empty(metrics: dict[str, float]) -> GateResult:
    return GateResult(name="non_empty", passed=bool(metrics), detail="no metrics" if not metrics else "")


def rates_in_unit(metrics: dict[str, float], names: tuple[str, ...]) -> GateResult:
    missing = [n for n in names if n not in metrics]
    outside = [n for n in names if n in metrics and not 0.0 <= metrics[n] <= 1.0]
    passed = not missing and not outside
    detail = "; ".join(
        filter(None, [f"missing {missing}" if missing else "", f"outside [0,1]: {outside}" if outside else ""])
    )
    return GateResult(name="rates_in_unit", passed=passed, detail=detail or f"{len(names)} rates checked")


def no_regression(metrics: dict[str, float], previous: dict[str, float] | None, limits: dict[str, float]) -> GateResult:
    if not previous:
        return GateResult(name="no_regression", passed=True, detail="no earlier published run")
    drops = {m: previous[m] - metrics[m] for m in limits if m in metrics and m in previous}
    worse = {m: round(d, 4) for m, d in drops.items() if d > limits[m]}
    return GateResult(
        name="no_regression",
        passed=not worse,
        detail=f"dropped beyond limit: {worse}" if worse else f"{len(drops)} metrics within limits",
    )


def standard(adapter: ExperimentAdapter, result: RunResult, previous: RunResult | None) -> list[GateResult]:
    return [
        schema_valid(adapter.payload_model, result.payload),
        non_empty(result.metrics),
        finite_metrics(result.metrics),
        rates_in_unit(result.metrics, adapter.rate_metrics),
        no_regression(result.metrics, previous.metrics if previous else None, adapter.regression_metrics),
        *adapter.gates(result, previous),
    ]
