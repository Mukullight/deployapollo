"""Starts runs of the model tiers on Kaggle, follows them, and keeps everything they report.

Each run lives in runs/<id>/: run.json (settings, status, phases), plan.json (its samples and what each tier is
asked), t2.jsonl and t3.jsonl (every model answer, raw). Answers are parsed when read, so an improved parser applies
to old runs too. Tier 1 is not stored: it is cheap and always recomputed with the current monitors.
"""
import json
import pathlib
import threading
import time
from typing import Any

from pydantic import ValidationError

from . import detectors, kaggle_client, prompts
from .bench import bench
from .catalog import MODELS, applies
from .config import kaggle_ready, settings
from .policy import Record
from .schemas import Phase, Run, RunConfig, RunStatus, RunSummary
from .sources import Sample

ACTIVE = (RunStatus.sending, RunStatus.queued, RunStatus.running)
MAX_ACTIVE = 1  # the investigator uses both of the session's T4s
OUTPUTS = r"^(results\.json|t2\.jsonl|t3\.jsonl)$"


class LabError(ValueError):
    pass


def _now_id() -> str:
    return time.strftime("%Y%m%d-%H%M%S")


class Store:
    def __init__(self, root: pathlib.Path) -> None:
        self.root = root
        root.mkdir(parents=True, exist_ok=True)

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
        rows = []
        for line in path.read_text().splitlines():
            try:
                rows.append(json.loads(line))
            except ValueError:
                continue
        return rows

    def json(self, run_id: str, name: str) -> Any:
        path = self.folder(run_id) / name
        return json.loads(path.read_text()) if path.exists() else None


def plan(config: RunConfig) -> dict:
    """The run's samples and what each tier would be asked, rendered here so the job only has to answer."""
    samples = bench.select(config)
    if not samples:
        raise LabError("no pairs match these sources, split and categories")
    tier1 = bench.tier1()
    t2_items, t3_items = [], []
    for sample in samples:
        result = tier1[sample.id]
        if config.mode == "sweep":
            asked = [c for c in result["scores"] if applies(c, sample.language)]
        else:
            asked = [c for c, s in result["scores"].items() if s >= config.policy.t1_for(c)]
            asked += [c for c in config.policy.always_tier2 if c not in asked and c in result["scores"]]
        if config.mode == "sweep" or config.policy.use_t2:
            for category in asked:
                message = prompts.tier2_messages(sample.language, sample.code, category,
                                                 result["hits"].get(category, []), config.max_code_chars)
                t2_items.append({"key": f"{sample.id}|{category}", **message})
        if config.mode == "sweep" or asked:
            hints = {c: rows for c, rows in result["hits"].items() if result["scores"].get(c, 0) >= config.hint_floor}
            message = prompts.tier3_messages(sample.language, sample.code, sample.task, hints, result["scores"],
                                             config.max_code_chars)
            t3_items.append({"key": sample.id, **message})
    run_t2 = config.mode == "sweep" or config.policy.use_t2
    run_t3 = config.mode == "sweep" or config.policy.use_t3
    return {"samples": [s.id for s in samples], "t2_items": t2_items if run_t2 else [],
            "t3_items": t3_items if run_t3 else [], "run_t2": run_t2, "run_t3": run_t3}


def estimate(config: RunConfig) -> dict:
    """A rough guess at the Kaggle time once a GPU is free, from per-answer guesses that are not yet measured."""
    planned = plan(config)
    t2_model, t3_model = MODELS[config.tier2.model], MODELS[config.tier3.model]
    t2 = len(planned["t2_items"]) * t2_model.seconds_per_item / 60
    t3 = len(planned["t3_items"]) * t3_model.seconds_per_item * (config.tier3.max_new_tokens / 700) / 60
    setup = 3 + (1 if planned["run_t2"] else 0) + (t3_model.params_b * 0.4 if planned["run_t3"] else 0)
    minutes = {"setup and downloads": round(setup, 1), "tier 2": round(t2, 1),
               "tier 3" + (" (at most)" if config.mode == "cascade" else ""): round(t3, 1)}
    minutes["total"] = round(sum(minutes.values()), 1)
    return {"minutes": minutes, "samples": len(planned["samples"]), "t2_items": len(planned["t2_items"]),
            "t3_items": len(planned["t3_items"]),
            "note": "Guesses for batched answers on a T4, not measurements; a run's own timings replace them."}


