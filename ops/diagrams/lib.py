"""Drawing kit for the system design diagrams: a draw.io-like canvas, grouped cards with tool logos, routed
connectors with numbered steps, and data that moves along the main flows.

Everything is plain SVG with its own CSS, so a figure works as an <img> on GitHub, in the write-ups and offline.
The motion is CSS and SMIL inside the file; a reader who asks for reduced motion gets a still figure.
"""

from __future__ import annotations

import html
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
ICONS = json.loads((HERE / "icons" / "icons.json").read_text())

CANVAS, GRID, CARD, GROUP = "#111212", "#252727", "#1a1b1b", "#151616"
INK, DIM, LINE, HAIR = "#f4f5f5", "#a3a6a5", "#8b8f8d", "#3a3d3c"
TEAL, GOLD, VIOLET, AMBER, ROSE, GRAY, BLUE = (
    "#17cfb9",
    "#e8c05a",
    "#a58cf0",
    "#e09145",
    "#e57b8c",
    "#6f7472",
    "#7fb0f0",
)
COLORS = {"teal": TEAL, "gold": GOLD, "violet": VIOLET, "amber": AMBER, "rose": ROSE, "gray": LINE, "blue": BLUE}
FONT = "'DM Sans','Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif"

STYLE = """
.flow{stroke-dasharray:7 7;animation:flow 1.15s linear infinite}
.flow.slow{animation-duration:2.3s}
@keyframes flow{to{stroke-dashoffset:-14}}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2.6s ease-out infinite}
@keyframes pulse{0%{opacity:.6;transform:scale(1)}80%,100%{opacity:0;transform:scale(1.06,1.4)}}
.blink{animation:blink 2.4s ease-in-out infinite}
@keyframes blink{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){.flow,.pulse,.blink{animation:none}.packet{display:none}}
"""


def width(text: str, size: float, bold: bool = False) -> float:
    return len(text) * size * (0.56 if bold else 0.5)


