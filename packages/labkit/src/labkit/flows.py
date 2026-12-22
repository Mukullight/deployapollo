"""Prefect flows around the orchestrator (install with `labkit[prefect]`). Prefect adds the schedule, retries,
run history and a UI; the logic stays in the orchestrator, so the CLI and these flows behave identically.

    prefect deploy --all     # uses ops/prefect.yaml
"""

from __future__ import annotations

from typing import Any

from prefect import flow, get_run_logger, task

from .config import Settings
from .projects import build


@task(retries=2, retry_delay_seconds=60)
def _reconcile() -> dict[str, str]:
    return build(Settings.from_env()).reconcile()


@flow(name="labkit-reconcile")
def reconcile_flow() -> dict[str, str]:
    """Scheduled every 5 minutes: advance queued and running runs, harvest and publish finished ones."""
    outcomes = _reconcile()
    logger = get_run_logger()
    for run_id, outcome in outcomes.items():
        logger.info("%s: %s", run_id, outcome)
    return outcomes


@flow(name="labkit-launch")
def launch_flow(project: str, config: dict[str, Any] | None = None) -> str:
    manifest = build(Settings.from_env(), only=[project]).launch(project, config or {})
    get_run_logger().info("launched %s", manifest.run_id)
    return manifest.run_id


@flow(name="labkit-backfill")
def backfill_flow(project: str) -> dict[str, str]:
    return build(Settings.from_env(), only=[project]).backfill(project)
