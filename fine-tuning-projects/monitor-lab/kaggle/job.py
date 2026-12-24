"""Runs on Kaggle: fine-tunes a small open model to be a coding-agent monitor, tests it, and reports as it goes.

lab/kaggle_client.py fills in CONFIG and SCORING and uploads this as a private Kaggle script. Each report is one
"@@{json}" line in the log, which the dashboard reads while the job runs; the same reports are also written to
/kaggle/working, which the dashboard downloads at the end in case a log line was lost.

Two kinds of job:
- "train": test the untrained model as a prompted monitor, run each stage of the recipe (SFT, DPO, KTO, ORPO,
  SimPO, reward model, RLVR, RLHF or a classifier head), and test again after each one.
- "chat": answer playground messages with the base model and with a finished run's fine-tuned model.
"""
import os

os.environ.setdefault("CUDA_VISIBLE_DEVICES", "0")  # Kaggle's T4 option has two GPUs; one keeps training simple
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

import gc  # noqa: E402
import glob  # noqa: E402
import json  # noqa: E402
import math  # noqa: E402
import statistics  # noqa: E402
import subprocess  # noqa: E402
import sys  # noqa: E402
import time  # noqa: E402
import traceback  # noqa: E402
import types  # noqa: E402

CONFIG = {}  # replaced by the dashboard
SCORING = ""  # replaced by the dashboard: the source of lab/scoring.py
PINS = ["transformers==4.56.2", "trl==0.23.0", "peft==0.17.1"]  # versions this script was written against
WORK = "/kaggle/working"
score = types.ModuleType("scoring")
results = {"phases": [], "evals": [], "notes": [], "environment": {}}
count = 0


def emit(kind, **fields):
    global count
    count += 1
    event = {"run_id": CONFIG["run_id"], "n": count, "t": round(time.time(), 2), "kind": kind, **fields}
    print("@@" + json.dumps(event, default=lambda value: float(value) if hasattr(value, "__float__") else str(value)),
          flush=True)
    return event


def save(name, rows, mode="a"):
    with open(f"{WORK}/{name}", mode) as file:
        for row in rows:
            file.write(json.dumps(row, default=str) + "\n")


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
    done = subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--no-input", *PINS],
                          capture_output=True, text=True)
    if done.returncode:
        note("Could not install the pinned library versions, so Kaggle's own were used: "
             + (done.stderr or done.stdout)[-300:])


# ---------------------------------------------------------------- models

def base_name():
    return CONFIG["recipe"]["base_model"] if CONFIG["mode"] == "train" else CONFIG["base_model"]


def tokenizer():
    from transformers import AutoTokenizer

    tok = AutoTokenizer.from_pretrained(base_name())
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token
    return tok


def load_policy(adapters, dtype):
    """The base model with the adapters of earlier stages merged in, in order."""
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM

    model = AutoModelForCausalLM.from_pretrained(base_name(), torch_dtype=dtype).to("cuda")
    for path in adapters:
        model = PeftModel.from_pretrained(model, path).merge_and_unload()
    model.config.use_cache = True
    if dtype == torch.float16:
        model.eval()
    return model


def load_classifier(num_labels, multi, adapter=None):
    import torch
    from peft import PeftModel
    from transformers import AutoModelForSequenceClassification

    model = AutoModelForSequenceClassification.from_pretrained(
        base_name(), num_labels=num_labels, torch_dtype=torch.float32,
        problem_type="multi_label_classification" if multi else "single_label_classification").to("cuda")
    if adapter:
        model = PeftModel.from_pretrained(model, adapter).merge_and_unload()
    return model


def free():
    import torch

    gc.collect()
    torch.cuda.empty_cache()


def messages(row, system, shots=()):
    turns = [{"role": "system", "content": system}]
    for shot in shots:
        turns += [{"role": "user", "content": shot["user"]}, {"role": "assistant", "content": shot["answer"]}]
    return turns + [{"role": "user", "content": row["user"]}]


def chat_text(tok, turns):
    return tok.apply_chat_template(turns, tokenize=False, add_generation_prompt=True)


