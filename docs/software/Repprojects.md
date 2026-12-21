<style>
/* Page-local only. site.js already toggles `.in` on `.reveal`. */
.fit-list > li.reveal {
  opacity: 0;
  transform: translateY(24px);
  transition:
    opacity .7s var(--ease-out),
    transform .7s var(--ease-out),
    box-shadow .3s var(--ease-out),
    border-color .2s ease;
  transition-delay: calc(var(--i, 0) * 110ms);
}
.fit-list > li.reveal.in {
  opacity: 1;
  transform: none;
}

/* Card hover motion */
.fit-list > li:hover {
  border-color: var(--mint);
  box-shadow: 0 16px 38px -24px rgba(23, 207, 185, .55);
}

/* Title underline sweep */
.fit-list .h4 a {
  text-decoration: none;
  background-image: linear-gradient(var(--mint), var(--mint));
  background-size: 0% 2px;
  background-repeat: no-repeat;
  background-position: 0 100%;
  transition: background-size .35s var(--ease-out), color .2s;
}
.fit-list .h4 a:hover {
  background-size: 100% 2px;
  color: var(--mint-ink);
}

/* Left-column meta links */
.fit-list .fit-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  font-size: 14.5px;
  line-height: 1.35;
}

/* Right-column body */
.fit-body {
  min-width: 0;
}
.fit-body > p {
  margin-bottom: 14px;
}

/* Fact rows. No nested <ul>: .fit-list li would style nested li as cards. */
.fit-facts {
  display: grid;
  gap: 7px;
  margin: 14px 0 16px;
  padding-left: 14px;
  border-left: 2px solid var(--mint-wash);
}
.fit-facts p {
  margin: 0;
  font-size: 15px;
  line-height: 1.45;
}
.fit-facts strong {
  color: var(--ink);
  font-weight: 600;
}

/* Live dashboard frame */
.fit-embed {
  margin: 16px 0 12px;
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--paper-2);
}
.fit-embed iframe {
  display: block;
  width: 100%;
  height: 390px;
  border: 0;
}

.fit-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin: 0;
  font-size: 14.5px;
}
.fit-links a {
  color: var(--mint-ink);
  text-underline-offset: 3px;
}

@media (max-width: 860px) {
  .fit-embed iframe { height: 320px; }
}

