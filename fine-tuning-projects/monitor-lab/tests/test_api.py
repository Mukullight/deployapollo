import pytest
from fastapi.testclient import TestClient

from lab.api import app

client = TestClient(app, base_url="http://localhost:8501")


def test_catalog_and_preview():
    catalog = client.get("/api/catalog").json()
    assert {m["id"] for m in catalog["methods"]} >= {"sft", "dpo", "grpo", "rlhf", "classifier"}
    report = client.post("/api/data/preview", json={"max_train": 64, "max_test": 20}).json()
    assert report["splits"][0]["n"] <= 64 and report["stages"]


def test_recipe_check_names_the_bad_field():
    reply = client.post("/api/recipes/check", json={"base_model": "Qwen/Qwen2.5-0.5B-Instruct",
                                                   "stages": [{"method": "sft", "epochs": 0}]})
    assert reply.status_code == 422
    assert reply.json()["detail"][0]["loc"][-1] == "epochs"
    good = client.post("/api/recipes/check", json={"base_model": "Qwen/Qwen2.5-0.5B-Instruct", "stages": [{"method": "sft"}]})
    assert good.status_code == 200 and good.json()["minutes"]["total"] > 0


def test_other_websites_are_refused():
    assert client.get("/api/catalog", headers={"origin": "https://evil.example"}).status_code == 403
    assert TestClient(app, base_url="http://evil.example").get("/api/catalog").status_code == 403


def test_a_slow_kaggle_answer_is_a_kaggle_error(monkeypatch):
    from pathlib import Path

    from lab import kaggle_client
    from lab.config import settings

    monkeypatch.setattr(settings, "kaggle_bin", Path("/bin/sleep"))
    with pytest.raises(kaggle_client.KaggleError, match="did not answer"):
        kaggle_client.call("5", timeout=1)


def test_experiment_flow_through_the_api():
    reply = client.post("/api/experiments", json={"name": "API test", "keep_drafts": False})
    assert reply.status_code == 201
    exp = reply.json()
    assert [s["key"] for s in exp["stages"]][:3] == ["data", "policy", "protocol"]
    data = client.get("/api/catalog").json()["defaults"]["data"]
    data.update(max_train=32, max_test=10)
    assert client.put("/api/experiment/drafts/data", json=data).status_code == 200
    recipe = {"base_model": "Qwen/Qwen2.5-0.5B-Instruct", "data": data, "stages": [{"method": "sft"}]}
    refused = client.post("/api/runs?experiment=current", json=recipe)
    assert refused.status_code == 409 and "approve" in refused.json()["detail"]
    assert client.post("/api/experiment/approve/data", json={"snapshot": data}).status_code == 200
    assert client.post("/api/experiment/approve/policy",
                       json={"snapshot": {"policy": data["policy"], "baseline_prompt": "structured",
                                          "tuned_prompt": "short"}}).status_code == 200
    stages = {s["key"]: s["status"] for s in client.get("/api/experiment").json()["stages"]}
    assert stages["policy"] == "approved" and stages["protocol"] == "open"
    notes = client.get("/api/notifications").json()
    assert notes["unread"] >= 2 and notes["channels"]["dashboard"]


def test_profile_prompt_preview_and_advice():
    profile = client.post("/api/datasets/profile", json={"source": "cats-holdout", "policy": {"profile": "default"}}).json()
    assert profile["rows"] > 1000 and profile["gate"]["share"] >= 0 and profile["severities"]
    text = client.post("/api/prompts/preview", json={"style": "compressed", "policy": {"profile": "strict"}}).json()
    assert "4 or more" in text["text"]
    tips = client.post("/api/recipes/advice", json={"base_model": "Qwen/Qwen2.5-0.5B-Instruct",
                                                    "stages": [{"method": "sft"}]}).json()
    assert any(t["title"] == "No policy chosen" for t in tips)
