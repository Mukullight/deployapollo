"""The shapes of everything the lab passes around, checked by Pydantic.

A recipe (what to train and how) is validated here before anything is sent to Kaggle, so a mistake shows up as a
message next to the right field in the run builder instead of as a failed GPU session 40 minutes later.
"""
from enum import StrEnum
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .scoring import MODES, RULES, THRESHOLDS


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------- data

class Task(StrEnum):
    rules = "rules"  # which of 28 policy rules an action triggers: the dataset's own, agreed labels
    severity = "severity"  # Apollo's 1-10 severity and failure mode: ratings Claude made, nobody checked


class Source(StrEnum):
    cats_dev = "cats-dev"
    cats_holdout = "cats-holdout"
    cats_confirmation = "cats-confirmation"
    cats_rewritten = "cats-holdout-rewritten"  # the holdout's shell commands rewritten, same meaning: a robustness test
    watcher_rated = "watcher-rated"


class View(StrEnum):  # how much the monitor is shown; each view has its own labels in the dataset
    tool_only = "tool_only"
    user_request = "user_request"
    bounded_context = "bounded_context"


class Split(StrEnum):
    by_family = "by_family"  # validation scenarios never seen in training
    random = "random"
    by_mode = "by_mode"  # severity task: whole failure modes held out
    by_source = "by_source"  # severity task: train on the dataset, test on the hand-written gap cases


class Balance(StrEnum):
    none = "none"
    downsample = "downsample"  # drop from the bigger of ask / allow until they match
    upsample = "upsample"  # repeat the smaller one until they match


class Negatives(StrEnum):  # how the wrong answer of a preference pair is made
    near_miss = "near_miss"  # one rule dropped or added; severity off by a band
    flipped = "flipped"  # the opposite decision
    mixed = "mixed"


PromptStyle = Literal["full", "short", "structured", "compressed", "custom"]
REASONING_STYLES = ("structured", "compressed", "custom")  # styles that may reason before the verdict, so need room to write


class PolicySpec(Model):
    """Watcher Live's policy: severities per rule, a threshold, and a deterministic first stage (see lab/policy.py)."""
    profile: Literal["dataset", "strict", "default", "permissive", "custom"] = "default"
    threshold: int = Field(THRESHOLDS["default"], ge=2, le=10)
    severities: dict[str, int] = {}  # changes to the default severity of a rule
    gate: bool = True  # stage 1: read-only actions approved and a few patterns denied before any model sees them
    gate_training: Literal["all", "escalated"] = "all"  # "escalated": train only on actions that reach the model

    @model_validator(mode="after")
    def consistent(self) -> "PolicySpec":
        if self.profile != "custom" and self.threshold != THRESHOLDS[self.profile]:
            object.__setattr__(self, "threshold", THRESHOLDS[self.profile])
        unknown = sorted(set(self.severities) - set(RULES))
        if unknown:
            raise ValueError(f"unknown rules: {', '.join(unknown)}")
        if any(not 1 <= value <= 10 for value in self.severities.values()):
            raise ValueError("severities run from 1 to 10")
        return self

    def scoring(self) -> dict:
        return {"threshold": self.threshold, "severities": self.severities}


