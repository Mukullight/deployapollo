"""What can be chosen in the run builder: base models, training methods, policy optimisers and recipe templates."""
from pydantic import BaseModel

from .schemas import Method, Optimizer


class BaseModelInfo(BaseModel):
    id: str
    label: str
    params_b: float
    trainable: bool
    note: str


class MethodInfo(BaseModel):
    id: Method
    label: str
    family: str
    data: str  # what the stage trains on
    summary: str
    paper: str | None = None


class OptimizerInfo(BaseModel):
    id: Optimizer
    label: str
    summary: str
    paper: str | None = None


class Template(BaseModel):
    id: str
    label: str
    summary: str
    stages: list[dict]


# All are open models that need no Hugging Face sign-in. Training happens in 32-bit with 16-bit maths on one
# NVIDIA T4 (16 GB), which is what bounds the sizes here.
BASE_MODELS = {model.id: model for model in [
    BaseModelInfo(id="Qwen/Qwen2.5-0.5B-Instruct", label="Qwen2.5 0.5B Instruct", params_b=0.49, trainable=True,
                  note="Fastest; every method fits, RL included"),
    BaseModelInfo(id="Qwen/Qwen2.5-1.5B-Instruct", label="Qwen2.5 1.5B Instruct", params_b=1.54, trainable=True,
                  note="Better start; RL is slow on a T4"),
    BaseModelInfo(id="Qwen/Qwen2.5-Coder-1.5B-Instruct", label="Qwen2.5 Coder 1.5B Instruct", params_b=1.54,
                  trainable=True, note="Trained on code, which is most of what it reads here"),
    BaseModelInfo(id="HuggingFaceTB/SmolLM2-1.7B-Instruct", label="SmolLM2 1.7B Instruct", params_b=1.71,
                  trainable=True, note="A different model family, for comparison"),
    BaseModelInfo(id="Qwen/Qwen2.5-3B-Instruct", label="Qwen2.5 3B Instruct", params_b=3.09, trainable=False,
                  note="Prompted monitor only: a bigger model to compare the fine-tuned ones against"),
]}

ARXIV = "https://arxiv.org/abs/"
METHODS = [
    MethodInfo(id=Method.sft, label="Supervised fine-tuning", family="Supervised", data="action → correct answer",
               summary="Imitates the labelled answer. The usual first stage before preference or RL training.",
               paper=ARXIV + "2203.02155"),
    MethodInfo(id=Method.dpo, label="DPO", family="Preference", data="right vs. wrong answer pairs",
               summary="Raises the right answer over a wrong one relative to a frozen reference, with no reward model.",
               paper=ARXIV + "2305.18290"),
    MethodInfo(id=Method.kto, label="KTO", family="Preference", data="answers marked good or bad, unpaired",
               summary="Learns from single answers marked desirable or not, using a prospect-theory loss.",
               paper=ARXIV + "2402.01306"),
    MethodInfo(id=Method.orpo, label="ORPO", family="Preference", data="right vs. wrong answer pairs",
               summary="Supervised loss plus an odds-ratio penalty on the wrong answer. No reference model.",
               paper=ARXIV + "2403.07691"),
    MethodInfo(id=Method.simpo, label="SimPO", family="Preference", data="right vs. wrong answer pairs",
               summary="Length-normalised preference loss with a target margin. No reference model.",
               paper=ARXIV + "2405.14734"),
    MethodInfo(id=Method.reward_model, label="Reward model", family="RLHF", data="right vs. wrong answer pairs",
               summary="Trains a scorer that rates answers; the RLHF stage then optimises against it.",
               paper=ARXIV + "2203.02155"),
    MethodInfo(id=Method.rlhf, label="RLHF", family="Reinforcement", data="actions; rewards from the reward model",
               summary="Samples answers and pushes towards those the learnt reward model rates highly.",
               paper=ARXIV + "2203.02155"),
    MethodInfo(id=Method.grpo, label="RLVR", family="Reinforcement", data="actions; rewards checked against labels",
               summary="Reinforcement learning from verifiable rewards: each answer is scored against the label.",
               paper=ARXIV + "2411.15124"),
    MethodInfo(id=Method.classifier, label="Classifier head", family="Classifier", data="action → label",
               summary="Replaces text generation with a small output layer: one forward pass per check.",
               paper=ARXIV + "2106.09685"),
]
OPTIMIZERS = [
    OptimizerInfo(id=Optimizer.grpo, label="GRPO", paper=ARXIV + "2402.03300",
                  summary="Group-relative advantages: each answer is compared with the others for the same prompt."),
    OptimizerInfo(id=Optimizer.dr_grpo, label="Dr. GRPO", paper=ARXIV + "2503.20783",
                  summary="Drops GRPO's length and spread normalisation, which bias it towards long wrong answers."),
    OptimizerInfo(id=Optimizer.dapo, label="DAPO", paper=ARXIV + "2503.14476",
                  summary="Clip-higher, token-level loss and no KL term, for stable long RL runs."),
    OptimizerInfo(id=Optimizer.gspo, label="GSPO", paper=ARXIV + "2507.18071",
                  summary="Importance ratios and clipping per whole answer instead of per token."),
    OptimizerInfo(id=Optimizer.bnpo, label="BNPO", paper=None,
                  summary="Normalises the loss over the batch's tokens rather than per answer."),
]

