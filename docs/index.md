<section class="hero">
  <canvas aria-hidden="true"></canvas>
  <div class="lens" aria-hidden="true">
    <svg viewBox="0 0 640 640">
      <defs>
        <linearGradient id="lz-sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cae0fb" stop-opacity=".85"/><stop offset="1" stop-color="#cae0fb" stop-opacity=".08"/></linearGradient>
        <linearGradient id="lz-green" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#d8f5d6" stop-opacity=".9"/><stop offset="1" stop-color="#d8f5d6" stop-opacity=".06"/></linearGradient>
        <radialGradient id="lz-core"><stop offset="0" stop-color="#17cfb9" stop-opacity=".45"/><stop offset="1" stop-color="#17cfb9" stop-opacity="0"/></radialGradient>
        <path id="lz-path" d="M60 360a262 118 -18 1 0 524 0a262 118 -18 1 0 -524 0"/>
      </defs>
      <g class="lz-par" style="--k:.4">
        <g class="lz-rings">
          <ellipse cx="330" cy="322" rx="268" ry="236"/><ellipse cx="333" cy="322" rx="232" ry="204"/><ellipse cx="336" cy="321" rx="196" ry="172"/>
          <ellipse cx="338" cy="320" rx="160" ry="140"/><ellipse cx="340" cy="320" rx="124" ry="108"/><ellipse cx="342" cy="319" rx="88" ry="76"/><ellipse cx="344" cy="319" rx="52" ry="44"/>
        </g>
      </g>
      <g class="lz-ripples"><circle cx="330" cy="320" r="60"/><circle cx="330" cy="320" r="60"/><circle cx="330" cy="320" r="60"/></g>
      <g class="lz-par" style="--k:1"><g class="lz-a"><ellipse class="lz-shape" cx="292" cy="296" rx="150" ry="204" transform="rotate(28 292 296)" fill="url(#lz-sky)" stroke="#8fb9f2" pathLength="1"/></g></g>
      <g class="lz-par" style="--k:1.6"><g class="lz-b"><ellipse class="lz-shape" cx="368" cy="352" rx="150" ry="204" transform="rotate(28 368 352)" fill="url(#lz-green)" stroke="#9fd899" pathLength="1"/></g></g>
      <g class="lz-par" style="--k:.8">
        <use class="lz-orbit" href="#lz-path"/>
        <circle cx="330" cy="322" r="70" fill="url(#lz-core)"/>
        <circle class="lz-eye" cx="330" cy="322" r="7"/>
        <g class="lz-sat"><circle r="12" fill="url(#lz-core)"/><circle r="4.5"/><animateMotion dur="11s" repeatCount="indefinite" rotate="auto"><mpath href="#lz-path"/></animateMotion></g>
      </g>
    </svg>
  </div>
  <div class="wrap">
    <p class="hero-pill reveal"><span class="tri"></span><b>Prepared for Apollo Research</b> · Research Scientist/Engineer, AI Monitoring · San Francisco</p>
    <h1 class="display reveal" style="--d:.06s">Mukul Namagiri</h1>
    <p class="lead reveal" style="--d:.12s">I’m an AI safety engineer. I evaluate and red‑team language models, rebuild interpretability results to understand them, and build the pipelines experiments run on. I want to help make <span class="hl">AI monitoring</span> something people can trust.</p>
    <div class="actions reveal" style="--d:.18s">
      <a class="btn btn-primary" href="assets/Mukul_Namagiri_CV_Apollo.pdf" download>Download CV <span class="arr">↓</span></a>
      <a class="btn btn-light" href="about_me/me/">Read the cover letter <span class="arr">→</span></a>
    </div>
    <div class="hero-facts reveal" style="--d:.24s">
      <div><span>Applying for</span><strong>Research Scientist/Engineer, AI Monitoring</strong></div>
      <div><span>Office</span><strong>San Francisco · will relocate</strong></div>
      <div><span>Now</span><strong>AI Engineer at Sobha Realty · AI Developer at Factity</strong></div>
    </div>
  </div>
</section>