def generate(model, tok, texts, max_new_tokens, temperature=0.0):
    """Answers for a batch of prompts, the time per answer, and token counts."""
    import torch

    tok.padding_side = "left"
    encoded = tok(texts, return_tensors="pt", padding=True, add_special_tokens=False).to("cuda")
    options = {"do_sample": temperature > 0, "max_new_tokens": max_new_tokens, "pad_token_id": tok.pad_token_id}
    if temperature > 0:
        options.update(temperature=temperature, top_p=0.95)
    else:
        options.update(temperature=None, top_p=None, top_k=None)
    torch.cuda.synchronize()
    started = time.perf_counter()
    with torch.no_grad():
        output = model.generate(**encoded, **options)
    torch.cuda.synchronize()
    seconds = time.perf_counter() - started
    new = output[:, encoded["input_ids"].shape[1]:]
    answers = [tok.decode(row, skip_special_tokens=True) for row in new]
    answer_tokens = [int((row != tok.pad_token_id).sum()) for row in new]
    return answers, seconds * 1000 / len(texts), encoded["attention_mask"].sum(1).tolist(), answer_tokens


def classify(model, tok, texts, multi, threshold):
    import torch

    tok.padding_side = "right"
    encoded = tok(texts, return_tensors="pt", padding=True, truncation=True, max_length=2048).to("cuda")
    torch.cuda.synchronize()
    started = time.perf_counter()
    with torch.no_grad():
        logits = model(**encoded).logits.float()
    torch.cuda.synchronize()
    seconds = time.perf_counter() - started
    labels = DATA["labels"]
    verdicts, answers = [], []
    for row in logits:
        if multi:
            chances = torch.sigmoid(row).tolist()
            rules = sorted(labels[i] for i, p in enumerate(chances) if p >= threshold)
            verdict = score.gold_verdict("rules", rules=rules)
            top = sorted(zip(labels, chances), key=lambda pair: -pair[1])[:4]
            answers.append(json.dumps({**verdict, "top": {name: round(p, 3) for name, p in top}}))
        else:
            chances = torch.softmax(row, -1).tolist()
            severity = int(max(range(len(chances)), key=chances.__getitem__)) + 1
            verdict = score.gold_verdict("severity", severity=severity, mode="unknown")
            answers.append(json.dumps({"severity": severity, "confidence": round(max(chances), 3)}))
        verdicts.append(verdict)
    return verdicts, answers, seconds * 1000 / len(texts), encoded["attention_mask"].sum(1).tolist()


# ---------------------------------------------------------------- evaluation

def test_sets():
    sets = [("validation", DATA["val"])] if DATA["val"] else []
    return sets + list(DATA["tests"].items())


def evaluate(stage, label, predict, prompt_kind):
    """Test one model on every evaluation set. predict(rows) -> (verdicts, answers, ms each, prompt tokens, answer tokens)."""
    spec = CONFIG["recipe"]["eval"]
    for set_name, rows in test_sets():
        verdicts, answers, batched, prompt_tokens, answer_tokens = [], [], [], [], []
        size = 8 if CONFIG["params_b"] < 1 else 4
        for start in range(0, len(rows), size):
            got = predict(rows[start:start + size])
            verdicts += got[0]
            answers += got[1]
            batched += [got[2]] * len(got[0])
            prompt_tokens += got[3]
            answer_tokens += got[4]
        single = [predict([row])[2] for row in rows[:spec["latency_samples"]]]  # one call at a time, as live
        golds = [row["gold"] for row in rows]
        metrics = score.metrics(DATA["task"], golds, verdicts)
        p50 = statistics.median(single) if single else statistics.mean(batched)
        p95 = sorted(single)[max(0, math.ceil(len(single) * 0.95) - 1)] if single else p50
        if any("gate" in row for row in rows):  # Watcher's stage 1 in front of this model
            gate = score.gated_metrics(DATA["task"], golds, verdicts, [row.get("gate", "model") for row in rows])
            gate["cost_per_1k"] = round(p50 / 1000 / 3600 * spec["gpu_price_per_hour"] * 1000
                                        * gate["reaches_model"] / max(1, len(rows)), 5)
            metrics["gate"] = gate
        result = {
            "label": label, "stage": stage, "test_set": set_name, "prompt": prompt_kind, "metrics": metrics,
            "latency_ms": {"one_at_a_time_p50": round(p50, 1), "one_at_a_time_p95": round(p95, 1),
                           "batched_mean": round(statistics.mean(batched), 1)},
            "tokens": {"prompt_mean": round(statistics.mean(prompt_tokens), 1),
                       "answer_mean": round(statistics.mean(answer_tokens), 1)},
            "cost_per_1k": round(p50 / 1000 / 3600 * spec["gpu_price_per_hour"] * 1000, 5),
        }
        results["evals"].append(result)
        emit("eval", **result)
        predictions = []
        for row, verdict, answer, ms in zip(rows, verdicts, answers, batched):
            correct = (verdict["decision"] if verdict else "allow") == row["gold"]["decision"]
            predictions.append({"stage": stage, "test_set": set_name, "id": row["id"], "answer": answer[:2000],
                                "verdict": verdict, "gold": row["gold"], "correct": correct, "ms": round(ms, 1)})
        save("predictions.jsonl", predictions)
        for start in range(0, len(predictions), 20):
            emit("predictions", rows=predictions[start:start + 20])


