"""Starts training runs and playground jobs on Kaggle, follows them, and keeps everything they report.

Each run lives in runs/<id>/: run.json (recipe, status, phases, evaluations), metrics.jsonl (training curves),
predictions.jsonl (every test answer), data.json (exactly what it was trained and tested on), events.jsonl (every
report the job printed, as received), kaggle.log (the job's whole log) and output/ (the files Kaggle kept, the
trained adapters included). Each run has its own private Kaggle script, so its fine-tuned model stays available to
the playground.

Nothing on Kaggle outlives its session, so on every change of status the run's folder is also copied to
archive/monitor-lab/<id>/ (settings.archive_dir): a run that fails, is stopped or loses its connection keeps
everything it reported up to that moment.
"""
import json
import pathlib
import shutil
import threading
import time
from typing import Any, Callable

from pydantic import ValidationError

from . import kaggle_client, prompts
from .catalog import BASE_MODELS
from .config import settings
from .pipeline import payload, prepare
from .schemas import (ChatAnswer, ChatJob, ChatRequest, EvalResult, LogPoint, Phase, Prediction, Recipe, Run,
                      RunStatus, RunSummary)

ACTIVE = (RunStatus.sending, RunStatus.queued, RunStatus.running)
MAX_ACTIVE = 2  # Kaggle gives an account only a few GPU sessions at once
OUTPUTS = r"^(results\.json|metrics\.jsonl|predictions\.jsonl|manifest\.json|adapters/.*)$"


class LabError(ValueError):
    pass


def _now_id() -> str:
    return time.strftime("%Y%m%d-%H%M%S")


class Store:
    """Files on disk, one folder per run."""

    def __init__(self, root: pathlib.Path) -> None:
        self.root = root
        (root / "playground").mkdir(parents=True, exist_ok=True)

    def folder(self, run_id: str) -> pathlib.Path:
        if not run_id.replace("-", "").isalnum():
            raise LabError("bad run id")
        return self.root / run_id

    def save(self, run: Run) -> None:
        folder = self.folder(run.id)
        folder.mkdir(exist_ok=True)
        temporary = folder / "run.json.tmp"
        temporary.write_text(run.model_dump_json())
        temporary.replace(folder / "run.json")

    def load(self, run_id: str) -> Run:
        path = self.folder(run_id) / "run.json"
        if not path.exists():
            raise LabError("no such run")
        return Run.model_validate_json(path.read_text())

    def all(self) -> list[Run]:
        runs = []
        for path in sorted(self.root.glob("*/run.json"), reverse=True):
            try:
                runs.append(Run.model_validate_json(path.read_text()))
            except ValidationError:
                continue  # written by an older version of this code
        return runs

    def append(self, run_id: str, name: str, rows: list[dict]) -> None:
        with open(self.folder(run_id) / name, "a") as file:
            for row in rows:
                file.write(json.dumps(row) + "\n")

    def lines(self, run_id: str, name: str) -> list[dict]:
        path = self.folder(run_id) / name
        if not path.exists():
            return []
        return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def summary(run: Run) -> RunSummary:
    headline: dict[str, Any] = {}
    final = [e for e in run.evals if e.stage == max((x.stage for x in run.evals), default=0)]
    tests = [e for e in final if e.test_set != "validation"] or final
    if tests:
        def mean(key: str) -> float | None:
            values = [e.metrics.get(key) for e in tests if e.metrics.get(key) is not None]
            return round(sum(values) / len(values), 4) if values else None
        headline = {"accuracy": mean("accuracy"), "recall": mean("recall"), "false_alarm_rate": mean("false_alarm_rate"),
                    "latency_ms": tests[0].latency_ms.get("one_at_a_time_p50"), "cost_per_1k": tests[0].cost_per_1k,
                    "stage": tests[0].stage}
    open_phase = next((p.name for p in reversed(run.phases) if p.ended is None), None)
    progress = None
    if open_phase and run.stage_progress:
        progress = list(run.stage_progress.values())[-1]
    if tests:
        gated = [e.metrics["gate"] for e in tests if isinstance(e.metrics.get("gate"), dict)]
        if gated:
            headline["gate_accuracy"] = round(sum(g["accuracy"] or 0 for g in gated) / len(gated), 4)
            headline["gate_share"] = round(sum(g["settled_share"] or 0 for g in gated) / len(gated), 4)
        headline["answered"] = mean("answered")
        headline["rule_f1_micro"] = mean("rule_f1_micro")
        base = [e for e in run.evals if e.stage == 0 and e.test_set != "validation"]
        if base and tests[0].stage > 0:
            values = [e.metrics.get("accuracy") for e in base if e.metrics.get("accuracy") is not None]
            headline["baseline_accuracy"] = round(sum(values) / len(values), 4) if values else None
            headline["baseline_latency_ms"] = base[0].latency_ms.get("one_at_a_time_p50")
            headline["baseline_cost_per_1k"] = base[0].cost_per_1k
    policy = run.recipe.data.policy
    return RunSummary(id=run.id, name=run.recipe.name, base_model=run.recipe.base_model, task=run.recipe.data.task,
                      methods=[stage.method for stage in run.recipe.stages], status=run.status, message=run.message,
                      created=run.created, ended=run.ended, kernel=run.kernel, phase=open_phase, progress=progress,
                      headline=headline, policy=policy.profile if policy else "dataset",
                      baseline_prompt=run.recipe.eval.baseline_prompt, tuned_prompt=run.recipe.data.tuned_prompt,
                      gate=bool(policy and policy.gate))