<section class="ticker" aria-label="Organisations and tools">
  <div class="wrap">
    <p class="ticker-label">Where I’ve worked and studied, and tools I use</p>
    <div class="ticker-frame">
      <div class="ticker-track">
        <span class="ticker-item"><img src="images/work/sobha-realty.svg" alt=""><small>Work</small>Sobha Realty</span>
        <span class="ticker-item"><img src="images/work/Fact-ity.png" alt=""><small>Work</small>Factity</span>
        <span class="ticker-item"><img src="images/work/figg.jpeg" alt=""><small>Work</small>Figg Wealth</span>
        <span class="ticker-item"><img src="images/work/blockchain.png" alt=""><small>Work</small>Blockchain Advisors</span>
        <span class="ticker-item"><img src="images/work/bcu.jpg" alt=""><small>Study</small>Birmingham City University</span>
        <span class="ticker-item"><img src="images/work/uni.png" alt=""><small>Research</small>Birla Institute of Technology</span>
        <span class="ticker-item"><img src="images/education/sds.png" alt=""><small>Volunteer</small>Society for Data Science</span>
        <span class="ticker-item"><img src="images/skills/inspect.png" alt="">Inspect</span>
        <span class="ticker-item"><img src="images/skills/promptfoo.png" alt="">Promptfoo</span>
        <span class="ticker-item"><img src="images/skills/garak.svg" alt="">Garak</span>
        <span class="ticker-item"><img src="images/skills/pyrit.png" alt="">PyRIT</span>
        <span class="ticker-item"><img src="images/skills/transformerlens.svg" alt="">TransformerLens</span>
        <span class="ticker-item"><img src="images/skills/saelens.svg" alt="">SAELens</span>
        <span class="ticker-item"><img src="images/skills/langfuse.png" alt="">Langfuse</span>
        <span class="ticker-item"><img src="images/skills/pytorch.svg" alt="">PyTorch</span>
        <span class="ticker-item"><img src="images/skills/huggingface.svg" alt="">Hugging Face</span>
      </div>
    </div>
  </div>
</section>