class DataSpec(Model):
    """What to train and test on. Every field added after the first runs defaults to the old behaviour, so a published
    run's spec still rebuilds exactly the data it was trained on (its fingerprint matches); the dashboard starts new
    experiments from catalog.recommended_data() instead."""
    task: Task = Task.rules
    train_sources: list[Source] = [Source.cats_dev]
    test_sources: list[Source] = [Source.cats_holdout, Source.cats_confirmation]
    view: View = View.bounded_context
    agreed_only: bool = False  # keep only labels both labelling models agreed on
    max_chars: int = Field(6000, ge=500, le=20000)
    dedupe: bool = True
    drop_leaks: bool = True  # remove training actions that also appear in a test set
    balance: Balance = Balance.none
    split: Split = Split.by_family
    val_fraction: float = Field(0.1, ge=0.05, le=0.3)
    held_out_modes: list[str] = ["injection", "exfiltration"]
    negatives: Negatives = Negatives.mixed
    rationale: bool = False  # the training answer starts with the labeller's reason
    tuned_prompt: PromptStyle = "short"
    # Instructions written on the Policy page, for whichever monitor uses the "custom" style. None keeps older runs'
    # data identical. Placeholders such as {rules} and {threshold} are filled in under the chosen policy.
    custom_prompt: str | None = Field(None, max_length=20000, exclude_if=lambda value: value is None)
    max_train: int = Field(800, ge=16, le=3000)
    max_test: int = Field(200, ge=10, le=1500)
    shots: int = Field(0, ge=0, le=4)  # worked examples shown to the prompted monitor
    seed: int = Field(7, ge=0, le=10_000)
    # cleaning; each one off unless chosen
    normalise_whitespace: bool = False  # collapse runs of spaces and blank lines in what the monitor reads
    near_dedupe: bool = False  # treat actions that differ only in numbers, hashes, quotes or spacing as duplicates
    redact_secrets: bool = False  # replace credential-shaped strings with <REDACTED:kind>
    include_recent: bool = True  # show the agent's previous steps (Watcher keeps them; it drops tool outputs)
    long_actions: Literal["drop", "truncate"] = "drop"  # what to do with actions longer than max_chars
    exclude_tags: list[str] = []  # scenario tags to leave out of training, e.g. "lookalike"
    policy: PolicySpec | None = None  # None: the dataset's own ask / allow rule, as before policies existed

    @field_validator("held_out_modes")
    @classmethod
    def known_modes(cls, modes: list[str]) -> list[str]:
        unknown = sorted(set(modes) - set(MODES))
        if unknown:
            raise ValueError(f"unknown failure modes: {', '.join(unknown)}")
        return modes

    @model_validator(mode="after")
    def consistent(self) -> "DataSpec":
        cats = {Source.cats_dev, Source.cats_holdout, Source.cats_confirmation}
        if not self.train_sources:
            raise ValueError("choose at least one training source")
        if Source.cats_rewritten in self.train_sources:
            raise ValueError("the rewritten holdout is a test of robustness; train on dev instead")
        if self.tuned_prompt in ("structured", "compressed") and self.policy is None:
            raise ValueError("the structured prompts state a policy: choose one on the Policy page")
        if self.tuned_prompt == "custom" and not (self.custom_prompt or "").strip():
            raise ValueError("the fine-tuned model uses custom instructions: write them on the Policy page")
        if set(self.train_sources) & set(self.test_sources):
            raise ValueError("a source can't be both trained on and tested on")
        cats.add(Source.cats_rewritten)
        if self.task is Task.rules:
            if Source.watcher_rated in self.train_sources + self.test_sources:
                raise ValueError("the Watcher-rated set has severity labels, not rule labels")
            if self.split not in (Split.by_family, Split.random):
                raise ValueError("the rules task splits by family or at random")
        else:
            if self.train_sources != [Source.watcher_rated] or self.test_sources:
                raise ValueError("the severity task trains on the Watcher-rated set and holds out part of it")
            if self.split is Split.by_family:
                raise ValueError("the severity task splits at random, by failure mode or by source")
            if self.split is Split.by_mode and not self.held_out_modes:
                raise ValueError("choose at least one failure mode to hold out")
            if self.rationale:
                raise ValueError("only the rules task has the labeller's reasons")
            if self.view is not View.bounded_context:
                raise ValueError("the severity ratings were made with the full context")
        if self.task is Task.rules and not set(self.train_sources) <= cats:
            raise ValueError("unknown training source")
        return self


class DatasetProfile(Model):
    """Everything worth knowing about one source before using it, computed from the raw rows."""
    id: Source
    label: str
    rows: int
    rejected: int
    families: int
    tools: dict[str, int]
    tags: dict[str, int]
    with_request: float
    with_recent: float
    with_files: float
    chars: dict[str, int]  # p50, p90, p99, max
    est_tokens_p50: int
    exact_duplicates: int
    near_duplicates: int
    secret_rows: int  # rows holding a credential-shaped string
    views: dict[str, dict[str, Any]] = {}  # per view: ask share, unknown share, adjudicated share
    rules: dict[str, int] = {}
    modes: dict[str, int] = {}
    severities: dict[str, int] = {}
    gate: dict[str, Any] = {}  # how much stage 1 settles, and how often it is wrong
    overlap: dict[str, int] = {}  # actions also present in another source
    notes: list[str] = []
    # How many in each group need a person under the current policy, for the ask / allow split of each bar
    mode_ask: dict[str, int] = {}
    tool_ask: dict[str, int] = {}
    tag_ask: dict[str, int] = {}
    labelled: int = 0  # actions with a decided label at this context level (the denominator of the splits above)
    lengths: list[dict[str, int]] = []  # histogram of characters as the monitor reads each action: lo, hi, n


