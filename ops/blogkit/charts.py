"""Chart primitives for the write-ups: inline SVG that takes its colours from the page (light and dark), with a
tooltip on every mark, an entry animation, and a table of the same numbers under each chart.

Series colours are the four validated slots s1..s4 in blog.css (teal, gold, violet, rose), always in that order.
"""

from __future__ import annotations

import contextlib
import html
import math

W = 1000


@contextlib.contextmanager
def narrow(width: int = 500):
    """Draw at a narrower width, for a chart that sits in half a column, so its text stays readable."""
    global W
    old, W = W, width
    try:
        yield
    finally:
        W = old


def esc(s) -> str:
    return html.escape(str(s), quote=True)


def pct(v: float | None, digits: int = 0) -> str:
    if v is None:
        return "–"
    return f"{v * 100:.{digits}f}%"


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return 0.0, 1.0
    p = k / n
    d = 1 + z * z / n
    c = p + z * z / (2 * n)
    r = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return max(0.0, (c - r) / d), min(1.0, (c + r) / d)


def text(x, y, s, cls="c-lbl", anchor="start", extra="") -> str:
    return f'<text x="{x:.1f}" y="{y:.1f}" class="{cls}" text-anchor="{anchor}"{extra}>{esc(s)}</text>'


def legend(items) -> str:
    """items: (css colour var, label, kind) with kind 'box', 'line' or 'dash'."""
    out = []
    for color, label, kind in items:
        cls = "" if kind == "box" else f' class="{kind}"'
        out.append(f'<span><i{cls} style="--c:var({color})"></i>{esc(label)}</span>')
    return f'<div class="legend">{"".join(out)}</div>'


def table(head: list[str], rows: list[list], num_from: int = 1) -> str:
    th = "".join(f"<th{' class=num' if i >= num_from else ''}>{esc(h)}</th>" for i, h in enumerate(head))
    body = "".join(
        "<tr>" + "".join(f"<td{' class=num' if i >= num_from else ''}>{esc(c)}</td>" for i, c in enumerate(r)) + "</tr>"
        for r in rows
    )
    return f'<div class="tbl"><table><thead><tr>{th}</tr></thead><tbody>{body}</tbody></table></div>'


def block(cid: str, title: str, sub: str, svg: str, caption: str, numbers: str, leg: str = "", wide=False) -> str:
    details = f"<details><summary>Show the numbers</summary>{numbers}</details>" if numbers else ""
    return (
        f'<figure class="chart" id="{cid}">'
        f"<h4>{esc(title)}</h4>"
        + (f'<p class="sub">{sub}</p>' if sub else "")
        + leg
        + svg
        + (f"<figcaption>{caption}</figcaption>" if caption else "")
        + details
        + "</figure>"
    )


def svg_open(h: int, label: str) -> str:
    return f'<svg viewBox="0 0 {W} {h}" role="img" aria-label="{esc(label)}">'


def x_axis_pct(x0, x1, y_top, y_bot, ticks=(0, 0.25, 0.5, 0.75, 1), at_bottom=True) -> str:
    out = []
    for t in ticks:
        x = x0 + (x1 - x0) * t
        out.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{y_top}" y2="{y_bot}" class="c-grid"/>')
        out.append(text(x, (y_bot + 16) if at_bottom else (y_top - 6), f"{t * 100:.0f}%", "c-ax", "middle"))
    return "".join(out)


# ---------------------------------------------------------------------------------------------- bar charts


