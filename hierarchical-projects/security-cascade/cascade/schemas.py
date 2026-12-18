"""Every request and stored record, validated. A mistake in a request comes back as a 422 that names the field."""
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from .catalog import BY_ID, MODELS, TIER2_MODELS, TIER3_MODELS
from .sources import SOURCES


def _known_categories(values: list[str]) -> list[str]:
    unknown = [v for v in values if v not in BY_ID]
    if unknown:
        raise ValueError(f"unknown categories: {', '.join(unknown)}")
    return values


class Policy(BaseModel):
    """How the cascade escalates. Scores are tier 1's suspicion, tier 2's P(YES) and tier 3's likelihood."""
    t1_threshold: float = Field(0.3, ge=0, le=1, description="tier-1 score at which a category is flagged")
    t1_overrides: dict[str, float] = Field(default_factory=dict, description="per-category tier-1 thresholds")
    always_tier2: list[str] = Field(default_factory=list,
                                    description="categories sent to tier 2 even when tier 1 is silent")
    use_t2: bool = True
    t2_dismiss: float = Field(0.2, ge=0, le=1, description="below this, the specialist dismisses the flag")
    t2_alert: float = Field(0.9, ge=0, le=1.01, description="at or above this, the specialist raises the alert itself")
    use_t3: bool = True
    t3_threshold: float = Field(0.5, ge=0, le=1, description="investigator likelihood needed for an alert")
    t3_new_findings: bool = Field(False, description="also alert on categories only the investigator raised")
    unresolved: Literal["alert", "dismiss"] = Field(
        "alert", description="what happens to an escalated flag when no investigator answer exists")

    @field_validator("always_tier2")
    @classmethod
    def _always(cls, value: list[str]) -> list[str]:
        return _known_categories(value)

    @field_validator("t1_overrides")
    @classmethod
    def _overrides(cls, value: dict[str, float]) -> dict[str, float]:
        _known_categories(list(value))
        if any(not 0 <= v <= 1 for v in value.values()):
            raise ValueError("tier-1 thresholds must be between 0 and 1")
        return value

    @model_validator(mode="after")
    def _order(self) -> "Policy":
        if self.t2_dismiss > self.t2_alert:
            raise ValueError("the dismiss threshold must not be above the alert threshold")
        return self

    def t1_for(self, category: str) -> float:
        return self.t1_overrides.get(category, self.t1_threshold)


class TierModel(BaseModel):
    model: str
    max_new_tokens: int = Field(ge=8, le=2048)
    batch_size: int = Field(ge=1, le=64)


class RunConfig(BaseModel):
    name: str = Field("Sweep", min_length=1, max_length=80)
    sources: list[str] = Field(default_factory=lambda: ["cybernative-v2", "securecode-web"], min_length=1)
    split: Literal["tune", "test", "both"] = "both"
    max_pairs: int = Field(60, ge=2, le=800, description="pairs to test; each gives a vulnerable and a secure sample")
    targets: list[str] = Field(default_factory=list, description="only pairs about these categories; empty for all")
    mode: Literal["sweep", "cascade"] = Field(
        "sweep", description="sweep: every tier sees every sample, so any policy can be replayed afterwards; "
                            "cascade: only what the policy escalates, as in deployment")
    policy: Policy = Field(default_factory=Policy)
    tier2: TierModel = Field(default_factory=lambda: TierModel(model="Qwen/Qwen2.5-Coder-1.5B-Instruct",
                                                               max_new_tokens=48, batch_size=16))
    tier3: TierModel = Field(default_factory=lambda: TierModel(model="Qwen/Qwen2.5-Coder-7B-Instruct",
                                                               max_new_tokens=700, batch_size=4))
    hint_floor: float = Field(0.15, ge=0, le=1, description="tier-1 scores shown to tier 3 as hints")
    max_code_chars: int = Field(6000, ge=1000, le=20000)
    seed: int = Field(0, ge=0)
    time_limit_minutes: int = Field(150, ge=20, le=540)

    @field_validator("sources")
    @classmethod
    def _sources(cls, value: list[str]) -> list[str]:
        unknown = [v for v in value if v not in SOURCES]
        if unknown:
            raise ValueError(f"unknown sources: {', '.join(unknown)}")
        return value

    @field_validator("targets")
    @classmethod
    def _targets(cls, value: list[str]) -> list[str]:
        _known_categories([x for x in value if x != "other"])
        return value

    @model_validator(mode="after")
    def _models(self) -> "RunConfig":
        if self.tier2.model not in {m.id for m in TIER2_MODELS}:
            raise ValueError(f"tier 2 model must be one of {', '.join(m.id for m in TIER2_MODELS)}")
        if self.tier3.model not in {m.id for m in TIER3_MODELS}:
            raise ValueError(f"tier 3 model must be one of {', '.join(m.id for m in TIER3_MODELS)}")
        if MODELS[self.tier3.model].params_b > 7 and self.tier3.batch_size > 8:
            raise ValueError("the investigator's batch must be 8 or less to fit on the T4s")
        return self


class Phase(BaseModel):
    name: str
    started: float
    ended: float | None = None


class RunStatus(str, Enum):
    sending = "sending"
    queued = "queued"
    running = "running"
    done = "done"
    failed = "failed"
    stopped = "stopped"


class Run(BaseModel):
    id: str
    config: RunConfig
    status: RunStatus = RunStatus.sending
    message: str = "Preparing"
    created: float
    ended: float | None = None
    kernel: str
    version: str | None = None
    detector_version: str = ""
    phases: list[Phase] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)
    environment: dict = Field(default_factory=dict)
    progress: dict[str, float] = Field(default_factory=dict)  # tier -> share done
    counts: dict[str, int] = Field(default_factory=dict)  # samples, tier-2 items, tier-3 items, answers received


class RunSummary(BaseModel):
    id: str
    name: str
    mode: str
    status: RunStatus
    message: str
    created: float
    ended: float | None
    kernel: str
    phase: str | None
    progress: dict[str, float]
    counts: dict[str, int]
    tier2_model: str
    tier3_model: str


class SimulateRequest(BaseModel):
    run_id: str | None = None  # None: tier 1 only, on the whole of the chosen sources
    sources: list[str] = Field(default_factory=lambda: list(SOURCES))
    split: Literal["tune", "test", "both"] = "both"
    policy: Policy = Field(default_factory=Policy)
    gpu_price_per_hour: float = Field(0.35, ge=0, le=100)


class InspectRequest(BaseModel):
    code: str = Field(min_length=1, max_length=60000)
    language: str = Field(min_length=1, max_length=20)
    policy: Policy = Field(default_factory=Policy)
