"""An experiment: one pass through the lab, as a chain of stages each approved before the next opens.

    data -> policy -> protocol -> training -> evaluation -> compare

Every page edits a draft that is saved here as it changes (drafts.json, with every version appended to history.jsonl),
so nothing typed into the dashboard is lost when the browser or the server restarts. Approving a stage freezes a
snapshot of its draft, opens the next stage and sends a notification: always to the dashboard, and by email or ntfy
when those are configured (see notify.py). Training and evaluation open and close on their own as runs start and end.

Layout:  experiments/current            id of the experiment the dashboard shows
         experiments/<id>/experiment.json
         experiments/<id>/drafts.json
         experiments/<id>/history.jsonl  every draft save and stage change, append-only
         experiments/notifications.jsonl
"""
import hashlib
import json
import pathlib
import threading
import time
from typing import Any, Literal

from pydantic import BaseModel

from . import notify

StageKey = Literal["data", "policy", "protocol", "training", "evaluation", "compare"]
ORDER: list[str] = ["data", "policy", "protocol", "training", "evaluation", "compare"]
STAGES: dict[str, dict[str, str]] = {
    "data": {"title": "Data pipeline", "href": "/data",
             "about": "Datasets, cleaning, splits. Approve to fix the data the run will use."},
    "policy": {"title": "Policy & prompt", "href": "/policy",
               "about": "Watcher-style severities, threshold and stage-1 gate, and the monitor's instructions."},
    "protocol": {"title": "Training protocol", "href": "/train",
                 "about": "Base model and post-training recipe. Launching approves it and sends the run to Kaggle."},
    "training": {"title": "Training on Kaggle", "href": "/runs",
                 "about": "Runs on a Kaggle T4. Moves on by itself when the run ends."},
    "evaluation": {"title": "Evaluation", "href": "/runs",
                   "about": "Read the run's results against the prompted baseline, then approve them."},
    "compare": {"title": "Compare & decide", "href": "/compare",
                "about": "Put the run beside earlier ones and methods, and decide what to try next."},
}
NEXT = dict(zip(ORDER, ORDER[1:]))


class StageState(BaseModel):
    status: Literal["waiting", "open", "approved", "changed", "running", "failed"] = "waiting"
    approved_at: float | None = None
    snapshot_hash: str | None = None
    snapshot: dict[str, Any] | None = None
    note: str = ""
    run_id: str | None = None


class Experiment(BaseModel):
    id: str
    name: str
    created: float
    stages: dict[str, StageState]
    runs: list[str] = []
    finished: float | None = None


class Notification(BaseModel):
    id: int
    time: float
    experiment: str | None
    stage: str | None
    level: Literal["info", "success", "warning", "error"]
    title: str
    body: str
    href: str | None = None
    read: bool = False
    channels: dict[str, str] = {}  # email / ntfy: "sent", "off", or the error


def digest(value: Any) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True, default=str).encode()).hexdigest()[:16]


