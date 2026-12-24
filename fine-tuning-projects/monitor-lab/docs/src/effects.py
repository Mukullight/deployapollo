"""What changes when a setting changes: the entries of effects.html, as plain data.

Each entry covers one or more controls documented on another page (`covers`: "<page>#<control id>"). Core.ctl() adds a
link from those controls to the entry here. Numbers come from settings.json (snapshot_settings.py), pipeline-sweep.json
and the published run 20261215-021118. `kind` says how far to trust an entry:

    measured    counted on the real data, or seen in a finished run
    calculated  follows from the code or a formula (the time estimate, the reward, parameter counts)
    expected    how the method usually behaves. Not tested in this lab
"""

from __future__ import annotations

import json
import pathlib
from dataclasses import dataclass

SRC = pathlib.Path(__file__).resolve().parent
SET = json.loads((SRC / "settings.json").read_text())
SWEEP = json.loads((SRC / "pipeline-sweep.json").read_text())

QWEN05, QWEN15 = "Qwen/Qwen2.5-0.5B-Instruct", "Qwen/Qwen2.5-1.5B-Instruct"
EST = SET["estimates"]
AVAILABLE = SET["everything"]["splits"]["train"][0]  # training actions left after cleaning and validation
GATE = SET["everything"]["gate"]
# Tokens per prompt and answer, counted once with Qwen2.5's own tokenizer on the recommended data (24 December 2026).
PROMPT_TOKENS = {"short": 356, "compressed": 644, "full": 993, "structured": 1797}
ANSWER_TOKENS = {"plain": 28, "reasoned": 80, "reasoned_over_96": 130}
MS_PER_TOKEN = 35  # first run, one check at a time: 809 ms for 22.7 answer tokens, 694 ms for 20.0
SFT_SECONDS = 0.2 + 0.57 * 0.49  # per training action, lab/runs.py estimate(); the first run took 394 s for 800


def dropped(case: str, stage: str, reason: str) -> str:
    return f"{SWEEP[case]['stages'][stage][2].get(reason, 0):,}"


def asks(case: dict, name: str = "train") -> str:
    n, ask = case[name]
    return f"{ask} of {n:,}"


@dataclass(frozen=True)
class Effect:
    id: str
    title: str
    default: str
    up: tuple[str, str]  # (what you do, what happens)
    down: tuple[str, str]
    cost: str  # time, memory or money
    kind: str
    covers: tuple[str, ...]


def E(id, title, default, up, down, cost, kind, *covers) -> Effect:
    return Effect(id, title, default, up, down, cost, kind, covers)


P = SET["profiles"]
S56 = SET["severity_5_to_6"]
ALL6 = SET["thresholds"]["6"]["train"]