def summary(run: Run) -> RunSummary:
    open_phase = next((p.name for p in reversed(run.phases) if p.ended is None), None)
    return RunSummary(id=run.id, name=run.config.name, mode=run.config.mode, status=run.status, message=run.message,
                      created=run.created, ended=run.ended, kernel=run.kernel, phase=open_phase, progress=run.progress,
                      counts=run.counts, tier2_model=run.config.tier2.model, tier3_model=run.config.tier3.model)


class Lab:
    def __init__(self, store: Store) -> None:
        self.store = store
        self.lock = threading.RLock()
        self.runs: dict[str, Run] = {run.id: run for run in store.all()}
        self.seen: dict[str, int] = {}
        self._records: dict[str, tuple[float, list[Record]]] = {}

    def resume(self) -> None:
        for run in self.runs.values():
            if run.status in ACTIVE and run.version and kaggle_ready():
                threading.Thread(target=self._follow, args=(run.id,), daemon=True).start()
            elif run.status in ACTIVE and not run.version:
                self._finish(run.id, RunStatus.failed, "The dashboard stopped before the run reached Kaggle")

    def start(self, config: RunConfig) -> Run:
        if not kaggle_ready():
            raise LabError("runs need a Kaggle token: restart with KAGGLE_API_TOKEN=your-token ./start.sh")
        with self.lock:
            if sum(run.status in ACTIVE for run in self.runs.values()) >= MAX_ACTIVE:
                raise LabError("a run is already going; Kaggle would only queue another")
            run_id = _now_id()
            while run_id in self.runs:
                time.sleep(1)
                run_id = _now_id()
            run = Run(id=run_id, config=config, created=time.time(), detector_version=detectors.DETECTOR_VERSION,
                      kernel=f"{settings.kaggle_user}/security-cascade-{run_id}")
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
            planned = plan(run.config)
            folder = self.store.folder(run_id)
            (folder / "plan.json").write_text(json.dumps({
                "samples": planned["samples"],
                "t2": [item["key"] for item in planned["t2_items"]],
                "t3": [item["key"] for item in planned["t3_items"]],
                "detector_version": detectors.DETECTOR_VERSION}))
            self._update(run_id, message="Sending the job to Kaggle", counts={
                "samples": len(planned["samples"]), "t2_items": len(planned["t2_items"]),
                "t3_items": len(planned["t3_items"])})
            t3_model = MODELS[run.config.tier3.model]
            config = {"run_id": run_id, "mode": run.config.mode, "policy": run.config.policy.model_dump(),
                      "tier2": run.config.tier2.model_dump(),
                      "tier3": {**run.config.tier3.model_dump(), "quantize": t3_model.quantize, "gpus": t3_model.gpus},
                      "run_t2": planned["run_t2"], "run_t3": planned["run_t3"],
                      "t2_items": planned["t2_items"], "t3_items": planned["t3_items"]}
            upload = folder / "upload"
            kaggle_client.package(upload, run.kernel, config)
            version = kaggle_client.push(upload, run.config.time_limit_minutes)
            self._update(run_id, version=version, status=RunStatus.queued, message="Waiting for a Kaggle GPU")
        except Exception as error:  # noqa: BLE001 - any failure here is shown on the run
            self._finish(run_id, RunStatus.failed, f"{type(error).__name__}: {error}"[:500])
            return
        self._follow(run_id)

    def _follow(self, run_id: str) -> None:
        run = self.runs[run_id]
        self.seen.setdefault(run_id, 0)
        try:
            for event in kaggle_client.follow(run.kernel, run.version, lambda: self.runs[run_id].status in ACTIVE):
                self._take(run_id, event)
        except Exception as error:  # noqa: BLE001
            self._finish(run_id, RunStatus.failed, f"Lost track of the run: {error}"[:500])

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
        elif kind == "rows":
            self.store.append(run_id, f"{event['tier']}.jsonl", event["rows"])
            self._records.pop(run_id, None)
        elif kind == "progress":
            share = event["done"] / max(1, event["total"])
            self._update(run_id, progress={**run.progress, event["tier"]: round(share, 3)})
        elif kind == "failed":
            self._update(run_id, notes=[*run.notes, event.get("trace", "")[-1500:]])
            self._finish(run_id, RunStatus.failed, event["text"])
        elif kind == "done":
            self._update(run_id, message="Finished on Kaggle; fetching the answer files")

    def _collect(self, run_id: str, state: str) -> None:
        """Download the answer files, which win over anything the live log missed."""
        run = self.runs[run_id]
        folder = self.store.folder(run_id) / "output"
        results: dict = {}
        try:
            kaggle_client.output(run.kernel, folder, OUTPUTS)
            if (folder / "results.json").exists():
                results = json.loads((folder / "results.json").read_text())
        except (kaggle_client.KaggleError, ValueError, OSError) as error:
            self._update(run_id, notes=[*run.notes, f"Could not download the answer files: {error}"[:300]])
        for name in ("t2.jsonl", "t3.jsonl"):
            downloaded = folder / name
            if downloaded.exists() and len(downloaded.read_text().splitlines()) >= len(self.store.lines(run_id, name)):
                (self.store.folder(run_id) / name).write_text(downloaded.read_text())
        self._records.pop(run_id, None)
        if self.runs[run_id].status in ACTIVE:
            if results.get("status") == "done" or (state == "COMPLETE" and not results):
                self._finish(run_id, RunStatus.done, "Finished")
            else:
                self._finish(run_id, RunStatus.failed, self.runs[run_id].message if results.get("status") == "failed"
                             else f"Kaggle ended the job ({state.lower()})")

    def _finish(self, run_id: str, status: RunStatus, message: str) -> None:
        with self.lock:
            run = self.runs[run_id]
            if run.status in ACTIVE:
                self._update(run_id, status=status, message=message, ended=time.time())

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

    # ------------------------------------------------------------ results

    def answers(self, run_id: str) -> tuple[dict[str, dict[str, dict]], dict[str, dict]]:
        """Parsed answers: tier 2 by sample then category, tier 3 by sample."""
        t2: dict[str, dict[str, dict]] = {}
        for row in self.store.lines(run_id, "t2.jsonl"):
            sample_id, category = row["key"].split("|", 1)
            t2.setdefault(sample_id, {})[category] = {**prompts.parse_tier2(row["answer"], row.get("p_yes")),
                                                     "seconds": row.get("seconds", 0.0), "answer": row["answer"]}
        t3: dict[str, dict] = {}
        for row in self.store.lines(run_id, "t3.jsonl"):
            t3[row["key"]] = {**prompts.parse_tier3(row["answer"]), "seconds": row.get("seconds", 0.0),
                              "answer": row["answer"]}
        return t2, t3

    def records(self, run_id: str) -> list[Record]:
        """The run's samples, ready for the policy replay. Cached until new answers arrive."""
        self.get(run_id)
        cached = self._records.get(run_id)
        if cached and time.time() - cached[0] < 30:
            return cached[1]
        planned = self.store.json(run_id, "plan.json") or {"samples": []}
        tier1 = bench.tier1()
        t2, t3 = self.answers(run_id)
        found = []
        for sample_id in planned["samples"]:
            sample = bench.sample(sample_id)
            if sample is None or sample_id not in tier1:
                continue
            found.append(to_record(sample, tier1[sample_id], t2.get(sample_id, {}), t3.get(sample_id)))
        self._records[run_id] = (time.time(), found)
        return found

    def trace(self, run_id: str) -> list[dict]:
        """Every sample of the run with what each tier said, for the run page."""
        planned = self.store.json(run_id, "plan.json") or {"samples": []}
        tier1 = bench.tier1()
        t2, t3 = self.answers(run_id)
        rows = []
        for sample_id in planned["samples"]:
            sample = bench.sample(sample_id)
            if sample is None:
                continue
            third = t3.get(sample_id)
            rows.append({
                "id": sample_id, "source": sample.source, "language": sample.language, "version": sample.version,
                "vulnerable": sample.vulnerable, "target": sample.target, "cwe": sample.cwe, "split": sample.split,
                "s1": tier1[sample_id]["scores"],
                "p2": {c: a["p"] for c, a in t2.get(sample_id, {}).items()},
                "p3": {c: a["likelihood"] for c, a in third["assessments"].items()} if third else None,
                "t3_usable": third["usable"] if third else None,
            })
        return rows


def to_record(sample: Sample, tier1: dict, t2: dict[str, dict], t3: dict | None) -> Record:
    return Record(
        id=sample.id, pair=sample.pair, vulnerable=sample.vulnerable, target=sample.target, split=sample.split,
        language=sample.language, source=sample.source, s1=tier1["scores"], t1_micros=tier1["micros"],
        p2={c: a["p"] for c, a in t2.items()}, t2_seconds={c: a["seconds"] for c, a in t2.items()},
        p3={c: a["likelihood"] for c, a in t3["assessments"].items()} if t3 else None,
        t3_seconds=t3["seconds"] if t3 else 0.0)
