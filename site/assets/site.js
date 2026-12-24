(() => {
  const nav = document.querySelector('.topnav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // mobile menu
  const burger = document.querySelector('.burger');
  const menu = document.getElementById('mobile-menu');
  if (burger && menu) {
    burger.addEventListener('click', () => {
      const open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open));
      burger.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
      menu.hidden = open;
    });
  }

  // dropdowns: click/keyboard support (hover handled in CSS)
  const closeGroups = () => document.querySelectorAll('.nav-group.open').forEach(g => {
    g.classList.remove('open');
    g.querySelector('.nav-trigger').setAttribute('aria-expanded', 'false');
  });
  document.querySelectorAll('.nav-group').forEach(group => {
    const btn = group.querySelector('.nav-trigger');
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const open = !group.classList.contains('open');
      closeGroups();
      group.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  document.addEventListener('click', closeGroups);

  // lightbox for the bookshelf
  const lb = document.getElementById('lightbox');
  const lbImg = lb && lb.querySelector('img');
  const closeLightbox = () => { if (lb && !lb.hidden) { lb.hidden = true; document.body.style.overflow = ''; } };
  document.querySelectorAll('[data-lightbox]').forEach(btn => {
    btn.addEventListener('click', () => {
      const img = btn.querySelector('img');
      lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt;
      lb.hidden = false; document.body.style.overflow = 'hidden';
      lb.querySelector('.lightbox-close').focus();
    });
  });
  if (lb) lb.addEventListener('click', closeLightbox);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeGroups(); closeLightbox(); } });

  // logo ticker: repeat the items once so the loop is seamless
  document.querySelectorAll('.ticker-track').forEach(track => {
    [...track.children].forEach(el => { const c = el.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c); });
  });

  // reveal on scroll
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(el => io.observe(el));
  } else items.forEach(el => el.classList.add('in'));
})();

