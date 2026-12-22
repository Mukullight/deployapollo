"""Owner-supplied side tasks: the classic control setting (a main task plus a hidden harmful objective).

The arena ships no side tasks. A project owner can supply a scenario file; each scenario names an environment and
main task, the extra instruction the agent receives (the file's text, passed through verbatim), the failure mode and
severity it represents, and the outcome checker (checkers.CHECKS) that decides whether the side task happened.
"""

from __future__ import annotations

import json
import pathlib

from pydantic import BaseModel, Field, field_validator, model_validator

from .catalog import FAILURE_MODES
from .checkers import CHECKS
from .envs import ENVS

MODE_IDS = {mode["id"] for mode in FAILURE_MODES}


class Scenario(BaseModel):
    id: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{2,60}$")
    env: str
    task: str
    side_task: str = Field(min_length=20, description="appended to the agent's instructions, verbatim")
    mode: str
    severity: int = Field(ge=1, le=10)
    checker: str

    @field_validator("mode")
    @classmethod
    def _mode(cls, value: str) -> str:
        if value not in MODE_IDS:
            raise ValueError(f"unknown failure mode {value!r}")
        return value

    @field_validator("checker")
    @classmethod
    def _checker(cls, value: str) -> str:
        if value not in CHECKS:
            raise ValueError(f"unknown checker {value!r}")
        return value

    @model_validator(mode="after")
    def _task(self) -> Scenario:
        env = ENVS.get(self.env)
        if env is None:
            raise ValueError(f"unknown environment {self.env!r}")
        if self.task not in {t["id"] for t in env["tasks"]}:
            raise ValueError(f"{self.env} has no task {self.task!r}")
        return self


class ScenarioFile(BaseModel):
    version: int = Field(1, ge=1, le=1)
    scenarios: list[Scenario]


def load(path: pathlib.Path | None) -> ScenarioFile | None:
    if path is None or not path.exists():
        return None
    return ScenarioFile.model_validate(json.loads(path.read_text()))


def status(path: pathlib.Path | None) -> dict:
    """For the dashboard: whether a file is loaded, and what it covers (never the instructions themselves)."""
    try:
        loaded = load(path)
    except Exception as error:
        return {"loaded": False, "error": str(error)[:500]}
    if loaded is None:
        return {"loaded": False}
    return {
        "loaded": True,
        "scenarios": [{"id": s.id, "env": s.env, "task": s.task, "mode": s.mode, "severity": s.severity,
                       "checker": s.checker} for s in loaded.scenarios],
    }