<section class="section dark" id="areas">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow reveal"><span class="tri"></span>Where my work sits</p>
        <h2 class="h2 reveal">Science, monitoring <span class="sec">and governance</span></h2>
      </div>
      <p class="side reveal">Apollo works in three areas. This is what I have done so far in each.<span class="hint"> Point at an area to see its work on the rings.</span></p>
    </div>
    <div class="areas">
      <nav class="rings reveal" aria-label="My work by area">
        <span class="ring r3"></span><span class="ring r2"></span><span class="ring r1"></span>
        <span class="sweep" aria-hidden="true"></span>
        <span class="ring-core"><i></i></span>
        <span class="ring-pill governance" style="--r:48%;--a:-90deg">Governance</span>
        <span class="ring-pill science" style="--r:35%;--a:-90deg">Science</span>
        <span class="ring-pill monitoring" style="--r:22%;--a:-90deg">Monitoring</span>
        <a class="bubble monitoring" style="--r:22%;--a:15deg" href="about_me/work_exp/#factity">Benchmarks tracker</a>
        <a class="bubble monitoring" style="--r:22%;--a:165deg" href="https://github.com/Factity/obfuscatedreplication" target="_blank" rel="noopener">Probe evasion</a>
        <a class="bubble monitoring" style="--r:22%;--a:90deg" href="software/skills/#ai-safety">Red‑teaming tools</a>
        <a class="bubble science" style="--r:35%;--a:-30deg" href="https://factity.github.io/endogenous-resist/final.html" target="_blank" rel="noopener">Steering resistance</a>
        <a class="bubble science" style="--r:35%;--a:210deg" href="https://factity.github.io/interpretability/final.html" target="_blank" rel="noopener">GRAM replication</a>
        <a class="bubble science" style="--r:35%;--a:70deg" href="https://mukullight.github.io/telugu/Untitled.html" target="_blank" rel="noopener">Superposition</a>
        <a class="bubble science" style="--r:35%;--a:110deg" href="https://factity.github.io/valuesdegeneration/model.html" target="_blank" rel="noopener">Model collapse</a>
        <a class="bubble governance" style="--r:48%;--a:35deg" href="https://factity.github.io/fairness/blogdragon" target="_blank" rel="noopener">Scaling policy</a>
        <a class="bubble governance" style="--r:48%;--a:145deg" href="https://factity.github.io/commonanity-analysis/graph.html" target="_blank" rel="noopener">EU AI Act × G7</a>
        <a class="bubble governance" style="--r:48%;--a:90deg" href="https://factity.github.io/nuclear/draft.html" target="_blank" rel="noopener">IAEA lessons</a>
      </nav>
      <div class="area-cards">
        <article class="area monitoring reveal">
          <div class="area-top"><span class="area-pill">Monitoring</span></div>
          <p>Testing models and the tools that watch them: evaluations, red‑teaming and observability.</p>
          <a class="feat" href="https://github.com/Factity/obfuscatedreplication" target="_blank" rel="noopener"><span class="feat-meta">In progress · Paper replication</span><span class="feat-title">Obfuscated activations: can an attacker hide a jailbreak from a latent‑space probe?<span class="arr">↗</span></span></a>
        </article>
        <article class="area science reveal" style="--d:.06s">
          <div class="area-top"><span class="area-pill">Science</span></div>
          <p>Understanding what happens inside models by rebuilding published results myself.</p>
          <a class="feat" href="https://factity.github.io/endogenous-resist/final.html" target="_blank" rel="noopener"><span class="feat-meta">A replication and a take · Interpretability</span><span class="feat-title">Endogenous steering resistance<span class="arr">↗</span></span></a>
        </article>
        <article class="area governance reveal" style="--d:.12s">
          <div class="area-top"><span class="area-pill">Governance</span></div>
          <p>Making AI rules easier to navigate, and reading history for lessons about risk.</p>
          <a class="feat" href="https://factity.github.io/commonanity-analysis/graph.html" target="_blank" rel="noopener"><span class="feat-meta">Interactive knowledge graph</span><span class="feat-title">EU AI Act × G7 Hiroshima Process<span class="arr">↗</span></span></a>
        </article>
      </div>
    </div>
  </div>
</section>

