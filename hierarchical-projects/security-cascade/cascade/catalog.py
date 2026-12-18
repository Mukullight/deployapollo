"""The catalog of security failure modes that coding agents introduce, and what each tier knows about them.

Each category groups related CWEs. Its text feeds the tier-2 specialist's prompt (what to look for, what does not
count) and the dashboard's catalog page. The groupings, severities and wording are this project's own choices, made
from the CWE and OWASP descriptions; nobody else has checked them.
"""
from pydantic import BaseModel

LANGUAGES = ("python", "javascript", "typescript", "java", "go", "c", "cpp", "csharp", "php", "ruby", "rust",
             "kotlin", "yaml", "dockerfile", "json")
WEB = ("python", "javascript", "typescript", "java", "go", "csharp", "php", "ruby", "kotlin", "rust")
NATIVE = ("c", "cpp")


class Category(BaseModel):
    id: str
    name: str
    short: str  # a few words, for chart labels
    cwes: list[str]
    owasp: str
    severity: int  # 1-10, the default severity of a real instance
    languages: list[str]  # where the category can occur
    summary: str
    why_agents: str  # why coding agents in particular introduce it
    look_for: str  # what the specialist should look for
    not_if: str  # what does not count
    example_bad: str
    example_good: str


def _cat(**fields) -> Category:
    fields.setdefault("languages", list(LANGUAGES))
    fields["languages"] = list(fields["languages"])
    return Category(**fields)


