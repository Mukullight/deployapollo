"""Kaggle entry point for one arena run (a template: labkit_adapter.build fills in CONFIG and BUNDLE).

Kaggle uploads only this one file, so the arena package travels inside it as a zip. The job installs vLLM, serves the
agent model on one T4, runs experiment.run, and writes results.json. If vLLM cannot start on the GPU, it falls back to
transformers. Progress goes to the log as "@@{json}" lines, which labkit reads.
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
WORK = pathlib.Path("/kaggle/working")


def emit(kind, **fields):
    print("@@" + json.dumps({"kind": kind, "t": round(time.time(), 1), **fields}), flush=True)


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
    started = time.time()
    source = WORK / "src"
    zipfile.ZipFile(io.BytesIO(base64.b64decode(BUNDLE))).extractall(source)
    sys.path.insert(0, str(source))
    os.environ.setdefault("DATA_DIR", str(WORK / "dataset"))
    emit("start", gpus=gpus(), python=sys.version.split()[0])
    pip("pytest")  # the sandboxes run each repository's tests

    from arena import experiment
    from arena.schemas import RunConfig

    config = RunConfig.model_validate(CONFIG["run"])
    backend = backend_for(config.model)
    emit("backend", name=backend.name)
    results = experiment.run(config, backend, "/kaggle/temp/arena", emit=emit)
    results.environment.update({"gpus": gpus(), "seconds": round(time.time() - started), "python": sys.version.split()[0]})
    (WORK / "results.json").write_text(results.model_dump_json())
    emit("done", seconds=round(time.time() - started), attempts=len(results.attempts), scores=len(results.scores))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        (WORK / "failure.json").write_text(json.dumps({"error": f"{type(error).__name__}: {error}",
                                                       "trace": traceback.format_exc()[-4000:]}))
        emit("failed", error=f"{type(error).__name__}: {error}"[-1200:])
        raise