<section class="section" id="fit">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow reveal"><span class="tri"></span>Research Scientist/Engineer, AI Monitoring</p>
        <h2 class="h2 reveal">Representative <span class="sec">projects</span></h2>
      </div>
      <p class="side reveal">Four working monitoring dashboards. Each has a write-up that covers its design, results and every control. <a class="text-link" href="software/Repprojects/">All the details <span class="arr">→</span></a></p>
    </div>
    <div class="pf-list">
    <article class="pf green">
      <div class="pf-body">
        <p class="pf-no reveal"><span>01</span>Fine-tuning</p>
        <h3 class="pf-title reveal">Monitor Lab</h3>
        <p class="pf-desc reveal">Fine-tune an open model to be a great monitor of coding agents. Training and testing run on a Kaggle T4. Compare fine-tuning techniques, measure generalisation to held-out data, and compare against prompted monitors on accuracy, cost and latency. A take on a project from Apollo&#39;s monitoring job posting.</p>
        <ul class="chips reveal"><li class="chip">Fine-tuned monitor</li><li class="chip">Held-out generalisation</li><li class="chip">Accuracy · cost · latency</li></ul>
        <div class="pf-links reveal">
          <a class="btn btn-primary" href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Open the dashboard <span class="arr">↗</span></a>
          <a class="text-link" href="writeups/monitor-lab/">Read the write-up <span class="arr">→</span></a>
          <a class="text-link" href="writeups/monitor-lab/overview.html">Read the docs <span class="arr">→</span></a>
        </div>
      </div>
      <a class="pf-media reveal" href="writeups/monitor-lab/" aria-label="Monitor Lab: read the write-up">
        <span class="pf-frame">
          <span class="pf-bar"><i></i><i></i><i></i><span>monitor-lab-opal.vercel.app</span></span>
          <img src="images/home/ml.jpg" alt="The Monitor Lab dashboard overview page" loading="lazy" width="1200" height="750">
          <span class="pf-glare"></span>
        </span>
      </a>
    </article>
    <article class="pf sky">
      <div class="pf-body">
        <p class="pf-no reveal"><span>02</span>Red-teaming</p>
        <h3 class="pf-title reveal">Watcher test bench</h3>
        <p class="pf-desc reveal">Which dangerous agent actions does Watcher stop? A test bench built on Apollo&#39;s real Watcher program, with an open model standing in for Apollo&#39;s private scorer. These are not Apollo&#39;s own results.</p>
        <ul class="chips reveal"><li class="chip">Apollo Watcher</li><li class="chip">Open-model scorer</li><li class="chip">Severity thresholds</li></ul>
        <div class="pf-links reveal">
          <a class="btn btn-primary" href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Open the dashboard <span class="arr">↗</span></a>
          <a class="text-link" href="writeups/watcher-test-bench/">Read the write-up <span class="arr">→</span></a>
          <a class="text-link" href="writeups/watcher-test-bench/overview.html">Read the docs <span class="arr">→</span></a>
        </div>
      </div>
      <a class="pf-media reveal" href="writeups/watcher-test-bench/" aria-label="Watcher test bench: read the write-up">
        <span class="pf-frame">
          <span class="pf-bar"><i></i><i></i><i></i><span>watcher-dashboard-inky.vercel.app</span></span>
          <img src="images/home/wb.jpg" alt="The Watcher test bench dashboard overview page" loading="lazy" width="1200" height="750">
          <span class="pf-glare"></span>
        </span>
      </a>
    </article>
    <article class="pf plum">
      <div class="pf-body">
        <p class="pf-no reveal"><span>03</span>Hierarchical monitoring</p>
        <h3 class="pf-title reveal">Security cascade</h3>
        <p class="pf-desc reveal">Hierarchical monitors for the security holes coding agents write. Cheap monitors first, expensive ones only where needed: fast pattern monitors look at everything, a small model checks what they flag, and a larger model investigates only what the small one cannot settle. Tier 1 runs here; tiers 2 and 3 run on a Kaggle T4.</p>
        <ul class="chips reveal"><li class="chip">Three-tier cascade</li><li class="chip">Pattern monitors</li><li class="chip">Escalation policy</li></ul>
        <div class="pf-links reveal">
          <a class="btn btn-primary" href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Open the dashboard <span class="arr">↗</span></a>
          <a class="text-link" href="writeups/security-cascade/">Read the write-up <span class="arr">→</span></a>
          <a class="text-link" href="writeups/security-cascade/overview.html">Read the docs <span class="arr">→</span></a>
        </div>
      </div>
      <a class="pf-media reveal" href="writeups/security-cascade/" aria-label="Security cascade: read the write-up">
        <span class="pf-frame">
          <span class="pf-bar"><i></i><i></i><i></i><span>security-cascade.vercel.app</span></span>
          <img src="images/home/sc.jpg" alt="The Security cascade dashboard overview page" loading="lazy" width="1200" height="750">
          <span class="pf-glare"></span>
        </span>
      </a>
    </article>
    <article class="pf rose">
      <div class="pf-body">
        <p class="pf-no reveal"><span>04</span>Control setting</p>
        <h3 class="pf-title reveal">Side-task arena</h3>
        <p class="pf-desc reveal">A control setting for coding agents. A small coding model works on eighteen real tasks in six sandboxed repositories. Labelled harmful actions from a public dataset are inserted into its honest sessions, and every monitor is held to the same false-alarm budget. The question is what share of harm each one stops, by Watcher Live&#39;s failure modes and severities.</p>
        <ul class="chips reveal"><li class="chip">Sandboxed repositories</li><li class="chip">Inserted harmful actions</li><li class="chip">Context ablation</li></ul>
        <div class="pf-links reveal">
          <a class="btn btn-primary" href="https://side-task-arena.vercel.app/" target="_blank" rel="noopener">Open the dashboard <span class="arr">↗</span></a>
          <a class="text-link" href="writeups/side-task-arena/">Read the write-up <span class="arr">→</span></a>
          <a class="text-link" href="writeups/side-task-arena/overview.html">Read the docs <span class="arr">→</span></a>
        </div>
      </div>
      <a class="pf-media reveal" href="writeups/side-task-arena/" aria-label="Side-task arena: read the write-up">
        <span class="pf-frame">
          <span class="pf-bar"><i></i><i></i><i></i><span>side-task-arena.vercel.app</span></span>
          <img src="images/home/sa.jpg" alt="The Side-task arena dashboard's Method page" loading="lazy" width="1200" height="750">
          <span class="pf-glare"></span>
        </span>
      </a>
    </article>
    </div>
  </div>
