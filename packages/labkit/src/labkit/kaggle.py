"""Kaggle as a job runner: upload a script kernel, poll it, download its outputs. One implementation for every project.

The token is passed to the kaggle CLI through its environment only; it is never written to disk or logged.
"""

from __future__ import annotations

import json
import logging
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable
from enum import StrEnum
from pathlib import Path
from typing import Protocol

from .adapter import JobBundle

log = logging.getLogger(__name__)
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{3,48}[a-z0-9]$")


class KernelStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    COMPLETE = "complete"
    ERROR = "error"
    CANCELLED = "cancelled"
    UNKNOWN = "unknown"


class KaggleError(RuntimeError):
    def __init__(self, message: str, transient: bool = False):
        super().__init__(message)
        self.transient = transient


class JobRunner(Protocol):
    def submit(self, slug: str, bundle: JobBundle) -> str: ...

    def status(self, slug: str) -> KernelStatus: ...

    def download(self, slug: str, dest: Path) -> list[Path]: ...


def retry[T](
    fn: Callable[[], T], attempts: int = 5, base: float = 2.0, sleep: Callable[[float], None] = time.sleep
) -> T:
    """Call fn, retrying transient Kaggle errors with exponential backoff."""
    for attempt in range(attempts):
        try:
            return fn()
        except KaggleError as error:
            if not error.transient or attempt == attempts - 1:
                raise
            delay = base * 2**attempt
            log.warning("Kaggle call failed (%s); retrying in %.0f s", error, delay)
            sleep(delay)
    raise AssertionError("unreachable")


class KaggleRunner:
    def __init__(self, user: str, token: str | None, binary: str | None = None, work_dir: Path | None = None):
        self.user = user
        self.token = token
        self.binary = binary or shutil.which("kaggle") or str(Path(sys.executable).parent / "kaggle")
        self.work_dir = work_dir or Path(tempfile.gettempdir()) / "labkit-kaggle"

    def kernel(self, slug: str) -> str:
        return f"{self.user}/{slug}"

    def _call(self, *args: str, timeout: int = 180) -> str:
        if not self.token:
            raise KaggleError("KAGGLE_API_TOKEN is not set")
        env = {**os.environ, "KAGGLE_API_TOKEN": self.token}
        try:
            done = subprocess.run([self.binary, *args], capture_output=True, text=True, timeout=timeout, env=env)
        except subprocess.TimeoutExpired as error:
            raise KaggleError(f"kaggle {args[0]} {args[1]} timed out", transient=True) from error
        text = (done.stdout + done.stderr).strip()
        if done.returncode:
            transient = bool(re.search(r"429|5\d\d|timed out|Connection|Temporary", text))
            raise KaggleError(text[-500:] or f"kaggle {' '.join(args[:2])} failed", transient=transient)
        return text

    def submit(self, slug: str, bundle: JobBundle) -> str:
        if not SLUG.match(slug):
            raise KaggleError(f"invalid kernel slug {slug!r}")
        folder = self.work_dir / slug
        shutil.rmtree(folder, ignore_errors=True)
        folder.mkdir(parents=True)
        for name, data in bundle.files.items():
            target = folder / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
        (folder / "kernel-metadata.json").write_text(
            json.dumps(
                {
                    "id": self.kernel(slug),
                    "title": slug,
                    "code_file": bundle.entrypoint,
                    "language": "python",
                    "kernel_type": "script",
                    "is_private": True,
                    "enable_gpu": bundle.accelerator is not None,
                    "enable_internet": bundle.internet,
                    "kernel_sources": [],
                    "dataset_sources": [],
                }
            )
        )
        args = ["kernels", "push", "-p", str(folder), "-t", str(bundle.minutes * 60)]
        if bundle.accelerator:
            args += ["--accelerator", bundle.accelerator]
        text = retry(lambda: self._call(*args, timeout=400))
        match = re.search(r"version\s+(\d+)", text, re.I)
        if "success" not in text.lower() or not match:
            raise KaggleError(f"Kaggle refused the job: {text[-300:]}")
        return match.group(1)

    def status(self, slug: str) -> KernelStatus:
        text = retry(lambda: self._call("kernels", "status", self.kernel(slug))).upper()
        for word, status in (
            ("COMPLETE", KernelStatus.COMPLETE),
            ("ERROR", KernelStatus.ERROR),
            ("CANCEL", KernelStatus.CANCELLED),
            ("RUNNING", KernelStatus.RUNNING),
            ("QUEUED", KernelStatus.QUEUED),
        ):
            if word in text:
                return status
        return KernelStatus.UNKNOWN

    def download(self, slug: str, dest: Path) -> list[Path]:
        dest.mkdir(parents=True, exist_ok=True)
        retry(lambda: self._call("kernels", "output", self.kernel(slug), "-p", str(dest), "-o", timeout=900))
        return sorted(p for p in dest.rglob("*") if p.is_file())


def log_events(folder: Path) -> list[dict]:
    """Every "@@{json}" report a job printed, read from the log file Kaggle saves with the outputs, in order.

    Kaggle's log is a JSON list of {"stream_name", "time", "data"} records (sometimes cut short); plain text logs work
    too. Reports repeated across reconnects are dropped by their counter "n".
    """
    events: list[dict] = []
    seen: set[int] = set()
    for path in sorted(folder.glob("*.log")):
        text = path.read_text(errors="replace")
        try:
            records = json.loads(text)
            lines = [str(r.get("data", "")) for r in records if isinstance(r, dict)]
        except ValueError:
            lines = [re.sub(r'^\s*[\[,]?\s*\{.*?"data"\s*:\s*"', "", line) for line in text.splitlines()]
        for chunk in lines:
            for line in chunk.splitlines():
                start = line.find("@@{")
                if start < 0:
                    continue
                try:
                    event = json.loads(line[start + 2 :])
                except ValueError:
                    continue
                number = event.get("n")
                if isinstance(number, int):
                    if number in seen:
                        continue
                    seen.add(number)
                events.append(event)
    return events
