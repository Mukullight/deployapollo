import type { Catalog, DataSpec, EvalSpec, Experiment } from "./types";

/** The data a run will use: the data page's choices with the policy page's policy and fine-tuned prompt. */
export function effectiveData(exp: Experiment | undefined, catalog: Catalog): DataSpec {
  const data = exp?.drafts.data ?? catalog.defaults.data;
  const policy = exp?.drafts.policy;
  if (!policy) return data;
  // The custom text goes with the data only when a monitor uses it, so an unused draft never changes the fingerprint.
  const custom = (policy.tuned_prompt === "custom" || policy.baseline_prompt === "custom") && policy.custom_prompt?.trim() ? policy.custom_prompt : null;
  const rest = { ...data };
  delete rest.custom_prompt;
  return custom ? { ...rest, policy: policy.policy, tuned_prompt: policy.tuned_prompt, custom_prompt: custom }
    : { ...rest, policy: policy.policy, tuned_prompt: policy.tuned_prompt };
}

/** Evaluation settings with the policy page's baseline prompt and room to reason. */
export function effectiveEval(exp: Experiment | undefined, catalog: Catalog, base?: EvalSpec): EvalSpec {
  const evaluation = base ?? catalog.defaults.eval;
  const policy = exp?.drafts.policy;
  return policy ? { ...evaluation, baseline_prompt: policy.baseline_prompt, reasoning_tokens: policy.reasoning_tokens } : evaluation;
}
