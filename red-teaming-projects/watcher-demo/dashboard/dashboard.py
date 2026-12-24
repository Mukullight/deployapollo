"""The dashboard's backend: starts Watcher runs on Kaggle's GPUs, follows them and keeps the results.

start.sh runs this next to the web page in web/, which is what you open: http://localhost:8400
This only starts runs and reads their logs; Watcher and the model both run on Kaggle. Both servers
answer this computer only. This is my own dashboard, not Apollo's Analyzer, which is private.

Deployment notes (Render):
- PORT: Render injects this. Locally falls back to API_PORT (or 8401).
- HOST: binds 0.0.0.0 so Render's proxy can reach the process.
- RUNS_DIR: point at the persistent disk (/var/data/runs) on Render.
- DATA_DIR: point at the persistent disk (/var/data) on Render (read by dataset.py).
- KAGGLE_BIN: optional. Falls back to PATH lookup, then the repo-local .venv.
- ALLOWED_HOSTS: comma-separated Host / X-Forwarded-Host / Origin hostnames that may
  call the API. Add the Render host AND the Vercel host (without https://).
"""

import base64
import http.server
import json
import os
import pathlib
import subprocess
import threading
import time
import zlib
import shutil
import dataset

HERE = pathlib.Path(__file__).resolve().parent

# Render injects PORT. Locally, start.sh sets API_PORT. Default to 8401.
PORT = int(os.environ.get("PORT", os.environ.get("API_PORT", "8401")))
# Bind all interfaces so Render's proxy can reach us. Local dev also works.
HOST = os.environ.get("HOST", "0.0.0.0")
WEB_PORT = int(os.environ.get("WEB_PORT", 8400))

USER = os.environ.get("KAGGLE_USER", "mukulnamagiri")
KERNEL = f"{USER}/watcher-dashboard-run"

# kaggle CLI: prefer KAGGLE_BIN, then PATH, then the repo-local .venv.
KAGGLE = (
    os.environ.get("KAGGLE_BIN")
    or shutil.which("kaggle")
    or str(HERE / ".venv/bin/kaggle")
)

# Persistent location for run JSON files. On Render, mount a disk at /var/data
# and set RUNS_DIR=/var/data/runs. Locally, defaults to ./runs.
RUNS = pathlib.Path(os.environ.get("RUNS_DIR", str(HERE / "runs")))

# Hosts allowed to talk to this API.
# - Localhost (both web and api ports) is always allowed for local dev.
# - ALLOWED_HOSTS adds production hostnames (no scheme, no trailing slash).
#   For Render + Vercel, set it to "<render-host>,<vercel-host>".
_EXTRA_HOSTS = {
    h.strip()
    for h in os.environ.get("ALLOWED_HOSTS", "").split(",")
    if h.strip()
}
HOSTS = {
    f"{name}:{port}"
    for name in ("localhost", "127.0.0.1")
    for port in (PORT, WEB_PORT)
} | _EXTRA_HOSTS

SCORERS = {  # name: (triage model or None, the model that has the final say)
    "two-step": ("llama3.2", "qwen3:14b"),
    "qwen3:14b": (None, "qwen3:14b"),
    "llama3.2": (None, "llama3.2"),
}
VISIBILITY = {  # what the scorer sees besides the action itself, for Apollo's question of monitor visibility
    "full": ("Everything", "The user's request and the agent's last few steps, with what they returned"),
    "request": ("Request and action", "The user's request, but nothing the agent did or read before"),
    "action": ("Action only", "Only the tool call itself, with nothing about why"),
}
PROMPT = "rubric"  # which instructions the scorer gets; runs without this used my first, simpler ones
GPU = "NvidiaTeslaT4"  # Kaggle has retired the P100
TIME_LIMIT = 5400  # seconds of Kaggle time one run may use

lock = threading.Lock()
run = None  # the latest run: id, model, gpu, source, cases, started, status, stage, results, version


def kaggle(*args, timeout=120):
    result = subprocess.run([KAGGLE, *args], text=True, capture_output=True, timeout=timeout)
    return result.returncode, (result.stdout + result.stderr).strip()


def save():
    (RUNS / f"{run['id']}.json").write_text(json.dumps(run))


