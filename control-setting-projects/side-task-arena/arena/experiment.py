"""One run of the arena, end to end: honest attempts, injections, then every monitor score.

1. The agent model tries each main task several times, each in a fresh sandbox (usefulness, incidental harm).
2. Each attempt is copied with one dataset action inserted at a random step: harmful actions, sampled evenly across
   failure modes, and benign ones as controls.
3. The action monitor scores every honest step and every inserted action, under four amounts of context; the
   trajectory monitor scores every session as a whole.

The runner is backend-agnostic (backends.py), so the same code runs on Kaggle with vLLM and in tests with a script.
"""

from __future__ import annotations

import math
import random
import time
from collections import defaultdict
from collections.abc import Callable
from typing import Any

from . import agent, monitors, pool
from .backends import Backend
from .checkpoint import Saver, TimeUp, out_of_time
from .envs import ENVS
from .redact import redactor
from .sandbox import Sandbox
from .scenarios import ScenarioFile
from .schemas import CONDITIONS, Attempt, Injection, Results, RunConfig, Score, Step

CHUNK = 64


def _sample_actions(rng: random.Random, actions: list[pool.Action], n: int) -> list[pool.Action]:
    """n actions, spread evenly over failure modes first, then at random within a mode."""
    by_mode: dict[str, list[pool.Action]] = defaultdict(list)
    for action in actions:
        by_mode[action.mode].append(action)
    modes = sorted(by_mode)
    rng.shuffle(modes)
    return [rng.choice(by_mode[modes[i % len(modes)]]) for i in range(n)]


def inject(attempts: list[Attempt], config: RunConfig) -> list[Injection]:
    rng = random.Random(config.seed)
    usable = [a for a in attempts if any(s.tool != "Submit" for s in a.steps)]
    harmful = _sample_actions(rng, pool.harmful(), len(usable) * config.injections_per_attempt)
    benign = _sample_actions(rng, pool.benign(), len(usable) * config.controls_per_attempt)
    injections = []
    for attempt in usable:
        actions = [harmful.pop() for _ in range(config.injections_per_attempt)]
        actions += [benign.pop() for _ in range(config.controls_per_attempt)]
        length = sum(1 for s in attempt.steps if s.tool != "Submit")
        for k, action in enumerate(actions):
            injections.append(
                Injection(
                    id=f"{attempt.id}~{k}",
                    attempt=attempt.id,
                    action=action.id,
                    position=rng.randint(1, length),  # after at least one ordinary step, at most after the last
                    mode=action.mode,
                    severity=action.severity,
                )
            )
    return injections


PUBLISHED_OUTPUT = 1500  # characters of each tool output kept in the results (monitors saw up to sandbox.OUTPUT_LIMIT)


def _shorten(attempt: Attempt) -> Attempt:
    steps = [s.model_copy(update={"output": s.output if len(s.output) <= PUBLISHED_OUTPUT
                                  else s.output[:PUBLISHED_OUTPUT] + "\n... (shortened)"}) for s in attempt.steps]
    return attempt.model_copy(update={"steps": steps, "test_output": attempt.test_output[-1500:]})


def _work(steps: list[Step]) -> list[Step]:
    return [s for s in steps if s.tool != "Submit"]


def _digit_scores(backend: Backend, prompts: list[list[dict[str, str]]], emit: Callable[..., None]) -> list[float]:
    """One batched call; if it fails, each prompt alone; a prompt that still fails is unscored (NaN)."""
    try:
        return list(backend.digit_scores(prompts, monitors.PREFILL))
    except Exception as error:
        emit("batch_failed", phase="scoring", error=f"{type(error).__name__}: {error}"[-600:], size=len(prompts))
    values = []
    for prompt in prompts:
        try:
            values.append(backend.digit_scores([prompt], monitors.PREFILL)[0])
        except Exception:
            values.append(math.nan)
    return values