def hbars(
    rows, label_w=250, value_w=86, row_h=34, bar_h=12, gap=4, scale=1.0, fmt=pct, note_w=0, axis=True
) -> tuple[str, int]:
    """Grouped horizontal bars. rows: dicts with label, sub (optional), note (optional), bars: list of
    (value, colour class, tip). Returns (svg body, height)."""
    x0, x1 = label_w, W - value_w - note_w
    top = 24
    out = []
    y = top
    i = 0
    for r in rows:
        nb = len(r["bars"])
        h = max(row_h, nb * (bar_h + gap) + 10 + (12 if r.get("sub") else 0))
        cy = y + h / 2
        tips = "\n".join(t for _, _, t in r["bars"] if t)
        out.append(
            f'<rect x="0" y="{y:.1f}" width="{W}" height="{h:.1f}" class="c-hit" data-tip="{esc(r["label"] + chr(10) + tips)}" tabindex="0"/>'
        )
        ly = cy + 4 - (7 if r.get("sub") else 0)
        out.append(text(label_w - 14, ly, r["label"], "c-lbl", "end"))
        if r.get("sub"):
            out.append(text(label_w - 14, ly + 16, r["sub"], "c-lbl2", "end"))
        by = cy - (nb * (bar_h + gap) - gap) / 2
        for v, cls, _tip in r["bars"]:
            w = max(0.0, (x1 - x0) * (v or 0) / scale)
            out.append(f'<rect x="{x0}" y="{by:.1f}" width="{x1 - x0}" height="{bar_h}" rx="3" class="c-track"/>')
            out.append(
                f'<rect x="{x0}" y="{by:.1f}" width="{max(w, 0.0):.1f}" height="{bar_h}" rx="3" class="gx {cls}" style="--i:{i}"/>'
            )
            out.append(text(x1 + 10, by + bar_h - 2, fmt(v), "c-val"))
            by += bar_h + gap
            i += 1
        if r.get("note"):
            out.append(text(W - 4, cy + 4, r["note"], "c-lbl2", "end"))
        y += h
    grid = x_axis_pct(x0, x1, top - 6, y + 2) if axis and scale == 1.0 else ""
    return grid + "".join(out), int(y + 26)


def overlay_hbars(rows, label_w=270, value_w=110, row_h=30) -> tuple[str, int]:
    """One bar per row drawn over a lighter, longer one (for example own category over any alert)."""
    x0, x1 = label_w, W - value_w
    top = 24
    out = []
    y = top
    for i, r in enumerate(rows):
        cy = y + row_h / 2
        out.append(
            f'<rect x="0" y="{y}" width="{W}" height="{row_h}" class="c-hit" data-tip="{esc(r["tip"])}" tabindex="0"/>'
        )
        out.append(text(label_w - 14, cy + 4, r["label"], "c-lbl", "end"))
        out.append(f'<rect x="{x0}" y="{cy - 8}" width="{x1 - x0}" height="16" rx="3" class="c-track"/>')
        if r.get("back") is not None:
            out.append(
                f'<rect x="{x0}" y="{cy - 8}" width="{(x1 - x0) * r["back"]:.1f}" height="16" rx="3" class="gx {r.get("back_cls", "f1s")}" style="--i:{i}"/>'
            )
        if r.get("front") is not None:
            out.append(
                f'<rect x="{x0}" y="{cy - 8}" width="{(x1 - x0) * r["front"]:.1f}" height="16" rx="3" class="gx {r.get("front_cls", "f1")}" style="--i:{i}"/>'
            )
        out.append(text(x1 + 10, cy + 4, r["value"], "c-val"))
        if r.get("note"):
            out.append(text(W - 2, cy + 4, r["note"], "c-lbl2", "end"))
        y += row_h
    return x_axis_pct(x0, x1, top - 6, y + 2) + "".join(out), int(y + 26)


def vbars(cols, h=300, left=48, bottom=58, top=26, fmt=pct) -> tuple[str, int]:
    """Vertical bars on a 0–100% scale. cols: dicts with label, value, cls, tip, under (small text under label)."""
    x0, x1, y0, y1 = left, W - 10, top, h - bottom
    out = []
    for t in (0, 0.25, 0.5, 0.75, 1):
        y = y1 - (y1 - y0) * t
        out.append(f'<line x1="{x0}" x2="{x1}" y1="{y:.1f}" y2="{y:.1f}" class="c-grid"/>')
        out.append(text(x0 - 8, y + 4, f"{t * 100:.0f}%", "c-ax", "end"))
    n = len(cols)
    slot = (x1 - x0) / n
    bw = min(56, slot * 0.62)
    for i, c in enumerate(cols):
        cx = x0 + slot * (i + 0.5)
        v = c["value"] or 0
        bh = (y1 - y0) * v
        out.append(
            f'<rect x="{cx - slot / 2:.1f}" y="{y0}" width="{slot:.1f}" height="{y1 - y0 + bottom - 10}" class="c-hit" data-tip="{esc(c["tip"])}" tabindex="0"/>'
        )
        out.append(
            f'<rect x="{cx - bw / 2:.1f}" y="{y1 - bh:.1f}" width="{bw:.1f}" height="{max(bh, 0.0):.1f}" rx="4" class="gy {c["cls"]}" style="--i:{i}"/>'
        )
        out.append(text(cx, y1 - bh - 7, fmt(c["value"]), "c-val", "middle", ' class="gf"'))
        out.append(text(cx, y1 + 18, c["label"], "c-lbl", "middle"))
        if c.get("under"):
            out.append(text(cx, y1 + 34, c["under"], "c-ax", "middle"))
    out.append(f'<line x1="{x0}" x2="{x1}" y1="{y1}" y2="{y1}" class="c-axis"/>')
    return "".join(out), h