def wrap(text: str, room: float, size: float = 11.8) -> list[str]:
    """Break a paragraph into lines that fit `room` pixels."""
    words, lines, cur = text.split(), [], ""
    for word in words:
        trial = f"{cur} {word}".strip()
        if width(trial, size) <= room or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def luminance(hex_color: str) -> float:
    r, g, b = (int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def brand_ink(hex_color: str) -> str:
    """A logo's own colour, lifted enough to read on a dark card; near-black logos turn white."""
    lum = luminance(hex_color)
    if lum < 0.12:
        return INK
    if lum >= 0.4:
        return hex_color
    r, g, b = (int(hex_color[i : i + 2], 16) for i in (1, 3, 5))
    mix = 0.42
    r, g, b = (round(c + (255 - c) * mix) for c in (r, g, b))
    return f"#{r:02x}{g:02x}{b:02x}"


def rgba(hex_color: str, alpha: float) -> str:
    r, g, b = (int(hex_color[i : i + 2], 16) for i in (1, 3, 5))
    return f"rgba({r},{g},{b},{alpha})"


def rounded(points: list[tuple[float, float]], r: float = 9) -> str:
    """An orthogonal polyline with rounded corners, as a path."""
    (x0, y0), out = points[0], [f"M{points[0][0]:g} {points[0][1]:g}"]
    for i in range(1, len(points) - 1):
        (ax, ay), (bx, by), (cx, cy) = points[i - 1], points[i], points[i + 1]
        d1 = max(abs(bx - ax), abs(by - ay))
        d2 = max(abs(cx - bx), abs(cy - by))
        k = min(r, d1 / 2, d2 / 2)

        def step(px, py, qx, qy, k=k, d=1.0):
            length = max(abs(qx - px), abs(qy - py)) or 1
            return px + (qx - px) * k / length * d, py + (qy - py) * k / length * d

        p1 = step(bx, by, ax, ay)
        p2 = step(bx, by, cx, cy)
        out.append(f"L{p1[0]:g} {p1[1]:g}Q{bx:g} {by:g} {p2[0]:g} {p2[1]:g}")
    out.append(f"L{points[-1][0]:g} {points[-1][1]:g}")
    del x0, y0
    return "".join(out)


class Box:
    def __init__(self, x: float, y: float, w: float, h: float):
        self.x, self.y, self.w, self.h = x, y, w, h

    cx = property(lambda s: s.x + s.w / 2)
    cy = property(lambda s: s.y + s.h / 2)
    r = property(lambda s: s.x + s.w)
    b = property(lambda s: s.y + s.h)


class Diagram:
    def __init__(self, name: str, w: int, h: int, title: str, subtitle: str, alt: str):
        self.name, self.w, self.h, self.alt = name, w, h, alt
        self.back: list[str] = []  # groups, under everything
        self.edges: list[str] = []  # connectors, under the cards
        self.parts: list[str] = []  # cards and text
        self.top: list[str] = []  # badges, labels and moving data
        self.markers: set[str] = set()
        self.text(28, 44, title, 22, 700, INK)
        self.text(28, 68, subtitle, 13.5, 400, DIM)

    # ------------------------------------------------------------------ primitives
    def text(self, x, y, s, size=12.0, weight=400, fill=DIM, anchor="start", layer=None, cls=""):
        c = f' class="{cls}"' if cls else ""
        (layer if layer is not None else self.parts).append(
            f'<text x="{x:g}" y="{y:g}" font-size="{size}" font-weight="{weight}" fill="{fill}" '
            f'text-anchor="{anchor}"{c}>{html.escape(s)}</text>'
        )

    def icon(self, name: str, x: float, y: float, size: float, color: str | None = None, layer=None) -> None:
        layer = layer if layer is not None else self.parts
        if name in ICONS["brand"]:
            ic = ICONS["brand"][name]
            fill = color or brand_ink(ic["hex"])
            layer.append(
                f'<svg x="{x:g}" y="{y:g}" width="{size}" height="{size}" viewBox="0 0 24 24">'
                f'<path d="{ic["d"]}" fill="{fill}"/></svg>'
            )
        elif name in ICONS["line"]:
            layer.append(
                f'<svg x="{x:g}" y="{y:g}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" '
                f'stroke="{color or LINE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
                f"{ICONS['line'][name]}</svg>"
            )
        else:
            raise KeyError(f"no icon named {name!r}")

    def _fit(self, s, size, bold, room, where):
        if width(s, size, bold) > room + 1:
            print(f"  ! {self.name}: {where} may overflow ({width(s, size, bold):.0f} > {room:.0f}): {s}")

    # ------------------------------------------------------------------ shapes
    def group(self, x, y, w, h, title, sub=None, icon=None, color=GRAY, dash=False) -> Box:
        """A container, the way draw.io and cloud diagrams draw one: a logo tile in its corner."""
        extra = ' stroke-dasharray="6 5"' if dash else ""
        self.back.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{GROUP}" '
            f'stroke="{color}" stroke-opacity="0.55" stroke-width="1.3"{extra}/>'
        )
        tx = x + 16
        if icon:
            brand = ICONS["brand"].get(icon)
            tile = brand["hex"] if brand else color
            if brand and luminance(tile) < 0.12:
                tile = "#2c2e2e"
            self.back.append(
                f'<path d="M{x} {y + 34}V{y + 12}Q{x} {y} {x + 12} {y}H{x + 34}V{y + 22}Q{x + 34} {y + 34} '
                f'{x + 22} {y + 34}Z" fill="{tile}"/>'
            )
            ink = "#111111" if luminance(tile) > 0.55 else "#ffffff"
            self.icon(icon, x + 7, y + 7, 20, ink, layer=self.back)
            tx = x + 46
        self.text(tx, y + 22, title, 14.5, 700, "#dfe2e1", layer=self.back)
        if sub:
            self.text(tx, y + 40, sub, 12, 400, DIM, layer=self.back)
            self._fit(sub, 12, False, w - (tx - x) - 12, f"group {title!r} subtitle")
        return Box(x, y, w, h)

    def node(self, x, y, w, h, title, lines=(), icon=None, color=GRAY, dash=False, icon_color=None, para=None) -> Box:
        """A card: an icon tile, a bold title and a few lines (or a paragraph, wrapped to fit)."""
        if para:
            lines = wrap(para, w - (56 if icon else 14) - 12)
        stroke = HAIR if color == GRAY else color
        extra = ' stroke-dasharray="6 4"' if dash else ""
        self.parts.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="9" fill="{CARD}" stroke="{stroke}" '
            f'stroke-width="{1.2 if color == GRAY else 1.6}"{extra}/>'
        )
        tx = x + 14
        n = len(lines)
        block = 16 + 16.5 * n  # title plus lines
        top = y + max(10, (h - block) / 2) + 12 if (n <= 2 and h < 70) else y + 28
        if icon:
            ts = 34
            ty = y + (h - ts) / 2 if h < 70 else y + 12
            tile_color = color if color != GRAY else LINE
            self.parts.append(
                f'<rect x="{x + 11}" y="{ty:g}" width="{ts}" height="{ts}" rx="8" fill="{rgba(tile_color, 0.14)}"/>'
            )
            self.icon(icon, x + 11 + 7, ty + 7, 20, icon_color or (None if icon in ICONS["brand"] else tile_color))
            tx = x + 56
        self.text(tx, top, title, 13.5, 700, INK)
        self._fit(title, 13.5, True, w - (tx - x) - 10, f"node {title!r}")
        for i, line in enumerate(lines):
            self.text(tx, top + 17.5 + i * 16.5, line, 11.8, 400, DIM)
            self._fit(line, 11.8, False, w - (tx - x) - 10, f"node {title!r} line")
        need = (top - y) + 17.5 + 16.5 * max(n - 1, 0) + 10 if n else (top - y) + 12
        if need > h + 1:
            print(f"  ! {self.name}: node {title!r} needs height {need:.0f}, has {h}")
        return Box(x, y, w, h)

    def state(self, x, y, w, h, title, line, icon, color, live=False) -> Box:
        """A state in a state machine: a pill with an icon; a live state gets a pulsing ring."""
        if live:
            self.parts.append(
                f'<rect class="pulse" x="{x}" y="{y}" width="{w}" height="{h}" rx="{h / 2}" fill="none" '
                f'stroke="{color}" stroke-width="2"/>'
            )
        self.parts.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{h / 2}" fill="{rgba(color, 0.12)}" '
            f'stroke="{color}" stroke-width="1.8"/>'
        )
        self.icon(icon, x + 16, y + (h - 22) / 2, 22, color)
        self.text(x + 48, y + h / 2 - 3, title, 14, 700, INK)
        self.text(x + 48, y + h / 2 + 14, line, 11.5, 400, DIM)
        self._fit(line, 11.5, False, w - 58, f"state {title!r}")
        return Box(x, y, w, h)

    def chip(self, x, y, label, icon=None, color=GRAY, w=None) -> Box:
        """A small inline tag: a logo and a word or two."""
        w = w or width(label, 11.5, True) + (40 if icon else 20)
        stroke = HAIR if color == GRAY else color
        self.parts.append(
            f'<rect x="{x}" y="{y}" width="{w:g}" height="26" rx="13" fill="{CARD}" stroke="{stroke}" stroke-width="1.2"/>'
        )
        tx = x + 10
        if icon:
            self.icon(icon, x + 8, y + 5, 16, None if icon in ICONS["brand"] else (color if color != GRAY else LINE))
            tx = x + 30
        self.text(tx, y + 17.5, label, 11.5, 600, "#d9dcdb")
        return Box(x, y, w, 26)

    # ------------------------------------------------------------------ connectors
    def _marker(self, color: str) -> str:
        key = color.lstrip("#")
        self.markers.add(color)
        return f"url(#ah{key})"

    def edge(
        self,
        points,
        color=LINE,
        label=None,
        at=None,
        flow=False,
        head=True,
        both=False,
        dash=False,
        step=None,
        step_at=None,
        slow=False,
    ) -> str:
        d = rounded(points)
        marker = f' marker-end="{self._marker(color)}"' if head else ""
        if both:
            marker += f' marker-start="{self._marker(color)}"'
        if flow:
            cls = ' class="flow slow"' if slow else ' class="flow"'
            # a faint solid track under the moving dashes keeps the route readable when paused
            self.edges.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-opacity="0.28" stroke-width="1.6"/>')
            self.edges.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.7"{cls}{marker}/>')
        else:
            extra = ' stroke-dasharray="5 4"' if dash else ""
            self.edges.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.6"{marker}{extra}/>')
        if label and at:
            self.pill(at[0], at[1], label)
        if step is not None:
            sx, sy = step_at or points[0]
            self.badge(sx, sy, step)
        return d

    def pill(self, x, y, s, size=11.0, ink=DIM):
        w = width(s, size) + 14
        self.top.append(
            f'<rect x="{x - w / 2:.1f}" y="{y - 10}" width="{w:.1f}" height="19" rx="9.5" fill="{CANVAS}" '
            f'stroke="{HAIR}" stroke-width="0.8"/>'
        )
        self.text(x, y + 3.8, s, size, 500, ink, "middle", layer=self.top)

    def badge(self, x, y, n, color=GOLD):
        self.top.append(f'<circle cx="{x}" cy="{y}" r="11" fill="{color}" stroke="{CANVAS}" stroke-width="2.5"/>')
        self.text(x, y + 4.2, str(n), 12, 800, "#111111", "middle", layer=self.top)

    def packet(self, path: str, color=TEAL, dur=4.0, begin=0.0):
        """A dot of data moving along a connector."""
        self.top.append(
            f'<g class="packet"><circle r="7" fill="{color}" opacity="0.22"><animateMotion dur="{dur}s" '
            f'begin="{begin}s" repeatCount="indefinite" path="{path}"/></circle>'
            f'<circle r="3.6" fill="{color}"><animateMotion dur="{dur}s" begin="{begin}s" repeatCount="indefinite" '
            f'path="{path}"/></circle></g>'
        )

    # ------------------------------------------------------------------ keys
    def steps(self, x, y, items, cols=2, col_w=590, row_h=24):
        """The numbered key under a figure."""
        rows = (len(items) + cols - 1) // cols
        for i, s in enumerate(items):
            cx = x + (i // rows) * col_w
            cy = y + (i % rows) * row_h
            self.badge(cx + 11, cy - 4, i + 1)
            self.text(cx + 30, cy, s, 12.3, 400, "#c9cccb", layer=self.top)
            self._fit(s, 12.3, False, col_w - 40, "step")

    def legend(self, y, items, x=28):
        for color, s, dash in items:
            extra = ' stroke-dasharray="4 3"' if dash else ""
            self.parts.append(
                f'<rect x="{x}" y="{y - 10}" width="18" height="12" rx="3" fill="none" stroke="{color}" '
                f'stroke-width="2"{extra}/>'
            )
            self.text(x + 26, y, s, 12.3, 400, DIM)
            x += 26 + width(s, 12.3) + 28

    def note(self, x, y, s, icon=None, color=DIM, size=12.3):
        tx = x
        if icon:
            self.icon(icon, x, y - 13, 16, color)
            tx = x + 24
        self.text(tx, y, s, size, 400, "#c9cccb")
        self._fit(s, size, False, self.w - tx - 24, "note")

    # ------------------------------------------------------------------ output
    def svg(self) -> str:
        markers = "".join(
            f'<marker id="ah{c.lstrip("#")}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
            f'orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{c}"/></marker>'
            for c in sorted(self.markers)
        )
        head = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" '
            f'height="{self.h}" role="img" aria-label="{html.escape(self.alt)}" font-family="{FONT}">'
            f"<title>{html.escape(self.alt)}</title><style>{STYLE}</style><defs>{markers}"
            f'<pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">'
            f'<circle cx="1" cy="1" r="1" fill="{GRID}"/></pattern></defs>'
            f'<rect width="{self.w}" height="{self.h}" rx="18" fill="{CANVAS}"/>'
            f'<rect width="{self.w}" height="{self.h}" rx="18" fill="url(#grid)"/>'
        )
        body = "".join(self.back + self.edges + self.parts + self.top)
        return head + body + "</svg>\n"
