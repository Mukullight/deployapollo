"""The control-plane process (the `labkit` service in ops/compose.yaml).

Serves three Prefect deployments from this one process: reconcile on a schedule, and launch and backfill on demand
(start them from the Prefect UI or `prefect deployment run`). Prefect records every flow run, retries failed tasks
and shows the history; the work itself is the orchestrator's.
"""

from __future__ import annotations

import os
from typing import Any

from prefect import serve
from prefect.deployments.runner import RunnerDeployment

from .flows import backfill_flow, launch_flow, reconcile_flow


def _deployment(value: Any) -> RunnerDeployment:
    """to_deployment returns a coroutine only inside an event loop; here it is always the deployment itself."""
    if not isinstance(value, RunnerDeployment):
        raise TypeError("expected a RunnerDeployment outside an event loop")
    return value


def main() -> None:
    interval = int(os.environ.get("LABKIT_RECONCILE_SECONDS", "300"))
    serve(
        _deployment(reconcile_flow.to_deployment(name="every-5-minutes", interval=interval)),
        _deployment(launch_flow.to_deployment(name="on-demand")),
        _deployment(backfill_flow.to_deployment(name="on-demand")),
    )


if __name__ == "__main__":
    main()
