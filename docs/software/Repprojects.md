---
title: Representative Projects
---

<style>
/* ================================================================
   Representative Projects page — all rules scoped with .rp- prefix
   so they never collide with the theme's .fit-list or .req styles.
   ================================================================ */

.rp-list,
.rp-card,
.rp-head,
.rp-facts,
.rp-fact,
.rp-embed,
.rp-embed iframe { box-sizing: border-box; }

/* Page wrapper — centres content inside whatever container the theme gives us */
.rp-page {
  max-width: var(--content-max);
  margin: 0 auto;
}

/* Page header */
.rp-page .rp-h1 {
  font-size: clamp(2rem, 3.6vw, 3.2rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.02em;
  margin: 0 0 16px;
  color: var(--ink);
}
.rp-page .rp-intro {
  font-size: clamp(15px, 1.15vw, 17px);
  color: var(--text);
  max-width: 72ch;
  margin: 0 0 40px;
}
.rp-page .rp-intro strong { color: var(--ink); font-weight: 600; }

/* Eyebrow (fallback if the theme's .eyebrow is not loaded here) */
.rp-page .eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 0.82rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--mint-ink);
  margin: 0 0 14px;
}
.rp-page .eyebrow .tri {
  display: inline-block;
  width: 8px;
  height: 8px;
  background: var(--mint);
  clip-path: polygon(0 0, 100% 50%, 0 100%);
}

/* Project list — vertical stack of full-width cards */
.rp-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: clamp(24px, 3vw, 40px);
}

/* Card */
.rp-card {
  position: relative;
  background: var(--card);
  border: 1px solid var(--rule);
  border-radius: var(--radius-lg);
  padding: clamp(20px, 3vw, 40px);
  overflow: hidden;
  isolation: isolate;
}

/* Accent bar — sweeps in from the left when the card reveals */
.rp-card::before {
  content: "";
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 3px;
  background: var(--sky);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 1.1s var(--ease-out) 0.3s;
  z-index: 2;
}
.rp-card:nth-child(2)::before { background: var(--green); }
.rp-card:nth-child(3)::before { background: var(--plum); }
.rp-card.reveal.in::before { transform: scaleX(1); }

/* Reveal animation — site.js adds .in to .reveal when scrolled into view */
.rp-card.reveal {
  opacity: 0;
  transform: translateY(32px);
  transition:
    opacity 0.85s var(--ease-out) calc(var(--i, 0) * 120ms),
    transform 0.85s var(--ease-out) calc(var(--i, 0) * 120ms),
    border-color 0.25s ease,
    box-shadow 0.3s ease;
}
.rp-card.reveal.in {
  opacity: 1;
  transform: none;
}

/* Hover lift + mint glow (no delay, independent of reveal stagger) */
.rp-card:hover {
  border-color: var(--mint);
  box-shadow:
    0 24px 48px -32px rgba(23, 207, 185, 0.45),
    0 6px 18px -10px rgba(0, 0, 0, 0.08);
}

/* Header row: title on the left, links on the right */
.rp-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 24px;
  margin-bottom: 18px;
}
.rp-title-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

/* Tag pill (redeclared in case theme styling is scoped elsewhere) */
.rp-card .tag {
  display: inline-block;
  align-self: flex-start;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--mint-ink);
  background: var(--mint-wash);
  padding: 4px 10px;
  border-radius: var(--pill);
  line-height: 1.2;
}

/* Title */
.rp-card .h4 {
  font-size: clamp(1.35rem, 2.2vw, 1.75rem);
  font-weight: 600;
  line-height: 1.2;
  margin: 0;
  letter-spacing: -0.015em;
  color: var(--ink);
}
.rp-card .h4 a {
  text-decoration: none;
  color: inherit;
  background-image: linear-gradient(var(--mint), var(--mint));
  background-size: 0% 2px;
  background-repeat: no-repeat;
  background-position: 0 100%;
  transition: background-size 0.4s var(--ease-out), color 0.2s;
  padding-bottom: 2px;
}
.rp-card .h4 a:hover {
  background-size: 100% 2px;
  color: var(--mint-ink);
}

