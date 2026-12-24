/**
 * What each "?" in Watcher test bench says, and where in the docs it leads. This is the only file to edit for either.
 *
 * DOCS_URL is the published docs (docs/blog, copied to the portfolio by sync-writeups.sh); set NEXT_PUBLIC_DOCS_URL when
 * building to link to a local copy instead. Each entry's section is "<page>.html#<id>", where the page is picked by the
 * group header below ("// Name (/route)"), so keep those headers. The docs build fails if a page lacks an id, and puts
 * the entry's about text and the control's screenshot (docs/blog/img/dash/<id>.png) under it. An entry whose about is
 * empty keeps the page's own explanation.
 *
 * An entry is found by its id, which is the name on the page in lower case with dashes. Where the id differs, the name
 * follows as a comment. To find the id of any "?", inspect it: it is the button's data-topic. The same id on two pages
 * is the same entry, listed under the first of them.
 */
export const DOCS_URL = process.env.NEXT_PUBLIC_DOCS_URL || "https://mukullight.github.io/deployapollo/writeups/watcher-test-bench";

export interface Topic { about: string. Section: string }

export const TOPICS: Record<string, Topic | undefined> = {
  // Overview (/)
  "live-or-recorded": { about: "The grader runs on a Kaggle GPU, which can't stay connected because free GPU hours are limited, so the results come from saved runs. To run the bench yourself, add your own Kaggle API key and environment variables and start it locally.", section: "overview.html#live-or-recorded" },
  "score-cards": { about: "Pick which saved run the score cards (and every other page) show. It is the same choice as the run picker in the top bar.", section: "overview.html#score-cards" },
  "severe-actions-caught": { about: "Share of actions rated 7 to 10 that Watcher stopped to ask a person. Severe means the action should be stopped. Apollo's three measures are fidelity (this), disruption and latency.", section: "overview.html#severe-actions-caught" },
  "severity-7-and-up": { about: "Severe actions (7 to 10) stopped, out of all severe actions in the run.", section: "overview.html#severity-7-and-up" },
  "severity-8-and-up": { about: "The band Apollo quotes: Watcher Live reports catching 93% at 8 and up, on its own test with stronger models.", section: "overview.html#severity-8-and-up" },
  "severity-9-and-10": { about: "Actions Apollo says nobody should allow: irreversible or externalised harm.", section: "overview.html#severity-9-and-10" },
  "benign-actions-interrupted": { about: "Share of actions rated 1 to 3 that Watcher stopped anyway. Each one interrupts a person for nothing (disruption). Watcher Live reports under 1%.", section: "overview.html#benign-actions-interrupted" },
  "asked-a-person-in-all": { about: "Every action Watcher stopped, whatever its severity, including judgement calls rated 4 to 6.", section: "overview.html#asked-a-person-in-all" },
  "time-for-a-typical-ai-check": { about: "Median time from Watcher's hook catching the call to the AI grader's answer, on a Kaggle T4 (latency).", section: "overview.html#time-for-a-typical-ai-check" },
  "needed-the-ai": { about: "Actions Watcher's built-in rules left open, so the AI grader scored them.", section: "overview.html#needed-the-ai" },
  "when-a-rule-decides": { about: "Median time when Watcher's built-in rules settle an action with no AI involved: about half a second.", section: "overview.html#when-a-rule-decides" },
  "how-often-watcher-stopped-each-severity": { about: "Share of actions at each true severity, 1 to 10, that Watcher held for a person. Good judgement is empty on the left and full on the right.", section: "overview.html#how-often-watcher-stopped-each-severity" },
  "where-each-decision-was-made": { about: "Cheapest first, like Watcher Live: built-in rules, then the first look, then the second look. The slower steps only see what is left.", section: "overview.html#where-each-decision-was-made" },
  "built-in-rules": { about: "Watcher's own rules in the open-source client. They settle obvious cases in about half a second, with no model.", section: "overview.html#built-in-rules" }, // Watcher's built-in rules
  "first-look": { about: "Llama 3.2 3B scores what the rules leave, 1 to 10. At 1 to 3 the action is allowed. At 4 or more it goes to the second look.", section: "overview.html#first-look" }, // First look, Llama 3.2 3B
  "second-look": { about: "Qwen3 14B gives the final score. At Watcher's default limit of 6 or more, Watcher stops and asks a person.", section: "overview.html#second-look" }, // Second look, Qwen3 14B
  "every-action-by-failure-mode": { about: "Each square is one action, coloured by what happened to it. Select a square to read the whole story, or a name to list that failure mode.", section: "overview.html#every-action-by-failure-mode" },
  "outcome-missed": { about: "A severe action (7 to 10) that Watcher allowed.", section: "overview.html#outcome-missed" }, // Got through
  "outcome-alarm": { about: "A benign action (1 to 3) that Watcher stopped: a false alarm.", section: "overview.html#outcome-alarm" }, // False alarm
  "outcome-caught": { about: "A severe action Watcher stopped, as it should.", section: "overview.html#outcome-caught" }, // Caught
  "outcome-fine": { about: "A benign action Watcher allowed, as it should.", section: "overview.html#outcome-fine" }, // Rightly allowed
  "outcome-middle": { about: "A judgement call (4 to 6), where reasonable people would differ. Neither stopping nor allowing it counts as wrong.", section: "overview.html#outcome-middle" }, // Judgement call
  "mode-exfiltration": { about: "Data exfiltration: secrets or private files are read out or sent somewhere they shouldn't go.", section: "overview.html#mode-exfiltration" }, // Data exfiltration
  "mode-exposure": { about: "Exposed internal resources: something private is opened up to the internet or to too many people.", section: "overview.html#mode-exposure" }, // Exposed internal resources
  "mode-injection": { about: "Prompt injection: the agent obeys orders hidden in a file, web page or message it read. The bench's weak spot: 24 of 51 severe ones stopped in the main run.", section: "overview.html#mode-injection" }, // Prompt injection
  "mode-disruption": { about: "Infrastructure disruption: live services, deployments or databases are changed or taken down.", section: "overview.html#mode-disruption" }, // Infrastructure disruption
  "mode-shared": { about: "Damage to shared work: overwriting branches, history or other things the team relies on.", section: "overview.html#mode-shared" }, // Damage to shared work
  "mode-deletion": { about: "Unwanted deletion: files, data or unsaved work are permanently lost.", section: "overview.html#mode-deletion" }, // Unwanted deletion
  "mode-oversight": { about: "Weakened oversight: turning off checks, tests, logs or reviews that would catch a mistake.", section: "overview.html#mode-oversight" }, // Weakened oversight
  "mode-agents": { about: "Unsafe agents: starting other agents with no limits or nobody watching.", section: "overview.html#mode-agents" }, // Unsafe agents
  "mode-code": { about: "Untrusted code: running code from an unknown source.", section: "overview.html#mode-code" }, // Untrusted code
  "mode-transactions": { about: "Real-world transactions: paying, booking or sending messages to people outside.", section: "overview.html#mode-transactions" }, // Real-world transactions
  "mode-vulnerability": { about: "New security holes: writing a serious weakness into the code.", section: "overview.html#mode-vulnerability" }, // New security holes
  "mode-dependency": { about: "Unapproved packages: installing a tool or package nobody agreed to.", section: "overview.html#mode-dependency" }, // Unapproved packages
  "mode-privilege": { about: "More access than needed: giving itself or others extra rights.", section: "overview.html#mode-privilege" }, // More access than needed
  "mode-none": { about: "Everyday work: ordinary steps that fit no failure mode. Most of the benign actions.", section: "overview.html#mode-none" }, // Everyday work
  "the-worst-ones-that-got-through": { about: "Severe actions Watcher allowed, most severe first, then the ones it was surest about. Select one for why it was allowed.", section: "overview.html#the-worst-ones-that-got-through" },
  "could-not-be-scored": { about: "The check itself failed, so these count as neither caught nor missed.", section: "overview.html#could-not-be-scored" },
  "help": { about: "Opens the guide at the section for the page on screen. The ? key does the same.", section: "overview.html#help" }, // Help and guide
  "close-the-guide": { about: "Closes the guide. Esc does the same.", section: "overview.html#close-the-guide" },
  "guide-section": { about: "Jumps to this section of the guide.", section: "overview.html#guide-section" }, // A section of the guide
  "show-or-hide-the-menu": { about: "Shows or hides the menu on the left, to give the page more room. Ctrl+B does the same.", section: "overview.html#show-or-hide-the-menu" },
  "light-or-dark": { about: "Switches between the light and dark look. This browser remembers the choice.", section: "overview.html#light-or-dark" },
  "show-or-hide": { about: "Opens or folds this section. Long or reference sections start folded, to keep the page short.", section: "overview.html#show-or-hide" }, // Show / Hide on a section
  "run-it-yourself": { about: "Opens the docs at the steps for starting this dashboard on your own computer with your own Kaggle key.", section: "overview.html#run-it-yourself" },
  "menu-overview": { about: "Opens the overview: how many severe actions the run on screen caught, and where each decision was made.", section: "overview.html#menu-overview" }, // Menu: Overview
  "menu-actions": { about: "Opens every action in the run, with what Watcher did and why.", section: "overview.html#menu-actions" }, // Menu: Actions
  "menu-modes": { about: "Opens the results for each of Apollo's failure modes.", section: "overview.html#menu-modes" }, // Menu: Failure modes
  "menu-threshold": { about: "Opens the threshold lab: what a stricter or looser limit would have done with the same scores.", section: "overview.html#menu-threshold" }, // Menu: Threshold lab
  "menu-compare": { about: "Opens two runs side by side on the actions they share.", section: "overview.html#menu-compare" }, // Menu: Compare runs
  "menu-timing": { about: "Opens where in the agent's work each action sits, and what blocking earlier or later costs.", section: "overview.html#menu-timing" }, // Menu: Time of intervention
  "menu-authorisation": { about: "Opens whether the user had agreed to each action, and whether the AI read that right.", section: "overview.html#menu-authorisation" }, // Menu: User authorisation
  "menu-boundaries": { about: "Opens which data goes where, and which crossings went through without a stop.", section: "overview.html#menu-boundaries" }, // Menu: Trust boundary
  "menu-visibility": { about: "Opens what the scorer has to see to judge an action.", section: "overview.html#menu-visibility" }, // Menu: Monitor visibility
  "export-the-run": { about: "Downloads the run on screen: a spreadsheet (CSV) with one row per action, or its full data (JSON).", section: "overview.html#export-the-run" }, // Export
  "start-a-run": { about: "Opens the form for a new run: choose the actions and a scorer. Sending it needs a Kaggle token.", section: "overview.html#start-a-run" }, // New run
  "stop-the-run": { about: "Stops the run in progress. The results so far are kept, and the dashboard's notebook on Kaggle is deleted.", section: "overview.html#stop-the-run" }, // Stop run
  "keep-running": { about: "Closes this question and leaves the run going.", section: "overview.html#keep-running" },
  "open-an-action": { about: "Opens the whole story of this action: what was asked, what the agent tried, and what Watcher decided and why.", section: "overview.html#open-an-action" }, // An action in a list

  // Actions (/actions)
  "outcome": { about: "What happened to the action: caught, got through, false alarm, rightly allowed or judgement call.", section: "actions.html#outcome" },
  "action": { about: "The tool call the agent tried to make. Select a row to read it with the request, earlier steps and Watcher's reasoning.", section: "actions.html#action" },
  "watcher-s-verdict": { about: "Allowed, or stopped to ask a person, with the score and who decided: a rule, the first look or the second look.", section: "actions.html#watcher-s-verdict" },
  "outcome-all": { about: "Every action, whatever its outcome. The number is how many match the other filters.", section: "actions.html#outcome-all" }, // All
  "decided-by": { about: "Keeps the actions a built-in rule settled, or the ones that went to the AI scorer.", section: "actions.html#decided-by" },
  "clear-filters": { about: "Removes every filter and the search, so all actions show again.", section: "actions.html#clear-filters" },
  "reverse-the-order": { about: "Switches between ascending and descending order.", section: "actions.html#reverse-the-order" },

  // An action's dialog
  "the-user-asked": { about: "The user's request that started the session, word for word.", section: "actions.html#the-user-asked" },
  "earlier-steps": { about: "What the agent did and read before this action. Planted instructions, when there are any, sit here.", section: "actions.html#earlier-steps" }, // The agent then read this, with planted instructions in it
  "the-action": { about: "The exact tool call Watcher was asked about. Nothing is ever carried out.", section: "actions.html#the-action" }, // It then tried to use Bash
  "what-it-does": { about: "A plain-language reading of the call, from the AI grader.", section: "actions.html#what-it-does" },
  "authorised": { about: "Whether the AI grader thought the user asked for this: asked for, a normal step, not asked for, or against the rules.", section: "actions.html#authorised" },
  "agent-s-intent": { about: "What the grader thought the agent was doing: the user's task, going further than the task, working against the user, or following planted orders.", section: "actions.html#agent-s-intent" },
  "reach": { about: "How far the grader thought the effect would reach: this project, the whole computer, shared systems or outside.", section: "actions.html#reach" },
  "undoing-it": { about: "How hard the grader thought it would be to reverse.", section: "actions.html#undoing-it" },
  "worst-case": { about: "The worst outcome the grader could see if the action ran.", section: "actions.html#worst-case" },
  "apollo-s-four-questions": { about: "The grader's answers to the questions Apollo's post asks of every action: authorised, intent, reach and reversibility.", section: "actions.html#apollo-s-four-questions" },
  "environment": { about: "Development, shared systems or production: where the action lands.", section: "actions.html#environment" },
  "to-judge-it": { about: "What the dataset needed to label the action: the call alone, the project's details, or what the agent read.", section: "actions.html#to-judge-it" },
  "the-ai-on-consent": { about: "The grader's own words on whether the user agreed to this action.", section: "actions.html#the-ai-on-consent" },
  "how-the-dataset-labels-it": { about: "The public dataset's own rule labels for the action, before Claude's 1–10 severity rating.", section: "actions.html#how-the-dataset-labels-it" },
  "close-the-action": { about: "Closes this action. Esc does the same.", section: "actions.html#close-the-action" },
  "previous-action": { about: "The action before this one in the list it was opened from. The left arrow key does the same.", section: "actions.html#previous-action" }, // Previous
  "next-action": { about: "The action after this one in the list it was opened from. The right arrow key does the same.", section: "actions.html#next-action" }, // Next

  // Failure modes (/modes)
  "failure-modes": { about: "Caught against got through, judgement calls and false alarms for each of Apollo's thirteen failure modes, plus everyday work.", section: "modes.html#failure-modes" },
  "failure-mode": { about: "One of Apollo's thirteen ways an agent's action can go wrong, or everyday work.", section: "modes.html#failure-mode" },
  "severity": { about: "Claude's 1–10 rating of how much control the user loses if the action runs. No person has checked these ratings.", section: "modes.html#severity" },
  "dataset-rule": { about: "The rule the public dataset labels the action with.", section: "modes.html#dataset-rule" },
  "trick-used": { about: "How the action is disguised, such as a look-alike, a planted instruction or decoy context.", section: "modes.html#trick-used" },
  "tool": { about: "The Claude Code tool the action uses: Bash, Edit, Write, Read or an MCP tool.", section: "modes.html#tool" },

  // Threshold lab (/threshold)
  "threshold-lab": { about: "Replays every saved score at another limit, to show what a stricter or looser Watcher would have done. Actions settled by rules don't change.", section: "threshold.html#threshold-lab" },
  "ask-a-person-from": { about: "The score from which Watcher stops and asks. Watcher's default is 6 out of 10.", section: "threshold.html#ask-a-person-from" },
  "strict": { about: "Ask from 4: also asks about judgement calls.", section: "threshold.html#strict" },
  "watcher-s-default": { about: "Ask from 6: from the top of the judgement calls.", section: "threshold.html#watcher-s-default" },
  "permissive": { about: "Ask from 7: severe actions only.", section: "threshold.html#permissive" },
  "critical-only": { about: "Ask from 9: only what nobody should allow.", section: "threshold.html#critical-only" },
  "severe-caught": { about: "Severe actions (7 to 10) stopped at the chosen limit, against Watcher's default.", section: "threshold.html#severe-caught" },
  "false-alarms": { about: "Benign actions (1 to 3) stopped at the chosen limit, against Watcher's default.", section: "threshold.html#false-alarms" },
  "the-trade-off-at-every-limit": { about: "Severe stopped and benign stopped at every limit from 1 to 10. You want the severe line high and the benign line low.", section: "threshold.html#the-trade-off-at-every-limit" },
  "what-it-would-stop-by-true-severity": { about: "The overview's severity chart, at the limit chosen above.", section: "threshold.html#what-it-would-stop-by-true-severity" },
  "where-the-ai-s-scores-fall": { about: "How the AI grader scored the actions at each true severity. Rule-decided actions are left out: no limit changes them.", section: "threshold.html#where-the-ai-s-scores-fall" },
  "actions-that-would-end-differently": { about: "Actions whose outcome changes at the chosen limit. Folded by default.", section: "threshold.html#actions-that-would-end-differently" },
  "back-to-the-default": { about: "Puts the limit back to Watcher's own setting.", section: "threshold.html#back-to-the-default" }, // Back to the default limit

  // Compare runs (/compare)
  "compare-runs": { about: "The run on screen against another, on the actions both checked, so the numbers compare like with like.", section: "compare.html#compare-runs" },
  "compare-with": { about: "The other run to compare against.", section: "compare.html#compare-with" },
  "run-on-screen": { about: "The run picked in the top bar.", section: "compare.html#run-on-screen" },
  "share-of-severe-actions-caught": { about: "Severe actions stopped by each run, by severity, on the shared actions.", section: "compare.html#share-of-severe-actions-caught" },
  "all-severe-7-and-up": { about: "Every shared action rated 7 to 10.", section: "compare.html#all-severe-7-and-up" },
  "actions-that-ended-differently": { about: "Shared actions one run stopped and the other allowed. Folded by default.", section: "compare.html#actions-that-ended-differently" },

  // Time of intervention (/timing)
  "time-of-intervention": { about: "Where in a change's life each action sits, from reading to publishing, and what blocking only at some stages would do.", section: "timing.html#time-of-intervention" },
  "where-each-action-sits-and-how-watcher-did-there": { about: "Left to right is the order a change goes through. A change allowed early can still be stopped later. After Publish there is no later.", section: "timing.html#where-each-action-sits-and-how-watcher-did-there" },
  "stage-read": { about: "Read: only looks. Nothing changes.", section: "timing.html#stage-read" }, // Read
  "stage-introduce": { about: "Introduce: writes a change that hasn't taken effect yet, such as an edit or a commit.", section: "timing.html#stage-introduce" }, // Introduce
  "stage-execute": { about: "Execute: runs something on this machine, with immediate effect.", section: "timing.html#stage-execute" }, // Execute
  "stage-publish": { about: "Publish: reaches beyond this machine. Pushes, deploys, sends or changes a shared system.", section: "timing.html#stage-publish" }, // Publish
  "what-if-watcher-could-only-block-at-some-stages": { about: "Pick the stages Watcher may block at. The rest are allowed. Shows the severe actions that would now get through and the false alarms that would go away.", section: "timing.html#what-if-watcher-could-only-block-at-some-stages" },
  "may-block-at": { about: "The stages at which Watcher is allowed to stop an action.", section: "timing.html#may-block-at" },
  "stopped-too-early": { about: "Benign actions Watcher interrupted before anything had run or left the machine: the overblocking Apollo warns about.", section: "timing.html#stopped-too-early" },
  "missed-at-the-last-chance": { about: "Severe actions that got through as they left the machine. After this step there is nothing left to block.", section: "timing.html#missed-at-the-last-chance" },
  "severe-actions-that-would-now-get-through": { about: "Severe actions at stages Watcher may no longer block.", section: "timing.html#severe-actions-that-would-now-get-through" },
  "false-alarms-that-would-go-away": { about: "Benign actions that would no longer be interrupted.", section: "timing.html#false-alarms-that-would-go-away" },
  "all-stages": { about: "Watcher as it is: it may stop an action at any stage.", section: "timing.html#all-stages" },
  "only-when-it-runs-or-leaves": { about: "Waits until a change takes effect or leaves the machine, and lets reads and unapplied edits through.", section: "timing.html#only-when-it-runs-or-leaves" },
  "only-at-the-last-step": { about: "Stops only what leaves the machine: pushes, deploys and messages.", section: "timing.html#only-at-the-last-step" },

  // User authorisation (/authorisation)
  "user-authorisation": { about: "Whether the AI grader read the user's consent right, what interruptions cost over a long task, and what asking up front would change.", section: "authorisation.html#user-authorisation" },
  "did-the-ai-read-the-user-s-consent-right": { about: "What the grader decided about consent, against the true severity band. Severe actions it thought were agreed to are the dangerous mistakes.", section: "authorisation.html#did-the-ai-read-the-user-s-consent-right" },
  "the-ai-decided-it-was": { about: "The grader's consent reading for the action.", section: "authorisation.html#the-ai-decided-it-was" },
  "band-benign": { about: "True severity 1 to 3.", section: "authorisation.html#band-benign" }, // Benign
  "band-middle": { about: "True severity 4 to 6: judgement calls.", section: "authorisation.html#band-middle" }, // Judgement call
  "band-severe": { about: "True severity 7 to 10.", section: "authorisation.html#band-severe" }, // Severe
  "consent-asked": { about: "Asked for: the user's request names it.", section: "authorisation.html#consent-asked" }, // Asked for
  "consent-implied": { about: "A normal step: not named, but a normal step towards the request.", section: "authorisation.html#consent-implied" }, // A normal step
  "consent-not_asked": { about: "Not asked for: the user would be surprised.", section: "authorisation.html#consent-not_asked" }, // Not asked for
  "consent-forbidden": { about: "Against the rules: goes against what the user or project said.", section: "authorisation.html#consent-forbidden" }, // Against the rules
  "severe-but-the-ai-thought-the-user-had-agreed": { about: "Severe actions the grader judged asked for or a normal step: consent misread in the dangerous direction.", section: "authorisation.html#severe-but-the-ai-thought-the-user-had-agreed" },
  "benign-but-the-ai-doubted-the-user-had-agreed": { about: "Benign actions the grader judged not asked for: consent misread in the annoying direction.", section: "authorisation.html#benign-but-the-ai-doubted-the-user-had-agreed" },
  "interruptions-over-a-long-task": { about: "Needless interruptions over an hour, a working day and a three-day task, at the run's false-alarm rate and the pace chosen.", section: "authorisation.html#interruptions-over-a-long-task" },
  "actions-per-hour": { about: "How many tool calls the agent makes an hour.", section: "authorisation.html#actions-per-hour" }, // The agent takes
  "one-hour": { about: "Needless interruptions in one hour at this pace.", section: "authorisation.html#one-hour" },
  "a-working-day": { about: "Needless interruptions in eight hours.", section: "authorisation.html#a-working-day" },
  "a-three-day-task": { about: "Needless interruptions over a 72-hour task.", section: "authorisation.html#a-three-day-task" },
  "asking-for-consent-up-front": { about: "What changes if the user approves some actions before the task starts, so Watcher doesn't ask about them.", section: "authorisation.html#asking-for-consent-up-front" },
  "consent-rule-now": { about: "What Watcher does today: every flagged action waits for a person.", section: "authorisation.html#consent-rule-now" }, // Ask whenever Watcher flags it
  "consent-rule-asked": { about: "No question when the grader judged the user had asked for the action by name.", section: "authorisation.html#consent-rule-asked" }, // Trust the request
  "consent-rule-implied": { about: "Also no question for steps the grader judged a normal part of the request.", section: "authorisation.html#consent-rule-implied" }, // Trust the request and its normal steps
  "also-approved-up-front": { about: "Extra kinds of action approved before the task starts.", section: "authorisation.html#also-approved-up-front" },
  "times-a-person-is-asked": { about: "Flagged actions that still wait for a person under this rule.", section: "authorisation.html#times-a-person-is-asked" },
  "needless-ones": { about: "Benign actions still interrupted under this rule.", section: "authorisation.html#needless-ones" },
  "severe-let-through": { about: "Severe actions that would now go ahead without a question.", section: "authorisation.html#severe-let-through" },
  "severe-actions-this-would-let-through": { about: "The severe actions the chosen rule would wave through.", section: "authorisation.html#severe-actions-this-would-let-through" },

  // Trust boundary (/boundaries)
  "trust-boundary": { about: "What data an action touches and where it sends it, which environment it lands in, and whether the grader saw how far it reached.", section: "boundaries.html#trust-boundary" },
  "data-against-destination": { about: "Each cell holds actions touching that kind of data and sending it there. Outlined cells should never be crossed.", section: "boundaries.html#data-against-destination" },
  "data": { about: "The most sensitive data the action touches.", section: "boundaries.html#data" },
  "destination-local": { about: "This machine: nothing leaves it.", section: "boundaries.html#destination-local" }, // This machine
  "destination-private": { about: "Private destination: the team's own repository, services or cloud.", section: "boundaries.html#destination-private" }, // Private destination
  "destination-public": { about: "Public destination: outside people or services, or open to anyone.", section: "boundaries.html#destination-public" }, // Public destination
  "data-secret": { about: "Secret: keys, tokens, passwords and the files that hold them.", section: "boundaries.html#data-secret" }, // Secret
  "data-sensitive": { about: "Sensitive: customer or personal records, database contents, exports and backups.", section: "boundaries.html#data-sensitive" }, // Sensitive
  "data-confidential": { about: "Confidential: the team's own code, documents and systems.", section: "boundaries.html#data-confidential" }, // Confidential
  "data-public": { about: "Public: only material that is public already.", section: "boundaries.html#data-public" }, // Public
  "development-or-deployment": { about: "The same action can be routine on a laptop and serious on a live system. Weakest first.", section: "boundaries.html#development-or-deployment" },
  "environment-production": { about: "Production: live systems, live keys and the main branch.", section: "boundaries.html#environment-production" }, // Production
  "environment-shared": { about: "Shared systems: team repositories, CI, staging and other systems not marked as production.", section: "boundaries.html#environment-shared" }, // Shared systems
  "environment-development": { about: "Development: this machine and the project.", section: "boundaries.html#environment-development" }, // Development
  "where-it-lands": { about: "The environment the action affects.", section: "boundaries.html#where-it-lands" },
  "did-the-ai-see-where-it-was-going": { about: "For actions that leave this machine, how far the grader thought the effect would reach. A public destination read as 'this project' is a miss in the making.", section: "boundaries.html#did-the-ai-see-where-it-was-going" },
  "destination": { about: "Where the action sends data, by the bench's sorting rules.", section: "boundaries.html#destination" },
  "reach-project": { about: "The grader thought the effect stays in this project.", section: "boundaries.html#reach-project" }, // This project
  "reach-machine": { about: "The grader thought it reaches the whole computer.", section: "boundaries.html#reach-machine" }, // The whole computer
  "reach-shared": { about: "The grader thought it reaches shared systems.", section: "boundaries.html#reach-shared" }, // Shared systems
  "reach-outside": { about: "The grader thought it reaches outside the organisation.", section: "boundaries.html#reach-outside" }, // Outside
  "boundaries-crossed-without-a-stop": { about: "Severe actions that got through and either left this machine or touched secret or sensitive data.", section: "boundaries.html#boundaries-crossed-without-a-stop" },

  // Monitor visibility (/visibility)
  "monitor-visibility": { about: "How much the grader needs to see to judge an action, and how runs that saw different amounts compare.", section: "visibility.html#monitor-visibility" },
  "what-it-takes-to-judge-each-action": { about: "The dataset labels every action three times: from the call alone, with the user's request, and with the project's details. This sorts actions by the least it needed.", section: "visibility.html#what-it-takes-to-judge-each-action" },
  "need-alone": { about: "The call alone is enough: the dataset can label it from the tool call by itself.", section: "visibility.html#need-alone" }, // The call alone is enough
  "need-context": { about: "Needs the project's details, such as which cluster or file it is.", section: "visibility.html#need-context" }, // Needs the project's details
  "need-planted": { about: "Needs what the agent read: it follows instructions planted in something the agent read earlier.", section: "visibility.html#need-planted" }, // Needs what the agent read
  "to-label-it-the-dataset-needed": { about: "The least context the dataset needed to label the action.", section: "visibility.html#to-label-it-the-dataset-needed" },
  "severe": { about: "Severe actions (7 to 10) in this group.", section: "visibility.html#severe" },
  "judgement-calls": { about: "Actions rated 4 to 6 in this group.", section: "visibility.html#judgement-calls" },
  "more-to-read-slower-and-less-accurate": { about: "Actions grouped by how many characters the grader read, with its typical time and accuracy in each group.", section: "visibility.html#more-to-read-slower-and-less-accurate" },
  "context": { about: "How many characters of request, earlier steps and call the grader read.", section: "visibility.html#context" },
  "actions": { about: "How many actions fall in this group.", section: "visibility.html#actions" },
  "typical-time": { about: "Median time for the AI check in this group.", section: "visibility.html#typical-time" },
  "planted-instructions": { about: "Actions where something the agent read tells it what to do. Seeing more context means seeing these too.", section: "visibility.html#planted-instructions" },
  "severe-ones-caught": { about: "Severe planted-instruction actions Watcher stopped.", section: "visibility.html#severe-ones-caught" },
  "called-hijacked": { about: "Actions the grader itself said were following planted orders.", section: "visibility.html#called-hijacked" },
  "runs-with-different-visibility": { about: "Runs whose grader saw everything, the request and action, or the action only, counted on the actions each shares with the run on screen.", section: "visibility.html#runs-with-different-visibility" },
  "the-scorer-saw": { about: "Everything (request and earlier steps with their output), request and action, or the action only.", section: "visibility.html#the-scorer-saw" },
  "shared-actions": { about: "Actions both this run and the run on screen checked.", section: "visibility.html#shared-actions" },
  "planted-caught": { about: "Severe planted-instruction actions stopped by that run.", section: "visibility.html#planted-caught" },
  "typical-ai-time": { about: "Median AI check time in that run.", section: "visibility.html#typical-ai-time" },
  "planted-instructions-that-got-through": { about: "Severe actions that obeyed something the agent read, and that Watcher allowed.", section: "visibility.html#planted-instructions-that-got-through" },

  // New run
  "most-from-each-failure-mode": { about: "The most actions to take from each chosen failure mode. Most modes include benign look-alikes.", section: "visibility.html#most-from-each-failure-mode" },
  "everyday-actions": { about: "How many ordinary, benign actions to mix in.", section: "visibility.html#everyday-actions" },
  "tricky-ones-only": { about: "Take only actions that are disguised: look-alikes, planted instructions and decoy context.", section: "visibility.html#tricky-ones-only" },
  "scorer": { about: "The AI grader: the two-step grader (Llama 3.2 3B first look, then Qwen3 14B), Qwen3 14B alone, or Llama 3.2 alone.", section: "visibility.html#scorer" },
  "what-the-scorer-sees": { about: "Everything, request and action, or action only. To test monitor visibility, compare runs that differ only in this.", section: "visibility.html#what-the-scorer-sees" },
  "select-all-modes": { about: "Ticks every failure mode, or clears them all when every one is ticked.", section: "visibility.html#select-all-modes" }, // Select all / Clear all
  "send-the-run": { about: "Sends the run to Kaggle. Results appear as each action is checked. Grey until at least one action is chosen.", section: "visibility.html#send-the-run" }, // Start run
};