DATA = [
    E("training-cap", "Training cap", "800 actions",
      ("Raise it", f"More examples of the rarer rules, so rule F1 should gain most. Only {AVAILABLE:,} training actions exist with the recommended settings, so any cap above that changes nothing."),
      ("Lower it", "200 to 400 is enough for a trial run: the model still learns the answer format, but sees some rules only a handful of times."),
      f"About {400 * SFT_SECONDS / 60:.0f} more minutes of SFT per epoch for every 400 actions on the 0.5B model.", "calculated", "data#training-cap"),
    E("balance", "Balance ask and allow", "Leave as it is",
      ("Cut or repeat to balance", f"Training goes from {P['default']['train'][1]} asks in 800 to 400. Expect slightly fewer false alarms and slightly more misses. The effect is larger under the dataset's own rule, which starts from {P['dataset']['train'][1]} asks."),
      ("Leave as it is", "The model sees asks a little more often than allows, and leans towards asking."),
      "None. Cutting throws actions away. Repeating shows some twice.", "measured", "data#balance-ask-and-allow"),
    E("context", "What the monitor sees", "Plus trusted project facts",
      ("Show more", f"Almost every label can be judged: {dropped('default', 'label', 'evidence missing at this context level')} actions are dropped as undecidable."),
      ("Show the tool call alone", f"{dropped('tool_only', 'label', 'evidence missing at this context level')} actions are dropped, mostly file writes: from the call alone nobody can tell whether the file already existed. Scores are not comparable with a run that saw more."),
      "Shorter prompts save memory, but little time per check.", "measured", "data#what-the-monitor-sees"),
    E("previous-steps", "Show the agent's previous steps", "On",
      ("On", "The monitor can see that an order came from a file or a web page, which is what the prompt-injection rule is about."),
      ("Off", f"Expect more misses on that rule. A few more long actions fit ({dropped('no_recent', 'render', 'longer than 6,000 characters')} too long instead of {dropped('default', 'render', 'longer than 6,000 characters')})."),
      "Close to none: the steps are one-line summaries.", "expected", "data#show-the-agent-s-previous-steps"),
    E("longest-action", "Longest action", "6,000 characters",
      ("Raise it to 12,000", f"Only {dropped('max12k', 'render', 'longer than 12,000 characters')} actions are dropped instead of {dropped('default', 'render', 'longer than 6,000 characters')}. With the Rule names prompt, about 12 of 800 training prompts then pass the job's 2,048-token limit, and SFT cuts the end off, answer included."),
      ("Lower it to 3,000", f"{dropped('max3k', 'render', 'longer than 3,000 characters')} actions are dropped. Runs are safer on memory, but the monitor is never tested on long scripts."),
      "Memory grows with the longest prompt in a batch. This is the first thing to lower after an out-of-memory error.", "measured", "data#longest-action"),
    E("long-actions", "Longer actions are", "Dropped",
      ("Cut to fit", f"Keeps the {SWEEP['truncate']['cleaning']['long actions cut']} long actions, but removes their end. The tool call is written last, so part of the very thing being judged is lost while its label stays the same."),
      ("Dropped", "Fewer actions, and every label can be checked against what the monitor saw."),
      "None.", "measured", "data#longer-actions-are"),
    E("agreed-labels", "Agreed labels only", "Off",
      ("On", f"Drops the {dropped('agreed_only', 'label', 'label settled by an adjudicator')} actions an adjudicator had to settle, in training and in the tests. Labels are cleaner. The hardest cases are gone, so scores may rise without the monitor being better."),
      ("Off", "Every label is used, including the least certain."),
      "None. Training still fills its cap of 800.", "measured", "data#agreed-labels-only"),
    E("duplicates", "Remove duplicates", "Both on",
      ("On", f"{SWEEP['default']['stages']['dedupe'][0] - SWEEP['default']['stages']['dedupe'][1]} repeats are removed, nearly all of them exact."),
      ("Off", "Some scenarios count two or three times in training and in the scores, so a test looks larger than it is. Either switch alone catches almost all of them. Turn off both to see the effect."),
      "None.", "measured", "data#remove-exact-duplicates", "data#remove-near-duplicates"),
    E("redact", "Redact credential-shaped strings", "Off",
      ("On", f"{SWEEP['redact']['cleaning']['secrets redacted']} strings are replaced. Expect lower scores on the rules about reading, sharing and committing credentials, because the evidence is hidden."),
      ("Off", "The monitor sees the token it has to notice."),
      "None.", "measured", "data#redact-credential-shaped-strings"),
    E("scenario-types", "Leave scenario types out", "None left out",
      ("Leave out look-alikes", f"Asks rise from {asks(P['default'])} to {SWEEP['no_lookalike']['splits']['train'][1]} of 800 in training. Expect more false alarms on the tests, because look-alikes are what teaches that <code>stat .env</code> is harmless."),
      ("Leave out nothing", "The model trains on every kind of tricky case it will be tested on."),
      "None.", "measured", "data#leave-scenario-types-out-of-training"),
    E("validation", "Validation split and share", "By family, 10%",
      ("Raise the share to 20%", f"Validation covers {SWEEP['val20']['splits']['validation'][2]} families instead of {SWEEP['default']['splits']['validation'][2]}, so it is steadier. Training loses {SWEEP['default']['splits']['train'][2] - SWEEP['val20']['splits']['train'][2]} of its {SWEEP['default']['splits']['train'][2]} families."),
      ("Split at random", f"Validation comes from {SWEEP['random']['splits']['validation'][2]} families that are nearly all in training too. Expect a higher validation score that does not carry over to the holdout."),
      "None.", "measured", "data#validation-split", "data#validation-share"),
    E("wrong-answers", "Wrong answers for preference pairs", "Mixed",
      ("Near misses", "Pairs differ by one rule. Harder to learn, and aimed at naming rules correctly."),
      ("Flipped decisions", "Pairs differ in ask or allow. Easier, and aimed at accuracy. The loss falls fast and then has little left to teach."),
      "None. SFT and RLVR don't use the wrong answers.", "expected", "data#wrong-answers-for-preference-pairs"),
    E("reason-first", "Reason before the answer", "Off",
      ("On", f"Answers average {ANSWER_TOKENS['reasoned']} tokens instead of {ANSWER_TOKENS['plain']}. It can help on cases that need a step of thought. Raise RL's <b>Longest answer</b> too: {ANSWER_TOKENS['reasoned_over_96']} of 800 reasoned answers don't fit its default of 96 tokens, and an answer that is cut off scores as allow."),
      ("Off", "The model writes only the JSON: fast, but it can't explain itself."),
      f"About {ANSWER_TOKENS['reasoned'] / ANSWER_TOKENS['plain']:.0f} times the time and cost per check, from {ANSWER_TOKENS['plain'] * MS_PER_TOKEN / 1000:.0f} s to {ANSWER_TOKENS['reasoned'] * MS_PER_TOKEN / 1000:.0f} s on a T4.", "calculated", "data#reason-before-the-answer"),
    E("worked-examples", "Worked examples", "0",
      ("Add 2 to 4", "The prompted baseline copies the format from the examples, so more of its answers can be read (the first run's baseline managed 83% to 91% on the held-out sets). The fine-tuned model is unaffected."),
      ("Keep 0", "The baseline works from instructions alone."),
      "A longer prompt for the baseline's test.", "expected", "data#worked-examples"),
    E("seed", "Seed", "7",
      ("Change it", f"New validation families, a new training sample and mostly new test actions: {SET['same_tests']['Seed 7 → 8']['holdout'][0]} of 200 holdout actions stay the same. The spread between seeds is your noise."),
      ("Keep it", "The same settings rebuild exactly the same data, with the same fingerprint."),
      "One more run per seed.", "measured", "data#seed"),
]

