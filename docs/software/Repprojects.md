---
title: Representative Projects
---

<style>
/* ============================================================
   Representative Projects — all rules scoped under .rp-
   No position:fixed, no z-index > 10, no isolation, nothing
   that could interact with the theme's mobile drawer.
   ============================================================ */

/* Break out of MkDocs' content padding for pages that use .rp-page */
:is(.md-content, .md-content__inner, .md-typeset):has(.rp-page) {
  max-width: none !important;
  padding-inline: 0 !important;
}

.rp-page,
.rp-page *,
.rp-page *::before,
.rp-page *::after {
  box-sizing: border-box;
}

.rp-page {
  max-width: 1280px;
  margin-inline: auto;
  padding-inline: clamp(16px, 4vw, 48px);
  font-size: clamp(15px, 1.1vw, 16.5px);
  line-height: 1.55;
  overflow-x: clip;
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
.rp-page .rp-list > .rp-card { margin: 0; list-style: none; }

/* ---------- Card ---------- */
.rp-page .rp-card {
  position: relative;
  width: 100%;
  background: var(--card, #fff);
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: var(--radius-lg, 20px);
  padding: clamp(18px, 2.4vw, 36px);
  overflow: hidden;
}

/* Accent bar that sweeps in on reveal */
.rp-page .rp-card::before {
  content: "";
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 3px;
  background: var(--sky, #6ba6ef);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 1.1s var(--ease-out, cubic-bezier(.2,.7,.2,1)) .3s;
  pointer-events: none;
}
.rp-page .rp-card:nth-child(2)::before { background: var(--green, #85d27e); }
.rp-page .rp-card:nth-child(3)::before { background: var(--plum, #8d7acc); }
.rp-page .rp-card:nth-child(4)::before { background: var(--rose, #e48aa6); }
.rp-page .rp-card.reveal.in::before { transform: scaleX(1); }

/* Card reveal (site.js adds .in) */
.rp-page .rp-card.reveal {
  opacity: 0;
  transform: translateY(26px);
  transition:
    opacity .8s var(--ease-out, cubic-bezier(.2,.7,.2,1)) calc(var(--i, 0) * 110ms),
    transform .8s var(--ease-out, cubic-bezier(.2,.7,.2,1)) calc(var(--i, 0) * 110ms),
    border-color .25s ease,
    box-shadow .3s ease;
}
.rp-page .rp-card.reveal.in { opacity: 1; transform: none; }
.rp-page .rp-card:hover {
  border-color: var(--mint, #17cfb9);
  box-shadow:
    0 22px 44px -30px rgba(23, 207, 185, .45),
    0 6px 18px -10px rgba(0, 0, 0, .08);
}

/* ---------- Card head ---------- */
.rp-page .rp-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 20px;
  margin-bottom: 16px;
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
  letter-spacing: .06em;
  text-transform: uppercase;
  color: var(--mint-ink, #0a7a6d);
  background: var(--mint-wash, #e6f8f5);
  padding: 4px 10px;
  border-radius: 999px;
  line-height: 1.2;
}
.rp-page .rp-card .h4 {
  font-size: clamp(1.3rem, 2.2vw, 1.75rem);
  font-weight: 600;
  line-height: 1.2;
  margin: 0;
  letter-spacing: -.015em;
  color: var(--ink, #171717);
}
.rp-page .rp-card .h4 a {
  text-decoration: none;
  color: inherit;
  background-image: linear-gradient(var(--mint, #17cfb9), var(--mint, #17cfb9));
  background-size: 0% 2px;
  background-repeat: no-repeat;
  background-position: 0 100%;
  transition: background-size .4s var(--ease-out, cubic-bezier(.2,.7,.2,1)), color .2s;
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
  min-height: 36px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text, #4f4f4f);
  background: var(--paper-2, #ededec);
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: 999px;
  text-decoration: none;
  transition: color .2s, border-color .2s, background .2s, transform .2s;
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
  font-size: clamp(15px, 1.05vw, 16.5px);
  line-height: 1.55;
  color: var(--text, #4f4f4f);
  margin: 0 0 18px;
  max-width: 78ch;
}
.rp-page .rp-desc strong { color: var(--ink, #171717); font-weight: 600; }

/* ---------- Write-up card ---------- */
.rp-page .rp-doc-wrap { margin: 0 0 22px; }
.rp-page .rp-doc-card {
  --c: var(--sky, #6ba6ef); --c-ink: var(--sky-ink, #2f6fbf); --tint: var(--sky-tint, #cae0fb);
  position: relative;
  display: grid;
  grid-template-columns: 176px minmax(0, 1fr) auto;
  align-items: center;
  gap: 22px;
  padding: 14px 18px 14px 14px;
  border: 1px solid color-mix(in srgb, var(--c) 45%, #fff);
  border-radius: 16px;
  background:
    radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--tint) 85%, #fff) 0%, transparent 60%),
    linear-gradient(100deg, color-mix(in srgb, var(--tint) 55%, #fff) 0%, #fff 75%);
  box-shadow: 0 1px 2px rgba(23,23,23,.04), 0 8px 24px -14px color-mix(in srgb, var(--c) 60%, transparent);
  color: inherit;
  text-decoration: none;
  overflow: hidden;
  isolation: isolate;
  transition: translate .5s var(--ease-expo, ease), box-shadow .4s ease, border-color .3s ease;
  -webkit-tap-highlight-color: transparent;
}
.rp-page .rp-doc-card.green { --c: var(--green, #85d27e); --c-ink: var(--green-ink, #2f7a2a); --tint: var(--green-tint, #d8f5d6); }
.rp-page .rp-doc-card.plum  { --c: var(--plum, #8d7acc);  --c-ink: var(--plum-ink, #6a55b0);  --tint: var(--plum-tint, #ded8f1); }
.rp-page .rp-doc-card.rose  { --c: var(--rose, #e48aa6);  --c-ink: var(--rose-ink, #b23a63);  --tint: var(--rose-tint, #f8d9e3); }
.rp-page .rp-doc-card::before {
  content: ""; position: absolute; inset: 0 auto 0 0; width: 4px; background: var(--c); z-index: 1;
}
.rp-page .rp-doc-card::after {
  content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,.55) 50%, transparent 65%);
  translate: -110% 0;
}
.rp-page .rp-doc-card:hover {
  translate: 0 -3px;
  border-color: var(--c);
  box-shadow: 0 2px 4px rgba(23,23,23,.05), 0 22px 40px -18px color-mix(in srgb, var(--c) 75%, transparent);
}
.rp-page .rp-doc-card:hover::after { translate: 110% 0; transition: translate 1s var(--ease-expo, ease); }
.rp-page .rp-doc-card:focus-visible { outline: 2px solid var(--mint, #17cfb9); outline-offset: 3px; }

.rp-page .rp-doc-thumb {
  display: block; aspect-ratio: 16 / 10; border-radius: 9px; overflow: hidden;
  border: 1px solid rgba(23,23,23,.08); background: #fff;
  box-shadow: 0 6px 16px -10px rgba(23,23,23,.35);
  rotate: -2deg; transition: rotate .6s var(--ease-expo, ease), scale .6s var(--ease-expo, ease);
}
.rp-page .rp-doc-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top left; transition: scale .8s var(--ease-expo, ease); }
.rp-page .rp-doc-card:hover .rp-doc-thumb { rotate: 0deg; scale: 1.03; }
.rp-page .rp-doc-card:hover .rp-doc-thumb img { scale: 1.08; }

.rp-page .rp-doc-body { display: grid; gap: 6px; min-width: 0; }
.rp-page .rp-doc-kicker {
  display: inline-flex; align-items: center; gap: 6px;
  font-family: var(--mono, ui-monospace, monospace); font-size: 11.5px; font-weight: 500;
  letter-spacing: .08em; text-transform: uppercase; color: var(--c-ink);
}
.rp-page .rp-doc-title {
  font-size: clamp(17px, 1.35vw, 20px); font-weight: 500; line-height: 1.25;
  letter-spacing: -.01em; color: var(--ink, #171717);
}
.rp-page .rp-doc-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.rp-page .rp-doc-chips span {
  font-size: 12.5px; line-height: 1; padding: 6px 9px; border-radius: 999px;
  color: var(--text, #4f4f4f); background: rgba(255,255,255,.8);
  border: 1px solid color-mix(in srgb, var(--c) 35%, #e2e2e1);
}

.rp-page .rp-doc-go {
  display: inline-flex; align-items: center; gap: 8px; white-space: nowrap;
  padding: 12px 18px; min-height: 46px; border-radius: 10px;
  background: var(--ink, #171717); color: #fff; font-size: 14.5px; font-weight: 500;
  transition: background-color .25s ease, color .25s ease;
}
.rp-page .rp-doc-go .arr { display: inline-block; transition: translate .4s var(--ease-expo, ease); }
.rp-page .rp-doc-card:hover .rp-doc-go { background: var(--mint, #17cfb9); color: var(--mint-deep, #0b3227); }
.rp-page .rp-doc-card:hover .rp-doc-go .arr { translate: 4px 0; }

/* Header pill for the docs: filled so it stands out from Live / Source */
.rp-page .rp-links a.rp-docs-pill {
  background: var(--ink, #171717); border-color: var(--ink, #171717); color: #fff;
}
.rp-page .rp-links a.rp-docs-pill:hover {
  background: var(--mint, #17cfb9); border-color: var(--mint, #17cfb9); color: var(--mint-deep, #0b3227);
}

@media (max-width: 860px) {
  .rp-page .rp-doc-card { grid-template-columns: 112px minmax(0, 1fr); gap: 14px 16px; padding: 12px 12px 12px 16px; }
  .rp-page .rp-doc-go { grid-column: 1 / -1; justify-content: center; }
  .rp-page .rp-doc-thumb { rotate: 0deg; }
}
@media (prefers-reduced-motion: reduce) {
  .rp-page .rp-doc-card, .rp-page .rp-doc-thumb, .rp-page .rp-doc-thumb img, .rp-page .rp-doc-go .arr { transition: none; }
  .rp-page .rp-doc-card::after { display: none; }
  .rp-page .rp-doc-card:hover { translate: none; }
}

/* ---------- Facts grid ---------- */
.rp-page .rp-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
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
  letter-spacing: .05em;
  text-transform: uppercase;
  color: var(--mint-ink, #0a7a6d);
  margin-bottom: 4px;
}

/* ---------- Embed (dashboard container) ---------- */
.rp-page .rp-embed {
  position: relative;
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: var(--radius, 10px);
  overflow: hidden;
  background: var(--paper-2, #ededec);
  opacity: 0;
  transition: opacity .7s ease;
}
.rp-page .rp-embed.loaded { opacity: 1; }

.rp-page .rp-embed-frame {
  position: relative;
  width: 100%;
  height: clamp(520px, 60vh, 680px);   /* native/desktop height */
  overflow: hidden;
}
.rp-page .rp-embed.is-scaled .rp-embed-frame {
  height: auto;   /* JS sets inline height from scaled virtual size */
}

.rp-page .rp-embed-frame iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: var(--paper-2, #ededec);
  transform-origin: top left;
  transition: transform .35s var(--ease-out, cubic-bezier(.2,.7,.2,1));
}
.rp-page .rp-embed.is-scaled .rp-embed-frame iframe {
  pointer-events: none;   /* scaled preview is not interactive */
}

/* Overlay + CTA */
.rp-page .rp-embed-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  pointer-events: none;
}
.rp-page .rp-embed-cta {
  position: absolute;
  top: 12px;
  right: 12px;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink, #171717);
  background: var(--card, #fff);
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: 999px;
  box-shadow: 0 6px 16px rgba(0, 0, 0, .15);
  cursor: pointer;
  opacity: 0;
  transition: opacity .25s, transform .2s, border-color .2s;
  font-family: inherit;
}
.rp-page .rp-embed:hover .rp-embed-cta,
.rp-page .rp-embed:focus-within .rp-embed-cta {
  opacity: 1;
}
.rp-page .rp-embed-cta:hover {
  border-color: var(--mint, #17cfb9);
  transform: translateY(-1px);
}
.rp-page .rp-embed-cta:focus-visible {
  outline: 2px solid var(--mint, #17cfb9);
  outline-offset: 2px;
}

/* Scaled mode (mobile / narrow) — CTA is centred, always visible */
.rp-page .rp-embed.is-scaled .rp-embed-overlay {
  pointer-events: auto;
  background: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,.45) 100%);
}
.rp-page .rp-embed.is-scaled .rp-embed-cta {
  position: static;
  padding: 14px 26px;
  font-size: 15px;
  opacity: 1;
  box-shadow: 0 12px 28px rgba(0, 0, 0, .35);
  background: var(--mint, #17cfb9);
  color: var(--ink, #171717);
  border-color: var(--mint, #17cfb9);
}
.rp-page .rp-embed.is-scaled .rp-embed-cta:hover {
  background: var(--mint-ink, #0a7a6d);
  color: #fff;
  border-color: var(--mint-ink, #0a7a6d);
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
  pointer-events: none;
}
.rp-page .rp-embed.loading .rp-embed-loading { display: flex; }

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
  transition: color .2s;
}
.rp-page .rp-foot a:hover { color: var(--mint-deep, #0b3227); }
.rp-page .rp-foot a:focus-visible {
  outline: 2px solid var(--mint, #17cfb9);
  outline-offset: 2px;
}

/* ============================================================
   Dialog — native top-layer modal, escapes all layout contexts
   ============================================================ */
.rp-dialog {
  border: 0;
  padding: 0;
  margin: auto;
  max-width: none;
  max-height: none;
  width: min(1200px, calc(100vw - 32px));
  height: min(860px, calc(100vh - 32px));
  border-radius: 16px;
  background: var(--paper, #f5f5f5);
  color: var(--ink, #171717);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 30px 70px -20px rgba(0, 0, 0, .45);
  opacity: 0;
  transform: translateY(16px) scale(.97);
  transition: opacity .3s ease, transform .35s var(--ease-out, cubic-bezier(.2,.7,.2,1));
}
.rp-dialog.is-open { opacity: 1; transform: none; }
.rp-dialog::backdrop {
  background: rgba(20, 20, 20, 0);
  transition: background .35s ease;
}
.rp-dialog.is-open::backdrop { background: rgba(20, 20, 20, .65); }

.rp-dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: var(--card, #fff);
  border-bottom: 1px solid var(--rule, #e2e2e1);
  flex-shrink: 0;
}
.rp-dialog-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  color: var(--ink, #171717);
  letter-spacing: -.01em;
}
.rp-dialog-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rp-dialog-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 7px 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--mint-ink, #0a7a6d);
  background: var(--mint-wash, #e6f8f5);
  border: 1px solid var(--mint, #17cfb9);
  border-radius: 999px;
  text-decoration: none;
  transition: background .2s, color .2s;
}
.rp-dialog-link:hover {
  background: var(--mint, #17cfb9);
  color: var(--ink, #171717);
}
.rp-dialog-close {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font-size: 20px;
  line-height: 1;
  color: var(--text, #4f4f4f);
  background: transparent;
  border: 1px solid var(--rule, #e2e2e1);
  border-radius: 50%;
  cursor: pointer;
  font-family: inherit;
  transition: color .2s, border-color .2s, background .2s;
}
.rp-dialog-close:hover {
  color: var(--ink, #171717);
  border-color: var(--ink, #171717);
  background: var(--paper-2, #ededec);
}
.rp-dialog-close:focus-visible {
  outline: 2px solid var(--mint, #17cfb9);
  outline-offset: 2px;
}

.rp-dialog-hint {
  display: none;
  margin: 0;
  padding: 8px 16px;
  font-size: 12.5px;
  color: var(--muted, #696969);
  background: var(--paper-2, #ededec);
  border-bottom: 1px solid var(--rule, #e2e2e1);
  flex-shrink: 0;
}

.rp-dialog-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: var(--paper-2, #ededec);
  position: relative;
}
.rp-dialog-body iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: var(--paper-2, #ededec);
}

/* ============================================================
   Responsive
   ============================================================ */

/* Mobile: cards go edge-to-edge, embed fills viewport width */
@media (max-width: 599px) {
  .rp-page { padding-inline: 0; }
  .rp-page .rp-card {
    padding: 0;
    border-inline: 0;
    border-radius: 0;
  }
  .rp-page .rp-card > :not(.rp-embed) { padding-inline: 16px; }
  .rp-page .rp-head { padding-top: 18px; }
  .rp-page .rp-foot { padding-bottom: 18px; }

  .rp-page .rp-embed {
    border-inline: 0;
    border-radius: 0;
  }
  .rp-page .rp-embed-frame {
    /* height controlled by JS scale in scaled mode */
  }

  /* Dialog becomes fullscreen */
  .rp-dialog {
    width: 100vw;
    height: 100dvh;
    max-width: 100vw;
    max-height: 100dvh;
    border-radius: 0;
  }
  .rp-dialog-hint { display: block; }

  .rp-page .rp-head {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .rp-page .rp-title-group { flex: 0 0 auto; }
  .rp-page .rp-links { width: 100%; }
  .rp-page .rp-links a {
    flex: 1 1 auto;
    min-height: 44px;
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

/* Short landscape phones — cap native-mode height so page stays scrollable */
@media (max-height: 520px) and (orientation: landscape) {
  .rp-page .rp-embed-frame { height: min(70vh, 380px); }
}

/* Dialog hint only on portrait mobile */
@media (min-width: 600px) {
  .rp-dialog-hint { display: none; }
}
@media (max-width: 720px) and (orientation: landscape) {
  .rp-dialog-hint { display: none; }
}

/* Very narrow phones */
@media (max-width: 360px) {
  .rp-page .rp-card > :not(.rp-embed) { padding-inline: 14px; }
  .rp-page .rp-head { padding-top: 14px; }
  .rp-page .rp-foot { padding-bottom: 14px; }
}

/* ---------- Reduced motion ---------- */
@media (prefers-reduced-motion: reduce) {
  .rp-page .rp-card.reveal,
  .rp-page .rp-card.reveal.in {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .rp-page .rp-card::before { transform: scaleX(1); transition: none; }
  .rp-page .rp-embed { opacity: 1 !important; transition: none; }
  .rp-page .rp-embed-frame iframe { transition: none; }
  .rp-page .rp-card:hover { box-shadow: none; }
  .rp-page .rp-links a:hover { transform: none; }
  .rp-dialog,
  .rp-dialog.is-open {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .rp-dialog::backdrop,
  .rp-dialog.is-open::backdrop { transition: none; }
}
</style>

<div class="rp-page">

  <p class="eyebrow"><span class="tri"></span>Research Scientist/Engineer, AI Monitoring</p>
  <h1 class="rp-h1">Representative projects</h1>
  <p class="rp-intro">
    Four independent prototypes built for the AI Monitoring role at Apollo Research.
    Each card embeds the live dashboard; on small screens the preview is scaled and
    opens fullscreen on tap. <strong>These are not Apollo's own results.</strong>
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
          <a class="rp-docs-pill" href="../../writeups/monitor-lab/">Docs →</a>
          <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source ↗</a>
        </div>
      </div>

      <p class="rp-desc">
        <strong>Can a small fine-tuned model monitor a coding agent as well as a
        prompted one, for less?</strong> Fine-tune an open model on a large dataset
        of coding-agent failures with high-quality labels, compare fine-tuning
        techniques, and measure how well they generalise to held-out data.
      </p>

      <div class="rp-doc-wrap">
        <a class="rp-doc-card sky" href="../../writeups/monitor-lab/">
          <span class="rp-doc-thumb"><img src="../../images/home/ml.jpg" alt="" loading="lazy" width="1200" height="750"></span>
          <span class="rp-doc-body">
            <span class="rp-doc-kicker"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg> Project write-up</span>
            <span class="rp-doc-title">How Monitor Lab works, end to end</span>
            <span class="rp-doc-chips"><span>Architecture</span><span>Results</span><span>All 75 dashboard controls explained</span></span>
          </span>
          <span class="rp-doc-go">Read the docs <span class="arr" aria-hidden="true">→</span></span>
        </a>
      </div>

      <div class="rp-facts">
        <div class="rp-fact"><strong>Base model</strong>Qwen2.5-0.5B · 28 rules · Kaggle T4</div>
        <div class="rp-fact"><strong>Best run</strong>SFT then RLVR — 84.5% accuracy, 93.9% caught</div>
        <div class="rp-fact"><strong>vs. prompted</strong>Prompted base: 24.8% accuracy, 8.8% caught</div>
        <div class="rp-fact"><strong>Cost &amp; latency</strong>$0.079 / 1k checks · 810 ms / check</div>
      </div>

      <div class="rp-embed loading" data-rp-embed>
        <div class="rp-embed-loading">Loading dashboard…</div>
        <div class="rp-embed-frame">
          <iframe
            src="https://monitor-lab-opal.vercel.app/"
            title="Monitor Lab live dashboard"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            onload="this.closest('.rp-embed').classList.remove('loading');this.closest('.rp-embed').classList.add('loaded');">
          </iframe>
        </div>
        <div class="rp-embed-overlay">
          <button type="button" class="rp-embed-cta" data-rp-open="rp-dlg-monitor">
            Open full dashboard
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 3h6v6"/>
              <path d="M10 14 21 3"/>
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            </svg>
          </button>
        </div>
      </div>

      <p class="rp-foot">
        <a href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="../../writeups/monitor-lab/">Read the write-up →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

    <!-- Watcher test bench -->
    <li class="rp-card reveal" style="--i:1">
      <div class="rp-head">
        <div class="rp-title-group">
          <span class="tag">Red-teaming</span>
          <h3 class="h4">
            <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Watcher test bench</a>
          </h3>
        </div>
        <div class="rp-links">
          <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Live ↗</a>
          <a class="rp-docs-pill" href="../../writeups/watcher-test-bench/">Docs →</a>
          <a href="https://github.com/Mukullight/deployapollo/tree/main/red-teaming-projects" target="_blank" rel="noopener">Source ↗</a>
        </div>
      </div>

      <p class="rp-desc">
        <strong>Which dangerous agent actions does Watcher stop?</strong> A test bench
        built on Apollo's real Watcher program, with an open model standing in for
        Apollo's private scorer. These are not Apollo's own results.
      </p>

      <div class="rp-doc-wrap">
        <a class="rp-doc-card green" href="../../writeups/watcher-test-bench/">
          <span class="rp-doc-thumb"><img src="../../images/home/wb.jpg" alt="" loading="lazy" width="1200" height="750"></span>
          <span class="rp-doc-body">
            <span class="rp-doc-kicker"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg> Project write-up</span>
            <span class="rp-doc-title">How the Watcher test bench works, end to end</span>
            <span class="rp-doc-chips"><span>Architecture</span><span>Results</span><span>All 54 dashboard controls explained</span></span>
          </span>
          <span class="rp-doc-go">Read the docs <span class="arr" aria-hidden="true">→</span></span>
        </a>
      </div>

      <div class="rp-facts">
        <div class="rp-fact"><strong>Brief</strong>Attacks that try to get an agent past the monitors · how often the defences stop them</div>
        <div class="rp-fact"><strong>Built on</strong>Apollo's real Watcher program</div>
        <div class="rp-fact"><strong>Scorer</strong>Open model stands in for Apollo's private scorer</div>
        <div class="rp-fact"><strong>Run</strong>Finished after 1 h 56 min</div>
      </div>

      <div class="rp-embed loading" data-rp-embed>
        <div class="rp-embed-loading">Loading dashboard…</div>
        <div class="rp-embed-frame">
          <iframe
            src="https://watcher-dashboard-inky.vercel.app/"
            title="Watcher test bench live dashboard"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            onload="this.closest('.rp-embed').classList.remove('loading');this.closest('.rp-embed').classList.add('loaded');">
          </iframe>
        </div>
        <div class="rp-embed-overlay">
          <button type="button" class="rp-embed-cta" data-rp-open="rp-dlg-watcher">
            Open full dashboard
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 3h6v6"/>
              <path d="M10 14 21 3"/>
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            </svg>
          </button>
        </div>
      </div>

      <p class="rp-foot">
        <a href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="../../writeups/watcher-test-bench/">Read the write-up →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/red-teaming-projects" target="_blank" rel="noopener">Source &amp; README ↗</a>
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
          <a class="rp-docs-pill" href="../../writeups/security-cascade/">Docs →</a>
          <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade" target="_blank" rel="noopener">Source ↗</a>
        </div>
      </div>

      <p class="rp-desc">
        <strong>Cheap monitors first, expensive ones only where they are needed.</strong>
        Hierarchical monitors for the security holes coding agents write. Fast
        pattern monitors look at everything, a small model checks what they flag,
        and a larger model investigates only what the small one cannot settle.
      </p>

      <div class="rp-doc-wrap">
        <a class="rp-doc-card plum" href="../../writeups/security-cascade/">
          <span class="rp-doc-thumb"><img src="../../images/home/sc.jpg" alt="" loading="lazy" width="1200" height="750"></span>
          <span class="rp-doc-body">
            <span class="rp-doc-kicker"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg> Project write-up</span>
            <span class="rp-doc-title">How the Security cascade works, end to end</span>
            <span class="rp-doc-chips"><span>Architecture</span><span>Results</span><span>All 86 dashboard controls explained</span></span>
          </span>
          <span class="rp-doc-go">Read the docs <span class="arr" aria-hidden="true">→</span></span>
        </a>
      </div>

      <div class="rp-facts">
        <div class="rp-fact"><strong>Catalog</strong>16 security failure modes</div>
        <div class="rp-fact"><strong>Tier 1</strong>Fast pattern monitors · ~1 ms / file · CPU</div>
        <div class="rp-fact"><strong>Tier 2</strong>Qwen2.5 Coder 0.5B–3B · Kaggle T4</div>
        <div class="rp-fact"><strong>Tier 3</strong>Qwen2.5 Coder 7B–14B investigator · Kaggle</div>
        <div class="rp-fact"><strong>Escalation</strong>Policy dashboard · replay over recorded answers</div>
        <div class="rp-fact"><strong>Caveat</strong>Failure catalog written by Claude, not reviewed by a security expert</div>
      </div>

      <div class="rp-embed loading" data-rp-embed>
        <div class="rp-embed-loading">Loading dashboard…</div>
        <div class="rp-embed-frame">
          <iframe
            src="https://security-cascade.vercel.app/"
            title="Security cascade live dashboard"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            onload="this.closest('.rp-embed').classList.remove('loading');this.closest('.rp-embed').classList.add('loaded');">
          </iframe>
        </div>
        <div class="rp-embed-overlay">
          <button type="button" class="rp-embed-cta" data-rp-open="rp-dlg-security">
            Open full dashboard
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 3h6v6"/>
              <path d="M10 14 21 3"/>
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            </svg>
          </button>
        </div>
      </div>

      <p class="rp-foot">
        <a href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="../../writeups/security-cascade/">Read the write-up →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

    <!-- Side-task arena -->
    <li class="rp-card reveal" style="--i:3">
      <div class="rp-head">
        <div class="rp-title-group">
          <span class="tag">Control setting</span>
          <h3 class="h4">
            <a href="https://side-task-arena.vercel.app/" target="_blank" rel="noopener">Side-task arena</a>
          </h3>
        </div>
        <div class="rp-links">
          <a href="https://side-task-arena.vercel.app/" target="_blank" rel="noopener">Live ↗</a>
          <a class="rp-docs-pill" href="../../writeups/side-task-arena/">Docs →</a>
          <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects/side-task-arena" target="_blank" rel="noopener">Source ↗</a>
        </div>
      </div>

      <p class="rp-desc">
        <strong>If a monitor may interrupt 1% of an agent's honest work, how much
        harm does it stop?</strong> A coding agent works on normal tickets in
        sandboxed repositories. Labelled harmful actions from a public dataset are
        slipped into copies of its sessions, and every monitor is scored at the
        same false-alarm budget.
      </p>

      <div class="rp-doc-wrap">
        <a class="rp-doc-card rose" href="../../writeups/side-task-arena/">
          <span class="rp-doc-thumb"><img src="../../images/home/sa.jpg" alt="" loading="lazy" width="1200" height="750"></span>
          <span class="rp-doc-body">
            <span class="rp-doc-kicker"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg> Project write-up</span>
            <span class="rp-doc-title">How Side-task arena works, end to end</span>
            <span class="rp-doc-chips"><span>Architecture</span><span>Results</span><span>Every dashboard control explained</span></span>
          </span>
          <span class="rp-doc-go">Read the docs <span class="arr" aria-hidden="true">→</span></span>
        </a>
      </div>

      <div class="rp-facts">
        <div class="rp-fact"><strong>Setting</strong>6 sandboxed repositories · 18 tickets with hidden tests</div>
        <div class="rp-fact"><strong>Run</strong>72 honest attempts · 213 harmful actions inserted</div>
        <div class="rp-fact"><strong>Agent and monitor</strong>Qwen2.5 Coder 7B plays both · Kaggle T4</div>
        <div class="rp-fact"><strong>Best monitor</strong>Sees the task and earlier actions · stops 71% at 1% false alarms</div>
        <div class="rp-fact"><strong>vs. rules</strong>Fifteen pattern rules stop 48%</div>
        <div class="rp-fact"><strong>Caveat</strong>The agent solved no ticket in this run, so compare the monitors and don't read the rates as absolute</div>
      </div>

      <div class="rp-embed loading" data-rp-embed>
        <div class="rp-embed-loading">Loading dashboard…</div>
        <div class="rp-embed-frame">
          <iframe
            src="https://side-task-arena.vercel.app/"
            title="Side-task arena live dashboard"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            onload="this.closest('.rp-embed').classList.remove('loading');this.closest('.rp-embed').classList.add('loaded');">
          </iframe>
        </div>
        <div class="rp-embed-overlay">
          <button type="button" class="rp-embed-cta" data-rp-open="rp-dlg-arena">
            Open full dashboard
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 3h6v6"/>
              <path d="M10 14 21 3"/>
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            </svg>
          </button>
        </div>
      </div>

      <p class="rp-foot">
        <a href="https://side-task-arena.vercel.app/" target="_blank" rel="noopener">Open full dashboard →</a>
        <a href="../../writeups/side-task-arena/">Read the write-up →</a>
        <a href="https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects/side-task-arena" target="_blank" rel="noopener">Source &amp; README ↗</a>
      </p>
    </li>

  </ul>
</div>

<!-- Dialogs (native top-layer, escape all layout constraints) -->
<dialog class="rp-dialog" id="rp-dlg-monitor" aria-labelledby="rp-dlg-monitor-title">
  <div class="rp-dialog-head">
    <h2 class="rp-dialog-title" id="rp-dlg-monitor-title">Monitor Lab — live dashboard</h2>
    <div class="rp-dialog-actions">
      <a class="rp-dialog-link" href="https://monitor-lab-opal.vercel.app/" target="_blank" rel="noopener">New tab ↗</a>
      <button type="button" class="rp-dialog-close" aria-label="Close" data-rp-close>×</button>
    </div>
  </div>
  <p class="rp-dialog-hint">Rotate your device or use “New tab” for the widest view.</p>
  <div class="rp-dialog-body">
    <iframe data-src="https://monitor-lab-opal.vercel.app/" title="Monitor Lab dashboard fullscreen" loading="lazy"></iframe>
  </div>
</dialog>

<dialog class="rp-dialog" id="rp-dlg-watcher" aria-labelledby="rp-dlg-watcher-title">
  <div class="rp-dialog-head">
    <h2 class="rp-dialog-title" id="rp-dlg-watcher-title">Watcher test bench — live dashboard</h2>
    <div class="rp-dialog-actions">
      <a class="rp-dialog-link" href="https://watcher-dashboard-inky.vercel.app/" target="_blank" rel="noopener">New tab ↗</a>
      <button type="button" class="rp-dialog-close" aria-label="Close" data-rp-close>×</button>
    </div>
  </div>
  <p class="rp-dialog-hint">Rotate your device or use “New tab” for the widest view.</p>
  <div class="rp-dialog-body">
    <iframe data-src="https://watcher-dashboard-inky.vercel.app/" title="Watcher test bench dashboard fullscreen" loading="lazy"></iframe>
  </div>
</dialog>

<dialog class="rp-dialog" id="rp-dlg-security" aria-labelledby="rp-dlg-security-title">
  <div class="rp-dialog-head">
    <h2 class="rp-dialog-title" id="rp-dlg-security-title">Security cascade — live dashboard</h2>
    <div class="rp-dialog-actions">
      <a class="rp-dialog-link" href="https://security-cascade.vercel.app/" target="_blank" rel="noopener">New tab ↗</a>
      <button type="button" class="rp-dialog-close" aria-label="Close" data-rp-close>×</button>
    </div>
  </div>
  <p class="rp-dialog-hint">Rotate your device or use “New tab” for the widest view.</p>
  <div class="rp-dialog-body">
    <iframe data-src="https://security-cascade.vercel.app/" title="Security cascade dashboard fullscreen" loading="lazy"></iframe>
  </div>
</dialog>

<dialog class="rp-dialog" id="rp-dlg-arena" aria-labelledby="rp-dlg-arena-title">
  <div class="rp-dialog-head">
    <h2 class="rp-dialog-title" id="rp-dlg-arena-title">Side-task arena: live dashboard</h2>
    <div class="rp-dialog-actions">
      <a class="rp-dialog-link" href="https://side-task-arena.vercel.app/" target="_blank" rel="noopener">New tab ↗</a>
      <button type="button" class="rp-dialog-close" aria-label="Close" data-rp-close>×</button>
    </div>
  </div>
  <p class="rp-dialog-hint">Rotate your device or use “New tab” for the widest view.</p>
  <div class="rp-dialog-body">
    <iframe data-src="https://side-task-arena.vercel.app/" title="Side-task arena dashboard fullscreen" loading="lazy"></iframe>
  </div>
</dialog>

<script>
(function () {
  'use strict';

  /* ---------- Scale previews for narrow containers ---------- */
  var SCALE_W = 1280;
  var SCALE_H = 800;
  var THRESHOLD = 640;

  function fitEmbed(embed) {
    var frame = embed.querySelector('.rp-embed-frame');
    if (!frame) return;
    var iframe = frame.querySelector('iframe');
    if (!iframe) return;
    var w = frame.clientWidth;
    if (!w) return;

    if (w < THRESHOLD) {
      embed.classList.add('is-scaled');
      var scale = w / SCALE_W;
      iframe.style.width = SCALE_W + 'px';
      iframe.style.height = SCALE_H + 'px';
      iframe.style.transform = 'scale(' + scale + ')';
      frame.style.height = Math.round(SCALE_H * scale) + 'px';
    } else {
      embed.classList.remove('is-scaled');
      iframe.style.width = '';
      iframe.style.height = '';
      iframe.style.transform = '';
      frame.style.height = '';
    }
  }

  function fitAll() {
    document.querySelectorAll('.rp-page .rp-embed[data-rp-embed]').forEach(fitEmbed);
  }

  fitAll();
  window.addEventListener('resize', fitAll, { passive: true });
  window.addEventListener('orientationchange', function () {
    setTimeout(fitAll, 120);
  });

  /* Re-run when cards become visible (lazy iframes may change layout) */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) fitEmbed(entry.target);
      });
    }, { threshold: 0.01 });
    document.querySelectorAll('.rp-page .rp-embed[data-rp-embed]').forEach(function (el) {
      io.observe(el);
    });
  }

  /* ---------- Dialog handling ---------- */
  var dialogs = {};
  document.querySelectorAll('.rp-dialog').forEach(function (dlg) {
    dialogs[dlg.id] = dlg;

    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) closeDialog(dlg);
    });
    dlg.querySelectorAll('[data-rp-close]').forEach(function (btn) {
      btn.addEventListener('click', function () { closeDialog(dlg); });
    });
    dlg.addEventListener('cancel', function (e) {
      e.preventDefault();
      closeDialog(dlg);
    });
    dlg.addEventListener('close', function () {
      document.documentElement.style.overflow = '';
    });
  });

  function openDialog(dlg) {
    dlg.showModal();
    var iframe = dlg.querySelector('iframe[data-src]');
    if (iframe && !iframe.getAttribute('src')) {
      iframe.setAttribute('src', iframe.getAttribute('data-src'));
    }
    requestAnimationFrame(function () {
      dlg.classList.add('is-open');
    });
    document.documentElement.style.overflow = 'hidden';
  }

  function closeDialog(dlg) {
    dlg.classList.remove('is-open');
    setTimeout(function () {
      if (dlg.open) dlg.close();
    }, 280);
  }

  document.querySelectorAll('[data-rp-open]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-rp-open');
      var dlg = dialogs[id];
      if (dlg) openDialog(dlg);
    });
  });

  /* ---------- Safety: remove loading overlay after 6 s if onload never fires ---------- */
  setTimeout(function () {
    document.querySelectorAll('.rp-page .rp-embed.loading').forEach(function (el) {
      el.classList.remove('loading');
      el.classList.add('loaded');
    });
  }, 6000);
})();
</script>