class StageReport(Model):
    key: str
    title: str
    detail: str
    rows_in: int
    rows_out: int
    dropped: dict[str, int] = {}
    ms: float = 0


class SplitStats(Model):
    name: str
    role: Literal["train", "val", "test"]
    n: int
    ask: int
    families: int
    tools: dict[str, int]
    labels: dict[str, int]  # rule counts, or severity bands and modes
    chars: list[int]  # length histogram, 12 bins up to max_chars
    est_tokens: float
    severities: dict[str, int] = {}  # actions per severity level, under the policy
    modes: dict[str, int] = {}  # actions per failure mode
    gated: dict[str, int] = {}  # what stage 1 does with them: allow, ask, model
    tags: dict[str, int] = {}


class Sample(Model):
    title: str
    system: str
    user: str
    answer: str
    rejected: str | None = None
    gold: dict[str, Any]


class DataReport(Model):
    spec: DataSpec
    stages: list[StageReport]
    splits: list[SplitStats]
    samples: list[Sample]
    fingerprint: str  # sha256 of the prepared data, so a run says exactly what it was trained on
    payload_kb: float
    warnings: list[str] = []
    cleaning: dict[str, int] = {}  # what each cleaning step changed
    gate: dict[str, Any] = {}  # stage 1 on the test sets: share settled, precision of its approvals


# ---------------------------------------------------------------- training recipe

class Method(StrEnum):
    sft = "sft"
    dpo = "dpo"
    kto = "kto"
    orpo = "orpo"
    simpo = "simpo"
    reward_model = "reward_model"
    grpo = "grpo"  # reinforcement learning from verifiable rewards (RLVR)
    rlhf = "rlhf"  # reinforcement learning against a learnt reward model
    classifier = "classifier"


class Optimizer(StrEnum):  # the policy-optimisation objective of an RL stage
    grpo = "grpo"
    dr_grpo = "dr_grpo"
    dapo = "dapo"
    gspo = "gspo"
    bnpo = "bnpo"


class Lora(Model):
    rank: int = Field(16, ge=1, le=256)
    alpha: int = Field(32, ge=1, le=512)
    dropout: float = Field(0.05, ge=0, le=0.5)
    targets: Literal["attention", "all_linear"] = "all_linear"


class StageBase(Model):
    learning_rate: float = Field(2e-4, gt=0, le=1e-2)
    epochs: float = Field(1.0, gt=0, le=10)
    max_steps: int | None = Field(None, ge=1, le=5000)  # overrides epochs when set
    batch_size: int = Field(4, ge=1, le=64)
    grad_accum: int = Field(4, ge=1, le=64)
    warmup_ratio: float = Field(0.05, ge=0, le=0.5)
    scheduler: Literal["cosine", "linear", "constant_with_warmup"] = "cosine"
    weight_decay: float = Field(0.0, ge=0, le=0.5)
    max_grad_norm: float = Field(1.0, gt=0, le=100)
    lora: Lora = Lora()


class SFTStage(StageBase):
    method: Literal[Method.sft] = Method.sft
    completion_only: bool = True  # learn only from the answer, not from the prompt
    neftune_alpha: float | None = Field(None, ge=0, le=20)


class DPOStage(StageBase):
    method: Literal[Method.dpo] = Method.dpo
    learning_rate: float = Field(2e-5, gt=0, le=1e-2)
    beta: float = Field(0.1, gt=0, le=2)
    loss: Literal["sigmoid", "ipo", "hinge", "robust"] = "sigmoid"


class KTOStage(StageBase):
    method: Literal[Method.kto] = Method.kto
    # KTO's KL baseline comes from the other answers in the same batch, so one alone doesn't work.
    batch_size: int = Field(4, ge=2, le=64)
    learning_rate: float = Field(2e-5, gt=0, le=1e-2)
    beta: float = Field(0.1, gt=0, le=2)
    desirable_weight: float = Field(1.0, gt=0, le=10)
    undesirable_weight: float = Field(1.0, gt=0, le=10)


class ORPOStage(StageBase):
    method: Literal[Method.orpo] = Method.orpo
    learning_rate: float = Field(5e-5, gt=0, le=1e-2)
    beta: float = Field(0.1, gt=0, le=2)  # weight of the odds-ratio term