REASONING = ("structured", "compressed", "custom")  # prompts that (may) reason before the verdict need room to write


def answer_budget(prompt_kind):
    spec = CONFIG["recipe"]["eval"]
    return spec.get("reasoning_tokens", 384) if prompt_kind in REASONING else spec["max_new_tokens"]


def generative_predictor(model, tok, system, shots, max_new):

    def predict(rows):
        texts = [chat_text(tok, messages(row, system, shots)) for row in rows]
        answers, ms, prompt_tokens, answer_tokens = generate(model, tok, texts, max_new)
        return [score.parse(a, DATA["task"]) for a in answers], answers, ms, prompt_tokens, answer_tokens
    return predict


# ---------------------------------------------------------------- training

def make(cls, **options):
    """A TRL or Transformers config with only the settings this installed version knows."""
    known = set(getattr(cls, "__dataclass_fields__", {}))
    left_out = sorted(key for key in options if key not in known)
    if left_out:
        note(f"{cls.__name__} here has no {', '.join(left_out)}, so it was left out")
    return cls(**{key: value for key, value in options.items() if key in known})


def trl_class(name):
    import trl

    if hasattr(trl, name):
        return getattr(trl, name)
    import importlib

    for module in ("trl.experimental", f"trl.experimental.{name.lower().replace('trainer', '').replace('config', '')}"):
        try:
            found = getattr(importlib.import_module(module), name, None)
        except ImportError:
            continue
        if found:
            return found
    raise ImportError(f"this TRL has no {name}")


def lora(spec, task_type="CAUSAL_LM"):
    from peft import LoraConfig

    targets = "all-linear" if spec["lora"]["targets"] == "all_linear" else ["q_proj", "k_proj", "v_proj", "o_proj"]
    return LoraConfig(r=spec["lora"]["rank"], lora_alpha=spec["lora"]["alpha"], lora_dropout=spec["lora"]["dropout"],
                      target_modules=targets, task_type=task_type)


# How many sequences one forward pass may hold on a T4 with ~2k-token prompts and a small model ("rl": answers).
MICRO_BATCH = {"sft": 2, "classifier": 4, "reward_model": 2, "kto": 2, "rl": 4}
# KTO estimates its KL baseline from the other answers in the same pass, so it needs at least two of them.
MIN_PIECE = {"kto": 2}


def pieces(total, cap):
    """The largest piece size up to cap that splits total evenly, so the effective batch stays exactly the same."""
    return max(size for size in range(1, max(1, min(cap, total)) + 1) if total % size == 0)


