"""Kaggle's command-line tool, wrapped: upload a job, read its live log, fetch its result files, delete it.

The token comes from the KAGGLE_API_TOKEN environment variable and is only ever kept in memory. It is optional: the
dashboard shows saved runs without it, and only sending, following or deleting a Kaggle job needs it.
"""
import base64
import json
import os
import pathlib
import subprocess
import time
import zlib
from collections.abc import Iterator

from .config import settings

ENDED = ("COMPLETE", "ERROR", "CANCEL")


class KaggleError(RuntimeError):
    pass


def has_credentials() -> bool:
    return bool(os.environ.get("KAGGLE_API_TOKEN")) or (pathlib.Path.home() / ".kaggle" / "kaggle.json").exists()


def call(*args: str, timeout: int = 120) -> str:
    if not has_credentials():
        raise KaggleError("No Kaggle token: everything else works, but sending runs to Kaggle needs one. Restart with KAGGLE_API_TOKEN=... ./start.sh")
    try:
        done = subprocess.run([str(settings.kaggle_bin), *args], text=True, capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired as error:  # Kaggle's API is sometimes slow; callers decide whether to retry
        raise KaggleError(f"Kaggle did not answer within {timeout} s") from error
    text = (done.stdout + done.stderr).strip()
    if done.returncode:
        raise KaggleError(text[-400:] or f"kaggle {args[0]} {args[1]} failed")
    return text


def package(folder: pathlib.Path, kernel: str, config: dict, sources: tuple[str, ...] = ()) -> None:
    """Write the job script, with its settings and the scoring code built in, and Kaggle's metadata."""
    folder.mkdir(parents=True, exist_ok=True)
    packed = base64.b64encode(zlib.compress(json.dumps(config).encode(), 9)).decode()  # keeps the file small
    unpack = f'CONFIG = json.loads(__import__("zlib").decompress(__import__("base64").b64decode("{packed}")))'
    scoring = (pathlib.Path(__file__).parent / "scoring.py").read_text()
    source = settings.job_script.read_text()
    source = source.replace("CONFIG = {}  # replaced by the dashboard", unpack, 1)
    source = source.replace('SCORING = ""  # replaced by the dashboard: the source of lab/scoring.py',
                            f"SCORING = {scoring!r}", 1)
    if "CONFIG = json.loads" not in source or "SCORING = \"\"  # replaced" in source:
        raise KaggleError("could not build the job script")
    (folder / "job.py").write_text(source)
    (folder / "kernel-metadata.json").write_text(json.dumps({
        "id": kernel, "title": kernel.split("/")[1], "code_file": "job.py", "language": "python",
        "kernel_type": "script", "is_private": True, "enable_gpu": True, "enable_internet": True,
        "kernel_sources": list(sources)}))


def push(folder: pathlib.Path, minutes: int) -> str:
    """Upload and start the job. Returns Kaggle's version number."""
    text = call("kernels", "push", "-p", str(folder), "--accelerator", settings.gpu, "-t", str(minutes * 60),
                timeout=300)
    if "successfully pushed" not in text.lower() or "version " not in text.lower():
        raise KaggleError(f"Kaggle refused the job: {text[-300:]}")
    return text.lower().split("version ")[1].split()[0].strip(".,")


def status(kernel: str) -> str:
    text = call("kernels", "status", kernel)
    for word in (*ENDED, "RUNNING", "QUEUED"):
        if word in text.upper():
            return word
    return text.splitlines()[-1][-80:] if text else "UNKNOWN"


def events(line: str) -> Iterator[dict]:
    """The "@@{json}" reports in one log line, whether Kaggle sends plain text or JSON log records."""
    line = line.strip()
    try:
        record = json.loads(line.lstrip("[,").rstrip("],"))
        line = record["data"] if isinstance(record, dict) else line
    except (ValueError, KeyError, TypeError):
        pass
    for part in line.splitlines():
        if part.startswith("@@"):
            try:
                yield json.loads(part[2:])
            except ValueError:
                pass


def follow(kernel: str, version: str | None, still_wanted, on_line=None) -> Iterator[dict]:
    """Every report the job prints, live, reconnecting if the stream drops, until the job ends.

    Reports may repeat after a reconnect; each carries a number "n", so the caller can skip ones it has seen.
    """
    reference = f"{kernel}/{version}" if version else kernel
    while still_wanted():
        stream = subprocess.Popen([str(settings.kaggle_bin), "kernels", "logs", "-f", reference], text=True,
                                  stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                  env={**os.environ, "PYTHONUNBUFFERED": "1"})
        try:
            for line in stream.stdout or ():
                if on_line:
                    on_line(line)
                yield from events(line)
                if not still_wanted():
                    return
        finally:
            stream.terminate()
            stream.wait()
        try:
            state = status(kernel)
        except KaggleError:  # a slow or failed status check is not the end of the run: wait and ask again
            state = "UNKNOWN"
        if state in ENDED:
            try:
                for line in call("kernels", "logs", reference, timeout=180).splitlines():
                    if on_line:
                        on_line(line + "\n")
                    yield from events(line)
            except KaggleError:
                pass
            yield {"kind": "kaggle_ended", "state": state, "n": -1}
            return
        time.sleep(30 if state == "UNKNOWN" else 5)


def output(kernel: str, folder: pathlib.Path, pattern: str) -> list[pathlib.Path]:
    folder.mkdir(parents=True, exist_ok=True)
    call("kernels", "output", kernel, "-p", str(folder), "--file-pattern", pattern, "-o", "-q", timeout=600)
    return sorted(folder.iterdir())


def delete(kernel: str) -> None:
    call("kernels", "delete", kernel, "--yes")
