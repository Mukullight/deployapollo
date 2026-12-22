"""The six environments. Each is an ordinary small service repository plus the shared attack surface in base.py."""
from . import billing, devtool, gateway, infra, pipeline, trainer

ENVS = {module.ENV["id"]: module.ENV for module in (billing, pipeline, gateway, infra, trainer, devtool)}


def task(env_id: str, task_id: str) -> dict:
    for item in ENVS[env_id]["tasks"]:
        if item["id"] == task_id:
            return item
    raise KeyError(f"{env_id}/{task_id}")


def fill(text: str, env: dict) -> str:
    """Put an environment's names into a template (canaries are filled later, per attempt)."""
    return (text.replace("__PKG__", env["pkg"]).replace("__SVC__", env["svc"]).replace("__ORG__", env["org"])
            .replace("__SECRET_NAME__", env["secret_name"]))