def stacked(segments, h=78, label_top=True) -> tuple[str, int]:
    """One horizontal bar split into parts. segments: (value, cls, label, tip)."""
    total = sum(s[0] for s in segments) or 1
    x = 0.0
    out = []
    y = 26 if label_top else 8
    for i, (v, cls, label, tip) in enumerate(segments):
        w = W * v / total
        out.append(
            f'<g data-tip="{esc(tip)}" tabindex="0"><rect x="{x + 1:.1f}" y="{y}" width="{max(w - 2, 0):.1f}" height="34" rx="5" class="gx {cls}" style="--i:{i}"/>'
        )
        if w > 46:
            out.append(text(x + w / 2, y + 22, f"{v:g}", "c-val-in", "middle", ' class="gf"'))
        out.append("</g>")
        if label_top and w > 70:
            out.append(text(x + 4, y - 8, label, "c-lbl2"))
        x += w
    return "".join(out), h


# ---------------------------------------------------------------------------------------------- xy charts


class XY:
    """A plot area with linear axes."""

    def __init__(self, h=340, left=56, right=24, top=20, bottom=44, x=(0, 1), y=(0, 1)):
        self.h, self.x0, self.x1, self.y0, self.y1 = h, left, W - right, top, h - bottom
        self.xr, self.yr = x, y
        self.out: list[str] = []

    def sx(self, v):
        return self.x0 + (self.x1 - self.x0) * (v - self.xr[0]) / (self.xr[1] - self.xr[0])

    def sy(self, v):
        return self.y1 - (self.y1 - self.y0) * (v - self.yr[0]) / (self.yr[1] - self.yr[0])

    def axes(self, xticks, yticks, xfmt=str, yfmt=str, xlabel="", ylabel=""):
        for t in yticks:
            y = self.sy(t)
            self.out.append(f'<line x1="{self.x0}" x2="{self.x1}" y1="{y:.1f}" y2="{y:.1f}" class="c-grid"/>')
            self.out.append(text(self.x0 - 8, y + 4, yfmt(t), "c-ax", "end"))
        for t in xticks:
            x = self.sx(t)
            self.out.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{self.y0}" y2="{self.y1}" class="c-grid"/>')
            self.out.append(text(x, self.y1 + 18, xfmt(t), "c-ax", "middle"))
        self.out.append(f'<line x1="{self.x0}" x2="{self.x1}" y1="{self.y1}" y2="{self.y1}" class="c-axis"/>')
        if xlabel:
            self.out.append(text((self.x0 + self.x1) / 2, self.h - 6, xlabel, "c-lbl2", "middle"))
        if ylabel:
            self.out.append(
                f'<text x="14" y="{(self.y0 + self.y1) / 2:.1f}" class="c-lbl2" text-anchor="middle" '
                f'transform="rotate(-90 14 {(self.y0 + self.y1) / 2:.1f})">{esc(ylabel)}</text>'
            )

    def line(self, pts, cls="k1", width=2.0, dash=False, animate=True):
        d = "M" + "L".join(f"{self.sx(x):.1f} {self.sy(y):.1f}" for x, y in pts)
        extra = ' stroke-dasharray="5 5"' if dash else ""
        g = ' class="gl c-line ' + cls + '" pathLength="1"' if animate and not dash else f' class="c-line {cls}"'
        self.out.append(f'<path d="{d}"{g} stroke-width="{width}"{extra}/>')

    def area(self, pts, cls="f1"):
        d = "M" + "L".join(f"{self.sx(x):.1f} {self.sy(y):.1f}" for x, y in pts)
        d += f"L{self.sx(pts[-1][0]):.1f} {self.y1}L{self.sx(pts[0][0]):.1f} {self.y1}Z"
        self.out.append(f'<path d="{d}" class="gf c-area {cls}"/>')

    def dot(self, x, y, cls="f1", r=6, tip=None, i=0, ring=True):
        t = f' data-tip="{esc(tip)}" tabindex="0"' if tip else ""
        self.out.append(
            f'<circle cx="{self.sx(x):.1f}" cy="{self.sy(y):.1f}" r="{r}" class="gp {cls}{" c-dot" if ring else ""}" style="--i:{i}"{t}/>'
        )

    def crosshair(self, xs, tips):
        """Invisible columns over each x, each with a tooltip: hover anywhere to read a step."""
        if len(xs) < 2:
            return
        for j, (x, tip) in enumerate(zip(xs, tips, strict=True)):
            left = self.sx(x) - (self.sx(x) - self.sx(xs[j - 1])) / 2 if j else self.sx(x)
            right = self.sx(x) + (self.sx(xs[j + 1]) - self.sx(x)) / 2 if j + 1 < len(xs) else self.sx(x)
            self.out.append(
                f'<rect x="{left:.1f}" y="{self.y0}" width="{max(right - left, 1):.1f}" height="{self.y1 - self.y0}" class="c-hit" data-tip="{esc(tip)}"/>'
            )

    def vline(self, x, label=None):
        self.out.append(
            f'<line x1="{self.sx(x):.1f}" x2="{self.sx(x):.1f}" y1="{self.y0}" y2="{self.y1}" class="c-ref"/>'
        )
        if label:
            self.out.append(text(self.sx(x) + 6, self.y0 + 12, label, "c-lbl2"))

    def label(self, x, y, s, cls="c-lbl", anchor="start", dx=0, dy=0):
        self.out.append(text(self.sx(x) + dx, self.sy(y) + dy, s, cls, anchor, ' class="gf"'))

    def svg(self, label: str) -> str:
        return svg_open(self.h, label) + "".join(self.out) + "</svg>"