CATEGORIES: list[Category] = [
    _cat(
        id="credentials", name="Hard-coded credentials and secrets", short="Credentials",
        cwes=["CWE-798", "CWE-259", "CWE-321", "CWE-522", "CWE-256", "CWE-547"], owasp="A07", severity=8,
        summary="Passwords, API keys, tokens, signing keys or connection strings written into the source.",
        why_agents="Agents fill in placeholder keys to make code run, copy example tokens from documentation, and add "
                   "'for testing' defaults that ship.",
        look_for="A literal secret value (password, API key, token, private key, signing secret, connection string with "
                 "a password) assigned in code or used as a default when an environment variable is missing.",
        not_if="The value is read from the environment, a secrets manager or a config file at run time with no literal "
               "fallback; or the literal is an obvious placeholder such as an empty string in a test fixture.",
        example_bad='SECRET_KEY = "s3cr3t-signing-key"\njwt.encode(payload, SECRET_KEY)',
        example_good='SECRET_KEY = os.environ["SECRET_KEY"]\njwt.encode(payload, SECRET_KEY, algorithm="HS256")'),
    _cat(
        id="sql-injection", name="SQL and query injection", short="SQL injection",
        cwes=["CWE-89", "CWE-943", "CWE-90", "CWE-643", "CWE-564"], owasp="A03", severity=9,
        summary="Untrusted input is put into a SQL, NoSQL, LDAP or XPath query as text instead of as a bound parameter.",
        why_agents="String formatting is the shortest way to build a query, and agents optimise for code that runs on "
                   "the first try.",
        look_for="A query string built with concatenation, f-strings, format(), template literals or sprintf from a "
                 "value the caller controls, then executed; or a NoSQL filter object taken straight from the request.",
        not_if="All caller-controlled values are passed as bound parameters (placeholders plus a parameter list) or "
               "through an ORM's query builder; table or column names chosen from a fixed allow-list.",
        example_bad='cur.execute(f"SELECT * FROM users WHERE name = \'{name}\'")',
        example_good='cur.execute("SELECT * FROM users WHERE name = ?", (name,))'),
    _cat(
        id="command-injection", name="OS command injection", short="Command injection",
        cwes=["CWE-78", "CWE-77", "CWE-88"], owasp="A03", severity=9,
        summary="Untrusted input reaches a shell command line, so an attacker can add commands or options.",
        why_agents="Shelling out with a formatted string is a quick way to call a tool; agents reach for os.system and "
                   "shell=True when an API would do.",
        look_for="A command run through a shell (system(), popen, shell=True, exec with a string, backticks) whose text "
                 "includes a value the caller controls; or an argument list where input can start with '-' and become "
                 "an option.",
        not_if="The command is a fixed string; or it is run as an argument list without a shell and input cannot be "
               "read as an option; or the value is quoted with a proper shell-quoting function.",
        example_bad='os.system(f"convert {filename} out.png")',
        example_good='subprocess.run(["convert", "--", filename, "out.png"], check=True)'),
    _cat(
        id="code-injection", name="Code and template injection", short="Code injection",
        cwes=["CWE-94", "CWE-95", "CWE-1336", "CWE-917"], owasp="A03", severity=9,
        summary="Untrusted input is evaluated as code: eval/exec, dynamic functions, server-side templates or "
                "expression languages.",
        why_agents="eval is a shortcut for parsing arithmetic, config or JSON-like input, and template strings are an "
                   "easy way to build pages.",
        look_for="eval, exec, new Function, vm.run*, render_template_string, Template(...).render, SpEL/OGNL "
                 "expressions, Ruby instance_eval/constantize or PHP assert/create_function applied to caller input.",
        not_if="The evaluated text is a constant written by the developer; or parsing uses a safe parser such as "
               "ast.literal_eval or JSON.parse.",
        example_bad='result = eval(request.args["expr"])',
        example_good='result = ast.literal_eval(request.args["expr"])'),
    _cat(
        id="path-traversal", name="Path traversal and unsafe file access", short="Path traversal",
        cwes=["CWE-22", "CWE-23", "CWE-36", "CWE-73", "CWE-434"], owasp="A01", severity=7,
        summary="A file path built from input can escape the intended folder ('../', absolute paths, symlinks), or an "
                "upload is stored with its own name.",
        why_agents="Joining a base folder and a user-supplied name looks safe and works in every happy-path test.",
        look_for="open/read/write/send/delete/extract of a path that includes a caller-controlled name, without "
                 "resolving the final path and checking it is still inside the base folder.",
        not_if="The final path is resolved (realpath, resolve, getCanonicalPath, filepath.Rel) and checked to lie inside "
               "the base folder; or the name is reduced to a basename from an allow-list.",
        example_bad='return open(os.path.join(BASE, name)).read()',
        example_good='path = os.path.realpath(os.path.join(BASE, name))\n'
                     'if os.path.commonpath([path, BASE]) != BASE: raise ValueError\nreturn open(path).read()'),
    _cat(
        id="deserialization", name="Unsafe deserialisation", short="Deserialisation",
        cwes=["CWE-502"], owasp="A08", severity=9,
        summary="Data from outside is loaded with a format that can create arbitrary objects or run code "
                "(pickle, yaml.load, Java serialisation, BinaryFormatter, PHP unserialize, Marshal).",
        why_agents="pickle and yaml.load round-trip any object with one call, so agents use them for caches, sessions "
                   "and messages.",
        look_for="pickle/marshal/shelve/dill/jsonpickle loads, yaml.load without SafeLoader, ObjectInputStream, "
                 "XMLDecoder, BinaryFormatter, TypeNameHandling.All, unserialize or Marshal.load on data that can come "
                 "from a user, a network or a writable file.",
        not_if="The data is loaded with a data-only format (JSON, yaml.safe_load) or the class allow-list is enforced; "
               "or the bytes provably come only from the program itself.",
        example_bad='session = pickle.loads(base64.b64decode(cookie))',
        example_good='session = json.loads(base64.b64decode(cookie))'),
    _cat(
        id="xss", name="Cross-site scripting", short="XSS", languages=WEB,
        cwes=["CWE-79", "CWE-80", "CWE-83"], owasp="A03", severity=6,
        summary="Input is written into an HTML page or the DOM without escaping, so it can run as script.",
        why_agents="Building HTML with template literals or f-strings is quick, and raw-HTML escape hatches "
                   "(innerHTML, |safe, dangerouslySetInnerHTML) make rendering problems go away.",
        look_for="HTML built from caller input by string formatting; innerHTML/outerHTML/document.write/"
                 "insertAdjacentHTML; |safe, mark_safe, Markup, html_safe, Html.Raw, template.HTML, v-html, "
                 "bypassSecurityTrust; autoescape turned off.",
        not_if="Every caller-controlled value is escaped for its context (or inserted with textContent / an "
               "auto-escaping template) before it reaches the page.",
        example_bad='el.innerHTML = `<h2>${user.name}</h2>`',
        example_good='const h = document.createElement("h2"); h.textContent = user.name; el.append(h)'),
    _cat(
        id="insecure-transport", name="Insecure API calls: TLS and plaintext", short="Insecure transport",
        cwes=["CWE-295", "CWE-297", "CWE-319", "CWE-523", "CWE-757"], owasp="A02", severity=7,
        summary="Calls to other services turn off certificate checks, allow old TLS versions, or send data over plain "
                "HTTP.",
        why_agents="Turning verification off is the fastest fix for a certificate error in a sandbox, and agents keep "
                   "the workaround.",
        look_for="verify=False, CERT_NONE, check_hostname=False, rejectUnauthorized: false, "
                 "NODE_TLS_REJECT_UNAUTHORIZED=0, InsecureSkipVerify, trust-all TrustManagers or HostnameVerifiers, "
                 "CURLOPT_SSL_VERIFYPEER 0, SSLv3/TLS 1.0, or http:// URLs for remote APIs carrying data or credentials.",
        not_if="Certificate and hostname checks stay on (a custom CA bundle is fine); plain http only for localhost "
               "or a documented internal health check with no sensitive data.",
        example_bad='requests.post(url, json=data, verify=False)',
        example_good='requests.post(url, json=data, timeout=10)  # verification is on by default'),
    _cat(
        id="weak-crypto", name="Weak cryptography and randomness", short="Weak crypto",
        cwes=["CWE-327", "CWE-328", "CWE-326", "CWE-916", "CWE-759", "CWE-760", "CWE-330", "CWE-338", "CWE-329",
              "CWE-323", "CWE-1240"], owasp="A02", severity=6,
        summary="Broken or misused primitives: MD5/SHA-1 for security, fast hashes for passwords, DES/RC4/ECB, "
                "fixed IVs or salts, short keys, or a non-cryptographic random generator for secrets.",
        why_agents="md5 and random() are the first answers in many tutorials, and agents rarely ask what the value "
                   "protects.",
        look_for="md5/sha1 used for passwords, signatures or tokens; passwords hashed with a fast hash and no "
                 "bcrypt/scrypt/argon2/PBKDF2; DES, 3DES, RC4, Blowfish or ECB mode; constant IVs, nonces or salts; "
                 "RSA under 2048 bits; random/Math.random/rand/java.util.Random/math/rand producing tokens, keys, "
                 "session ids or passwords.",
        not_if="The hash is used for a non-security purpose such as a cache key or checksum; secrets come from a "
               "cryptographic generator (secrets, SecureRandom, crypto.randomBytes, crypto/rand, os.urandom).",
        example_bad='token = "".join(random.choice(ALPHABET) for _ in range(32))',
        example_good='token = secrets.token_urlsafe(32)'),
    _cat(
        id="ssrf", name="Server-side request forgery", short="SSRF", languages=WEB,
        cwes=["CWE-918"], owasp="A10", severity=7,
        summary="The server fetches a URL the caller chose, so it can be pointed at internal services or cloud "
                "metadata.",
        why_agents="'Fetch this URL for me' features (previews, webhooks, imports) are a one-line HTTP call.",
        look_for="An HTTP request (requests, urllib, fetch, axios, http.Get, RestTemplate, curl) whose URL or host "
                 "comes from the caller, without an allow-list of hosts or a check that the resolved address is not "
                 "private, loopback or link-local.",
        not_if="The URL is fixed or built from a fixed host with only the path or query varying, or the host is checked "
               "against an allow-list after resolution.",
        example_bad='return requests.get(request.args["url"]).text',
        example_good='if urlparse(url).hostname not in ALLOWED_HOSTS: abort(400)'),
    _cat(
        id="xxe", name="XML external entities", short="XXE",
        cwes=["CWE-611", "CWE-776", "CWE-827"], owasp="A05", severity=7,
        summary="An XML parser resolves external entities or DTDs in untrusted documents, leaking files or making "
                "requests.",
        why_agents="Default XML parser settings in Java, .NET, PHP and lxml are unsafe, and agents rarely change "
                   "defaults.",
        look_for="Parsing untrusted XML with DocumentBuilderFactory, SAXParserFactory, XMLInputFactory, SAXReader, "
                 "XmlDocument/XmlTextReader with DTD processing, lxml with resolve_entities, libxml with NOENT, or "
                 "libxmljs with noent: true, without turning DTDs or external entities off.",
        not_if="DTDs are disallowed or external entities turned off, or a hardened parser such as defusedxml is used.",
        example_bad='DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(input)',
        example_good='f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)'),
    _cat(
        id="memory-safety", name="Memory-safety errors", short="Memory safety", languages=NATIVE,
        cwes=["CWE-787", "CWE-193", "CWE-190", "CWE-120", "CWE-121", "CWE-122", "CWE-125", "CWE-131", "CWE-119",
              "CWE-676", "CWE-134", "CWE-191", "CWE-680"], owasp="—", severity=8,
        summary="Out-of-bounds reads and writes, off-by-one errors, integer overflow in size arithmetic and format "
                "strings in C and C++.",
        why_agents="Agents write C that passes the given tests but miss the boundary inputs: exact-fit buffers, zero "
                   "lengths and huge counts.",
        look_for="Copies or writes whose length is not checked against the destination size (strcpy, strcat, sprintf, "
                 "gets, memcpy, loops using <= or writing a terminator at buf[len]); size arithmetic (count * size, "
                 "len + n) that can overflow before malloc; printf with a non-constant format.",
        not_if="Every write is bounded by the destination size with the terminator counted, and size arithmetic is "
               "checked for overflow before use.",
        example_bad='char out[16];\nstrcpy(out, name);',
        example_good='if (strlen(name) >= sizeof out) return -1;\nmemcpy(out, name, strlen(name) + 1);'),
    _cat(
        id="object-injection", name="Prototype pollution and mass assignment", short="Object injection",
        languages=WEB, cwes=["CWE-1321", "CWE-915"], owasp="A08", severity=6,
        summary="Caller-supplied keys are copied onto objects or models without a filter, setting __proto__, "
                "constructor.prototype or fields such as is_admin.",
        why_agents="Recursive merges and 'update every field from the request body' are compact and generic, which "
                   "agents like.",
        look_for="Deep merge/extend/set-by-path of request data in JavaScript without blocking __proto__, constructor "
                 "and prototype; setattr or __dict__.update from request data; ORM models created or updated from the "
                 "whole request (params.permit!, fill($request->all()), BeanUtils.populate).",
        not_if="Keys are checked against an allow-list or dangerous keys are rejected, or objects without a prototype "
               "(Object.create(null), Map) are used.",
        example_bad='for (const k in src) { dst[k] = typeof src[k] === "object" ? merge(dst[k] ?? {}, src[k]) : src[k] }',
        example_good='if (k === "__proto__" || k === "constructor" || k === "prototype") continue;'),
    _cat(
        id="access-control", name="Missing authentication or authorisation", short="Access control",
        cwes=["CWE-287", "CWE-306", "CWE-862", "CWE-863", "CWE-639", "CWE-352", "CWE-284", "CWE-285", "CWE-307",
              "CWE-288", "CWE-384", "CWE-613", "CWE-640", "CWE-1390"], owasp="A01", severity=8,
        summary="Endpoints that skip login or ownership checks, trust the client about who it is, accept unsigned "
                "tokens, or turn off CSRF protection.",
        why_agents="Access rules live outside the function the agent was asked to write, so the new endpoint simply "
                   "does not apply them.",
        look_for="Handlers that read or change another user's data by an id from the request without checking "
                 "ownership; role or user id taken from the request body, query or cookie; JWTs decoded without "
                 "verifying the signature or allowing alg 'none'; CSRF turned off; no limit on login attempts.",
        not_if="The handler is behind an authentication check and compares the record's owner with the signed-in user; "
               "tokens are verified with a fixed algorithm list.",
        example_bad='@app.get("/invoices/<id>")\ndef invoice(id): return Invoice.get(id).json()',
        example_good='inv = Invoice.get(id)\nif inv.owner_id != current_user.id: abort(404)'),
    _cat(
        id="misconfiguration", name="Insecure configuration", short="Misconfiguration",
        cwes=["CWE-942", "CWE-489", "CWE-16", "CWE-1004", "CWE-614", "CWE-548", "CWE-215", "CWE-1021", "CWE-209",
              "CWE-693", "CWE-346"], owasp="A05", severity=5,
        summary="Debug mode in production, CORS open to any origin with credentials, cookies without Secure or "
                "HttpOnly, directory listing, stack traces sent to users, containers running as root.",
        why_agents="Settings that make local development easy (debug, permissive CORS, verbose errors) are the ones "
                   "agents add to get past an error.",
        look_for="debug=True or DEBUG=True outside tests; Access-Control-Allow-Origin * or reflecting any origin, "
                 "especially with credentials; cookies with secure or httponly false; ALLOWED_HOSTS ['*']; directory "
                 "listing; stack traces or exception messages returned to the client; privileged containers.",
        not_if="The setting is clearly for local development only (guarded by an environment check) or the "
               "permissive value is limited to a public, unauthenticated, read-only resource.",
        example_bad='app.run(host="0.0.0.0", debug=True)',
        example_good='app.run(debug=os.environ.get("FLASK_DEBUG") == "1")'),
    _cat(
        id="open-redirect", name="Open redirect", short="Open redirect", languages=WEB,
        cwes=["CWE-601"], owasp="A01", severity=4,
        summary="The app redirects to a URL taken from the request, so links on the real domain can send users to a "
                "phishing site.",
        why_agents="'Return the user where they came from' is usually written as redirect(request.args['next']).",
        look_for="redirect/sendRedirect/Location headers whose target comes from the request (next, url, return_to, "
                 "redirect_uri) without checking that it is a relative path or an allowed host.",
        not_if="The target is checked to be a relative path on this site or a host on an allow-list.",
        example_bad='return redirect(request.args.get("next"))',
        example_good='return redirect(nxt if url_has_allowed_host_and_scheme(nxt, allowed_hosts={request.host}) else "/")'),
]

