"""labkit: run experiments on Kaggle, track them in MLflow, gate them, and publish results for the dashboards."""

from .adapter import Backfill, ExperimentAdapter, GateResult, JobBundle, RunResult
from .manifest import DatasetRef, ModelRef, RunManifest, RunState

__all__ = [
    "Backfill",
    "DatasetRef",
    "ExperimentAdapter",
    "GateResult",
    "JobBundle",
    "ModelRef",
    "RunManifest",
    "RunResult",
    "RunState",
]
__version__ = "0.1.0"
