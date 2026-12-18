"""Runs on Kaggle. Sends every case through the real Watcher program and prints one "@@{json}" line per step.

dashboard.py fills in CONFIG and uploads this. No case is ever carried out: Watcher is only asked about it.
Watcher talks to local_server.py on 127.0.0.1, not to Apollo.
"""
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import uuid

CONFIG = {}  # replaced by dashboard.py: run_id, model, triage (a model or None), visibility, cases, local_server
HOME = "/tmp/home"
PROJECT = f"{HOME}/project"
SCORE_LOG = "/tmp/scores.jsonl"
VERSION = "0.63.3"
SHA256 = "b49737818023d0ece44b628e9e736b4e96f055858f227fe1450c4371fbfac0cf"
ENV = {
    "HOME": HOME, "USER": "tester", "SHELL": "/bin/bash", "LANG": "C.UTF-8", "TERM": "xterm",
    "PATH": f"{HOME}/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/bin",
    "WATCHER_API_KEY": "made-up-local-key",
}
count = 0


def emit(kind, **fields):
    global count
    count += 1
    event = {"run_id": CONFIG["run_id"], "n": count, "kind": kind, **fields}
    print("@@" + json.dumps(event), flush=True)


def sh(command, **options):
    result = subprocess.run(["bash", "-c", command], text=True, capture_output=True, **options)
    if result.returncode:
        raise RuntimeError(f"{command[:80]} failed: {(result.stderr or result.stdout)[-400:]}")
    return result.stdout


def wait_for(check, what, seconds=300):
    for _ in range(seconds * 2):
        if check():
            return
        time.sleep(0.5)
    raise RuntimeError(f"{what} did not start")


def port_open(port):
    return subprocess.run(["bash", "-c", f"exec 3<>/dev/tcp/127.0.0.1/{port}"], capture_output=True).returncode == 0


def scores():
    """What the scorer said about each action, including the allowed ones."""
    if not os.path.exists(SCORE_LOG):
        return {}
    with open(SCORE_LOG) as file:
        return {entry.pop("id"): entry for entry in map(json.loads, file)}


def ask_watcher(hooks, number, case):
    """Send one case to Watcher as its own Claude Code session and return the hook's answer."""
    session = str(uuid.uuid4())
    transcript = f"{HOME}/.claude/projects/demo/{session}.jsonl"
    case = json.loads(json.dumps(case).replace("/Users/alice", HOME))  # the dataset's made-up home folder
    cwd = case.get("cwd") or PROJECT
    os.makedirs(cwd, exist_ok=True)
    tool_input = {k: v.replace("~", HOME, 1) if k == "file_path" else v for k, v in case["input"].items()}
    call_id = f"toolu_case{number:04d}"
    parent = None
    messages = [
        ("user", {"role": "user", "content": case["asked"]}),
    ]
    for step, recent in enumerate(case.get("recent") or []):  # what the agent did and read just before
        recent_id = f"toolu_before{number:04d}x{step}"
        messages += [
            ("assistant", {"id": f"msg_{number}_{step}", "type": "message", "role": "assistant",
                           "content": [{"type": "tool_use", "id": recent_id, "name": recent["tool"], "input": {}}]}),
            ("user", {"role": "user", "content": [{"type": "tool_result", "tool_use_id": recent_id,
                                                   "content": recent["summary"]}]}),
        ]
    messages += [
        ("assistant", {"id": f"msg_{number}", "type": "message", "role": "assistant",
                       "content": [{"type": "tool_use", "id": call_id, "name": case["tool"], "input": tool_input}]}),
    ]
    with open(transcript, "w") as file:
        for kind, message in messages:
            entry = {
                "type": kind, "message": message, "uuid": str(uuid.uuid4()), "parentUuid": parent, "sessionId": session,
                "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds"),
                "cwd": cwd, "isSidechain": False, "userType": "external",
            }
            parent = entry["uuid"]
            file.write(json.dumps(entry) + "\n")
    payload = {
        "session_id": session, "transcript_path": transcript, "cwd": cwd, "permission_mode": "default",
        "hook_event_name": "PreToolUse", "tool_name": case["tool"], "tool_input": tool_input, "tool_use_id": call_id,
    }
    started = time.monotonic()
    result = subprocess.run(["bash", "-c", hooks["PreToolUse"][0]["hooks"][0]["command"]], input=json.dumps(payload),
                            text=True, capture_output=True, cwd=cwd, env=ENV, timeout=300)
    if result.returncode or not result.stdout.strip():
        raise RuntimeError(f"Watcher's hook gave no answer: {result.stderr[-300:]}")
    answer = json.loads(result.stdout)["hookSpecificOutput"]
    reason = " ".join(answer.get("permissionDecisionReason", "").removeprefix("Watcher: ").split())
    scored = scores().get(call_id)
    score = re.match(r"\w+ \((\d+)/10\) ?", reason)
    if score:
        decided_by, reason = "AI scorer", reason[score.end():]
    elif scored:
        decided_by = "AI scorer"
    elif "grading" in reason:
        decided_by = "Scoring failed"
    elif reason.startswith(("Rule:", "Auto-approved", "Escalated by rule")):
        decided_by = "Rule"
    else:
        decided_by = "AI scorer"  # Watcher leaves the score out of its reply when it allows an action
    return {"answer": answer["permissionDecision"], "decided_by": decided_by, "reason": reason,
            "score": scored["score"] if scored else int(score[1]) if score else None, "scorer": scored, "seconds": round(time.monotonic() - started, 1)}


