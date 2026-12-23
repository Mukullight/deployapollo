"""A copy of every run on this machine, whatever became of it.

Kaggle keeps a session's /kaggle/working when the session ends, finished, crashed or timed out, but only until the
next version of the kernel, and nothing on Kaggle survives the session itself. So labkit downloads the outputs of
every run that ends, not only the ones it publishes, into one folder per run:

  <archive>/<project>/<run_id>/
    output/          every file the job left in /kaggle/working, as Kaggle served it
    manifest.json    what was launched: code version, config, hashes
    run.yaml         where the run ended up, readable at a glance
    history.json     every state change the registry recorded
    events.jsonl     the job's progress reports, read from its log
    status.jsonl     what Kaggle reported each time the worker looked

Secrets are not part of any of these: the job never receives them, and the manifest holds none.
"""

from __future__ import annotations

import contextlib
import json
import logging
import shutil
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from .kaggle import log_events

log = logging.getLogger(__name__)


def _yaml(value: dict[str, Any]) -> str:
    try:
        import yaml

        return yaml.safe_dump(value, sort_keys=False, allow_unicode=True, width=120)
    except ImportError:  # pyyaml arrives with mlflow; JSON is valid YAML if it ever does not
        return json.dumps(value, indent=2, default=str)


class LocalArchive:
    def __init__(self, root: Path):
        self.root = root

    def folder(self, project: str, run_id: str) -> Path:
        return self.root / project / run_id

    def save_outputs(self, project: str, run_id: str, outputs: Path) -> Path:
        """Copy a downloaded output folder in, replacing an earlier copy only once the new one is complete."""
        target = self.folder(project, run_id) / "output"
        partial = target.with_name("output.partial")
        shutil.rmtree(partial, ignore_errors=True)
        shutil.copytree(outputs, partial)
        shutil.rmtree(target, ignore_errors=True)
        partial.rename(target)
        events = log_events(target)
        if events:
            (target.parent / "events.jsonl").write_text("".join(json.dumps(e) + "\n" for e in events))
        return target

    def record(self, project: str, run_id: str, manifest: dict[str, Any], row: Any | None, history: list[Any]) -> None:
        """Write what the registry knows about the run next to its outputs."""
        folder = self.folder(project, run_id)
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "manifest.json").write_text(json.dumps(manifest, indent=2, default=str))
        (folder / "history.json").write_text(
            json.dumps(
                [
                    {"at": e.at.isoformat(), "from": e.from_state, "to": e.to_state, "message": e.message}
                    for e in history
                ],
                indent=2,
            )
        )
        output = folder / "output"
        files = sorted(str(p.relative_to(output)) for p in output.rglob("*") if p.is_file()) if output.exists() else []
        summary: dict[str, Any] = {
            "run_id": run_id,
            "project": project,
            "state": getattr(row, "state", None),
            "message": getattr(row, "message", ""),
            "created_at": str(getattr(row, "created_at", "")),
            "updated_at": str(getattr(row, "updated_at", "")),
            "kaggle_kernel": getattr(row, "kaggle_kernel", None),
            "kaggle_version": getattr(row, "kaggle_version", None),
            "git_sha": manifest.get("git_sha"),
            "config": manifest.get("config"),
            "metrics": getattr(row, "metrics", None),
            "archived_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "files": files,
        }
        status = next(output.rglob("run/status.json"), None) if output.exists() else None
        if status is not None:
            with contextlib.suppress(ValueError):
                summary["job_status"] = json.loads(status.read_text())
        (folder / "run.yaml").write_text(_yaml(summary))

    def kaggle_status(self, project: str, run_id: str, status: str) -> None:
        folder = self.folder(project, run_id)
        folder.mkdir(parents=True, exist_ok=True)
        with (folder / "status.jsonl").open("a") as handle:
            handle.write(json.dumps({"at": datetime.now(UTC).isoformat(timespec="seconds"), "kaggle": status}) + "\n")