/* Link pills */
.rp-links {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.rp-links a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text);
  background: var(--paper-2);
  border: 1px solid var(--rule);
  border-radius: var(--pill);
  text-decoration: none;
  transition: color 0.2s, border-color 0.2s, background 0.2s, transform 0.2s;
}
.rp-links a:hover {
  color: var(--mint-ink);
  border-color: var(--mint);
  background: var(--mint-wash);
  transform: translateY(-1px);
}

/* Description */
.rp-desc {
  font-size: clamp(15px, 1.1vw, 16.5px);
  line-height: 1.55;
  color: var(--text);
  margin: 0 0 20px;
  max-width: 78ch;
}
.rp-desc strong { color: var(--ink); font-weight: 600; }

/* Facts grid — responsive, auto-fit chips */
.rp-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 10px;
  margin: 0 0 24px;
}
.rp-fact {
  padding: 12px 14px;
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--text);
}
.rp-fact strong {
  display: block;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--mint-ink);
  margin-bottom: 4px;
}

/* Dashboard frame — full width of the card, tall on desktop */
.rp-embed {
  position: relative;
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--paper-2);
  opacity: 0;
  transform: translateY(24px);
  transition:
    opacity 0.9s var(--ease-out) 0.2s,
    transform 0.9s var(--ease-out) 0.2s;
}
.rp-embed.loaded {
  opacity: 1;
  transform: none;
}
.rp-embed iframe {
  display: block;
  width: 100%;
  border: 0;
  background: var(--paper-2);
  height: 400px;
}
@media (min-width: 600px)  { .rp-embed iframe { height: 480px; } }
@media (min-width: 900px)  { .rp-embed iframe { height: 560px; } }
@media (min-width: 1200px) { .rp-embed iframe { height: 620px; } }

/* Subtle mint inner ring when loaded */
.rp-embed::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  box-shadow: inset 0 0 0 0 rgba(23, 207, 185, 0);
  transition: box-shadow 0.6s ease 0.3s;
}
.rp-embed.loaded::after {
  box-shadow: inset 0 0 0 1px rgba(23, 207, 185, 0.18);
}

/* Footer link row */
.rp-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 14px 0 0;
  font-size: 14px;
}
.rp-foot a {
  color: var(--mint-ink);
  text-underline-offset: 3px;
}
.rp-foot a:hover { color: var(--mint-deep); }