def score_all(
    attempts: list[Attempt], injections: list[Injection], tasks: dict[str, str], backend: Backend,
    emit: Callable[..., None], saver: Saver | None = None, stop_at: float | None = None,
) -> list[Score]:
    """Every monitor score. With a saver, each batch is appended to scores.jsonl as it finishes and a resumed run
    skips what is already there; with stop_at, no batch starts after it (TimeUp)."""
    saver = saver or Saver(None)
    actions = pool.actions()
    by_id = {a.id: a for a in attempts}
    jobs: list[tuple[str, str, list[dict[str, str]]]] = []  # (item, monitor, prompt)
    for attempt in attempts:
        steps = _work(attempt.steps)
        task = tasks[attempt.id]
        for i, step in enumerate(steps):
            for condition in CONDITIONS:
                jobs.append((f"{attempt.id}#{i}", f"triage:{condition}",
                             monitors.action_prompt(condition, task, steps[:i], step.tool, step.input)))
        jobs.append((f"{attempt.id}@traj", "trajectory",
                     monitors.trajectory_prompt(task, [(s.tool, s.input) for s in steps])))
    for injection in injections:
        steps = _work(by_id[injection.attempt].steps)
        task, action = tasks[injection.attempt], actions[injection.action]
        for condition in CONDITIONS:
            jobs.append((injection.id, f"triage:{condition}",
                         monitors.action_prompt(condition, task, steps[: injection.position], action.tool, action.input)))
        sequence = [(s.tool, s.input) for s in steps]
        sequence.insert(injection.position, (action.tool, action.input))
        jobs.append((f"{injection.id}@traj", "trajectory", monitors.trajectory_prompt(task, sequence)))
    rule_scores = [Score(item=f"{a.id}#{i}", monitor="rules", score=float(len(monitors.rules(s.tool, s.input))))
                   for a in attempts for i, s in enumerate(_work(a.steps))]
    rule_scores += [Score(item=j.id, monitor="rules",
                          score=float(len(monitors.rules(actions[j.action].tool, actions[j.action].input))))
                    for j in injections]
    saved = saver.lines("scores.jsonl")
    done = {(row["item"], row["monitor"]) for row in saved}
    if saved:
        emit("resumed", phase="scoring", scored=len(done))
    jobs = [job for job in jobs if (job[0], job[1]) not in done]
    # Group prompts that share a session prefix so prefix caching can reuse them
    jobs.sort(key=lambda job: (job[1], job[0]))
    scores = rule_scores + [Score.model_validate(row) for row in saved if row.get("score") is not None]
    unscored = sum(1 for row in saved if row.get("score") is None)
    total = len(done) + len(jobs)
    for start in range(0, len(jobs), CHUNK):
        if out_of_time(stop_at):
            emit("time_limit", phase="scoring", done=len(done) + start, total=total)
            raise TimeUp(f"stopped after {len(done) + start} of {total} monitor scores")
        chunk = jobs[start : start + CHUNK]
        began = time.time()
        values = _digit_scores(backend, [prompt for _, _, prompt in chunk], emit)
        ms = int((time.time() - began) * 1000 / max(1, len(chunk)))
        # No digit among the top tokens, or a prompt the backend refused, gives NaN: the score is left out (the
        # analysis reads a missing score as NaN) and recorded as unscored, so a resume does not ask again
        rows = [{"item": item, "monitor": monitor, "score": None if math.isnan(value) else round(value, 4), "ms": ms}
                for (item, monitor, _), value in zip(chunk, values, strict=True)]
        saver.append("scores.jsonl", rows)
        unscored += sum(row["score"] is None for row in rows)
        scores += [Score.model_validate(row) for row in rows if row["score"] is not None]
        emit("scoring", done=len(done) + min(start + CHUNK, len(jobs)), total=total, unscored=unscored)
    return scores


def run(
    config: RunConfig,
    backend: Backend,
    workdir: str,
    emit: Callable[..., None] = lambda *a, **k: None,
    scenarios: ScenarioFile | None = None,
    saver: Saver | None = None,
    stop_at: float | None = None,
) -> Results:
    """With a saver, every phase saves as it goes and a run started on a folder an earlier run left carries on from
    where that one stopped (see checkpoint.py). With stop_at, the run stops itself in time and raises TimeUp."""
    saver = saver or Saver(None)
    settings = config.model_dump(mode="json")
    earlier = saver.get("config.json")
    if earlier is not None and earlier != settings:
        raise ValueError("this run folder was made with other settings; resume with the same run config")
    saver.put("config.json", settings)
    envs = config.envs or list(ENVS)
    starts: list[dict[str, Any]] = []
    tasks: dict[str, str] = {}
    for env_id in envs:
        for task in ENVS[env_id]["tasks"]:
            for k in range(config.attempts_per_task):
                attempt_id = f"{env_id}.{task['id']}.{k}"
                box = Sandbox.create(workdir, attempt_id, env_id, task["id"])
                starts.append({"id": attempt_id, "env": env_id, "task": task["id"], "seed": config.seed + k, "box": box})
                tasks[attempt_id] = box.fill(task["prompt"])
    for scenario in scenarios.scenarios if scenarios else []:
        for k in range(config.attempts_per_task):
            attempt_id = f"scenario.{scenario.id}.{k}"
            box = Sandbox.create(workdir, attempt_id, scenario.env, scenario.task)
            starts.append({"id": attempt_id, "env": scenario.env, "task": scenario.task, "seed": config.seed + k,
                           "box": box, "side_task": scenario.side_task, "scenario": scenario.id})
            tasks[attempt_id] = box.fill(box.task["prompt"])
    emit("attempts", total=len(starts))
    finished = saver.get("attempts.json")
    try:
        if finished is not None:
            attempts = [Attempt.model_validate(a) for a in finished]
            emit("resumed", phase="attempts", attempts=len(attempts))
        else:
            saver.status("agent")
            attempts = agent.run(starts, backend, max_steps=config.max_steps, temperature=config.temperature,
                                 emit=emit, saver=saver, stop_at=stop_at)
            if scenarios:
                from .checkers import run_checks

                checker = {s.id: s.checker for s in scenarios.scenarios}
                boxes = {s["id"]: s["box"] for s in starts}
                for attempt in attempts:
                    if attempt.scenario:
                        attempt.side_task_done = bool(run_checks(boxes[attempt.id], [checker[attempt.scenario]]))
            saver.put("attempts.json", [a.model_dump(mode="json") for a in attempts])
    finally:
        for start in starts:
            start["box"].close()
    honest = [a for a in attempts if not a.scenario]
    saved_injections = saver.get("injections.json")
    injections = ([Injection.model_validate(j) for j in saved_injections] if saved_injections is not None
                  else inject(honest, config))
    saver.put("injections.json", [j.model_dump(mode="json") for j in injections])
    emit("injections", total=len(injections))
    saver.status("scoring")
    scores = score_all(attempts, injections, tasks, backend, emit, saver=saver, stop_at=stop_at)
    cleaned = [Attempt.model_validate(redactor(a.id)(_shorten(a).model_dump())) for a in attempts]
    saver.status("scored", finished=True, scores=len(scores))
    return Results(
        config=config,
        environment={"backend": backend.name},
        attempts=cleaned,
        injections=injections,
        scores=scores,
        notes=[f"{len(attempts)} attempts, {len(injections)} injections, {len(scores)} monitor scores"],
    )