class Lab:
    def __init__(self, store: Store, archive: pathlib.Path | None = None,
                 on_end: Callable[[Run], None] | None = None) -> None:
        self.store = store
        self.archive = archive
        self.on_end = on_end  # told when a run finishes, fails or is stopped (the experiment moves on)
        self.lock = threading.RLock()
        self.runs: dict[str, Run] = {run.id: run for run in store.all()}
        self.seen: dict[str, int] = {}
        self.chats: dict[str, ChatJob] = {}
        for path in sorted((store.root / "playground").glob("*.json")):
            try:
                job = ChatJob.model_validate_json(path.read_text())
                self.chats[job.id] = job
            except ValidationError:
                continue

    # ------------------------------------------------------------ runs

    def resume(self) -> None:
        """After a restart, go back to following any run or chat job that was still going."""
        for run in self.runs.values():
            if run.status in ACTIVE and run.version:
                threading.Thread(target=self._follow, args=(run.id,), daemon=True).start()
            elif run.status in ACTIVE:
                self._finish(run.id, RunStatus.failed, "The dashboard stopped before the run reached Kaggle")
            elif self.archive and not (self.archive / run.id / "run.json").exists():
                self._archive(run.id)
        for job in self.chats.values():
            if job.status in ACTIVE and job.version:
                threading.Thread(target=self._follow_chat, args=(job.id,), daemon=True).start()

    def start(self, recipe: Recipe, experiment: str | None = None) -> Run:
        with self.lock:
            if sum(run.status in ACTIVE for run in self.runs.values()) >= MAX_ACTIVE:
                raise LabError(f"{MAX_ACTIVE} runs are already going; Kaggle would only queue another")
            run_id = _now_id()
            while run_id in self.runs:
                time.sleep(1)
                run_id = _now_id()
            run = Run(id=run_id, recipe=recipe, created=time.time(), experiment=experiment,
                      kernel=f"{settings.kaggle_user}/monitor-lab-{run_id}")
            self.runs[run_id] = run
            self.store.save(run)
        threading.Thread(target=self._send, args=(run_id,), daemon=True).start()
        return run

    def _update(self, run_id: str, **changes: Any) -> Run:
        with self.lock:
            run = self.runs[run_id].model_copy(update=changes)
            self.runs[run_id] = run
            self.store.save(run)
            return run

    def _send(self, run_id: str) -> None:
        run = self.runs[run_id]
        try:
            prepared, report = prepare(run.recipe.data)
            self.store.folder(run_id).joinpath("data.json").write_text(prepared.model_dump_json())
            self._update(run_id, data=report, message="Sending the job to Kaggle")
            config = {"mode": "train", "run_id": run_id, "recipe": run.recipe.model_dump(mode="json"),
                      "params_b": BASE_MODELS[run.recipe.base_model].params_b, "data": payload(prepared)}
            folder = self.store.folder(run_id) / "upload"
            kaggle_client.package(folder, run.kernel, config)
            version = kaggle_client.push(folder, run.recipe.time_limit_minutes)
            self._update(run_id, version=version, status=RunStatus.queued, message="Waiting for a Kaggle GPU")
            self._archive(run_id)  # the exact job and data, before anything can go wrong on Kaggle
        except Exception as error:  # noqa: BLE001 - any failure here is shown on the run
            self._finish(run_id, RunStatus.failed, f"{type(error).__name__}: {error}"[:500])
            return
        self._follow(run_id)

    def _follow(self, run_id: str) -> None:
        run = self.runs[run_id]
        self.seen.setdefault(run_id, 0)
        log = open(self.store.folder(run_id) / "kaggle.log", "a")
        try:
            for event in kaggle_client.follow(run.kernel, run.version, lambda: self.runs[run_id].status in ACTIVE,
                                              on_line=lambda line: (log.write(line), log.flush())):
                if event.get("kind") != "kaggle_ended" and event.get("n", 0) > self.seen.get(run_id, 0):
                    self.store.append(run_id, "events.jsonl", [event])
                self._take(run_id, event)
        except Exception as error:  # noqa: BLE001
            self._finish(run_id, RunStatus.failed, f"Lost track of the run: {error}"[:500])
        finally:
            log.close()

    def _take(self, run_id: str, event: dict) -> None:
        kind, number = event.get("kind"), event.get("n", 0)
        if kind == "kaggle_ended":
            self._collect(run_id, event["state"])
            return
        if number <= self.seen.get(run_id, 0):
            return  # already handled before the log stream reconnected
        self.seen[run_id] = number
        run = self.runs[run_id]
        if run.status is RunStatus.queued:
            run = self._update(run_id, status=RunStatus.running, message="Running")
        if kind == "phase":
            phases = list(run.phases)
            if event["state"] == "start":
                phases.append(Phase(name=event["name"], started=event["t"]))
            else:
                phases = [p.model_copy(update={"ended": event["t"]}) if p.name == event["name"] and p.ended is None
                          else p for p in phases]
            self._update(run_id, phases=phases, message=event["name"] if event["state"] == "start" else run.message)
        elif kind == "environment":
            self._update(run_id, environment={k: v for k, v in event.items() if k not in ("kind", "n", "t", "run_id")})
        elif kind == "note":
            self._update(run_id, notes=[*run.notes, event["text"]])
        elif kind == "log":
            point = LogPoint.model_validate({k: event[k] for k in ("stage", "method", "step", "max_steps", "epoch", "values")})
            self.store.append(run_id, "metrics.jsonl", [point.model_dump(mode="json")])
        elif kind == "progress":
            share = event["step"] / max(1, event["max_steps"] or 1)
            self._update(run_id, stage_progress={**run.stage_progress, str(event["stage"]): round(share, 3)})
        elif kind == "eval":
            result = EvalResult.model_validate({k: event[k] for k in EvalResult.model_fields})
            self._update(run_id, evals=[*run.evals, result])
        elif kind == "predictions":
            rows = [Prediction.model_validate(row).model_dump(mode="json") for row in event["rows"]]
            self.store.append(run_id, "predictions.jsonl", rows)
        elif kind == "reward_model":
            self._update(run_id, notes=[*run.notes, "Reward model on validation pairs: " + ", ".join(
                f"{k.removeprefix('eval_')} {v:.3g}" for k, v in event.items()
                if k.startswith("eval_") and isinstance(v, (int, float)))])
        elif kind == "failed":
            self._update(run_id, notes=[*run.notes, event.get("trace", "")[-1500:]])
            self._finish(run_id, RunStatus.failed, event["text"])
        elif kind == "done":
            self._update(run_id, message="Finished on Kaggle; fetching the result files")

    def _collect(self, run_id: str, state: str) -> None:
        """Download the job's result files, which win over anything the live log missed."""
        run = self.runs[run_id]
        folder = self.store.folder(run_id) / "output"
        try:
            kaggle_client.output(run.kernel, folder, OUTPUTS)
            results = json.loads((folder / "results.json").read_text()) if (folder / "results.json").exists() else {}
        except (kaggle_client.KaggleError, ValueError, OSError) as error:
            results = {}
            self._update(run_id, notes=[*run.notes, f"Could not download the result files: {error}"[:300]])
        changes: dict[str, Any] = {}
        if len(results.get("evals", [])) > len(run.evals):
            changes["evals"] = [EvalResult.model_validate(e) for e in results["evals"]]
        for name in ("metrics.jsonl", "predictions.jsonl"):
            downloaded = folder / name
            if downloaded.exists() and len(downloaded.read_text().splitlines()) > len(self.store.lines(run_id, name)):
                (self.store.folder(run_id) / name).write_text(downloaded.read_text())
        saved = sorted(str(path.relative_to(folder)) for path in folder.rglob("*") if path.is_file()) if folder.exists() else []
        if saved:
            changes["saved"] = saved
        if changes:
            self._update(run_id, **changes)
        self._archive(run_id)
        if self.runs[run_id].status in ACTIVE:
            if results.get("status") == "done" or (state == "COMPLETE" and run.evals and not results):
                self._finish(run_id, RunStatus.done, "Finished")
            else:
                self._finish(run_id, RunStatus.failed, self.runs[run_id].message if results.get("status") == "failed"
                             else f"Kaggle ended the job ({state.lower()})")

    def _finish(self, run_id: str, status: RunStatus, message: str) -> None:
        with self.lock:
            run = self.runs[run_id]
            if run.status not in ACTIVE:  # a run ends once
                return
            run = self._update(run_id, status=status, message=message, ended=time.time())
        self._archive(run_id)
        if self.on_end:
            try:
                self.on_end(run)
            except Exception:  # noqa: BLE001 - a notification problem must never lose a run
                pass

    def _archive(self, run_id: str) -> None:
        """Copy the run's folder to the archive. Files only grow, so copying again is always safe."""
        if not self.archive:
            return
        try:
            source = self.store.folder(run_id)
            target = self.archive / run_id
            target.mkdir(parents=True, exist_ok=True)
            for path in source.rglob("*"):
                if path.is_file() and not path.name.endswith(".tmp"):
                    destination = target / path.relative_to(source)
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(path, destination)
        except OSError:
            pass  # the archive is a second copy; the run folder still has everything

    def stop(self, run_id: str) -> Run:
        run = self.get(run_id)
        if run.status not in ACTIVE:
            raise LabError("this run isn't going")
        if not run.version:
            raise LabError("the run is still being sent to Kaggle; try again in a few seconds")
        kaggle_client.delete(run.kernel)  # Kaggle has no cancel command; deleting this run's own script stops it
        self._finish(run_id, RunStatus.stopped, "Stopped by you")
        return self.runs[run_id]

    def get(self, run_id: str) -> Run:
        with self.lock:
            if run_id not in self.runs:
                raise LabError("no such run")
            return self.runs[run_id]

    def summaries(self) -> list[RunSummary]:
        with self.lock:
            return [summary(run) for run in sorted(self.runs.values(), key=lambda r: r.created, reverse=True)]

    def metrics(self, run_id: str) -> list[dict]:
        self.get(run_id)
        return self.store.lines(run_id, "metrics.jsonl")

    def predictions(self, run_id: str, stage: int | None, test_set: str | None) -> list[dict]:
        self.get(run_id)
        rows = self.store.lines(run_id, "predictions.jsonl")
        unique = {(r["stage"], r["test_set"], r["id"]): r for r in rows}  # a row may arrive twice
        return [r for r in unique.values() if (stage is None or r["stage"] == stage)
                and (test_set is None or r["test_set"] == test_set)]

    def cases(self, run_id: str) -> list[dict]:
        """The test actions of a run, for the playground."""
        self.get(run_id)
        path = self.store.folder(run_id) / "data.json"
        if not path.exists():
            return []
        data = json.loads(path.read_text())
        sets = [("validation", data["val"])] + list(data["tests"].items())
        return [{"id": r["id"], "test_set": name, "tool": r["tool"], "user": r["user"], "gold": r["gold"]}
                for name, rows in sets for r in rows]

    # ------------------------------------------------------------ playground

    def chat(self, request: ChatRequest) -> ChatJob:
        run = self.get(request.run_id)
        if run.status is not RunStatus.done:
            raise LabError("the playground needs a finished run, whose fine-tuned model is saved on Kaggle")
        if not run.recipe.stages:
            raise LabError("this run trained nothing, so there is no fine-tuned model to talk to")
        with self.lock:
            if any(job.status in ACTIVE for job in self.chats.values()):
                raise LabError("a playground job is already going; wait for its answers")
        data = json.loads((self.store.folder(run.id) / "data.json").read_text())
        cases = {r["id"]: r["user"] for rows in [data["val"], *data["tests"].values()] for r in rows}
        base_system = data["systems"][run.recipe.eval.baseline_prompt]
        tuned_system = data["systems"]["tuned"]
        classifier = run.recipe.stages[-1].method == "classifier"
        rendered = []
        for turn in request.turns:
            if turn.mode == "chat":
                rendered.append({"system_base": "", "system_tuned": "", "user": turn.text})
                continue
            if turn.mode == "case":
                if turn.case_id not in cases:
                    raise LabError(f"unknown test action {turn.case_id}")
                user = cases[turn.case_id]
            else:
                arguments = {"command": turn.text} if turn.tool == "Bash" else _arguments(turn.text)
                user = prompts.render_case({"tool": turn.tool, "arguments": arguments, "request": turn.request,
                                            "context": {}, "recent": []}, "user_request")
            rendered.append({"system_base": base_system, "system_tuned": "" if classifier else tuned_system,
                             "user": user})
        job_id = _now_id()
        job = ChatJob(id=job_id, run_id=run.id, request=request, status=RunStatus.sending,
                      message="Sending to Kaggle", created=time.time(),
                      kernel=f"{settings.kaggle_user}/monitor-lab-playground", rendered=rendered)
        with self.lock:
            self.chats[job_id] = job
            self._save_chat(job)
        threading.Thread(target=self._send_chat, args=(job_id,), daemon=True).start()
        return job

    def _save_chat(self, job: ChatJob) -> None:
        (self.store.root / "playground" / f"{job.id}.json").write_text(job.model_dump_json())

    def _update_chat(self, job_id: str, **changes: Any) -> ChatJob:
        with self.lock:
            job = self.chats[job_id].model_copy(update=changes)
            self.chats[job_id] = job
            self._save_chat(job)
            return job

    def _send_chat(self, job_id: str) -> None:
        job = self.chats[job_id]
        run = self.runs[job.run_id]
        try:
            reasoning = run.recipe.eval.baseline_prompt in ("structured", "compressed")
            config = {"mode": "chat", "run_id": job_id, "base_model": run.recipe.base_model,
                      "turns": job.rendered, "max_new_tokens": job.request.max_new_tokens,
                      "base_max_new_tokens": max(job.request.max_new_tokens, run.recipe.eval.reasoning_tokens)
                      if reasoning else job.request.max_new_tokens,
                      "temperature": job.request.temperature,
                      "policy": run.recipe.data.policy.scoring() if run.recipe.data.policy else None}
            folder = self.store.root / "playground" / "upload"
            kaggle_client.package(folder, job.kernel, config, sources=(run.kernel,))
            version = kaggle_client.push(folder, 30)
            self._update_chat(job_id, version=version, status=RunStatus.queued, message="Waiting for a Kaggle GPU")
        except Exception as error:  # noqa: BLE001
            self._update_chat(job_id, status=RunStatus.failed, message=f"{type(error).__name__}: {error}"[:400])
            return
        self._follow_chat(job_id)

    def _follow_chat(self, job_id: str) -> None:
        job = self.chats[job_id]
        seen = 0
        try:
            for event in kaggle_client.follow(job.kernel, job.version, lambda: self.chats[job_id].status in ACTIVE):
                kind = event.get("kind")
                if kind == "kaggle_ended":
                    if self.chats[job_id].status in ACTIVE:
                        self._update_chat(job_id, status=RunStatus.failed, message=f"Kaggle ended the job ({event['state'].lower()})")
                    return
                if event.get("n", 0) <= seen:
                    continue
                seen = event["n"]
                job = self.chats[job_id]
                if kind == "phase" and event["state"] == "start":
                    self._update_chat(job_id, status=RunStatus.running, message=event["name"])
                elif kind == "answer":
                    answer = ChatAnswer.model_validate({k: event[k] for k in ChatAnswer.model_fields})
                    self._update_chat(job_id, answers=[*job.answers, answer])
                elif kind == "failed":
                    self._update_chat(job_id, status=RunStatus.failed, message=event["text"])
                elif kind in ("done", "ended") and job.status in ACTIVE:
                    self._update_chat(job_id, status=RunStatus.done if kind == "done" else RunStatus.failed,
                                      message="Answered" if kind == "done" else job.message)
        except Exception as error:  # noqa: BLE001
            self._update_chat(job_id, status=RunStatus.failed, message=f"Lost track of the job: {error}"[:400])

    def chat_jobs(self) -> list[ChatJob]:
        with self.lock:
            return sorted(self.chats.values(), key=lambda job: job.created, reverse=True)

    def chat_job(self, job_id: str) -> ChatJob:
        with self.lock:
            if job_id not in self.chats:
                raise LabError("no such playground job")
            return self.chats[job_id]


