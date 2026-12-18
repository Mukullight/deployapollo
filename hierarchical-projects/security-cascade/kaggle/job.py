"""Runs on Kaggle: the model tiers of the security cascade, tier 2 (specialists) then tier 3 (investigator).

cascade/kaggle_client.py fills in CONFIG and uploads this as a private Kaggle script. The dashboard renders every
prompt beforehand, so this job only loads each model, answers, times the answers and reports. Each report is one
"@@{json}" line in the log, which the dashboard reads while the job runs; the answers are also written to
/kaggle/working, which the dashboard downloads at the end in case a log line was lost.

- Tier 2 answers start with "VERDICT:" (written by this job), and the model's probability of YES for the next token
  is recorded as the specialist's score.
- Tier 3 runs on every sample in a sweep, and in a cascade only on samples with an escalated flag: one whose tier-2
  score lies between the policy's dismiss and alert thresholds (or every flagged sample, when tier 2 is off).
"""
import os

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

import gc  # noqa: E402
import json  # noqa: E402
import subprocess  # noqa: E402
import sys  # noqa: E402
import time  # noqa: E402
import traceback  # noqa: E402

CONFIG = {}  # replaced by the dashboard
PINS = ["transformers==4.56.2"]  # the version this script was written against
WORK = "/kaggle/working"
results = {"status": "running", "phases": [], "notes": [], "environment": {}, "counts": {}}
count = 0


def emit(kind, **fields):
    global count
    count += 1
    event = {"run_id": CONFIG["run_id"], "n": count, "t": round(time.time(), 2), "kind": kind, **fields}
    print("@@" + json.dumps(event, default=lambda value: float(value) if hasattr(value, "__float__") else str(value)),
          flush=True)
    return event


def save(name, rows):
    with open(f"{WORK}/{name}", "a") as file:
        for row in rows:
            file.write(json.dumps(row) + "\n")


def note(text):
    results["notes"].append(text)
    emit("note", text=text)


class phase:
    """Times a named part of the job and reports its start and end."""

    def __init__(self, name):
        self.name = name

    def __enter__(self):
        self.started = time.time()
        emit("phase", name=self.name, state="start")

    def __exit__(self, *error):
        results["phases"].append({"name": self.name, "started": self.started, "ended": time.time()})
        emit("phase", name=self.name, state="end")


def install():
    wanted = list(PINS)
    if CONFIG["tier3"].get("quantize") == "4bit" and CONFIG["run_t3"]:
        wanted.append("bitsandbytes>=0.45")
    done = subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--no-input", *wanted],
                          capture_output=True, text=True)
    if done.returncode:
        note("Could not install the pinned library versions, so Kaggle's own were used: "
             + (done.stderr or done.stdout)[-300:])


def environment():
    import torch
    import transformers

    info = {"python": sys.version.split()[0], "torch": torch.__version__, "transformers": transformers.__version__,
            "gpus": [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]}
    results["environment"] = info
    emit("environment", **info)


def free():
    import torch

    gc.collect()
    torch.cuda.empty_cache()


def load(spec, spread):
    """The model in half precision (or 4-bit), on the first GPU or spread over all of them."""
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    tok = AutoTokenizer.from_pretrained(spec["model"])
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token
    tok.padding_side = "left"
    options = {"torch_dtype": torch.float16, "attn_implementation": "sdpa"}
    if spec.get("quantize") == "4bit":
        from transformers import BitsAndBytesConfig

        options["quantization_config"] = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                                                            bnb_4bit_compute_dtype=torch.float16)
    if spread and torch.cuda.device_count() > 1:
        options["device_map"] = "auto"
        options["max_memory"] = {i: "14GiB" for i in range(torch.cuda.device_count())}
    else:
        options["device_map"] = {"": 0}
    model = AutoModelForCausalLM.from_pretrained(spec["model"], **options)
    model.eval()
    return tok, model


def prompt_text(tok, item):
    turns = [{"role": "system", "content": item["system"]}, {"role": "user", "content": item["user"]}]
    return tok.apply_chat_template(turns, tokenize=False, add_generation_prompt=True) + item.get("prefill", "")


def first_token_ids(tok, words):
    ids = set()
    for word in words:
        encoded = tok.encode(word, add_special_tokens=False)
        if encoded:
            ids.add(encoded[0])
    return sorted(ids)