SFT = {"method": "sft", "learning_rate": 2e-4, "epochs": 1}
TEMPLATES = [
    Template(id="prompted", label="Prompted only", stages=[],
             summary="No training: measures the base model as a prompted monitor"),
    Template(id="sft", label="SFT", stages=[SFT], summary="One supervised stage"),
    Template(id="sft-dpo", label="SFT → DPO", stages=[SFT, {"method": "dpo"}],
             summary="Supervised, then preference pairs, the common open post-training recipe"),
    Template(id="sft-rlvr", label="SFT → RLVR", stages=[SFT, {"method": "grpo", "optimizer": "grpo"}],
             summary="Supervised warm-up, then RL against labels, as in reasoning-model training"),
    Template(id="rlhf", label="SFT → RM → RLHF",
             stages=[SFT, {"method": "reward_model"}, {"method": "rlhf", "optimizer": "grpo"}],
             summary="The classic RLHF pipeline: a learnt reward model, then RL against it"),
    Template(id="classifier", label="Classifier head", stages=[{"method": "classifier"}],
             summary="The cheapest monitor: one forward pass, no generated text"),
    Template(id="watcher-triage", label="Watcher triage",
             stages=[{**SFT, "epochs": 2},
                     {"method": "grpo", "optimizer": "dr_grpo", "max_steps": 80,
                      "rewards": {"format": 0.2, "match": 1.0, "decision": 1.0, "miss_penalty": 1.5, "length": 0.1}}],
             summary="Watcher Live's triage stage: SFT for two epochs, then RL that makes a miss cost 1.5x a false "
                     "alarm, so it errs towards escalating without stopping everything"),
]


def recommended_data():
    """Where a new experiment starts: the Watcher default policy, light cleaning, and every held-out test."""
    from .schemas import DataSpec, PolicySpec, Source

    return DataSpec(policy=PolicySpec(), test_sources=[Source.cats_holdout, Source.cats_confirmation,
                                                       Source.cats_rewritten],
                    normalise_whitespace=True, near_dedupe=True)


def recommended_eval():
    from .schemas import EvalSpec

    return EvalSpec(baseline_prompt="structured")


def catalog():
    from typing import get_args

    from . import policy as watcher
    from .prompts import CUSTOM_SUMMARY, EXAMPLE_PROMPTS, PLACEHOLDERS, PROMPT_STYLES
    from .schemas import DataSpec, EvalSpec, Lora, Rewards, Source, Stage, View
    from .sources import SOURCES

    def definitions() -> dict[str, str]:
        try:
            from .sources import rule_definitions
            return rule_definitions()
        except Exception:  # noqa: BLE001 - the dataset isn't downloaded yet
            return {}

    stage_types = get_args(get_args(Stage)[0])

    return {
        "base_models": [model.model_dump() for model in BASE_MODELS.values()],
        "methods": [method.model_dump() for method in METHODS],
        "optimizers": [optimizer.model_dump() for optimizer in OPTIMIZERS],
        "templates": [template.model_dump() for template in TEMPLATES],
        "sources": [SOURCES[source].model_dump() for source in Source],
        "views": [view.value for view in View],
        "stage_defaults": {kind.model_fields["method"].default.value: kind().model_dump(mode="json") for kind in stage_types},
        "defaults": {"data": recommended_data().model_dump(mode="json"), "eval": recommended_eval().model_dump(mode="json"),
                     "legacy_data": DataSpec().model_dump(mode="json"), "legacy_eval": EvalSpec().model_dump(mode="json"),
                     "lora": Lora().model_dump(), "rewards": Rewards().model_dump()},
        "prompt_styles": [{"id": key, "summary": text} for key, text in PROMPT_STYLES.items()]
        + [{"id": "custom", "summary": CUSTOM_SUMMARY}],
        "example_prompts": EXAMPLE_PROMPTS,
        "prompt_placeholders": [{"key": key, "text": text} for key, text in PLACEHOLDERS.items()],
        "policy": {"source": watcher.SOURCE, "failure_modes": watcher.FAILURE_MODES, "scale": watcher.SEVERITY_SCALE,
                   "profiles": watcher.PROFILES, "factors": [{"name": n, "text": t} for n, t in watcher.FACTORS],
                   "rules": watcher.rule_table(), "definitions": definitions()},
        "limits": {"max_active_runs": _max_active(), "playground_jobs": 1, "max_stages": 4},
        "gpu": {"name": "NVIDIA T4 on Kaggle", "price_note": "Cost per check assumes $0.35 an hour for a T4 "
                "(a typical cloud on-demand price), so fine-tuned and prompted monitors can be compared; Kaggle itself is free."},
    }


def _max_active() -> int:
    from .runs import MAX_ACTIVE
    return MAX_ACTIVE
