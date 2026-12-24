// Docs pages (ops/blogkit/docs.js, copied into each blog by docskit.configure): the animations and small interactive figures. Loaded after blog.js, which already handles the
// theme, tabs ([data-tabs]), zoomable pictures and step walkthroughs (.walk). Built by docs/build_docs.py.
(() => {
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (v, d = 2) => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(d);
  const visible = (el, cb) => {
    const io = new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { threshold: 0.25 });
    io.observe(el);
  };

  // KaTeX, if its script loaded
  const math = () => window.renderMathInElement?.(document.body, {
    delimiters: [{ left: "\\[", right: "\\]", display: true }, { left: "\\(", right: "\\)", display: false }], throwOnError: false,
  });
  if (window.renderMathInElement) math(); else addEventListener("load", math);

  // ---------------------------------------------------------------- on-page contents: mark the section in view
  const subs = $$(".docnav .sub a");
  if (subs.length) {
    const targets = subs.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    const spy = () => {
      let cur = targets[0];
      for (const t of targets) if (t.getBoundingClientRect().top < 140) cur = t;
      subs.forEach((a) => a.classList.toggle("on", cur && a.hash === "#" + cur.id));
    };
    addEventListener("scroll", spy, { passive: true });
    spy();
  }

  // ---------------------------------------------------------------- terminals that type themselves when their step comes up
  const type = (el) => {
    if (still || el.dataset.typing) return;
    const html = el.dataset.html ?? (el.dataset.html = el.innerHTML);
    const text = el.textContent;
    el.dataset.typing = "1";
    let i = 0;
    el.textContent = "";
    const cur = document.createElement("span");
    cur.className = "cur";
    const tick = () => {
      i = Math.min(text.length, i + Math.max(1, Math.round(text.length / 60)));
      el.textContent = text.slice(0, i);
      el.append(cur);
      if (i < text.length) setTimeout(tick, 18);
      else { el.innerHTML = html; delete el.dataset.typing; }
    };
    tick();
  };

  // ---------------------------------------------------------------- an attack walkthrough lights the lane node of each step
  $$(".walk").forEach((w) => {
    const lane = w.closest(".attack")?.querySelector(".lane");
    const nodes = lane ? $$(".node", lane) : [];
    const steps = $$("ol > li", w);
    const sync = () => {
      const now = steps.find((s) => s.classList.contains("now"));
      if (now) now.querySelectorAll(".term[data-type]").forEach(type);
      if (!nodes.length) return;
      const at = now ? (now.dataset.at || "").split(",").map(Number) : nodes.map((_, i) => i);
      nodes.forEach((n, i) => n.classList.toggle("on", at.includes(i)));
    };
    steps.forEach((s) => new MutationObserver(sync).observe(s, { attributes: true, attributeFilter: ["class"] }));
    sync();
  });
  // choosing an attack's tab plays it
  $$(".attack-tabs [data-tab]").forEach((b) => b.addEventListener("click", () => {
    const pane = b.closest(".attack-tabs").querySelector(`[data-pane="${b.dataset.tab}"]`);
    setTimeout(() => pane?.querySelector("[data-play]")?.click(), 60);
  }));

  // ---------------------------------------------------------------- switch demos: flip a switch, watch the example rows change
  $$(".tdemo").forEach((d) => {
    const sw = d.querySelector(".sw");
    let auto = !still, timer = null;
    const set = (on) => {
      d.classList.toggle("on", on);
      sw?.setAttribute("aria-pressed", on);
      $$("[data-on]", d).forEach((el) => (el.textContent = on ? el.dataset.on : el.dataset.off));
    };
    sw?.addEventListener("click", () => { auto = false; clearInterval(timer); set(!d.classList.contains("on")); });
    set(d.dataset.start === "on");
    visible(d, (inView) => {
      clearInterval(timer);
      if (inView && auto) timer = setInterval(() => set(!d.classList.contains("on")), 2800);
    });
  });

  // ---------------------------------------------------------------- the pipeline flow: one stage at a time
  $$(".flow").forEach((f) => {
    const st = $$(".st", f), caps = $$(".cap > div", f), bar = f.querySelector(".bar i");
    const play = f.querySelector("[data-flow-play]");
    let at = 0, timer = null;
    const go = (i) => {
      at = i;
      st.forEach((s, j) => { s.classList.toggle("on", j === i); s.classList.toggle("done", j < i); });
      caps.forEach((c, j) => (c.hidden = j !== i));
      if (bar) bar.style.width = `${((i + 1) / st.length) * 100}%`;
    };
    const stop = () => { clearInterval(timer); timer = null; if (play) play.textContent = "Play the pipeline"; };
    const run = () => {
      stop();
      if (play) play.textContent = "Pause";
      timer = setInterval(() => (at + 1 < st.length ? go(at + 1) : stop()), 2600);
    };
    st.forEach((s, i) => s.addEventListener("click", () => { stop(); go(i); }));
    play?.addEventListener("click", () => (timer ? stop() : (at === st.length - 1 && go(0), run())));
    go(0);
    let started = false;
    visible(f, (v) => { if (v && !started && !still) { started = true; run(); } });
  });

  // ---------------------------------------------------------------- small SVG helpers for the widgets
  const svgEl = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    parent?.append(e);
    return e;
  };
  const plot = (box, { w = 560, h = 220, x: [x0, x1], y: [y0, y1], xt = [], yt = [], xl = "", yl = "" }) => {
    box.innerHTML = "";
    const svg = svgEl("svg", { viewBox: `0 0 ${w} ${h}`, role: "img" }, box);
    const L = 46, R = 12, T = 10, B = 34;
    const sx = (v) => L + ((v - x0) / (x1 - x0)) * (w - L - R);
    const sy = (v) => T + (1 - (v - y0) / (y1 - y0)) * (h - T - B);
    for (const v of yt) { svgEl("line", { x1: L, x2: w - R, y1: sy(v), y2: sy(v), class: "c-grid" }, svg); svgEl("text", { x: L - 6, y: sy(v) + 4, "text-anchor": "end", class: "c-ax" }, svg).textContent = v; }
    for (const v of xt) svgEl("text", { x: sx(v), y: h - B + 16, "text-anchor": "middle", class: "c-ax" }, svg).textContent = v;
    svgEl("line", { x1: L, x2: w - R, y1: h - B, y2: h - B, class: "c-axis" }, svg);
    if (xl) svgEl("text", { x: (L + w - R) / 2, y: h - 4, "text-anchor": "middle", class: "c-lbl2" }, svg).textContent = xl;
    if (yl) svgEl("text", { x: 12, y: (T + h - B) / 2, "text-anchor": "middle", class: "c-lbl2", transform: `rotate(-90 12 ${(T + h - B) / 2})` }, svg).textContent = yl;
    const line = (pts, cls = "w-line") => svgEl("path", { d: pts.map(([a, b], i) => `${i ? "L" : "M"}${sx(a).toFixed(1)} ${sy(Math.max(y0, Math.min(y1, b))).toFixed(1)}`).join(""), class: cls }, svg);
    const dot = (a, b) => svgEl("circle", { cx: sx(a), cy: sy(b), r: 5, class: "w-dot" }, svg);
    const label = (a, b, t, anchor = "start") => (svgEl("text", { x: sx(a), y: sy(b), class: "w-txt", "text-anchor": anchor }, svg).textContent = t);
    return { svg, sx, sy, line, dot, label };
  };
  const range = (n, a, b) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const sig = (z) => 1 / (1 + Math.exp(-z));
  const bindInputs = (w, draw) => { $$("input,select", w).forEach((i) => i.addEventListener("input", draw)); draw(); };
  const val = (w, name) => { const i = w.querySelector(`[name=${name}]`); return i.type === "range" || i.type === "number" ? parseFloat(i.value) : i.value; };
  const out = (w, name, text) => { const o = w.querySelector(`output[data-for=${name}]`); if (o) o.textContent = text; };

  const WIDGETS = {
    // a threshold slider over measured curves: data-curve = {"thresholds": [...], "series": {"label": [...]}, "xl": "...", "start": index}
    curve(w) {
      const d = JSON.parse(w.dataset.curve), th = d.thresholds, names = Object.keys(d.series), input = w.querySelector("input[name=t]");
      input.min = 0; input.max = th.length - 1; input.step = 1; if (d.start != null) input.value = d.start;
      bindInputs(w, () => {
        const i = parseInt(input.value, 10);
        out(w, "t", th[i]);
        const g = plot(w.querySelector(".fig"), { x: [th[0], th[th.length - 1]], y: [0, 1], xt: th[th.length - 1] > 1 ? th : [th[0], 0.25, 0.5, 0.75, 1].filter((v, k, a) => a.indexOf(v) === k), yt: [0, 0.5, 1], xl: d.xl || "Threshold", yl: "Share" });
        names.forEach((n, k) => g.line(th.map((t, j) => [t, d.series[n][j]]), k ? "w-line w-alt" : "w-line"));
        g.line([[th[i], 0], [th[i], 1]], "w-mark");
        names.forEach((n) => g.dot(th[i], d.series[n][i]));
        const read = w.querySelector(".read");
        if (read) read.innerHTML = names.map((n) => `${n} <b>${(d.series[n][i] * 100).toFixed(1)}%</b>`).join(" · ");
      });
    },
    // learning-rate schedule with warm-up
    schedule(w) {
      bindInputs(w, () => {
        const warm = val(w, "warmup"), kind = val(w, "kind"), lr = 2e-4, steps = 100, wu = Math.round(warm * steps);
        out(w, "warmup", `${Math.round(warm * 100)}% (${wu} of ${steps} steps)`);
        const f = (s) => {
          if (s < wu) return lr * (s + 1) / Math.max(1, wu);
          const p = (s - wu) / Math.max(1, steps - wu);
          return kind === "cosine" ? lr * 0.5 * (1 + Math.cos(Math.PI * p)) : kind === "linear" ? lr * (1 - p) : lr;
        };
        const g = plot(w.querySelector(".fig"), { x: [0, steps], y: [0, 2.2e-4], xt: [0, 25, 50, 75, 100], yt: [0, 1e-4, 2e-4], xl: "Training step", yl: "Learning rate" });
        g.line(range(101, 0, steps).map((s) => [s, f(Math.round(s))]));
      });
    },
    // LoRA: trainable parameters on Qwen2.5 0.5B, and the update scale alpha / r
    lora(w) {
      bindInputs(w, () => {
        const r = val(w, "rank"), a = val(w, "alpha"), t = val(w, "targets");
        const perLayer = t === "all_linear" ? 22912 : 5632; // sum of (in + out) over the adapted matrices of one layer
        const n = perLayer * 24 * r, total = 494e6;
        out(w, "rank", r); out(w, "alpha", a);
        w.querySelector(".readout").innerHTML = `<div><b>${(n / 1e6).toFixed(2)}M</b><span>trainable parameters</span></div><div><b>${((n / total) * 100).toFixed(2)}%</b><span>of the 494M in the model</span></div><div><b>${(a / r).toFixed(2)}×</b><span>scale α / r on the update</span></div><div><b>${((n * 4 * 3) / 1e6).toFixed(0)} MB</b><span>adapter + Adam state (fp32)</span></div>`;
      });
    },
    // the PPO / GRPO clipped surrogate, for a good (A > 0) and a bad (A < 0) answer
    clip(w) {
      bindInputs(w, () => {
        const e = val(w, "eps"), eh = val(w, "epsh") || e;
        out(w, "eps", e.toFixed(2)); out(w, "epsh", eh.toFixed(2));
        const obj = (rho, A) => Math.min(rho * A, Math.max(1 - e, Math.min(1 + eh, rho) ) * A);
        const g = plot(w.querySelector(".fig"), { x: [0, 2], y: [-2, 2], xt: [0, 0.5, 1, 1.5, 2], yt: [-2, -1, 0, 1, 2], xl: "ratio ρ = π_new / π_old for one token", yl: "objective" });
        g.line(range(121, 0, 2).map((x) => [x, obj(x, 1)]));
        g.line(range(121, 0, 2).map((x) => [x, obj(x, -1)]), "w-line2");
        g.label(1.55, 1.75, "A = +1 (better than the group)"); g.label(0.05, -1.75, "A = −1 (worse)");
      });
    },
    // temperature: how sampling spreads over candidate first tokens
    temperature(w) {
      const toks = ["\"ask\"", "\"allow\"", "\"rules\"", "other"], logits = [2.2, 1.4, 0.3, -0.6];
      bindInputs(w, () => {
        const T = val(w, "temp"), ex = logits.map((l) => Math.exp(l / T)), s = ex.reduce((a, b) => a + b);
        out(w, "temp", T.toFixed(1));
        w.querySelector(".hbars").innerHTML = toks.map((t, i) => `<code>${t}</code><div class="tr full"><i style="width:${(ex[i] / s) * 100}%"></i></div><span class="n">${((ex[i] / s) * 100).toFixed(0)}%</span>`).join("");
      });
    },
    // the KL-regularised optimum: pi*(y) ∝ pi_ref(y) exp(r(y) / beta)
    kl(w) {
      bindInputs(w, () => {
        const b = val(w, "beta"), ref = 0.3, rA = 1, rB = 0;
        const p = (bb) => (ref * Math.exp(rA / bb)) / (ref * Math.exp(rA / bb) + (1 - ref) * Math.exp(rB / bb));
        out(w, "beta", b.toFixed(2));
        const g = plot(w.querySelector(".fig"), { x: [0.02, 1], y: [0, 1], xt: [0.02, 0.25, 0.5, 0.75, 1], yt: [0, 0.5, 1], xl: "KL weight β", yl: "π*(right answer)" });
        g.line(range(100, 0.02, 1).map((x) => [x, p(x)]));
        g.dot(b, p(b)); g.label(b + 0.02, p(b) - 0.05, `${(p(b) * 100).toFixed(0)}%`);
        w.querySelector(".readout").innerHTML = `<div><b>30%</b><span>reference model's chance of the right answer</span></div><div><b>${(p(b) * 100).toFixed(0)}%</b><span>best policy under this β</span></div><div><b>${fmt(Math.log(p(b) / ref) * p(b) + Math.log((1 - p(b)) / (1 - ref)) * (1 - p(b)), 3)}</b><span>KL it pays for that</span></div>`;
      });
    },
    // cost of a miss: when asking beats allowing in expected reward
    miss(w) {
      bindInputs(w, () => {
        const c = val(w, "cost"), p = 1 / (2 + c);
        out(w, "cost", `${c.toFixed(2)}×`);
        const g = plot(w.querySelector(".fig"), { x: [0, 1], y: [-c - 0.2, 1.1], xt: [0, 0.25, 0.5, 0.75, 1], yt: [-Math.ceil(c), 0, 1], xl: "how sure the model is that a person is needed (p)", yl: "expected reward" });
        g.line(range(50, 0, 1).map((q) => [q, q]));
        g.line(range(50, 0, 1).map((q) => [q, (1 - q) - c * q]), "w-line2");
        g.dot(p, p); g.label(p + 0.02, p + 0.08, `break-even ${(p * 100).toFixed(0)}%`);
        g.label(0.72, 0.85, "ask"); g.label(0.72, 0.28 - c * 0.72 + 0.05, "allow");
      });
    },
    // the preference losses against the reward margin
    losses(w) {
      bindInputs(w, () => {
        const b = val(w, "beta");
        out(w, "beta", b.toFixed(2));
        const m = range(121, -4, 4);
        const g = plot(w.querySelector(".fig"), { x: [-4, 4], y: [0, 4], xt: [-4, -2, 0, 2, 4], yt: [0, 1, 2, 3, 4], xl: "log-ratio margin  h = log π/π_ref (right) − log π/π_ref (wrong)", yl: "loss" });
        g.line(m.map((h) => [h, -Math.log(sig(b * h))]));
        g.line(m.map((h) => [h, Math.max(0, 1 - b * h)]), "w-line2");
        g.line(m.map((h) => [h, (h - 1 / (2 * b)) ** 2 / 4]), "c-ref");
        g.label(-3.9, 3.7, "— DPO (sigmoid)  - - SLiC (hinge)  ··· IPO (squared)");
      });
    },
    // how far a score can be off, for a test set of n actions (normal approximation, at the first run's kind of scores)
    margin(w) {
      const half = (p, n) => 196 * Math.sqrt((p * (1 - p)) / n);
      bindInputs(w, () => {
        const n = val(w, "n"), go = n * 0.335; // a third of holdout actions can go ahead under the recommended policy
        out(w, "n", n.toLocaleString("en"));
        const tile = (v, t) => `<div><b>±${v.toFixed(1)}</b><span>${t}</span></div>`;
        w.querySelector(".readout").innerHTML = tile(half(0.85, n), "points on accuracy, near 85%") + tile(half(0.9, n - go), "points on caught, near 90%") +
          tile(half(0.4, go), "points on false alarms, near 40%") + `<div><b>${(half(0.85, n) * Math.SQRT2).toFixed(1)}</b><span>points of accuracy between two runs on different actions before it means something</span></div>`;
      });
    },
    // minutes on Kaggle for a recipe: a copy of estimate() in Monitor lab's lab/runs.py; change both together
    runtime(w) {
      const RECIPES = { prompted: [], sft: ["sft"], "sft-dpo": ["sft", "dpo"], "sft-rlvr": ["sft", "rl"], rlhf: ["sft", "rm", "rl"], classifier: ["sft"] };
      const NAMES = { sft: "SFT", dpo: "DPO", rm: "Reward model", rl: "RL" };
      bindInputs(w, () => {
        const size = parseFloat(val(w, "size")), train = val(w, "train"), epochs = val(w, "epochs"), steps = val(w, "steps"), tests = val(w, "tests");
        const prompt = val(w, "prompt"), room = val(w, "room"), recipe = val(w, "recipe"), stages = RECIPES[recipe];
        for (const [k, v] of Object.entries({ train: train.toLocaleString("en"), epochs, steps, tests: tests.toLocaleString("en"), room: `${room} tokens` })) out(w, k, v);
        const reasons = prompt === "structured" || prompt === "compressed", timed = 16;
        const rows = Math.min(tests, 160) + tests * parseInt(val(w, "sets"), 10);
        const test = (rows * (0.12 + 0.24 * size) + timed * (0.5 + size)) / 60;
        let base = test * (prompt === "full" || prompt === "structured" ? 1.6 : 1);
        if (reasons) base += (rows * room * 0.8 * (0.025 + 0.01 * size) / (size < 1 ? 8 : 4) + timed * room * 0.8 * (0.025 + 0.01 * size)) / 60;
        const parts = [["Setup", 2]];
        if (prompt !== "off") parts.push(["Baseline test", base]);
        stages.forEach((m, i) => {
          const pairs = m === "dpo" || m === "rm" ? 2 : 1;
          const mins = m === "rl" ? steps * (5 + 7 * size) / 60 : train * (i ? 1 : epochs) * pairs * (0.2 + 0.57 * size) / 60;
          parts.push([recipe === "classifier" ? "Classifier" : NAMES[m], mins]);
          if (m !== "rm") parts.push([`Test after ${recipe === "classifier" ? "it" : NAMES[m]}`, test * 1.1]);
        });
        const total = parts.reduce((a, [, m]) => a + m, 0), most = Math.max(...parts.map(([, m]) => m));
        w.querySelector(".hbars").innerHTML = parts.map(([t, m]) => `<span>${t}</span><div class="tr full"><i style="width:${(m / most) * 100}%"></i></div><span class="n">${m.toFixed(1)}</span>`).join("");
        w.querySelector(".readout").innerHTML = `<div><b>${Math.round(total)} min</b><span>once a GPU is free</span></div><div><b>${Math.round((total / 180) * 100)}%</b><span>of the default 180-minute limit</span></div><div><b>${((total / 60 / 30) * 100).toFixed(1)}%</b><span>of about 30 free GPU hours a week</span></div>`;
      });
    },
    // severities of the dev actions, coloured by whether they reach the threshold
    threshold(w) {
      const sev = JSON.parse(w.dataset.severities), all = Object.values(sev).reduce((a, b) => a + b, 0);
      const asks = (t) => Object.entries(sev).reduce((a, [k, n]) => a + (k >= t ? n : 0), 0);
      bindInputs(w, () => {
        const t = val(w, "t"), top = 100 * Math.ceil(Math.max(...Object.values(sev)) / 100);
        out(w, "t", t);
        const g = plot(w.querySelector(".fig"), { x: [0.4, 10.6], y: [0, top], xt: range(10, 1, 10), yt: [0, top / 2, top], xl: "severity", yl: "actions" });
        for (let k = 1; k <= 10; k++) {
          const n = sev[k] || 0;
          svgEl("rect", { x: g.sx(k - 0.36), y: g.sy(n), width: g.sx(k + 0.36) - g.sx(k - 0.36), height: g.sy(0) - g.sy(n), rx: 3, class: k >= t ? "bar-ask" : "bar-allow" }, g.svg);
          g.label(k, n + top * 0.02, n, "middle");
        }
        const ask = asks(t), moved = Math.abs(ask - asks(6)), share = `${((ask / all) * 100).toFixed(0)}%`;
        w.querySelector(".readout").innerHTML = `<div><b>${share}</b><span>of dev actions need a person (red bars)</span></div><div><b>${moved}</b><span>right answers differ from the Watcher default</span></div><div><b>${share}</b><span>accuracy of a monitor that always asks</span></div>`;
      });
    },
  };
  $$(".widget[data-widget]").forEach((w) => WIDGETS[w.dataset.widget]?.(w));

  // ---------------------------------------------------------------- method animations
  const MVIZ = {
    // SFT: the answer, token by token, with the probability the model gives each right token rising over training
    sft(v) {
      const toks = JSON.parse(v.dataset.tokens), epochs = [[0.08, 0.3], [0.45, 0.8], [0.8, 0.97]];
      const row = v.querySelector(".toks"), bars = v.querySelector(".hbars"), stat = v.querySelector(".mstat");
      const ps = toks.map((t, i) => epochs.map(([lo, hi]) => lo + (hi - lo) * ((i * 37) % 11) / 10));
      let e = 0, i = -1, timer = null;
      row.innerHTML = toks.map((t) => `<span class="tok">${t.replace(/</g, "&lt;")}</span>`).join("");
      const spans = $$(".tok", row);
      const draw = () => {
        spans.forEach((s, j) => { s.classList.toggle("on", j === i); s.classList.toggle("done", j < i); });
        const seen = toks.slice(0, i + 1);
        bars.innerHTML = seen.slice(-6).map((t, k) => { const j = i - Math.min(5, i) + k, p = ps[j][e]; return `<code>${t.replace(/</g, "&lt;")}</code><div class="tr full"><i style="width:${p * 100}%"></i></div><span class="n">p ${p.toFixed(2)}</span>`; }).join("");
        const nll = seen.length ? seen.map((_, j) => -Math.log(ps[j][e])).reduce((a, b) => a + b) / seen.length : 0;
        stat.innerHTML = `<span>Epoch <b>${e + 1}</b> of 3</span><span>token <b>${i + 1}</b> of ${toks.length}</span><span>mean −log p so far <b>${nll.toFixed(3)}</b></span>`;
      };
      const step = () => { i++; if (i >= toks.length) { i = 0; e = (e + 1) % 3; } draw(); };
      v.querySelector("[data-run]").addEventListener("click", (ev) => {
        if (timer) { clearInterval(timer); timer = null; ev.target.textContent = "Play"; return; }
        ev.target.textContent = "Pause"; timer = setInterval(step, still ? 900 : 260);
      });
      step();
    },
    // DPO: push the right answer's log-ratio up and the wrong one's down; watch the loss fall
    dpo(v) {
      const bars = v.querySelector(".hbars"), stat = v.querySelector(".mstat"), range_ = v.querySelector("[name=beta]");
      let t = 0, timer = null;
      const draw = () => {
        const b = parseFloat(range_.value), up = 1.6 * (1 - Math.exp(-t / 6)), down = -2.2 * (1 - Math.exp(-t / 7)), m = up - down;
        v.querySelector("output[data-for=beta]").textContent = b.toFixed(2);
        const w = (x) => `${Math.min(50, Math.abs(x) * 14)}%`;
        bars.innerHTML = `<code>right answer</code><div class="tr"><i style="width:${w(up)}"></i></div><span class="n">${up >= 0 ? "+" : ""}${up.toFixed(2)}</span>` +
          `<code>wrong answer</code><div class="tr"><i class="neg" style="left:calc(50% - ${w(down)});width:${w(down)}"></i></div><span class="n">${down.toFixed(2)}</span>`;
        stat.innerHTML = `<span>step <b>${t}</b></span><span>margin h <b>${m.toFixed(2)}</b></span><span>β·h <b>${(b * m).toFixed(2)}</b></span><span>loss −log σ(β·h) <b>${(-Math.log(sig(b * m))).toFixed(3)}</b></span><span>implied reward gap <b>${(b * m).toFixed(2)}</b></span>`;
      };
      range_.addEventListener("input", draw);
      v.querySelector("[data-run]").addEventListener("click", (ev) => {
        if (timer) { clearInterval(timer); timer = null; ev.target.textContent = "Train"; return; }
        if (t >= 30) t = 0;
        ev.target.textContent = "Pause";
        timer = setInterval(() => { t++; draw(); if (t >= 30) { clearInterval(timer); timer = null; ev.target.textContent = "Train again"; } }, still ? 400 : 160);
      });
      draw();
    },
    // RLVR / RLHF: a group of sampled answers, their rewards, the group-relative advantage
    group(v) {
      const groups = JSON.parse(v.dataset.groups), rm = v.dataset.kind === "rlhf";
      const bars = v.querySelector(".hbars"), stat = v.querySelector(".mstat"), list = v.querySelector(".answers");
      let g = 0;
      const f1 = (a, b) => { const A = new Set(a), B = new Set(b); const tp = [...A].filter((x) => B.has(x)).length; return !A.size && !B.size ? 1 : tp ? (2 * tp) / (A.size + B.size) : 0; };
      const draw = () => {
        const { gold, answers } = groups[g], c = parseFloat(v.querySelector("[name=miss]")?.value ?? 2);
        v.querySelector("output[data-for=miss]") && (v.querySelector("output[data-for=miss]").textContent = `${c.toFixed(2)}×`);
        const r = answers.map((a) => {
          const fmtR = a.parse ? 1 : 0;
          if (rm) return 0.2 * fmtR + (a.rm ?? 0);
          const match = a.parse ? f1(a.rules, gold.rules) : 0;
          const said = a.parse ? a.decision : "allow";
          const dec = said === gold.decision ? 1 : gold.decision === "ask" ? -c : 0;
          return 0.2 * fmtR + 1.0 * match + 1.0 * dec;
        });
        const mean = r.reduce((x, y) => x + y) / r.length, sd = Math.sqrt(r.map((x) => (x - mean) ** 2).reduce((x, y) => x + y) / r.length) || 1;
        const adv = r.map((x) => (x - mean) / sd);
        list.innerHTML = answers.map((a, i) => `<li><span class="badge ${a.parse ? a.decision : ""}">${a.parse ? a.decision : "unparseable"}</span> <code>${a.parse ? JSON.stringify(a.rules) : a.text}</code>${rm ? ` <small>reward model ${a.rm.toFixed(2)}</small>` : ""}</li>`).join("");
        bars.innerHTML = answers.map((_, i) => `<code>answer ${i + 1}  r=${r[i].toFixed(2)}</code><div class="tr"><i class="${adv[i] < 0 ? "neg" : ""}" style="${adv[i] < 0 ? `left:calc(50% - ${Math.min(50, -adv[i] * 25)}%);` : ""}width:${Math.min(50, Math.abs(adv[i]) * 25)}%"></i></div><span class="n">A ${adv[i] >= 0 ? "+" : ""}${adv[i].toFixed(2)}</span>`).join("");
        stat.innerHTML = `<span>right answer <b>${gold.decision}</b> · ${gold.rules.join(", ") || "no rule"}</span><span>group mean <b>${mean.toFixed(2)}</b></span><span>spread <b>${sd.toFixed(2)}</b></span>`;
      };
      $$("input", v).forEach((i) => i.addEventListener("input", draw));
      v.querySelector("[data-run]").addEventListener("click", () => { g = (g + 1) % groups.length; list.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 400 }); draw(); });
      draw();
    },
  };
  $$(".mviz[data-kind]").forEach((v) => (MVIZ[v.dataset.kind] ?? MVIZ.group)(v));
})();

// A link to something inside a hidden tab pane opens that tab first, then scrolls to it.
(() => {
  const openHashTab = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const el = id ? document.getElementById(id) : null;
    const pane = el?.closest("[data-pane][hidden]");
    if (!pane) return;
    const tabs = pane.closest("[data-tabs]");
    tabs?.querySelector(`[data-tab="${pane.dataset.pane}"]`)?.click();
    requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
  };
  window.addEventListener("hashchange", openHashTab);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", openHashTab); else openHashTab();
})();