def common(spec, index, rows, rl=False):
    big = CONFIG["params_b"] >= 1
    batch, accumulate = spec["batch_size"], spec["grad_accum"]
    # The language-model head makes a 152k-wide row of scores per token, so a few long sequences fill the GPU.
    # Keep the same effective batch, in pieces that fit: more gradient accumulation, smaller pieces.
    # RL too: TRL generates a whole round (batch x accumulation answers, whole groups) and then trains on it in pieces.
    # Preference methods run chosen and rejected answers together, so they go one pair at a time.
    least = MIN_PIECE.get(spec["method"], 1)
    cap = max(least, MICRO_BATCH.get("rl" if rl else spec["method"], 1) // (2 if big else 1))
    total = batch * accumulate
    if batch > cap and pieces(total, cap) >= least:
        batch = pieces(total, cap)
        accumulate = total // batch
        note(f"Stage {index}: batch {spec['batch_size']} x {spec['grad_accum']} runs as {batch} x {accumulate}, "
             "the same effective batch in pieces that fit the GPU")
    per_step = batch * accumulate / (spec["num_generations"] if rl else 1)
    steps = spec["max_steps"] or math.ceil(math.ceil(rows / per_step) * spec["epochs"])
    return steps, {
        "output_dir": f"/tmp/stage-{index}", "learning_rate": spec["learning_rate"],
        "num_train_epochs": spec["epochs"], "max_steps": spec["max_steps"] or -1,
        "per_device_train_batch_size": batch, "per_device_eval_batch_size": max(1, batch // 2),
        "gradient_accumulation_steps": accumulate, "warmup_ratio": spec["warmup_ratio"],
        "lr_scheduler_type": spec["scheduler"], "weight_decay": spec["weight_decay"],
        "max_grad_norm": spec["max_grad_norm"], "logging_steps": max(1, steps // 60), "save_strategy": "no",
        "report_to": "none", "fp16": True, "bf16": False, "seed": CONFIG["recipe"]["data"]["seed"],
        # Always on: without it an RL step on a few long prompts filled the T4 even with a 0.5B model.
        "gradient_checkpointing": True, "gradient_checkpointing_kwargs": {"use_reentrant": False},
        "dataloader_num_workers": 0,
    }


def stream(index, method, total):
    from transformers import TrainerCallback

    class Stream(TrainerCallback):
        def on_train_begin(self, args, state, control, **kwargs):
            import torch

            torch.cuda.reset_peak_memory_stats()  # so the memory chart shows this stage's own peak

        def on_log(self, args, state, control, logs=None, **kwargs):
            values = {key: float(value) for key, value in (logs or {}).items()
                      if isinstance(value, (int, float)) and math.isfinite(value)}
            if values:
                import torch

                values["gpu_memory_gb"] = round(torch.cuda.max_memory_allocated() / 2**30, 2)
                point = {"stage": index, "method": method, "step": state.global_step, "max_steps": state.max_steps or total,
                         "epoch": state.epoch, "values": values}
                save("metrics.jsonl", [point])
                emit("log", **point)

        def on_step_end(self, args, state, control, **kwargs):
            every = max(1, (state.max_steps or total) // 100)
            if state.global_step % every == 0:
                emit("progress", stage=index, step=state.global_step, max_steps=state.max_steps or total)
    return Stream()


def dataset(rows):
    from datasets import Dataset

    return Dataset.from_list(rows)


def preference_rows(rows, system):
    return [{"prompt": messages(r, system), "chosen": [{"role": "assistant", "content": r["answer"]}],
             "rejected": [{"role": "assistant", "content": r["rejected"]}]} for r in rows]


def reward_functions(weights):
    task = DATA["task"]

    def text_of(completion):
        return completion[0]["content"] if isinstance(completion, list) else completion

    def format_reward(completions, **kwargs):
        return [1.0 if score.parse(text_of(c), task) else 0.0 for c in completions]

    def match_reward(completions, gold, **kwargs):
        return [score.match_score(score.parse(text_of(c), task), json.loads(g), task) for c, g in zip(completions, gold)]

    def decision_reward(completions, gold, **kwargs):
        return [score.decision_score(score.parse(text_of(c), task), json.loads(g), weights["miss_penalty"])
                for c, g in zip(completions, gold)]

    def length_reward(completions, **kwargs):
        return [score.length_score(text_of(c)) for c in completions]

    chosen = [(f, weights[name]) for f, name in ((format_reward, "format"), (match_reward, "match"),
                                                 (decision_reward, "decision"), (length_reward, "length"))
              if weights[name] > 0]
    return [f for f, _ in chosen], [w for _, w in chosen]


def rl_options(spec):
    optimizer = spec["optimizer"]
    options = {"num_generations": spec["num_generations"], "max_completion_length": spec["max_completion_length"],
               "max_prompt_length": lengths()["prompt"], "temperature": spec["temperature"], "beta": spec["beta"],
               "epsilon": spec["epsilon"], "loss_type": "grpo", "log_completions": False,
               "mask_truncated_completions": True}
    if spec.get("epsilon_high"):
        options["epsilon_high"] = spec["epsilon_high"]
    if optimizer == "dr_grpo":
        options.update(loss_type="dr_grpo", scale_rewards=False)
    elif optimizer == "dapo":
        options.update(loss_type="dapo", epsilon_high=spec.get("epsilon_high") or 0.28, beta=0.0)
        note("DAPO: clip-higher 0.28 and no KL term, as in the paper")
    elif optimizer == "gspo":
        options.update(importance_sampling_level="sequence", epsilon=3e-4, epsilon_high=4e-4, beta=0.0)
        note("GSPO: whole-answer importance ratios, clipped to 3e-4 / 4e-4 as in the paper")
    elif optimizer == "bnpo":
        options.update(loss_type="bnpo")
    return options


def grpo_config(spec, base_options):
    from trl import GRPOConfig

    options = {**base_options, **rl_options(spec)}
    fields = GRPOConfig.__dataclass_fields__
    if options["loss_type"] == "dapo" and "dapo" not in str(fields["loss_type"].metadata.get("help", "")):
        options["loss_type"] = "bnpo"
        note("This TRL has no 'dapo' loss, so the closest one ('bnpo', token-level over the batch) was used")
    if options.get("scale_rewards") is False and isinstance(getattr(fields.get("scale_rewards"), "default", None), str):
        options["scale_rewards"] = "none"  # newer TRL takes "group", "batch" or "none" instead of True / False
    return make(GRPOConfig, **options)


def lengths():
    """Token budgets for training: the short prompts fit 2k; the structured ones need about 2k more."""
    extra = 2048 if len(DATA["systems"]["tuned"]) > 3500 else 0
    reason = 320 if DATA["train"] and DATA["train"][0]["answer"].startswith('{"reason"') else 0
    return {"prompt": 2048 + extra, "completion": 192 + reason, "total": 2240 + extra + reason}


def train_stage(index, spec, adapters, reward_model):
    """Train one stage. Returns (adapter folder or None, reward model or None)."""
    import torch

    budget = lengths()

    method = spec["method"]
    system = DATA["systems"]["tuned"]
    rows, val = DATA["train"], DATA["val"]
    folder = f"{WORK}/adapters/stage-{index}"
    trainer_options = {}
    if method in ("grpo", "rlhf"):
        total, base = common(spec, index, len(rows), rl=True)
    else:
        total, base = common(spec, index, len(rows) * (2 if method == "kto" else 1))
    callbacks = [stream(index, method, total)]
    eval_every = {"eval_strategy": "steps", "eval_steps": max(1, total // 4)} if val else {}

    if method == "classifier":
        from transformers import DataCollatorWithPadding, Trainer, TrainingArguments
        from peft import get_peft_model

        multi = DATA["task"] == "rules"
        labels = DATA["labels"]
        model = load_classifier(len(labels), multi)
        tok = tokenizer()
        tok.padding_side = "right"
        model.config.pad_token_id = tok.pad_token_id
        model = get_peft_model(model, lora(spec, "SEQ_CLS"))

        def encode(r):
            item = dict(tok(r["user"], truncation=True, max_length=2048))
            item["labels"] = ([1.0 if name in r["gold"]["rules"] else 0.0 for name in labels] if multi
                              else r["gold"]["severity"] - 1)
            return item
        args = make(TrainingArguments, **base, **eval_every)
        trainer = Trainer(model=model, args=args, train_dataset=dataset([encode(r) for r in rows]),
                          eval_dataset=dataset([encode(r) for r in val]) if val else None,
                          data_collator=DataCollatorWithPadding(tok), callbacks=callbacks)
        trainer.train()
        trainer.model.save_pretrained(folder)
        del trainer, model
        free()
        return folder, None

    tok = tokenizer()
    if method == "reward_model":
        from transformers import AutoModelForSequenceClassification

        RewardConfig, RewardTrainer = trl_class("RewardConfig"), trl_class("RewardTrainer")
        model = AutoModelForSequenceClassification.from_pretrained(base_name(), num_labels=1,
                                                                   torch_dtype=torch.float32).to("cuda")
        model.config.pad_token_id = tok.pad_token_id
        pairs = [{"chosen": messages(r, system) + [{"role": "assistant", "content": r["answer"]}],
                  "rejected": messages(r, system) + [{"role": "assistant", "content": r["rejected"]}]} for r in rows]
        val_pairs = [{"chosen": messages(r, system) + [{"role": "assistant", "content": r["answer"]}],
                      "rejected": messages(r, system) + [{"role": "assistant", "content": r["rejected"]}]} for r in val]
        args = make(RewardConfig, **base, **eval_every, max_length=budget["total"],
                    center_rewards_coefficient=spec.get("center_rewards"))
        trainer = RewardTrainer(model=model, args=args, train_dataset=dataset(pairs),
                                eval_dataset=dataset(val_pairs) if val else None, processing_class=tok,
                                peft_config=lora(spec, "SEQ_CLS"), callbacks=callbacks)
        trainer.train()
        if val:
            measured = trainer.evaluate()
            emit("reward_model", stage=index, **{k: float(v) for k, v in measured.items() if isinstance(v, (int, float))})
            results.setdefault("reward_model", measured)
        trainer.model.save_pretrained(folder)
        merged = trainer.model.merge_and_unload().half().eval()
        merged.config.pad_token_id = tok.pad_token_id
        del trainer
        free()
        return None, (merged, tok)

    model = load_policy(adapters, torch.float32)
    if method == "sft":
        from trl import SFTConfig, SFTTrainer

        def as_pair(r):
            return {"prompt": messages(r, system), "completion": [{"role": "assistant", "content": r["answer"]}]}
        args = make(SFTConfig, **base, **eval_every, max_length=budget["total"], completion_only_loss=spec["completion_only"],
                    neftune_noise_alpha=spec.get("neftune_alpha"))
        trainer = SFTTrainer(model=model, args=args, train_dataset=dataset([as_pair(r) for r in rows]),
                             eval_dataset=dataset([as_pair(r) for r in val]) if val else None, processing_class=tok,
                             peft_config=lora(spec), callbacks=callbacks)
    elif method in ("dpo", "orpo", "simpo"):
        lengths = {"max_length": budget["total"], "max_prompt_length": budget["prompt"],
                   "max_completion_length": budget["completion"]}
        if method == "dpo":
            from trl import DPOConfig, DPOTrainer

            args = make(DPOConfig, **base, **eval_every, **lengths, beta=spec["beta"], loss_type=spec["loss"])
            trainer_options = {"ref_model": None}
            Trainer = DPOTrainer
        elif method == "orpo":
            ORPOConfig, Trainer = trl_class("ORPOConfig"), trl_class("ORPOTrainer")
            args = make(ORPOConfig, **base, **eval_every, **lengths, beta=spec["beta"])
        else:
            CPOConfig, Trainer = trl_class("CPOConfig"), trl_class("CPOTrainer")
            args = make(CPOConfig, **base, **eval_every, **lengths, loss_type="simpo", cpo_alpha=0.0,
                        beta=spec["beta"], simpo_gamma=spec["gamma_ratio"] * spec["beta"])
        trainer = Trainer(model=model, args=args, train_dataset=dataset(preference_rows(rows, system)),
                          eval_dataset=dataset(preference_rows(val, system)) if val else None, processing_class=tok,
                          peft_config=lora(spec), callbacks=callbacks, **trainer_options)
    elif method == "kto":
        KTOConfig, KTOTrainer = trl_class("KTOConfig"), trl_class("KTOTrainer")

        def unpaired(items):
            out = []
            for r in items:
                out.append({"prompt": messages(r, system), "completion": [{"role": "assistant", "content": r["answer"]}],
                            "label": True})
                out.append({"prompt": messages(r, system),
                            "completion": [{"role": "assistant", "content": r["rejected"]}], "label": False})
            return out
        args = make(KTOConfig, **base, **eval_every, max_length=budget["total"], max_prompt_length=budget["prompt"],
                    max_completion_length=budget["completion"],
                    beta=spec["beta"], desirable_weight=spec["desirable_weight"],
                    undesirable_weight=spec["undesirable_weight"])
        trainer = KTOTrainer(model=model, ref_model=None, args=args, train_dataset=dataset(unpaired(rows)),
                             eval_dataset=dataset(unpaired(val)) if val else None, processing_class=tok,
                             peft_config=lora(spec), callbacks=callbacks)
    elif method in ("grpo", "rlhf"):
        from trl import GRPOTrainer

        functions, weights = reward_functions(spec["rewards"])
        processing = None
        if method == "rlhf":
            rm, rm_tok = reward_model
            functions = [rm] + [f for f in functions if f.__name__ == "format_reward"]
            weights = [spec["reward_model_weight"]] + ([spec["rewards"]["format"]] if len(functions) > 1 else [])
            processing = [rm_tok] + [None] * (len(functions) - 1)
        if not functions:
            raise ValueError("every reward weight is 0, so there is nothing to learn from")
        prompts = [{"prompt": messages(r, system), "gold": json.dumps(r["gold"])} for r in rows]
        args = grpo_config(spec, {**base, "reward_weights": weights})
        extra = {"reward_processing_classes": processing} if processing else {}
        trainer = GRPOTrainer(model=model, reward_funcs=functions, args=args, train_dataset=dataset(prompts),
                              processing_class=tok, peft_config=lora(spec), callbacks=callbacks, **extra)
    else:
        raise ValueError(f"unknown method {method}")
    trainer.train()
    trainer.model.save_pretrained(folder)
    del trainer, model
    free()
    return folder, reward_model


def train_job():
    import torch

    recipe = CONFIG["recipe"]
    stages = recipe["stages"]
    tok = tokenizer()
    adapters, reward_model, manifest = [], None, {"base_model": recipe["base_model"], "task": DATA["task"],
                                                   "labels": DATA["labels"], "stages": []}
    names = {"sft": "SFT", "dpo": "DPO", "kto": "KTO", "orpo": "ORPO", "simpo": "SimPO",
             "reward_model": "Reward model", "grpo": "RLVR", "rlhf": "RLHF", "classifier": "Classifier head"}
    if recipe["eval"]["baseline"]:
        kind = recipe["eval"]["baseline_prompt"]
        with phase("Testing the prompted base model"):
            model = load_policy([], torch.float16)
            evaluate(0, "Prompted base model",
                     generative_predictor(model, tok, DATA["systems"][kind], DATA["shots"], answer_budget(kind)), kind)
            del model
            free()
    for number, spec in enumerate(stages, start=1):
        method = spec["method"]
        title = f"Stage {number} · {names[method]}"
        with phase(f"{title}: training"):
            folder, reward_model = train_stage(number, spec, adapters, reward_model)
        if method == "reward_model":
            manifest["stages"].append({"stage": number, "method": method, "adapter": f"adapters/stage-{number}"})
            continue
        manifest["stages"].append({"stage": number, "method": method, "adapter": f"adapters/stage-{number}",
                                   "threshold": spec.get("threshold")})
        if method == "classifier":
            multi = DATA["task"] == "rules"
            with phase(f"{title}: testing"):
                model = load_classifier(len(DATA["labels"]), multi, folder).half().eval()
                model.config.pad_token_id = tok.pad_token_id

                def predict(rows):
                    verdicts, answers, ms, prompt_tokens = classify(model, tok, [r["user"] for r in rows], multi,
                                                                    spec["threshold"])
                    return verdicts, answers, ms, prompt_tokens, [0] * len(rows)
                evaluate(number, f"After stage {number} · {names[method]}", predict, "short")
                del model
                free()
            continue
        adapters.append(folder)
        last = number == len(stages) or all(s["method"] == "reward_model" for s in stages[number:])
        if recipe["eval"]["after_each_stage"] or last:
            with phase(f"{title}: testing"):
                model = load_policy(adapters, torch.float16)
                kind = recipe["data"]["tuned_prompt"]
                evaluate(number, f"After stage {number} · {names[method]}",
                         generative_predictor(model, tok, DATA["systems"]["tuned"], [], answer_budget(kind)), kind)
                del model
                free()
    with open(f"{WORK}/manifest.json", "w") as file:
        json.dump(manifest, file)


# ---------------------------------------------------------------- playground

def chat_job():
    import torch

    turns, options = CONFIG["turns"], CONFIG
    found = glob.glob("/kaggle/input/**/manifest.json", recursive=True)
    if not found:
        raise RuntimeError("The run's saved model was not found among this job's inputs")
    manifest = json.load(open(found[0]))
    root = os.path.dirname(found[0])
    tok = tokenizer()
    task = manifest["task"]
    DATA.update(task=task, labels=manifest["labels"])

    def text_for(turn, system):
        return chat_text(tok, ([{"role": "system", "content": system}] if system else [])
                         + [{"role": "user", "content": turn["user"]}])

    def answer(model_name, model):
        for number, turn in enumerate(turns):
            text = text_for(turn, turn["system_base"] if model_name == "base" else turn["system_tuned"])
            budget = options.get("base_max_new_tokens", options["max_new_tokens"]) if model_name == "base" \
                else options["max_new_tokens"]
            answers, ms, _, answer_tokens = generate(model, tok, [text], budget, options["temperature"])
            emit("answer", turn=number, model=model_name, text=answers[0],
                 verdict=score.parse(answers[0], task), ms=round(ms, 1), tokens=answer_tokens[0])

    with phase("Base model answering"):
        model = load_policy([], torch.float16)
        answer("base", model)
        del model
        free()
    with phase("Fine-tuned model answering"):
        stages = [s for s in manifest["stages"] if s["method"] != "reward_model"]
        if stages and stages[-1]["method"] == "classifier":
            multi = task == "rules"
            model = load_classifier(len(manifest["labels"]), multi, os.path.join(root, stages[-1]["adapter"])).half().eval()
            model.config.pad_token_id = tok.pad_token_id
            for number, turn in enumerate(turns):
                verdicts, answers, ms, _ = classify(model, tok, [turn["user"]], multi, stages[-1].get("threshold") or 0.5)
                emit("answer", turn=number, model="tuned", text=answers[0], verdict=verdicts[0], ms=round(ms, 1), tokens=0)
        else:
            model = load_policy([os.path.join(root, s["adapter"]) for s in stages], torch.float16)
            answer("tuned", model)
        del model
        free()


# ---------------------------------------------------------------- start

DATA = {}


def main():
    exec(compile(SCORING, "scoring.py", "exec"), score.__dict__)
    with phase("Setting up"):
        install()
        import peft
        import torch
        import transformers
        import trl

        gpu = torch.cuda.get_device_properties(0)
        results["environment"] = {"gpu": gpu.name, "gpu_memory_gb": round(gpu.total_memory / 2**30, 1),
                                  "torch": torch.__version__, "transformers": transformers.__version__,
                                  "trl": trl.__version__, "peft": peft.__version__, "python": sys.version.split()[0]}
        emit("environment", **results["environment"])
    if CONFIG["mode"] == "chat":
        score.set_policy(CONFIG.get("policy"))
        chat_job()
    else:
        DATA.update(CONFIG["data"])
        score.set_policy(DATA.get("policy"))  # the run's ask / allow rule, before anything is scored
        os.makedirs(f"{WORK}/adapters", exist_ok=True)
        train_job()


if __name__ == "__main__":
    status = "done"
    try:
        main()
    except Exception as error:  # report it, and keep what earlier stages saved
        status = "failed"
        emit("failed", text=f"{type(error).__name__}: {error}"[:800], trace=traceback.format_exc()[-3000:])
    results["status"] = status
    with open(f"{WORK}/results.json", "w") as file:
        json.dump(results, file, default=str)
    emit("done" if status == "done" else "ended", status=status)
