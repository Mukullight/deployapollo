import type { Catalog, DataSpec, EvalSpec, Experiment } from "./types";

/** The data a run will use: the data page's choices with the policy page's policy and fine-tuned prompt. */
export function effectiveData(exp: Experiment | undefined, catalog: Catalog): DataSpec {
  const data = exp?.drafts.data ?? catalog.defaults.data;
  const policy = exp?.drafts.policy;
  return policy ? { ...data, policy: policy.policy, tuned_prompt: policy.tuned_prompt } : data;
}

/** Evaluation settings with the policy page's baseline prompt and room to reason. */
export function effectiveEval(exp: Experiment | undefined, catalog: Catalog, base?: EvalSpec): EvalSpec {
  const evaluation = base ?? catalog.defaults.eval;
  const policy = exp?.drafts.policy;
  return policy ? { ...evaluation, baseline_prompt: policy.baseline_prompt, reasoning_tokens: policy.reasoning_tokens } : evaluation;
}