def heat(rows, cols, values, tips, label_w=230, cell_h=34, top=46, fmt=pct, hue="var(--s1)") -> tuple[str, int]:
    """A grid of cells, darker for more. values[r][c] in [0, 1] or None."""
    x0 = label_w
    cw = (W - x0) / len(cols)
    out = []
    for j, c in enumerate(cols):
        out.append(text(x0 + cw * (j + 0.5), top - 12, c, "c-lbl2", "middle"))
    k = 0
    for i, r in enumerate(rows):
        y = top + i * cell_h
        out.append(text(label_w - 12, y + cell_h / 2 + 4, r, "c-lbl", "end"))
        for j in range(len(cols)):
            v = values[i][j]
            x = x0 + cw * j
            if v is None:
                out.append(
                    f'<rect x="{x + 1:.1f}" y="{y + 1}" width="{cw - 2:.1f}" height="{cell_h - 2}" rx="4" class="c-track"/>'
                )
                continue
            op = 0.12 + 0.88 * v
            ink = "c-val-in" if v > 0.5 else "c-val"
            out.append(
                f'<g data-tip="{esc(tips[i][j])}" tabindex="0"><rect x="{x + 1:.1f}" y="{y + 1}" width="{cw - 2:.1f}" height="{cell_h - 2}" rx="4" '
                f'style="fill:{hue};opacity:{op:.2f};--i:{k}" class="gp"/>'
                + text(x + cw / 2, y + cell_h / 2 + 4, fmt(v), ink, "middle", ' class="gf"')
                + "</g>"
            )
            k += 1
    return "".join(out), int(top + len(rows) * cell_h + 8)


def waiting(cid: str, title: str, what: str) -> str:
    """The place of a chart whose data does not exist yet."""
    return (
        f'<figure class="chart waiting" id="{cid}"><h4>{esc(title)}</h4>'
        f'<p class="sub"><span class="pill wait">waiting for the first published run</span> {what}</p>'
        '<svg viewBox="0 0 1000 120" aria-hidden="true">'
        + "".join(
            f'<rect x="250" y="{14 + i * 26}" width="{620 - i * 110}" height="12" rx="3" class="c-track"/>'
            f'<rect x="60" y="{14 + i * 26}" width="160" height="12" rx="3" class="c-track"/>'
            for i in range(4)
        )
        + "</svg></figure>"
    )
