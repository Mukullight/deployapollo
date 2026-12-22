"""Paths and defaults, overridable from the environment."""

from __future__ import annotations

import os
import pathlib

from pydantic import BaseModel, Field

HERE = pathlib.Path(__file__).resolve().parent.parent


class Settings(BaseModel):
    api_port: int = Field(8801, ge=1024, le=65535)
    web_port: int = Field(8800, ge=1024, le=65535)
    data_dir: pathlib.Path = HERE / "data"  # the pinned public dataset, downloaded on first use
    results_dir: pathlib.Path = HERE.parent.parent / "results" / "side-task-arena"  # what labkit published
    published_dir: pathlib.Path = HERE / "published"  # the same, vendored into a deployment by CI
    scenarios_file: pathlib.Path | None = None  # optional, supplied by the project owner (see scenarios.py)


settings = Settings(
    **{
        key: value
        for key, value in {
            "api_port": os.environ.get("API_PORT"),
            "web_port": os.environ.get("WEB_PORT"),
            "data_dir": os.environ.get("DATA_DIR"),
            "results_dir": os.environ.get("RESULTS_DIR"),
            "scenarios_file": os.environ.get("ARENA_SCENARIOS"),
        }.items()
        if value
    }
)
