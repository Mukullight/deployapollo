<section class="page-hero">
  <div class="wrap">
    <div class="crumbs"><a href="../../">Home</a><span>/</span><span>Work</span></div>
    <h1 class="reveal" style="--d:.06s">Research &amp; projects</h1>
    <p class="lead reveal" style="--d:.12s">The replication I’m working on now, things I’ve built, then my research and publications.</p>
    <span class="index-no" aria-hidden="true">03</span>
  </div>
</section>

<section class="section" id="replication" style="padding-top:clamp(24px,3vw,40px)">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow reveal"><span class="tri"></span>In progress · Monitoring</p>
        <h2 class="h2 reveal">Can a jailbreak hide <span class="sec">from a latent‑space probe?</span></h2>
      </div>
      <p class="side reveal">The replication I’m working on now, and the work closest to Apollo’s monitoring team.</p>
    </div>
    <article class="project" id="obfuscated-activations">
      <a class="project-media reveal" href="https://github.com/Factity/obfuscatedreplication" target="_blank" rel="noopener"><img src="../../images/writing/obfuscation.svg" alt="Illustration: a probe threshold separates benign and harmful activations, and harmful activations moved by an obfuscation attack cross to the benign side" loading="lazy"><span class="badge live">In progress</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">Paper replication · AI monitoring</span>
        <h2>Obfuscated Activations</h2>
        <p class="tagline">Replicating Bailey et al., <em>Obfuscated Activations Bypass LLM Latent‑Space Defenses</em> (2024).</p>
        <ul class="bullets">
          <li>The paper shows that an attacker can make a model produce harmful output while its activations look benign to the monitors reading them: probes, sparse autoencoders and out‑of‑distribution detectors.</li>
          <li><strong>Done so far:</strong> read and documented the full research codebase, and set up the first experiment. It trains logistic‑regression, MLP and mean‑difference probes and a Gaussian OOD detector, then measures their recall on GCG and PAIR jailbreaks at a 1% false‑positive rate.</li>
          <li><strong>Next:</strong> run the obfuscation attacks against those monitors and measure how much recall survives.</li>
        </ul>
        <ul class="chips"><li class="chip">PyTorch</li><li class="chip">Hydra</li><li class="chip">Llama 3</li><li class="chip">Gemma 2</li><li class="chip">Linear probes</li><li class="chip">SAEs</li><li class="chip">Weights &amp; Biases</li></ul>
        <div class="links">
          <a class="text-link" href="https://github.com/Factity/obfuscatedreplication" target="_blank" rel="noopener">Notes and code on GitHub <span>↗</span></a>
          <a class="text-link" href="https://arxiv.org/abs/2412.09565" target="_blank" rel="noopener">The paper on arXiv <span>↗</span></a>
        </div>
      </div>
    </article>
  </div>
</section>


