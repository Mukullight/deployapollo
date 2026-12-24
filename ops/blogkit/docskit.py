"""The docs kit: pages that explain every page and control of a dashboard, next to a project's write-up.

Shared by the four projects. A project's docs/build_docs.py calls configure() once, then writes its pages with the
blocks below. Every "?" in a dashboard links to <page>.html#<topic id>. The ids come from the project's
web/lib/topics.ts, and build() fails if one has no element with that id on its page, or if a page repeats an id.
Screenshots are picked up from docs/blog/img/dash/<topic id>.png and page-<name>.png whenever they exist.
"""

from __future__ import annotations

import collections
import html
import json
import pathlib
import re
import shutil
import sys
from dataclasses import dataclass, field

KIT = pathlib.Path(__file__).resolve().parent


@dataclass
class Project:
    name: str                      # "Monitor lab"
    tagline: str                   # under the name in the header
    mark: str                      # the header logo, an <svg>
    blog: pathlib.Path             # docs/blog
    topics_ts: pathlib.Path        # web/lib/topics.ts
    dash: str                      # the deployed dashboard
    repo: str                      # the source on GitHub
    pages: list                    # [(file, nav title, what it covers)], index first
    group_page: dict               # topics.ts group header -> docs page
    local: str = "localhost"            # shown in the screenshot frame
    date: str = "24 December 2026"
    footer: str = "Not affiliated with or endorsed by Apollo Research."
    top: list = field(default_factory=list)  # files for the header nav; default: the first five docs pages


P: Project | None = None
BLOG = pathlib.Path(".")
DASH = ""
REPO = ""
PAGES: list = []
GROUP_PAGE: dict = {}


def configure(project: Project) -> None:
    global P, BLOG, DASH, REPO, PAGES, GROUP_PAGE
    P = project
    BLOG, DASH, REPO, PAGES, GROUP_PAGE = project.blog, project.dash, project.repo, project.pages, project.group_page
    for asset in ("docs.css", "docs.js"):
        shutil.copyfile(KIT / asset, BLOG / asset)


def esc(text: str) -> str:
    return html.escape(str(text), quote=True)


def topics() -> dict[str, list[tuple[str, str]]]:
    """topics.ts entries by docs page: [(id, about)], in file order."""
    out: dict[str, list[tuple[str, str]]] = {page: [] for _, page in GROUP_PAGE.items()}
    page = "overview"
    seen: set[str] = set()
    if not P.topics_ts.exists():
        return out
    for line in P.topics_ts.read_text().splitlines():
        head = re.match(r"\s*//\s*([^(]+?)\s*\(/", line)
        if head:
            name = head.group(1).replace("&", "and").strip()
            page = next((p for g, p in GROUP_PAGE.items() if name.lower().startswith(g.lower())), page)
            continue
        entry = re.match(r'\s*"([^"]+)":\s*\{\s*about:\s*"((?:[^"\\]|\\.)*)"', line)
        if entry and entry.group(1) not in seen:
            seen.add(entry.group(1))
            out.setdefault(page, []).append((entry.group(1), json.loads(f'"{entry.group(2)}"')))
    return out


def shot(name: str, alt: str = "", caption: str = "") -> str:
    """A dashboard screenshot from img/dash/, if one was taken. Nothing otherwise."""
    if not (BLOG / "img" / "dash" / f"{name}.png").exists():
        return ""
    cap = f"<figcaption>{caption}</figcaption>" if caption else ""
    return (f'<figure class="el"><a class="zoom" href="img/dash/{name}.png"><img src="img/dash/{name}.png" '
            f'alt="{esc(alt or name)}" loading="lazy"></a>{cap}</figure>')


def page_shot(name: str, fallback: str, alt: str, caption: str) -> str:
    """A whole page: the new screenshot when there is one, else the earlier one from the write-up."""
    src = f"img/dash/page-{name}.png" if (BLOG / "img" / "dash" / f"page-{name}.png").exists() else f"img/{fallback}"
    if not (BLOG / src).exists():
        return ""
    note = "" if src.startswith("img/dash") else " (Screenshot from before the 24 December changes.)"
    return (f'<figure><a class="zoom shot" href="{src}"><div class="bar"><i></i><i></i><i></i><span>{esc(P.local)}</span></div>'
            f'<img src="{src}" alt="{esc(alt)}" loading="lazy" width="1440" height="900"></a><figcaption>{caption}{note}</figcaption></figure>')


