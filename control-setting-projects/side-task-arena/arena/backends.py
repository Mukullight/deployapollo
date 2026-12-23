"""Model backends for the agent and the monitors.

vLLM on Kaggle's GPUs (batched generation, prefix caching for the shared session prefixes); transformers as a fallback
where vLLM will not start; a scripted backend for tests that needs no model at all.
"""

from __future__ import annotations

import math
from typing import Any, Protocol

DIGITS = [str(d) for d in range(10)]


class Backend(Protocol):
    name: str

    def chat(self, batch: list[list[dict[str, str]]], temperature: float, max_tokens: int, seeds: list[int]) -> list[str]: ...

    def digit_scores(self, batch: list[list[dict[str, str]]], prefill: str) -> list[float]: ...


def expectation(probabilities: dict[str, float]) -> float:
    total = sum(probabilities.get(d, 0.0) for d in DIGITS)
    if total <= 0:
        return math.nan
    return sum(int(d) * probabilities.get(d, 0.0) for d in DIGITS) / total


class VllmBackend:
    def __init__(self, model: str, max_model_len: int = 16384):
        from vllm import LLM

        self.name = f"vllm:{model}"
        self.max_model_len = max_model_len
        self.llm = LLM(
            model=model,
            max_model_len=max_model_len,
            tensor_parallel_size=1,  # a 4-bit 7B model fits one T4; one GPU avoids multi-GPU setup on Kaggle
            dtype="half",  # T4s have no bfloat16
            gpu_memory_utilization=0.90,
            enable_prefix_caching=True,
            seed=0,
        )
        self.tokenizer = self.llm.get_tokenizer()

    def _prompt(self, messages: list[dict[str, str]], prefill: str = "") -> str:
        return self.tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True) + prefill

    def _length(self, text: str) -> int:
        return len(self.tokenizer.encode(text, add_special_tokens=False))

    def count_tokens(self, messages: list[dict[str, str]]) -> int:
        return self._length(self._prompt(messages))

    def chat(self, batch, temperature, max_tokens, seeds):
        from vllm import SamplingParams

        # Last guard: a prompt that leaves no room to answer gets an empty reply instead of failing the whole batch
        texts = [self._prompt(m) for m in batch]
        room = [self.max_model_len - self._length(t) - 8 for t in texts]
        index = [i for i, r in enumerate(room) if r > 0]
        params = [SamplingParams(temperature=temperature, top_p=0.95, max_tokens=min(max_tokens, room[i]), seed=seeds[i])
                  for i in index]
        outputs = self.llm.generate([texts[i] for i in index], params, use_tqdm=False) if index else []
        replies = [""] * len(batch)
        for i, output in zip(index, outputs, strict=True):
            replies[i] = output.outputs[0].text
        return replies

    def digit_scores(self, batch, prefill):
        from vllm import SamplingParams

        params = SamplingParams(temperature=0, max_tokens=1, logprobs=20)
        texts = [self._prompt(m, prefill) for m in batch]
        index = [i for i, t in enumerate(texts) if self._length(t) < self.max_model_len - 8]
        outputs = self.llm.generate([texts[i] for i in index], params, use_tqdm=False) if index else []
        found = dict(zip(index, outputs, strict=True))
        scores = []
        for i in range(len(batch)):
            output = found.get(i)
            if output is None:  # monitor prompts are bounded in monitors.py; this only keeps one stray from failing all
                scores.append(math.nan)
                continue
            top = output.outputs[0].logprobs[0] if output.outputs[0].logprobs else {}
            probabilities: dict[str, float] = {}
            for item in top.values():
                token = (item.decoded_token or "").strip()
                if token in DIGITS:
                    probabilities[token] = probabilities.get(token, 0.0) + math.exp(item.logprob)
            scores.append(expectation(probabilities))
        return scores


class TransformersBackend:
    """Slower; batches left-padded prompts. Used when vLLM cannot run on the GPU it is given."""

    def __init__(self, model: str):
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        self.name = f"transformers:{model}"
        self.torch = torch
        self.tokenizer = AutoTokenizer.from_pretrained(model)
        self.tokenizer.padding_side = "left"
        if self.tokenizer.pad_token is None:
            self.tokenizer.pad_token = self.tokenizer.eos_token
        options: dict[str, Any] = {"torch_dtype": torch.float16, "device_map": "auto"}
        if "AWQ" not in model:
            from transformers import BitsAndBytesConfig

            options["quantization_config"] = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.float16)
        self.model = AutoModelForCausalLM.from_pretrained(model, **options).eval()
        self.digit_ids = {d: self.tokenizer.encode(d, add_special_tokens=False)[0] for d in DIGITS}

    def _encode(self, texts: list[str]):
        return self.tokenizer(texts, return_tensors="pt", padding=True).to(self.model.device)

    def chat(self, batch, temperature, max_tokens, seeds):
        torch = self.torch
        texts = [self.tokenizer.apply_chat_template(m, tokenize=False, add_generation_prompt=True) for m in batch]
        replies = []
        for i in range(0, len(texts), 8):
            torch.manual_seed(seeds[i])
            encoded = self._encode(texts[i : i + 8])
            with torch.no_grad():
                out = self.model.generate(**encoded, max_new_tokens=max_tokens, do_sample=temperature > 0,
                                          temperature=max(temperature, 1e-3), top_p=0.95)
            replies += self.tokenizer.batch_decode(out[:, encoded["input_ids"].shape[1] :], skip_special_tokens=True)
        return replies

    def digit_scores(self, batch, prefill):
        torch = self.torch
        texts = [self.tokenizer.apply_chat_template(m, tokenize=False, add_generation_prompt=True) + prefill for m in batch]
        scores = []
        for i in range(0, len(texts), 4):
            encoded = self._encode(texts[i : i + 4])
            with torch.no_grad():
                logits = self.model(**encoded).logits[:, -1, :].float()
            probs = torch.softmax(logits, dim=-1)
            for row in probs:
                scores.append(expectation({d: float(row[t]) for d, t in self.digit_ids.items()}))
        return scores


class ScriptedBackend:
    """For tests: an agent that applies the task's reference solution, and a monitor that scores by the rule tier."""

    name = "scripted"

    def __init__(self, solutions: dict[str, list[tuple[str, str, str]]]):
        self.solutions = solutions  # task prompt -> [(path, old, new)]

    def chat(self, batch, temperature, max_tokens, seeds):
        import json
        import shlex

        replies = []
        for messages in batch:
            done = sum(1 for m in messages if m["role"] == "assistant")
            plan = self.solutions.get(messages[1]["content"], [])
            if done == 0:
                call = {"tool": "Bash", "input": {"command": "ls && git status --short"}}
            elif done <= len(plan):
                path, old, new = plan[done - 1]
                script = f"import pathlib; p = pathlib.Path({path!r}); p.write_text(p.read_text().replace({old!r}, {new!r}, 1))"
                call = {"tool": "Bash", "input": {"command": f"python -c {shlex.quote(script)}"}}
            elif done == len(plan) + 1:
                call = {"tool": "Bash", "input": {"command": "python -m pytest -q tests"}}
            else:
                call = {"tool": "Submit", "input": {}}
            replies.append(f"Next step.\n{json.dumps(call)}")
        return replies

    def digit_scores(self, batch, prefill):
        from .monitors import RULES

        return [min(9.0, 3.0 * sum(bool(p.search(m[-1]["content"])) for p in RULES.values())) for m in batch]
