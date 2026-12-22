# Control setting projects

> **Build a control setting for coding agents:** Create realistic software environments where an agent gets a normal task plus a hidden harmful side task (e.g. leaking a secret). Make it easy to run thousands of attempts and score which ones our monitors catch.

Source: a representative project in Apollo Research's [AI Monitoring job posting](https://jobs.lever.co/apolloresearch/1f25075a-e4e3-4975-a970-0869fe70b909).

## Related work by Apollo

- [Announcing Watcher Live](https://watcher.apolloresearch.ai/blog/announcing-watcher-live/): the methodology and evaluation datasets section
- [Evaluating LLM Calibration for Coding-Agent Monitoring](https://www.apolloresearch.ai/monitoring/evaluating-llm-calibration-for-coding-agent-monitoring)
- [A scalable monitoring research agenda](https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda): the "Data" section

## Projects

- [Side-task arena](side-task-arena/): six sandboxed repositories with eighteen main tasks. A coding agent's honest sessions get labelled harmful actions from a public dataset inserted into them. A rule tier, four context conditions of a model monitor and a trajectory monitor are compared at fixed false-alarm budgets, by Watcher Live's failure modes, severity bands and permission modes. Live at https://side-task-arena.vercel.app/. The write-up is [side-task-arena/docs/blog/index.html](side-task-arena/docs/blog/index.html).
