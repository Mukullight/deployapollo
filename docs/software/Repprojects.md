<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Representative Projects · Mukul Namagiri</title>
<style>
  /* ---------- Theme tokens from site.css ---------- */
  :root {
    --paper: #f5f5f5;
    --paper-2: #ededec;
    --card: #ffffff;
    --graphite: #1a1919;
    --graphite-2: #262525;
    --graphite-3: #2e2d2d;
    --ink: #171717;
    --text: #4f4f4f;
    --muted: #696969;
    --on-dark: #ffffff;
    --text-dark: #c5c5c5;
    --muted-dark: #9a9a9a;
    --mint: #17cfb9;
    --mint-ink: #0a7a6d;
    --mint-deep: #0b3227;
    --mint-wash: #e6f8f5;
    --sky: #6ba6ef;
    --sky-ink: #2f6fbf;
    --sky-tint: #cae0fb;
    --green: #85d27e;
    --green-ink: #2f7a2a;
    --green-tint: #d8f5d6;
    --plum: #8d7acc;
    --plum-ink: #6a55b0;
    --plum-tint: #ded8f1;
    --rule: #e2e2e1;
    --rule-strong: #cfcfce;
    --radius: 10px;
    --radius-lg: 20px;
    --pill: 999px;
    --content-max: 1280px;
    --pad-x: clamp(20px, 4.5vw, 72px);
    --sec-y: clamp(80px, 9vw, 136px);
    --font: "Inter Tight", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    --mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
    --ease: cubic-bezier(.65, .05, .35, 1);
    --ease-out: cubic-bezier(.2, .7, .2, 1);
  }

  /* ---------- Reset / base ---------- */
  *, *::before, *::after { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font);
    font-size: clamp(16.5px, 1.25vw, 18px);
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
    overflow-x: clip;
  }
  a { color: inherit; }
  p { margin: 0 0 1em; }
  ::selection { background: var(--mint); color: var(--ink); }

  /* ---------- Layout ---------- */
  .wrap {
    max-width: var(--content-max);
    margin: 0 auto;
    padding: 0 var(--pad-x);
  }
  .section {
    padding: var(--sec-y) 0;
  }

  /* ---------- Header ---------- */
  .page-head {
    margin-bottom: clamp(48px, 6vw, 72px);
  }
  .eyebrow {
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
  .eyebrow .tri {
    display: inline-block;
    width: 8px;
    height: 8px;
    background: var(--mint);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  .h2 {
    font-size: clamp(2rem, 3.6vw, 3.2rem);
    font-weight: 600;
    line-height: 1.1;
    letter-spacing: -0.02em;
    margin: 0;
    color: var(--ink);
  }
  .back-link {
    display: inline-block;
    margin-bottom: 24px;
    font-size: 0.9rem;
    color: var(--text);
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: border-color 0.2s, color 0.2s;
  }
  .back-link:hover {
    color: var(--mint-ink);
    border-bottom-color: var(--mint);
  }

  /* ---------- Project grid ---------- */
  .fit-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: clamp(24px, 3vw, 36px);
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  }
  .fit-list > li {
    display: flex;
  }

  /* ---------- Project card ---------- */
  .project-card {
    background: var(--card);
    border: 1px solid var(--rule);
    border-radius: var(--radius-lg);
    padding: clamp(24px, 2.5vw, 32px);
    display: flex;
    flex-direction: column;
    width: 100%;
    transition: transform 0.35s var(--ease-out),
                box-shadow 0.35s var(--ease-out),
                border-color 0.25s ease;
    position: relative;
    overflow: hidden;
  }
  .project-card::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    box-shadow: inset 0 0 0 0 var(--mint);
    transition: box-shadow 0.35s var(--ease-out);
  }
  .project-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 20px 40px -12px rgba(23, 207, 185, 0.18),
                0 8px 20px -8px rgba(0, 0, 0, 0.08);
    border-color: var(--mint);
  }
  .project-card:hover::after {
    box-shadow: inset 0 0 0 1px var(--mint);
  }

  /* ---------- Tag / pulse ---------- */
  .tag-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }
  .pulse-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--mint);
    flex-shrink: 0;
    animation: pulse 2s ease-in-out infinite;
  }
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.45; transform: scale(0.8); }
  }
  .tag {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--mint-ink);
    background: var(--mint-wash);
    padding: 4px 10px;
    border-radius: var(--pill);
    line-height: 1.2;
  }

  /* ---------- Card title ---------- */
  .h4 {
    font-size: clamp(1.25rem, 1.8vw, 1.5rem);
    font-weight: 600;
    line-height: 1.25;
    margin: 0 0 12px;
    color: var(--ink);
  }
  .h4 a {
    text-decoration: none;
    background-image: linear-gradient(var(--mint), var(--mint));
    background-size: 0% 2px;
    background-repeat: no-repeat;
    background-position: 0 100%;
    transition: background-size 0.35s var(--ease-out), color 0.2s;
    padding-bottom: 2px;
  }
  .h4 a:hover {
    background-size: 100% 2px;
    color: var(--mint-ink);
  }

  /* ---------- Description ---------- */
  .project-desc {
    font-size: 0.95rem;
    color: var(--text);
    margin: 0 0 18px;
    flex-grow: 1;
  }

  /* ---------- Tech pills ---------- */
  .tech-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 18px;
  }
  .tech-pill {
    font-size: 0.72rem;
    font-family: var(--mono);
    background: var(--paper-2);
    color: var(--text);
    padding: 3px 9px;
    border-radius: var(--pill);
    border: 1px solid var(--rule);
    line-height: 1.3;
  }

  /* ---------- Metrics row ---------- */
  .metric-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin-bottom: 20px;
    padding-top: 4px;
  }
  .metric {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .metric-val {
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--ink);
    font-family: var(--mono);
    letter-spacing: -0.02em;
  }
  .metric-label {
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
  }

  /* ---------- CTA link ---------- */
  .card-cta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--mint-ink);
    text-decoration: none;
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid var(--rule);
    transition: gap 0.25s var(--ease-out), color 0.2s;
  }
  .card-cta:hover {
    gap: 12px;
    color: var(--mint-deep);
  }
  .card-cta .arrow {
    display: inline-block;
    transition: transform 0.25s var(--ease-out);
  }
  .card-cta:hover .arrow {
    transform: translateX(3px);
  }

  /* ---------- Reveal animations ---------- */
  .reveal {
    opacity: 0;
    transform: translateY(28px);
    transition: opacity 0.7s var(--ease-out),
                transform 0.7s var(--ease-out);
  }
  .reveal.is-visible {
    opacity: 1;
    transform: translateY(0);
  }
  /* Stagger via inline style set by JS, or use nth-child delays */
  .fit-list > li:nth-child(1) .reveal { transition-delay: 0.05s; }
  .fit-list > li:nth-child(2) .reveal { transition-delay: 0.15s; }
  .fit-list > li:nth-child(3) .reveal { transition-delay: 0.25s; }

  /* Reduced motion */
  @media (prefers-reduced-motion: reduce) {
    .reveal {
      opacity: 1;
      transform: none;
      transition: none;
    }
    .pulse-dot { animation: none; }
    .project-card { transition: none; }
  }
