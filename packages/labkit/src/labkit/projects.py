"""The project catalog (ops/projects.toml) and wiring everything together from settings."""

from __future__ import annotations

import importlib.util
import sys
import tomllib
from dataclasses import dataclass
from pathlib import Path

from .adapter import ExperimentAdapter
from .archive import LocalArchive
from .config import Settings
from .kaggle import KaggleRunner
from .notify import FanOut, GitHubIssueNotifier, LogNotifier, Notifier, NtfyNotifier
from .orchestrator import Orchestrator
from .publish import DirectoryPublisher, GitPublisher, Publisher
from .registry import Registry
from .store import open_store
from .tracking import MlflowTracker, NullTracker, Tracker


@dataclass(frozen=True)
class Project:
    id: str
    title: str
    path: Path
    adapter: str  # "file.py:Class", relative to path
    vercel_web: str | None
    vercel_api: str | None


def load_projects(settings: Settings) -> dict[str, Project]:
    data = tomllib.loads(settings.projects_file.read_text())
    projects = {}
    for project_id, item in data.get("projects", {}).items():
        vercel = item.get("vercel", {})
        projects[project_id] = Project(
            id=project_id,
            title=item["title"],
            path=settings.repo_root / item["path"],
            adapter=item["adapter"],
            vercel_web=vercel.get("web"),
            vercel_api=vercel.get("api"),
        )
    return projects


def load_adapter(project: Project) -> ExperimentAdapter:
    """Import a project's adapter from its file under a unique module name (projects may reuse file names)."""
    file_name, _, class_name = project.adapter.partition(":")
    if str(project.path) not in sys.path:
        sys.path.insert(0, str(project.path))
    module_name = f"labkit_adapters.{project.id.replace('-', '_')}"
    spec = importlib.util.spec_from_file_location(module_name, project.path / file_name)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load {project.adapter} for {project.id}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    adapter = getattr(module, class_name)()
    if not isinstance(adapter, ExperimentAdapter):
        raise TypeError(f"{project.adapter} does not implement ExperimentAdapter")
    return adapter


def build(settings: Settings, only: list[str] | None = None, commit: bool = True) -> Orchestrator:
    projects = load_projects(settings)
    adapters = {pid: load_adapter(p) for pid, p in projects.items() if not only or pid in only}
    tracker: Tracker = MlflowTracker(settings.mlflow_tracking_uri) if settings.mlflow_tracking_uri else NullTracker()
    token = settings.github_token.get_secret_value() if settings.github_token else None
    publisher: Publisher
    if commit:
        if not settings.publish_push:
            remote = str(settings.repo_root)  # commit in a private clone of this checkout; nothing leaves the machine
        elif settings.git_ssh_key:
            remote = f"git@github.com:{settings.github_repo}.git"
        else:
            remote = f"https://github.com/{settings.github_repo}.git"
        publisher = GitPublisher(
            settings.work_dir / "publish-repo",
            remote,
            settings.publish_branch,
            token,
            settings.publish_push,
            ssh_key=settings.git_ssh_key,
            known_hosts=settings.git_known_hosts,
        )
    else:
        publisher = DirectoryPublisher(settings.results_dir)
    notifiers: list[Notifier] = [LogNotifier()]
    if settings.ntfy_url:
        notifiers.append(NtfyNotifier(settings.ntfy_url))
    if token and settings.publish_push:
        notifiers.append(GitHubIssueNotifier(settings.github_repo, token))
    return Orchestrator(
        registry=Registry(settings.database_url),
        store=open_store(settings),
        tracker=tracker,
        runner=KaggleRunner(
            settings.kaggle_user,
            settings.kaggle_token.get_secret_value() if settings.kaggle_token else None,
            work_dir=settings.work_dir / "kaggle",
        ),
        publisher=publisher,
        notifier=FanOut(notifiers),
        adapters=adapters,
        repo_root=settings.repo_root,
        work_dir=settings.work_dir,
        archive=LocalArchive(settings.archive_dir),
    )
