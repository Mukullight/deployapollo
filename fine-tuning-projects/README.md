# Fine-tuning projects

> **Fine-tune an open-source model to be a great monitor:** Fine-tune a model on our large dataset of coding agent failures with high-quality labels. Compare techniques, measure how well they generalise to held-out data, and compare against prompted monitors on accuracy, cost and latency.

Source: a representative project in Apollo Research's [AI Monitoring job posting](https://jobs.lever.co/apolloresearch/1f25075a-e4e3-4975-a970-0869fe70b909).

## Related work by Apollo

- [A scalable monitoring research agenda](https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda): "Fine-tuned monitors" under "Basic techniques"
- [Evaluating LLM Calibration for Coding-Agent Monitoring](https://www.apolloresearch.ai/monitoring/evaluating-llm-calibration-for-coding-agent-monitoring)

## More Apollo work related to this project

Found on 2026-12-14 by searching the web and going through Apollo's [monitoring](https://www.apolloresearch.ai/monitoring) and [blog](https://www.apolloresearch.ai/blog) indexes. Author affiliations are checked against each paper's own author list. **Which items fit this project is my judgement, not Apollo's.**

### Training monitors

- [Training Deliberative Monitors for Black-Box Scheming Detection](https://arxiv.org/abs/2605.29601) (arXiv, May 2026). Authors Sinha, Naik, Gillioz, Storf, Merkelbach, Barton-Cooper, Højmark and Hobbhahn; the last two are at Apollo Research, the rest at MATS, the Astra Fellowship or independent. This is the closest published match to this project and to the agenda's recipe:
  - A frontier teacher writes rationales from a scheming specification, a judge filters them, and open-weight monitors that see only the agent's actions learn from them with SFT, then GRPO.
  - Models trained: Qwen3 8B and 32B, Qwen3.5 4B to 27B, GPT-OSS, Nemotron and Kimi. Five training datasets; tests on six out-of-distribution benchmarks.
  - SFT gives most of the gain. On Qwen3-8B the mean out-of-distribution pAUROC@20 goes from 0.362 prompted to 0.610 after SFT and 0.628 after RL.
  - The trained Qwen3.5-27B reaches 0.831 and beats every smaller prompted frontier monitor. The prompted models that beat it (Claude Opus 4.6 by 0.111) cost 16 to 34 times more per 1,000 checks.
- [Adversarial Training Makes Scheming Monitors Harder to Evade](https://www.lesswrong.com/posts/YRE7Chpfnmp2rknh2/adversarial-training-makes-scheming-monitors-harder-to-evade) (LessWrong, 4 Dec 2026). Merkelbach and Hobbhahn, from an Astra Fellowship with Apollo Research. An attacker (Qwen3-235B, SFT then GRPO with LoRA) rewrites caught transcripts until the monitor misses them. Retraining the Qwen3-8B monitor from the paper above on 200 of those plus 200 harmless ones cuts the attack success rate from 18.7% to 3.4% in distribution and from 19.3% to 9.2% out of distribution, with a small rise in mean out-of-distribution pAUROC@20 (0.781 to 0.794).
- [Constitutional Black-Box Monitoring for Scheming in LLM Agents](https://arxiv.org/abs/2603.00829) (arXiv, ICML 2026). Storf, Barton-Cooper and Peters-Gill (MATS, independent) with Hobbhahn (Apollo Research). The prompted side of the comparison: monitors tuned only by prompting on synthetic data (STRIDE and Gloom pipelines), tested on 7,500 held-out ControlArena trajectories. Results saturate quickly: simple prompt sweeps match heavy optimisation, and pushing further overfits.
- [Stress Testing Deliberative Alignment for Anti-Scheming Training](https://www.apolloresearch.ai/science/stress-testing-deliberative-alignment-for-anti-scheming-training) (Apollo Research with OpenAI, September 2025). It trains models, not monitors, but it is the deliberative-alignment recipe that the agenda and the first paper borrow for monitors.
- [Detecting Strategic Deception Using Linear Probes](https://www.apolloresearch.ai/science/detecting-strategic-deception-using-linear-probes) and its code, [deception-detection](https://github.com/ApolloResearch/deception-detection). These are white-box monitors trained on a model's activations rather than its text: a different kind of trained monitor, so only loosely related.

### Prompted baselines and how monitors are judged

- [What makes a good monitoring prompt?](https://www.apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt) (July 2026): principles for monitor prompts, with a 1 to 10 severity scale and whole-trajectory scoring. A fine-tuned monitor should beat this kind of prompt.
- [Evaluating LLM Calibration for Coding-Agent Monitoring](https://www.apolloresearch.ai/monitoring/evaluating-llm-calibration-for-coding-agent-monitoring) (July 2026, listed above): 16 prompted LLMs on three datasets. Apollo fine-tunes nothing in that post, but it argues that severity scores suit monitor fine-tuning better than yes/no labels.
- [Reflections from red-teaming Codex auto-review](https://www.apolloresearch.ai/monitoring/reflections-from-red-teaming-codex-auto-review) and [Red-teaming auto mode](https://www.apolloresearch.ai/monitoring/pilot-automode-campaign) (2026): attacks on deployed monitors. Actions that slipped past those monitors are the kind of held-out test a fine-tuned monitor should face.
- [Embedded Evaluations for AI Monitoring](https://www.apolloresearch.ai/blog/towards-embedded-evaluations-for-ai-monitoring) (November 2026): how to test whether monitors would catch a rogue internal deployment.

### Not found

- No Apollo monitor models or datasets on Hugging Face, and no code linked from the papers above. The "large dataset of coding agent failures with high-quality labels" in the posting does not appear to be public, so [monitor-lab](monitor-lab/) uses a public stand-in (below).

## monitor-lab: a dashboard for this project

[monitor-lab/](monitor-lab/) is a local dashboard for building, running and comparing fine-tuning recipes for a monitor of coding-agent actions. Training and testing run on a Kaggle T4. See [monitor-lab/README.md](monitor-lab/README.md) for how to start it and what each page does.

- **Data:** the public [Coding-Agent Tool-Call Safety](https://huggingface.co/datasets/agentapprove/coding-agent-tool-call-safety) dataset (CC BY 4.0) stands in for Apollo's dataset. Its held-out families and its confirmation set give real tests of generalisation.
- **Methods:** SFT, DPO, KTO, ORPO, SimPO, a reward model, RLVR and RLHF. The RL methods offer GRPO, Dr. GRPO, DAPO, GSPO and BNPO, and stages chain as they would in a lab's post-training.
- **Two tasks:** naming the policy rules an action triggers, or Apollo's 1 to 10 severity scale. The severity task follows the calibration post's argument that severity scores suit monitor fine-tuning, but its labels are Claude's and unchecked.
- **Compared against prompted monitors** on accuracy, catches, false alarms, cost and latency, with a playground for putting the same action to the base and the fine-tuned model side by side.