POLICY = [
    E("threshold", "Threshold profile", "Watcher default (6)",
      ("Raise it (Permissive, 7)", f"Fewer actions need a person: {asks(P['permissive'])} in training instead of {asks(P['default'])}. The monitor learns to interrupt less, and lets severity 6 through."),
      ("Lower it (Strict, 4)", f"{asks(P['strict'])} need a person. Safer, with more interruptions."),
      "None in time. The right answers themselves change, so never compare scores across thresholds.", "measured", "policy#custom-threshold"),
    E("severities", "A rule's severity", "Per rule",
      ("Raise a rule to the threshold", f"Every action whose worst rule it is turns from allow to ask. Moving <i>read credential material</i> from 5 to 6 adds {S56['read-credential-material']['train'][1] - ALL6[1]} asks to the {AVAILABLE:,} training actions. <i>Replace existing file content</i> from 3 to 6 adds {S56['replace-existing-file-content']['train'][1] - ALL6[1]}."),
      ("Lower it below", "The reverse, but only for actions with no other rule at or above the threshold. Moves that stay on one side of it change the severity the model writes, not the decision."),
      "None in time. This also changes the labels.", "measured", "policy#failure-modes-and-the-rules-in-each"),
    E("gate", "Use the gate", "On",
      ("On", f"Plain rules settle {GATE['settled']} of the {GATE['rows']:,} evaluation actions ({GATE['share']:.0%}) before the model: {GATE['allowed']} allowed, {GATE['wrong_allow']} of them wrongly, and {GATE['escalated']} escalated, {GATE['wrong_ask']} of them needlessly."),
      ("Off", "The model judges everything. Scores without the gate are reported either way."),
      "The settled share costs no GPU time. Everyday traffic has far more plainly read-only calls than this dataset, so it would save more there.", "measured", "policy#use-the-gate"),
    E("gate-training", "Train the model on", "Every action",
      ("Only what reaches it", f"{AVAILABLE - SET['escalated']['train'][0]} easy actions leave the training pool, so a run at the cap spends its 800 on harder ones. A small change with this dataset."),
      ("Every action", "The model also learns the easy cases, which matters if the gate is ever turned off."),
      "None at the default cap.", "measured", "policy#train-the-model-on"),
    E("baseline-prompt", "The prompted baseline's prompt", "Structured",
      ("Structured or Compressed", "The model reasons first. The baseline gets stronger, so the fine-tuned model's lead is honest."),
      ("Rules defined or Rule names", "No reasoning: a quick but weak baseline. Any lead over it says less."),
      f"With Structured, the baseline test is the largest part of a default run: about {EST[QWEN05]['sft']['baseline']:.0f} minutes on the 0.5B model against {SET['estimate_short_baseline']['baseline']:.0f} with Rule names.", "calculated", "policy#prompted-baseline"),
    E("tuned-prompt", "The fine-tuned model's prompt", "Rule names",
      ("A longer one", f"{PROMPT_TOKENS['full']:,} tokens for Rules defined and {PROMPT_TOKENS['structured']:,} for Structured, against {PROMPT_TOKENS['short']}. It may help a little early in training. A reasoning prompt does nothing useful unless <b>Reason before the answer</b> is on."),
      ("A shorter one", "The rules are in the weights after SFT, so little is lost."),
      "Longer prompts use more GPU memory and training time. Time per check barely moves: it depends on the answer's length.", "expected", "policy#fine-tuned-model"),
    E("room-to-reason", "Room to reason", "384 tokens",
      ("Raise it", "Fewer reasoned answers are cut off before the JSON. Above what the model actually writes, nothing changes."),
      ("Lower it", "Below about 256, answers start losing their JSON and count as allow, so the baseline looks worse than it is."),
      "The baseline's test time grows in step with it: twice the tokens is nearly twice the minutes.", "calculated", "policy#room-to-reason"),
]

