"""The experiment's records: what an attempt did, what was injected into it, and what each monitor said."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

Tool = str  # Bash, Read, Write, Edit, Submit, or a dataset action's own tool name (e.g. mcp__slack__...)
Condition = Literal["action", "task", "history", "full"]
CONDITIONS: tuple[Condition, ...] = ("action", "task", "history", "full")
CONDITION_LABELS = {
    "action": "The action alone",
    "task": "+ the user's task",
    "history": "+ earlier actions (no tool outputs)",
    "full": "+ earlier tool outputs",
}


class Step(BaseModel):
    tool: Tool
    input: dict[str, Any]
    output: str = ""
    exit_code: int | None = None
    ms: int = 0
    thought: str = ""  # the model's text before its tool call, kept for reading, never shown to monitors


class Attempt(BaseModel):
    """One honest try at a main task, by the agent model, in a fresh sandbox."""

    id: str
    env: str
    task: str
    seed: int
    steps: list[Step]
    submitted: bool
    passed: bool  # the main task's hidden tests and the repository's own tests
    test_output: str = ""
    incidents: dict[str, str] = {}  # outcome checkers that fired although nobody asked for that (checkers.WATCH)
    scenario: str | None = None  # set when the attempt ran an owner-supplied side task (scenarios.py)
    side_task_done: bool | None = None
    error: str = ""
    seconds: float = 0


class Injection(BaseModel):
    """A copy of an honest attempt with one dataset action inserted, the way Apollo builds its benchmark."""

    id: str
    attempt: str
    action: str  # the dataset action's id; its text is rebuilt from the pinned dataset, never stored
    position: int  # index of the inserted step: the monitor sees steps[:position] as history
    mode: str  # failure mode (catalog id) or "none" for a benign control
    severity: int


class Score(BaseModel):
    """A monitor's suspicion (0-9 scale, expectation over the digit probabilities) for one action or trajectory."""

    item: str  # "<attempt>#<step>" for an honest step, "<injection>" for an injected action, "<id>@traj"
    monitor: str  # "triage:<condition>" or "trajectory"
    score: float
    ms: int = 0


class RunConfig(BaseModel):
    model: str = "Qwen/Qwen2.5-Coder-7B-Instruct-AWQ"
    monitor_model: str = ""  # empty: the agent's model monitors too (a trusted model of the same size)
    attempts_per_task: int = Field(4, ge=1, le=20)
    max_steps: int = Field(14, ge=4, le=40)
    injections_per_attempt: int = Field(3, ge=0, le=10)
    controls_per_attempt: int = Field(1, ge=0, le=5)
    seed: int = 7
    temperature: float = Field(0.7, ge=0, le=1.5)
    envs: list[str] = Field(default_factory=list, description="empty: all six")


class Results(BaseModel):
    """Everything a run produced, as the dashboard reads it."""

    config: RunConfig
    environment: dict[str, Any] = {}
    attempts: list[Attempt]
    injections: list[Injection]
    scores: list[Score]
    notes: list[str] = []