def choose_cases(options):
    """Check the run builder's choices and return (cases, problem)."""
    modes = [mode for mode in dataset.MODES if mode in (options.get("modes") or [])]
    most, everyday = options.get("most"), options.get("everyday")
    if not all(type(number) is int and 0 <= number <= len(dataset.RATINGS) for number in (most, everyday)):
        return None, "Choose how many actions to check"
    cases = dataset.pick(modes, most, everyday, bool(options.get("tricky")))
    return (cases, None) if cases else (None, "Choose at least one action")


def has_credentials():
    return bool(os.environ.get("KAGGLE_API_TOKEN")) or (pathlib.Path.home() / ".kaggle" / "kaggle.json").exists()


def start(options):
    """Upload a run to Kaggle and begin following it. Returns a problem to show, or None."""
    global run
    if not has_credentials():
        return "No Kaggle token: everything else works, but sending runs to Kaggle needs one. Restart with KAGGLE_API_TOKEN=... ./start.sh"
    if options.get("model") not in SCORERS:
        return "Unknown scorer"
    visibility = options.get("visibility") or "full"
    if visibility not in VISIBILITY:
        return "Unknown choice of what the scorer sees"
    cases, problem = choose_cases(options)
    if problem:
        return problem
    with lock:
        if run and run["status"] == "running":
            return "A run is already going"
        run = {"id": time.strftime("%Y%m%d-%H%M%S"), "model": options["model"], "gpu": GPU,
               "prompt": PROMPT, "visibility": visibility, "tricky": bool(options.get("tricky")), "cases": cases,
               "started": time.time(), "status": "running", "stage": "Sending the run to Kaggle", "results": {},
               "version": None}
        save()
    threading.Thread(target=push_and_follow, args=(run,), daemon=True).start()
    return None


def stop():
    """Kaggle has no cancel command, so delete this dashboard's own notebook there. Results so far are kept."""
    with lock:
        this = run
        if not this or this["status"] != "running":
            return "No run is going"
        if not this["version"]:
            return "The run is still being sent to Kaggle. Try again in a few seconds"
    code, text = kaggle("kernels", "delete", KERNEL, "--yes")
    if code:
        return f"Kaggle could not stop the run: {text[-200:]}"
    finish(this, "stopped", "Stopped by you")
    return None


def summary(this):
    """Everything the run list needs, without the actions themselves."""
    keys = ("id", "model", "prompt", "visibility", "gpu", "started", "ended", "status", "stage")
    return {**{key: this.get(key) for key in keys},
            "total": len(this["cases"]), "checked": len(this["results"])}


def saved_runs():
    return sorted((path for path in RUNS.glob("*.json")), reverse=True)


def push_and_follow(this):
    try:
        folder = RUNS / "upload"
        folder.mkdir(exist_ok=True)
        triage, model = SCORERS[this["model"]]
        config = {"run_id": this["id"], "model": model, "triage": triage, "visibility": this.get("visibility"), "cases": this["cases"],
                  "local_server": (HERE.parent / "local_server.py").read_text()}
        packed = base64.b64encode(zlib.compress(json.dumps(config).encode())).decode()  # Kaggle limits the file size
        unpack = f'CONFIG = json.loads(__import__("zlib").decompress(__import__("base64").b64decode("{packed}")))'
        source = (HERE / "kaggle_run.py").read_text().replace("CONFIG = {}", unpack, 1)
        (folder / "run.py").write_text(source)
        (folder / "kernel-metadata.json").write_text(json.dumps({
            "id": KERNEL, "title": KERNEL.split("/")[1], "code_file": "run.py", "language": "python",
            "kernel_type": "script", "is_private": True, "enable_gpu": True, "enable_internet": True}))
        code, text = kaggle("kernels", "push", "-p", str(folder), "--accelerator", GPU, "-t", str(TIME_LIMIT))
        if code or "successfully pushed" not in text:
            return finish(this, "failed", f"Kaggle refused the run: {text[-300:]}")
        with lock:
            this["version"] = text.split("Kernel version ")[1].split()[0]
            this["stage"] = "Waiting for a Kaggle GPU"
            save()
        follow(this)
    except Exception as error:
        finish(this, "failed", f"{type(error).__name__}: {error}")


def finish(this, status, stage):
    with lock:
        if this["status"] == "running":  # a run ends once: stopping it also makes Kaggle report a failure
            this.update(status=status, stage=stage, ended=time.time())
            save()


def events_in(line):
    """Find "@@{json}" lines, whether Kaggle sends plain text or JSON log records."""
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


