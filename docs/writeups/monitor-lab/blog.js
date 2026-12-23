// Shared behaviour for the four write-ups. Source: ops/blogkit/blog.js, copied into each blog by ops/blogkit/build.py.
// Everything here is optional: with scripts off, every chart, step and section is still on the page, fully drawn.
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // light and dark: follows the system until the reader picks one; the choice is kept for every write-up
  const KEY = "blog-theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const apply = () => {
    const choice = saved();
    if (choice === "light" || choice === "dark") root.dataset.theme = choice;
    else delete root.dataset.theme;
    const dark = choice ? choice === "dark" : system.matches;
    root.classList.toggle("dark-now", dark);
    const button = document.querySelector(".theme-toggle");
    if (button) {
      button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      button.title = button.getAttribute("aria-label");
    }
    return dark;
  };
  const topBar = document.querySelector(".top .in");
  if (topBar) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme-toggle";
    button.innerHTML =
      '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
      '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>';
    button.addEventListener("click", () => {
      const next = root.classList.contains("dark-now") ? "light" : "dark";
      // Picking what the system already shows clears the choice, so the page follows the system again.
      try { next === (system.matches ? "dark" : "light") ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, next); } catch {}
      apply();
    });
    const progress = topBar.querySelector(".progress");
    topBar.insertBefore(button, progress);
  }
  system.addEventListener("change", apply);
  addEventListener("storage", (e) => { if (e.key === KEY) apply(); });
  apply();

  // reading progress, in the top bar
  const bar = document.querySelector(".progress");
  if (bar) {
    const onScroll = () => {
      const max = root.scrollHeight - innerHeight;
      bar.style.setProperty("--p", max > 0 ? Math.min(1, scrollY / max) : 0);
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // table of contents: mark the section being read
  const links = $$(".toc a[href^='#']");
  const targets = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
  if (targets.length) {
    const spy = () => {
      let current = targets[0];
      for (const t of targets) if (t.getBoundingClientRect().top < 140) current = t;
      links.forEach((a) => a.classList.toggle("on", a.hash === "#" + current.id));
    };
    addEventListener("scroll", spy, { passive: true });
    spy();
  }

  // count numbers up once they are on screen
  const countUp = (el) => {
    const end = parseFloat(el.dataset.count);
    const dec = (el.dataset.count.split(".")[1] || "").length;
    const pre = el.dataset.pre || "";
    const suf = el.dataset.suf || "";
    if (still) return void (el.textContent = pre + end.toFixed(dec) + suf);
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 1300);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = pre + (end * e).toFixed(dec) + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // reveal things as they scroll into view
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        $$("[data-count]", e.target).forEach(countUp);
        if (e.target.matches("[data-count]")) countUp(e.target);
        seen.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
  );
  $$(".rv, .chart, .stat, .timeline, .stats").forEach((el) => seen.observe(el));

  // tooltips on chart marks: any element with data-tip
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.setAttribute("role", "status");
  document.body.append(tip);
  let tipFor = null;
  const place = (x, y) => {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, x + 14)) + "px";
    tip.style.top = (y - h - 12 < 8 ? y + 18 : y - h - 12) + "px";
  };
  const show = (el, x, y) => {
    tipFor = el;
    tip.textContent = el.dataset.tip;
    tip.classList.add("on");
    $$(".c-hover").forEach((n) => n.classList.remove("c-hover"));
    const g = el.dataset.hl && el.closest("svg")?.querySelectorAll(`[data-k="${el.dataset.hl}"]`);
    g && g.forEach((n) => n.classList.add("c-hover"));
    place(x, y);
  };
  const hide = () => {
    tipFor = null;
    tip.classList.remove("on");
    $$(".c-hover").forEach((n) => n.classList.remove("c-hover"));
  };
  document.addEventListener("pointermove", (ev) => {
    const el = ev.target.closest?.("[data-tip]");
    if (el) show(el, ev.clientX, ev.clientY);
    else if (tipFor) hide();
  });
  document.addEventListener("focusin", (ev) => {
    const el = ev.target.closest?.("[data-tip]");
    if (!el) return;
    const r = el.getBoundingClientRect();
    show(el, r.left + r.width / 2, r.top);
  });
  document.addEventListener("focusout", hide);
  addEventListener("scroll", () => tipFor && hide(), { passive: true });

  // zoom a figure into a dialog
  const dlg = document.createElement("dialog");
  dlg.className = "zoomer";
  dlg.innerHTML = '<button aria-label="Close">×</button><img alt=""><p></p>';
  document.body.append(dlg);
  dlg.addEventListener("click", (e) => (e.target === dlg || e.target.tagName === "BUTTON") && dlg.close());
  $$("a.zoom").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (!dlg.showModal) return;
      e.preventDefault();
      const img = a.querySelector("img");
      dlg.querySelector("img").src = a.href;
      dlg.querySelector("img").alt = img?.alt || "";
      dlg.querySelector("p").textContent = a.closest("figure")?.querySelector("figcaption")?.textContent || "";
      dlg.showModal();
    })
  );

  // tabs: [data-tabs] holds buttons [data-tab=id] and panels [data-pane=id]
  $$("[data-tabs]").forEach((box) => {
    const buttons = $$("[data-tab]", box);
    const pick = (id, focus) => {
      buttons.forEach((b) => {
        const on = b.dataset.tab === id;
        b.setAttribute("aria-selected", on);
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      $$("[data-pane]", box).forEach((p) => (p.hidden = p.dataset.pane !== id));
    };
    buttons.forEach((b, i) => {
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => pick(b.dataset.tab));
      b.addEventListener("keydown", (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) pick(buttons[(i + d + buttons.length) % buttons.length].dataset.tab, true);
      });
    });
    pick(buttons[0].dataset.tab);
  });

  // step-by-step walkthroughs: .walk with an <ol> of steps; play reveals them one by one
  $$(".walk").forEach((w) => {
    const steps = $$("ol > li", w);
    const dots = w.querySelector(".dots");
    const play = w.querySelector("[data-play]");
    let at = steps.length - 1, timer = null;
    steps.forEach((_, i) => {
      const b = document.createElement("button");
      b.setAttribute("aria-label", `Step ${i + 1}`);
      b.addEventListener("click", () => { stop(); go(i); });
      dots?.append(b);
    });
    const go = (i) => {
      at = i;
      w.classList.add("playing");
      steps.forEach((s, j) => {
        s.classList.toggle("now", j === i);
        s.classList.toggle("later", j > i);
      });
      dots && $$("button", dots).forEach((b, j) => b.classList.toggle("on", j <= i));
    };
    const stop = () => { clearInterval(timer); timer = null; play && (play.textContent = "Play it again"); };
    const run = () => {
      stop();
      go(0);
      if (play) play.textContent = "Playing…";
      if (still) return go(steps.length - 1);
      timer = setInterval(() => (at + 1 < steps.length ? go(at + 1) : stop()), 2600);
    };
    play?.addEventListener("click", run);
    w.querySelector("[data-all]")?.addEventListener("click", () => {
      stop();
      w.classList.remove("playing");
      steps.forEach((s) => s.classList.remove("now", "later"));
      dots && $$("button", dots).forEach((b) => b.classList.add("on"));
    });
    dots && $$("button", dots).forEach((b) => b.classList.add("on"));
  });
})();
