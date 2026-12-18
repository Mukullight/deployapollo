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