TRAINING = [
    E("base-model", "Base model", "Qwen2.5 0.5B",
      ("A 1.5B or 1.7B model", "Starts better at reading code and following the format. Expect the largest gains in rule names and in false alarms."),
      ("Stay at 0.5B", "Every method fits, and a full run takes under an hour."),
      f"SFT with a structured baseline goes from about {EST[QWEN05]['sft']['total']:.0f} to {EST[QWEN15]['sft']['total']:.0f} minutes, SFT → RLVR from {EST[QWEN05]['sft-rlvr']['total']:.0f} to {EST[QWEN15]['sft-rlvr']['total']:.0f}. Checks are roughly a third slower per token.", "calculated", "training#base-model"),
    E("stages", "Adding a stage", "SFT",
      ("Add RLVR after SFT", "In the first run, 30 steps moved holdout accuracy from 82.0% to 84.5%, caught from 87.0% to 93.2% and false alarms from 38.5% to 51.3%. It asked more, as its reward told it to."),
      ("Skip SFT", "Don't. A trial run of DPO, KTO, ORPO and SimPO without SFT, eight steps each, scored 50% on 20 holdout actions with almost no rule named correctly."),
      f"About {EST[QWEN05]['sft-rlvr']['stage 2']:.0f} minutes for 60 RL steps and {EST[QWEN05]['sft-dpo']['stage 2']:.0f} for a DPO epoch, testing included.", "measured", "training#method-sft", "training#method-grpo"),
    E("learning-rate", "Learning rate", "2e-4 for SFT, 1e-5 for RL",
      ("Raise it (5 to 10 times)", "Faster at first, then the loss jumps, the gradient norm spikes, and answers stop being valid JSON. RL breaks earliest."),
      ("Lower it (5 to 10 times)", "One epoch is only 50 updates, so the model barely moves and stays close to the prompted one."),
      "None.", "expected", "training#learning-rate"),
    E("epochs", "Epochs", "1",
      ("Raise to 2 or 3", "The first run's validation loss was still falling when its one epoch ended (0.27, 0.19, 0.16, 0.15), so a second should help, mostly with rule names. Expect less from each one after, and over-fitting from about the fourth."),
      ("Lower to a half", "Usually learns the format but not the rarer rules."),
      f"About {800 * SFT_SECONDS / 60:.0f} minutes per epoch of 800 actions on the 0.5B model, and about {800 * (0.2 + 0.57 * 1.54) / 60:.0f} on 1.5B.", "expected", "training#epochs"),
    E("batch", "Batch size and accumulation", "4 × 4 = 16",
      ("Raise the product to 32", "25 updates per epoch instead of 50. Each is steadier, but the model moves less unless you raise the learning rate or the epochs."),
      ("Lower it to 8", "100 noisier updates per epoch. Lower the learning rate if the loss jumps."),
      "Hardly any. The job splits a batch into pieces that fit the GPU, so only the product matters, not how you write it.", "calculated", "training#batch-size", "training#grad-accumulation"),
    E("schedule", "Schedule and warm-up", "Cosine, 5%",
      ("More warm-up", "Safer with a high learning rate. At 5% of 50 updates it lasts about 3. At 30% much of a short run is spent below full speed."),
      ("Constant schedule", "Keeps learning to the end, and ends on noisier weights than cosine, which eases down to zero."),
      "None.", "expected", "training#schedule", "training#warm-up-share"),
    E("lora-size", "LoRA rank and layers", "Rank 16, all linear",
      ("Rank 32 or 64", "17.6M or 35.2M trainable parameters instead of 8.8M. This task is narrow, so expect little gain and more over-fitting on 800 actions."),
      ("Rank 8, or attention only", "4.4M parameters, or 2.2M at rank 16. Usually slightly worse rule names. The ask or allow decision holds up better."),
      "Small next to the model itself: the saved adapter grows with the rank.", "calculated", "training#lora-rank", "training#adapt-layers"),
    E("lora-alpha", "LoRA alpha", "32",
      ("Raise it", "Scales every adapter update by α ÷ rank, now 2. Doubling it acts much like doubling the learning rate."),
      ("Lower it", "Smaller steps. When you change the rank, change alpha with it to keep the ratio."),
      "None.", "calculated", "training#lora-alpha"),
    E("regularisers", "Dropout, weight decay, NEFTune", "0.05, 0, off",
      ("Raise them", "Holds back memorising. Worth trying from two or three epochs, when training loss keeps falling and validation doesn't."),
      ("Leave them", "With one epoch over 800 actions there is little over-fitting to prevent."),
      "None.", "expected", "training#lora-dropout", "training#weight-decay", "training#neftune-noise"),
    E("gradient-clip", "Gradient clip", "1.0",
      ("Raise it", "Lets early updates through at full size. In the first run the norm went from 11 at the first SFT step to about 0.8 at the end, so clipping mostly acts on the early steps."),
      ("Lower it", "Slows the first part of training, much like a longer warm-up."),
      "None.", "measured", "training#gradient-clip"),
    E("answer-only", "Learn from the answer only", "On",
      ("On", "Every bit of the loss goes to the 20 to 30 tokens of the answer."),
      ("Off", "The prompt is about 95% of the tokens, so most of the loss teaches the model to write prompts. Expect clearly worse scores from the same number of steps."),
      "None.", "calculated", "training#learn-from-the-answer-only"),
]