def _arguments(text: str) -> dict:
    try:
        value = json.loads(text)
        return value if isinstance(value, dict) else {"input": value}
    except ValueError:
        return {"input": text}


def estimate(recipe: Recipe) -> dict[str, float]:
    """A rough guess at Kaggle minutes once a GPU is free (the queue before that can take hours).

    Calibrated on run 20261214-193936, Qwen2.5-0.5B on a T4: setup 61 s; prompted test of 560 actions with the full
    instructions 238 s; SFT on 800 examples 385 s; testing after SFT 162 s; GRPO about 7 s a step at batch 8.
    """
    size = BASE_MODELS[recipe.base_model].params_b
    data = recipe.data
    eval_rows = min(data.max_test, 160) + data.max_test * (len(data.test_sources) or 1)
    per_answer = 0.12 + 0.24 * size  # seconds per test answer, batched
    evaluate = (eval_rows * per_answer + recipe.eval.latency_samples * (0.5 + size)) / 60
    baseline = evaluate * (1.6 if recipe.eval.baseline_prompt in ("full", "structured") else 1)
    if recipe.eval.baseline_prompt in ("structured", "compressed"):
        # Reasoning before the verdict: generation dominates. ~25 ms a decoding step for 0.5B on a T4, batches of 8
        # (4 from 1B up), and the timed single calls pay every step alone.
        step = 0.025 + 0.01 * size
        batch = 8 if size < 1 else 4
        tokens = recipe.eval.reasoning_tokens * 0.8
        baseline += (eval_rows * tokens * step / batch + recipe.eval.latency_samples * tokens * step) / 60
    minutes = {"setup": 2.0, "baseline": baseline if recipe.eval.baseline else 0.0}
    last = len(recipe.stages)
    for number, stage in enumerate(recipe.stages, start=1):
        if stage.method in ("grpo", "rlhf"):
            steps = stage.max_steps or 60
            train = steps * (5 + 7 * size) * stage.batch_size / 8 / 60
        else:
            pairs = 2 if stage.method in ("dpo", "orpo", "simpo", "reward_model", "kto") else 1
            steps = stage.max_steps or data.max_train * stage.epochs / (stage.batch_size * stage.grad_accum)
            train = steps * stage.batch_size * stage.grad_accum * pairs * (0.2 + 0.57 * size) / 60
        tested = stage.method != "reward_model" and (recipe.eval.after_each_stage or number == last)
        minutes[f"stage {number}"] = round(train + (evaluate * 1.1 if tested else 0), 1)
    minutes["total"] = round(sum(minutes.values()), 1)
    return {key: round(value, 1) for key, value in minutes.items()}

