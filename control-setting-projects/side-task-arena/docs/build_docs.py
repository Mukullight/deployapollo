"""Builds Side-task arena's docs pages into docs/blog/, next to the write-up (index.html, which this leaves alone).

    python3 docs/build_docs.py          # from control-setting-projects/side-task-arena; standard library only

The page shell, blocks and checks are the shared kit, ops/blogkit/docskit.py. Content is docs/src/pages.py; facts come
from the snapshots in docs/src/*.json. Dashboard screenshots are picked up from docs/blog/img/dash/<topic id>.png and
page-<file>.png whenever they exist, so rebuild after adding some. Every "?" in the dashboard links to
<file>.html#<topic id> (web/lib/topics.ts); the build fails if one has no element with that id on its page.
"""

from __future__ import annotations

import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent / "src"))

import core  # noqa: E402
import pages  # noqa: E402

if __name__ == "__main__":
    sys.exit(core.build(pages.BUILDERS))