class Experiments:
    def __init__(self, root: pathlib.Path) -> None:
        self.root = root
        root.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        self.notifications: list[Notification] = []
        path = root / "notifications.jsonl"
        if path.exists():
            for line in path.read_text().splitlines():
                try:
                    self.notifications.append(Notification.model_validate_json(line))
                except ValueError:
                    continue

    # ------------------------------------------------------------ storage

    def _folder(self, exp_id: str) -> pathlib.Path:
        if not exp_id.replace("-", "").isalnum():
            raise ValueError("bad experiment id")
        return self.root / exp_id

    def _save(self, exp: Experiment) -> None:
        folder = self._folder(exp.id)
        folder.mkdir(exist_ok=True)
        temporary = folder / "experiment.json.tmp"
        temporary.write_text(exp.model_dump_json(indent=1))
        temporary.replace(folder / "experiment.json")

    def _history(self, exp_id: str, kind: str, **fields: Any) -> None:
        with open(self._folder(exp_id) / "history.jsonl", "a") as file:
            file.write(json.dumps({"t": round(time.time(), 3), "kind": kind, **fields}, default=str) + "\n")

    def load(self, exp_id: str) -> Experiment:
        return Experiment.model_validate_json((self._folder(exp_id) / "experiment.json").read_text())

    def current(self) -> Experiment:
        with self.lock:
            pointer = self.root / "current"
            if pointer.exists():
                try:
                    return self.load(pointer.read_text().strip())
                except (OSError, ValueError):
                    pass
            return self.create("First experiment")

    def all(self) -> list[Experiment]:
        found = []
        for path in sorted(self.root.glob("*/experiment.json"), reverse=True):
            try:
                found.append(Experiment.model_validate_json(path.read_text()))
            except ValueError:
                continue
        return found

    def drafts(self, exp_id: str) -> dict[str, Any]:
        path = self._folder(exp_id) / "drafts.json"
        return json.loads(path.read_text()) if path.exists() else {}

    def history(self, exp_id: str, limit: int = 200) -> list[dict]:
        path = self._folder(exp_id) / "history.jsonl"
        if not path.exists():
            return []
        return [json.loads(line) for line in path.read_text().splitlines()[-limit:] if line.strip()]

    # ------------------------------------------------------------ changes

    def create(self, name: str, drafts: dict[str, Any] | None = None) -> Experiment:
        with self.lock:
            exp_id = time.strftime("exp-%Y%m%d-%H%M%S")
            while (self.root / exp_id).exists():
                time.sleep(1)
                exp_id = time.strftime("exp-%Y%m%d-%H%M%S")
            stages = {key: StageState(status="open" if key == "data" else "waiting") for key in ORDER}
            exp = Experiment(id=exp_id, name=name[:80] or "Experiment", created=time.time(), stages=stages)
            self._save(exp)
            (self._folder(exp_id) / "drafts.json").write_text(json.dumps(drafts or {}, indent=1))
            (self.root / "current").write_text(exp_id)
            self._history(exp_id, "created", name=exp.name)
            self.notify(exp, "data", "info", f"New experiment: {exp.name}",
                        "Start with the data pipeline: choose the datasets and cleaning, then approve.", "/data")
            return exp

    def from_runs(self, name: str, main: dict[str, Any], run_ids: list[str]) -> Experiment:
        """An experiment built from runs that already finished, so their results are used instead of a new run.

        main is the run whose settings become the approved data, policy and protocol: {"id", "recipe", "ended"},
        with the recipe as JSON. Training is done with that run and the experiment opens at its evaluation.
        """
        with self.lock:
            recipe = main["recipe"]
            data, evaluation = recipe["data"], recipe["eval"]
            policy = {"policy": data.get("policy"), "baseline_prompt": evaluation.get("baseline_prompt", "full"),
                      "tuned_prompt": data.get("tuned_prompt", "short"),
                      "reasoning_tokens": evaluation.get("reasoning_tokens", 384)}
            if data.get("custom_prompt"):  # only when used, so approval hashes of older experiments stay the same
                policy["custom_prompt"] = data["custom_prompt"]
            exp = self.create(name, {"data": data, "policy": policy, "recipe": recipe})
            when = time.strftime("%d %b %Y", time.localtime(main.get("ended") or main.get("created") or time.time()))
            for key, snapshot in (("data", data), ("policy", policy), ("protocol", recipe)):
                state = exp.stages[key]
                state.status, state.approved_at, state.note = "approved", time.time(), "From the earlier run"
                state.snapshot, state.snapshot_hash = snapshot, digest(snapshot)
            exp.stages["training"] = StageState(status="approved", approved_at=time.time(), run_id=main["id"],
                                                note=f"Finished on Kaggle, {when}")
            exp.stages["evaluation"] = StageState(status="open", run_id=main["id"])
            exp.runs = list(dict.fromkeys([*run_ids, main["id"]]))
            self._save(exp)
            self._history(exp.id, "from_runs", main=main["id"], runs=exp.runs)
            self.notify(exp, "evaluation", "info", f"{exp.name} → Evaluation",
                        f"Built from {len(exp.runs)} earlier run(s), with run {main['id']}'s settings approved. "
                        "Review its evaluation, then compare.", f"/runs/{main['id']}?tab=evaluation")
            return exp

    def select(self, exp_id: str) -> Experiment:
        with self.lock:
            exp = self.load(exp_id)
            (self.root / "current").write_text(exp.id)
            return exp

    def save_draft(self, key: str, value: Any) -> Experiment:
        """Keep a page's draft. An approved stage whose draft changes needs approving again."""
        with self.lock:
            exp = self.current()
            drafts = self.drafts(exp.id)
            if drafts.get(key) == value:
                return exp
            drafts[key] = value
            (self._folder(exp.id) / "drafts.json").write_text(json.dumps(drafts, indent=1))
            self._history(exp.id, "draft", key=key, value=value)
            state = exp.stages.get(key)
            if state and state.status == "approved" and state.snapshot_hash != digest(value):
                state.status = "changed"
                state.note = "Changed since it was approved"
                self._save(exp)
            elif state and state.status == "changed" and state.snapshot_hash == digest(value):
                state.status = "approved"
                state.note = ""
                self._save(exp)
            return exp

    def approve(self, key: str, snapshot: Any, note: str = "", summary: str = "") -> Experiment:
        with self.lock:
            exp = self.current()
            index = ORDER.index(key)
            missing = [STAGES[k]["title"] for k in ORDER[:index] if exp.stages[k].status not in ("approved",)
                       and k not in ("training", "evaluation")]
            if missing and key in ("data", "policy", "protocol"):
                raise ValueError(f"approve {', '.join(missing)} first")
            if key in ("data", "policy"):  # what was approved is the draft from now on
                drafts = self.drafts(exp.id)
                drafts[key] = snapshot
                (self._folder(exp.id) / "drafts.json").write_text(json.dumps(drafts, indent=1))
            state = exp.stages[key]
            state.status, state.approved_at, state.note = "approved", time.time(), note
            state.snapshot, state.snapshot_hash = snapshot, digest(snapshot)
            following = NEXT.get(key)
            if following and exp.stages[following].status in ("waiting", "approved", "changed", "failed"):
                if following not in ("training", "evaluation"):
                    exp.stages[following].status = "open"
            if key == "compare":
                exp.finished = time.time()
            self._save(exp)
            self._history(exp.id, "approved", stage=key, snapshot=snapshot, note=note)
            if following:
                info = STAGES[following]
                self.notify(exp, following, "success", f"{STAGES[key]['title']} approved → {info['title']}",
                            (summary + " " if summary else "") + info["about"], info["href"])
            else:
                self.notify(exp, key, "success", f"Experiment complete: {exp.name}",
                            summary or "Every stage approved. Start a new experiment to try the next idea.", "/")
            return exp

    def run_started(self, run_id: str, recipe: dict) -> Experiment:
        with self.lock:
            exp = self.current()
            protocol = exp.stages["protocol"]
            protocol.status, protocol.approved_at = "approved", time.time()
            protocol.snapshot, protocol.snapshot_hash = recipe, digest(recipe)
            training = exp.stages["training"]
            training.status, training.run_id, training.note = "running", run_id, "Sent to Kaggle"
            for later in ("evaluation", "compare"):
                exp.stages[later] = StageState()
            exp.runs = [*exp.runs, run_id]
            exp.finished = None
            self._save(exp)
            self._history(exp.id, "run_started", run_id=run_id, recipe=recipe)
            self.notify(exp, "training", "info", f"Training run {run_id} sent to Kaggle",
                        "It waits for a free T4, then trains. You will be told when it ends.", f"/runs/{run_id}")
            return exp

    def run_ended(self, run_id: str, status: str, message: str, headline: dict[str, Any]) -> None:
        """Called by the run store when one of this experiment's runs finishes, fails or is stopped."""
        with self.lock:
            for exp in self.all():
                if run_id in exp.runs:
                    break
            else:
                return
            training = exp.stages["training"]
            if training.run_id == run_id:
                if status == "done":
                    training.status, training.approved_at, training.note = "approved", time.time(), "Finished"
                    exp.stages["evaluation"] = StageState(status="open", run_id=run_id)
                else:
                    training.status, training.note = "failed", message[:200]
                    exp.stages["protocol"].status = "open"
                self._save(exp)
            self._history(exp.id, "run_ended", run_id=run_id, status=status, message=message, headline=headline)
            if status == "done":
                figures = ", ".join(f"{label} {headline[key]:.0%}" for key, label in
                                    (("accuracy", "accuracy"), ("recall", "caught"), ("false_alarm_rate", "false alarms"))
                                    if isinstance(headline.get(key), (int, float)))
                self.notify(exp, "evaluation", "success", f"Run {run_id} finished → Evaluation",
                            f"{figures or 'Results are in'}. Review the evaluation and approve it to compare.",
                            f"/runs/{run_id}?tab=evaluation")
            else:
                self.notify(exp, "training", "error", f"Run {run_id} {status}",
                            f"{message[:300]} Everything it reported is saved on this computer; fix the recipe and "
                            "launch again.", f"/runs/{run_id}")

    # ------------------------------------------------------------ notifications

    def notify(self, exp: Experiment | None, stage: str | None, level: str, title: str, body: str,
               href: str | None = None) -> Notification:
        with self.lock:
            note = Notification(id=(self.notifications[-1].id + 1) if self.notifications else 1, time=time.time(),
                                experiment=exp.id if exp else None, stage=stage, level=level, title=title, body=body,
                                href=href, channels=notify.channels())
            self.notifications.append(note)
            self._write_notifications()
        notify.send(title, body, href, on_result=lambda channel, result: self._delivered(note.id, channel, result))
        return note

    def _delivered(self, note_id: int, channel: str, result: str) -> None:
        with self.lock:
            for note in self.notifications:
                if note.id == note_id:
                    note.channels = {**note.channels, channel: result}
            self._write_notifications()

    def _write_notifications(self) -> None:
        path = self.root / "notifications.jsonl"
        temporary = path.with_suffix(".tmp")
        temporary.write_text("".join(n.model_dump_json() + "\n" for n in self.notifications[-500:]))
        temporary.replace(path)

    def mark_read(self, up_to: int | None = None) -> None:
        with self.lock:
            for note in self.notifications:
                if up_to is None or note.id <= up_to:
                    note.read = True
            self._write_notifications()


def view(exp: Experiment) -> dict[str, Any]:
    """The experiment as the pages read it: stages in order with their titles."""
    return {**exp.model_dump(mode="json", exclude={"stages"}),
            "stages": [{"key": key, **STAGES[key], **exp.stages[key].model_dump(mode="json", exclude={"snapshot"})}
                       for key in ORDER]}