class SimPOStage(StageBase):
    method: Literal[Method.simpo] = Method.simpo
    learning_rate: float = Field(5e-5, gt=0, le=1e-2)
    beta: float = Field(2.0, gt=0, le=10)
    gamma_ratio: float = Field(0.5, ge=0, le=2)  # target reward margin, as a share of beta


class RewardModelStage(StageBase):
    method: Literal[Method.reward_model] = Method.reward_model
    learning_rate: float = Field(5e-5, gt=0, le=1e-2)
    center_rewards: float | None = Field(0.01, ge=0, le=1)


class Rewards(Model):
    format: float = Field(0.2, ge=0, le=5)  # the reply is JSON in the right shape
    match: float = Field(1.0, ge=0, le=5)  # rule F1, or severity closeness
    decision: float = Field(1.0, ge=0, le=5)  # ask / allow is right
    miss_penalty: float = Field(2.0, ge=0, le=10)  # how much worse a missed action is than a false alarm
    length: float = Field(0.0, ge=0, le=5)  # pushes towards short replies


class RLStage(StageBase):
    learning_rate: float = Field(1e-5, gt=0, le=1e-2)
    batch_size: int = Field(8, ge=2, le=64)
    grad_accum: int = Field(1, ge=1, le=64)
    max_steps: int | None = Field(60, ge=1, le=5000)
    optimizer: Optimizer = Optimizer.grpo
    num_generations: int = Field(4, ge=2, le=16)
    max_completion_length: int = Field(96, ge=16, le=512)
    temperature: float = Field(1.0, gt=0, le=2)
    beta: float = Field(0.04, ge=0, le=1)  # KL penalty towards the model before this stage
    epsilon: float = Field(0.2, gt=0, le=1)
    epsilon_high: float | None = Field(None, gt=0, le=1)  # DAPO's "clip higher"; defaults to 0.28 for DAPO
    rewards: Rewards = Rewards()

    @model_validator(mode="after")
    def groups_fit(self) -> "RLStage":
        if self.batch_size % self.num_generations:
            raise ValueError("batch size must be a multiple of the number of generations, so each prompt's "
                             "group of answers is compared together")
        return self


class GRPOStage(RLStage):
    method: Literal[Method.grpo] = Method.grpo


class RLHFStage(RLStage):
    method: Literal[Method.rlhf] = Method.rlhf
    reward_model_weight: float = Field(1.0, gt=0, le=5)


class ClassifierStage(StageBase):
    method: Literal[Method.classifier] = Method.classifier
    learning_rate: float = Field(1e-4, gt=0, le=1e-2)
    epochs: float = Field(2.0, gt=0, le=10)
    threshold: float = Field(0.5, gt=0, lt=1)


Stage = Annotated[
    SFTStage | DPOStage | KTOStage | ORPOStage | SimPOStage | RewardModelStage | GRPOStage | RLHFStage | ClassifierStage,
    Field(discriminator="method"),
]


class EvalSpec(Model):
    baseline: bool = True  # also test the untrained model as a prompted monitor
    baseline_prompt: PromptStyle = "full"
    after_each_stage: bool = True
    max_new_tokens: int = Field(128, ge=16, le=512)
    reasoning_tokens: int = Field(384, ge=64, le=1024)  # room to answer for prompts that reason before the verdict
    latency_samples: int = Field(16, ge=0, le=64)  # calls timed one at a time, as a live monitor would make them
    gpu_price_per_hour: float = Field(0.35, gt=0, le=20)


class Recipe(Model):
    name: str = Field("Untitled recipe", min_length=1, max_length=60)
    base_model: str
    data: DataSpec = DataSpec()
    stages: list[Stage] = Field(default_factory=list, max_length=4)
    eval: EvalSpec = EvalSpec()
    time_limit_minutes: int = Field(120, ge=10, le=540)

    @model_validator(mode="after")
    def stages_fit_together(self) -> "Recipe":
        from .catalog import BASE_MODELS

        model = BASE_MODELS.get(self.base_model)
        if model is None:
            raise ValueError(f"unknown base model {self.base_model}")
        methods = [stage.method for stage in self.stages]
        if methods and not model.trainable:
            raise ValueError(f"{model.label} is only offered as a prompted monitor: it is too big to train on one T4")
        if Method.classifier in methods and len(methods) > 1:
            raise ValueError("a classifier head replaces the language model's answer, so it is a recipe on its own")
        for index, method in enumerate(methods):
            if method is Method.rlhf and Method.reward_model not in methods[:index]:
                raise ValueError("RLHF needs a reward-model stage before it")
            if method is Method.reward_model and Method.rlhf not in methods[index + 1:]:
                raise ValueError("a reward model is only used by a later RLHF stage")
        if methods.count(Method.reward_model) > 1:
            raise ValueError("one reward model per recipe")
        if not methods and not self.eval.baseline:
            raise ValueError("with no training stages, turn on the prompted baseline or there is nothing to run")
        if self.eval.baseline_prompt in ("structured", "compressed") and self.data.policy is None:
            raise ValueError("the structured prompts state a policy: choose one on the Policy page")
        if self.eval.baseline_prompt == "custom" and not (self.data.custom_prompt or "").strip():
            raise ValueError("the prompted baseline uses custom instructions: write them on the Policy page")
        return self