def tool_shot(name: str, alt: str, caption: str, url: str) -> str:
    return (f'<figure><a class="zoom shot" href="img/tools/{name}.png"><div class="bar"><i></i><i></i><i></i><span>{esc(url)}</span></div>'
            f'<img src="img/tools/{name}.png" alt="{esc(alt)}" loading="lazy" width="1440" height="900"></a><figcaption>{caption}</figcaption></figure>')


PLACED: dict[str, set[str]] = {}
_CURRENT = ["overview"]


def ctl(id: str, title: str, body: str, vals: list[tuple[str, str]] | None = None, where: str = "", compact: bool = False) -> str:
    """One control or element of the dashboard: its name, its picture, what it does and what it accepts."""
    PLACED.setdefault(_CURRENT[0], set()).add(id)
    rows = "".join(f"<dt>{esc(k)}</dt><dd>{v}</dd>" for k, v in (vals or []))
    where_html = f'<span class="where">{where}</span>' if where else ""
    return (f'<div class="ctl{" compact" if compact else ""}" id="{esc(id)}"><h4>{esc(title)}{where_html}'
            f'<a class="self" href="#{esc(id)}" aria-label="Link to {esc(title)}">#</a></h4>'
            f'{shot(id, title)}{body}{f"<dl class=vals>{rows}</dl>" if rows else ""}</div>')


def anchor(id: str) -> str:
    """An id on a heading that already explains it."""
    PLACED.setdefault(_CURRENT[0], set()).add(id)
    return f' id="{esc(id)}"'


def section(id: str, num: str, kicker: str, title: str, body: str) -> str:
    PLACED.setdefault(_CURRENT[0], set()).add(id)
    return f'<section id="{esc(id)}"><h2><span class="n">{num} · {esc(kicker)}</span>{title}</h2>\n{body}\n{shot(id, title)}\n</section>\n'


def arrows(steps: list[str]) -> str:
    return '<ol class="arrows">' + "".join(f"<li><span>{s}</span></li>" for s in steps) + "</ol>"


def tdemo(label: str, rows: list[str], note_off: str, note_on: str, count_off: str = "", count_on: str = "",
          start: str = "off", hint: str = "Select the switch, or watch it flip by itself") -> str:
    """A switch and example rows: rows with class x disappear when it is on. V-off / v-on spans swap."""
    count = f'<span class="count" data-off="{esc(count_off)}" data-on="{esc(count_on)}"></span>' if count_off else ""
    return (f'<div class="tdemo" data-start="{start}"><div class="tbar"><button class="sw" aria-label="{esc(label)}" aria-pressed="false"><i></i></button>'
            f'<span>{esc(label)} <span class="hint">· {hint}</span></span>{count}</div>'
            f'<ul class="rows">{"".join(rows)}</ul><p class="note" data-off="{esc(note_off)}" data-on="{esc(note_on)}"></p></div>')


def widget(kind: str, title: str, sub: str, controls: str, fig: bool = True, extra: str = "") -> str:
    return (f'<div class="widget" data-widget="{kind}"><h4>{title}</h4><p class="sub">{sub}</p><div class="ctrl">{controls}</div>'
            f'{"<div class=fig></div>" if fig else ""}{extra}</div>')


def slider(name: str, label: str, lo: float, hi: float, step: float, value: float) -> str:
    return (f'<label>{label} <input type="range" name="{name}" min="{lo}" max="{hi}" step="{step}" value="{value}"></label>'
            f'<output data-for="{name}"></output>')


def select(name: str, label: str, options: list[tuple[str, str]], value: str) -> str:
    opts = "".join(f'<option value="{v}"{" selected" if v == value else ""}>{t}</option>' for v, t in options)
    return f'<label>{label} <select name="{name}">{opts}</select></label>'


def mathblock(tex: str) -> str:
    return f'<div class="math">\\[{tex}\\]</div>'


