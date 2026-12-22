# Red-teaming projects

> **Red-team our control protocols:** Design attack strategies that try to get an AI agent past our monitors without being caught, and measure how often our defences stop them.

Source: a representative project in Apollo Research's [AI Monitoring job posting](https://jobs.lever.co/apolloresearch/1f25075a-e4e3-4975-a970-0869fe70b909).

## Related work by Apollo

- [Red-teaming auto mode](https://www.apolloresearch.ai/monitoring/pilot-automode-campaign)
- [Reflections from red-teaming Codex auto-review](https://www.apolloresearch.ai/monitoring/reflections-from-red-teaming-codex-auto-review)
- [A scalable monitoring research agenda](https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda): the "Red-teaming" and "Adversarial games" sections

## Watcher test bench

[`watcher-demo/`](watcher-demo) sends risky and harmless coding-agent actions through Apollo's real Watcher program on a free Kaggle GPU, with an open model standing in for Apollo's private grader, and shows what Watcher stopped on a dashboard.

**Guide:** [`docs/index.html`](docs/index.html) has the architecture diagram, setup steps, screenshots of every dashboard page and the method's limits. Open it in a browser after cloning (GitHub shows HTML files as source).

![Dashboard overview](docs/screenshots/01-overview.png)

### System design

Four diagrams, from the platform all four dashboards share down to the Watcher test bench itself. They are drawn by [ops/diagrams/build.py](../ops/diagrams/build.py) and appear in the write-up too.

![The platform: a control plane on the laptop, Kaggle, GitHub and Vercel](docs/blog/img/platform.svg)

![Lifecycle of a run, and each project's quality gates](docs/blog/img/lifecycle.svg)

![the Watcher test bench: what happens inside one run](docs/blog/img/rt-job.svg)

![the Watcher test bench: how the dashboard is served on the laptop and on Vercel](docs/blog/img/rt-serving.svg)
