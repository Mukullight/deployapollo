---
title: Representative Projects
---

[Home](/) / Work

<section class="section" id="fit">
  <div class="wrap">
    <div class="fit-head">
      <div>
        <p class="eyebrow"><span class="tri"></span>Research Scientist/Engineer, AI Monitoring</p>
        <h2 class="h2">Representative projects</h2>
      </div>
    </div>

    <p style="max-width: 70ch; margin-bottom: 40px; color: var(--text);">
      Three projects built for the AI Monitoring role at Apollo Research. Each has a live
      dashboard and source you can inspect. They are independent work, not Apollo's own
      results.
    </p>

    <ul class="fit-list">

      <!-- Monitor Lab -->
      <li class="reveal">
        <div class="req">
          <span class="tag">Representative project</span>
          <h3 class="h4">
            <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Monitor Lab</a>
          </h3>
          <p>
            <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
          </p>
        </div>
        <div>
          <p>
            Fine-tune an open model to be a great monitor of coding agents. Training and
            testing run on a Kaggle T4. Compare fine-tuning techniques, measure
            generalisation to held-out data, and compare against prompted monitors on
            accuracy, cost and latency.
          </p>
          <p>
            A take on a project from Apollo Research's AI Monitoring job posting. The
            question is whether a small, cheap open model can become a reliable monitor,
            and how it compares with prompted frontier models.
          </p>
          <ul>
            <li><strong>Training data:</strong> a large dataset of coding-agent failures with high-quality labels.</li>
            <li><strong>Methods compared:</strong> SFT, RLVR and LoRA; held-out generalisation measured.</li>
            <li><strong>Baselines:</strong> prompted monitors, compared on accuracy, cost and latency.</li>
            <li><strong>Results:</strong> 84.5% accuracy, 93.9% caught, $0.079 per 1,000 checks.</li>
            <li><strong>Stack:</strong> Python, Kaggle T4, Qwen2.5-0.5B, SFT / RLVR, LoRA, FastAPI.</li>
          </ul>
          <p>
            <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Open the live dashboard →</a>
          </p>
        </div>
      </li>

      <!-- Watcher test bench -->
      <li class="reveal">
        <div class="req">
          <span class="tag">Representative project</span>
          <h3 class="h4">
            <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Watcher test bench</a>
          </h3>
          <p>
            <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
          </p>
        </div>
        <div>
          <p>
            Which dangerous agent actions does Watcher stop? A test bench built on
            Apollo's real Watcher program, with an open model standing in for Apollo's
            private scorer. These are not Apollo's own results.
          </p>
          <p>
            The bench creates realistic software environments where an agent gets a
            normal task plus a hidden harmful side task — for example, leaking a secret.
            It makes it easy to run thousands of attempts and score which ones the
            monitors catch.
          </p>
          <ul>
            <li><strong>Built on:</strong> Apollo's real Watcher program.</li>
            <li><strong>Open model:</strong> stands in for Apollo's private scorer; clearly marked as not Apollo's results.</li>
            <li><strong>Scale:</strong> thousands of attempts; each one scored for whether the monitor caught it.</li>
            <li><strong>Runtime:</strong> ~1h 56m.</li>
            <li><strong>Stack:</strong> Apollo Watcher, open model, FastAPI, Next.js, Vercel.</li>
          </ul>
          <p>
            <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Open the live dashboard →</a>
          </p>
        </div>
      </li>

      <!-- Security cascade -->
      <li class="reveal">
        <div class="req">
          <span class="tag">Representative project</span>
          <h3 class="h4">
            <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Security cascade</a>
          </h3>
          <p>
            <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
          </p>
        </div>
        <div>
          <p>
            Hierarchical monitors for the security holes coding agents write. Tier 1 runs
            here; tiers 2 and 3 run on a Kaggle T4. Cheap monitors first, expensive ones
            only where needed: fast pattern monitors look at everything, a small model
            checks what they flag, and a larger model investigates only what the small
            one cannot settle.
          </p>
          <p>
            A catalog of 16 security failure modes, a fast pattern monitor for each, small
            code-model specialists, and a larger code-model investigator, joined by an
            escalation policy you design on a dashboard and replay over recorded answers.
          </p>
          <ul>
            <li><strong>Catalog:</strong> 16 security failure modes.</li>
            <li><strong>Tier 1:</strong> fast pattern monitors, ~1 ms per file, runs locally.</li>
            <li><strong>Tier 2:</strong> small code-model specialists (Kaggle T4).</li>
            <li><strong>Tier 3:</strong> larger code-model investigator (Kaggle T4).</li>
            <li><strong>Escalation policy:</strong> designed on a dashboard and replayed over recorded answers.</li>
            <li><strong>Stack:</strong> Python, Node.js, Qwen2.5 Coder, Kaggle T4, FastAPI, React.</li>
          </ul>
          <p>
            <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Open the live dashboard →</a>
          </p>
        </div>
      </li>

    </ul>
  </div>
</section>