<section class="section" id="projects">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow reveal"><span class="tri"></span>Projects</p>
        <h2 class="h2 reveal">Things <span class="sec">I’ve built</span></h2>
      </div>
      <p class="side reveal">Projects for work and on my own.</p>
    </div>

    <article class="project" id="flood-monitoring">
      <a class="project-media reveal" href="https://cmcl.onrender.com/" target="_blank" rel="noopener"><img src="../../images/flood.png" alt="Flood monitoring dashboard"><span class="badge live">Live</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">01 — Real‑time geospatial analytics</span>
        <h2>Flood Monitoring System</h2>
        <p class="tagline">Built at Factity for CMCL, in support of the Department for Environment, Food &amp; Rural Affairs.</p>
        <ul class="bullets">
          <li>A high‑precision dashboard processing real‑time metrics to alert flood stations with immediate warnings.</li>
          <li>Interactive GeoJSON maps and persistent storage monitor environmental variables for early intervention during critical weather.</li>
        </ul>
        <ul class="chips"><li class="chip">Python</li><li class="chip">Render Redis</li><li class="chip">Render PostgreSQL</li><li class="chip">Persistent disks</li><li class="chip">GeoJSON</li><li class="chip">Git CI/CD</li></ul>
        <div class="links">
          <a class="text-link" href="https://cmcl.onrender.com/" target="_blank" rel="noopener">Open live app <span>↗</span></a>
          <a class="text-link" href="https://www.linkedin.com/posts/mukul-namagiri-434427190_floodmonitoring-realtimeanalytics-defra-activity-7307723740283322369-v2I9" target="_blank" rel="noopener">Watch the demo <span>↗</span></a>
        </div>
      </div>
    </article>

    <article class="project" id="orange">
      <a class="project-media reveal" href="https://github.com/Mukullight/orange" target="_blank" rel="noopener"><img src="../../images/projects/orange.png" alt="Orange app screenshot" loading="lazy"><span class="badge">Social · LLM</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">02 — An AI‑based social network</span>
        <h2>Orange</h2>
        <p class="tagline">Converse, share interesting facts and fact‑check — powered by Mistral AI.</p>
        <ul class="bullets">
          <li>Users hold conversations, share facts and fact‑check each other, with Mistral AI improving interaction and accuracy.</li>
        </ul>
        <div class="links">
          <a class="text-link" href="https://github.com/Mukullight/orange" target="_blank" rel="noopener">Source on GitHub <span>↗</span></a>
          <a class="text-link" href="https://twitter.com/MNamagiri66052/status/1875149118647193815" target="_blank" rel="noopener">Demo on X <span>↗</span></a>
        </div>
      </div>
    </article>

    <article class="project" id="nullval">
      <a class="project-media reveal" href="https://github.com/Mukullight/nullvalue" target="_blank" rel="noopener"><img src="../../images/projects/nullval.png" alt="NullVal library" loading="lazy"><span class="badge">Python library</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">03 — Data cleaning library</span>
        <h2>NullVal</h2>
        <p class="tagline">Principled treatment of null values and outliers.</p>
        <ul class="bullets">
          <li>Several methods for handling null values and outliers.</li>
          <li>Numerical techniques that choose the right replacement values for your dataframe.</li>
        </ul>
        <div class="links">
          <a class="text-link" href="https://github.com/Mukullight/nullvalue" target="_blank" rel="noopener">Source on GitHub <span>↗</span></a>
          <a class="text-link" href="https://twitter.com/MNamagiri66052/status/1882516189378994420" target="_blank" rel="noopener">Demo on X <span>↗</span></a>
        </div>
      </div>
    </article>

    <article class="project" id="rag-engine">
      <a class="project-media reveal" href="https://twitter.com/MNamagiri66052/status/1875149582902170065" target="_blank" rel="noopener"><img src="../../images/projects/RAG.png" alt="RAG engine screenshot" loading="lazy"><span class="badge">Local LLM</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">04 — Retrieval‑augmented generation</span>
        <h2>RAG Engine</h2>
        <p class="tagline">Built at Factity: answers from your own documents on a locally run LLM, with OCR to pull text out of scans.</p>
        <ul class="bullets">
          <li>Lets users query a knowledge base for topic‑specific responses.</li>
          <li>A local LLM reads and processes each document, weighs its importance and generates a more relevant answer.</li>
          <li>OCR extracts text from uploaded documents and puts it into the format you need.</li>
        </ul>
        <ul class="chips"><li class="chip">LangChain</li><li class="chip">Ollama</li><li class="chip">SageMaker</li><li class="chip">S3</li><li class="chip">Google Storage</li><li class="chip">Django</li><li class="chip">Hugging Face</li><li class="chip">Transformers</li></ul>
        <div class="links">
          <a class="text-link" href="https://twitter.com/MNamagiri66052/status/1875149582902170065" target="_blank" rel="noopener">Demo on X <span>↗</span></a>
        </div>
      </div>
    </article>

    <article class="project" id="character-ai">
      <a class="project-media reveal" href="https://twitter.com/MNamagiri66052/status/1875149476450775414" target="_blank" rel="noopener"><img src="../../images/projects/dost.jpg" alt="Character AI" loading="lazy"><span class="badge">NLP · Style</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">05 — Persona modelling</span>
        <h2>Character AI</h2>
        <p class="tagline">Responses in the voice of Dostoevsky’s characters.</p>
        <ul class="bullets">
          <li>Trained on a corpus of Dostoevsky’s texts to reproduce his psychological depth, complex sentences and rich, sometimes dark vocabulary.</li>
          <li>Replies use rhetorical questions, introspection and a nuanced approach to morality.</li>
        </ul>
        <div class="links">
          <a class="text-link" href="https://twitter.com/MNamagiri66052/status/1875149476450775414" target="_blank" rel="noopener">Demo on X <span>↗</span></a>
        </div>
      </div>
    </article>

    <article class="project" id="recommender">
      <a class="project-media reveal" href="https://twitter.com/MNamagiri66052/status/1875149349786952184" target="_blank" rel="noopener"><img src="../../images/projects/recco.png" alt="Recommendation system" loading="lazy"><span class="badge">RecSys</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">06 — Hybrid recommender</span>
        <h2>Recommendation System</h2>
        <p class="tagline">Movie recommendations based on the content you pick.</p>
        <ul class="bullets">
          <li>Combines collaborative and content‑based filtering to adapt to both collective behaviour and individual taste.</li>
          <li>Learns from interactions in real time, on an architecture that scales to large datasets.</li>
        </ul>
        <div class="links">
          <a class="text-link" href="https://twitter.com/MNamagiri66052/status/1875149349786952184" target="_blank" rel="noopener">Demo on X <span>↗</span></a>
        </div>
      </div>
    </article>

    <article class="project" id="tokviz">
      <a class="project-media reveal" href="https://twitter.com/MNamagiri66052/status/1875149256086225156" target="_blank" rel="noopener"><img src="../../images/projects/tokviz.png" alt="TokViz token visualiser" loading="lazy"><span class="badge">Interpretability</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">07 — Token visualiser</span>
        <h2>TokViz</h2>
        <p class="tagline">See how different language models tokenise the same text.</p>
        <ul class="bullets">
          <li>Compares tokenisation across models side by side.</li>
          <li>Colour‑codes tokens by their properties so patterns are easy to spot.</li>
        </ul>
        <div class="links">
          <a class="text-link" href="https://twitter.com/MNamagiri66052/status/1875149256086225156" target="_blank" rel="noopener">Demo on X <span>↗</span></a>
        </div>
      </div>
    </article>

    <article class="project" id="bookapp">
      <a class="project-media reveal" href="https://github.com/Mukullight/bookapp" target="_blank" rel="noopener"><img src="../../images/projects/bookapp.jpg" alt="Book Explorer app screens: popular books, search and book details" loading="lazy"><span class="badge">Mobile app</span></a>
      <div class="project-body reveal" style="--d:.08s">
        <span class="n">08 — Mobile app</span>
        <h2>Book Explorer</h2>
        <p class="tagline">A mobile app for browsing bestsellers and searching any book, built with React Native and Expo.</p>
        <ul class="bullets">
          <li>Browse popular books, or search any title or keyword through the Google Books API.</li>
          <li>A detail screen for each book: cover, author, categories, rating, page count, publisher, language and description.</li>
          <li>Runs on Android, iOS and the web, with no API key needed.</li>
        </ul>
        <ul class="chips"><li class="chip">React Native</li><li class="chip">Expo</li><li class="chip">TypeScript</li><li class="chip">Tailwind (NativeWind)</li><li class="chip">Google Books API</li></ul>
        <div class="links">
          <a class="text-link" href="https://github.com/Mukullight/bookapp" target="_blank" rel="noopener">Source on GitHub <span>↗</span></a>
        </div>
      </div>
    </article>

  </div>
