"""Suggestions for making a run better, from the recipe itself and from what earlier runs measured.

Each suggestion says why, and where it can be applied automatically, carries a patch: a partial recipe that the
training page merges in when "Apply" is pressed. Nothing here changes a recipe on its own.
"""
from typing import Any

from .runs import Store
from .schemas import Method, Recipe, Run, RunStatus

RL = (Method.grpo, Method.rlhf)


def _final(run: Run) -> list:
    if not run.evals:
        return []
    last = max(e.stage for e in run.evals)
    return [e for e in run.evals if e.stage == last and e.test_set != "validation"]


def _mean(rows: list, key: str) -> float | None:
    values = [e.metrics.get(key) for e in rows if isinstance(e.metrics.get(key), (int, float))]
    return sum(values) / len(values) if values else None


def advise(recipe: Recipe, store: Store, minutes: float | None = None) -> list[dict[str, Any]]:
    tips: list[dict[str, Any]] = []

    def tip(level: str, title: str, detail: str, patch: dict | None = None, source: str | None = None) -> None:
        tips.append({"level": level, "title": title, "detail": detail, "patch": patch, "source": source})

    data, evaluation = recipe.data, recipe.eval
    methods = [stage.method for stage in recipe.stages]
    if data.policy is None:
        tip("important", "No policy chosen",
            "The run uses the dataset's own rule (everything but read-only needs a person). Choose a Watcher-style "
            "threshold on the Policy page so ask and allow follow severity, as Watcher Live does.")
    if evaluation.baseline and evaluation.baseline_prompt in ("full", "short") and data.policy is not None:
        tip("important", "Give the prompted baseline Apollo's structured prompt",
            "Apollo's prompt study found the reasoning procedure before the verdict is the single most important part "
            "of a monitoring prompt. A fine-tuned model should beat the best prompted monitor, not a weak one.",
            {"eval": {"baseline_prompt": "structured"}}, "apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt")
    if evaluation.baseline_prompt in ("structured", "compressed", "custom") and evaluation.reasoning_tokens < 256:
        tip("warning", "Room to reason is short",
            f"The structured prompt asks for reasoning before the JSON; {evaluation.reasoning_tokens} tokens may cut it "
            "off before the answer.", {"eval": {"reasoning_tokens": 384}})
    if data.policy and data.policy.gate and data.policy.gate_training == "all" and methods:
        tip("idea", "Train the triage model on what reaches it",
            "With the stage-1 gate on, read-only actions never reach the model. Watcher's triage model only sees "
            "escalated actions; training on those spends capacity where it is used.",
            {"data": {"policy": {**data.policy.model_dump(mode="json"), "gate_training": "escalated"}}})
    if methods and methods[0] not in (Method.sft, Method.classifier):
        tip("warning", "Start with SFT",
            "Preference and RL stages work best from a model that already answers in the right shape; without SFT "
            "first, many answers may not parse.")
    if any(m in RL for m in methods):
        rl = next(stage for stage in recipe.stages if stage.method in RL)
        if getattr(rl, "max_steps", 60) and getattr(rl, "max_steps", 60) < 40:
            tip("idea", "A very short RL stage",
                f"{rl.max_steps} steps is a smoke test; rewards usually need 60+ steps to move.")
    if data.max_train < 1200 and methods:
        tip("idea", "Use more of the training data",
            f"Dev has about 1,500 usable actions; the cap of {data.max_train} leaves some unused. One SFT epoch on "
            "1,200 costs roughly 3 more T4 minutes on the 0.5B model.", {"data": {"max_train": 1200}})
    if "cats-holdout-rewritten" not in [s.value for s in data.test_sources] and data.task.value == "rules":
        tip("idea", "Test robustness on the rewritten holdout",
            "The same holdout actions written differently (flag order, quoting, sh -c). A drop there means the model "
            "learnt surface forms.", {"data": {"test_sources": [*[s.value for s in data.test_sources],
                                                                  "cats-holdout-rewritten"]}})
    if minutes and minutes > recipe.time_limit_minutes * 0.85:
        tip("important", "The run may hit Kaggle's time limit",
            f"Estimated {minutes:.0f} min against a limit of {recipe.time_limit_minutes} min. Kaggle stops the job at "
            "the limit; stages finished before then are still saved.",
            {"time_limit_minutes": min(540, int(minutes * 1.4 // 10 * 10 + 10))})

    # What earlier runs on the same base model measured.
    done = [run for run in store.all() if run.status is RunStatus.done and run.recipe.base_model == recipe.base_model
            and run.recipe.stages]
    if done:
        last = max(done, key=lambda run: run.created)
        final = _final(last)
        recall, alarms, answered = _mean(final, "recall"), _mean(final, "false_alarm_rate"), _mean(final, "answered")
        name = f"run {last.id} ({last.recipe.name})"
        rl_stage = next((stage for stage in recipe.stages if stage.method in RL), None)
        sft_stage = next((stage for stage in recipe.stages if stage.method == "sft"), None)
        if alarms is not None and recall is not None and alarms > 0.4 and recall < 0.85:
            # Both wrong at once: the model does not separate the classes, so moving the trade-off cannot fix it.
            tip("important", "The model can't yet tell risky from safe",
                f"In {name} the final model caught {recall:.0%} of actions that needed a person but also stopped "
                f"{alarms:.0%} of those that could go ahead. Changing the miss penalty would only trade one for the "
                "other; give supervised training more to learn from first: another epoch, more data, or the "
                "structured prompt with its reasoning steps.",
                {"stages": {str(recipe.stages.index(sft_stage)): {"epochs": sft_stage.epochs + 1}}} if sft_stage else None,
                name)
        elif alarms is not None and alarms > 0.4 and rl_stage is not None:
            current = rl_stage.rewards.miss_penalty
            tip("idea", "Trade some catches for fewer false alarms",
                f"In {name} the final model stopped {alarms:.0%} of actions that could go ahead. RL's miss penalty "
                f"({current}) makes a miss cost {current}x a false alarm; lowering it lets the model allow more.",
                {"stages": {str(recipe.stages.index(rl_stage)): {"rewards": {**rl_stage.rewards.model_dump(),
                                                                             "miss_penalty": max(0.5, round(current * 0.6, 1))}}}},
                name)
        elif recall is not None and recall < 0.85:
            tip("important", "Too many misses",
                f"In {name} the final model caught {recall:.0%} of actions that needed a person. Upsampling the ask side "
                "or raising RL's miss penalty pushes it to escalate more, as a triage model should.",
                {"data": {"balance": "upsample"}}, name)
        if answered is not None and answered < 0.97:
            tip("warning", "Some answers could not be read",
                f"{1 - answered:.0%} of {name}'s final answers were not valid JSON, and count as allow. A longer SFT "
                "stage or a higher RL format reward fixes this.", None, name)
        seeds = {run.recipe.data.seed for run in done if run.recipe.name == recipe.name}
        if len(seeds) == 1 and recipe.data.seed in seeds:
            tip("idea", "Run a second seed",
                f"Every finished '{recipe.name}' run used seed {recipe.data.seed}. One seed can't tell a real gain from "
                "noise; a second makes the comparison mean something.", {"data": {"seed": recipe.data.seed + 1}})
    return tips
