"""Deployment entrypoint. Locally, start.sh runs `uvicorn cascade.api:app` against ./runs and ./data instead."""

import os
import pathlib
import tempfile

HERE = pathlib.Path(__file__).resolve().parent

# A deployment made by CI carries what it needs; cascade.config reads these once, at import, so they come first.
# - data/: the pinned datasets and the tier-1 cache, downloaded and checked in CI (cold starts skip the download)
# - published/: the runs labkit validated and published
from cascade.detectors import DETECTOR_VERSION  # noqa: E402  (does not read cascade.config)

if (HERE / "data" / f"tier1-{DETECTOR_VERSION}.json").exists():  # warmed by this very commit's CI run
    os.environ["DATA_DIR"] = str(HERE / "data")
if (HERE / "published" / "runs").is_dir():
    _runs = pathlib.Path(tempfile.gettempdir()) / "security-cascade-runs"
    os.environ["RUNS_DIR"] = str(_runs)

    from cascade.published import materialize

    materialize(HERE / "published", _runs)

from cascade.api import app  # noqa: E402

__all__ = ["app"]