</section>

<section class="section dark">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow on-dark reveal"><span class="tri"></span>Open source</p>
        <h2 class="h2 reveal">Factity</h2>
      </div>
      <p class="side reveal">Factity is a non‑profit AI‑safety platform. I developed its landing page and backend system.</p>
    </div>
    <div class="browser reveal">
      <div class="browser-bar"><span class="dots"><i></i><i></i><i></i></span><span class="url">factapp-ea1z.onrender.com</span><a href="https://factapp-ea1z.onrender.com/" target="_blank" rel="noopener">Open ↗</a></div>
      <iframe src="https://factapp-ea1z.onrender.com/" title="Factity" loading="lazy"></iframe>
    </div>
  </div>
</section>

<section class="section" id="research">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow reveal"><span class="tri"></span>Journal article · June 2026</p>
        <h2 class="h2 reveal">Role of ecosystem services by bats in crop pest management: modeling, analysis and simulation</h2>
      </div>
      <div class="reveal" style="display:flex;gap:12px;flex-wrap:wrap">
        <a class="btn btn-primary" href="https://lhscientificpublishing.com/index.php/DNC/article/view/1441" target="_blank" rel="noopener">Read the article <span class="arr">↗</span></a>
      </div>
    </div>
    <div class="split">
      <div class="reveal">
        <p class="label" style="margin-bottom:16px">What it’s about</p>
        <div class="body-copy">
          <p>We built a nonlinear system of differential equations for how bats, crops and insect pests interact, studied when the system is stable, and checked the results with numerical simulations.</p>
          <p>The model shows that when bats are present alongside crops and pests, the system settles into a stable state, which supports the idea of bats as natural pest control that protects crop yield.</p>
        </div>
      </div>
      <div class="reveal" style="--d:.06s">
        <p class="label" style="margin-bottom:16px">Publication</p>
        <ul class="bullets">
          <li>Medha Kumari, Abhinav Tandon, Vaishnudebi Dutta, <strong>Mukul Namagiri</strong></li>
          <li><em>Discontinuity, Nonlinearity, and Complexity</em>, Vol. 15, No. 2 (2026), pp. 223–240</li>
          <li>DOI: <a href="https://doi.org/10.5890/DNC.2026.06.007" target="_blank" rel="noopener">10.5890/DNC.2026.06.007</a></li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="section dark">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <p class="eyebrow on-dark reveal"><span class="tri"></span>Paper · December 2023</p>
        <h2 class="h2 reveal">Synthetic minority oversampling using a multivariate Gaussian distribution</h2>
      </div>
      <div class="reveal" style="display:flex;gap:12px;flex-wrap:wrap">
        <a class="btn btn-primary" href="../fil.pdf" target="_blank" rel="noopener">Download PDF <span class="arr">↓</span></a>
      </div>
    </div>
    <div class="split" style="margin-bottom:clamp(40px,5vw,72px)">
      <div class="reveal">
        <p class="label" style="margin-bottom:16px">Abstract</p>
        <p class="lead" style="font-size:clamp(19px,1.7vw,24px);color:#fff">Highly imbalanced data — from fraudulent transactions to medical datasets — pushes learning algorithms towards a model biased to the majority class.</p>
      </div>
      <div class="reveal" style="--d:.06s">
        <p class="label" style="margin-bottom:16px">Method</p>
        <p class="muted" style="margin:0">A new SMOTE strategy: <em>k</em> nearest neighbours are picked from the minority class and fitted to a multivariate Gaussian distribution, generating synthetic points that populate high‑probability regions — partially guided oversampling via Gaussian kernel interpolation.</p>
      </div>
    </div>
    <figure class="chart-fig dark-fig reveal" style="margin-bottom:clamp(40px,5vw,72px)">
      <figcaption><span class="label">Figure 2 · illustrative</span><h3 class="h4">How the method works</h3><p class="muted">Instead of interpolating on straight lines between neighbours, the k nearest minority neighbours are fitted with a multivariate Gaussian, and new samples are drawn from its high‑probability region.</p></figcaption>
      <svg class="chart" viewBox="0 0 720 420" role="img" aria-label="Illustration: synthetic minority samples drawn from a multivariate Gaussian fitted to minority-class neighbours">
  <ellipse cx="564.1" cy="135.2" rx="128.4" ry="20.0" transform="rotate(34.8 564.1 135.2)" fill="rgba(23,207,185,.10)" stroke="#17cfb9" stroke-opacity="0.9" stroke-dasharray="6 5"/><ellipse cx="564.1" cy="135.2" rx="64.2" ry="10.0" transform="rotate(34.8 564.1 135.2)" fill="rgba(23,207,185,.10)" stroke="#17cfb9" stroke-opacity="0.5" stroke-dasharray="6 5"/><line x1="610.4" y1="188.0" x2="624.7" y2="174.4" stroke="rgba(255,255,255,.35)" stroke-width="1"/><line x1="610.4" y1="188.0" x2="629.2" y2="171.9" stroke="rgba(255,255,255,.35)" stroke-width="1"/><line x1="610.4" y1="188.0" x2="640.6" y2="180.9" stroke="rgba(255,255,255,.35)" stroke-width="1"/><line x1="610.4" y1="188.0" x2="571.1" y2="137.9" stroke="rgba(255,255,255,.35)" stroke-width="1"/><circle cx="271.9" cy="257.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="275.1" cy="203.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="197.7" cy="193.2" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="422.3" cy="285.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="414.1" cy="271.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="343.4" cy="251.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="116.7" cy="245.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="355.7" cy="275.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="113.9" cy="74.2" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="202.1" cy="177.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="333.6" cy="234.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="357.3" cy="200.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="334.0" cy="263.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="227.3" cy="326.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="361.2" cy="322.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="231.8" cy="166.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="262.2" cy="214.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="369.5" cy="261.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="250.8" cy="156.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="242.7" cy="297.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="211.1" cy="226.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="346.9" cy="142.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="305.3" cy="316.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="78.4" cy="159.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="288.3" cy="173.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="354.7" cy="238.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="138.9" cy="248.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="373.6" cy="308.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="458.5" cy="289.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="313.1" cy="147.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="367.7" cy="205.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="250.2" cy="136.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="193.6" cy="171.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="441.8" cy="128.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="139.7" cy="210.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="458.8" cy="303.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="91.0" cy="18.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="339.3" cy="190.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="176.8" cy="266.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="421.2" cy="267.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="327.0" cy="264.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="475.3" cy="309.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="357.1" cy="278.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="127.5" cy="275.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="405.1" cy="288.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="82.9" cy="140.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="392.7" cy="131.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="279.8" cy="292.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="155.8" cy="303.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="360.7" cy="233.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="335.7" cy="280.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="313.2" cy="308.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="227.2" cy="186.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="414.6" cy="257.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="203.1" cy="270.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="461.2" cy="236.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="148.2" cy="187.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="283.6" cy="206.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="454.5" cy="197.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="438.7" cy="177.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="213.4" cy="252.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="424.2" cy="314.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="338.0" cy="247.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="316.8" cy="271.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="280.6" cy="243.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="363.0" cy="244.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="384.0" cy="285.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="521.2" cy="300.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="253.0" cy="195.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="298.6" cy="290.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="263.0" cy="247.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="502.1" cy="106.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="176.4" cy="218.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="343.8" cy="255.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="252.6" cy="262.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="331.0" cy="202.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="567.3" cy="312.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="239.0" cy="209.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="275.2" cy="220.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="410.9" cy="178.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="292.7" cy="290.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="394.2" cy="348.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="112.8" cy="165.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="262.5" cy="262.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="420.1" cy="80.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="419.8" cy="161.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="375.1" cy="148.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="319.3" cy="312.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="283.6" cy="238.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="387.7" cy="258.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="290.3" cy="328.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="415.3" cy="236.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="602.0" cy="222.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="400.6" cy="235.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="314.6" cy="279.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="324.4" cy="277.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="132.0" cy="93.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="367.6" cy="181.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="187.1" cy="108.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="439.3" cy="310.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="462.0" cy="204.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="300.1" cy="155.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="384.3" cy="353.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="202.1" cy="310.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="408.7" cy="242.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="83.1" cy="273.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="289.4" cy="188.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="344.0" cy="266.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="464.8" cy="199.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="425.0" cy="355.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="459.7" cy="253.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="218.2" cy="278.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="312.7" cy="241.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="456.7" cy="247.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="47.4" cy="148.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="96.1" cy="238.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="334.9" cy="197.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="298.9" cy="284.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="308.7" cy="318.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="293.3" cy="296.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="464.1" cy="372.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="226.1" cy="271.2" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="93.6" cy="113.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="84.1" cy="252.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="164.5" cy="199.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="278.9" cy="223.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="234.9" cy="230.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="497.0" cy="276.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="358.4" cy="308.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="278.2" cy="142.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="238.9" cy="286.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="118.9" cy="150.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="410.8" cy="306.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="300.8" cy="283.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="318.3" cy="156.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="128.0" cy="149.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="401.5" cy="215.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="200.7" cy="157.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="131.5" cy="184.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="170.2" cy="225.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="40.4" cy="193.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="229.4" cy="86.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="379.7" cy="229.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="54.7" cy="118.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="332.0" cy="207.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="385.8" cy="298.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="373.3" cy="267.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="446.7" cy="305.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="349.6" cy="104.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="398.6" cy="337.8" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="267.3" cy="191.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="513.4" cy="162.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="351.6" cy="400.4" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="198.0" cy="252.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="507.5" cy="268.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="361.7" cy="302.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="200.4" cy="202.0" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="332.2" cy="291.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="296.2" cy="216.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="188.2" cy="181.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="398.1" cy="258.5" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="206.2" cy="153.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="593.3" cy="370.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="370.1" cy="75.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="368.4" cy="276.7" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="485.3" cy="299.3" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="292.6" cy="262.6" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="86.1" cy="250.1" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="335.7" cy="191.9" r="3.2" fill="rgba(255,255,255,.32)"/><circle cx="525.5" cy="107.8" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="588.4" cy="156.1" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="597.9" cy="160.5" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="546.9" cy="133.3" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="566.7" cy="127.0" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="530.9" cy="113.0" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="558.2" cy="133.2" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="564.0" cy="137.4" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="556.9" cy="115.2" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="586.4" cy="163.0" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="587.1" cy="148.4" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="587.7" cy="139.4" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="463.5" cy="68.5" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="514.7" cy="111.1" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="506.6" cy="64.8" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="508.9" cy="117.4" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="543.8" cy="105.0" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="523.6" cy="114.4" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="590.4" cy="155.1" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="642.7" cy="196.6" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="562.9" cy="141.7" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="651.8" cy="205.9" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="618.3" cy="158.5" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="556.2" cy="138.8" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="548.3" cy="137.6" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="595.7" cy="167.5" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><circle cx="610.4" cy="188.0" r="5.5" fill="#8d7acc"/><circle cx="506.7" cy="96.8" r="5.5" fill="#8d7acc"/><circle cx="571.1" cy="137.9" r="5.5" fill="#8d7acc"/><circle cx="544.9" cy="102.9" r="5.5" fill="#8d7acc"/><circle cx="640.6" cy="180.9" r="5.5" fill="#8d7acc"/><circle cx="514.6" cy="84.2" r="5.5" fill="#8d7acc"/><circle cx="624.7" cy="174.4" r="5.5" fill="#8d7acc"/><circle cx="629.2" cy="171.9" r="5.5" fill="#8d7acc"/><circle cx="526.9" cy="124.5" r="5.5" fill="#8d7acc"/><circle cx="477.9" cy="85.1" r="5.5" fill="#8d7acc"/><circle cx="557.8" cy="141.0" r="5.5" fill="#8d7acc"/>
  <g font-size="13" fill="rgba(255,255,255,.75)"><g transform="translate(24,324)"><circle cx="8" cy="0" r="4" fill="rgba(255,255,255,.45)"/><text x="26" y="4">Majority class</text></g><g transform="translate(24,346)"><circle cx="8" cy="0" r="5.5" fill="#8d7acc"/><text x="26" y="4">Minority class</text></g><g transform="translate(24,368)"><circle cx="8" cy="0" r="5" fill="none" stroke="#17cfb9" stroke-width="1.8"/><text x="26" y="4">Synthetic samples</text></g><g transform="translate(24,390)"><ellipse cx="8" cy="0" rx="10" ry="6" fill="rgba(23,207,185,.15)" stroke="#17cfb9" stroke-dasharray="4 3"/><text x="26" y="4">Fitted multivariate Gaussian (1σ, 2σ)</text></g></g>