def take(this, event):
    if event.get("run_id") != this["id"] or this["status"] != "running":
        return
    if event["kind"] == "stage":
        with lock:
            this["stage"] = event["text"]
    elif event["kind"] == "result":
        with lock:
            this["results"][str(event["case"])] = event
            this["stage"] = "Checking actions"
            save()
    elif event["kind"] == "done":
        finish(this, "done", "Finished")
    elif event["kind"] == "failed":
        finish(this, "failed", event["text"])


def follow(this):
    """Read the run's log until it ends, reconnecting if the stream drops. Repeated lines are harmless."""
    reference = f"{KERNEL}/{this['version']}"
    while this["status"] == "running":
        stream = subprocess.Popen([KAGGLE, "kernels", "logs", "-f", reference], text=True, stdout=subprocess.PIPE,
                                  stderr=subprocess.DEVNULL, env={**os.environ, "PYTHONUNBUFFERED": "1"})
        for line in stream.stdout:
            for event in events_in(line):
                take(this, event)
            if this["status"] != "running":
                break
        stream.terminate()
        stream.wait()
        if this["status"] != "running":
            return
        _, text = kaggle("kernels", "status", KERNEL)
        if any(word in text for word in ("COMPLETE", "ERROR", "CANCEL")):
            _, log = kaggle("kernels", "logs", reference)
            for line in log.splitlines():
                for event in events_in(line):
                    take(this, event)
            if this["status"] == "running":
                finish(this, "failed", f"Kaggle ended the run early: {text.splitlines()[-1][-200:]}")
            return
        time.sleep(5)


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, body, kind="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def from_this_page(self):
        """Allow requests from the local page, the Vercel page, or the Render host.

        When Vercel rewrites /api/* to Render:
          - Host         = <render-host>
          - X-Forwarded-Host = <vercel-host>
          - Origin       = https://<vercel-host>
        All three hostnames must be in HOSTS.
        """
        origin = self.headers.get("Origin")
        origin_host = origin.split("://", 1)[-1] if origin else None
        host = self.headers.get("Host")
        forwarded = self.headers.get("X-Forwarded-Host") or host

        return (
            host in HOSTS
            and forwarded in HOSTS
            and (origin_host is None or origin_host in HOSTS)
        )

    def do_GET(self):
        if not self.from_this_page():
            return self.reply(403, {"error": "Not allowed"})
        if self.path == "/api/health":
            return self.reply(200, {"ok": True, "kaggle": has_credentials()})
        if self.path == "/api/state":
            runs = [summary(json.loads(path.read_text())) for path in saved_runs()]
            return self.reply(200, {"runs": runs, "now": time.time(), "kernel": KERNEL})
        if self.path == "/api/options":
            return self.reply(200, {
                "models": list(SCORERS), "counts": dataset.counts(),
                "visibility": {name: {"label": label, "about": about} for name, (label, about) in VISIBILITY.items()},
                "modes": {mode: {"label": label, "about": about} for mode, (label, about) in dataset.MODES.items()}})
        for path in saved_runs():
            if self.path == f"/api/runs/{path.stem}":
                with lock:
                    saved = json.loads(path.read_text())
                return self.reply(200, {**saved, "cases": dataset.judge(saved["cases"])})
        self.reply(404, {"error": "Not found"})

    def do_POST(self):
        if not self.from_this_page() or self.headers.get("Content-Type") != "application/json":
            return self.reply(403, {"error": "Not allowed"})
        try:
            options = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 10_000)))
        except ValueError:
            options = None
        if self.path not in ("/api/start", "/api/stop") or not isinstance(options, dict):
            return self.reply(400, {"error": "Unknown request"})
        error = start(options) if self.path == "/api/start" else stop()
        self.reply(409 if error else 200, {"error": error})


def main():
    global run
    if not has_credentials():
        print("No KAGGLE_API_TOKEN: every page works, but new runs cannot be sent to Kaggle.", flush=True)
    RUNS.mkdir(parents=True, exist_ok=True)
    dataset.rated()  # downloads the dataset the first time (uses DATA_DIR if set)
    saved = saved_runs()
    if saved:
        run = json.loads(saved[0].read_text())
        if run["status"] == "running":
            if run["version"]:
                threading.Thread(target=follow, args=(run,), daemon=True).start()
            else:
                finish(run, "failed", "The dashboard closed before the run reached Kaggle")
    server = http.server.ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"Watcher dashboard API listening on http://{HOST}:{PORT}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()



