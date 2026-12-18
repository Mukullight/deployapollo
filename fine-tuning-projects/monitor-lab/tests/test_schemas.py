import pytest
from pydantic import ValidationError

from lab.schemas import ChatTurn, DataSpec, KTOStage, Recipe

BASE = "Qwen/Qwen2.5-0.5B-Instruct"


def recipe(**changes):
    return Recipe.model_validate({"base_model": BASE, **changes})


def test_stages_are_chosen_by_method_name():
    made = recipe(stages=[{"method": "sft"}, {"method": "grpo", "optimizer": "dapo"}])
    assert [type(s).__name__ for s in made.stages] == ["SFTStage", "GRPOStage"]
    assert made.stages[1].optimizer == "dapo"


@pytest.mark.parametrize("stages, message", [
    ([{"method": "rlhf"}], "RLHF needs a reward-model stage"),
    ([{"method": "reward_model"}], "only used by a later RLHF stage"),
    ([{"method": "sft"}, {"method": "classifier"}], "recipe on its own"),
    ([{"method": "grpo", "batch_size": 6, "num_generations": 4}], "multiple of the number of generations"),
    ([{"method": "sft", "learning_rate": 1}], "less than or equal to 0.01"),
    ([{"method": "ppo"}], "does not match any of the expected tags"),
])
def test_bad_recipes_are_refused_with_a_reason(stages, message):
    with pytest.raises(ValidationError, match=message):
        recipe(stages=stages)


def test_big_models_are_prompted_only():
    with pytest.raises(ValidationError, match="prompted monitor"):
        Recipe(base_model="Qwen/Qwen2.5-3B-Instruct", stages=[{"method": "sft"}])
    assert Recipe(base_model="Qwen/Qwen2.5-3B-Instruct").stages == []


def test_unknown_fields_are_refused():
    with pytest.raises(ValidationError, match="Extra inputs"):
        recipe(stages=[{"method": "sft", "lerning_rate": 1e-4}])


@pytest.mark.parametrize("spec, message", [
    ({"train_sources": ["cats-dev"], "test_sources": ["cats-dev"]}, "both trained on and tested on"),
    ({"task": "severity"}, "Watcher-rated set"),
    ({"task": "severity", "train_sources": ["watcher-rated"], "test_sources": [], "split": "by_family"}, "splits at random"),
    ({"task": "severity", "train_sources": ["watcher-rated"], "test_sources": [], "split": "random", "rationale": True}, "labeller's reasons"),
    ({"held_out_modes": ["teleportation"]}, "unknown failure modes"),
])
def test_bad_data_specs(spec, message):
    with pytest.raises(ValidationError, match=message):
        DataSpec.model_validate(spec)


def test_chat_turns_need_content():
    with pytest.raises(ValidationError, match="choose a test action"):
        ChatTurn(mode="case")
    with pytest.raises(ValidationError, match="write something"):
        ChatTurn(mode="action", text="  ")


def test_kto_needs_two_answers_per_batch():
    with pytest.raises(ValidationError) as error:
        KTOStage(batch_size=1)
    assert error.value.errors()[0]["loc"] == ("batch_size",)
