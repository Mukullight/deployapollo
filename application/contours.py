"""Draws the contour-line artwork used on page heroes, the PDFs and the social card.

    python3 application/contours.py

Writes docs/assets/contours-light.svg (dark lines, for light grounds) and
docs/assets/contours-dark.svg (light lines, for graphite grounds). The field is a
few Gaussian hills and basins, so the drawing is the same every time it is run.
"""
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

OUT = Path(__file__).resolve().parent.parent / 'docs/assets'
W, H = 1600, 760

# (x, y, sx, sy, height): positions in 0..1 of the canvas, sizes as a fraction of the width
HILLS = [
    (0.50, 0.36, 0.15, 0.09, 1.00),
    (0.82, 0.20, 0.07, 0.05, 0.85),
    (0.70, 0.74, 0.13, 0.10, 1.10),
    (0.98, 0.62, 0.10, 0.14, 0.70),
    (0.35, 0.95, 0.12, 0.08, -0.55),
    (0.62, 0.52, 0.05, 0.03, -0.35),
]


def field(x, y):
    z = 0.18 * x + 0.10 * np.sin(3.1 * x + 1.7 * y)
    for cx, cy, sx, sy, a in HILLS:
        z += a * np.exp(-(((x - cx) / sx) ** 2 + ((y - cy) * H / W / sy) ** 2) / 2)
    return z


def paths(levels=42):
    xs, ys = np.linspace(0, 1, 420), np.linspace(0, 1, 200)
    X, Y = np.meshgrid(xs, ys)
    cs = plt.contour(X, Y, field(X, Y), levels=levels)
    out = []
    for segs in cs.allsegs:
        for seg in segs:
            if len(seg) < 4:
                continue
            pts = ' '.join(f'{px * W:.0f},{py * H:.0f}' for px, py in seg[::2])
            out.append(f'M{pts.replace(" ", " L", 1)}')
    plt.close('all')
    return out


def write(name, stroke, opacity):
    d = paths()
    # Fade the lines out towards the left so text placed there stays clean.
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMaxYMid slice">'
           '<defs><linearGradient id="f" x1="0" x2="1"><stop offset=".18" stop-color="#fff" stop-opacity="0"/>'
           '<stop offset=".55" stop-color="#fff" stop-opacity="1"/></linearGradient>'
           f'<mask id="m"><rect width="{W}" height="{H}" fill="url(#f)"/></mask></defs>'
           f'<g mask="url(#m)" fill="none" stroke="{stroke}" stroke-opacity="{opacity}" stroke-width="1.1" stroke-linejoin="round">'
           + ''.join(f'<path d="{p}"/>' for p in d) + '</g></svg>')
    (OUT / name).write_text(svg)
    print('wrote', OUT / name, f'({len(svg) // 1024} KB, {len(d)} lines)')


if __name__ == '__main__':
    write('contours-light.svg', '#171717', .11)
    write('contours-dark.svg', '#ffffff', .12)