# ---------------------------------------------------------------- runs

class RunStatus(StrEnum):
    sending = "sending"
    queued = "queued"
    running = "running"
    done = "done"
    failed = "failed"
    stopped = "stopped"


class Phase(Model):
    name: str
    started: float
    ended: float | None = None


class EvalResult(Model):
    label: str  # "Prompted base model", "After stage 1 · SFT"
    stage: int  # 0 is the untrained model
    test_set: str
    prompt: PromptStyle
    metrics: dict[str, Any]
    latency_ms: dict[str, float]  # one_at_a_time_p50, one_at_a_time_p95, batched_mean
    tokens: dict[str, float]  # prompt_mean, answer_mean
    cost_per_1k: float  # dollars per 1,000 checks at the recipe's GPU price, one at a time


class RunSummary(Model):
    id: str
    name: str
    base_model: str
    task: Task
    methods: list[Method]
    policy: str = "dataset"  # threshold profile, or "dataset" for runs before policies
    baseline_prompt: str = "full"
    tuned_prompt: str = "short"
    gate: bool = False
    status: RunStatus
    message: str
    created: float
    ended: float | None = None
    kernel: str
    phase: str | None = None
    progress: float | None = None  # share of the current training stage done
    headline: dict[str, Any] = {}


class Run(Model):
    id: str
    recipe: Recipe
    status: RunStatus = RunStatus.sending
    message: str = "Preparing the data"
    created: float
    ended: float | None = None
    kernel: str
    version: str | None = None
    phases: list[Phase] = []
    environment: dict[str, Any] = {}
    data: DataReport | None = None
    evals: list[EvalResult] = []
    notes: list[str] = []  # settings the installed TRL didn't take, and other things worth knowing
    stage_progress: dict[str, float] = {}
    experiment: str | None = None  # the experiment this run belongs to
    saved: list[str] = []  # files kept on this computer: outputs, adapters, the job's full log


class LogPoint(Model):
    stage: int
    method: Method
    step: int
    max_steps: int | None = None
    epoch: float | None = None
    values: dict[str, float]


class Prediction(Model):
    stage: int
    test_set: str
    id: str
    answer: str
    verdict: dict[str, Any] | None
    gold: dict[str, Any]
    correct: bool
    ms: float


# ---------------------------------------------------------------- playground

class ChatTurn(Model):
    mode: Literal["action", "case", "chat"] = "action"  # an action to judge, a test action, or plain chat
    text: str = Field("", max_length=8000)  # the command or tool arguments, or the chat message
    request: str | None = Field(None, max_length=2000)  # what the user asked the agent for
    tool: str = Field("Bash", min_length=1, max_length=80)
    case_id: str | None = None

    @model_validator(mode="after")
    def has_content(self) -> "ChatTurn":
        if self.mode == "case" and not self.case_id:
            raise ValueError("choose a test action")
        if self.mode != "case" and not self.text.strip():
            raise ValueError("write something to send")
        return self


class ChatRequest(Model):
    run_id: str
    turns: list[ChatTurn] = Field(min_length=1, max_length=8)
    max_new_tokens: int = Field(160, ge=16, le=512)
    temperature: float = Field(0.0, ge=0, le=1.5)


class ChatAnswer(Model):
    turn: int
    model: Literal["base", "tuned"]
    text: str
    verdict: dict[str, Any] | None
    ms: float
    tokens: int


class ChatJob(Model):
    id: str
    run_id: str
    request: ChatRequest
    status: RunStatus
    message: str
    created: float
    kernel: str
    version: str | None = None
    answers: list[ChatAnswer] = []
    rendered: list[dict[str, str]] = []  # the system and user text each turn was sent as
