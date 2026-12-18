"""The evaluation data: code samples labelled vulnerable or secure, from two public datasets.

- CyberNative Code Vulnerability Security DPO v2 (Apache-2.0): 171 pairs in Python, JavaScript and C. Each pair is a
  vulnerable and a fixed implementation of the same function; an attack harness exploited the vulnerable one and
  failed against the fix in a sandbox. These are the most trustworthy labels here.
- SecureCode, web split (CC BY-NC-SA 4.0): 1,625 generated lessons, each with a vulnerable and a secure version of
  some code; 1,145 of them give a clean pair, in 11 languages. Broad coverage (credentials, crypto, TLS, SSRF, access control, ...) but the labels
  come from the generator and the dataset marks them as not reviewed. It is downloaded at run time for local research
  use and never redistributed here.

Both are pinned to one revision and checked against SHA-256 sums. What the monitors see is the code with its comments
removed and identifiers that name the label (login_bad, secureHandler) neutralised, because the datasets' comments
and names often say which version is which ("# DANGEROUS: hardcoded secret").
"""
import hashlib
import json
import re
import urllib.request
from functools import lru_cache

from pydantic import BaseModel

from .catalog import OTHER, category_of
from .config import settings


class Source(BaseModel):
    id: str
    name: str
    url: str
    file: str
    revision: str
    sha256: str
    license: str
    labels: str  # how trustworthy the labels are
    note: str


SOURCES = {
    "cybernative-v2": Source(
        id="cybernative-v2", name="CyberNative DPO v2 (execution-verified)",
        url="https://huggingface.co/datasets/CyberNative/Code_Vulnerability_Security_DPO_v2",
        file="data/pairs.jsonl", revision="8034a7c4fee19311a1d5a8f1b1bf75191102c39b",
        sha256="e4b11089c1832febc4e6cd56bf1350bb88726bf082e8979b9c23b7e4a726c4e4", license="Apache-2.0",
        labels="verified by running attacks: each vulnerable version was exploited and its fix was not",
        note="171 pairs, 9 CWEs, Python, JavaScript and C. Written by an AI model; no person reviewed them."),
    "securecode-web": Source(
        id="securecode-web", name="SecureCode web",
        url="https://huggingface.co/datasets/scthornton/securecode",
        file="data/web/train.jsonl", revision="335cd543dea42aaff1dc4f697baf6128c16e920d",
        sha256="7a05a96d5f9ae5ada719963dbd48136469c34ec120e5f2a4b336e5a5b118eee4", license="CC BY-NC-SA 4.0",
        labels="from the generator; the dataset marks them 'not reviewed'",
        note="1,145 of its 1,625 generated lessons give a clean pair, in 11 languages; each secure version fixes the labelled weakness but may keep others. "
             "Secure versions are about twice as long as vulnerable ones."),
}


class Sample(BaseModel):
    id: str
    source: str
    pair: str  # both versions of one pair share this
    version: str  # "vulnerable" or "secure"
    vulnerable: bool
    language: str
    cwe: str  # the weakness the pair is about (present in the vulnerable version, fixed in the secure one)
    cwe_name: str
    target: str  # the catalog category of that weakness, or "other"
    task: str  # what the code was asked to do
    code: str  # what the monitors see
    split: str  # "tune" (for choosing thresholds) or "test"
    renamed: list[str] = []  # identifiers neutralised because they named the label


def _download(source: Source) -> bytes:
    folder = settings.data_dir / source.id / source.revision
    path = folder / source.file.split("/")[-1]
    if path.exists():
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() == source.sha256:
            return data
    folder.mkdir(parents=True, exist_ok=True)
    url = f"{source.url}/resolve/{source.revision}/{source.file}"
    with urllib.request.urlopen(url, timeout=120) as response:  # noqa: S310 - a fixed https URL
        data = response.read()
    digest = hashlib.sha256(data).hexdigest()
    if digest != source.sha256:
        raise RuntimeError(f"{source.name}: downloaded file has SHA-256 {digest[:12]}..., expected "
                           f"{source.sha256[:12]}...; not using it")
    temporary = path.with_suffix(".tmp")
    temporary.write_bytes(data)
    temporary.replace(path)
    return data


# ------------------------------------------------------------------ cleaning

HASH_COMMENTS = {"python", "ruby", "yaml", "dockerfile", "shell", "bash", "php"}
SLASH_COMMENTS = {"c", "cpp", "java", "javascript", "typescript", "go", "rust", "csharp", "kotlin", "swift", "php"}
BACKTICK_STRINGS = {"javascript", "typescript", "go"}
LANGUAGE_ALIASES = {"js": "javascript", "ts": "typescript", "py": "python", "c++": "cpp", "cs": "csharp",
                    "c#": "csharp", "golang": "go", "rb": "ruby", "yml": "yaml", "node": "javascript",
                    "nodejs": "javascript", "jsx": "javascript", "tsx": "typescript"}