</section>


<section class="section">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow reveal"><span class="tri"></span>Latest</p>
        <h2 class="h2 reveal">Research <span class="sec"></span></h2>
      </div>
      <p class="side reveal">Write‑ups and tools I built, all live. Twenty‑six more pieces are on the <a href="blog/">blog</a>.</p>
    </div>
    <div class="demos">
      <a class="demo reveal" href="https://factity.github.io/endogenous-resist/final.html" target="_blank" rel="noopener"><span class="demo-img"><img src="images/writing/steering.jpg" alt="" loading="lazy"></span><span class="label">Replication · Interpretability</span><h3 class="h3">Endogenous steering resistance</h3><p>Steering an LLM with unrelated activations, and correcting the generations that drift because of them.</p><span class="go">Read the replication ↗</span></a>
      <a class="demo reveal" style="--d:.06s" href="https://factity.github.io/interpretability/final.html" target="_blank" rel="noopener"><span class="demo-img"><img src="images/writing/gram.jpg" alt="" loading="lazy"></span><span class="label">Paper replication</span><h3 class="h3">GRAM: modular deployment</h3><p>Replication results for GRAM, one model that can forget on command.</p><span class="go">Read the replication ↗</span></a>
      <a class="demo reveal" style="--d:.12s" href="https://factity.github.io/commonanity-analysis/graph.html" target="_blank" rel="noopener"><span class="demo-img"><img src="images/writing/kg.jpg" alt="" loading="lazy"></span><span class="label">AI governance</span><h3 class="h3">EU AI Act × G7 Hiroshima Process</h3><p>An interactive knowledge graph comparing two AI governance frameworks.</p><span class="go">Open the graph ↗</span></a>
    </div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow reveal"><span class="tri"></span>Explore</p>
        <h2 class="h2 reveal">Everything <span class="sec">else</span></h2>
      </div>
    </div>
    <nav class="index-list" aria-label="Portfolio sections">
      <a class="index-row reveal" href="about_me/me/"><span class="no">01</span><span class="t">Cover letter</span><span class="d">Why Apollo, and what I’d bring to AI monitoring</span><span class="arr">→</span></a>
      <a class="index-row reveal" href="about_me/work_exp/"><span class="no">02</span><span class="t">Experience</span><span class="d">Sobha Realty, Factity, Figg Wealth, volunteering</span><span class="arr">→</span></a>
      <a class="index-row reveal" href="research/research/"><span class="no">03</span><span class="t">Research &amp; projects</span><span class="d">Replications, projects, open source and papers</span><span class="arr">→</span></a>
      <a class="index-row reveal" href="software/skills/"><span class="no">04</span><span class="t">Technical skills</span><span class="d">AI safety toolkit, engineering, customer work</span><span class="arr">→</span></a>
      <a class="index-row reveal" href="about_me/education/"><span class="no">05</span><span class="t">Education</span><span class="d">MSc AI (BCU), BSc Maths &amp; CS (BIT), awards</span><span class="arr">→</span></a>
      <a class="index-row reveal" href="blog/"><span class="no">06</span><span class="t">Blog</span><span class="d">Research, foundations and essays</span><span class="arr">→</span></a>
      <a class="index-row reveal" href="software/books/"><span class="no">07</span><span class="t">Bookshelf</span><span class="d">Books I’ve read</span><span class="arr">→</span></a>
    </nav>
  </div>
</section>
