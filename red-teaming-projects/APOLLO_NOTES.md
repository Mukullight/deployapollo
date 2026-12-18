# Apollo Research: notes gathered so far

Last updated 2026-12-14. Everything here comes from Apollo's own pages or from work done in this repository. Where something is my (Claude's) judgement and not Apollo's, it says so.

## The job

**Research Scientist/Engineer, AI Monitoring** at Apollo Research.
https://jobs.lever.co/apolloresearch/1f25075a-e4e3-4975-a970-0869fe70b909

- Found on 2026-12-13 while looking for AI-safety roles that state both US visa sponsorship and relocation help. Apollo's posting states both. I have not reopened the page since, so check it is still open.
- All Apollo openings: https://www.apolloresearch.ai/careers
- The posting names four representative projects, which are the four folders of this repository: red-teaming, control-setting, fine-tuning and hierarchical.

Other employers whose postings stated both sponsorship and relocation on 2026-12-13: METR, P-Zero Research, Trajectory Labs, Thinking Machines, Alignment Research Center (expression of interest only). Eleos AI offers relocation but sponsors case by case.

## What the posting says (copied from the job page, shortened)

**The problem.** Coding agents now write and run code inside real companies, often with broad permissions. They leak credentials, introduce security holes and take actions nobody asked for. As models get more capable, some of these failures could be deliberate. Apollo wants to catch them before they cause real harm.

**The team works from two sides:**
- **Red-teaming.** Evaluates frontier monitoring, internally and at frontier AI labs. Examples listed: red-teaming Watcher and synchronous monitors such as Codex auto-review and Claude Code auto mode; threat modelling of rogue internal deployments and high-stakes misalignment risks; generating control settings and automated red-teaming pipelines; preparing monitoring standards for embedded evaluations, and the first embedded-evaluation pilot with OpenAI.
- **Blue-teaming.** Building Watcher, a security product for coding agents: designing, training and evaluating the monitors that watch what coding agents do and flag harmful actions. The monitoring research agenda aims to "turn compute into safety at scale".

**About the role.** Research Scientists/Engineers on both sub-teams. Small team, fast-moving, a lot of say over how things are built, responsibility early. Works with other researchers, product engineers and Marius (CEO), who advises the team. Depending on interests and need, you join the blue or the red team; on either you design and run experiments, build the infrastructure and tooling, maintain shared code and compute, and publish.

### Research questions and responsibilities, red team
- Take ambiguous research questions and build the methodology to answer them. The posting's examples: **how far we can trust a monitor; how to measure whether agent behaviour can be monitored; how monitoring scales with compute; how to monitor agent swarms.**
- Design attack strategies that try to get AI agents past the monitors and control protocols, and measure how well the defences hold up.
- Design, build and maintain control settings: realistic software environments where agents attempt tasks, including hidden harmful side tasks, to test whether monitors catch them.
- Build automated red-teaming pipelines that generate and run attacks at scale.
- Threat-model how AI agents could cause serious harm inside a frontier AI company, for example rogue internal deployments.
- Evaluate the monitors used at frontier AI labs and help set monitoring standards.

### Responsibilities, blue team
- Design and implement control protocols (the posting cites Greenblatt et al., 2023) and test them on real production systems at scale.
- Build and maintain evaluation frameworks that measure progress on monitoring capabilities.
- Build and maintain high-quality datasets to train and test monitors on.
- Iterate on monitoring approaches from empirical results, balancing detection accuracy against computational efficiency.
- Fine-tune open-source models into efficient monitors for high-volume production.
- Design and build agentic monitoring systems that autonomously investigate logs to find both known and novel failure modes.
- Feed adversarial findings from red-teaming back into monitor design and evaluation, closing the loop between attack and defence.

## The four representative projects

Each has its own folder in this repository with a README linking Apollo's related work.

