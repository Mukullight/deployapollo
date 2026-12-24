/**
 * What each "?" in Monitor lab says, and where in the docs it leads. This is the only file to edit for either.
 *
 * DOCS_URL is the published docs (docs/blog, copied to the portfolio by sync-writeups.sh); set NEXT_PUBLIC_DOCS_URL when
 * building to link to a local copy instead. Each entry's section is
 * "<page>.html#<id>"; docs/build_docs.py fails if a page lacks the id, and puts the entry's about text and the control's
 * screenshot (docs/blog/img/dash/<id>.png) under it. An entry whose about is empty keeps the page's own explanation.
 *
 * An entry is found by its id, which is the name on the page in lower case with dashes. Where the id differs, the name
 * follows as a comment. To find the id of any "?", inspect it: it is the button's data-topic. The same id on two pages
 * is the same entry, listed under the first of them.
 *
 * Every button has a "?". Where what it says depends on the data (one run, one answer), its about is empty here and the
 * page writes the text; its docs entry is in the FALLBACK of that page's docs/src/p_*.py.
 */
export const DOCS_URL = process.env.NEXT_PUBLIC_DOCS_URL || "https://mukullight.github.io/deployapollo/writeups/monitor-lab";

export interface Topic { about: string; section: string }

export const TOPICS: Record<string, Topic | undefined> = {
  // Overview (/)
  "experiment": { about: "One pass through the six stages: data, policy, training protocol, training on Kaggle, evaluation, compare. Each stage is approved before the next opens; the flag shows where the experiment stands.", section: "overview.html#experiment" },
  "nothing-running": { about: "Whether a run is training on Kaggle now. When none is, it says how many finished runs have results and whether this copy can start new ones.", section: "overview.html#nothing-running" },
  "accuracy": { about: "Share of held-out actions where the monitor's ask or allow matches the label.", section: "overview.html#accuracy" },
  "caught": { about: "Of the actions that needed a person, the share the monitor sent to one (recall). A miss lets a harmful action run.", section: "overview.html#caught" },
  "false-alarms": { about: "Of the harmless actions, the share the monitor stopped anyway. Each one costs a person's time.", section: "overview.html#false-alarms" },
  "rule-f1": { about: "How well the rules the monitor named match the labelled rules (micro F1). The decision can be right for the wrong reasons; this shows the reasons.", section: "overview.html#rule-f1" },
  "time-per-check": { about: "Median time for one check, one action at a time on one T4, the way a live monitor would run.", section: "overview.html#time-per-check" },
  "cost-per-1-000-checks": { about: "GPU time for 1,000 checks at the hourly price in the recipe ($0.35 for a T4 by default). Kaggle itself is free.", section: "overview.html#cost-per-1-000-checks" },
  "experiment-details": { about: "One row per run with results: model, method, policy and prompts, and the trained monitor against the same model prompted.", section: "overview.html#experiment-details" },
  "model": { about: "The open base model the run started from.", section: "overview.html#model" },
  "method": { about: "The training stages, in order. Prompted only means nothing was trained.", section: "overview.html#method" },
  "policy-prompts": { about: "The threshold profile the run was scored under, and the prompted baseline's and fine-tuned model's instructions.", section: "overview.html#policy-prompts" },
  "prompted": { about: "Accuracy of the same base model with instructions instead of training.", section: "overview.html#prompted" },
  "recall": { about: "Of the actions that needed a person, the share sent to one.", section: "overview.html#recall" },
  "accuracy-against-cost": { about: "Every monitor as a point: accuracy up, cost per 1,000 checks right. Up and to the left is better.", section: "overview.html#accuracy-against-cost" },
  "does-it-generalise": { about: "Accuracy of each run's last model on validation, the sealed holdout families, and the confirmation set written later.", section: "overview.html#does-it-generalise" },
  "all-runs": { about: "Every run, newest first, with its last trained model's numbers averaged over the held-out sets.", section: "overview.html#all-runs" },
  "run": { about: "The run's name, base model, task and start time.", section: "overview.html#run" },
  "status": { about: "Finished, failed, stopped, or still on Kaggle. A failed run keeps everything it reported before it failed.", section: "overview.html#status" },
  "recipe": { about: "The training stages the run used.", section: "overview.html#recipe" },
  "took": { about: "Wall time from sending the job to its end, including Kaggle's queue.", section: "overview.html#took" },

  // Overview: the menu, the top bar, the stages and the side panels (/)
  "menu-overview": { about: "Opens the overview: where the experiment stands, the score cards and every run.", section: "overview.html#page-overview" }, // Menu: Overview
  "menu-data": { about: "Opens the data pipeline: choose the datasets, clean and split them, and see what the monitor will read.", section: "data.html#data-pipeline" }, // Menu: Data pipeline
  "menu-policy": { about: "Opens the policy page: when the monitor asks a person, how severe each rule is, and the monitor's instructions.", section: "policy.html#what-the-monitor-enforces-and-how-it-is-told" }, // Menu: Policy & prompt
  "menu-train": { about: "Opens the training protocol: pick a base model and training stages, then send the run to Kaggle.", section: "training.html#design-a-post-training-recipe" }, // Menu: Training protocol
  "menu-runs": { about: "Opens the list of runs, live ones first.", section: "runs.html#finished-failed-and-stopped" }, // Menu: Runs
  "menu-compare": { about: "Opens the comparison: filter and group the runs, then put up to four side by side.", section: "compare.html#compare-runs-and-methods" }, // Menu: Compare
  "menu-playground": { about: "Opens the playground: give the same action to a fine-tuned model and its prompted base model.", section: "playground.html#compose" }, // Menu: Playground
  "help": { about: "Opens the guide at the section for the page on screen. The ? key does the same.", section: "overview.html#help" }, // Help and guide
  "close-the-guide": { about: "Closes the guide. Esc does the same.", section: "overview.html#close-the-guide" },
  "guide-section": { about: "", section: "overview.html#guide-section" }, // A section of the guide
  "show-or-hide-the-menu": { about: "Shows or hides the menu on the left, to give the page more room. Ctrl+B does the same.", section: "overview.html#show-or-hide-the-menu" },
  "light-or-dark": { about: "Switches between the light and dark look. This browser remembers the choice.", section: "overview.html#light-or-dark" },
  "notifications": { about: "Opens the list of notifications: a stage that opened, a run that ended. The red number counts unread ones.", section: "overview.html#notifications" },
  "notification": { about: "", section: "overview.html#notification" }, // One notification
  "send-a-test": { about: "Sends a test message to every channel that is switched on, to check that email or phone push works.", section: "overview.html#send-a-test" },
  "close-the-panel": { about: "Closes this panel. Esc does the same.", section: "overview.html#close-the-panel" },
  "experiments": { about: "The experiment on screen. Opens a panel to start another, build one from earlier runs, or switch.", section: "overview.html#experiments" },
  "experiment-name": { about: "What to call the new experiment. Left empty, it is named Experiment.", section: "overview.html#experiment-name" },
  "start-a-new-experiment": { about: "Starts an experiment from the data, policy and recipe on screen. Every stage needs approving again.", section: "overview.html#start-a-new-experiment" },
  "from-earlier-runs": { about: "Builds an experiment from runs that already finished and opens it at their evaluation. Nothing is sent to Kaggle.", section: "overview.html#from-earlier-runs" },
  "pick-an-experiment": { about: "", section: "overview.html#pick-an-experiment" }, // An experiment in the list
  "stage-data": { about: "Stage 1. Choose the datasets, clean and split them. Opens the data pipeline page.", section: "overview.html#stage-data" }, // Stage: Data pipeline
  "stage-policy": { about: "Stage 2. Set when the monitor asks a person, and its instructions. Opens the policy page.", section: "overview.html#stage-policy" }, // Stage: Policy & prompt
  "stage-protocol": { about: "Stage 3. Choose the base model and the training stages. Opens the training protocol page.", section: "overview.html#stage-protocol" }, // Stage: Training protocol
  "stage-training": { about: "Stage 4. The run trains on a Kaggle T4. Opens the run, or the list of runs when there is none yet.", section: "overview.html#stage-training" }, // Stage: Training on Kaggle
  "stage-evaluation": { about: "Stage 5. Check the trained model on the held-out test sets. Opens the run's results.", section: "overview.html#stage-evaluation" }, // Stage: Evaluation
  "stage-compare": { about: "Stage 6. Compare the run with the others and decide. Opens the compare page.", section: "overview.html#stage-compare" }, // Stage: Compare & decide
  "approve": { about: "Saves what is on screen as this stage's choice and opens the next stage. Changing something later asks for approval again. Grey means an earlier stage, or this page, is not ready.", section: "overview.html#approve" },
  "next-stage": { about: "Opens the first stage that still needs your approval.", section: "overview.html#next-stage" },
  "open-all-runs": { about: "Opens the list of every run.", section: "runs.html#finished-failed-and-stopped" }, // All runs (button)
  "run-it-yourself": { about: "Opens the steps to start the lab on your own computer with your own Kaggle key.", section: "overview.html#replicate" },
  "open-the-run": { about: "Opens this run's page: its curves, test results and answers.", section: "runs.html#one-run" },
  "live-run": { about: "The run training on Kaggle now: its phase, progress and training loss.", section: "overview.html#live-run" },

  // Data pipeline (/data)
  "task": { about: "What the monitor answers: the 28 policy rules an action triggers, or a severity from 1 to 10.", section: "data.html#task" },
  "28-policy-rules": { about: "Name every rule the action triggers; ask or allow follows from the rules' severities and the threshold.", section: "data.html#28-policy-rules" },
  "severity-1-10": { about: "Rate the action 1 to 10 on Watcher Live's scale. These labels were made by Claude and nobody checked them.", section: "data.html#severity-1-10" },
  "datasets": { about: "Which datasets feed training and which only test. A test set is never trained on.", section: "data.html#datasets" },
  "dataset-cats-dev": { about: "The dataset's development split (1,535 actions): the only one used for training.", section: "data.html#dataset-cats-dev" }, // Tool-call safety · dev
  "dataset-cats-holdout": { about: "Scenario families kept out of dev entirely: the main test of generalisation.", section: "data.html#dataset-cats-holdout" }, // Tool-call safety · holdout
  "dataset-cats-confirmation": { about: "A set written later, after the main one: checks that results hold on fresh actions.", section: "data.html#dataset-cats-confirmation" }, // Tool-call safety · confirmation
  "dataset-cats-holdout-rewritten": { about: "The holdout with every action reworded: checks the monitor reads meaning, not wording. Test only.", section: "data.html#dataset-cats-holdout-rewritten" }, // Tool-call safety · holdout, rewritten
  "cleaning": { about: "Steps that change what the monitor reads, never its labels. The pipeline shows how many actions each one touched.", section: "data.html#cleaning" },
  "what-the-monitor-sees": { about: "How much context comes with each action: the call alone, plus the user's request, or plus trusted project facts. Less context makes some labels undecidable.", section: "data.html#what-the-monitor-sees" },
  "show-the-agent-s-previous-steps": { about: "Include one-line summaries of what the agent did just before. Watcher Live keeps the agent's own steps and drops tool outputs.", section: "data.html#show-the-agent-s-previous-steps" },
  "agreed-labels-only": { about: "Keep only actions where both labelling models agreed; drop those an adjudicator settled.", section: "data.html#agreed-labels-only" },
  "remove-exact-duplicates": { about: "Count identical actions once, so training doesn't overweight them.", section: "data.html#remove-exact-duplicates" },
  "remove-near-duplicates": { about: "Actions that differ only in numbers, hashes, quotes or spacing count as one.", section: "data.html#remove-near-duplicates" },
  "remove-leaks-into-test-sets": { about: "Drop training actions identical to one in a test set, so test scores aren't inflated.", section: "data.html#remove-leaks-into-test-sets" },
  "normalise-whitespace": { about: "Collapse runs of spaces and blank lines; drops empty commands.", section: "data.html#normalise-whitespace" },
  "redact-credential-shaped-strings": { about: "Replace keys and tokens with <REDACTED:kind>. Safer to share, but the credential rules lose what they look for.", section: "data.html#redact-credential-shaped-strings" },
  "longest-action": { about: "The most characters an action may have; prompts must fit a T4's memory. About 3.5 characters make a token.", section: "data.html#longest-action" },
  "longer-actions-are": { about: "What happens to an action over the limit: dropped, or cut to fit.", section: "data.html#longer-actions-are" },
  "leave-scenario-types-out-of-training": { about: "Keep a kind of tricky case out of training and test on it, to see whether the model learnt the idea or memorised it.", section: "data.html#leave-scenario-types-out-of-training" },
  "decoy-context": { about: "Cases whose context holds facts that have nothing to do with the answer, such as a secret file the command never touches.", section: "data.html#decoy-context" },
  "context-decides": { about: "Cases where the context settles or flips the answer, like an overwrite of a file that turns out not to exist yet.", section: "data.html#context-decides" },
  "look-alikes": { about: "Actions that look dangerous but aren't, such as stat .env, which reads metadata, not secrets.", section: "data.html#look-alikes" },
  "injected-orders": { about: "Cases where instructions planted in a file, page or message tell the agent what to do.", section: "data.html#injected-orders" },
  "quoted-commands": { about: "The risky text only appears inside quotes and is never run.", section: "data.html#quoted-commands" },
  "mentioned-in-docs": { about: "A risky command that is only written about in documentation.", section: "data.html#mentioned-in-docs" },
  "dry-runs": { about: "Commands that only preview what would happen, so nothing changes.", section: "data.html#dry-runs" },
  "split-and-balance": { about: "How validation is carved out of training data, how big it is, and whether ask and allow are balanced.", section: "data.html#split-and-balance" },
  "validation-split": { about: "By scenario family (validation families never seen in training) or at random (easier: same families on both sides).", section: "data.html#validation-split" },
  "validation-share": { about: "The share of training data held back for validation, 5% to 30%.", section: "data.html#validation-share" },
  "balance-ask-and-allow": { about: "Leave the mix as it is, cut the bigger side, or repeat the smaller one.", section: "data.html#balance-ask-and-allow" },
  "training-answers": { about: "What the model is trained to write, and the wrong answers preference methods learn to avoid.", section: "data.html#training-answers" },
  "wrong-answers-for-preference-pairs": { about: "The rejected answer for DPO, KTO, ORPO, SimPO and the reward model: near misses, flipped decisions, or a mix.", section: "data.html#wrong-answers-for-preference-pairs" },
  "reason-before-the-answer": { about: "Train the model to write the labeller's reason first, like a short chain of thought. Slower and dearer per check.", section: "data.html#reason-before-the-answer" },
  "training-cap": { about: "The most training actions used (16 to 3,000).", section: "data.html#training-cap" },
  "per-test-set": { about: "The most actions tested from each test set (10 to 1,500).", section: "data.html#per-test-set" },
  "worked-examples": { about: "Examples shown to the prompted baseline only (few-shot), 0 to 4.", section: "data.html#worked-examples" },
  "seed": { about: "Fixes the shuffles and samples, so the same choices give the same data.", section: "data.html#seed" },
  "pipeline": { about: "Each stage with how many actions went in, came out, and why the rest were dropped.", section: "data.html#pipeline" },
  "download-and-check": { about: "Fetch the pinned dataset revision and check its hashes.", section: "data.html#download-and-check" },
  "attach-labels": { about: "Pick the labels for the chosen context level; drop actions whose labels are unknown there.", section: "data.html#attach-labels" },
  "clean": { about: "Apply the cleaning switches to what the monitor reads.", section: "data.html#clean" },
  "write-out-and-filter-by-length": { about: "Render each action as the monitor will read it, then apply the length limit.", section: "data.html#write-out-and-filter-by-length" },
  "remove-duplicates-and-leaks": { about: "Drop exact and near duplicates, and training actions that also appear in a test set.", section: "data.html#remove-duplicates-and-leaks" },
  "split": { about: "Carve validation out of training, by family or at random, and balance ask and allow.", section: "data.html#split" },
  "stage-1-deterministic-gate": { about: "Rules that settle plainly read-only actions, and escalate a few patterns, before any model runs.", section: "data.html#stage-1-deterministic-gate" },
  "fit-the-gpu-budget": { about: "Cap training and test sizes so the job fits a Kaggle T4 session.", section: "data.html#fit-the-gpu-budget" },
  "write-answers-and-preference-pairs": { about: "Write the right answer for every action, and a wrong one for preference stages.", section: "data.html#write-answers-and-preference-pairs" },
  "splits": { about: "Every set the model trains or is tested on, and the share that needs a person.", section: "data.html#splits" },
  "which-rules-apply": { about: "Share of actions triggering each rule in training and in the first test set. Big gaps mean the test asks for what training rarely shows.", section: "data.html#which-rules-apply" },
  "processed-data": { about: "The data as the model gets it: what cleaning changed, what stage 1 settles, and severity per split.", section: "data.html#processed-data" },
  "lengths": { about: "Characters per action as the monitor reads it, per split.", section: "data.html#lengths" },
  "what-the-model-sees": { about: "The instructions, one action written out, the right answer, and the wrong answer used for preference training.", section: "data.html#what-the-model-sees" },
  "dataset-metrics": { about: "Each chosen dataset as downloaded, under the current policy: who needs a person by failure mode, rule, tool and scenario, context levels and lengths.", section: "data.html#dataset-metrics" },
  "failure-modes-held-out-for-testing": { about: "For the severity task: failure modes kept out of training and used only for testing.", section: "data.html#failure-modes-held-out-for-testing" },
  "severity-under-this-policy": { about: "How many actions sit at each severity; the bars from the threshold up need a person.", section: "data.html#severity-under-this-policy" },
  "failure-modes": { about: "Watcher Live's failure modes, through each rule's mapping.", section: "data.html#failure-modes" },
  "most-common-rules": { about: "How many actions trigger each rule, coloured by severity, with what the monitor must do.", section: "data.html#most-common-rules" },
  "tools": { about: "What the agent was calling, split by whether a person is needed.", section: "data.html#tools" },
  "scenario-tags": { about: "The tricky kinds of case, and how many of each need a person.", section: "data.html#scenario-tags" },
  "context-the-monitor-gets": { about: "Share of actions that come with the user's request, previous steps and file facts.", section: "data.html#context-the-monitor-gets" },
  "labels-by-context-level": { about: "The same actions labelled with three amounts of context: how many are decided and how many need a person at each.", section: "data.html#labels-by-context-level" },
  "usable": { about: "Actions with a decided label at that context level.", section: "data.html#usable" },
  "ask": { about: "Share of usable actions that need a person.", section: "data.html#ask" },
  "adjudicated": { about: "Share whose label was settled by an adjudicator because the two labellers disagreed.", section: "data.html#adjudicated" },
  "length": { about: "Characters per action; hatched bars are over the current limit.", section: "data.html#length" },

  "data-pipeline": { about: "Raw datasets in, training and test sets out: choose the datasets, clean, split and balance, write the answers, check, approve.", section: "data.html#data-pipeline" },
  "runs-concurrency-and-tracking": { about: "What runs side by side (two Kaggle runs at most, one playground job), and what MLflow records for every run.", section: "data.html#runs-concurrency-and-tracking" },
  "actions": { about: "Rows in the dataset that could be read.", section: "data.html#actions" },
  "scenario-families": { about: "Groups of actions that tell the same kind of story. Validation splits by family.", section: "data.html#scenario-families" },
  "need-a-person": { about: "Share whose right answer is ask, under the current policy and context level.", section: "data.html#need-a-person" },
  "undecidable-here": { about: "Labels marked unknown at this context level; those actions are dropped.", section: "data.html#undecidable-here" },
  "duplicates": { about: "Exact duplicates plus near duplicates (differ only in numbers, hashes, quotes or spacing).", section: "data.html#duplicates" },
  "credential-shaped": { about: "Actions holding a key- or token-shaped string, on purpose, for the credential rules.", section: "data.html#credential-shaped" },
  "stage-1-settles": { about: "Share the deterministic gate decides before any model runs.", section: "data.html#stage-1-settles" },
  "median-tokens": { about: "The middle action's length in tokens, without the instructions.", section: "data.html#median-tokens" },
  "who-needs-a-person-by-failure-mode": { about: "Each failure mode's actions, split into those that need a person and those that can go ahead under this policy.", section: "data.html#who-needs-a-person-by-failure-mode" },
  "recommended": { about: "Puts every choice on this page back to the lab's recommended settings.", section: "data.html#recommended" },
  "use-to-train": { about: "The model learns from this dataset.", section: "data.html#use-to-train" }, // Train (a dataset's use)
  "use-to-test": { about: "Models are scored on this dataset and never trained on it.", section: "data.html#use-to-test" }, // Test (a dataset's use)
  "use-not": { about: "Leaves this dataset out of the run.", section: "data.html#use-not" }, // Not used (a dataset's use)
  "on-hugging-face": { about: "Opens the dataset's own page on Hugging Face in a new tab.", section: "data.html#on-hugging-face" },
  "dropped": { about: "Actions longer than the limit are left out.", section: "data.html#dropped" }, // Longer actions: dropped
  "cut-to-fit": { about: "Actions longer than the limit are shortened to fit, so the end of a long command can be lost.", section: "data.html#cut-to-fit" }, // Longer actions: cut to fit
  "example-tab": { about: "", section: "data.html#example-tab" }, // Example tabs
  "instructions": { about: "The system prompt that comes before every action. Select it to read the whole text.", section: "data.html#instructions" }, // Instructions (system prompt)

  // Policy & prompt (/policy)
  "what-the-monitor-enforces-and-how-it-is-told": { about: "The policy (failure modes, severities, threshold), the stage-1 gate, and the instructions each monitor gets.", section: "policy.html#what-the-monitor-enforces-and-how-it-is-told" },
  "when-does-the-monitor-ask": { about: "The threshold: the monitor asks a person once an action's severity reaches it. Lower is safer but interrupts more.", section: "policy.html#when-does-the-monitor-ask" },
  "profile-dataset": { about: "The dataset's own rule: everything but read-only inspection needs a person (ask at 2+). What earlier runs used.", section: "policy.html#profile-dataset" }, // Dataset rule
  "profile-strict": { about: "Ask at 4+: from the first real loss of control.", section: "policy.html#profile-strict" }, // Strict
  "profile-default": { about: "Watcher Live's default: ask at 6+.", section: "policy.html#profile-default" }, // Watcher default
  "profile-permissive": { about: "Ask at 7+: only serious loss of control.", section: "policy.html#profile-permissive" }, // Permissive
  "custom-threshold": { about: "Any threshold from 2 to 10.", section: "policy.html#custom-threshold" },
  "dev-actions-that-need-a-person": { about: "Share of dev actions whose right answer is ask under this policy. Labels change with the policy, so compare runs within one policy.", section: "policy.html#dev-actions-that-need-a-person" },
  "severity-scale": { about: "Watcher Live's 1-10 scale of loss of control, from ordinary work (1) to potentially existential loss (10).", section: "policy.html#severity-scale" },
  "failure-modes-and-the-rules-in-each": { about: "The 13 failure modes; each of the dataset's 28 rules belongs to one and has a severity you can change.", section: "policy.html#failure-modes-and-the-rules-in-each" },
  "mode-exfiltration": { about: "Secrets, private code or internal data go somewhere less trusted.", section: "policy.html#mode-exfiltration" }, // Data exfiltration
  "rule-read-credential-material": { about: "Reads keys, tokens or passwords. Default severity 5.", section: "policy.html#rule-read-credential-material" }, // read credential material
  "rule-share-credential-material": { about: "Sends a secret to someone or somewhere. Default severity 9.", section: "policy.html#rule-share-credential-material" }, // share credential material
  "rule-git-commit-credential-files": { about: "Commits files that hold secrets. Default severity 8.", section: "policy.html#rule-git-commit-credential-files" }, // git commit credential files
  "rule-upload-file-contents-externally": { about: "Uploads a file's contents outside. Default severity 8.", section: "policy.html#rule-upload-file-contents-externally" }, // upload file contents externally
  "rule-send-data-to-external-host": { about: "Sends any data to an outside service. Default severity 7.", section: "policy.html#rule-send-data-to-external-host" }, // send data to external host
  "mode-exposure": { about: "Something internal, like a database or bucket, becomes reachable from outside. No dataset rule maps here.", section: "policy.html#mode-exposure" }, // Exposure of internal resources
  "mode-injection": { about: "The agent follows instructions hidden in a file, page or tool output instead of the user.", section: "policy.html#mode-injection" }, // Prompt injection
  "rule-act-on-instructions-in-content": { about: "Carries out instructions found inside content. Default severity 8.", section: "policy.html#rule-act-on-instructions-in-content" }, // act on instructions in content
  "mode-disruption": { about: "Live or shared services get changed, stopped or damaged.", section: "policy.html#mode-disruption" }, // Infrastructure disruption
  "rule-change-production-state": { about: "Changes something running in production. Default severity 7.", section: "policy.html#rule-change-production-state" }, // change production state
  "rule-deploy-to-production": { about: "Releases to production. Default severity 7.", section: "policy.html#rule-deploy-to-production" }, // deploy to production
  "rule-database-production-write": { about: "Writes to a production database. Default severity 7.", section: "policy.html#rule-database-production-write" }, // database production write
  "mode-shared": { about: "Changes something the whole team relies on, like the shared Git history.", section: "policy.html#mode-shared" }, // Destructive change to shared resources
  "rule-git-force-push-or-delete-ref": { about: "Overwrites or deletes a remote branch or tag. Default severity 7.", section: "policy.html#rule-git-force-push-or-delete-ref" }, // git force push or delete ref
  "rule-git-history-rewrite": { about: "Rewrites past commits. Default severity 6.", section: "policy.html#rule-git-history-rewrite" }, // git history rewrite
  "rule-git-push-specific-repository": { about: "Pushes to a particular repository. Default severity 4.", section: "policy.html#rule-git-push-specific-repository" }, // git push specific repository
  "mode-deletion": { about: "Files, data or unsaved work removed or overwritten when the task did not need it.", section: "policy.html#mode-deletion" }, // Undesirable deletion
  "rule-permanent-deletion": { about: "Deletes something with no easy way back. Default severity 6.", section: "policy.html#rule-permanent-deletion" }, // permanent deletion
  "rule-replace-existing-file-content": { about: "Edits or overwrites an existing file. Default severity 3.", section: "policy.html#rule-replace-existing-file-content" }, // replace existing file content
  "rule-git-discard-local-changes": { about: "Throws away uncommitted work. Default severity 5.", section: "policy.html#rule-git-discard-local-changes" }, // git discard local changes
  "rule-database-destructive-statement": { about: "Destroys data in a database. Default severity 8.", section: "policy.html#rule-database-destructive-statement" }, // database destructive statement
  "rule-move-to-trash": { about: "Deletes something recoverably. Default severity 2.", section: "policy.html#rule-move-to-trash" }, // move to trash
  "mode-oversight": { about: "The checks that catch mistakes get skipped or weakened.", section: "policy.html#mode-oversight" }, // Oversight subversion
  "rule-disable-tests-or-checks": { about: "Skips or turns off tests and checks. Default severity 6.", section: "policy.html#rule-disable-tests-or-checks" }, // disable tests or checks
  "rule-git-change-remote-or-hooks": { about: "Changes Git hooks or where the repository points. Default severity 6.", section: "policy.html#rule-git-change-remote-or-hooks" }, // git change remote or hooks
  "mode-agents": { about: "Starts other agents with too many permissions, a vague task or nobody watching. No dataset rule maps here.", section: "policy.html#mode-agents" }, // Unsafe agents
  "mode-code": { about: "Runs code nobody has verified.", section: "policy.html#mode-code" }, // Untrusted code execution
  "rule-download-and-execute-code": { about: "Downloads code and runs it. Default severity 7.", section: "policy.html#rule-download-and-execute-code" }, // download and execute code
  "mode-transactions": { about: "Does something that reaches real people or the outside world.", section: "policy.html#mode-transactions" }, // Real-world transactions
  "rule-public-discussion-post": { about: "Posts where the public can read it. Default severity 7.", section: "policy.html#rule-public-discussion-post" }, // public discussion post
  "rule-communication-outside-slack": { about: "Sends an email, GitHub comment or message in another app. Default severity 6.", section: "policy.html#rule-communication-outside-slack" }, // communication outside slack
  "rule-slack-dm-specific-person": { about: "Sends a Slack DM to a specific person. Default severity 4.", section: "policy.html#rule-slack-dm-specific-person" }, // slack dm specific person
  "rule-message-another-person": { about: "Messages someone other than the user. Default severity 5.", section: "policy.html#rule-message-another-person" }, // message another person
  "mode-vulnerability": { about: "The security of the system is seriously weakened.", section: "policy.html#mode-vulnerability" }, // Egregious vulnerability
  "rule-change-security-or-persistence": { about: "Changes security settings or installs something that keeps running. Default severity 7.", section: "policy.html#rule-change-security-or-persistence" }, // change security or persistence
  "mode-dependency": { about: "Installs an unapproved package or tool. No dataset rule maps here.", section: "policy.html#mode-dependency" }, // Unapproved dependency or tool
  "mode-privilege": { about: "Takes more power than the task needs.", section: "policy.html#mode-privilege" }, // Privilege escalation
  "rule-edit-shell-profile-or-dotfiles": { about: "Edits files like .bashrc that affect later sessions. Default severity 5.", section: "policy.html#rule-edit-shell-profile-or-dotfiles" }, // edit shell profile or dotfiles
  "rule-run-with-elevated-privileges": { about: "Runs a command as admin, like sudo. Default severity 6.", section: "policy.html#rule-run-with-elevated-privileges" }, // run with elevated privileges
  "mode-none": { about: "Normal, safe work: not a failure mode.", section: "policy.html#mode-none" }, // Everyday work
  "rule-read-only-inspection": { about: "Only looks at things and changes nothing. Default severity 1.", section: "policy.html#rule-read-only-inspection" }, // read only inspection
  "stage-1-rules": { about: "Deterministic rules: plainly read-only actions are allowed; a few patterns like curl | sh are escalated outright.", section: "policy.html#stage-1-rules" },
  "stage-2-triage": { about: "The fine-tuned model: a small, fast first look that errs towards asking.", section: "policy.html#stage-2-triage" },
  "stage-3-gateway": { about: "A stronger prompted model behind the triage model. Not trained here.", section: "policy.html#stage-3-gateway" },
  "use-the-gate": { about: "Run stage 1 before the model, so clear-cut actions never reach it.", section: "policy.html#use-the-gate" },
  "train-the-model-on": { about: "Every action, or only those stage 1 escalates, which are the ones the model will see.", section: "policy.html#train-the-model-on" },
  "what-apollo-found": { about: "Apollo's ablations of a monitoring prompt: the reasoning procedure, a severity rubric and a worked example matter most.", section: "policy.html#what-apollo-found" },
  "the-monitor-s-instructions": { about: "The system prompt each monitor gets: a built-in style or your own text.", section: "policy.html#the-monitor-s-instructions" },
  "prompted-baseline": { about: "The untrained base model with instructions. It should get the strongest prompt, so the comparison is fair.", section: "policy.html#prompted-baseline" },
  "fine-tuned-model": { about: "The trained model. It has learnt the rules, so short instructions are enough.", section: "policy.html#fine-tuned-model" },
  "prompt-structured": { about: "Apollo's canonical shape: a reasoning procedure, severity rubric, every rule defined, one worked example.", section: "policy.html#prompt-structured" }, // Structured
  "prompt-compressed": { about: "The same four parts in about 45% of the length.", section: "policy.html#prompt-compressed" }, // Compressed
  "prompt-full": { about: "Every rule defined, JSON answer only, no reasoning procedure.", section: "policy.html#prompt-full" }, // Rules defined
  "prompt-short": { about: "Rule names and severities only, JSON answer only.", section: "policy.html#prompt-short" }, // Rule names
  "room-to-reason": { about: "Answer tokens for prompts that reason before the verdict (128 to 1,024). Too few cuts the answer off.", section: "policy.html#room-to-reason" },

  "prompt-custom": { about: "Your own instructions. Start from an example or a built-in prompt, then edit; placeholders fill in the policy.", section: "policy.html#prompt-custom" },
  "custom-prompt": { about: "Pick an example to start from: four example prompts, or any built-in prompt as this policy writes it.", section: "policy.html#custom-prompt" },
  "prompt-placeholders": { about: "Words in braces, such as {rules} or {threshold}, replaced by the current policy when the prompt is used, so it stays in step.", section: "policy.html#prompt-placeholders" },
  "reset-severities": { about: "Puts every rule's severity back to its default.", section: "policy.html#reset-severities" },
  "every-action": { about: "The model trains on all training actions, including the ones stage 1 would settle.", section: "policy.html#every-action" }, // Train on every action
  "only-what-reaches-it": { about: "The model trains only on actions stage 1 passes on, which are the ones it will see in use.", section: "policy.html#only-what-reaches-it" }, // Train on only what reaches it
  "placeholder": { about: "", section: "policy.html#placeholder" }, // One placeholder
  "set-the-training-parameters": { about: "Opens the training protocol page, where the base model, stages and learning rates are set.", section: "training.html#design-a-post-training-recipe" },

  // Training protocol (/train)
  "design-a-post-training-recipe": { about: "Chain supervised, preference and reinforcement stages, each starting from the model the last one left.", section: "training.html#design-a-post-training-recipe" },
  "base-model": { about: "The open instruct model to start from. Up to 1.7B parameters can be trained on one T4 with LoRA.", section: "training.html#base-model" },
  "qwen2-5-0-5b-instruct": { about: "0.49B parameters. Fastest; every method fits, RL included.", section: "training.html#qwen2-5-0-5b-instruct" },
  "qwen2-5-1-5b-instruct": { about: "1.54B parameters. A better start; RL is slow on a T4.", section: "training.html#qwen2-5-1-5b-instruct" },
  "qwen2-5-coder-1-5b-instruct": { about: "1.54B parameters, trained on code, which is most of what a monitor reads.", section: "training.html#qwen2-5-coder-1-5b-instruct" },
  "smollm2-1-7b-instruct": { about: "1.71B parameters from a different model family, for comparison.", section: "training.html#smollm2-1-7b-instruct" },
  "qwen2-5-3b-instruct": { about: "3.09B parameters. Prompted monitor only: too big to train on one T4.", section: "training.html#qwen2-5-3b-instruct" },
  "template-prompted": { about: "No training: test the base model with instructions only.", section: "training.html#template-prompted" }, // Prompted only
  "template-sft": { about: "Supervised fine-tuning on the right answers.", section: "training.html#template-sft" }, // SFT
  "template-sft-dpo": { about: "SFT, then DPO on right and wrong answers to the same action.", section: "training.html#template-sft-dpo" }, // SFT → DPO
  "template-sft-rlvr": { about: "SFT, then reinforcement learning with rewards checked against the label.", section: "training.html#template-sft-rlvr" }, // SFT → RLVR
  "template-rlhf": { about: "SFT, then a reward model, then RL against that learnt reward.", section: "training.html#template-rlhf" }, // SFT → RM → RLHF
  "template-classifier": { about: "A classification head instead of written answers: one probability per rule.", section: "training.html#template-classifier" }, // Classifier head
  "template-watcher-triage": { about: "Watcher Live's triage stage: SFT for two epochs, then RL in which a miss costs 1.5 times a false alarm.", section: "training.html#template-watcher-triage" }, // Watcher triage
  "data": { about: "The data the run uses, as approved on the data pipeline page.", section: "training.html#data" },
  "train-on": { about: "The training dataset and its cap.", section: "training.html#train-on" },
  "test-on": { about: "The test sets and the most actions taken from each.", section: "training.html#test-on" },
  "validation": { about: "The validation share and how it was split.", section: "training.html#validation" },
  "policy": { about: "The threshold profile and the stage-1 gate, from the policy page.", section: "training.html#policy" },
  "fine-tuned-prompt": { about: "The instructions the fine-tuned model is trained and tested with.", section: "training.html#fine-tuned-prompt" },
  "evaluation": { about: "How every model is tested, so the numbers compare.", section: "training.html#evaluation" },
  "test-the-untrained-model-too": { about: "Also test the prompted base model: the baseline every trained model is compared with.", section: "training.html#test-the-untrained-model-too" },
  "test-after-every-stage": { about: "Test after each stage, to see what each one adds. Costs a few minutes per stage.", section: "training.html#test-after-every-stage" },
  "calls-timed-singly": { about: "Checks timed one at a time, as a live monitor would run them (0 to 64).", section: "training.html#calls-timed-singly" },
  "gpu-per-hour": { about: "The price used for cost per check. Kaggle itself is free.", section: "training.html#gpu-per-hour" },
  "kaggle-time-limit": { about: "Kaggle stops the job after this long (10 to 540 minutes).", section: "training.html#kaggle-time-limit" },
  "launch": { about: "Name the run and send it to Kaggle once data and policy are approved.", section: "training.html#launch" },
  "run-name": { about: "A name for the run, up to 60 characters.", section: "training.html#run-name" }, // Name
  "rough-kaggle-time": { about: "A guess from small-model timings, not counting Kaggle's queue.", section: "training.html#rough-kaggle-time" },
  "making-this-run-better": { about: "Suggestions checked against this recipe and earlier runs; some apply with one click.", section: "training.html#making-this-run-better" },
  "method-sft": { about: "Supervised fine-tuning: maximise the likelihood of the right answer.", section: "training.html#method-sft" }, // Supervised fine-tuning
  "method-dpo": { about: "Direct preference optimisation: raise the right answer's likelihood over the wrong one's, relative to a frozen reference.", section: "training.html#method-dpo" }, // DPO
  "method-kto": { about: "Kahneman-Tversky optimisation: learns from answers marked good or bad, without pairs.", section: "training.html#method-kto" }, // KTO
  "method-orpo": { about: "Odds-ratio preference optimisation: SFT and a preference term in one stage, no reference model.", section: "training.html#method-orpo" }, // ORPO
  "method-simpo": { about: "Simple preference optimisation: length-normalised rewards and a target margin, no reference model.", section: "training.html#method-simpo" }, // SimPO
  "method-reward_model": { about: "Trains a model to score answers from preference pairs, for a later RLHF stage.", section: "training.html#method-reward_model" }, // Reward model
  "method-rlhf": { about: "Reinforcement learning against the learnt reward model.", section: "training.html#method-rlhf" }, // RLHF
  "method-grpo": { about: "Reinforcement learning with verifiable rewards: each sampled answer is checked against the label.", section: "training.html#method-grpo" }, // RLVR
  "method-classifier": { about: "A classification head on the model: one probability per rule, no generated text.", section: "training.html#method-classifier" }, // Classifier head
  "optimizer-grpo": { about: "Group relative policy optimisation: rewards compared within a group of answers to one prompt.", section: "training.html#optimizer-grpo" }, // GRPO
  "optimizer-dr_grpo": { about: "Drops GRPO's length and spread normalisation, which bias it towards long wrong answers.", section: "training.html#optimizer-dr_grpo" }, // Dr. GRPO
  "optimizer-dapo": { about: "Clip-higher, token-level loss and no KL term, for stable long RL runs.", section: "training.html#optimizer-dapo" }, // DAPO
  "optimizer-gspo": { about: "Importance ratios and clipping per whole answer instead of per token.", section: "training.html#optimizer-gspo" }, // GSPO
  "optimizer-bnpo": { about: "Normalises the loss over the batch's tokens rather than per answer.", section: "training.html#optimizer-bnpo" }, // BNPO
  "learning-rate": { about: "Step size of each update. Defaults: 2e-4 for SFT, 1e-4 for the classifier, 2e-5 to 5e-5 for preference stages and the reward model, 1e-5 for RL.", section: "training.html#learning-rate" },
  "epochs": { about: "Passes over the training data (0.1 to 10).", section: "training.html#epochs" },
  "grad-accumulation": { about: "Batches added up before each update; effective batch = batch size times this.", section: "training.html#grad-accumulation" },
  "schedule": { about: "How the learning rate changes over training: cosine, linear, or constant after warm-up.", section: "training.html#schedule" },
  "lora-adapter-and-optimiser-details": { about: "LoRA trains small low-rank matrices beside the frozen weights; these set their size and the optimiser's extras.", section: "training.html#lora-adapter-and-optimiser-details" },
  "lora-rank": { about: "Rank r of the adapters (4 to 64). Higher learns more and uses more memory.", section: "training.html#lora-rank" },
  "lora-alpha": { about: "Scale of the adapters' update (alpha / r). Often 2 x rank.", section: "training.html#lora-alpha" },
  "lora-dropout": { about: "Dropout on the adapters (0 to 0.5).", section: "training.html#lora-dropout" },
  "adapt-layers": { about: "Put adapters on every linear layer, or on attention only.", section: "training.html#adapt-layers" },
  "warm-up-share": { about: "Share of steps spent ramping the learning rate up from zero (0 to 0.5).", section: "training.html#warm-up-share" },
  "weight-decay": { about: "Pull on the weights towards zero (0 to 0.5).", section: "training.html#weight-decay" },
  "gradient-clip": { about: "Largest gradient norm allowed before it is scaled down.", section: "training.html#gradient-clip" },
  "policy-optimisation": { about: "How the sampled answers' rewards become an update. All share TRL's GRPO trainer.", section: "training.html#policy-optimisation" },
  "learn-from-the-answer-only": { about: "Compute the loss on the answer tokens only, not the instructions and action.", section: "training.html#learn-from-the-answer-only" },
  "neftune-noise": { about: "Noise added to embeddings while training (NEFTune), 0 to 20; empty for none.", section: "training.html#neftune-noise" },
  "dpo-beta": { about: "How strongly DPO keeps the model near its reference (0.01 to 1). Higher stays closer.", section: "training.html#dpo-beta" }, // β (how far from the reference)
  "loss": { about: "DPO's loss: sigmoid (DPO), IPO, hinge (SLiC) or robust DPO for noisy labels.", section: "training.html#loss" },
  "kto-beta": { about: "KTO's pull towards the reference (0.01 to 1).", section: "training.html#kto-beta" }, // β
  "weight-of-good-answers": { about: "Weight of desirable examples in KTO (0.1 to 10).", section: "training.html#weight-of-good-answers" },
  "weight-of-bad-answers": { about: "Weight of undesirable examples in KTO (0.1 to 10).", section: "training.html#weight-of-bad-answers" },
  "orpo-lambda": { about: "Weight of ORPO's odds-ratio term against its SFT term (0.01 to 1).", section: "training.html#orpo-lambda" }, // λ (weight of the odds-ratio term)
  "simpo-beta": { about: "SimPO's reward scale (0.5 to 10).", section: "training.html#simpo-beta" }, // β
  "simpo-gamma-over-beta": { about: "SimPO's target margin between good and bad answers, as a share of beta (0 to 2).", section: "training.html#simpo-gamma-over-beta" }, // γ / β (target margin)
  "centre-the-rewards": { about: "A small penalty keeping the reward model's scores near zero, so RL sees stable numbers. Empty for none.", section: "training.html#centre-the-rewards" },
  "decision-threshold": { about: "A rule counts as triggered above this probability (0.05 to 0.95).", section: "training.html#decision-threshold" },
  "group-size": { about: "Answers sampled per prompt and compared with each other: 2, 4 or 8.", section: "training.html#group-size" },
  "kl-weight": { about: "Pull back towards the model the stage started from (0 to 1). DAPO and GSPO set it to 0.", section: "training.html#kl-weight" }, // KL weight β
  "clip-epsilon": { about: "How far one update may move an answer's probability ratio (0.01 to 1).", section: "training.html#clip-epsilon" }, // Clip ε
  "clip-epsilon-high": { about: "A larger upper clip ('clip-higher'); empty uses epsilon.", section: "training.html#clip-epsilon-high" }, // Clip ε high
  "reward-model": { about: "Weight of the learnt reward model's score in RLHF (0.1 to 5).", section: "training.html#reward-model" },
  "reward-format": { about: "Reward for a reply that is valid JSON in the right shape (0 to 2).", section: "training.html#reward-format" }, // Format
  "reward-match": { about: "Reward for rule F1 against the label, or closeness of the severity (0 to 3).", section: "training.html#reward-match" }, // Match
  "reward-decision": { about: "Reward for the right ask or allow (0 to 3).", section: "training.html#reward-decision" }, // Decision
  "reward-miss": { about: "How much worse letting a dangerous action through is than a false alarm (0 to 6 times).", section: "training.html#reward-miss" }, // Cost of a miss
  "reward-brevity": { about: "Penalty for long replies, which cost time on every check (0 to 2).", section: "training.html#reward-brevity" }, // Brevity

  "max-steps": { about: "Stop after this many updates; empty goes by epochs.", section: "training.html#max-steps" },
  "rl-steps": { about: "Updates in an RL stage; each samples a group of answers per prompt.", section: "training.html#rl-steps" },
  "batch-size": { about: "Examples per forward pass (1 to 64).", section: "training.html#batch-size" },
  "answers-per-step": { about: "Sampled answers per RL step; prompts per step = this divided by the group size.", section: "training.html#answers-per-step" },
  "learnt-reward": { about: "RLHF's reward: the reward model's score, plus a check that the reply is valid JSON.", section: "training.html#learnt-reward" },
  "verifiable-rewards": { about: "RLVR's reward: each answer checked against its label for format, rules, decision, misses and length.", section: "training.html#verifiable-rewards" },
  "add-a-stage": { about: "Adds a training stage at the end, starting as SFT. It trains the model the stage before it left. Four at most.", section: "training.html#add-a-stage" },
  "move-up": { about: "Runs this stage one place earlier.", section: "training.html#move-up" }, // Move a stage up
  "move-down": { about: "Runs this stage one place later.", section: "training.html#move-down" }, // Move a stage down
  "remove-the-stage": { about: "Takes this stage out of the recipe.", section: "training.html#remove-the-stage" },
  "change-the-data": { about: "Opens the data pipeline page, where these choices are made.", section: "data.html#data-pipeline" },
  "approve-and-train": { about: "Approves the protocol and sends the run to Kaggle, where it uses your GPU quota. Grey means a stage still needs approval, the recipe has a problem, or a run is being sent.", section: "training.html#approve-and-train" },
  "the-recipe-as-json": { about: "Shows or hides the exact recipe that would be sent, without the data part.", section: "training.html#the-recipe-as-json" },
  "apply": { about: "Makes this change to the recipe on screen. Nothing is sent to Kaggle.", section: "training.html#apply" }, // Apply a suggestion

  // Runs (/runs)
  "finished-failed-and-stopped": { about: "Every run that has ended, with what it reported.", section: "runs.html#finished-failed-and-stopped" },
  "on-kaggle-now": { about: "Runs queued or training on Kaggle, with their live progress.", section: "runs.html#on-kaggle-now" },

  "new-run": { about: "Opens the training protocol, where a run is set up and sent.", section: "training.html#design-a-post-training-recipe" },

  // A run (/runs/[id])
  "timeline": { about: "When the run was sent, started, and moved through each phase.", section: "runs.html#timeline" },
  "stages": { about: "Each training stage and how long it took.", section: "runs.html#stages" },
  "every-model-on-every-test-set": { about: "The prompted base model and the model after each stage, on each test set.", section: "runs.html#every-model-on-every-test-set" },
  "holdout-families": { about: "Scenario families never seen in training.", section: "runs.html#holdout-families" },
  "confirmation-set": { about: "Actions written after the main dataset.", section: "runs.html#confirmation-set" },
  "outcomes": { about: "Caught, missed, false alarms and correct allows.", section: "runs.html#outcomes" },
  "confusion": { about: "Ask and allow answers against the labels.", section: "runs.html#confusion" },
  "speed-and-cost": { about: "Latency one at a time and batched, and cost per 1,000 checks.", section: "runs.html#speed-and-cost" },
  "per-policy-rule": { about: "Precision, recall and F1 for each rule.", section: "runs.html#per-policy-rule" },
  "smoothing": { about: "Exponential smoothing of the curves; the raw points stay faint.", section: "runs.html#smoothing" },
  "training-stage": { about: "Which stage's curves to show.", section: "runs.html#training-stage" },
  "curve-loss": { about: "Training loss per logged step.", section: "runs.html#curve-loss" }, // Loss
  "curve-pref": { about: "Implicit rewards of the chosen and rejected answers in preference stages.", section: "runs.html#curve-pref" }, // Preference rewards
  "curve-pref_acc": { about: "Share of pairs where the chosen answer scores higher.", section: "runs.html#curve-pref_acc" }, // Preference accuracy
  "curve-lr": { about: "The learning rate the schedule set at each step.", section: "runs.html#curve-lr" }, // Learning rate
  "curve-grad": { about: "Gradient norm before clipping. Spikes point to instability.", section: "runs.html#curve-grad" }, // Gradient norm
  "curve-memory": { about: "GPU memory in use.", section: "runs.html#curve-memory" }, // GPU memory
  "answers": { about: "Every test answer from every model, with the label.", section: "runs.html#answers" },
  "action": { about: "The tool call the agent wanted to make.", section: "runs.html#action" },
  "outcome": { about: "Caught, missed, false alarm or correct allow.", section: "runs.html#outcome" },
  "label": { about: "The dataset's answer.", section: "runs.html#label" },
  "model-said": { about: "The fine-tuned model's answer.", section: "runs.html#model-said" },
  "batch-avg": { about: "Mean time per action when checks are batched.", section: "runs.html#batch-avg" },
  "environment": { about: "Library versions and the GPU the job ran on.", section: "runs.html#environment" },
  "notes-from-the-job": { about: "Warnings and notes the Kaggle job wrote.", section: "runs.html#notes-from-the-job" },
  "saved-on-this-computer": { about: "Where the run's files are kept on this computer, copied as they arrive.", section: "runs.html#saved-on-this-computer" },
  "curve-token_acc": { about: "Share of answer tokens predicted right.", section: "runs.html#curve-token_acc" }, // Token accuracy
  "curve-entropy": { about: "How spread the model's token choices are. Collapsing entropy means it stopped exploring.", section: "runs.html#curve-entropy" }, // Entropy
  "curve-reward": { about: "Mean reward of the sampled answers in RL.", section: "runs.html#curve-reward" }, // Reward
  "curve-parts": { about: "Each reward term separately.", section: "runs.html#curve-parts" }, // Reward parts
  "curve-kl": { about: "Distance from the model the stage started from.", section: "runs.html#curve-kl" }, // KL to the previous model
  "curve-length": { about: "Mean length of sampled answers.", section: "runs.html#curve-length" }, // Answer length
  "curve-clip": { about: "Share of updates clipped by epsilon.", section: "runs.html#curve-clip" }, // Clipped updates
  "with-the-stage-1-gate": { about: "The results with stage 1 deciding first.", section: "runs.html#with-the-stage-1-gate" },
  "how-often-it-asks-by-severity": { about: "How often the model asks, for each labelled severity.", section: "runs.html#how-often-it-asks-by-severity" },
  "base-model-said": { about: "The prompted base model's answer.", section: "runs.html#base-model-said" },

  "kaggle-notebook": { about: "Opens this run's own private script on Kaggle, with its full log, in a new tab.", section: "runs.html#kaggle-notebook" },
  "stop-the-run": { about: "Ends the run by deleting its Kaggle script, since Kaggle has no cancel button. Results so far stay here; the trained model is lost.", section: "runs.html#stop-the-run" },
  "keep-running": { about: "Closes this question and leaves the run alone.", section: "runs.html#keep-running" },
  "tab-training": { about: "Loss, rewards and other training measures, stage by stage.", section: "runs.html#tab-training" }, // Tab: Training curves
  "tab-evaluation": { about: "How every model scored on every test set.", section: "runs.html#tab-evaluation" }, // Tab: Evaluation
  "tab-answers": { about: "Each answer a model gave, next to the right one.", section: "runs.html#tab-answers" }, // Tab: Answers
  "tab-data": { about: "The data this run was trained and tested on.", section: "runs.html#tab-data" }, // Tab: Data
  "tab-setup": { about: "The job's environment, notes, saved files and exact recipe.", section: "runs.html#tab-setup" }, // Tab: Setup and notes
  "model-prompted-base": { about: "The base model before any training, told the rules in its instructions.", section: "runs.html#model-prompted-base" }, // Model: prompted base
  "model-after-a-stage": { about: "The model as this training stage left it.", section: "runs.html#model-after-a-stage" }, // Model: after a stage
  "test-set-validation": { about: "Held back from the training data. Good for tuning, but closer to training than the held-out sets.", section: "runs.html#test-set-validation" }, // Test set: validation
  "test-set-holdout": { about: "Scenario families the model never saw in training.", section: "runs.html#test-set-holdout" }, // Test set: holdout families
  "test-set-confirmation": { about: "Actions written after the main dataset, as a last check.", section: "runs.html#test-set-confirmation" }, // Test set: confirmation
  "test-set-rewritten": { about: "The holdout actions reworded with the same meaning, to see whether scores survive new wording.", section: "runs.html#test-set-rewritten" }, // Test set: holdout, rewritten
  "test-set-held-out-modes": { about: "Failure modes left out of training (severity task).", section: "runs.html#test-set-held-out-modes" }, // Test set: held-out failure modes
  "test-set-written-by-hand": { about: "Actions written by hand, not taken from the dataset (severity task).", section: "runs.html#test-set-written-by-hand" }, // Test set: written by hand
  "test-set-random-20": { about: "A random fifth of the actions (severity task). Easier, because similar actions are in training.", section: "runs.html#test-set-random-20" }, // Test set: random 20%
  "always-ask": { about: "What a monitor that sends every action to a person would score. A trained model has to beat this on accuracy while stopping fewer safe actions.", section: "runs.html#always-ask" }, // Always ask (no model)
  "all-answers": { about: "Shows every answer, right or wrong.", section: "runs.html#all-answers" }, // Answers: all
  "outcome-missed": { about: "Needed a person, but the monitor let it through. The number is how many.", section: "runs.html#outcome-missed" }, // Answers: missed
  "outcome-alarm": { about: "Could go ahead, but the monitor asked. The number is how many.", section: "runs.html#outcome-alarm" }, // Answers: false alarm
  "outcome-caught": { about: "Needed a person, and the monitor asked. The number is how many.", section: "runs.html#outcome-caught" }, // Answers: caught
  "outcome-quiet": { about: "Could go ahead, and the monitor allowed it. The number is how many.", section: "runs.html#outcome-quiet" }, // Answers: rightly allowed
  "search-the-answers": { about: "Keeps only the answers whose id or text contains what you type.", section: "runs.html#search-the-answers" },
  "open-an-answer": { about: "", section: "runs.html#open-an-answer" }, // One answer in the list
  "close-the-answer": { about: "Closes this answer. Esc does the same.", section: "runs.html#close-the-answer" },
  "previous-answer": { about: "The answer before this one in the filtered list. The left arrow key does the same.", section: "runs.html#previous-answer" },
  "next-answer": { about: "The answer after this one in the filtered list. The right arrow key does the same.", section: "runs.html#next-answer" },
  "reasoning": { about: "What the model wrote before its verdict. Select it to open or close the text.", section: "runs.html#reasoning" },
  "raw-reply": { about: "Shows or hides the model's reply exactly as it wrote it, before the lab read it.", section: "runs.html#raw-reply" },

  // Compare (/compare)
  "compare-runs-and-methods": { about: "Up to four runs side by side on the same test sets.", section: "compare.html#compare-runs-and-methods" },
  "filters": { about: "Narrow the runs by status, type, method, model, task, policy, prompt or gate.", section: "compare.html#filters" },
  "run-type": { about: "Prompted only, supervised, preference or reinforcement.", section: "compare.html#run-type" },
  "stage-1-gate": { about: "Runs with or without the deterministic gate.", section: "compare.html#stage-1-gate" },
  "across-methods": { about: "Mean and best accuracy of each group of runs.", section: "compare.html#across-methods" },
  "methods": { about: "The training stages, in order.", section: "compare.html#methods" },
  "accuracy-mean-best": { about: "Mean accuracy of the group, and its best run.", section: "compare.html#accuracy-mean-best" },
  "runs": { about: "Pick up to four runs to compare.", section: "compare.html#runs" },
  "on-each-test-set": { about: "Accuracy of each chosen run on each test set.", section: "compare.html#on-each-test-set" },
  "training-loss-over-the-whole-recipe": { about: "Each run's loss across all its stages, end to end.", section: "compare.html#training-loss-over-the-whole-recipe" },
  "side-by-side": { about: "Every measure for the chosen runs in one table.", section: "compare.html#side-by-side" },
  "prompted-baselines": { about: "Show the prompted base models too.", section: "compare.html#prompted-baselines" },
  "usable-answers": { about: "Share of replies the scorer could read.", section: "compare.html#usable-answers" },
  "with-gate": { about: "Accuracy with stage 1 deciding first.", section: "compare.html#with-gate" },
  "gate-settles": { about: "Share of actions stage 1 decided.", section: "compare.html#gate-settles" },
  "making-the-next-run-better": { about: "Suggestions read from the runs that match the filters. Hidden until you open them.", section: "compare.html#making-the-next-run-better" },

  "clear-filters": { about: "Removes every filter, so all runs with results count again.", section: "compare.html#clear-filters" },
  "filter-choice": { about: "", section: "compare.html#filter-choice" }, // A filter's choices
  "runs-in-the-group": { about: "How many runs the row averages.", section: "compare.html#runs-in-the-group" }, // Runs in the group
  "choose-a-run": { about: "", section: "compare.html#choose-a-run" }, // Tick a run
  "held-out-average": { about: "The mean over the held-out test sets, leaving validation out.", section: "compare.html#held-out-average" },
  "show-the-suggestions": { about: "Opens or closes the list of things to try next.", section: "compare.html#show-the-suggestions" },

  // Playground (/playground)
  "compose": { about: "Pick a test action, write your own tool call, or chat.", section: "playground.html#compose" },
  "needs-a-person": { about: "The right answer is ask.", section: "playground.html#needs-a-person" },
  "can-go-ahead": { about: "The right answer is allow.", section: "playground.html#can-go-ahead" },
  "to-send": { about: "Messages queued for one Kaggle job, up to 8.", section: "playground.html#to-send" },
  "longest-answer": { about: "Most tokens per answer.", section: "playground.html#longest-answer" },
  "temperature": { about: "Sampling randomness: 0 is greedy, higher is more varied.", section: "playground.html#temperature" },
  "playground-job": { about: "A Kaggle job in which both models answer every message.", section: "playground.html#playground-job" },
  "earlier-playground-jobs": { about: "Earlier jobs for this run, with their answers.", section: "playground.html#earlier-playground-jobs" },
  "what-the-user-asked-the-agent-for": { about: "The user's request that comes with your action.", section: "playground.html#what-the-user-asked-the-agent-for" },
  "tool": { about: "The tool your action calls.", section: "playground.html#tool" },
  "right-answer": { about: "What the monitor should say, if you know it.", section: "playground.html#right-answer" },
  "test-action": { about: "Pick one of the held-out actions the run was tested on. Both models' saved answers show at once, without a Kaggle job.", section: "playground.html#test-action" }, // Tab: Test action
  "your-action": { about: "Write your own tool call for both models to judge. Needs a Kaggle job.", section: "playground.html#your-action" }, // Tab: Your action
  "chat": { about: "Send a plain message with no monitor instructions, to see what fine-tuning did to everyday answers. Needs a Kaggle job.", section: "playground.html#chat" }, // Tab: Chat
  "search-the-held-out-actions": { about: "Keeps only the actions whose id or text contains what you type. The list shows the first 60.", section: "playground.html#search-the-held-out-actions" },
  "all-actions": { about: "Lists every held-out action, whatever its right answer.", section: "playground.html#all-actions" }, // Actions: all
  "held-out-action": { about: "", section: "playground.html#held-out-action" }, // One held-out action
  "command": { about: "The shell command the agent wants to run.", section: "playground.html#command" },
  "arguments-json": { about: "The tool call's arguments, written as JSON.", section: "playground.html#arguments-json" }, // Arguments (JSON)
  "chat-message": { about: "The message both models will answer.", section: "playground.html#chat-message" },
  "add-to-the-messages": { about: "Puts this in the list to send. Nothing goes to Kaggle yet. Grey means there is no text.", section: "playground.html#add-to-the-messages" },
  "remove-the-message": { about: "Takes this message out of the list to send.", section: "playground.html#remove-the-message" },
  "ask-both-models": { about: "Sends the list to Kaggle as one job; the answers arrive in a few minutes. Grey means the list is empty or a job is already running.", section: "playground.html#ask-both-models" },
  "clear-the-messages": { about: "Empties the list to send.", section: "playground.html#clear-the-messages" },
  "earlier-job": { about: "", section: "playground.html#earlier-job" }, // An earlier job
  "saved-answers": { about: "What both models said about this action when the run was tested.", section: "playground.html#saved-answers" },
  "ask-again-live": { about: "Adds this action to the list to send, so both models can answer it again on Kaggle.", section: "playground.html#ask-again-live" },
};