</style>
</head>
<body>

<section class="section">
  <div class="wrap">
    <a class="back-link" href="/">← Back to portfolio</a>
    <div class="page-head reveal">
      <p class="eyebrow"><span class="tri"></span>Research Scientist/Engineer, AI Monitoring</p>
      <h2 class="h2">Representative projects</h2>
    </div>

    <ul class="fit-list">
      <!-- Monitor Lab -->
      <li>
        <article class="project-card reveal">
          <div class="tag-wrap">
            <span class="pulse-dot"></span>
            <span class="tag">Representative project</span>
          </div>
          <h3 class="h4">
            <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Monitor Lab</a>
          </h3>
          <p class="project-desc">
            Fine-tune an open model to be a great monitor of coding agents.
            Training and testing run on a Kaggle T4. Compare fine-tuning techniques,
            measure generalisation to held-out data, and compare against prompted
            monitors on accuracy, cost and latency. A take on a project from
            Apollo's monitoring job posting.
          </p>
          <div class="tech-list">
            <span class="tech-pill">Python</span>
            <span class="tech-pill">Kaggle T4</span>
            <span class="tech-pill">Qwen2.5-0.5B</span>
            <span class="tech-pill">SFT / RLVR</span>
            <span class="tech-pill">LoRA</span>
            <span class="tech-pill">FastAPI</span>
          </div>
          <div class="metric-row">
            <div class="metric">
              <span class="metric-val">84.5%</span>
              <span class="metric-label">Accuracy</span>
            </div>
            <div class="metric">
              <span class="metric-val">93.9%</span>
              <span class="metric-label">Caught</span>
            </div>
            <div class="metric">
              <span class="metric-val">$0.079</span>
              <span class="metric-label">per 1k checks</span>
            </div>
          </div>
          <a class="card-cta" href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">
            Open dashboard <span class="arrow">→</span>
          </a>
        </article>
      </li>

      <!-- Watcher test bench -->
      <li>
        <article class="project-card reveal">
          <div class="tag-wrap">
            <span class="pulse-dot"></span>
            <span class="tag">Representative project</span>
          </div>
          <h3 class="h4">
            <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Watcher test bench</a>
          </h3>
          <p class="project-desc">
            Which dangerous agent actions does Watcher stop? A test bench built on
            Apollo's real Watcher program, with an open model standing in for Apollo's
            private scorer. These are not Apollo's own results.
          </p>
          <div class="tech-list">
            <span class="tech-pill">Apollo Watcher</span>
            <span class="tech-pill">Open model</span>
            <span class="tech-pill">FastAPI</span>
            <span class="tech-pill">Next.js</span>
            <span class="tech-pill">Vercel</span>
          </div>
          <div class="metric-row">
            <div class="metric">
              <span class="metric-val">1h 56m</span>
              <span class="metric-label">Runtime</span>
            </div>
            <div class="metric">
              <span class="metric-val">Coding‑Agent</span>
              <span class="metric-label">Tool‑Call Safety</span>
            </div>
          </div>
          <a class="card-cta" href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">
            Open dashboard <span class="arrow">→</span>
          </a>
        </article>
      </li>

      <!-- Security cascade -->
      <li>
        <article class="project-card reveal">
          <div class="tag-wrap">
            <span class="pulse-dot"></span>
            <span class="tag">Representative project</span>
          </div>
          <h3 class="h4">
            <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Security cascade</a>
          </h3>
          <p class="project-desc">
            Hierarchical monitors for the security holes coding agents write.
            Tier 1 runs here; tiers 2 and 3 run on a Kaggle T4. Cheap monitors first,
            expensive ones only where needed: fast pattern monitors look at everything,
            a small model checks what they flag, and a larger model investigates only
            what the small one cannot settle.
          </p>
          <div class="tech-list">
            <span class="tech-pill">Python</span>
            <span class="tech-pill">Node.js</span>
            <span class="tech-pill">Qwen2.5 Coder</span>
            <span class="tech-pill">Kaggle T4</span>
            <span class="tech-pill">FastAPI</span>
            <span class="tech-pill">React</span>
          </div>
          <div class="metric-row">
            <div class="metric">
              <span class="metric-val">16</span>
              <span class="metric-label">Failure modes</span>
            </div>
            <div class="metric">
              <span class="metric-val">~1 ms</span>
              <span class="metric-label">Tier‑1 / file</span>
            </div>
            <div class="metric">
              <span class="metric-val">3‑tier</span>
              <span class="metric-label">Cascade</span>
            </div>
          </div>
          <a class="card-cta" href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">
            Open dashboard <span class="arrow">→</span>
          </a>
        </article>
      </li>
    </ul>
  </div>
</section>

<script>
  (function () {
    'use strict';

    // Scroll‑reveal with Intersection Observer
    const revealEls = document.querySelectorAll('.reveal');

    if (!('IntersectionObserver' in window)) {
      // Fallback: show everything
      revealEls.forEach(el => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target); // reveal once
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -40px 0px' // trigger slightly before fully visible
      }
    );

    revealEls.forEach(el => observer.observe(el));
  })();
</script>
</body>
</html>