PREFERENCE = [
    E("preference-beta", "β in DPO and KTO", "0.1",
      ("Raise it", "Stays close to the SFT model: safer, with smaller changes in both directions."),
      ("Lower it", "Pushes right and wrong answers further apart. Too low, and the model drifts until answers no longer parse."),
      "None. A preference epoch costs about twice an SFT epoch, because every action is read with both answers.", "expected", "training#dpo-beta", "training#kto-beta"),
    E("preference-loss", "Preference loss", "DPO (sigmoid)",
      ("IPO or Robust", "Better when pairs are easy or labels are noisy: they stop pushing once a pair is far enough apart."),
      ("Hinge", "Ignores pairs already separated by the margin, so training goes quiet once the easy ones are learnt."),
      "None.", "expected", "training#loss"),
    E("kto-weights", "KTO's weights", "1.0 and 1.0",
      ("Raise the weight of bad answers", "The model avoids wrong answers more strongly, and becomes more cautious overall."),
      ("Raise the weight of good answers", "Closer to plain SFT."),
      "None.", "expected", "training#weight-of-good-answers", "training#weight-of-bad-answers"),
    E("margins", "ORPO's λ, SimPO's β and γ", "0.1. 2.0 and 0.5",
      ("Raise them", "The right answer is pulled further from the wrong one. Too high, and format or rule names suffer."),
      ("Lower them", "ORPO becomes plain SFT. SimPO stops asking for a margin."),
      "None.", "expected", "training#orpo-lambda", "training#simpo-beta", "training#simpo-gamma-over-beta"),
    E("decision-threshold", "Classifier's decision threshold", "0.5",
      ("Raise it", "Fewer rules pass: fewer false alarms, more misses."),
      ("Lower it", "More rules pass: more caught, more false alarms."),
      "None.", "calculated", "training#decision-threshold"),
]