/* Responsive */
@media (max-width: 720px) {
  .rp-list { gap: 22px; }
  .rp-head { flex-direction: column; align-items: flex-start; }
  .rp-facts { grid-template-columns: 1fr; }
  .rp-card { padding: 20px; }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .rp-card.reveal,
  .rp-card.reveal.in {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .rp-card::before { transform: scaleX(1); transition: none; }
  .rp-embed {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .rp-embed::after { transition: none; }
  .rp-card:hover { box-shadow: none; }
  .rp-links a:hover { transform: none; }
}
</style>

<div class="rp-page">

  <p class="eyebrow"><span class="tri"></span>Research Scientist/Engineer, AI Monitoring</p>
  <h1 class="rp-h1">Representative projects</h1>
  <p class="rp-intro">
    Three independent prototypes built for the AI Monitoring role at Apollo Research.
    Each card embeds the live dashboard and links to the source and README.
    <strong>These are not Apollo's own results.</strong>
  </p>

  <ul class="rp-list">

    <!-- ================= Monitor Lab ================= -->
    <li class="rp-card reveal" style="--i:0">
      <div class="rp-head">
        <div class="rp-title-group">
          <span class="tag">Fine-tuning</span>
          <h3 class="h4">
            <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Monitor Lab</a>
          </h3>
        </div>
        <div class="rp-links">
          <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Live ↗</a>
          <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source ↗</a>
        </div>
      </div>

      <p class="rp-desc">
        <strong>Can a small fine-tuned model monitor a coding agent as well as a
        prompted one, for less?</strong> Fine-tune an open model on a large dataset
        of coding-agent failures with high-quality labels, compare fine-tuning
        techniques, and measure how well they generalise to held-out data.
      </p>

      <div class="rp-facts">
        <div class="rp-fact"><strong>Base model</strong>Qwen2.5-0.5B · 28 rules · Kaggle T4</div>
        <div class="rp-fact"><strong>Best run</strong>SFT then RLVR — 84.5% accuracy, 93.9% caught</div>
        <div class="rp-fact"><strong>vs. prompted</strong>Prompted base: 24.8% accuracy, 8.8% caught</div>
        <div class="rp-fact"><strong>Cost &amp; latency</strong>$0.079 / 1k checks · 810 ms / check</div>
      </div>

      <div class="rp-embed">
        <iframe
          src="https://monitor-lab-opal.vercel.app/"
          title="Monitor Lab live dashboard"
          loading="lazy"
          onload="this.parentNode.classList.add('loaded')">
        </iframe>
      </div>

      <p class="rp-foot">
        <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

    <!-- ================= Watcher test bench ================= -->
    <li class="rp-card reveal" style="--i:1">
      <div class="rp-head">
        <div class="rp-title-group">
          <span class="tag">Control setting</span>
          <h3 class="h4">
            <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Watcher test bench</a>
          </h3>
        </div>
        <div class="rp-links">
          <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Live ↗</a>
          <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects" target="_blank" rel="noopener">Source ↗</a>
        </div>
      </div>

      <p class="rp-desc">
        <strong>Which dangerous agent actions does Watcher stop?</strong> A test bench
        built on Apollo's real Watcher program, with an open model standing in for
        Apollo's private scorer. These are not Apollo's own results.
      </p>

      <div class="rp-facts">
        <div class="rp-fact"><strong>Brief</strong>Realistic software environments · hidden harmful side task · thousands of attempts</div>
        <div class="rp-fact"><strong>Built on</strong>Apollo's real Watcher program</div>
        <div class="rp-fact"><strong>Scorer</strong>Open model stands in for Apollo's private scorer</div>
        <div class="rp-fact"><strong>Run</strong>Finished after 1 h 56 min</div>
      </div>

      <div class="rp-embed">
        <iframe
          src="https://watcher-dashboard-inky.vercel.app/"
          title="Watcher test bench live dashboard"
          loading="lazy"
          onload="this.parentNode.classList.add('loaded')">
        </iframe>
      </div>

      <p class="rp-foot">
        <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

    <!-- ================= Security cascade ================= -->
    <li class="rp-card reveal" style="--i:2">
      <div class="rp-head">
        <div class="rp-title-group">
          <span class="tag">Hierarchical monitoring</span>
          <h3 class="h4">
            <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Security cascade</a>
          </h3>
        </div>
        <div class="rp-links">
          <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Live ↗</a>
          <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade" target="_blank" rel="noopener">Source ↗</a>
        </div>
      </div>

      <p class="rp-desc">
        <strong>Cheap monitors first, expensive ones only where they are needed.</strong>
        Hierarchical monitors for the security holes coding agents write. Fast
        pattern monitors look at everything, a small model checks what they flag,
        and a larger model investigates only what the small one cannot settle.
      </p>

      <div class="rp-facts">
        <div class="rp-fact"><strong>Catalog</strong>16 security failure modes</div>
        <div class="rp-fact"><strong>Tier 1</strong>Fast pattern monitors · ~1 ms / file · CPU</div>
        <div class="rp-fact"><strong>Tier 2</strong>Qwen2.5 Coder 0.5B–3B · Kaggle T4</div>
        <div class="rp-fact"><strong>Tier 3</strong>Qwen2.5 Coder 7B–14B investigator · Kaggle</div>
        <div class="rp-fact"><strong>Escalation</strong>Policy dashboard · replay over recorded answers</div>
        <div class="rp-fact"><strong>Caveat</strong>Failure catalog written by Claude, not reviewed by a security expert</div>
      </div>

      <div class="rp-embed">
        <iframe
          src="https://security-cascade.vercel.app/"
          title="Security cascade live dashboard"
          loading="lazy"
          onload="this.parentNode.classList.add('loaded')">
        </iframe>
      </div>

      <p class="rp-foot">
        <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

  </ul>
</div>