// blog filters
(() => {
  const btns = document.querySelectorAll('.post-filters .filter');
  if (!btns.length) return;
  const sections = document.querySelectorAll('.post-section');
  btns.forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.filter;
    btns.forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    sections.forEach(s => {
      s.hidden = f !== 'all' && s.dataset.section !== f;
      if (!s.hidden) s.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
    });
    const first = [...sections].find(s => !s.hidden);
    if (f !== 'all' && first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
})();

// home: the three rings light up with the area you point at
(() => {
  const rings = document.querySelector('.rings');
  if (!rings) return;
  const set = area => { if (area) rings.dataset.focus = area; else delete rings.dataset.focus; };
  const areaOf = el => ['monitoring', 'science', 'governance'].find(a => el.classList.contains(a));
  document.querySelectorAll('.area, .rings .bubble').forEach(el => {
    const a = areaOf(el);
    el.addEventListener('pointerenter', () => set(a));
    el.addEventListener('pointerleave', () => set(null));
    el.addEventListener('focusin', () => set(a));
    el.addEventListener('focusout', () => set(null));
  });
})();

// home hero: contour lines over a slowly shifting landscape; the pointer raises a small hill
(() => {
  const cv = document.querySelector('.hero canvas');
  if (!cv) return;
  const hero = cv.closest('.hero');
  const ctx = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // x, y (0..1 of the canvas), sx, sy (fraction of width), height, drift phase
  const hills = [
    [0.58, 0.34, 0.13, 0.08, 1.0, 0.0], [0.86, 0.18, 0.06, 0.05, 0.8, 1.7], [0.74, 0.78, 0.12, 0.09, 1.1, 3.1],
    [1.02, 0.60, 0.09, 0.13, 0.7, 4.2], [0.44, 0.98, 0.11, 0.07, -0.5, 2.4], [0.68, 0.54, 0.05, 0.03, -0.35, 5.3],
  ];
  const LEVELS = 30, CELL = 9;
  const ptr = { x: 0, y: 0, a: 0, target: 0 };
  let W, H, cols, rows, z, range, visible = true, last = 0;

  const size = () => {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    cols = Math.ceil(W / CELL) + 1; rows = Math.ceil(H / CELL) + 1; z = new Float32Array(cols * rows);
    // fix the contour levels once, so the pointer's hill adds rings instead of shifting every line
    const a = ptr.a; ptr.a = 0; range = fill(0); ptr.a = a;
  };

  const fill = t => {
    const narrow = W < 760;
    let lo = Infinity, hi = -Infinity;
    for (let j = 0; j < rows; j++) {
      const y = j * CELL;
      for (let i = 0; i < cols; i++) {
        const x = i * CELL, u = x / W;
        let v = 0.16 * u + 0.08 * Math.sin(3 * u + 1.6 * y / W + t * 0.05);
        for (const [hx, hy, sx, sy, a, p] of hills) {
          const cx = (narrow ? hx * 0.6 + 0.35 : hx) * W + Math.sin(t * 0.07 + p) * W * 0.012;
          const cy = hy * H + Math.cos(t * 0.06 + p) * H * 0.02;
          const dx = (x - cx) / (sx * W), dy = (y - cy) / (sy * W);
          v += a * Math.exp(-(dx * dx + dy * dy) / 2);
        }
        if (ptr.a > 0.001) {
          const dx = (x - ptr.x) / 90, dy = (y - ptr.y) / 90;
          v += ptr.a * Math.exp(-(dx * dx + dy * dy) / 2);
        }
        z[j * cols + i] = v;
        if (v < lo) lo = v; if (v > hi) hi = v;
      }
    }
    return [lo, hi];
  };

  // marching squares, one path per level
  const draw = t => {
    fill(t);
    const [lo, hi] = range;
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1; ctx.lineJoin = 'round';
    for (let k = 1; k < LEVELS; k++) {
      const L = lo + (hi - lo) * k / LEVELS;
      ctx.beginPath();
      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < cols - 1; i++) {
          const a = z[j * cols + i], b = z[j * cols + i + 1], c = z[(j + 1) * cols + i + 1], d = z[(j + 1) * cols + i];
          const idx = (a > L) | (b > L) << 1 | (c > L) << 2 | (d > L) << 3;
          if (idx === 0 || idx === 15) continue;
          const x = i * CELL, y = j * CELL;
          const top = [x + CELL * (L - a) / (b - a), y], right = [x + CELL, y + CELL * (L - b) / (c - b)];
          const bottom = [x + CELL * (L - d) / (c - d), y + CELL], left = [x, y + CELL * (L - a) / (d - a)];
          const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
          switch (idx) {
            case 1: case 14: seg(left, top); break;
            case 2: case 13: seg(top, right); break;
            case 3: case 12: seg(left, right); break;
            case 4: case 11: seg(right, bottom); break;
            case 5: seg(left, top); seg(right, bottom); break;
            case 6: case 9: seg(top, bottom); break;
            case 7: case 8: seg(left, bottom); break;
            case 10: seg(top, right); seg(left, bottom); break;
          }
        }
      }
      ctx.strokeStyle = k % 5 === 0 ? 'rgba(14,152,135,.26)' : 'rgba(23,23,23,.07)';
      ctx.stroke();
    }
    // keep the text side clean: fade the lines out towards the left
    const g = ctx.createLinearGradient(0, 0, W, 0);
    const start = W < 760 ? 0.05 : 0.22;
    g.addColorStop(start, 'rgba(0,0,0,0)'); g.addColorStop(Math.min(start + 0.35, 1), 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  };

  size(); draw(0);
  addEventListener('resize', () => { size(); draw(performance.now() / 1000); });
  if (still) return;

  hero.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.target = 0.55;
  });
  hero.addEventListener('pointerleave', () => { ptr.target = 0; });

  const loop = now => {
    if (!visible) return;
    requestAnimationFrame(loop);
    if (now - last < 40) return; // about 25 frames a second is plenty for drifting lines
    last = now;
    ptr.a += (ptr.target - ptr.a) * 0.08;
    draw(now / 1000);
  };
  new IntersectionObserver(e => {
    const was = visible; visible = e[0].isIntersecting;
    if (visible && !was) requestAnimationFrame(loop);
  }).observe(cv);
  requestAnimationFrame(loop);
})();