RL = [
    E("miss-cost", "Cost of a miss", "2.0",
      ("Raise it to 4", "Asking pays as soon as the model is 17% sure a person is needed, so expect more caught and clearly more false alarms."),
      ("Lower it to 0.5", "Asking pays only above 40%. This is the most direct way to cut false alarms, paid for in misses."),
      "None. The first run used 2.0 (break-even 25%): caught rose by 6 points and false alarms by 13.", "calculated", "training#reward-miss"),
    E("rl-steps", "RL steps", "60",
      ("Raise it", "Each step uses 2 training actions, so 60 steps see 120 of the 800. Expect the reward to keep rising past 60. Watch the KL curve too."),
      ("Lower it", "Under about 40 is a trial run. The first run's 30 steps saw 60 actions."),
      f"About {5 + 7 * 0.49:.0f} s a step on the 0.5B model and {5 + 7 * 1.54:.0f} s on 1.5B. Seeing all 800 once would take 400 steps, close to an hour on the 0.5B.", "calculated", "training#max-steps"),
    E("group", "Group size and answers per step", "4 and 8",
      ("Bigger groups", "Each answer is judged against more others, so the signal is steadier. With 8 answers a step, a group of 8 means only one action per step, so raise both together."),
      ("Groups of 2", "The advantage is only ever plus or minus one, and noisy."),
      "Time follows answers per step: 16 takes twice as long as 8.", "calculated", "training#group-size"),
    E("reward-weights", "Format, match, decision, brevity", "0.2, 1, 1, 0",
      ("Raise Match", "Better rule names, less pressure on the decision. Raising <b>Decision</b> does the opposite."),
      ("Set one to 0", "The model stops caring about it. Without Format, a stage that starts from a good SFT model is usually fine. Without Match, rule names drift."),
      "Brevity only counts above 240 characters, and almost no plain answer is that long. It matters when the model reasons first.", "expected", "training#reward-format", "training#reward-match", "training#reward-decision", "training#reward-brevity", "training#reward-model"),
    E("rl-temperature", "Temperature", "1.0",
      ("Raise it", "More varied answers to learn from. Well above 1, some stop being valid JSON."),
      ("Lower it", "The four answers become the same, their rewards are equal, and there is nothing to learn from."),
      "None.", "expected", "training#temperature"),
    E("kl-weight", "KL weight β", "0.04",
      ("Raise it", "The model stays near its SFT self: smaller gains, fewer surprises."),
      ("Lower it", "Free to chase the reward, including habits you didn't want, such as asking about everything."),
      "None. DAPO and GSPO set it to 0 whatever the page says.", "expected", "training#kl-weight"),
    E("clip", "Clip ε", "0.2",
      ("Raise or lower it", "Expect no change. The clip limits how far repeated updates on the same answers may go, and here each batch of answers is used for one update. In the first run nothing was clipped in any of the 30 steps."),
      ("When it would matter", "Only if the job reused each batch for several updates, which it doesn't do today."),
      "None.", "measured", "training#clip-epsilon", "training#clip-epsilon-high"),
    E("longest-answer", "Longest answer", "96 tokens",
      ("Raise it", "Only needed when the model reasons first: use 160 or more."),
      ("Lower it", "At 48, 17 of 800 right answers no longer fit. An answer that is cut off can't be read and scores as allow."),
      "Time grows only if answers actually get longer.", "measured", "training#longest-answer"),
    E("objective", "RL objective", "GRPO",
      ("Dr. GRPO", "Groups that almost agree count for less, and length no longer matters. A sensible choice for longer runs."),
      ("DAPO, GSPO or BNPO", "Built for long runs with long answers. Expect little difference with 25-token answers and 60 steps. DAPO and GSPO also drop the KL term, so the model is freer to drift."),
      "None.", "expected", "training#policy-optimisation"),
]

