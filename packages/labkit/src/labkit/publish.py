"""Publishing: write a run's dashboard files under results/ and commit them, so every number on a dashboard maps
to a commit. CI deploys the change to Vercel.

The git publisher works in its own clone (ops/state/work/publish-repo), never in the developer's working tree, and
retries on a rejected push by rebasing onto the new remote head.
"""

from __future__ import annotations

import base64
import json
import logging
import os
import shlex
import subprocess
from pathlib import Path
from typing import Protocol

from .contracts import PublishedRun, ResultsIndex, RunSummary

log = logging.getLogger(__name__)


class Publisher(Protocol):
    def publish(self, run: PublishedRun) -> str: ...


def write_results(results_dir: Path, run: PublishedRun) -> list[Path]:
    """Write the run's file, refresh index.json and latest.json. Returns the files written."""
    folder = results_dir / run.project
    (folder / "runs").mkdir(parents=True, exist_ok=True)
    run_file = folder / "runs" / f"{run.run_id}.json"
    run_file.write_text(run.model_dump_json(indent=1) + "\n")

    index_file = folder / "index.json"
    index = (
        ResultsIndex.model_validate_json(index_file.read_text())
        if index_file.exists()
        else ResultsIndex(project=run.project, latest=None, runs=[])
    )
    summary = RunSummary(
        run_id=run.run_id,
        created_at=run.manifest.created_at,
        published_at=run.published_at,
        git_sha=run.manifest.git_sha,
        backfilled=run.manifest.backfilled,
        metrics=run.metrics,
        summary=run.summary,
    )
    runs = [r for r in index.runs if r.run_id != run.run_id] + [summary]
    runs.sort(key=lambda r: r.created_at, reverse=True)
    index = ResultsIndex(project=run.project, latest=runs[0].run_id, runs=runs)
    index_file.write_text(index.model_dump_json(indent=1) + "\n")

    latest_file = folder / "latest.json"
    latest = folder / "runs" / f"{index.latest}.json"
    latest_file.write_text(latest.read_text())
    return [run_file, index_file, latest_file]


class DirectoryPublisher:
    """Writes into a results folder without committing: local development and tests."""

    def __init__(self, results_dir: Path):
        self.results_dir = results_dir

    def publish(self, run: PublishedRun) -> str:
        write_results(self.results_dir, run)
        return "uncommitted"


class GitPublisher:
    def __init__(
        self,
        clone_dir: Path,
        remote_url: str,
        branch: str,
        token: str | None,
        push: bool,
        author: tuple[str, str] = ("labkit-bot", "labkit-bot@users.noreply.github.com"),
        ssh_key: Path | None = None,
        known_hosts: Path | None = None,
    ):
        if ssh_key and not known_hosts:
            raise ValueError("an SSH deploy key needs a pinned known_hosts file")
        self.clone_dir = clone_dir
        self.remote_url = remote_url
        self.branch = branch
        self.token = token
        self.push_enabled = push
        self.author = author
        self.ssh_key = ssh_key
        self.known_hosts = known_hosts

    def _env(self) -> dict[str, str]:
        env = {
            **os.environ,
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_AUTHOR_NAME": self.author[0],
            "GIT_AUTHOR_EMAIL": self.author[1],
            "GIT_COMMITTER_NAME": self.author[0],
            "GIT_COMMITTER_EMAIL": self.author[1],
        }
        if self.ssh_key and self.known_hosts:  # only this key, only GitHub's pinned host keys
            env["GIT_SSH_COMMAND"] = (
                f"ssh -i {shlex.quote(str(self.ssh_key))} -o IdentitiesOnly=yes -o IdentityAgent=none"
                f" -o StrictHostKeyChecking=yes -o UserKnownHostsFile={shlex.quote(str(self.known_hosts))}"
            )
        elif self.token:  # passed as a header through git's environment config, never in argv or the remote URL
            basic = base64.b64encode(f"x-access-token:{self.token}".encode()).decode()
            env.update(
                {
                    "GIT_CONFIG_COUNT": "1",
                    "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader",
                    "GIT_CONFIG_VALUE_0": f"AUTHORIZATION: basic {basic}",
                }
            )
        return env

    def _git(self, *args: str, cwd: Path | None = None) -> str:
        done = subprocess.run(
            ["git", *args], cwd=cwd or self.clone_dir, env=self._env(), capture_output=True, text=True
        )
        if done.returncode:
            raise RuntimeError(f"git {args[0]} failed: {(done.stderr or done.stdout)[-400:]}")
        return done.stdout.strip()

    def _sync(self) -> None:
        if not (self.clone_dir / ".git").exists():
            self.clone_dir.parent.mkdir(parents=True, exist_ok=True)
            self._git(
                "clone",
                "--depth",
                "50",
                "--branch",
                self.branch,
                self.remote_url,
                str(self.clone_dir),
                cwd=self.clone_dir.parent,
            )
        self._git("fetch", "--depth", "50", "origin", self.branch)
        self._git("reset", "--hard", f"origin/{self.branch}")

    def publish(self, run: PublishedRun) -> str:
        for attempt in range(4):
            self._sync()
            files = write_results(self.clone_dir / "results", run)
            self._git("add", "--", *[str(f.relative_to(self.clone_dir)) for f in files])
            if not self._git("status", "--porcelain"):
                return self._git("rev-parse", "HEAD")  # already published (idempotent replay)
            gates = ", ".join(f"{g.name}={'pass' if g.passed else 'FAIL'}" for g in run.gates)
            message = (
                f"results({run.project}): publish {run.run_id}\n\n{run.summary}\n\n"
                f"git: {run.manifest.git_sha}\nconfig: {run.manifest.config_hash}\ngates: {gates}\n"
                f"metrics: {json.dumps(run.metrics, sort_keys=True)[:1500]}"
            )
            self._git("commit", "-q", "-m", message)
            sha = self._git("rev-parse", "HEAD")
            if not self.push_enabled:
                log.info("publish push disabled; committed %s locally in %s", sha[:10], self.clone_dir)
                return sha
            try:
                self._git("push", "origin", f"HEAD:{self.branch}")
                return sha
            except RuntimeError as error:
                log.warning("push rejected (attempt %d): %s", attempt + 1, error)
        raise RuntimeError(f"could not publish {run.run_id} after 4 attempts")