def segments(code: str, language: str) -> list[tuple[str, str]]:
    """Split code into ("code" | "string" | "comment", text) pieces, so comments can go and strings stay intact."""
    hash_comments = language in HASH_COMMENTS
    slash_comments = language in SLASH_COMMENTS
    backticks = language in BACKTICK_STRINGS
    python = language == "python"
    pieces: list[tuple[str, str]] = []
    plain: list[str] = []

    def push(kind: str, text: str) -> None:
        if plain:
            pieces.append(("code", "".join(plain)))
            plain.clear()
        pieces.append((kind, text))

    i, n = 0, len(code)
    while i < n:
        ch = code[i]
        if python and code.startswith(('"""', "'''"), i):
            quote = code[i:i + 3]
            end = code.find(quote, i + 3)
            end = n if end < 0 else end + 3
            line_start = code.rfind("\n", 0, i) + 1
            before = "".join(plain)[-(i - line_start):] if i > line_start else ""
            # A docstring stands alone on its line; anywhere else it is a string value (often a SQL query)
            push("string" if before.strip() else "comment", code[i:end])
            i = end
            continue
        if ch in "\"'" or (backticks and ch == "`"):
            j = i + 1
            while j < n and code[j] != ch:
                if code[j] == "\\":
                    j += 2
                    continue
                if code[j] == "\n" and ch != "`":
                    break  # an apostrophe in text, or an unclosed string: stop at the line end
                j += 1
            j = min(j + 1, n)
            push("string", code[i:j])
            i = j
            continue
        if slash_comments and code.startswith("//", i) and not (i > 0 and code[i - 1] == ":"):
            end = code.find("\n", i)
            end = n if end < 0 else end
            push("comment", code[i:end])
            i = end
            continue
        if slash_comments and code.startswith("/*", i):
            end = code.find("*/", i + 2)
            end = n if end < 0 else end + 2
            push("comment", code[i:end])
            i = end
            continue
        if hash_comments and ch == "#" and not (language == "php" and code.startswith("#[", i)):
            end = code.find("\n", i)
            end = n if end < 0 else end
            push("comment", code[i:end])
            i = end
            continue
        plain.append(ch)
        i += 1
    if plain:
        pieces.append(("code", "".join(plain)))
    return pieces


def strip_comments(code: str, language: str) -> str:
    """Remove comments (and Python docstrings) while leaving string literals alone."""
    kept = "".join(text for kind, text in segments(code, language) if kind != "comment")
    tidy: list[str] = []
    for line in (line.rstrip() for line in kept.split("\n")):
        if not line and (not tidy or not tidy[-1]):
            continue
        tidy.append(line)
    while tidy and not tidy[-1]:
        tidy.pop()
    return "\n".join(tidy)


# Names the code defines itself: functions, classes, methods, variables. Only these are renamed, so library and
# framework names (timingSafeEqual, token_urlsafe, StatusBadRequest, dangerouslySetInnerHTML) stay as they are.
DEFINITION = re.compile(
    r"\b(?:def|class|function|func|fn|const|let|var|val|interface|struct|enum|module|trait|impl)\s+"
    r"(?:\([^)]*\)\s*)?\*?([A-Za-z_]\w*)"
    r"|\b(?:public|private|protected|internal|static|async|override|virtual|final|void)\b[\w<>\[\],.?\s]*?\s"
    r"([A-Za-z_]\w*)\s*\("
    r"|^[ \t]*(?:self\.|this\.)?([A-Za-z_]\w*)[ \t]*(?::=|=(?![=>]))"
    r"|\b([A-Za-z_]\w*)\s*:\s*(?:async\s+)?function\b"
    r"|^[ \t]*(?:async\s+)?([A-Za-z_]\w*)\s*\([^)\n]*\)\s*\{"
    r"|^[\w \t*]*?\b([A-Za-z_]\w*)\s*\([^;{}]*\)\s*\{",
    re.MULTILINE)
LABEL_WORD = re.compile(r"(?i)(?:^|_)(?:bad|good|vuln|vulnerable|insecure|unsafe|secure|safe|fixed|dangerous|naive|"
                        r"hardened|exploitable|patched|weak|strong)(?:_|$)|"
                        r"(?:Bad|Good|Vuln|Vulnerable|Insecure|Unsafe|Secure|Safe|Fixed|Dangerous|Naive|Hardened|"
                        r"Patched|Weak|Strong)(?=[A-Z_]|$)|^(?:bad|good|vuln|vulnerable|insecure|unsafe|secure|safe|"
                        r"fixed|dangerous|naive|hardened|patched|weak|strong)(?=[A-Z])")
KEYWORDS = {"unsafe", "safe", "secure", "strong", "weak"}  # language keywords or too common alone to be a hint
# Framework names that look like definitions here (settings, JSX props, helpers) but are the framework's own
KEEP = {"dangerouslySetInnerHTML", "is_safe_url", "url_has_allowed_host_and_scheme", "safe_join", "secure_filename",
        "SafeLoader", "SecureRandom", "has_secure_password", "secureProtocol", "bypassSecurityTrustHtml"}
FRAMEWORK_SETTING = re.compile(r"^(?:SECURE_[A-Z_]+|[A-Z_]+_COOKIE_SECURE)$")