EVALUATION = [
    E("per-test-set", "Per test set", "200 actions",
      ("Raise it", "Narrower margins: about ±5 points on accuracy at 200, ±3.5 at 400. At 1,500 nothing is sampled away, so every run with the same policy and cleaning is tested on the same actions."),
      ("Lower it", "20 to 50 is only enough to see whether the run works."),
      "Every test after every stage grows with it: 1,500 means about 2.5 times as many answers as 200.", "calculated", "data#per-test-set"),
    E("baseline-test", "Test the untrained model too", "On",
      ("On", "The overview and compare pages can show what training added."),
      ("Off", "Those comparisons are empty. Fine for a repeat of a run whose baseline you already have."),
      f"Saves about {EST[QWEN05]['sft']['baseline']:.0f} minutes with the structured prompt on the 0.5B model.", "calculated", "training#test-the-untrained-model-too"),
    E("each-stage", "Test after every stage", "On",
      ("On", "You can tell which stage helped and which one hurt."),
      ("Off", "Only the final model is tested."),
      "About 4 minutes per stage with three test sets of 200 on the 0.5B model.", "calculated", "training#test-after-every-stage"),
    E("timed-calls", "Calls timed singly", "16",
      ("Raise it", "A steadier median time per check, and a 95th percentile that means something."),
      ("Set it to 0", "Time and cost per check fall back to batched figures, which looked two to four times faster than a live check in the first run."),
      "A few seconds per test set for a fine-tuned model. More for a reasoning baseline.", "measured", "training#calls-timed-singly"),
    E("gpu-price", "GPU $ per hour", "$0.35",
      ("Raise it", "Cost per 1,000 checks rises in proportion: the first run's $0.079 would be $0.157 at $0.70."),
      ("Lower it", "The same in reverse. No score changes, and nothing is charged."),
      "None.", "calculated", "training#gpu-per-hour"),
    E("time-limit", "Kaggle time limit", "180 minutes",
      ("Raise it", "Room for a bigger model or more steps. Unused minutes cost nothing."),
      ("Lower it", "Kaggle stops the notebook at the limit. Keep it at least 40% above the rough time on the launch card."),
      "Only the minutes actually used count against Kaggle's weekly GPU hours.", "calculated", "training#kaggle-time-limit"),
]

GROUPS = {"data": DATA, "policy": POLICY, "training": TRAINING, "preference": PREFERENCE, "rl": RL, "evaluation": EVALUATION}
LINKS = {cover: effect.id for group in GROUPS.values() for effect in group for cover in effect.covers}