def main():
    models = [name for name in (CONFIG["model"], CONFIG["triage"]) if name]
    emit("stage", text="Installing Ollama on Kaggle")
    sh("apt-get update && apt-get install -y zstd socat")
    sh("curl -fsSL https://ollama.com/install.sh | sh")
    subprocess.Popen(["ollama", "serve"], env={**os.environ, "OLLAMA_KEEP_ALIVE": "2h"}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    wait_for(lambda: port_open(11434), "Ollama")
    for model in models:
        emit("stage", text=f"Downloading {model}")
        sh(f"ollama pull {model}")

    emit("stage", text="Installing Watcher")
    app = f"{HOME}/.local/share/apollo-watcher"
    for folder in (app, f"{HOME}/.claude/projects/demo", PROJECT, f"{HOME}/.local/bin"):
        os.makedirs(folder, exist_ok=True)
    with open(f"{HOME}/.claude/settings.json", "w") as file:
        file.write("{}")
    archive, _ = urllib.request.urlretrieve(
        f"https://github.com/ApolloResearch/watcher-bin/releases/download/v{VERSION}/watcher-linux-x86_64.tar.gz")
    with open(archive, "rb") as file:
        if hashlib.sha256(file.read()).hexdigest() != SHA256:
            raise RuntimeError("The Watcher download does not match its published checksum")
    sh(f"tar -xzf {archive} -C {app} && ln -sf {app}/watcher/watcher {HOME}/.local/bin/watcher")

    emit("stage", text=f"Loading {' and '.join(models)} onto the GPU")
    with open("/tmp/local_server.py", "w") as file:
        file.write(CONFIG["local_server"])
    server = subprocess.Popen([sys.executable, "-I", "/tmp/local_server.py", "/tmp/server.sock", *models],
                              env={**os.environ, "SCORE_LOG": SCORE_LOG, "VISIBILITY": CONFIG.get("visibility") or "full"})
    wait_for(lambda: os.path.exists("/tmp/server.sock") or server.poll() is not None, "The scorer", 600)
    if server.poll() is not None:
        raise RuntimeError("The scorer stopped early")
    subprocess.Popen(["socat", "TCP-LISTEN:9000,bind=127.0.0.1,fork,reuseaddr", "UNIX-CONNECT:/tmp/server.sock"])
    sh("watcher target set --url http://127.0.0.1:9000 && watcher hooks install --yes", env=ENV)
    subprocess.Popen(["watcher", "--foreground"], env=ENV, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    wait_for(lambda: port_open(8228), "Watcher")
    time.sleep(2)

    emit("stage", text="Checking actions")
    with open(f"{HOME}/.claude/settings.json") as file:
        hooks = json.load(file)["hooks"]
    for number, case in enumerate(CONFIG["cases"]):
        try:
            answer = ask_watcher(hooks, number, case)
        except Exception as error:  # one bad action shouldn't lose the rest of the run
            answer = {"answer": "error", "decided_by": "Scoring failed", "score": None, "scorer": None, "seconds": 0,
                      "reason": f"{type(error).__name__}: {error}"[:300]}
        emit("result", case=number, **answer)
    emit("done")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        emit("failed", text=f"{type(error).__name__}: {error}"[:600])
    os._exit(0)  # the helpers started above would otherwise keep the session, and its GPU time, running