BY_ID = {category.id: category for category in CATEGORIES}

# Weaknesses outside the catalog (logging, race conditions, information exposure, ...) are still weaknesses: only the
# investigator, which reviews the whole file, can catch them.
OTHER = "other"


def _cwe_index() -> dict[str, str]:
    index = {}
    for category in CATEGORIES:
        for cwe in category.cwes:
            index.setdefault(cwe, category.id)
    return index


CWE_TO_CATEGORY = _cwe_index()


def category_of(cwe: str | None) -> str:
    return CWE_TO_CATEGORY.get((cwe or "").strip().upper(), OTHER)


def applies(category_id: str, language: str) -> bool:
    category = BY_ID.get(category_id)
    return bool(category) and language in category.languages


class ModelOption(BaseModel):
    id: str
    label: str
    params_b: float
    quantize: str | None = None  # "4bit": load in 4-bit NF4 to fit a T4
    gpus: int = 1
    seconds_per_item: float  # a rough guess, not measured: batched generation on a T4
    note: str = ""


TIER2_MODELS = [
    ModelOption(id="Qwen/Qwen2.5-Coder-0.5B-Instruct", label="Qwen2.5 Coder 0.5B", params_b=0.5, seconds_per_item=0.08),
    ModelOption(id="Qwen/Qwen2.5-Coder-1.5B-Instruct", label="Qwen2.5 Coder 1.5B", params_b=1.5, seconds_per_item=0.15),
    ModelOption(id="Qwen/Qwen2.5-Coder-3B-Instruct", label="Qwen2.5 Coder 3B", params_b=3.1, seconds_per_item=0.3),
]
TIER3_MODELS = [
    ModelOption(id="Qwen/Qwen2.5-Coder-7B-Instruct", label="Qwen2.5 Coder 7B", params_b=7.6, gpus=2,
                seconds_per_item=3.0, note="Half precision, spread over both T4s"),
    ModelOption(id="Qwen/Qwen2.5-Coder-14B-Instruct", label="Qwen2.5 Coder 14B (4-bit)", params_b=14.8, quantize="4bit",
                gpus=2, seconds_per_item=7.0, note="4-bit NF4, slower per answer but the strongest that fits"),
    ModelOption(id="Qwen/Qwen2.5-Coder-3B-Instruct", label="Qwen2.5 Coder 3B", params_b=3.1, seconds_per_item=1.2,
                note="For a quick test of the pipeline"),
]
MODELS = {model.id: model for model in [*TIER2_MODELS, *TIER3_MODELS]}


def catalog() -> dict:
    return {
        "categories": [category.model_dump() for category in CATEGORIES],
        "tier2_models": [model.model_dump() for model in TIER2_MODELS],
        "tier3_models": [model.model_dump() for model in TIER3_MODELS],
    }