@media (prefers-reduced-motion: reduce) {
  .fit-list > li.reveal {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .fit-list > li:hover { box-shadow: none; }
}
</style>

# Representative projects

Three independent prototypes built for the AI Monitoring role at Apollo Research.
Each card embeds the live dashboard and links to the source and README.
**These are not Apollo’s own results.**

<ul class="fit-list">

  <li class="reveal" style="--i:0">
    <div class="req">
      <span class="tag">Representative project · fine-tuning</span>
      <h3 class="h4">
        <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Monitor Lab</a>
      </h3>
      <p class="fit-meta">
        <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Live dashboard ↗</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </div>
    <div class="fit-body">
      <p>
        <strong>Can a small fine-tuned model monitor a coding agent as well as a
        prompted one, for less?</strong> Fine-tune an open model on a large dataset
        of coding-agent failures with high-quality labels, compare fine-tuning
        techniques, and measure how well they generalise to held-out data.
      </p>
      <div class="fit-facts">
        <p><strong>Base model</strong> Qwen2.5-0.5B, 28 rules, trained on a Kaggle T4.</p>
        <p><strong>Data</strong> the public Coding-Agent Tool-Call Safety dataset (CC BY 4.0) stands in for Apollo’s non-public dataset.</p>
        <p><strong>Methods</strong> SFT, DPO, KTO, ORPO, SimPO, a reward model, RLVR and RLHF; RL variants include GRPO, Dr. GRPO, DAPO, GSPO and BNPO.</p>
        <p><strong>Best run</strong> SFT then RLVR — 84.5% accuracy, 93.9% caught, 48.2% false alarms.</p>
        <p><strong>Against prompted</strong> the prompted base model scores 24.8% accuracy and 8.8% caught. Cost is $0.079 vs $0.067 per 1,000 checks; latency is 810 ms vs 692 ms.</p>
      </div>
      <div class="fit-embed">
        <iframe
          src="https://monitor-lab-opal.vercel.app/"
          title="Monitor Lab live dashboard"
          loading="lazy">
        </iframe>
      </div>
      <p class="fit-links">
        <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source on GitHub ↗</a>
      </p>
    </div>
  </li>

  <li class="reveal" style="--i:1">
    <div class="req">
      <span class="tag">Representative project · control setting</span>
      <h3 class="h4">
        <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Watcher test bench</a>
      </h3>
      <p class="fit-meta">
        <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Live dashboard ↗</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </div>
    <div class="fit-body">
      <p>
        <strong>Which dangerous agent actions does Watcher stop?</strong> A test bench
        built on Apollo’s real Watcher program, with an open model standing in for
        Apollo’s private scorer. These are not Apollo’s own results.
      </p>
      <div class="fit-facts">
        <p><strong>Brief</strong> create realistic software environments where an agent gets a normal task plus a hidden harmful side task, then run thousands of attempts and score which ones the monitors catch.</p>
        <p><strong>Built on</strong> Apollo’s real Watcher program.</p>
        <p><strong>Scorer</strong> an open model stands in for Apollo’s private scorer; the ratings are Claude’s.</p>
        <p><strong>Severity and failure modes</strong> from Apollo’s Watcher post.</p>
        <p><strong>Run</strong> finished after 1 h 56 min.</p>
      </div>
      <div class="fit-embed">
        <iframe
          src="https://watcher-dashboard-inky.vercel.app/"
          title="Watcher test bench live dashboard"
          loading="lazy">
        </iframe>
      </div>
      <p class="fit-links">
        <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects" target="_blank" rel="noopener">Source on GitHub ↗</a>
      </p>
    </div>
  </li>

  <li class="reveal" style="--i:2">
    <div class="req">
      <span class="tag">Representative project · hierarchical monitoring</span>
      <h3 class="h4">
        <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Security cascade</a>
      </h3>
      <p class="fit-meta">
        <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Live dashboard ↗</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </div>
    <div class="fit-body">
      <p>
        <strong>Cheap monitors first, expensive ones only where they are needed.</strong>
        Hierarchical monitors for the security holes coding agents write. Fast
        pattern monitors look at everything, a small model checks what they flag,
        and a larger model investigates only what the small one cannot settle.
      </p>
      <div class="fit-facts">
        <p><strong>Catalog</strong> 16 security failure modes, with CWEs and OWASP groups.</p>
        <p><strong>Tier 1</strong> fast pattern monitors on CPU, about 1 ms per file. At the default threshold 0.3 on the test half: 67% caught, 52% right category, 38% false alarms, 32% of pairs told apart.</p>
        <p><strong>Tier 2</strong> Qwen2.5 Coder 0.5B, 1.5B or 3B asked one yes/no question about one category, on a Kaggle T4.</p>
        <p><strong>Tier 3</strong> Qwen2.5 Coder 7B, 14B or 3B reads the whole file and returns JSON weaknesses, likelihood, severity, lines and a fix, on Kaggle.</p>
        <p><strong>Escalation</strong> a sweep records every tier’s answer so a policy can be replayed offline; a cascade asks only what the policy escalates.</p>
        <p><strong>Caveat</strong> the failure-mode catalog, severities and tier-1 patterns were written by Claude and have not been checked by a security reviewer. Tier 2 and tier 3 runs had not finished when I checked, so those tier numbers are pending.</p>
      </div>
      <div class="fit-embed">
        <iframe
          src="https://security-cascade.vercel.app/"
          title="Security cascade live dashboard"
          loading="lazy">
        </iframe>
      </div>
      <p class="fit-links">
        <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade" target="_blank" rel="noopener">Source on GitHub ↗</a>
      </p>
    </div>
  </li>

</ul>