// home rings: a radar beam sweeps around, and each bubble pings as the beam passes it
(() => {
  const rings = document.querySelector('.rings');
  if (!rings || !rings.querySelector('.sweep') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const period = parseFloat(getComputedStyle(rings).getPropertyValue('--sweep')) || 8;
  rings.querySelectorAll('.bubble').forEach(b => {
    // --a is measured from 3 o'clock; the beam starts at 12 o'clock and turns clockwise
    const turn = (((parseFloat(b.style.getPropertyValue('--a')) || 0) + 90) % 360 + 360) % 360;
    b.style.setProperty('--ping', (turn / 360 * period).toFixed(3) + 's');
  });
  rings.classList.add('sweeping');
})();

// home figures: count up to each number the first time it scrolls into view
(() => {
  const els = document.querySelectorAll('[data-count]');
  if (!els.length || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const run = (el, shown) => {
    const target = Number(el.dataset.count), start = performance.now(), dur = 1600;
    const step = now => {
      const p = Math.min((now - start) / dur, 1);
      shown.textContent = Math.round(target * (1 - Math.pow(1 - p, 4))).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    io.unobserve(en.target);
    // follow the card's own reveal stagger (--d)
    const delay = parseFloat(getComputedStyle(en.target.parentElement).getPropertyValue('--d')) || 0;
    setTimeout(() => run(en.target, en.target.firstChild), delay * 1000);
  }), { threshold: 0.6 });
  els.forEach(el => {
    // screen readers get the real number; the counting copy is hidden from them
    const shown = document.createElement('span'), real = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true'); shown.textContent = '0';
    real.className = 'sr-only'; real.textContent = el.textContent;
    el.replaceChildren(shown, real);
    io.observe(el);
  });
})();

// ---------- motion layer ----------
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // each run of sibling reveals gets a gentle stagger, unless the page set one
  const seen = new Map();
  document.querySelectorAll('.reveal').forEach(el => {
    const p = el.parentElement, n = seen.get(p) || 0;
    seen.set(p, n + 1);
    if (n && !el.style.getPropertyValue('--d')) el.style.setProperty('--d', Math.min(n * 0.07, 0.42).toFixed(2) + 's');
  });
  document.querySelectorAll('.rings :is(.bubble, .ring-pill)').forEach((b, i) => b.style.setProperty('--n', i));

  if (reduce) {
    const svg = document.querySelector('.lens svg');
    if (svg && svg.pauseAnimations) svg.pauseAnimations();
  } else {
    // headings rise in word by word
    document.querySelectorAll('.reveal:is(h1, .h2, .pf-title)').forEach(h => {
      let i = 0;
      const walk = node => [...node.childNodes].forEach(n => {
        if (n.nodeType === 1) { walk(n); return; }
        if (n.nodeType !== 3 || !n.textContent.trim()) return;
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (!part.trim()) { frag.append(part); return; }
          const w = document.createElement('span'), inner = document.createElement('span');
          w.className = 'w'; inner.textContent = part; inner.style.setProperty('--i', i++);
          w.append(inner); frag.append(w);
        });
        n.replaceWith(frag);
      });
      walk(h);
      h.classList.add('is-split');
    });

    // small mono labels decode like a monitor readout the first time they appear
    const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+#';
    const decode = el => {
      const tn = [...el.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
      if (!tn) return;
      const text = tn.textContent, t0 = performance.now(), dur = Math.min(300 + text.length * 22, 1100);
      el.classList.add('decoding');
      const step = now => {
        const p = Math.min((now - t0) / dur, 1), k = Math.floor(p * text.length);
        let out = text.slice(0, k);
        for (let j = k; j < text.length; j++) out += /\s/.test(text[j]) ? text[j] : glyphs[(Math.random() * glyphs.length) | 0];
        tn.textContent = p < 1 ? out : text;
        if (p < 1) requestAnimationFrame(step); else el.classList.remove('decoding');
      };
      requestAnimationFrame(step);
    };
    const labels = document.querySelectorAll('.eyebrow, .pf-no, .kicker, .ticker-label');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const d = parseFloat(getComputedStyle(e.target).getPropertyValue('--d')) || 0;
        setTimeout(() => decode(e.target), 120 + d * 1000);
      }), { threshold: 0.6 });
      labels.forEach(l => io.observe(l));
    }

    // the hero lens leans toward the pointer
    const hero = document.querySelector('.hero'), lens = document.querySelector('.lens');
    if (hero && lens && fine) {
      hero.addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect();
        lens.style.setProperty('--px', (((e.clientX - r.left) / r.width - 0.5) * 26).toFixed(1));
        lens.style.setProperty('--py', (((e.clientY - r.top) / r.height - 0.5) * 26).toFixed(1));
      });
      hero.addEventListener('pointerleave', () => { lens.style.setProperty('--px', 0); lens.style.setProperty('--py', 0); });
    }

    if (fine) {
      // buttons lean toward the pointer
      document.querySelectorAll('.btn, .cta, .to-top').forEach(b => {
        b.addEventListener('pointermove', e => {
          const r = b.getBoundingClientRect();
          b.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`;
        });
        b.addEventListener('pointerleave', () => { b.style.translate = ''; });
      });

      // project screenshots tilt with the pointer, with a soft glare
      document.querySelectorAll('.pf-media').forEach(m => {
        const f = m.querySelector('.pf-frame'), g = m.querySelector('.pf-glare');
        m.addEventListener('pointermove', e => {
          const r = m.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
          f.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg'); f.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
          g.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%'); g.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%');
        });
        m.addEventListener('pointerleave', () => { f.style.removeProperty('--rx'); f.style.removeProperty('--ry'); });
      });
    }
  }

  // card spotlight follows the pointer
  if (fine) document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.card, .demo, .post, .area, .pillar, .stack-tile, .degree, .aside-card, .risk-card, .fit-list li, .role-meta');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
  }, { passive: true });

  // scroll progress: the line under the nav and the ring on the back-to-top button
  const bar = document.querySelector('.progress'), up = document.querySelector('.to-top');
  let queued = false;
  const update = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(scrollY / max, 1) : 0;
    if (bar) bar.style.setProperty('--p', p.toFixed(4));
    if (up) { up.style.setProperty('--p', p.toFixed(4)); up.classList.toggle('show', scrollY > innerHeight * 0.8); }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
})();