</svg>
    </figure>
    <div class="browser pdf-frame reveal">
      <div class="browser-bar"><span class="dots"><i></i><i></i><i></i></span><span class="url">Synthetic minority oversampling using multivariate Gaussian distribution — PDF</span><a href="https://drive.google.com/file/d/1JUMei_aPGQNs6MrWaGbaX5WbpbkdKM3s/view" target="_blank" rel="noopener">Open ↗</a></div>
      <iframe src="https://drive.google.com/file/d/1JUMei_aPGQNs6MrWaGbaX5WbpbkdKM3s/preview" title="Synthetic minority oversampling paper" loading="lazy"></iframe>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap paper-feature">
    <div>
      <p class="eyebrow reveal"><span class="tri"></span>Research project</p>
      <h2 class="h2 reveal" style="margin-bottom:20px">Logistic regression with the Richards curve</h2>
      
      <div class="body-copy reveal">
        <p>I replaced the standard sigmoid link in logistic regression with a member of the Richards family of curves, giving the model the flexibility to adapt to a wider range of data distributions.</p>
        <p>The added shape parameter <em>m</em> controls the curve’s steepness, symmetry and inflection point — so the model can learn transitions that are early, late, sharp or gradual instead of forcing them to be symmetric.</p>
      </div>
    </div>
    <div class="formula reveal" style="--d:.08s">
      <span class="label" style="color:rgba(255,255,255,.6)">Richards curve formula</span>
      <div class="eq">P(<span class="v">y</span>=1 | <span class="v">x</span>) = [ 1 + exp( −( <span class="v">a</span> + Σ <span class="v">b</span><sub>i</sub><span class="v">x</span><sub>i</sub> ) ) ]<sup>−1/<span class="v">m</span></sup></div>
      <p>The flexibility parameter <em>m</em> controls steepness, symmetry and the inflection point. At <em>m</em> = 1 it reduces to the ordinary logistic function.</p>
    </div>
  </div>