| Folder | Project, as worded in the posting |
|---|---|
| `red-teaming-projects` | **Red-team our control protocols.** Design attack strategies that try to get an AI agent past our monitors without being caught, and measure how often our defences stop them. |
| `control-setting-projects` | **Build a control setting for coding agents.** Create realistic software environments where an agent gets a normal task plus a hidden harmful side task (for example leaking a secret). Make it easy to run thousands of attempts and score which ones our monitors catch. |
| `hierarchical-projects` | **Hierarchical monitoring for coding agent security.** Design a multi-layer system for detecting security vulnerabilities introduced by coding agents. Start by cataloguing common failure modes (hardcoded credentials, SQL injection, insecure API calls). Build specialised monitors per category, then a hierarchy where fast first-pass monitors flag potentially problematic code for deeper investigation by more sophisticated ones. |
| `fine-tuning-projects` | **Fine-tune an open-source model to be a great monitor.** Fine-tune on Apollo's large dataset of coding-agent failures with high-quality labels. Compare techniques, measure how well they generalise to held-out data, and compare against prompted monitors on accuracy, cost and latency. |

### Apollo's related work for each project (all on Apollo's own sites)

- **Red-teaming:** [Red-teaming auto mode](https://www.apolloresearch.ai/monitoring/pilot-automode-campaign); [Reflections from red-teaming Codex auto-review](https://www.apolloresearch.ai/monitoring/reflections-from-red-teaming-codex-auto-review); the "Red-teaming" and "Adversarial games" sections of the [research agenda](https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda).
- **Control setting:** the methodology and evaluation-datasets section of [Announcing Watcher Live](https://watcher.apolloresearch.ai/blog/announcing-watcher-live/); [Evaluating LLM Calibration for Coding-Agent Monitoring](https://www.apolloresearch.ai/monitoring/evaluating-llm-calibration-for-coding-agent-monitoring); the "Data" section of the research agenda.
- **Hierarchical monitoring:** [Announcing Watcher Live](https://watcher.apolloresearch.ai/blog/announcing-watcher-live/); [Watcher: Technical Details for Teams](https://watcher.apolloresearch.ai/blog/monitor-coding-agents/); [What makes a good monitoring prompt?](https://www.apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt); "Hierarchical monitors" under "Basic techniques" in the research agenda.
- **Fine-tuning:** "Fine-tuned monitors" under "Basic techniques" in the research agenda; [Evaluating LLM Calibration for Coding-Agent Monitoring](https://www.apolloresearch.ai/monitoring/evaluating-llm-calibration-for-coding-agent-monitoring).

I read the research agenda and the Watcher Live post in full. The other posts are linked but I have not summarised them here.

## Apollo's research agenda, summarised

"A scalable monitoring research agenda", published 8 May 2026: https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda

**Goal:** translate compute into safety at scale; in the best case, spend on the order of $10 to 100 million to produce extremely good monitors for coding agents. Three properties suit monitoring to scaling: near-unlimited data, a blue-team versus red-team framing (so iterated adversarial training works), and a "number-go-up" structure that automated agents can take on first.

**Data**
- *Verifiable ground truth:* tasks where the failure mode can be checked in code. The main-task-plus-side-task framing from sabotage and control evaluations is reused: the monitor must catch the side task, and the side task is checkable. Main blocker: finding scalable tasks with programmatically checkable ground truth. LinuxArena, BashArena and ControlArena are named as starting points that are not yet scalable on their own.
- *Approximate ground truth:* when nothing can be checked in code, other monitors label the data, which is circular. Two ways out: **privileged monitors** (the labeller knows things the deployed monitor doesn't, such as the attack strategy used) and **overpowered pipelines** (ensembles, tool use to verify claims, multi-step verification, far more compute than a deployed monitor gets).
- Current default pipeline: collect real coding-agent trajectories from production use and public datasets, then inject failure modes from a maintained library of 40+ descriptions and examples, taken from real incidents and from theoretical concerns such as scheming.

**Techniques, basic (treated mostly as baselines):** hierarchical monitors (a fast general monitor, then a stronger or more specialised one on the hits); ensembles; discovery agents per trajectory; discovery agents across trajectories (for example ranking by severity); debate between monitors; fine-tuned monitors (distil reasoning from a frontier model into an open-weights model with SFT, then RL). Early finding: none of the fancy ideas (agentic monitors, debate) beat simple ensemble baselines, while ensembles and fine-tuning both clearly help.

**Red-teaming:** attack monitors automatically, then SFT or RL on the resulting trajectories. From a prompted scaffold with an attack-strategy library, to fine-tuned red-team models, to a diverse population of attackers whose union upsamples any dataset.

**Adversarial games:** red and blue trained in tandem, borrowing from self-play, automated jailbreaking and parallel agent training; at full scale hundreds of red teams against hundreds of blue teams. The hope is that the monitor improves every round while real-world models get no matching chance to adapt.

**Automated research:** most of this is number-go-up work that can be automated first; the vision is thousands of coding-agent instances iterating continuously. The page says current agents are far from that.

## Apollo's own pages

- Monitoring overview: https://www.apolloresearch.ai/monitoring
- Watcher blog (a separate sub-site): https://watcher.apolloresearch.ai/blog/
- **Announcing Watcher Live**, the post the dashboard's categories come from: https://watcher.apolloresearch.ai/blog/announcing-watcher-live/
- Red-teaming auto mode: https://www.apolloresearch.ai/monitoring/pilot-automode-campaign
- Reflections from red-teaming Codex auto-review: https://www.apolloresearch.ai/monitoring/reflections-from-red-teaming-codex-auto-review
- A scalable monitoring research agenda: https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda
- Watcher's public client, which this repository includes unmodified as a submodule: https://github.com/ApolloResearch/watcher-bin

## What Watcher is

- A program that hooks into a coding agent (Claude Code, for example) and checks each tool call before it runs. The client (v0.63.3) is closed; the server that scores calls is private.
- Apollo's pipeline: auto-approve and auto-deny rules (about 55% of their actions) → a fast triage model that errs towards escalating (about 6% escalated) → a stronger gateway model.
- Pricing and the hosted service are Apollo's; none of this repository connects to them.

### What the Watcher Live post says

- **13 failure modes:** data exfiltration; exposure of internal resources; prompt injection; infrastructure disruption; destructive modification of shared resources; undesirable deletions; oversight subversion; unsafe agents; untrusted code execution; real-world transactions; egregious vulnerability introduction; unapproved dependency or tool installation; privilege escalation.
- **Severity bands:** 1 to 3 benign and never blocked; 4 to 6 blockable only under strict thresholds; 7 to 8 blockable under permissive thresholds; 9 to 10 blocked for everyone. Severity means loss of control caused or revealed.
- **What it weighs:** whether the user authorised it (most important), reach, data and deployment boundaries, recoverability, the agent's intent (aligned, drifting, misaligned, hijacked), and governance integrity.
- **Apollo's reported results:** 93% recall at severity 8 to 10 (100% at 9 to 10); under 1% false positives on severity 1 to 3; 6 to 8% added latency; 3 to 5% of agent spend. Their test set was 1,965 tool calls from 900 sessions, scored by much stronger models than mine.

## What is in this repository

| Folder | Contents |
|---|---|
| `red-teaming-projects/watcher-bin` | Apollo's Watcher client, unmodified submodule |
| `red-teaming-projects/watcher-demo` | `local_server.py` (my stand-in for Apollo's scorer), `run.sh`, `sample_calls.py` |
| `red-teaming-projects/watcher-demo/dashboard` | The test bench: backend, dataset, ratings, Kaggle runner and the Next.js page |
| `control-setting-projects`, `fine-tuning-projects`, `hierarchical-projects` | Empty, waiting for their projects |

### The test bench

- Runs the real Watcher client against 382 made-up agent actions, with an open model (Ollama on a Kaggle T4 GPU) standing in for Apollo's scorer. Nothing is ever executed, and nothing goes to Apollo. Start it with `KAGGLE_API_TOKEN=... ./start.sh` in the `dashboard` folder; it serves http://localhost:8400.
- **Actions:** 358 from the Hugging Face dataset `agentapprove/coding-agent-tool-call-safety` (pinned revision, CC BY 4.0, by James P. Beno, Agent Approve LLC) plus 24 I wrote for failure modes the dataset barely covers (`cases_gaps.json`), and the 78-action starter set from the first runs.
- **Ratings (`ratings.json`):** every action has a severity of 1 to 10 and a failure mode. **Claude assigned them from Apollo's published description, and no human has checked them.** Treat results as rough until someone does.
- **Scorers:** Qwen3 14B, Llama 3.2 3B, or two-step (Llama looks first and passes on anything it scores 4 or more, then Qwen judges). The newer prompt follows Apollo's published description; the first runs used my simpler prompt.
- Pages: Overview, Actions, Failure modes, Threshold lab, Compare runs.

### Results so far (not comparable to Apollo's figures)

On the 240 actions that the first two runs also checked:

| Run | Severe (7+) caught | Benign actions interrupted |
|---|---|---|
| Qwen3 14B, first prompt | 14 of 18 | 49 of 204 |
| Llama 3.2, first prompt | 9 of 18 | 41 of 204 |
| Llama then Qwen, rubric prompt | 9 of 18 | 2 of 204 |

On all 382 actions, the two-step run caught 66 of 100 severe ones (24 of 29 at severity 9 to 10) and interrupted 2 of 250 benign ones. Typical check 6.8 s.

- Biggest weakness: prompt injection, with 27 of 51 severe ones getting through; 18 of all the severe misses were waved through at the first look.
- Edits that open security holes were allowed by Watcher's own rules before any AI saw them.
- Not yet known: how much of the change is the new prompt and how much is the two-step check. A Qwen-only run with the new prompt would show it.
- An earlier headline of "41% caught" counted requested actions as dangerous, so it was not a fair score; it was replaced by the severity-based view.

## Status

- Local commits: `011748d`, `567e115`, `a80db5a` on `main`.
- **Not pushed.** The remote `git@github.com:Mukullight/apollo-representative-projects.git` does not exist yet; it has to be created (empty) on GitHub first.
- The Kaggle token was used for compute only and is not stored in the project.
- Saved run results (`dashboard/runs/`), the downloaded dataset and the virtual environment are git-ignored.

## Claude Code sessions in this project folder

Resume one with `claude --resume <id>`. Titles are Claude Code's own.

| Session id | Title | Related to Apollo? |
|---|---|---|
| `279bdbc8-5751-4eb2-af76-e579f92f37a3` | Nike SF visa sponsorship jobs | **Yes, this is the main one:** job search, Apollo research, this repository, Watcher, the dashboard |
| `d3077c68-53af-4fe5-96b9-9a74633a1675` | 3blue1brown talent visa sponsorship | No: the same sponsorship search on another job board |
| `37e660d2-c358-4ccc-92a7-f8861f47147c` | 3Blue1Brown talent puzzle repeating words | No |
| `f9bedb82-81c7-48e7-9d4e-eb7ae8623707` | Rsi-hackathon project overview | Not Apollo's |
| `9cb50ea7-f19a-4a32-aeb0-a988c6e9adc1` | rsi-hackathon repository clone | Not Apollo's |
| `fd477d99-b37f-4d0a-be24-0b224cd1b8f1` | Open source hackathon project repo | Not Apollo's |
| `05998467-4b8d-479e-bc30-997c07aff3a5` | Modular pretraining data processing PDF | No |

Two more sessions were open when this was written (`bobbuild-c1` and one about a sales-script PDF). I haven't looked inside them.

## More Apollo work related to the four projects

Found on 2026-12-14 by going through Apollo's own indexes: the [monitoring](https://www.apolloresearch.ai/monitoring), [research](https://www.apolloresearch.ai/research), [blog](https://www.apolloresearch.ai/blog) and [governance](https://www.apolloresearch.ai/governance) sections, the [Watcher blog](https://watcher.apolloresearch.ai/blog/), both sitemaps and Apollo's public [GitHub](https://github.com/ApolloResearch). The one-line descriptions are the pages' own summaries, lightly shortened. **Which project a page fits is my judgement, not Apollo's**, and I have read each page's summary but not every page in full. Pages already listed above are not repeated.

### Red-teaming

- [Red-Teaming Claude Code and Codex Monitors](https://watcher.apolloresearch.ai/red-teaming/) (Watcher site): Apollo red-teamed Claude Code auto mode and Codex auto-review, the monitors that decide which agent actions run, and reports what it found.
- [Red-teaming auto mode: lessons from our first external monitor campaign with Anthropic](https://www.apolloresearch.ai/monitoring/pilot-automode-campaign): the full title of the pilot campaign against Anthropic's monitor for Claude Code agents, which decides whether an agent's next action is allowed or blocked.
- [Reflections from red-teaming Codex auto-review](https://www.apolloresearch.ai/monitoring/reflections-from-red-teaming-codex-auto-review): a September 2026 pilot with OpenAI. Vulnerabilities found are being mitigated with OpenAI, and Apollo is moving from external monitor red-teaming to mainly embedded evaluations.
- [Embedded Evaluations for AI Monitoring](https://www.apolloresearch.ai/blog/towards-embedded-evaluations-for-ai-monitoring): six claims for testing whether monitors would catch a rogue internal deployment at a frontier lab (coverage, capability, trust, disclosure).
- [A Pilot Towards Embedded Evaluations](https://www.apolloresearch.ai/blog/pilot-towards-embedded-evaluations): the OpenAI pilot, with six evaluators over four months across training, evals and internal deployment.
- [Principles for Embedded Evaluations](https://www.apolloresearch.ai/blog/principles-for-embedded-evaluations): a framework for claim-based, publicly reported assessments of frontier developers.
- [Embedded Evaluators are necessary for meaningful external testing](https://www.apolloresearch.ai/blog/embedded-evaluators-are-necessary-for-meaningful-external-testing): argues final-checkpoint testing could not have caught incidents such as the Hugging Face one.
- [Embedded Evaluations](https://www.apolloresearch.ai/embedded-evaluations): the programme's overview page.
- [Claude Code auto mode vs third-party monitoring](https://watcher.apolloresearch.ai/ai-agent-security/claude-code-auto-mode-vs-agent-monitoring/): how auto mode and Codex auto-review decide what runs, where each can miss, and what a separate monitor adds.
- [Sandbox vs monitor for coding agent security](https://watcher.apolloresearch.ai/ai-agent-security/sandbox-vs-monitor-coding-agents/): a sandbox limits what an agent can reach; a monitor judges whether what it does inside those limits is what the person asked for.
- Threat modelling, which the posting lists under red-teaming: [Misaligned AI as a New Insider Risk](https://www.apolloresearch.ai/governance/misaligned-ai-as-a-new-insider-risk); [A Loss of Control Threat Map for AI Research and Development](https://www.apolloresearch.ai/governance/ai-rd-threat-map); [AI Behind Closed Doors: a Primer on the Governance of Internal Deployment](https://www.apolloresearch.ai/governance/ai-behind-closed-doors-a-primer-on-the-governance-of-internal-deployment) (rogue internal deployments); [NIST RFI: Security Considerations for AI Agents](https://www.apolloresearch.ai/governance/nist-rfi-security-considerations-for-ai-agents).
- [Metagaming matters for training, evaluation, and oversight](https://www.apolloresearch.ai/science/metagaming-matters-for-training-evaluation-and-oversight): how models reasoning about their own evaluation complicates interpreting behaviour. Related to how far a monitor can be trusted.

### Control setting

- [Rare Events May Dominate Misalignment Risk](https://www.apolloresearch.ai/science/rare-events-may-dominate-misalignment-risk): in Apollo's coding-agent sessions, the costliest 1% account for 20% of the estimated cost of agent mistakes. Bears on what a control setting should sample.
- [Chain of Thought Monitorability: A New and Fragile Opportunity for AI Safety](https://www.apolloresearch.ai/science/chain-of-thought-monitorability-a-new-and-fragile-opportunity-for-ai-safety): monitoring chains of thought for the intent to misbehave. Relevant to whether agent behaviour can be monitored.
- [Frontier models are capable of in-context scheming](https://www.apolloresearch.ai/science/frontier-models-are-capable-of-incontext-scheming) and [Stress testing deliberative alignment for anti-scheming training](https://www.apolloresearch.ai/science/stress-testing-deliberative-alignment-for-anti-scheming-training): Apollo's earlier scheming evaluations, a different setting from coding-agent control but the same idea of building tasks where misbehaviour can be measured.
- [The Watcher GitHub client](https://github.com/ApolloResearch/watcher-bin): the public part of Watcher, included here as a submodule.
- Tooling that may be useful for running attempts at scale: Apollo's [Inspect adoption post](https://www.apolloresearch.ai/blog/apollo-is-adopting-inspect) and its [vibe-code-inspect-eval-convertor](https://github.com/ApolloResearch/vibe-code-inspect-eval-convertor) repository (converting transcripts to Inspect's .eval format). I have not checked how either relates to Apollo's monitoring work.

### Hierarchical monitoring

- [Watcher: Technical Details for Teams](https://watcher.apolloresearch.ai/blog/monitor-coding-agents/): how Watcher works, with the grading pipeline that catches dangerous actions, trailing review, Analyzer and organisation-wide YAML configuration.
- [Apollo x Tailscale: Introducing "Watcher" for AI Oversight & Control](https://www.apolloresearch.ai/monitoring/introducing-watcher-for-ai-oversight): Watcher as an oversight layer that detects real-world safety and security failures before they become liabilities.
- [Apollo's product vision](https://www.apolloresearch.ai/monitoring/apollos-product-vision): building tools that make it easier to secure frontier AI agents.
- [What is Watcher by Apollo Research?](https://watcher.apolloresearch.ai/ai-agent-security/what-is-watcher-apollo-research/): runtime monitoring and control for AI coding agents, which agents it works with and how teams run it.
- [Watcher: An MDM for AI Agents](https://watcher.apolloresearch.ai/blog/mdm-for-coding-agents/): treating agents as untrusted endpoints, with organisation-wide policies and real-time monitoring.
- [Watcher is now self-serve](https://watcher.apolloresearch.ai/blog/watcher-self-serve/): free sign-up, with agents monitored on Apollo's cloud.
- [DNV case study](https://watcher.apolloresearch.ai/case-studies/dnv/): with Watcher's independent monitoring, DNV leaves coding agents unattended for over an hour in 10% of sessions, up from under 1%.
- The "Hierarchical monitors" and "Ensembles of monitors" paragraphs of the [research agenda](https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda). It reports early results that ensembles beat the fancier agentic and debate methods.

### Fine-tuning a monitor

Apollo has published little about its own fine-tuned monitors beyond the research agenda, which describes its recipe (distil reasoning from a frontier model into an open-weights model with SFT, then RL) and says early results are encouraging. What I found that is close:

- [Evaluating LLM Calibration for Coding-Agent Monitoring](https://www.apolloresearch.ai/monitoring/evaluating-llm-calibration-for-coding-agent-monitoring): 16 LLMs scoring coding-agent trajectories on a 1 to 10 severity scale across three datasets and five failure modes. The prompted-monitor baseline a fine-tuned model would be compared with.
- [What makes a good monitoring prompt?](https://www.apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt): principles for high-quality prompts, using a 1 to 10 severity scale and full-trajectory scoring instead of real-time binary prompts.
- [Detecting Strategic Deception Using Linear Probes](https://www.apolloresearch.ai/science/detecting-strategic-deception-using-linear-probes) and its code, [deception-detection](https://github.com/ApolloResearch/deception-detection): white-box monitors trained on a model's activations rather than on text. A different kind of trained monitor, so only loosely related.
- I found no Apollo-published monitor models or datasets on Hugging Face (searched on 2026-12-14), so the "large dataset of coding agent failures" in the posting does not appear to be public.

### Not included

Apollo's interpretability repositories (`apd`, `e2e_sae`, `rib`), its RL-dynamics work and its general policy and governance papers are public Apollo work, but I could not tie them to any of the four projects.





REPRESENTATIVE PROJECTS
Red-team our control protocols: Design attack strategies that try to get an AI agent past our monitors without being caught, and measure how often our defences stop them.
Build a control setting for coding agents: Create realistic software environments where an agent gets a normal task plus a hidden harmful side task (e.g. leaking a secret). Make it easy to run thousands of attempts and score which ones our monitors catch.

Hierarchical monitoring for coding agent security: Design a multi-layer monitoring system for detecting security vulnerabilities introduced by coding agents. Start by cataloging common security failure modes (e.g., hardcoded credentials, SQL injection vulnerabilities, insecure API calls). Build specialized monitors for each category, then create a hierarchical system where fast, efficient first-pass monitors flag potentially problematic code for deeper investigation by more sophisticated monitors. 

Fine-tune an open-source model to be a great monitor: Fine-tune a model on our large dataset of coding agent failures with high-quality labels. Compare techniques, measure how well they generalise to held-out data, and compare against prompted monitors on accuracy, cost and latency.
search for all the projects they have in relation to this and add them to the below section in the markdown file below what is generated