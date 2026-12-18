# Hierarchical projects

> **Hierarchical monitoring for coding agent security:** Design a multi-layer monitoring system for detecting security vulnerabilities introduced by coding agents. Start by cataloging common security failure modes (e.g., hardcoded credentials, SQL injection vulnerabilities, insecure API calls). Build specialized monitors for each category, then create a hierarchical system where fast, efficient first-pass monitors flag potentially problematic code for deeper investigation by more sophisticated monitors.

Source: a representative project in Apollo Research's [AI Monitoring job posting](https://jobs.lever.co/apolloresearch/1f25075a-e4e3-4975-a970-0869fe70b909).

## Related work by Apollo

- [Announcing Watcher Live](https://watcher.apolloresearch.ai/blog/announcing-watcher-live/)
- [Watcher: Technical Details for Teams](https://watcher.apolloresearch.ai/blog/monitor-coding-agents/)
- [What makes a good monitoring prompt?](https://www.apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt)
- [A scalable monitoring research agenda](https://www.apolloresearch.ai/monitoring/a-scalable-monitoring-research-agenda): "Hierarchical monitors" under "Basic techniques"

## Security cascade

[security-cascade/](security-cascade/) is an initial prototype of this project: a catalog of 16 security failure modes, a fast pattern monitor for each, small code-model specialists, and a larger code-model investigator, joined by an escalation policy that you design on a dashboard and replay over recorded answers. Tier 1 runs locally; tiers 2 and 3 run on Kaggle. Start it with `./start.sh` in that folder and open http://localhost:8600. See its [README](security-cascade/README.md).
