---
title: Representative Projects
---

<style>
/* ============================================================
   All selectors scoped under .rp-page so they never collide
   with the theme's .fit-list, .req or Material defaults.
   No position:fixed, no z-index > 10, no transforms on
   ancestors of the theme's mobile drawer.
   ============================================================ */

.rp-page {
  width: 100%;
  max-width: var(--content-max, 1280px);
  margin: 0 auto;
  overflow-x: clip;          /* safety: no horizontal page scroll */
  isolation: auto;           /* explicitly NOT isolated */
}
.rp-page *, .rp-page *::before, .rp-page *::after {
  box-sizing: border-box;
}

/* ---------- Page header ---------- */
.rp-page .eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 0.82rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--mint-ink, #0a7a6d);
  margin: 0 0 14px;
}
.rp-page .eyebrow .tri {
  display: inline-block;
  width: 8px; height: 8px;
  background: var(--mint, #17cfb9);
  clip-path: polygon(0 0, 100% 50%, 0 100%);
}
.rp-page .rp-h1 {
  font-size: clamp(1.9rem, 4.5vw, 3.2rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.02em;
  margin: 0 0 16px;
  color: var(--ink, #171717);
}
.rp-page .rp-intro {
  font-size: clamp(15px, 1.1vw, 17px);
  color: var(--text, #4f4f4f);
  max-width: 72ch;
  margin: 0 0 clamp(28px, 4vw, 40px);
}
.rp-page .rp-intro strong { color: var(--ink, #171717); font-weight: 600; }

/* ---------- Project list ---------- */
.rp-page .rp-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: clamp(20px, 2.6vw, 36px);
}
.rp-page .rp-list > .rp-card {
  margin: 0;
  padding: clamp(18px, 2.5vw, 36px);
  list-style: none;
}

/* ---------- Card ---------- */
.rp-page .rp-card {
  position: relative;          /* for the accent bar; safe for drawer */
  width: 100%;
  background: var(--card, #fff);
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: var(--radius-lg, 20px);
  overflow: hidden;            /* clips the accent bar; does NOT break fixed */
}

/* Accent bar — sweeps in on reveal, clipped by overflow:hidden */
.rp-page .rp-card::before {
  content: "";
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 3px;
  background: var(--sky, #6ba6ef);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 1.1s var(--ease-out, cubic-bezier(.2,.7,.2,1)) 0.3s;
  pointer-events: none;
}
.rp-page .rp-card:nth-child(2)::before { background: var(--green, #85d27e); }
.rp-page .rp-card:nth-child(3)::before { background: var(--plum, #8d7acc); }
.rp-page .rp-card.reveal.in::before { transform: scaleX(1); }

/* Reveal — site.js adds .in when the card scrolls into view */
.rp-page .rp-card.reveal {
  opacity: 0;
  transform: translateY(28px);
  transition:
    opacity 0.85s var(--ease-out, cubic-bezier(.2,.7,.2,1)) calc(var(--i, 0) * 110ms),
    transform 0.85s var(--ease-out, cubic-bezier(.2,.7,.2,1)) calc(var(--i, 0) * 110ms),
    border-color 0.25s ease,
    box-shadow 0.3s ease;
}
.rp-page .rp-card.reveal.in {
  opacity: 1;
  transform: none;
}
.rp-page .rp-card:hover {
  border-color: var(--mint, #17cfb9);
  box-shadow:
    0 22px 44px -30px rgba(23, 207, 185, 0.45),
    0 6px 18px -10px rgba(0, 0, 0, 0.08);
}

/* ---------- Card head ---------- */
.rp-page .rp-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 20px;
  margin-bottom: 18px;
}
.rp-page .rp-title-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  flex: 1 1 260px;
}
.rp-page .rp-card .tag {
  display: inline-block;
  align-self: flex-start;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--mint-ink, #0a7a6d);
  background: var(--mint-wash, #e6f8f5);
  padding: 4px 10px;
  border-radius: 999px;
  line-height: 1.2;
}
.rp-page .rp-card .h4 {
  font-size: clamp(1.3rem, 2.4vw, 1.75rem);
  font-weight: 600;
  line-height: 1.2;
  margin: 0;
  letter-spacing: -0.015em;
  color: var(--ink, #171717);
}
.rp-page .rp-card .h4 a {
  text-decoration: none;
  color: inherit;
  background-image: linear-gradient(var(--mint, #17cfb9), var(--mint, #17cfb9));
  background-size: 0% 2px;
  background-repeat: no-repeat;
  background-position: 0 100%;
  transition: background-size 0.4s var(--ease-out, cubic-bezier(.2,.7,.2,1)), color 0.2s;
  padding-bottom: 2px;
}
.rp-page .rp-card .h4 a:hover {
  background-size: 100% 2px;
  color: var(--mint-ink, #0a7a6d);
}

/* ---------- Link pills ---------- */
.rp-page .rp-links {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.rp-page .rp-links a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 14px;
  min-height: 36px;                /* comfortable on desktop */
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text, #4f4f4f);
  background: var(--paper-2, #ededec);
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: 999px;
  text-decoration: none;
  transition: color 0.2s, border-color 0.2s, background 0.2s, transform 0.2s;
  -webkit-tap-highlight-color: transparent;
}
.rp-page .rp-links a:hover {
  color: var(--mint-ink, #0a7a6d);
  border-color: var(--mint, #17cfb9);
  background: var(--mint-wash, #e6f8f5);
  transform: translateY(-1px);
}
.rp-page .rp-links a:focus-visible {
  outline: 2px solid var(--mint, #17cfb9);
  outline-offset: 2px;
}

/* ---------- Description ---------- */
.rp-page .rp-desc {
  font-size: clamp(15px, 1.1vw, 16.5px);
  line-height: 1.55;
  color: var(--text, #4f4f4f);
  margin: 0 0 20px;
  max-width: 78ch;
}
.rp-page .rp-desc strong { color: var(--ink, #171717); font-weight: 600; }

/* ---------- Facts grid ---------- */
.rp-page .rp-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 10px;
  margin: 0 0 22px;
}
.rp-page .rp-fact {
  padding: 11px 13px;
  background: var(--paper, #f5f5f5);
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: var(--radius, 10px);
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--text, #4f4f4f);
  min-width: 0;
}
.rp-page .rp-fact strong {
  display: block;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--mint-ink, #0a7a6d);
  margin-bottom: 4px;
}

/* ---------- Dashboard frame ---------- */
.rp-page .rp-embed {
  position: relative;
  width: 100%;
  max-width: 100%;
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: var(--radius, 10px);
  overflow: hidden;
  background: var(--paper-2, #ededec);
  opacity: 0;
  transform: translateY(16px);
  transition:
    opacity 0.7s var(--ease-out, cubic-bezier(.2,.7,.2,1)) 0.2s,
    transform 0.7s var(--ease-out, cubic-bezier(.2,.7,.2,1)) 0.2s;
}
/* Dashboard fades in only once BOTH the card is revealed and the iframe loaded */
.rp-page .rp-card.reveal.in .rp-embed.loaded {
  opacity: 1;
  transform: none;
}
.rp-page .rp-embed iframe {
  display: block;
  width: 100%;
  max-width: 100%;
  border: 0;
  background: var(--paper-2, #ededec);
  /* Height scales with viewport: 300px floor → 620px ceiling */
  height: clamp(300px, 46vw + 140px, 620px);
}

/* Loading placeholder */
.rp-page .rp-embed-loading {
  position: absolute;
  inset: 0;
  display: none;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: var(--muted, #696969);
  background: var(--paper-2, #ededec);
  z-index: 1;
  pointer-events: none;
}
.rp-page .rp-embed.loading .rp-embed-loading { display: flex; }

/* Subtle mint inner ring once loaded */
.rp-page .rp-embed::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  box-shadow: inset 0 0 0 0 rgba(23, 207, 185, 0);
  transition: box-shadow 0.6s ease 0.3s;
}
.rp-page .rp-embed.loaded::after {
  box-shadow: inset 0 0 0 1px rgba(23, 207, 185, 0.18);
}

/* ---------- Footer links ---------- */
.rp-page .rp-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 14px 0 0;
  font-size: 14px;
}
.rp-page .rp-foot a {
  color: var(--mint-ink, #0a7a6d);
  text-underline-offset: 3px;
  transition: color 0.2s;
}
.rp-page .rp-foot a:hover { color: var(--mint-deep, #0b3227); }
.rp-page .rp-foot a:focus-visible {
  outline: 2px solid var(--mint, #17cfb9);
  outline-offset: 2px;
}

/* ============================================================
   Responsive breakpoints
   ============================================================ */

/* Short landscape phones — cap iframe height so the page stays scrollable */
@media (max-height: 520px) and (orientation: landscape) {
  .rp-page .rp-embed iframe { height: min(70vh, 360px); }
}

/* Small phones — bigger tap targets, stacked footer buttons */
@media (max-width: 600px) {
  .rp-page .rp-list > .rp-card { padding: 16px; }
  .rp-page .rp-head {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .rp-page .rp-links {
    width: 100%;
  }
  .rp-page .rp-links a {
    flex: 1 1 auto;
    min-height: 44px;            /* iOS tap-target guideline */
    padding: 10px 14px;
    font-size: 14px;
  }
  .rp-page .rp-facts { grid-template-columns: 1fr; }
  .rp-page .rp-foot {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .rp-page .rp-foot a {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 14px;
    background: var(--mint-wash, #e6f8f5);
    border: 1px solid var(--mint, #17cfb9);
    border-radius: var(--radius, 10px);
    font-weight: 500;
    text-decoration: none;
  }
}

/* Very narrow phones (≤ 360px) — reduce padding further */
@media (max-width: 360px) {
  .rp-page .rp-list > .rp-card { padding: 14px; }
  .rp-page .rp-embed iframe { height: clamp(280px, 46vw + 120px, 620px); }
}

/* Wide desktops — cap iframe so it doesn't dominate the page */
@media (min-width: 1200px) {
  .rp-page .rp-embed iframe { height: 620px; }
}

/* ============================================================
   Reduced motion — honour user preference
   ============================================================ */
@media (prefers-reduced-motion: reduce) {
  .rp-page .rp-card.reveal,
  .rp-page .rp-card.reveal.in {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .rp-page .rp-card::before { transform: scaleX(1); transition: none; }
  .rp-page .rp-embed {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .rp-page .rp-embed::after { transition: none; }
  .rp-page .rp-card:hover { box-shadow: none; }
  .rp-page .rp-links a:hover { transform: none; }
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

    <!-- Monitor Lab -->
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

      <div class="rp-embed loading">
        <div class="rp-embed-loading">Loading dashboard…</div>
        <iframe
          src="https://monitor-lab-opal.vercel.app/"
          title="Monitor Lab live dashboard"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
          onload="this.parentNode.classList.remove('loading');this.parentNode.classList.add('loaded');">
        </iframe>
      </div>

      <p class="rp-foot">
        <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

    <!-- Watcher test bench -->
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

      <div class="rp-embed loading">
        <div class="rp-embed-loading">Loading dashboard…</div>
        <iframe
          src="https://watcher-dashboard-inky.vercel.app/"
          title="Watcher test bench live dashboard"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
          onload="this.parentNode.classList.remove('loading');this.parentNode.classList.add('loaded');">
        </iframe>
      </div>

      <p class="rp-foot">
        <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

    <!-- Security cascade -->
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

      <div class="rp-embed loading">
        <div class="rp-embed-loading">Loading dashboard…</div>
        <iframe
          src="https://security-cascade.vercel.app/"
          title="Security cascade live dashboard"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
          onload="this.parentNode.classList.remove('loading');this.parentNode.classList.add('loaded');">
        </iframe>
      </div>

      <p class="rp-foot">
        <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

  </ul>
</div>

<noscript>
<style>
  .rp-page .rp-card.reveal { opacity: 1 !important; transform: none !important; }
  .rp-page .rp-embed { opacity: 1 !important; transform: none !important; }
  .rp-page .rp-embed-loading { display: none !important; }
</style>
</noscript>

<script>
(function () {
  'use strict';
  // Safety net: clear the loading overlay even if the iframe's onload never fires
  // (e.g. blocked content, very slow network, or iframe already cached before attach).
  var frames = document.querySelectorAll('.rp-page .rp-embed iframe');
  frames.forEach(function (frame) {
    var wrap = frame.parentNode;
    var done = function () {
      wrap.classList.remove('loading');
      wrap.classList.add('loaded');
    };
    frame.addEventListener('load', done);
    // 6 s fallback — show whatever is there rather than an endless spinner
    setTimeout(done, 6000);
  });
})();
</script>