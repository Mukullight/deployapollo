"""Saving a run as it goes, so a crash or a time-out loses at most one step.

Everything lives in one folder (on Kaggle, /kaggle/working/run, which Kaggle keeps when a session ends, crashed or
not). A resumed run starts with the folder an earlier run left behind and carries on from it:

  config.json      the run's settings; a resume must use the same ones
  events.jsonl     every progress report, one JSON object a line
  agent.json       the agent phase after its last finished step: every attempt's conversation and steps
  attempts.json    the finished attempts (tests run, outcome checks done): the agent phase is over
  injections.json  the inserted actions
  scores.jsonl     monitor scores, appended one batch at a time
  status.json      where the run is: phase, finished or not, why it stopped

Writes are atomic (a temporary file, then a rename), and appends are flushed and synced, so a session killed in the
middle of a write leaves the previous version whole.
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any


class TimeUp(Exception):
    """The run stopped itself before the platform's time limit; everything done so far is saved."""


class Saver:
    """A run folder. Saver(None) saves nothing, for tests and local runs that do not need it."""

    def __init__(self, root: str | Path | None):
        self.root = Path(root) if root else None
        if self.root:
            self.root.mkdir(parents=True, exist_ok=True)

    def __bool__(self) -> bool:
        return self.root is not None

    def put(self, name: str, value: Any) -> None:
        if not self.root:
            return
        target = self.root / name
        temporary = target.with_name(target.name + ".tmp")
        with temporary.open("w") as handle:
            json.dump(value, handle, ensure_ascii=False)
            handle.flush()
            os.fsync(handle.fileno())
        temporary.replace(target)

    def get(self, name: str) -> Any:
        if not self.root or not (self.root / name).exists():
            return None
        try:
            return json.loads((self.root / name).read_text())
        except ValueError:  # cut short by a hard kill: treat as absent, the step it held is redone
            return None

    def append(self, name: str, rows: list[dict[str, Any]]) -> None:
        if not self.root or not rows:
            return
        with (self.root / name).open("a") as handle:
            handle.write("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows))
            handle.flush()
            os.fsync(handle.fileno())

    def lines(self, name: str) -> list[dict[str, Any]]:
        if not self.root or not (self.root / name).exists():
            return []
        rows = []
        for line in (self.root / name).read_text().splitlines():
            try:
                rows.append(json.loads(line))
            except ValueError:  # a last line cut short by a hard kill
                continue
        return rows

    def status(self, phase: str, finished: bool = False, **fields: Any) -> None:
        self.put("status.json", {"phase": phase, "finished": finished, "t": round(time.time(), 1), **fields})


def out_of_time(stop_at: float | None) -> bool:
    return stop_at is not None and time.time() >= stop_at