</section>

<section class="section tight">
  <div class="wrap">
    <figure class="chart-fig reveal">
      <figcaption><span class="label">Figure 1</span><h3 class="h4">How <em>m</em> reshapes the response curve</h3><p class="muted">Same linear predictor, three values of the shape parameter. At m = 1 the Richards curve is the ordinary logistic sigmoid; other values move the inflection point and make the transition asymmetric.</p></figcaption>
      <svg class="chart" viewBox="0 0 720 400" role="img" aria-label="Richards curves for m = 0.25, 1 and 4 plotted against the linear predictor">
  <g font-size="13" fill="rgba(23,23,23,.58)"><line x1="56" x2="696" y1="352.0" y2="352.0" stroke="rgba(23,23,23,.12)"/><text x="44" y="356.0" text-anchor="end">0</text><line x1="56" x2="696" y1="270.0" y2="270.0" stroke="rgba(23,23,23,.12)"/><text x="44" y="274.0" text-anchor="end">0.25</text><line x1="56" x2="696" y1="188.0" y2="188.0" stroke="rgba(23,23,23,.12)"/><text x="44" y="192.0" text-anchor="end">0.5</text><line x1="56" x2="696" y1="106.0" y2="106.0" stroke="rgba(23,23,23,.12)"/><text x="44" y="110.0" text-anchor="end">0.75</text><line x1="56" x2="696" y1="24.0" y2="24.0" stroke="rgba(23,23,23,.12)"/><text x="44" y="28.0" text-anchor="end">1</text><line x1="56.0" x2="56.0" y1="24" y2="352" stroke="rgba(23,23,23,.08)"/><text x="56.0" y="374" text-anchor="middle">-8</text><line x1="216.0" x2="216.0" y1="24" y2="352" stroke="rgba(23,23,23,.08)"/><text x="216.0" y="374" text-anchor="middle">-4</text><line x1="376.0" x2="376.0" y1="24" y2="352" stroke="rgba(23,23,23,.08)"/><text x="376.0" y="374" text-anchor="middle">0</text><line x1="536.0" x2="536.0" y1="24" y2="352" stroke="rgba(23,23,23,.08)"/><text x="536.0" y="374" text-anchor="middle">4</text><line x1="696.0" x2="696.0" y1="24" y2="352" stroke="rgba(23,23,23,.08)"/><text x="696.0" y="374" text-anchor="middle">8</text></g>
  <path d="M56.0,352.0 L59.2,352.0 L62.4,352.0 L65.6,352.0 L68.8,352.0 L72.0,352.0 L75.2,352.0 L78.4,352.0 L81.6,352.0 L84.8,352.0 L88.0,352.0 L91.2,352.0 L94.4,352.0 L97.6,352.0 L100.8,352.0 L104.0,352.0 L107.2,352.0 L110.4,352.0 L113.6,352.0 L116.8,352.0 L120.0,352.0 L123.2,352.0 L126.4,352.0 L129.6,352.0 L132.8,352.0 L136.0,352.0 L139.2,352.0 L142.4,352.0 L145.6,352.0 L148.8,352.0 L152.0,352.0 L155.2,352.0 L158.4,352.0 L161.6,352.0 L164.8,352.0 L168.0,352.0 L171.2,352.0 L174.4,352.0 L177.6,352.0 L180.8,352.0 L184.0,352.0 L187.2,352.0 L190.4,352.0 L193.6,352.0 L196.8,352.0 L200.0,352.0 L203.2,352.0 L206.4,352.0 L209.6,352.0 L212.8,352.0 L216.0,352.0 L219.2,352.0 L222.4,352.0 L225.6,352.0 L228.8,352.0 L232.0,352.0 L235.2,352.0 L238.4,352.0 L241.6,352.0 L244.8,352.0 L248.0,352.0 L251.2,352.0 L254.4,352.0 L257.6,352.0 L260.8,352.0 L264.0,352.0 L267.2,352.0 L270.4,352.0 L273.6,352.0 L276.8,352.0 L280.0,352.0 L283.2,352.0 L286.4,352.0 L289.6,352.0 L292.8,352.0 L296.0,351.9 L299.2,351.9 L302.4,351.9 L305.6,351.8 L308.8,351.8 L312.0,351.7 L315.2,351.7 L318.4,351.6 L321.6,351.4 L324.8,351.3 L328.0,351.1 L331.2,350.8 L334.4,350.5 L337.6,350.1 L340.8,349.6 L344.0,349.0 L347.2,348.2 L350.4,347.3 L353.6,346.3 L356.8,345.0 L360.0,343.5 L363.2,341.7 L366.4,339.7 L369.6,337.3 L372.8,334.6 L376.0,331.5 L379.2,328.0 L382.4,324.1 L385.6,319.8 L388.8,315.1 L392.0,309.9 L395.2,304.2 L398.4,298.2 L401.6,291.7 L404.8,284.9 L408.0,277.7 L411.2,270.1 L414.4,262.3 L417.6,254.3 L420.8,246.0 L424.0,237.6 L427.2,229.1 L430.4,220.5 L433.6,211.9 L436.8,203.3 L440.0,194.8 L443.2,186.4 L446.4,178.2 L449.6,170.1 L452.8,162.2 L456.0,154.6 L459.2,147.2 L462.4,140.0 L465.6,133.2 L468.8,126.6 L472.0,120.2 L475.2,114.2 L478.4,108.5 L481.6,103.0 L484.8,97.9 L488.0,93.0 L491.2,88.4 L494.4,84.0 L497.6,79.9 L500.8,76.1 L504.0,72.4 L507.2,69.1 L510.4,65.9 L513.6,62.9 L516.8,60.1 L520.0,57.5 L523.2,55.1 L526.4,52.8 L529.6,50.7 L532.8,48.8 L536.0,47.0 L539.2,45.3 L542.4,43.7 L545.6,42.2 L548.8,40.9 L552.0,39.6 L555.2,38.5 L558.4,37.4 L561.6,36.4 L564.8,35.4 L568.0,34.6 L571.2,33.8 L574.4,33.0 L577.6,32.4 L580.8,31.7 L584.0,31.1 L587.2,30.6 L590.4,30.1 L593.6,29.6 L596.8,29.2 L600.0,28.8 L603.2,28.4 L606.4,28.1 L609.6,27.8 L612.8,27.5 L616.0,27.2 L619.2,27.0 L622.4,26.8 L625.6,26.5 L628.8,26.4 L632.0,26.2 L635.2,26.0 L638.4,25.9 L641.6,25.7 L644.8,25.6 L648.0,25.5 L651.2,25.3 L654.4,25.2 L657.6,25.1 L660.8,25.1 L664.0,25.0 L667.2,24.9 L670.4,24.8 L673.6,24.8 L676.8,24.7 L680.0,24.7 L683.2,24.6 L686.4,24.6 L689.6,24.5 L692.8,24.5 L696.0,24.4" fill="none" stroke="#2f6fbf" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round"/><path d="M56.0,351.9 L59.2,351.9 L62.4,351.9 L65.6,351.9 L68.8,351.8 L72.0,351.8 L75.2,351.8 L78.4,351.8 L81.6,351.8 L84.8,351.8 L88.0,351.8 L91.2,351.7 L94.4,351.7 L97.6,351.7 L100.8,351.7 L104.0,351.6 L107.2,351.6 L110.4,351.6 L113.6,351.5 L116.8,351.5 L120.0,351.5 L123.2,351.4 L126.4,351.4 L129.6,351.3 L132.8,351.3 L136.0,351.2 L139.2,351.1 L142.4,351.0 L145.6,351.0 L148.8,350.9 L152.0,350.8 L155.2,350.7 L158.4,350.6 L161.6,350.5 L164.8,350.3 L168.0,350.2 L171.2,350.1 L174.4,349.9 L177.6,349.7 L180.8,349.5 L184.0,349.3 L187.2,349.1 L190.4,348.9 L193.6,348.6 L196.8,348.3 L200.0,348.0 L203.2,347.7 L206.4,347.3 L209.6,347.0 L212.8,346.5 L216.0,346.1 L219.2,345.6 L222.4,345.1 L225.6,344.5 L228.8,343.9 L232.0,343.3 L235.2,342.6 L238.4,341.8 L241.6,341.0 L244.8,340.1 L248.0,339.2 L251.2,338.1 L254.4,337.0 L257.6,335.8 L260.8,334.6 L264.0,333.2 L267.2,331.7 L270.4,330.2 L273.6,328.5 L276.8,326.7 L280.0,324.7 L283.2,322.7 L286.4,320.4 L289.6,318.1 L292.8,315.6 L296.0,312.9 L299.2,310.1 L302.4,307.0 L305.6,303.9 L308.8,300.5 L312.0,296.9 L315.2,293.1 L318.4,289.2 L321.6,285.0 L324.8,280.6 L328.0,276.1 L331.2,271.3 L334.4,266.3 L337.6,261.2 L340.8,255.8 L344.0,250.3 L347.2,244.6 L350.4,238.8 L353.6,232.8 L356.8,226.6 L360.0,220.4 L363.2,214.0 L366.4,207.6 L369.6,201.1 L372.8,194.6 L376.0,188.0 L379.2,181.4 L382.4,174.9 L385.6,168.4 L388.8,162.0 L392.0,155.6 L395.2,149.4 L398.4,143.2 L401.6,137.2 L404.8,131.4 L408.0,125.7 L411.2,120.2 L414.4,114.8 L417.6,109.7 L420.8,104.7 L424.0,99.9 L427.2,95.4 L430.4,91.0 L433.6,86.8 L436.8,82.9 L440.0,79.1 L443.2,75.5 L446.4,72.1 L449.6,69.0 L452.8,65.9 L456.0,63.1 L459.2,60.4 L462.4,57.9 L465.6,55.6 L468.8,53.3 L472.0,51.3 L475.2,49.3 L478.4,47.5 L481.6,45.8 L484.8,44.3 L488.0,42.8 L491.2,41.4 L494.4,40.2 L497.6,39.0 L500.8,37.9 L504.0,36.8 L507.2,35.9 L510.4,35.0 L513.6,34.2 L516.8,33.4 L520.0,32.7 L523.2,32.1 L526.4,31.5 L529.6,30.9 L532.8,30.4 L536.0,29.9 L539.2,29.5 L542.4,29.0 L545.6,28.7 L548.8,28.3 L552.0,28.0 L555.2,27.7 L558.4,27.4 L561.6,27.1 L564.8,26.9 L568.0,26.7 L571.2,26.5 L574.4,26.3 L577.6,26.1 L580.8,25.9 L584.0,25.8 L587.2,25.7 L590.4,25.5 L593.6,25.4 L596.8,25.3 L600.0,25.2 L603.2,25.1 L606.4,25.0 L609.6,25.0 L612.8,24.9 L616.0,24.8 L619.2,24.7 L622.4,24.7 L625.6,24.6 L628.8,24.6 L632.0,24.5 L635.2,24.5 L638.4,24.5 L641.6,24.4 L644.8,24.4 L648.0,24.4 L651.2,24.3 L654.4,24.3 L657.6,24.3 L660.8,24.3 L664.0,24.2 L667.2,24.2 L670.4,24.2 L673.6,24.2 L676.8,24.2 L680.0,24.2 L683.2,24.2 L686.4,24.1 L689.6,24.1 L692.8,24.1 L696.0,24.1" fill="none" stroke="#171717" stroke-width="2" stroke-dasharray="" stroke-linecap="round"/><path d="M56.0,307.6 L59.2,306.7 L62.4,305.8 L65.6,304.9 L68.8,303.9 L72.0,302.9 L75.2,302.0 L78.4,300.9 L81.6,299.9 L84.8,298.9 L88.0,297.8 L91.2,296.7 L94.4,295.6 L97.6,294.4 L100.8,293.3 L104.0,292.1 L107.2,290.9 L110.4,289.7 L113.6,288.4 L116.8,287.1 L120.0,285.8 L123.2,284.5 L126.4,283.1 L129.6,281.7 L132.8,280.3 L136.0,278.9 L139.2,277.4 L142.4,275.9 L145.6,274.3 L148.8,272.8 L152.0,271.2 L155.2,269.6 L158.4,267.9 L161.6,266.2 L164.8,264.5 L168.0,262.7 L171.2,260.9 L174.4,259.1 L177.6,257.2 L180.8,255.3 L184.0,253.4 L187.2,251.4 L190.4,249.4 L193.6,247.4 L196.8,245.3 L200.0,243.2 L203.2,241.0 L206.4,238.8 L209.6,236.5 L212.8,234.2 L216.0,231.9 L219.2,229.5 L222.4,227.1 L225.6,224.6 L228.8,222.1 L232.0,219.5 L235.2,216.9 L238.4,214.3 L241.6,211.6 L244.8,208.9 L248.0,206.1 L251.2,203.3 L254.4,200.4 L257.6,197.5 L260.8,194.5 L264.0,191.5 L267.2,188.5 L270.4,185.4 L273.6,182.2 L276.8,179.1 L280.0,175.9 L283.2,172.6 L286.4,169.3 L289.6,166.0 L292.8,162.7 L296.0,159.3 L299.2,155.9 L302.4,152.4 L305.6,149.0 L308.8,145.5 L312.0,142.0 L315.2,138.5 L318.4,135.0 L321.6,131.5 L324.8,128.0 L328.0,124.5 L331.2,121.0 L334.4,117.5 L337.6,114.1 L340.8,110.6 L344.0,107.2 L347.2,103.9 L350.4,100.6 L353.6,97.3 L356.8,94.1 L360.0,90.9 L363.2,87.8 L366.4,84.8 L369.6,81.9 L372.8,79.0 L376.0,76.2 L379.2,73.5 L382.4,70.8 L385.6,68.3 L388.8,65.8 L392.0,63.5 L395.2,61.2 L398.4,59.0 L401.6,57.0 L404.8,55.0 L408.0,53.1 L411.2,51.3 L414.4,49.5 L417.6,47.9 L420.8,46.4 L424.0,44.9 L427.2,43.5 L430.4,42.2 L433.6,41.0 L436.8,39.8 L440.0,38.7 L443.2,37.7 L446.4,36.8 L449.6,35.9 L452.8,35.0 L456.0,34.2 L459.2,33.5 L462.4,32.8 L465.6,32.2 L468.8,31.6 L472.0,31.0 L475.2,30.5 L478.4,30.0 L481.6,29.6 L484.8,29.2 L488.0,28.8 L491.2,28.4 L494.4,28.1 L497.6,27.8 L500.8,27.5 L504.0,27.3 L507.2,27.0 L510.4,26.8 L513.6,26.6 L516.8,26.4 L520.0,26.2 L523.2,26.0 L526.4,25.9 L529.6,25.7 L532.8,25.6 L536.0,25.5 L539.2,25.4 L542.4,25.3 L545.6,25.2 L548.8,25.1 L552.0,25.0 L555.2,24.9 L558.4,24.9 L561.6,24.8 L564.8,24.7 L568.0,24.7 L571.2,24.6 L574.4,24.6 L577.6,24.5 L580.8,24.5 L584.0,24.5 L587.2,24.4 L590.4,24.4 L593.6,24.4 L596.8,24.3 L600.0,24.3 L603.2,24.3 L606.4,24.3 L609.6,24.2 L612.8,24.2 L616.0,24.2 L619.2,24.2 L622.4,24.2 L625.6,24.2 L628.8,24.1 L632.0,24.1 L635.2,24.1 L638.4,24.1 L641.6,24.1 L644.8,24.1 L648.0,24.1 L651.2,24.1 L654.4,24.1 L657.6,24.1 L660.8,24.1 L664.0,24.1 L667.2,24.1 L670.4,24.1 L673.6,24.0 L676.8,24.0 L680.0,24.0 L683.2,24.0 L686.4,24.0 L689.6,24.0 L692.8,24.0 L696.0,24.0" fill="none" stroke="#0a7a6d" stroke-width="3" stroke-dasharray="" stroke-linecap="round"/>
  <g font-size="14" font-weight="500"><g transform="translate(74,42)"><line x1="0" x2="26" y1="0" y2="0" stroke="#2f6fbf" stroke-width="3" stroke-dasharray="5 4"/><text x="36" y="4" fill="#171717">m = 0.25</text></g><g transform="translate(74,66)"><line x1="0" x2="26" y1="0" y2="0" stroke="#171717" stroke-width="3" stroke-dasharray=""/><text x="36" y="4" fill="#171717">m = 1 · logistic</text></g><g transform="translate(74,90)"><line x1="0" x2="26" y1="0" y2="0" stroke="#0a7a6d" stroke-width="3" stroke-dasharray=""/><text x="36" y="4" fill="#171717">m = 4</text></g></g>
  <text x="376.0" y="394" text-anchor="middle" font-size="13" fill="rgba(23,23,23,.58)">linear predictor  z = a + Σ bᵢxᵢ</text>
  <text transform="translate(14 188.0) rotate(-90)" text-anchor="middle" font-size="13" fill="rgba(23,23,23,.58)">P(y = 1 | x)</text>
