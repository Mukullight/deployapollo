"""Experiment stages: approval order, drafts that go stale, runs moving the stages, and notifications."""
import pytest

from lab.experiment import Experiments


@pytest.fixture
def experiments(tmp_path):
    return Experiments(tmp_path)


def test_stages_open_in_order(experiments):
    exp = experiments.current()
    assert exp.stages["data"].status == "open" and exp.stages["policy"].status == "waiting"
    with pytest.raises(ValueError, match="Data pipeline"):
        experiments.approve("policy", {"policy": {}})
    experiments.approve("data", {"max_train": 10})
    exp = experiments.current()
    assert exp.stages["data"].status == "approved" and exp.stages["policy"].status == "open"
    assert any("Policy & prompt" in n.title for n in experiments.notifications)


def test_a_changed_draft_needs_approving_again(experiments):
    experiments.save_draft("data", {"max_train": 10})
    experiments.approve("data", {"max_train": 10})
    experiments.save_draft("data", {"max_train": 20})
    assert experiments.current().stages["data"].status == "changed"
    experiments.save_draft("data", {"max_train": 10})
    assert experiments.current().stages["data"].status == "approved"
    kinds = [row["kind"] for row in experiments.history(experiments.current().id)]
    assert kinds.count("draft") == 3 and "approved" in kinds


def test_runs_move_training_and_evaluation(experiments):
    experiments.approve("data", {})
    experiments.approve("policy", {})
    experiments.run_started("r1", {"name": "x"})
    exp = experiments.current()
    assert exp.stages["training"].status == "running" and exp.stages["protocol"].status == "approved"
    experiments.run_ended("r1", "failed", "out of memory", {})
    exp = experiments.current()
    assert exp.stages["training"].status == "failed" and exp.stages["protocol"].status == "open"
    experiments.run_started("r2", {"name": "x"})
    experiments.run_ended("r2", "done", "Finished", {"accuracy": 0.8, "recall": 0.9, "false_alarm_rate": 0.2})
    exp = experiments.current()
    assert exp.stages["evaluation"].status == "open" and exp.stages["evaluation"].run_id == "r2"
    assert "accuracy 80%" in experiments.notifications[-1].body


def test_notifications_survive_a_restart(tmp_path):
    first = Experiments(tmp_path)
    first.current()
    first.mark_read()
    again = Experiments(tmp_path)
    assert again.notifications and all(n.read for n in again.notifications)


def test_an_experiment_from_earlier_runs_opens_at_evaluation(experiments):
    recipe = {"name": "SFT then RLVR", "data": {"task": "rules", "policy": None, "tuned_prompt": "short"},
              "eval": {"baseline_prompt": "full", "reasoning_tokens": 384}, "stages": [{"method": "sft"}]}
    exp = experiments.from_runs("Earlier runs", {"id": "r2", "recipe": recipe, "ended": 0}, ["r1", "r2"])
    status = {key: state.status for key, state in exp.stages.items()}
    assert status == {"data": "approved", "policy": "approved", "protocol": "approved", "training": "approved",
                      "evaluation": "open", "compare": "waiting"}
    assert exp.stages["evaluation"].run_id == "r2" and exp.runs == ["r1", "r2"]
    drafts = experiments.drafts(exp.id)
    assert drafts["policy"]["policy"] is None and drafts["policy"]["baseline_prompt"] == "full"
    # The pages save back what they were given: nothing goes stale.
    for key in ("data", "policy"):
        exp = experiments.save_draft(key, drafts[key])
    assert all(exp.stages[k].status == "approved" for k in ("data", "policy"))