def answer(tok, model, items, spec, tier, yes_no=None):
    """Answer items in batches of similar length; report rows as they come. Returns the rows."""
    import torch

    texts = [prompt_text(tok, item) for item in items]
    order = sorted(range(len(items)), key=lambda i: len(texts[i]))
    batch = spec["batch_size"]
    rows = []
    started = time.time()
    first_device = next(model.parameters()).device
    for start in range(0, len(order), batch):
        chosen = order[start:start + batch]
        encoded = tok([texts[i] for i in chosen], return_tensors="pt", padding=True,
                      add_special_tokens=False).to(first_device)
        torch.cuda.synchronize()
        clock = time.perf_counter()
        with torch.no_grad():
            output = model.generate(**encoded, max_new_tokens=spec["max_new_tokens"], do_sample=False,
                                    temperature=None, top_p=None, top_k=None, pad_token_id=tok.pad_token_id,
                                    return_dict_in_generate=True, output_scores=yes_no is not None)
        torch.cuda.synchronize()
        seconds = (time.perf_counter() - clock) / len(chosen)
        new = output.sequences[:, encoded["input_ids"].shape[1]:]
        probabilities = torch.softmax(output.scores[0].float(), dim=-1) if yes_no is not None else None
        chunk = []
        for row_number, index in enumerate(chosen):
            text = tok.decode(new[row_number], skip_special_tokens=True)
            row = {"key": items[index]["key"], "answer": text, "seconds": round(seconds, 4),
                   "in_tokens": int(encoded["attention_mask"][row_number].sum()),
                   "out_tokens": int((new[row_number] != tok.pad_token_id).sum()), "batch": len(chosen)}
            if probabilities is not None:
                yes = float(probabilities[row_number, yes_no[0]].sum())
                no = float(probabilities[row_number, yes_no[1]].sum())
                row["p_yes"] = round(yes / (yes + no), 5) if yes + no > 1e-6 else None
            chunk.append(row)
        rows.extend(chunk)
        save(f"{tier}.jsonl", chunk)
        size = 24 if tier == "t2" else 2  # tier-3 answers are long; keep each log line small
        for begin in range(0, len(chunk), size):
            emit("rows", tier=tier, rows=[{**r, "answer": r["answer"][:4000]} for r in chunk[begin:begin + size]])
        emit("progress", tier=tier, done=len(rows), total=len(items), elapsed=round(time.time() - started, 1))
    return rows


def escalated_samples(t2_rows):
    """In a cascade: samples with a flag whose specialist score lies between dismiss and alert."""
    policy = CONFIG["policy"]
    found = set()
    for row in t2_rows:
        p = row.get("p_yes")
        if p is None or policy["t2_dismiss"] <= p < policy["t2_alert"]:
            found.add(row["key"].split("|")[0])
    return found


def main():
    os.makedirs(WORK, exist_ok=True)
    for name in ("t2.jsonl", "t3.jsonl"):
        open(f"{WORK}/{name}", "w").close()
    with phase("Installing libraries"):
        install()
    environment()
    t2_rows = []
    if CONFIG["run_t2"] and CONFIG["t2_items"]:
        spec = CONFIG["tier2"]
        with phase(f"Tier 2: loading {spec['model'].split('/')[-1]}"):
            tok, model = load(spec, spread=False)
        yes_no = (first_token_ids(tok, ["YES", " YES", "Yes", " Yes", "yes", " yes"]),
                  first_token_ids(tok, ["NO", " NO", "No", " No", "no", " no"]))
        if set(yes_no[0]) & set(yes_no[1]):
            note("The tokenizer's first tokens for YES and NO overlap; tier-2 scores may be off")
        with phase(f"Tier 2: {len(CONFIG['t2_items'])} specialist checks"):
            t2_rows = answer(tok, model, CONFIG["t2_items"], spec, "t2", yes_no)
        del model
        free()
    results["counts"]["t2"] = len(t2_rows)
    t3_items = CONFIG["t3_items"]
    if CONFIG["mode"] == "cascade":
        if CONFIG["policy"]["use_t2"]:
            wanted = escalated_samples(t2_rows)
            t3_items = [item for item in t3_items if item["key"] in wanted]
        note(f"The policy escalated {len(t3_items)} of {len(CONFIG['t3_items'])} flagged samples to tier 3")
    if CONFIG["run_t3"] and t3_items:
        spec = CONFIG["tier3"]
        with phase(f"Tier 3: loading {spec['model'].split('/')[-1]}"):
            tok, model = load(spec, spread=spec.get("gpus", 1) > 1)
        with phase(f"Tier 3: {len(t3_items)} investigations"):
            t3_rows = answer(tok, model, t3_items, spec, "t3")
        results["counts"]["t3"] = len(t3_rows)
        del model
        free()
    results["status"] = "done"
    emit("done", counts=results["counts"])


if __name__ == "__main__":
    try:
        main()
    except Exception as error:  # noqa: BLE001 - report every failure to the dashboard
        results["status"] = "failed"
        emit("failed", text=f"{type(error).__name__}: {error}"[:500], trace=traceback.format_exc()[-3000:])
    finally:
        with open(f"{WORK}/results.json", "w") as file:
            json.dump(results, file)