</svg>
    </figure>
  </div>
</section>

<section class="section soft">
  <div class="wrap">
    <div class="pillars" style="--cols:3">
      <div class="pillar reveal">
        <span class="n">01 — Key advantages</span>
        <h3 class="h4" style="margin-bottom:12px">Enhanced model fit</h3>
        <p>Models asymmetric or differently shaped transitions.</p>
        <h3 class="h4" style="margin:24px 0 12px">Reduced overfitting</h3>
        <p>Captures nuanced distributions, improving performance in complex scenarios.</p>
      </div>
      <div class="pillar reveal" style="--d:.06s">
        <span class="n">02 — Implementation</span>
        <h3 class="h4" style="margin-bottom:12px">Parameter tuning</h3>
        <p>Grid search and gradient descent optimise <em>m</em> alongside the traditional coefficients.</p>
        <h3 class="h4" style="margin:24px 0 12px">Interpretability</h3>
        <p>Explains model decisions by analysing the impact of <em>m</em> on final predictions.</p>
      </div>
      <div class="pillar reveal" style="--d:.12s">
        <span class="n">03 — Applications</span>
        <h3 class="h4" style="margin-bottom:12px">Biological &amp; economic models</h3>
        <p>Population dynamics and asymmetric growth or decline trends.</p>
        <h3 class="h4" style="margin:24px 0 12px">Impact</h3>
        <p>Better prediction accuracy on datasets with unique growth patterns, leading to more informed decisions.</p>
      </div>
    </div>
  </div>
</section>