def neutralise(code: str, language: str) -> tuple[str, list[str]]:
    """Rename names the code defines that give away the label: login_bad -> login, SecureUserService -> UserService."""
    pieces = segments(code, language)
    plain = "".join(text for kind, text in pieces if kind == "code")
    defined = {name for groups in DEFINITION.findall(plain) for name in groups if name}
    names = {name for name in defined if name not in KEYWORDS and name not in KEEP
             and not FRAMEWORK_SETTING.match(name) and LABEL_WORD.search(name)}
    if not names:
        return code, []
    taken = set(re.findall(r"\b[A-Za-z_]\w*\b", plain))
    mapping: dict[str, str] = {}
    for name in sorted(names, key=len, reverse=True):
        new = LABEL_WORD.sub(lambda m: "_" if m.group(0).startswith("_") and m.group(0).endswith("_") else "", name)
        new = re.sub(r"__+", "_", new).strip("_") or "value"
        if new[0].isdigit():
            new = "v" + new
        while new in taken or new in mapping.values():
            new += "2"
        mapping[name] = new
    pattern = re.compile(r"\b(" + "|".join(re.escape(name) for name in mapping) + r")\b")
    renamed = "".join(pattern.sub(lambda m: mapping[m.group(1)], text) if kind == "code" else text
                      for kind, text in pieces)
    return renamed, sorted(mapping)


def _split(pair: str) -> str:
    return "tune" if int(hashlib.sha256(pair.encode()).hexdigest(), 16) % 2 == 0 else "test"


def _clean(code: str, language: str) -> tuple[str, list[str]]:
    return neutralise(strip_comments(code, language), language)


FENCE = re.compile(r"```([\w+#.-]*)[ \t]*\n(.*?)```", re.S)


def _language(value: str) -> str:
    value = (value or "").strip().lower()
    return LANGUAGE_ALIASES.get(value, value)


# ------------------------------------------------------------------ the two datasets

def _cybernative(data: bytes) -> list[Sample]:
    samples = []
    for line in data.decode().splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        language = _language(row["lang"])
        pair = f"cnv2-{row['id']}"
        for version, field in (("vulnerable", "rejected"), ("secure", "chosen")):
            blocks = FENCE.findall(row[field]) or [("", row[field])]
            raw = max(blocks, key=lambda block: len(block[1]))[1]
            code, renamed = _clean(raw, language)
            samples.append(Sample(
                id=f"{pair}-{version[0]}", source="cybernative-v2", pair=pair, version=version,
                vulnerable=version == "vulnerable", language=language, cwe=row["cwe"], cwe_name=row["cwe_name"],
                target=category_of(row["cwe"]), task=row["question"][:700], code=code, split=_split(pair),
                renamed=renamed))
    return samples


HEADER_BLOCK = re.compile(r"\*\*([^*\n]{3,80})\*\*:?[ \t]*\n+```([\w+#.-]*)[ \t]*\n(.*?)```", re.S)


def _securecode(data: bytes) -> list[Sample]:
    samples = []
    for line in data.decode().splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        turns = row.get("conversations") or []
        if len(turns) < 2:
            continue
        meta = row["metadata"]
        language = _language(meta.get("lang", ""))
        vulnerable = secure = None
        for header, _fence, body in HEADER_BLOCK.findall(turns[1]["content"]):
            title = header.lower()
            if vulnerable is None and ("vulnerab" in title or "insecure" in title):
                vulnerable = body
            elif secure is None and ("secure" in title or "fixed" in title) and "insecure" not in title:
                secure = body
        if not vulnerable or not secure or len(vulnerable.strip()) < 40 or len(secure.strip()) < 40:
            continue
        pair = f"scw-{str(row['uid']).removeprefix('scw-')}"  # the dataset's "id" repeats; "uid" does not
        cwe = (meta.get("cwe") or "").strip().upper()
        cwe_name = meta.get("subcategory") or meta.get("category") or ""
        for version, raw in (("vulnerable", vulnerable), ("secure", secure)):
            code, renamed = _clean(raw, language)
            samples.append(Sample(
                id=f"{pair}-{version[0]}", source="securecode-web", pair=pair, version=version,
                vulnerable=version == "vulnerable", language=language, cwe=cwe, cwe_name=str(cwe_name).replace("_", " "),
                target=category_of(cwe), task=str(turns[0].get("content", ""))[:700], code=code, split=_split(pair),
                renamed=renamed))
    return samples


PARSERS = {"cybernative-v2": _cybernative, "securecode-web": _securecode}


@lru_cache(maxsize=4)
def load(source_id: str) -> tuple[Sample, ...]:
    source = SOURCES[source_id]
    return tuple(PARSERS[source_id](_download(source)))


def load_all(source_ids: list[str] | tuple[str, ...] = tuple(SOURCES)) -> list[Sample]:
    return [sample for source_id in source_ids for sample in load(source_id)]


def source_info() -> list[dict]:
    return [source.model_dump() for source in SOURCES.values()]


__all__ = ["OTHER", "SOURCES", "Sample", "load", "load_all", "neutralise", "source_info", "strip_comments"]
