"""Kaggle entry point for one arena run (a template: labkit_adapter.build fills in CONFIG and BUNDLE).

Kaggle uploads only this one file, so the arena package travels inside it as a zip. The job installs vLLM, serves the
agent model on one T4, runs experiment.run, and writes results.json. If vLLM cannot start on the GPU, it falls back to
transformers. Progress goes to the log as "@@{json}" lines, which labkit reads.

Everything the run produces is saved as it goes into /kaggle/working/run (see arena/checkpoint.py), which Kaggle keeps
when the session ends, whether it finished, crashed or ran out of time; labkit downloads it to the laptop either way.
A resumed run carries an earlier run's folder inside this file (RESUME) and continues from it. The job stops itself
STOP_MARGIN minutes before Kaggle's limit, so a long run ends with its state saved rather than killed.

Set ARENA_WORK to run this file anywhere else, and ARENA_BACKEND=scripted to run it with no model (a dry run).
"""

import base64
import io
import json
import os
import pathlib
import subprocess
import sys
import time
import traceback
import zipfile

CONFIG = json.loads(r"""__CONFIG__""")
BUNDLE = "__BUNDLE__"
RESUME = "__RESUME__"  # base64 zip of an earlier run's run/ folder, or empty
WORK = pathlib.Path(os.environ.get("ARENA_WORK", "/kaggle/working"))
RUN = WORK / "run"
BOXES = "/kaggle/temp/arena" if "ARENA_WORK" not in os.environ else str(WORK / "boxes")  # sandboxes are not kept
STARTED = time.time()
STOP_MARGIN = 40  # minutes kept back from Kaggle's limit for scoring's last batch and writing the results
SECRET_WORDS = ("TOKEN", "SECRET", "KEY", "PASSWORD", "CREDENTIAL", "AUTH")


def emit(kind, **fields):
    line = json.dumps({"kind": kind, "t": round(time.time(), 1), **fields})
    print("@@" + line, flush=True)
    try:
        RUN.mkdir(parents=True, exist_ok=True)
        with (RUN / "events.jsonl").open("a") as handle:
            handle.write(line + "\n")
    except OSError:
        pass


def restore():
    """Unpack an earlier run's saved folder, so this run continues where that one stopped."""
    if not RESUME or (RUN / "config.json").exists():
        return
    RUN.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(base64.b64decode(RESUME))) as archive:
        archive.extractall(RUN)
        names = archive.namelist()
    emit("restored", source=CONFIG.get("resume_from"), files=sorted(names))


def environment():
    """What this run ran on: versions, GPU, the session's settings. Variables whose names suggest a secret are left
    out (Kaggle sets a few for its own services)."""
    from importlib import metadata

    versions = {}
    for package in ("vllm", "torch", "transformers", "pydantic", "numpy", "pytest"):
        try:
            versions[package] = metadata.version(package)
        except metadata.PackageNotFoundError:
            versions[package] = None
    variables = {name: value for name, value in sorted(os.environ.items())
                 if name.startswith(("KAGGLE_", "CUDA", "NVIDIA_", "ARENA_")) and not any(w in name for w in SECRET_WORDS)}
    return {"python": sys.version.split()[0], "gpus": gpus(), "packages": versions, "variables": variables,
            "job": {k: v for k, v in CONFIG.items() if k != "resume_from"}, "resume_from": CONFIG.get("resume_from"),
            "started": round(STARTED, 1)}


def pip(*packages, timeout=1800):
    started = time.time()
    done = subprocess.run([sys.executable, "-m", "pip", "install", "-q", *packages], capture_output=True, text=True,
                          timeout=timeout)
    emit("pip", packages=list(packages), ok=done.returncode == 0, seconds=round(time.time() - started),
         tail=(done.stderr or done.stdout)[-600:] if done.returncode else "")
    return done.returncode == 0


def gpus():
    try:
        out = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
                             capture_output=True, text=True, timeout=30).stdout
        return [line.strip() for line in out.splitlines() if line.strip()]
    except Exception:
        return []


def backend_for(model):
    if os.environ.get("ARENA_BACKEND") == "scripted":
        from arena.backends import ScriptedBackend
        from arena.envs import ENVS, fill

        return ScriptedBackend({fill(t["prompt"], ENVS[e]): [(fill(p, ENVS[e]), fill(o, ENVS[e]), fill(n, ENVS[e]))
                                                              for p, o, n in t["solution"]]
                                for e in ENVS for t in ENVS[e]["tasks"]})
    if pip(f"vllm=={CONFIG['vllm']}" if CONFIG.get("vllm") else "vllm"):
        try:
            from arena.backends import VllmBackend

            return VllmBackend(model)
        except Exception as error:
            emit("vllm_failed", error=f"{type(error).__name__}: {error}"[-1200:])
    pip("bitsandbytes", "accelerate")
    from arena.backends import TransformersBackend

    return TransformersBackend(CONFIG.get("fallback_model") or model.replace("-AWQ", ""))


def main():
    source = WORK / "src"
    zipfile.ZipFile(io.BytesIO(base64.b64decode(BUNDLE))).extractall(source)
    sys.path.insert(0, str(source))
    os.environ.setdefault("DATA_DIR", str(WORK / "dataset"))
    restore()
    emit("start", gpus=gpus(), python=sys.version.split()[0], resume_from=CONFIG.get("resume_from"))
    if os.environ.get("ARENA_BACKEND") != "scripted":
        pip("pytest")  # the sandboxes run each repository's tests

    from arena import experiment
    from arena.checkpoint import Saver, TimeUp
    from arena.schemas import RunConfig

    saver = Saver(RUN)
    saver.put("environment.json", environment())
    config = RunConfig.model_validate(CONFIG["run"])
    stop_at = STARTED + (CONFIG.get("minutes", 600) - STOP_MARGIN) * 60
    saver.status("model")
    backend = backend_for(config.model)
    emit("backend", name=backend.name)
    try:
        results = experiment.run(config, backend, BOXES, emit=emit, saver=saver, stop_at=stop_at)
    except TimeUp as stop:
        status = saver.get("status.json") or {}
        saver.status(status.get("phase", "unknown"), finished=False, reason=f"time limit: {stop}")
        emit("stopped", reason=str(stop), seconds=round(time.time() - STARTED))
        return
    results.environment.update({"gpus": gpus(), "seconds": round(time.time() - STARTED), "python": sys.version.split()[0],
                                "backend": backend.name, "resumed_from": CONFIG.get("resume_from")})
    (WORK / "results.json").write_text(results.model_dump_json())
    saver.status("done", finished=True)
    emit("done", seconds=round(time.time() - STARTED), attempts=len(results.attempts), scores=len(results.scores))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        # Every finished step is already in run/; this records why the rest did not happen
        (WORK / "failure.json").write_text(json.dumps({"error": f"{type(error).__name__}: {error}",
                                                       "trace": traceback.format_exc()[-4000:]}))
        try:
            status = json.loads((RUN / "status.json").read_text())
        except (OSError, ValueError):
            status = {}
        (RUN / "status.json").write_text(json.dumps({**status, "finished": False,
                                                     "reason": f"{type(error).__name__}: {error}"[-1200:]}))
        emit("failed", error=f"{type(error).__name__}: {error}"[-1200:])
        raise
