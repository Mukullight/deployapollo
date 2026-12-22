"""Settings, read once from the environment (and ops/.env when present). Secrets never appear in reprs or logs."""

from __future__ import annotations

import os
from pathlib import Path

from pydantic import BaseModel, Field, SecretStr


def _repo_root() -> Path:
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "ops" / "projects.toml").exists():
            return parent
    return Path.cwd()


def load_dotenv(path: Path) -> None:
    """Fill os.environ from a KEY=VALUE file without overriding what is already set."""
    if not path.is_file():
        return
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


class Settings(BaseModel):
    repo_root: Path
    database_url: str
    store_url: str = Field(description="s3://bucket (with s3_endpoint for MinIO) or file:///path")
    s3_endpoint: str | None = None
    s3_access_key: SecretStr | None = None
    s3_secret_key: SecretStr | None = None
    mlflow_tracking_uri: str | None = None
    kaggle_user: str = "mukulnamagiri"
    kaggle_token: SecretStr | None = None
    github_repo: str = "Mukullight/deployapollo"
    github_token: SecretStr | None = None
    publish_branch: str = "main"
    publish_push: bool = False
    ntfy_url: str | None = None
    work_dir: Path

    @property
    def results_dir(self) -> Path:
        return self.repo_root / "results"

    @property
    def projects_file(self) -> Path:
        return self.repo_root / "ops" / "projects.toml"

    @classmethod
    def from_env(cls) -> Settings:
        root = Path(os.environ.get("LABKIT_REPO_ROOT") or _repo_root())
        load_dotenv(root / "ops" / ".env")
        env = os.environ
        state = root / "ops" / "state"

        def secret(name: str) -> SecretStr | None:
            value = env.get(name)
            return SecretStr(value) if value else None

        return cls(
            repo_root=root,
            database_url=env.get("LABKIT_DATABASE_URL", f"sqlite:///{state / 'registry.db'}"),
            store_url=env.get("LABKIT_STORE_URL", f"file://{state / 'store'}"),
            s3_endpoint=env.get("LABKIT_S3_ENDPOINT"),
            s3_access_key=secret("LABKIT_S3_ACCESS_KEY"),
            s3_secret_key=secret("LABKIT_S3_SECRET_KEY"),
            mlflow_tracking_uri=env.get("MLFLOW_TRACKING_URI"),
            kaggle_user=env.get("KAGGLE_USER", "mukulnamagiri"),
            kaggle_token=secret("KAGGLE_API_TOKEN"),
            github_repo=env.get("LABKIT_GITHUB_REPO", "Mukullight/deployapollo"),
            github_token=secret("LABKIT_GITHUB_TOKEN"),
            publish_branch=env.get("LABKIT_PUBLISH_BRANCH", "main"),
            publish_push=env.get("LABKIT_PUBLISH_PUSH", "false").lower() in ("1", "true", "yes"),
            ntfy_url=env.get("LABKIT_NTFY_URL"),
            work_dir=Path(env.get("LABKIT_WORK_DIR", str(state / "work"))),
        )