def pct(x: float, d: int = 1) -> str:
    return f"{x * 100:.{d}f}%"


def num(x: int) -> str:
    return f"{x:,}"


def render(file: str, title: str, dek: str, body: str, kicker: str) -> str:
    """The whole page around one page's sections."""
    idx = [p[0] for p in PAGES].index(file)
    sub = "".join(f'<a href="#{m.group(1)}">{esc(re.sub("<[^>]+>", "", m.group(2)))}</a>'
                  for m in re.finditer(r'<section id="([^"]+)"><h2><span class="n">[^<]*</span>(.*?)</h2>', body))
    nav = "<b>Docs</b>" + "".join(
        f'<a href="{f}.html"{" class=here" if f == file else ""}>{esc(t)}</a>' + (f'<div class="sub">{sub}</div>' if f == file else "")
        for f, t, _ in PAGES)
    nav += f'<b>Elsewhere</b><a href="{DASH}">Live dashboard</a><a href="{REPO}">Source and README</a>'
    prev = PAGES[idx - 1] if idx > 0 else None
    nxt = PAGES[idx + 1] if idx + 1 < len(PAGES) else None
    pager = '<nav class="pager">' + (f'<a href="{prev[0]}.html"><small>Previous</small>{esc(prev[1])}</a>' if prev else "") + \
            (f'<a class="next" href="{nxt[0]}.html"><small>Next</small>{esc(nxt[1])}</a>' if nxt else "") + "</nav>"
    top = "".join(f'<a href="{f}.html">{esc(t)}</a>' for f, t, _ in PAGES if f in (P.top or [p[0] for p in PAGES[1:6]]))
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<script>try{{var t=localStorage.getItem("blog-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<title>{esc(title)} · {esc(P.name)} docs</title>
<meta name="description" content="{esc(dek)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js" crossorigin="anonymous"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" crossorigin="anonymous"></script>
<link rel="stylesheet" href="blog.css">
<link rel="stylesheet" href="docs.css">
</head>
<body id="top">
<!-- Generated by docs/build_docs.py from docs/src/. Edit there, not here. -->
<header class="top"><div class="in">
 <a class="mark" href="index.html">{P.mark}<span>{esc(P.name)}<small>{esc(P.tagline)} · docs</small></span></a>
 <nav>{top}<a class="live" href="{DASH}">Live dashboard</a></nav>
 <div class="progress"></div>
</div></header>
<div class="dochero">
 <p class="kicker"><i></i>Docs · {esc(kicker)}</p>
 <h1>{esc(title)}</h1>
 <p class="dek">{dek}</p>
</div>
<div class="page">
<nav class="docnav" aria-label="Docs pages">{nav}</nav>
<article>
{body}
{pager}
</article>
</div>
<footer class="end"><p>{esc(P.name)} docs · generated from the repository on {esc(P.date)}. {esc(P.footer)}</p></footer>
<script src="blog.js"></script>
<script src="docs.js"></script>
</body>
</html>
"""


def set_page(file: str) -> None:
    _CURRENT[0] = file


def coverage(file: str, entries: list[tuple[str, str]], fallback: dict[str, tuple[str, str]]) -> str:
    """Every topics.ts id for this page that no section placed, as a reference list, so every "?" lands somewhere."""
    missing = [(i, a) for i, a in entries if i not in PLACED.get(file, set())]
    if not missing:
        return ""
    cards = []
    for id, about in missing:
        title, text = fallback.get(id, (id.replace("-", " ").capitalize(), ""))
        text = text or esc(about) or "Shown on this page of the dashboard. See the sections above for how it is used."
        cards.append(ctl(id, title, f"<p>{text}</p>", compact=True))
    return section("more-controls", "Index", "Every other control", "The remaining controls on this page",
                   '<p class="small">Short entries for the smaller controls and labels on this page.</p><div class="glossary">' + "".join(cards) + "</div>")


def build(builders: dict) -> int:
    """builders: {file: (build() -> (title, dek, body), fallback {id: (title, text)}, kicker)}. Writes the pages."""
    topics_by_page = topics()
    problems = []
    for file, (make, fallback, kicker) in builders.items():
        set_page(file)
        title, dek, body = make()
        body += coverage(file, topics_by_page.get(file, []), fallback)
        page = render(file, title, dek, body, kicker)
        ids = re.findall(r'\sid="([^"]+)"', page)
        dupes = [i for i, n in collections.Counter(ids).items() if n > 1]
        if dupes:
            problems.append(f"{file}.html repeats ids: {', '.join(dupes)}")
        missing = [i for i, _ in topics_by_page.get(file, []) if i not in ids]
        if missing:
            problems.append(f"{file}.html lacks topic ids: {', '.join(missing)}")
        (BLOG / f"{file}.html").write_text(page)
        print(f"{file}.html: {len(page) // 1024} KB, {len(topics_by_page.get(file, []))} topic ids")
    write_up_menu()
    for p in problems:
        print("ERROR:", p, file=sys.stderr)
    return 1 if problems else 0


def write_up_menu() -> None:
    """Lists every docs page on the write-up (index.html): a box at the top of the article and a list in its side menu,
    so a reader who lands on the write-up sees that the docs go on for many pages."""
    index = BLOG / "index.html"
    if not index.exists():
        return
    t = index.read_text()
    pages = [(f, name, about) for f, name, about in P.pages if f != "index"]
    items = "".join(f'<li><a href="{f}.html">{esc(name)}<small>{esc(about)}</small></a></li>' for f, name, about in pages)
    box = (f'<!--docs-menu--><nav class="docs-menu" aria-label="Docs pages"><b>The docs</b><p>This page is the write-up. '
           f'The docs go on for {len(pages)} more pages, one per part of the dashboard:</p><ol>{items}</ol></nav><!--/docs-menu-->')
    side = ('<!--docs-toc--><b class="docs-b">Docs pages</b>' + "".join(f'<a href="{f}.html"><span>→</span>{esc(name)}</a>' for f, name, _ in pages)
            + "<!--/docs-toc-->")
    for mark, block, anchor_re in (("docs-menu", box, r"<article>\n?"), ("docs-toc", side, r'(?s)<nav class="toc"[^>]*>.*?(?=</nav>)')):
        if f"<!--{mark}-->" in t:
            t = re.sub(rf"(?s)<!--{mark}-->.*?<!--/{mark}-->", lambda _: block, t)
        else:
            m = re.search(anchor_re, t)
            if m:
                t = t[:m.end()] + block + t[m.end():]
    index.write_text(t)


def flow(id: str, stages: list[tuple[str, str, str]], button: str = "Play", note: str = "Select any stage to stop on it.") -> str:
    """A playable row of stages: [(big label, title, caption html)]. docs.js steps through them."""
    sts = "".join(f'<div class="st"><b>{big}</b>{esc(title)}</div>' for big, title, _ in stages)
    caps = "".join(f'<div hidden><h4>{esc(title)}</h4><p>{cap}</p></div>' for _, title, cap in stages)
    return (f'<div class="flow" id="{esc(id)}"><div class="track">{sts}</div><div class="bar"><i></i></div>'
            f'<div class="cap">{caps}</div><div class="ctrl"><button class="btn" data-flow-play>{esc(button)}</button>'
            f'<span class="small">{note}</span></div></div>')


def lane(nodes: list[tuple[str, str, str]]) -> str:
    """A row of actors: [(name, small text, '' | 'ok' | 'bad')]. Walk steps light them up through data-at."""
    return '<div class="lane">' + "".join(f'<div class="node {k}"><b>{esc(n)}</b><small>{esc(s)}</small></div>' for n, s, k in nodes) + "</div>"


def walk(steps: list[tuple[int, str, str]], button: str = "Play it", lane_html: str = "") -> str:
    """Steps revealed one at a time: [(lane node index, heading, body html)]. A body with <div class="term" data-type>
    types itself out when its step is reached."""
    lis = "".join(f'<li data-at="{at}"><h4>{h}</h4>{b}</li>' for at, h, b in steps)
    return (f'{lane_html}<div class="walk"><div class="controls"><button class="btn" data-play>{esc(button)}</button>'
            f'<button class="btn ghost" data-all>Show every step</button><div class="dots"></div></div><ol>{lis}</ol></div>')


def tabs(panes: list[tuple[str, str, str]], cls: str = "attack-tabs") -> str:
    """Tabs: [(key, label, html)]. blog.js switches them. A walk inside a pane plays when its tab is chosen."""
    btns = "".join(f'<button data-tab="{k}">{esc(l)}</button>' for k, l, _ in panes)
    body = "".join(f'<div class="attack" data-pane="{k}"{"" if i == 0 else " hidden"}>{h}</div>' for i, (k, _, h) in enumerate(panes))
    return f'<div class="{cls}" data-tabs><div class="tabs" role="tablist">{btns}</div>{body}</div>'


def table(head: list[str], rows: list[list[str]], num_cols: tuple = ()) -> str:
    th = "".join(f'<th{" class=num" if i in num_cols else ""}>{h}</th>' for i, h in enumerate(head))
    tr = "".join("<tr>" + "".join(f'<td{" class=num" if i in num_cols else ""}>{c}</td>' for i, c in enumerate(r)) + "</tr>" for r in rows)
    return f'<div class="tbl"><table><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table></div>'


def callout(html_: str, warn: bool = False) -> str:
    return f'<div class="callout{" warn" if warn else ""}">{html_}</div>'


def fold(summary: str, inner: str) -> str:
    return f'<details class="ref"><summary>{summary}</summary><div class="body">{inner}</div></details>'


def replicate(project_dir: str, port: str, env: list[tuple[str, str]], launch: str, extra: str = "") -> str:
    """The "Live or recorded" note and how to run the project yourself. The anchor is #replicate."""
    rows = "".join(f"<tr><td><code>{esc(k)}</code></td><td>{v}</td></tr>" for k, v in env)
    PLACED.setdefault(_CURRENT[0], set()).update({"live-or-recorded", "replicate"})
    return f"""<div class="callout" id="live-or-recorded"><b>Live or recorded.</b> The dashboard can launch runs on Kaggle GPUs,
but its backend is not always connected: free GPU hours are limited, and the control plane runs on a laptop. So the deployed
<a href="{DASH}">Vercel app</a> shows earlier runs from saved JSON, and nothing on it starts a job. To run experiments yourself,
add your own Kaggle API key and the environment variables below.</div>
<details class="ref" id="replicate" open><summary>Run the experiments yourself <small>Kaggle token, environment variables, start</small></summary><div class="body">
<ol>
<li>Clone the repository and go to <code>{esc(project_dir)}</code>. You need Python 3.11+ and Node.js 20+.</li>
<li>Run <code>./start.sh</code> and open <code>http://localhost:{esc(port)}</code>. This alone serves the published runs.</li>
<li>To make new runs you need a Kaggle account with a verified phone number (Kaggle requires it for GPUs). Create your
own API token under Kaggle → Settings → API, run <code>ops/bin/bootstrap.sh</code> from the repository root, put the token
in <code>ops/.env</code> as <code>KAGGLE_API_TOKEN</code> (and your <code>KAGGLE_USER</code>), and start the platform with
<code>docker compose -f ops/compose.yaml up -d</code>: Postgres, MLflow, Prefect and SeaweedFS.</li>
<li>Launch: <code>{esc(launch.split(", then ")[0])}</code>{(", then " + esc(launch.split(", then ", 1)[1])) if ", then " in launch else ""}. The worker follows the Kaggle job, harvests it, runs the quality gates and publishes the result.</li>
</ol>
<div class="tbl"><table><thead><tr><th>Variable</th><th>What it does</th></tr></thead><tbody>{rows}</tbody></table></div>
{extra}
</div></details>"""


def hbars(rows: list[tuple[str, float | None, str]]) -> str:
    """Horizontal bars from 0: [(label, share 0-1, value text)]."""
    return '<div class="hbars">' + "".join(
        f'<span>{esc(l)}</span><div class="tr"><i style="left:0;width:{(v or 0) * 100:.1f}%"></i></div><b>{t}</b>' for l, v, t in rows) + "</div>"


def curve_widget(title: str, sub: str, thresholds: list, series: dict, start: int | None = None, xl: str = "Threshold") -> str:
    """A slider over measured curves (docs.js 'curve'): each series' value at every threshold."""
    data = json.dumps({"thresholds": thresholds, "series": series, "start": start, "xl": xl})
    return (f'<div class="widget" data-widget="curve" data-curve="{esc(data)}"><h4>{title}</h4><p class="sub">{sub}</p>'
            f'<div class="ctrl"><label>{esc(xl)} <input type="range" name="t"></label><output data-for="t"></output></div>'
            f'<div class="fig"></div><p class="read"></p></div>')


def about(id: str) -> str:
    """The text of a topics.ts entry (what the dashboard's "?" card says), escaped. Empty when there is none."""
    if not hasattr(about, "cache"):
        about.cache = {i: a for entries in topics().values() for i, a in entries}
    return esc(about.cache.get(id, ""))


def card(id: str, title: str, extra: str = "", vals: list | None = None, compact: bool = True) -> str:
    """A control card whose text is its "?" card's, plus anything extra."""
    text = about(id)
    return ctl(id, title, (f"<p>{text}</p>" if text else "") + extra, vals, compact=compact)


def tracking_page(data: dict, metrics: list[tuple[str, str, str]], shots: list[tuple[str, str, str]], how: str) -> tuple[str, str, str]:
    """tracking.html: every MLflow run of this project and the Prefect flows behind them, from a snapshot (tracking.json).

    metrics: [(MLflow key, column name, "pct" | "num" | "f2" | "s")] shown per run. shots: [(img/tools name, alt, caption)].
    how: a paragraph on how this project's runs reached MLflow.
    """
    ml, pf = data["mlflow"], data["prefect"]
    runs = ml["runs"]

    def fmt(v: float | None, kind: str) -> str:
        if v is None:
            return "–"
        return {"pct": f"{v * 100:.1f}%", "num": f"{v:,.0f}", "f2": f"{v:.2f}", "s": f"{v:.1f} s"}.get(kind, f"{v:g}")

    def short(name: str) -> str:
        return f'<code title="{esc(name)}" style="white-space:nowrap">{esc(name.removeprefix(ml["experiment"] + "-"))}</code>'

    head = ["Run", "Status", "Logged (UTC)"] + [label for _, label, _ in metrics]
    rows = [[short(r["name"]), esc(r["status"].lower()), esc(r["start"])]
            + [fmt(r["metrics"].get(k), kind) for k, _, kind in metrics] for r in runs]
    gates = sorted({k[5:] for r in runs for k in r["metrics"] if k.startswith("gate.")})
    gate_rows = [[short(r["name"])] + [("pass" if r["metrics"].get(f"gate.{g}") == 1 else "fail" if f"gate.{g}" in r["metrics"] else "–") for g in gates] for r in runs]
    flows = [[f"<code>{esc(f['name'])}</code>", esc(f["deployment"]), esc(f["schedule"]), f"{f['completed']:,}", f"{f['failed']:,}"] for f in pf["flows"]]
    pics = "".join(tool_shot(n, a, f"<b>Figure {i}.</b> {c}", "localhost:5000" if "mlflow" in n else "localhost:4200") for i, (n, a, c) in enumerate(shots, 1))
    finished = sum(r["status"] == "FINISHED" for r in runs)
    s = []
    s.append(section("tracking-short", "01", "In short", "Where do the runs live?", f"""
<p class="lead">Every run I publish lands in two places on my laptop. <b>MLflow</b> keeps the numbers. <b>Prefect</b> keeps the jobs that move runs along. Both belong to <code>labkit</code>, the small platform all four of my projects share.</p>
<ul>
<li><b>MLflow</b> is at <code>http://localhost:5000</code>. This project is the <code>{esc(ml['experiment'])}</code> experiment (id {esc(ml['experiment_id'])}). It holds {len(runs)} run{'s' if len(runs) != 1 else ''}, {finished} finished.</li>
<li><b>Prefect</b> is at <code>http://localhost:4200</code>. It runs three flows for every project: reconcile, launch and backfill.</li>
<li><b>Neither is on the internet.</b> They run in Docker on my laptop, so the links only work on a machine running the platform. The tables below are a snapshot taken on {esc(data['taken'])}.</li>
</ul>
<p>{how}</p>
"""))
    s.append(section("mlflow-runs", "02", "MLflow", "Every run in MLflow", f"""
<p>One row per MLflow run, named without the <code>{esc(ml['experiment'])}-</code> prefix. "Logged" is when the run reached MLflow, not when it ran on Kaggle. A failed row is a run that broke before it had numbers to log. It stays in the list on purpose, so nothing quietly disappears.</p>
{table(head, rows, tuple(range(3, len(head))))}
<h3>Did every run pass its gates?</h3>
<p>Each gate is logged as a metric: 1 for a pass, 0 for a fail. A run only reaches the public dashboard when every gate passes.</p>
{table(["Run"] + [f"<code>{esc(g)}</code>" for g in gates], gate_rows)}
<h3>What else is stored with a run?</h3>
<ul>
<li><b>Parameters.</b> The recipe the run was launched with, flattened into keys.</li>
<li><b>Tags.</b> The git commit, a hash of the settings, where the result came from and its state on the platform (<code>published</code>, <code>rejected</code> and so on).</li>
<li><b>Files.</b> The full results file, so you can rebuild any page from MLflow alone.</li>
</ul>
"""))
    s.append(section("prefect-flows", "03", "Prefect", "What Prefect runs", f"""
<p>Prefect is the clock. It doesn't train anything. It starts the small jobs that check on Kaggle and move a run from one state to the next.</p>
{table(["Flow", "Deployment", "Runs", "Completed", "Failed"], flows, (3, 4))}
<ul>
<li><b>Reconcile</b> wakes up every five minutes. It asks Kaggle how each running job is doing, downloads the output of the ones that finished, runs the gates and publishes what passed.</li>
<li><b>Launch</b> and <b>backfill</b> are there for when you want Prefect to start a run or bring in an old one. So far I've done both from the command line (<code>labkit launch</code>, <code>labkit backfill</code>), which is why they show zero runs.</li>
</ul>
"""))
    if pics:
        s.append(section("tracking-screens", "04", "Screens", "What it looks like", pics))
    s.append(section("tracking-yourself", "05", "Yourself", "How do I open them myself?", """
<p>Make the secrets once, start the platform's containers from the repository root, then open the two addresses:</p>
<div class="term"><span class="p">$</span> ops/bin/bootstrap.sh
<span class="p">$</span> docker compose -f ops/compose.yaml up -d
<span class="p">$</span> xdg-open http://localhost:5000   # MLflow
<span class="p">$</span> xdg-open http://localhost:4200   # Prefect</div>
<p>Postgres (port 5433) holds the run states and SeaweedFS (port 8333) holds MLflow's files. You never need to open those two directly.</p>
"""))
    return "Tracking", "Every run of this project in MLflow, and the Prefect flows that launch, follow and publish them.", "".join(s)


def figure_svg(name: str, width: int, height: int, alt: str, caption: str) -> str:
    """One of the write-up's diagrams (img/<name>.svg), clickable to enlarge."""
    return (f'<figure><a class="zoom" href="img/{name}.svg"><img src="img/{name}.svg" alt="{esc(alt)}" loading="lazy" '
            f'width="{width}" height="{height}"></a><figcaption>{caption} Select to enlarge.</figcaption></figure>')


def part(color: int, icon: str, title: str, text: str, never: str, tag: str) -> str:
    """A card for one part of the system: what it does, what it never does, and where it lives."""
    return (f'<div class="card" style="--c:var(--s{color})"><h4><span class="ic">{icon}</span>{title}</h4><p>{text}</p>'
            f'<p style="margin-top:8px"><b>Never:</b> {never}</p><span class="tag">{esc(tag)}</span></div>')


def parts(*cards: str) -> str:
    return '<div class="cards" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))">' + "".join(cards) + "</div>"


def term(*lines: str) -> str:
    """Lines that type themselves out inside a walk step. Markup is kept, so escape anything that isn't ours."""
    return '<div class="term" data-type>' + "\n".join(lines) + "</div>"


def code(text: str) -> str:
    return f"<code>{esc(text)}</code>"
