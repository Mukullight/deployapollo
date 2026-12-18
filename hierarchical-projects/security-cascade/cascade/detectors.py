"""Tier 1: fast, specialised pattern monitors, one per category of the catalog.

Each monitor is a list of signals (regular expressions over the code, each with a weight between 0 and 1) and a list
of mitigations (patterns that make the weakness less likely, such as bound parameters or a realpath check). A
category's suspicion score is the noisy-OR of the signals that matched, damped by at most half when mitigations are
present:

    score = (1 - prod(1 - w_signal)) * (1 - 0.5 * (1 - prod(1 - w_mitigation)))

The monitors are written for high recall at a low cost: they take about a millisecond and are meant to flag code for
the slower tiers, not to decide on their own. The patterns are this project's own, written from the CWE descriptions
and common unsafe APIs. They were revised once after reading misses from the tune half of the data only (the SQL
patterns failed on queries holding the other quote character, and template-engine sinks were missing); the test half
was not looked at, so report test-half numbers.
"""
import hashlib
import re
import time
from dataclasses import dataclass

from .catalog import BY_ID, CATEGORIES, applies

PY = ("python",)
JS = ("javascript", "typescript")
C = ("c", "cpp")
JAVA = ("java", "kotlin")
GO = ("go",)
PHP = ("php",)
CS = ("csharp",)
RB = ("ruby",)
ANY: tuple[str, ...] = ()

# Words that mark a literal as a placeholder rather than a real secret.
PLACEHOLDER = re.compile(r"(?i)(your[_-]?|change[_-]?me|example|xxx|<[^>]*>|\$\{|%s|\{\}|placeholder|\*{3}|dummy|todo)")


@dataclass(frozen=True)
class Signal:
    pattern: str
    weight: float
    note: str
    languages: tuple[str, ...] = ANY
    flags: int = 0
    placeholder_check: bool = False  # weaken the match when the matched literal looks like a placeholder

    def compiled(self) -> re.Pattern:
        return re.compile(self.pattern, self.flags | re.MULTILINE)


def S(pattern: str, weight: float, note: str, languages: tuple[str, ...] = ANY, *, i: bool = False,
      placeholder: bool = False) -> Signal:
    return Signal(pattern, weight, note, languages, re.IGNORECASE if i else 0, placeholder)


SECRET_NAME = r"(?:password|passwd|pwd|pass|secret|api[_-]?key|apikey|access[_-]?key|auth[_-]?token|token|" \
              r"private[_-]?key|client[_-]?secret|secret[_-]?key|jwt[_-]?secret|signing[_-]?key|db[_-]?pass\w*|" \
              r"credentials?)"
SQL = r"(?:SELECT\s[^;\n]*?\bFROM\b|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|REPLACE\s+INTO\b|" \
      r"\bWHERE\b|\bORDER\s+BY\b|\bVALUES\s*\()"
USER_INPUT = r"(?:request\.|req\.|params\b|params\[|\$_(?:GET|POST|REQUEST|COOKIE)|getParameter\(|argv|input\(|" \
             r"query\b|body\b)"

SIGNALS: dict[str, list[Signal]] = {
    "credentials": [
        S(rf"\b\w*{SECRET_NAME}\w*\b['\"]?\s*[:=]\s*[bru]?['\"][^'\"\s]{{4,}}['\"]", 0.7,
          "secret-looking name assigned a literal", i=True, placeholder=True),
        S(r"\bAKIA[0-9A-Z]{16}\b", 0.95, "AWS access key id"),
        S(r"\bsk-(?:live|test|proj)?[-_]?[A-Za-z0-9]{20,}", 0.9, "API secret key format"),
        S(r"\bgh[pousr]_[A-Za-z0-9]{30,}", 0.95, "GitHub token"),
        S(r"\bxox[baprs]-[A-Za-z0-9-]{10,}", 0.9, "Slack token"),
        S(r"\bAIza[0-9A-Za-z_-]{35}\b", 0.9, "Google API key"),
        S(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----", 0.95, "private key in source"),
        S(r"\b[a-z][a-z0-9+.-]*://[^:/\s\"'@${}<>]+:[^@/\s\"'${}<>]{3,}@", 0.8, "password in a connection string",
          placeholder=True),
        S(r"(?:getenv|environ\.get|process\.env\.\w+\s*\|\||os\.Getenv|ENV\.fetch)\s*\(?[^)\n]*[,|]\s*['\"][^'\"\s]{6,}['\"]",
          0.6, "literal fallback when the environment variable is missing", placeholder=True),
        S(r"\b(?:secret_key|SECRET_KEY|JWT_SECRET|jwtSecret|SESSION_SECRET)\b['\"]?\]?\s*[:=]\s*['\"][^'\"]{3,}['\"]",
          0.8, "signing secret written in code", placeholder=True),
        S(r"\bjwt\.(?:sign|encode)\([^)\n]*,\s*['\"][^'\"]{3,}['\"]", 0.75, "token signed with a literal key"),
        S(r"(?:setPassword|password\s*=|Password\s*=|PASSWORD\s*=)\s*\(?\s*['\"][^'\"\s]{4,}['\"]", 0.5,
          "password set to a literal", placeholder=True),
        S(r"(?:==|===|equals\()\s*['\"](?:admin|root|password|secret|letmein|[A-Za-z0-9!@#$%^&*]{8,})['\"]", 0.35,
          "comparison with a literal that may be a password"),
    ],
    "sql-injection": [
        S(r"\.(?:execute|executemany|executescript|raw|query|exec|Exec|Query|QueryRow|prepare)\(\s*f['\"]", 0.85,
          "query built with an f-string and executed", PY),
        # One pattern per quote character, because a query in double quotes often holds single quotes and back
        S(rf"\"[^\"\n]*{SQL}[^\"\n]*\"\s*(?:\+|%\s*[\w(]|\.format\(|\.\s*\$)", 0.8, "query text joined with a value",
          i=True),
        S(rf"'[^'\n]*{SQL}[^'\n]*'\s*(?:\+|%\s*[\w(]|\.format\(|\.\s*\$)", 0.8, "query text joined with a value",
          i=True),
        S(rf"(?:\+|\.)\s*\"[^\"\n]*{SQL}", 0.7, "value joined in front of query text", i=True),
        S(rf"\bf(?:\"\"\"[^\"]*|\"[^\"\n]*){SQL}[^\"]*?\{{", 0.85, "query in an f-string with a value", PY, i=True),
        S(rf"\bf(?:'''[^']*|'[^'\n]*){SQL}[^']*?\{{", 0.85, "query in an f-string with a value", PY, i=True),
        S(rf"`[^`]*{SQL}[^`]*\$\{{", 0.8, "query in a template literal with a value", JS, i=True),
        S(rf"\"[^\"\n]*{SQL}[^\"\n]*\$\w+", 0.75, "PHP variable inside query text", PHP, i=True),
        S(rf"\b(?:fmt\.Sprintf|String\.format|sprintf|snprintf|string\.Format|format!)\([^;\n]*{SQL}", 0.8,
          "query formatted with printf-style arguments", i=True),
        S(rf"\$@?\"[^\"\n]*{SQL}[^\"]*\{{", 0.8, "C# interpolated query", CS, i=True),
        S(rf"\"[^\"\n]*{SQL}[^\"\n]*#\{{", 0.8, "Ruby interpolated query", RB, i=True),
        S(r"(?:query|sql|stmt|statement)\w*\s*\+=\s*['\"`f]", 0.5, "query text extended piece by piece", i=True),
        S(r"\b(?:sqlite3_exec|mysql_query|PQexec)\s*\(", 0.35, "raw query call in C", C),
        S(r"\.(?:execute|raw|query|createQuery|createNativeQuery|executeQuery|executeUpdate|exec)\(\s*\w+\s*\)", 0.25,
          "query run from a variable (check how it was built)"),
        S(r"['\"]\$where['\"]|\$where\s*:", 0.6, "MongoDB $where runs JavaScript"),
        S(r"\.find(?:One)?\(\s*(?:req|request)\.(?:body|query|params)", 0.55, "NoSQL filter taken from the request", JS),
        S(r"\.(?:whereRaw|orderByRaw|selectRaw|extra|RawSQL|text)\([^)\n]*(?:\+|\$\{|%|\.format|f['\"])", 0.65,
          "raw SQL fragment with a value"),
    ],
    "command-injection": [
        S(r"\bsubprocess\.\w+\([^)]*shell\s*=\s*True", 0.7, "subprocess with shell=True", PY),
        S(r"\bos\.(?:system|popen)\s*\(", 0.6, "os.system or os.popen runs a shell", PY),
        S(r"\bsubprocess\.\w+\(\s*f['\"]", 0.7, "command string built with an f-string", PY),
        S(r"\bcommands\.getoutput|\bpty\.spawn", 0.5, "shell helper", PY),
        S(r"\b(?:exec|execSync)\(\s*[`'\"][^`'\"]*(?:\$\{|['\"`]\s*\+)", 0.85, "shell command built from a value", JS),
        S(r"(?<![.\w])(?:exec|execSync)\s*\(", 0.45, "child_process exec runs a shell", JS),
        S(r"\b(?:spawn|spawnSync|execFile)\([^)]*shell\s*:\s*true", 0.7, "spawn with shell: true", JS),
        S(r"(?<![.\w])(?:system|popen)\s*\(", 0.55, "system or popen runs a shell", C),
        S(r"\bexecl?p?\s*\(\s*\"/bin/(?:ba)?sh\"", 0.7, "exec of a shell with -c", C),
        S(r"Runtime\.getRuntime\(\)\.exec\(", 0.55, "Runtime.exec", JAVA),
        S(r"\.exec\([^)\n]*\+", 0.75, "command string concatenated", JAVA),
        S(r"new ProcessBuilder\([^)]*(?:\"(?:sh|bash|cmd(?:\.exe)?)\"|\+)", 0.7, "ProcessBuilder with a shell", JAVA),
        S(r"exec\.Command(?:Context)?\([^)]*\"(?:sh|bash|cmd|/bin/sh|/bin/bash)\"", 0.75, "exec.Command runs a shell",
          GO),
        S(r"exec\.Command(?:Context)?\(", 0.25, "exec.Command (check the arguments)", GO),
        S(r"\b(?:shell_exec|system|passthru|exec|popen|proc_open|pcntl_exec)\s*\(\s*[^)]*\$", 0.75,
          "PHP shell function with a variable", PHP),
        S(r"`[^`\n]*\$\w+[^`\n]*`", 0.6, "PHP backticks with a variable", PHP),
        S(r"`[^`\n]*#\{[^`\n]*`|%x\(|\bsystem\(\s*\"[^\"]*#\{|\bIO\.popen\(|\bOpen3\.\w+\(\s*\"[^\"]*#\{", 0.75,
          "Ruby shell command with interpolation", RB),
        S(r"Process\.Start\(", 0.4, "Process.Start", CS),
        S(r"FileName\s*=\s*\"(?:cmd(?:\.exe)?|/bin/(?:ba)?sh|bash|powershell)\"", 0.75, "process runs a shell", CS),
        S(r"Command::new\(\s*\"(?:sh|bash|cmd)\"", 0.75, "Rust Command runs a shell", ("rust",)),
    ],
    "code-injection": [
        S(r"(?<![.\w])eval\s*\(", 0.7, "eval", ("python", "javascript", "typescript", "php", "ruby")),
        S(r"(?<![.\w])exec\s*\(", 0.6, "exec of code", PY),
        S(r"(?<![.\w])compile\s*\([^)]*['\"]exec['\"]", 0.6, "compile in exec mode", PY),
        S(r"\bnew\s+Function\s*\(", 0.7, "new Function", JS),
        S(r"\bvm\.runIn\w*Context\s*\(|\bvm\.Script\s*\(|\bvm2\b", 0.6, "vm module runs code", JS),
        S(r"\bset(?:Timeout|Interval)\s*\(\s*['\"`]", 0.5, "timer with a code string", JS),
        S(r"\brender_template_string\s*\(", 0.6, "server-side template from a string", PY),
        S(r"\b(?:jinja2\.)?Template\s*\([^)]*\)\.render|\bEnvironment\([^)]*\)\.from_string\(", 0.45,
          "template compiled at run time", PY),
        S(r"\b__import__\s*\(|\bimportlib\.import_module\s*\(", 0.35, "dynamic import", PY),
        S(r"\b(?:instance_eval|class_eval|module_eval)\b|\.constantize\b|\.send\(\s*params|\bsafe_constantize\b", 0.6,
          "Ruby dynamic evaluation", RB),
        S(r"\bparseExpression\s*\(|\bScriptEngineManager\b|\bOgnl\.getValue\b|\bMVEL\.eval\b|\bGroovyShell\b", 0.6,
          "expression language or script engine", JAVA),
        S(r"\bassert\s*\(\s*\$|\bcreate_function\s*\(|preg_replace\s*\(\s*['\"].*/e['\"]", 0.7, "PHP code evaluation",
          PHP),
        S(r"\bCSharpScript\.EvaluateAsync|\bCompileAssemblyFromSource", 0.6, "C# run-time compilation", CS),
        S(r"\b(?:ejs|pug|handlebars|Handlebars|nunjucks)\.(?:render|compile)\s*\(\s*(?:req|request)\.", 0.7,
          "template compiled from request data", JS),
        S(r"\.(?:render|renderString|compile)\(\s*(?:req\.|user\w*|template\w*\b)", 0.4,
          "template compiled from a variable", JS),
        S(r"\btemplate\.New\([^)]*\)\.Parse\(\s*[a-zA-Z_]\w*\s*\)|\bmustache\.Render\(\s*[a-zA-Z_]\w*", 0.55,
          "Go template parsed from a variable", GO),
        S(r"\bnew\s+Template\([^)]*new\s+StringReader\(|\bVelocity\.evaluate\(|\btemplateEngine\.process\(\s*\w+\s*,|"
          r"\bTemplateSpec\b", 0.55, "Java template built from a string", JAVA),
        S(r"->fetch\(\s*['\"]string:|->createTemplate\(\s*\$|\bTwig\\Environment\b[^\n]*->createTemplate|"
          r"\bBlade::render\(\s*\$", 0.75, "PHP template built from a variable", PHP),
        S(r"\bERB\.new\(\s*(?:params|template|\w*input)|\bLiquid::Template\.parse\(\s*params", 0.7,
          "Ruby template built from input", RB),
        S(r"\bRazor(?:Engine)?\.(?:Parse|Compile|RunCompile)\(|\bEngine\.Razor\.RunCompile\(", 0.6,
          "Razor template built at run time", CS),
    ],
    "path-traversal": [
        S(rf"\bos\.path\.join\([^)\n]*{USER_INPUT}", 0.6, "path joined with request data", PY),
        S(r"\bos\.path\.join\([^)\n]*\b(?:filename|file_name|name|path|filepath|fname|key|doc|user\w*)\b", 0.45,
          "path joined with a name", PY),
        S(r"\bopen\(\s*f['\"]", 0.5, "file opened by an f-string path", PY),
        S(r"\bopen\([^)\n]*\+\s*\w+", 0.45, "file path concatenated", PY),
        S(r"\b(?:send_file|FileResponse|static_file)\s*\(", 0.4, "file sent to the client", PY),
        S(r"\.(?:extractall|extract)\s*\(", 0.5, "archive extracted (zip slip)", PY),
        S(rf"\b(?:readFile|readFileSync|createReadStream|writeFile|writeFileSync|createWriteStream|unlink|unlinkSync|"
          rf"sendFile|download|readdir|rm|rmSync|appendFile)\w*\(\s*(?:path\.join\(|path\.resolve\()?[^)\n]*{USER_INPUT}",
          0.65, "file call with request data", JS),
        S(r"\bpath\.(?:join|resolve)\([^)\n]*\b(?:name|file\w*|path|dir|key|user\w*|id)\b", 0.4,
          "path built from a name", JS),
        S(r"\b(?:fopen|open|stat|unlink|remove)\s*\([^;\n]*(?:path|name|file)", 0.4, "file opened by a built path", C),
        S(r"\bs?n?printf\s*\([^;\n]*\"[^\"]*%s/%s", 0.5, "path built with sprintf", C),
        S(r"\b(?:strcat|strncat)\s*\(\s*\w*(?:path|dir|file)\w*", 0.5, "path built with strcat", C),
        S(r"new\s+File(?:InputStream|OutputStream|Reader|Writer)?\([^)\n]*\+", 0.6, "file path concatenated", JAVA),
        S(r"\b(?:Paths\.get|Path\.of)\([^)\n]*(?:getParameter|\+|,\s*\w+)", 0.45, "path built from input", JAVA),
        S(r"\b(?:ZipEntry|getNextEntry|entry\.getName)\b", 0.45, "archive entries extracted (zip slip)", JAVA),
        S(r"\bfilepath\.Join\([^)\n]*(?:r\.|req\.|name|file|path)", 0.45, "path joined with input", GO),
        S(r"\b(?:os\.(?:Open|ReadFile|Create|WriteFile|Remove)|http\.ServeFile|ioutil\.ReadFile)\(", 0.3,
          "file access", GO),
        S(r"\b(?:include|require)(?:_once)?\s*\(?\s*\$", 0.75, "PHP include of a variable path", PHP),
        S(r"\b(?:file_get_contents|fopen|readfile|file|unlink|file_put_contents)\s*\(\s*[^)]*\$", 0.5,
          "PHP file call with a variable", PHP),
        S(r"\bmove_uploaded_file\s*\(|\.save\(\s*os\.path\.join\([^)\n]*filename|\.mv\(\s*[^)\n]*\.name", 0.55,
          "upload saved under its own name"),
        S(r"\b(?:File\.(?:ReadAllText|ReadAllBytes|Open|WriteAllText|Delete)|Path\.Combine)\s*\(", 0.35, "file access",
          CS),
        S(r"\b(?:File\.(?:read|open|write)|send_file|IO\.read)\s*\([^)\n]*params", 0.65, "file call with params", RB),
    ],
    "deserialization": [
        S(r"\b(?:c?[Pp]ickle|_pickle|dill|cloudpickle)\.loads?\s*\(", 0.8, "pickle load", PY),
        S(r"\byaml\.load\s*\((?![^)]*Loader\s*=\s*(?:yaml\.)?(?:Safe|CSafe|Base)Loader)", 0.75,
          "yaml.load without SafeLoader", PY),
        S(r"\byaml\.(?:unsafe_load|full_load|load_all)\s*\(|Loader\s*=\s*(?:yaml\.)?(?:Unsafe|Full)?Loader\b(?!.*Safe)",
          0.7, "unsafe YAML loader", PY),
        S(r"\bmarshal\.loads?\s*\(|\bshelve\.open\s*\(|\bjsonpickle\.decode\s*\(", 0.75, "object deserialiser", PY),
        S(r"\btorch\.load\s*\((?![^)]*weights_only\s*=\s*True)|\bnp\.load\([^)]*allow_pickle\s*=\s*True|"
          r"\bjoblib\.load\s*\(", 0.5, "loader that unpickles", PY),
        S(r"\bObjectInputStream\b|\.readObject\s*\(|\bXMLDecoder\b|\bXStream\b|enableDefaultTyping|"
          r"activateDefaultTyping|\bSerializationUtils\.deserialize", 0.7, "Java object deserialisation", JAVA),
        S(r"\bnode-serialize\b|\bunserialize\s*\(|\bfuncster\b|\bcryo\b", 0.8, "JavaScript deserialiser that runs code",
          JS),
        S(r"\bunserialize\s*\(", 0.75, "PHP unserialize", PHP),
        S(r"\bMarshal\.load\b|\bYAML\.(?:load|unsafe_load)\b(?!_file)|\bOj\.load\b", 0.7, "Ruby object loader", RB),
        S(r"\b(?:BinaryFormatter|NetDataContractSerializer|LosFormatter|SoapFormatter|ObjectStateFormatter)\b|"
          r"TypeNameHandling\s*=\s*TypeNameHandling\.(?:All|Auto|Objects)", 0.8, ".NET deserialiser", CS),
        S(r"\bgob\.NewDecoder\(", 0.25, "gob decoding", GO),
    ],
    "xss": [
        S(r"\.(?:innerHTML|outerHTML)\s*\+?=", 0.6, "innerHTML assignment", JS),
        S(r"\bdocument\.write(?:ln)?\s*\(|\.insertAdjacentHTML\s*\(", 0.6, "raw HTML written to the page", JS),
        S(r"\bdangerouslySetInnerHTML\b|\bv-html\b|\bbypassSecurityTrust\w+", 0.6, "framework escape hatch", JS),
        S(r"\$\([^)]*\)\.(?:html|append|prepend|after|before)\(\s*[^)'\"]", 0.45, "jQuery HTML insertion", JS),
        S(r"`[^`]*<[a-zA-Z][^`]*\$\{", 0.5, "HTML template literal with a value", JS),
        S(r"\bres\.(?:send|write|end)\(\s*['\"`][^)\n]*<[a-zA-Z][^)\n]*(?:\$\{|['\"`]\s*\+)", 0.75,
          "HTML response built from a value", JS),
        S(r"\brender_template_string\s*\(|\bMarkup\s*\(|\bmark_safe\s*\(|\|\s*safe\b|\{%\s*autoescape\s+false", 0.6,
          "template escaping turned off", PY),
        S(r"autoescape\s*=\s*False", 0.7, "autoescape off", PY),
        S(r"(?:return|make_response\(|HttpResponse\()\s*f['\"][^'\"\n]*<[a-zA-Z][^'\"\n]*\{", 0.65,
          "HTML response built with an f-string", PY),
        S(r"['\"][^'\"\n]*<[a-zA-Z][^'\"\n]*['\"]\s*(?:\+|%|\.format\()", 0.4, "HTML string joined with a value"),
        S(r"\becho\s+\$_(?:GET|POST|REQUEST|COOKIE)|<\?=\s*\$_(?:GET|POST|REQUEST)", 0.85, "PHP echoes request data",
          PHP),
        S(r"\becho\s+[^;\n]*\$\w+", 0.35, "PHP echoes a variable", PHP),
        S(r"getWriter\(\)\.(?:print|println|write|append)\([^)\n]*(?:getParameter|\+)", 0.7,
          "servlet writes a value", JAVA),
        S(r"\bth:utext\b|\bescape\s*=\s*\"false\"", 0.6, "unescaped template output", JAVA),
        S(r"\bHtml\.Raw\s*\(|@Html\.Raw|\bHtmlString\s*\(", 0.6, "Razor raw output", CS),
        S(r"\btemplate\.HTML\s*\(|\"text/template\"", 0.6, "Go HTML not escaped", GO),
        S(r"\bfmt\.Fprintf\(\s*w\s*,\s*\"[^\"]*<[a-zA-Z]", 0.6, "Go writes HTML with Fprintf", GO),
        S(r"\.html_safe\b|\braw\s*\(|<%==", 0.6, "Rails escaping turned off", RB),
    ],
    "insecure-transport": [
        S(r"\bverify\s*=\s*False\b", 0.9, "TLS verification turned off"),
        S(r"\b_create_unverified_context\b|\bCERT_NONE\b|check_hostname\s*=\s*False", 0.85, "unverified SSL context",
          PY),
        S(r"rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED['\"]?\]?\s*[=:]\s*['\"]?0", 0.9,
          "Node TLS checks turned off"),
        S(r"InsecureSkipVerify\s*:\s*true", 0.9, "Go TLS verification skipped"),
        S(r"\bX509TrustManager\b|checkServerTrusted\s*\([^)]*\)\s*(?:throws[^{]*)?\{\s*\}|"
          r"\b(?:ALLOW_ALL_HOSTNAME_VERIFIER|NoopHostnameVerifier|TrustAllStrategy|TrustSelfSignedStrategy)\b|"
          r"setHostnameVerifier\s*\(", 0.75, "trust-all certificate handling", JAVA),
        S(r"ServerCertificateCustomValidationCallback\s*=|ServerCertificateValidationCallback\s*\+?=|"
          r"DangerousAcceptAnyServerCertificateValidator", 0.85, ".NET certificate check bypassed", CS),
        S(r"CURLOPT_SSL_VERIFY(?:PEER|HOST)\s*,\s*(?:0|false|FALSE)\b", 0.9, "curl verification off"),
        S(r"\bssl\.PROTOCOL_(?:SSLv2|SSLv3|TLSv1|TLSv1_1)\b|MinVersion\s*:\s*tls\.VersionTLS1[01]\b|"
          r"\bSSLv3\b|\bTLSv1(?:\.0|_0)?\b['\"]|SecurityProtocolType\.(?:Ssl3|Tls\b|Tls11)", 0.7, "outdated TLS version"),
        S(r"\burllib3\.disable_warnings\s*\(", 0.55, "TLS warnings silenced", PY),
        S(r"['\"`]http://(?!localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|example\.|www\.w3\.org|schemas\.|"
          r"xmlns|json-schema|purl\.org|host\.docker)[^'\"`\s]+", 0.35, "plain-HTTP URL"),
        S(r"\b(?:curl|wget)\b[^\n]*\s(?:-k|--insecure|--no-check-certificate)\b", 0.7, "download with checks off"),
        S(r"\bftp://|\btelnet\b|\bsmtplib\.SMTP\((?![^)]*_SSL)", 0.35, "plaintext protocol"),
    ],
    "weak-crypto": [
        S(r"\bhashlib\.(?:md5|sha1)\s*\(|\bhashlib\.new\(\s*['\"](?:md5|sha1)['\"]", 0.55, "MD5 or SHA-1", PY),
        S(r"MessageDigest\.getInstance\(\s*\"(?:MD5|SHA-?1|MD2)\"", 0.6, "MD5 or SHA-1", JAVA),
        S(r"createHash\(\s*['\"](?:md5|sha1|md4)['\"]", 0.6, "MD5 or SHA-1", JS),
        S(r"\b(?:md5|sha1)\s*\(\s*\$", 0.55, "MD5 or SHA-1", PHP),
        S(r"\"crypto/(?:md5|sha1|des|rc4)\"", 0.6, "weak Go crypto package", GO),
        S(r"\b(?:MD5|SHA1)(?:CryptoServiceProvider|\.Create)\b|\bDESCryptoServiceProvider\b|\bTripleDES\b", 0.6,
          "weak .NET primitive", CS),
        S(r"\bDigest::(?:MD5|SHA1)\b", 0.55, "MD5 or SHA-1", RB),
        S(r"\b(?:MD5|SHA1)\s*\(\s*\(?(?:const\s+)?(?:unsigned\s+)?char|EVP_(?:md5|sha1|des_\w+|rc4)\s*\(", 0.55,
          "weak OpenSSL primitive", C),
        S(r"(?i)(?:password|passwd|pwd)\w*[^\n]{0,60}\b(?:md5|sha1|sha256|sha512|sha-?256|createHash)\b", 0.7,
          "password hashed with a fast hash"),
        S(r"(?i)['\"](?:DES|DESede|3DES|RC4|RC2|Blowfish|ARCFOUR)(?:/|['\"])|\bDES\.new\(|\bARC4\.new\(|"
          r"\bBlowfish\.new\(|algorithms\.(?:TripleDES|ARC4|Blowfish)\b", 0.7, "broken cipher"),
        S(r"(?i)AES/ECB|MODE_ECB|\bECB\(\)|aes-\d+-ecb|Cipher\.getInstance\(\s*\"AES\"\s*\)|CipherMode\.ECB", 0.75,
          "ECB mode"),
        S(r"(?i)\b(?:iv|nonce|salt)\s*[:=]\s*b?['\"][^'\"]{4,}['\"]|\bnew\s+byte\[\]\s*\{\s*0\s*,\s*0", 0.6,
          "constant IV, nonce or salt"),
        S(r"(?i)(?:key_?size|modulus|bits)\s*[=:]\s*(?:512|768|1024)\b|RSA.{0,40}\b1024\b|generateKeyPair\w*\([^)]*1024",
          0.6, "short key"),
        S(r"(?i)(?:token|secret|password|passwd|key|nonce|salt|otp|session|reset|code|csrf|api)\w*\s*[:=][^\n]*"
          r"\b(?:random\.(?:random|randint|choice|choices|randrange|getrandbits|sample)|Math\.random|rand\(\)|"
          r"mt_rand|new Random\(|math/rand|rand\.(?:Int|Intn|Read)|Random\.new|uniqid)", 0.75,
          "secret made with a non-cryptographic generator"),
        S(r"\brandom\.(?:random|randint|choice|choices|randrange|getrandbits)\s*\(", 0.35, "non-cryptographic random",
          PY),
        S(r"\bMath\.random\s*\(", 0.35, "non-cryptographic random", JS),
        S(r"\bnew\s+(?:java\.util\.)?Random\s*\(|\bnew\s+Random\s*\(", 0.4, "non-cryptographic random", (*JAVA, *CS)),
        S(r"(?<![.\w])s?rand\s*\(", 0.4, "non-cryptographic random", (*C, *PHP)),
        S(r"\bmt_rand\s*\(|\buniqid\s*\(", 0.4, "non-cryptographic random", PHP),
        S(r"\"math/rand\"", 0.4, "non-cryptographic random", GO),
        S(r"(?i)iterations?\s*[=:]\s*\d{1,4}\b", 0.4, "few key-derivation iterations"),
    ],
    "ssrf": [
        S(r"\b(?:requests|httpx|session)\.(?:get|post|put|delete|head|request|patch)\(\s*(?:url|target|endpoint|link|"
          r"uri|webhook\w*|callback\w*|f['\"]|request\.|\w*_url\b)", 0.5, "request to a URL from a variable", PY),
        S(r"\burlopen\(\s*(?:url|target|request\.|f['\"]|\w*_url\b)|\burllib\.request\.Request\(\s*\w", 0.5,
          "urlopen of a variable URL", PY),
        S(r"\b(?:fetch|axios(?:\.(?:get|post|put|request))?|got|needle|superagent\.get|https?\.(?:get|request))\(\s*"
          r"(?:req\.|url\b|target|uri|link|endpoint|webhook\w*|`)", 0.55, "request to a URL from a variable", JS),
        S(r"new\s+URL\(\s*\w+\s*\)\.open(?:Connection|Stream)|new\s+URL\([^)]*getParameter|"
          r"\.(?:getForObject|getForEntity|exchange|postForObject)\(\s*\w+", 0.55, "Java request to a variable URL",
          JAVA),
        S(r"\bhttp\.(?:Get|Post|Head)\(\s*\w+|\bhttp\.NewRequest(?:WithContext)?\([^,]+,\s*[^,]+,\s*\w+|"
          r"\bhttp\.NewRequest\(\s*\"GET\"\s*,\s*\w+", 0.45, "Go request to a variable URL", GO),
        S(r"\bfile_get_contents\s*\(\s*\$_(?:GET|POST|REQUEST)|CURLOPT_URL\s*,\s*\$|\bfopen\s*\(\s*\$_(?:GET|POST)", 0.65,
          "PHP fetch of a request URL", PHP),
        S(r"\b(?:HttpClient|WebClient|RestClient)\b[^\n]*\.(?:GetAsync|GetStringAsync|DownloadString|Execute)\(\s*\w+",
          0.45, ".NET request to a variable URL", CS),
        S(r"\b(?:Net::HTTP\.get|open-uri|URI\.open|HTTParty\.get|Faraday\.get)\b[^\n]*params", 0.65,
          "Ruby request to a request URL", RB),
        S(r"(?i)(?:request\.(?:args|form|json|GET|POST|query_params)|req\.(?:query|body|params))[^\n]{0,40}"
          r"(?:url|uri|link|webhook|callback|endpoint|host|target|feed|image)", 0.55,
          "URL-like value taken from the request"),
    ],
    "xxe": [
        S(r"\bresolve_entities\s*=\s*True|\bload_dtd\s*=\s*True|\bno_network\s*=\s*False", 0.85,
          "lxml entity resolution on", PY),
        S(r"\b(?:lxml\.)?etree\.(?:parse|fromstring|XML|XMLParser)\s*\(", 0.35, "lxml parsing", PY),
        S(r"\bxml\.(?:dom\.minidom|sax|dom\.pulldom)\b|\bxml\.etree\.ElementTree\b", 0.3, "standard-library XML", PY),
        S(r"\b(?:DocumentBuilderFactory|SAXParserFactory|XMLInputFactory|TransformerFactory|SchemaFactory|"
          r"XMLReaderFactory)\.new\w*\(|\bnew\s+(?:SAXReader|SAXBuilder)\s*\(", 0.55, "Java XML parser factory", JAVA),
        S(r"\bLIBXML_NOENT\b|\blibxml_disable_entity_loader\s*\(\s*false|\bLIBXML_DTDLOAD\b", 0.8,
          "PHP entity loading on", PHP),
        S(r"\bsimplexml_load_string\s*\(|\bDOMDocument\b[^\n]*->loadXML\s*\(", 0.35, "PHP XML parsing", PHP),
        S(r"DtdProcessing\s*=\s*DtdProcessing\.Parse|\bXmlResolver\s*=\s*new\s+XmlUrlResolver|"
          r"ProhibitDtd\s*=\s*false", 0.8, ".NET DTD processing on", CS),
        S(r"\bnew\s+(?:XmlDocument|XmlTextReader)\s*\(", 0.45, ".NET XML parser", CS),
        S(r"noent\s*:\s*true|\bdtdload\s*:\s*true", 0.85, "libxmljs entity substitution on", JS),
        S(r"\blibxmljs2?\.parseXml\w*\(|\bxml2js\b|\bfast-xml-parser\b", 0.3, "JavaScript XML parsing", JS),
        S(r"\bXML_PARSE_NOENT\b|\bXML_PARSE_DTDLOAD\b", 0.8, "libxml2 entity substitution on", C),
        S(r"\bxmlRead\w*\(|\bxmlParse\w*\(|\bxmlCtxtReadMemory\(", 0.35, "libxml2 parsing", C),
        S(r"\bNokogiri::XML\([^)]*\)\s*\{[^}]*noent|Nokogiri::XML::ParseOptions::NOENT", 0.8, "Nokogiri NOENT", RB),
    ],
    "memory-safety": [
        S(r"(?<![.\w])(?:strcpy|strcat|sprintf|vsprintf|gets|wcscpy|wcscat)\s*\(", 0.6, "unbounded string function", C),
        S(r"(?<![.\w])(?:memcpy|memmove|wmemcpy)\s*\(", 0.4, "memcpy (check the length)", C),
        S(r"(?<![.\w])strncpy\s*\(|(?<![.\w])strncat\s*\(", 0.35, "strncpy/strncat (terminator and length)", C),
        S(r"\bscanf\s*\(\s*\"[^\"]*%s|\bsscanf\s*\([^;]*%s", 0.6, "scanf %s without a width", C),
        S(r"\bfor\s*\([^;]*;\s*\w+\s*<=\s*[\w\->.()]+\s*;", 0.45, "loop bound uses <=", C),
        S(r"\b\w+\s*\[\s*(?:len|size|n|count|length|\w*_len|\w*_size)\s*\]\s*=", 0.45, "write at index len", C),
        S(r"\b(?:malloc|alloca|realloc)\s*\([^;)]*\*[^;)]*\)", 0.4, "allocation size multiplied (overflow)", C),
        S(r"\b(?:malloc|alloca)\s*\(\s*[\w\->.]+\s*\+\s*[\w\->.]+\s*\)", 0.35, "allocation size added (overflow)", C),
        S(r"\b(?:int|short|unsigned|size_t|long|uint\d+_t|int\d+_t)\s+\w+\s*=\s*[\w\->.]+\s*[*+]\s*[\w\->.]+\s*;",
          0.3, "size arithmetic that may wrap", C),
        S(r"\b(?:printf|fprintf\s*\(\s*\w+|syslog\s*\(\s*\w+)\s*,?\s*\(?\s*[a-z_]\w*\s*\)", 0.5,
          "printf with a variable format", C),
        S(r"(?<![.\w])printf\s*\(\s*[a-z_]\w*\s*\)", 0.6, "printf with a variable format", C),
        S(r"\b\w+\s*\[\s*\w+\s*\+\s*\d+\s*\]\s*=|\b\w+\s*\[\s*\w+\s*-\s*1\s*\]", 0.25, "index arithmetic", C),
        S(r"\bunsafe\s*\{", 0.35, "unsafe block", ("rust",)),
    ],
    "object-injection": [
        S(r"__proto__|constructor\s*\.\s*prototype|\[\s*['\"]constructor['\"]\s*\]", 0.45, "prototype keys", JS),
        S(r"\bfor\s*\(\s*(?:const|let|var)\s+\w+\s+(?:in|of\s+Object\.(?:keys|entries)\()\s*\w+", 0.35,
          "copies every key of an object", JS),
        S(r"\b\w+\s*\[\s*\w+\s*\]\s*=\s*\w+\s*\[\s*\w+\s*\]", 0.35, "assigns by a dynamic key", JS),
        S(r"\b\w+\[\s*(?:key|k|prop|part|segment|p|name|field)\s*\]\s*=", 0.35, "sets a property named by input", JS),
        S(r"\bObject\.assign\(\s*[^,]+,\s*req\.(?:body|query|params)|\{\s*\.\.\.req\.body\s*\}", 0.6,
          "copies the request body onto an object", JS),
        S(r"\b(?:_|lodash)\.(?:merge|mergeWith|defaultsDeep|set|setWith|zipObjectDeep)\s*\(|\$\.extend\(\s*true|"
          r"\bdeepmerge\b|\bdot-prop\b|\bset-value\b", 0.5, "deep merge or set-by-path", JS),
        S(r"\bsetattr\s*\(\s*\w+\s*,\s*\w+\s*,", 0.45, "setattr with a dynamic name", PY),
        S(r"\.__dict__\.update\s*\(|\*\*request\.(?:json|form|data|get_json\(\))|\*\*(?:data|payload|body|params)\b",
          0.5, "object fields set from request data", PY),
        S(r"\bparams\.permit!|\.(?:update|update_attributes|assign_attributes|new|create)\(\s*params\[", 0.6,
          "model updated from all params", RB),
        S(r"->(?:fill|update|forceFill)\(\s*\$request->all\(\)|\$guarded\s*=\s*\[\s*\]|::create\(\s*\$request->all\(",
          0.6, "model filled from the whole request", PHP),
        S(r"\bBeanUtils\.(?:populate|copyProperties)\s*\(|@ModelAttribute\b", 0.4, "binding request fields", JAVA),
        S(r"\bTryUpdateModel(?:Async)?\s*\(|\[Bind\]", 0.4, "binding request fields", CS),
    ],
    "access-control": [
        S(r"verify_signature['\"]?\s*:\s*False|\balgorithms\s*=\s*\[[^\]]*['\"]none['\"]|\bverify\s*=\s*False\s*\)"
          r"[^\n]*jwt|\bjwt\.decode\([^)]*verify\s*=\s*False", 0.85, "JWT signature not verified"),
        S(r"\bjwt\.decode\s*\(", 0.5, "jwt.decode does not verify the signature", JS),
        S(r"ignoreExpiration\s*:\s*true|algorithms\s*:\s*\[[^\]]*['\"]none['\"]|\balg\b['\"]?\s*:\s*['\"]none['\"]",
          0.8, "JWT checks weakened"),
        S(r"@csrf_exempt|\bcsrf\s*=\s*False|WTF_CSRF_ENABLED\s*=\s*False|\.csrf\(\)\.disable\(\)|"
          r"csrf\s*\(\s*\w*\s*->\s*\w*\.disable\(\)|skip_before_action\s+:verify_authenticity_token|"
          r"\[IgnoreAntiforgeryToken\]|protect_from_forgery\s+with:\s*:null_session", 0.75, "CSRF protection off"),
        S(r"\.permitAll\(\)|\[AllowAnonymous\]|skip_before_action\s+:authenticate", 0.45, "endpoint opened to everyone"),
        S(r"(?i)(?:request\.(?:args|form|json|cookies|headers|GET|POST|get_json\(\))|req\.(?:query|body|params|cookies|"
          r"headers)|\$_(?:GET|POST|COOKIE|REQUEST)|params\[)[^\n]{0,40}(?:is_?admin|role|admin|user_?id|userid|"
          r"account_?id|owner|permission|tenant)", 0.55, "identity or role taken from the request"),
        S(r"\.(?:findById|findByPk|findOne|get|getById|find)\(\s*(?:req\.params|req\.query|request\.args|"
          r"request\.GET|params\[:id\]|\$_GET|\$id\b|id\b)", 0.3, "record fetched by an id from the request"),
        S(r"(?i)\bpassword\b\s*(?:==|===)\s*\w+|\b\w*password\w*\.equals\(", 0.45,
          "password compared directly (no hashing, timing leak)"),
        S(r"\bsession\[['\"]\w+['\"]\]\s*=\s*request\.|\breq\.session\.\w+\s*=\s*req\.(?:body|query)", 0.45,
          "session field set from the request"),
        S(r"@(?:app|router|bp|blueprint)\.(?:route|get|post|put|delete|patch)\(", 0.2, "HTTP handler (check its "
          r"authentication)", PY),
        S(r"\b(?:app|router)\.(?:get|post|put|delete|patch)\(\s*['\"][^'\"]*:\w+", 0.25,
          "handler with an id in the path (check ownership)", JS),
    ],
    "misconfiguration": [
        S(r"\b(?:debug|DEBUG)\s*[:=]\s*True\b|\.run\([^)]*debug\s*=\s*True|app\.debug\s*=\s*True", 0.7,
          "debug mode on", PY),
        S(r"(?i)Access-Control-Allow-Origin['\"]?\s*[:,]\s*['\"]\*|\borigin\s*:\s*(?:['\"]\*['\"]|true)\b|"
          r"\bCORS\(\s*app\s*\)|AllowAnyOrigin\(\)|allow_origins\s*=\s*\[\s*['\"]\*|CORS_ORIGIN_ALLOW_ALL\s*=\s*True|"
          r"AllowedOrigins\s*:\s*\[\]string\{\s*\"\*\"", 0.6, "CORS open to any origin"),
        S(r"(?i)(?:credentials\s*:\s*true|supports_credentials\s*=\s*True|AllowCredentials\(\)|"
          r"Access-Control-Allow-Credentials['\"]?\s*[:,]\s*['\"]?true)", 0.4, "CORS with credentials"),
        S(r"(?i)\bhttp_?only\s*[=:]\s*(?:False|false)\b|\bsecure\s*[=:]\s*(?:False|false)\b|"
          r"SESSION_COOKIE_(?:SECURE|HTTPONLY)\s*=\s*False|setHttpOnly\(\s*false|setSecure\(\s*false", 0.6,
          "cookie without Secure or HttpOnly"),
        S(r"ALLOWED_HOSTS\s*=\s*\[\s*['\"]\*['\"]", 0.6, "ALLOWED_HOSTS allows any host", PY),
        S(r"\bautoindex\s+on\b|Options\s+\+?Indexes|\bserveIndex\s*\(|directoryListing\s*\(\s*true", 0.6,
          "directory listing"),
        S(r"\bprivileged\s*:\s*true\b|^\s*USER\s+root\b|\bchmod\s+(?:-R\s+)?777\b|\b0o?777\b", 0.5,
          "too much privilege"),
        S(r"traceback\.format_exc\(\)|\.printStackTrace\(\)|\berr(?:or)?\.stack\b|"
          r"(?:jsonify|res\.(?:json|send)|return)[^\n]*\bstr\(\s*e\s*\)", 0.4, "error details returned to the client"),
        S(r"(?i)\bX-Frame-Options['\"]?\s*[:,]\s*['\"]?ALLOW|frameguard\s*:\s*false|contentSecurityPolicy\s*:\s*false|"
          r"helmet\(\s*\{[^}]*false", 0.45, "security headers turned off"),
        S(r"\bdisplay_errors\b[^\n]*(?:On|1|true)|\bini_set\(\s*['\"]display_errors['\"]\s*,\s*['\"]?1", 0.55,
          "PHP shows errors", PHP),
        S(r"\bapp\.UseDeveloperExceptionPage\(\)|<customErrors\s+mode=\"Off\"", 0.5, ".NET developer errors", CS),
        S(r"\bhost\s*=\s*['\"]0\.0\.0\.0['\"]|\blisten\(\s*['\"]0\.0\.0\.0", 0.2, "listens on every interface"),
    ],
    "open-redirect": [
        S(r"\bredirect\(\s*request\.(?:args|GET|POST|form|values|query_params)|\bredirect\(\s*req\.(?:query|body|params)"
          r"|\bres\.redirect\(\s*(?:\d+\s*,\s*)?req\.(?:query|body|params)|\bsendRedirect\(\s*request\.getParameter|"
          r"header\(\s*['\"]Location:\s*['\"]\s*\.\s*\$_(?:GET|POST|REQUEST)|\bredirect_to\s+params\[|"
          r"\bRedirect\(\s*(?:returnUrl|redirectUrl|url)\s*\)|http\.Redirect\([^,]+,[^,]+,\s*r\.URL\.Query\(\)", 0.8,
          "redirect to a URL from the request"),
        S(r"\b(?:res\.)?redirect\(\s*(?:next|url|target|return_?url|returnTo|redirect_?(?:url|uri|to)|dest|"
          r"continue_?url|callback)\b", 0.5, "redirect to a variable URL"),
        S(r"(?i)\b(?:next|return_?url|returnTo|redirect_?(?:uri|url|to)|continue|dest)\w*\s*=\s*(?:request|req|params|"
          r"\$_GET|\$_REQUEST|r\.URL\.Query)", 0.45, "redirect target read from the request"),
    ],
}

MITIGATIONS: dict[str, list[Signal]] = {
    "credentials": [
        S(r"\bos\.environ\b|\bgetenv\s*\(|\bprocess\.env\b|System\.getenv|os\.Getenv|\bENV\[|Environment\."
          r"GetEnvironmentVariable|secretsmanager|SecretClient|vault", 0.4, "reads secrets from the environment"),
    ],
    "sql-injection": [
        S(r"\.execute(?:many)?\(\s*['\"][^'\"]*['\"]\s*,\s*[\(\[\{]|\.execute\(\s*\w+\s*,\s*[\(\[\{\w]", 0.5,
          "bound parameters"),
        S(r"\bprepareStatement\b|\bPreparedStatement\b|\bsqlite3_(?:prepare\w*|bind_\w+)\b|\bbindParam\b|\bbindValue\b|"
          r"\bAddWithValue\b|Parameters\.Add|\bsetString\s*\(|\$\d\b|\?\s*['\"]?\s*,\s*\[", 0.5,
          "prepared statement"),
    ],
    "command-injection": [
        S(r"\bshlex\.quote\b|shell\s*=\s*False|\bexecFile(?:Sync)?\s*\(|\bescapeshellarg\b|\bShellwords\.escape\b|"
          r"\bexecv[pe]?\s*\(|\bspawn\(\s*['\"]\w+['\"]\s*,\s*\[|['\"]--['\"]", 0.5, "argument list or shell quoting"),
    ],
    "code-injection": [
        S(r"\bast\.literal_eval\b|\bJSON\.parse\b|\bjson\.loads\b|\bsimpleeval\b|\bsafe_eval\b", 0.4, "safe parser"),
    ],
    "path-traversal": [
        S(r"\brealpath\b|\babspath\b|\.resolve\(\)|\bnormpath\b|\bcommonpath\b|\bis_relative_to\b|\bsecure_filename\b|"
          r"\bgetCanonicalPath\b|\btoRealPath\b|\bfilepath\.(?:Rel|Clean)\b|\bstrings\.HasPrefix\b|\bpath\.resolve\b|"
          r"\bbasename\b|['\"]\.\.['\"]|\bstartsWith\s*\(|\bstartswith\s*\(|\bnormalize\(\)|\bfilepath\.IsLocal\b", 0.5,
          "resolves or restricts the path"),
    ],
    "deserialization": [
        S(r"\byaml\.safe_load\b|\bSafeLoader\b|\bjson\.loads?\b|\bJSON\.parse\b|\bValidatingObjectInputStream\b|"
          r"\bresolveClass\b|weights_only\s*=\s*True|allowed_classes|\bsafe_load\b|ObjectInputFilter", 0.5,
          "data-only format or class filter"),
    ],
    "xss": [
        S(r"\bescape(?:Html|HTML)?\s*\(|\bhtml\.escape\b|\bhtmlspecialchars\b|\bhtmlentities\b|\btextContent\b|"
          r"\bcreateTextNode\b|\bDOMPurify\b|\bsanitize\w*\s*\(|\bbleach\.\w+|\bmarkupsafe\.escape\b|\bencodeForHTML\b|"
          r"\bHtmlEncode\b|\"html/template\"|\bHTMLEscapeString\b|\bCGI\.escapeHTML\b|\bERB::Util\b|\bescape_javascript\b",
          0.6, "escapes output"),
    ],
    "insecure-transport": [],
    "weak-crypto": [
        S(r"\bsecrets\.\w+|\bSecureRandom\b|\bcrypto\.randomBytes\b|\brandomUUID\b|\bgetRandomValues\b|\bos\.urandom\b|"
          r"\"crypto/rand\"|\bRandomNumberGenerator\b|\brandom_bytes\b|\brandom_int\b|\bbcrypt\b|\bscrypt\b|"
          r"\bargon2\b|\bpbkdf2\b|\bPBKDF2\b|\bGCM\b|\bChaCha20", 0.45, "cryptographic generator or password hash"),
    ],
    "ssrf": [
        S(r"(?i)\ballow_?list\b|\bwhite_?list\b|\bALLOWED_(?:HOSTS|DOMAINS|URLS)\b|\bis_private\b|\bipaddress\b|"
          r"\bprivate_?ip\b|\bgetaddrinfo\b|\bisLoopback\b|\bblock_?list\b|\bhostname\s+(?:not\s+)?in\b", 0.5,
          "host allow-list or private-address check"),
    ],
    "xxe": [
        S(r"\bdefusedxml\b|disallow-doctype-decl|FEATURE_SECURE_PROCESSING|resolve_entities\s*=\s*False|"
          r"external-(?:general|parameter)-entities[^\n]*false|setExpandEntityReferences\(\s*false|"
          r"DtdProcessing\.Prohibit|ACCESS_EXTERNAL_(?:DTD|SCHEMA)|SUPPORT_DTD[^\n]*false|XML_PARSE_NONET", 0.6,
          "entities or DTDs turned off"),
    ],
    "memory-safety": [
        S(r"\bsnprintf\b|\bstrlcpy\b|\bstrlcat\b|\b__builtin_\w+_overflow\b|\bSIZE_MAX\b|\bcalloc\s*\(|\breallocarray\b",
          0.35, "bounded functions or overflow checks"),
        S(r"\bif\s*\([^)]*(?:>=|>|<|<=)\s*(?:sizeof|\w*(?:size|len|cap|max|count)\w*)", 0.35, "length checked"),
    ],
    "object-injection": [
        S(r"Object\.create\(\s*null\s*\)|\bhasOwnProperty\b|\bObject\.hasOwn\b|['\"]__proto__['\"]\s*(?:===|==|\))|"
          r"\bnew Map\(|\bObject\.freeze\b|\bALLOWED_\w+|\ballowed_fields\b|\.permit\(|\$fillable", 0.5,
          "blocks dangerous keys or uses an allow-list"),
    ],
    "access-control": [
        S(r"@login_required|@jwt_required|@permission_required|\brequireAuth\b|\bisAuthenticated\b|\bauthorize\b|"
          r"@PreAuthorize|@Secured|\[Authorize\]|before_action\s+:authenticate|\bcurrent_user\b|\bowner_?id\s*[!=]=|"
          r"\bhasPermission\b|\bcheck_permission\b|\bjwt\.verify\b|\bcompare_digest\b|\btimingSafeEqual\b", 0.4,
          "authentication or ownership check"),
    ],
    "misconfiguration": [
        S(r"\bos\.environ\.get\(\s*['\"](?:FLASK_)?DEBUG|process\.env\.NODE_ENV|if\s+__name__\s*==", 0.2,
          "setting depends on the environment"),
    ],
    "open-redirect": [
        S(r"\burl_has_allowed_host_and_scheme\b|\bis_safe_url\b|\burlparse\([^)]*\)\.netloc|\bstartsWith\(\s*['\"]/"
          r"['\"]\s*\)|\bstartswith\(\s*['\"]/['\"]\s*\)|\bALLOWED_REDIRECT|\ballow_?list\b|LocalRedirect|"
          r"Url\.IsLocalUrl", 0.5, "target checked"),
    ],
}

DETECTOR_VERSION = hashlib.sha256(repr((SIGNALS, MITIGATIONS)).encode()).hexdigest()[:12]


def _required(items) -> set[str] | None:
    """Strings of which every match must contain at least one, read from the parsed pattern; None if there are none.

    Used as a prefilter: a plain substring test is far cheaper than running a regex with alternations at every
    position, and most patterns cannot match most code.
    """
    from re import _constants as c  # noqa: PLC0415 - the parser's own opcodes

    candidates: list[set[str] | None] = []
    run: list[str] = []

    def close() -> None:
        if run:
            candidates.append({"".join(run)})
            run.clear()

    for op, value in items:
        if op is c.LITERAL:
            run.append(chr(value))
            continue
        close()
        if op is c.SUBPATTERN:
            candidates.append(_required(value[-1]))
        elif op is c.BRANCH:
            options = [_required(branch) for branch in value[1]]
            candidates.append(None if any(o is None for o in options) else set().union(*options))
        elif op in (c.MAX_REPEAT, c.MIN_REPEAT, getattr(c, "POSSESSIVE_REPEAT", None)) and value[0] >= 1:
            candidates.append(_required(value[2]))
    close()
    usable = [found for found in candidates if found and min(map(len, found)) >= 3]
    if not usable:
        return None
    return max(usable, key=lambda found: (min(map(len, found)), -len(found)))


def _anchors(signal: Signal) -> tuple[tuple[str, ...], bool] | None:
    """(substrings, case-insensitive) for a signal's prefilter, or None to always run the regex."""
    try:
        from re import _parser  # noqa: PLC0415
        parsed = _parser.parse(signal.pattern, signal.flags)
        found = _required(list(parsed))
        insensitive = bool(parsed.state.flags & re.IGNORECASE)
    except Exception:  # noqa: BLE001 - the prefilter is only an optimisation; without it the regex still runs
        return None
    if not found:
        return None
    return tuple(sorted(s.lower() for s in found) if insensitive else sorted(found)), insensitive


class _Compiled:
    def __init__(self) -> None:
        self.signals = {cid: [(s, s.compiled(), _anchors(s)) for s in signals] for cid, signals in SIGNALS.items()}
        self.mitigations = {cid: [(s, s.compiled(), _anchors(s)) for s in signals]
                            for cid, signals in MITIGATIONS.items()}


_COMPILED = _Compiled()


def _may_match(anchors: tuple[tuple[str, ...], bool] | None, code: str, lowered: str) -> bool:
    if anchors is None:
        return True
    words, insensitive = anchors
    text = lowered if insensitive else code
    return any(word in text for word in words)


def _line_of(code: str, starts: list[int], offset: int) -> int:
    """1-based line number of a character offset, by binary search over line starts."""
    low, high = 0, len(starts) - 1
    while low < high:
        middle = (low + high + 1) // 2
        if starts[middle] <= offset:
            low = middle
        else:
            high = middle - 1
    return low + 1


def _wanted(signal: Signal, language: str) -> bool:
    return not signal.languages or language in signal.languages


def scan(code: str, language: str, categories: list[str] | None = None) -> dict:
    """Run every applicable tier-1 monitor on one piece of code.

    Returns {"scores": {category: score}, "hits": {category: [evidence]}, "mitigations": {category: [notes]},
    "micros": time taken in microseconds}.
    """
    started = time.perf_counter()
    lowered = code.lower()
    starts: list[int] | None = None  # line starts, only worked out once something matches
    lines = code.split("\n")
    scores: dict[str, float] = {}
    hits: dict[str, list[dict]] = {}
    mitigations: dict[str, list[str]] = {}
    for category in categories or [c.id for c in CATEGORIES]:
        if not applies(category, language):
            continue
        evidence: list[dict] = []
        miss_product = 1.0
        for signal, regex, anchors in _COMPILED.signals.get(category, []):
            if not _wanted(signal, language) or not _may_match(anchors, code, lowered):
                continue
            if starts is None:
                starts = [0] + [i + 1 for i, ch in enumerate(code) if ch == "\n"]
            found = None
            for match in regex.finditer(code):
                weight = signal.weight
                if signal.placeholder_check and PLACEHOLDER.search(match.group(0)):
                    weight *= 0.4
                line = _line_of(code, starts, match.start())
                evidence.append({"line": line, "text": lines[line - 1].strip()[:200], "note": signal.note,
                                 "weight": round(weight, 3)})
                found = max(found or 0.0, weight)
                if len(evidence) > 40:
                    break
            if found is not None:
                miss_product *= 1 - found  # one signal counts once, at its strongest match
        signal_score = 1 - miss_product
        mitigation_product = 1.0
        notes = []
        if signal_score == 0:  # nothing to damp
            scores[category] = 0.0
            continue
        for signal, regex, anchors in _COMPILED.mitigations.get(category, []):
            if _wanted(signal, language) and _may_match(anchors, code, lowered) and regex.search(code):
                mitigation_product *= 1 - signal.weight
                notes.append(signal.note)
        score = signal_score * (1 - 0.5 * (1 - mitigation_product))
        scores[category] = round(score, 4)
        if evidence:
            evidence.sort(key=lambda e: (-e["weight"], e["line"]))
            hits[category] = evidence[:12]
        if notes and signal_score > 0:
            mitigations[category] = notes
    return {"scores": scores, "hits": hits, "mitigations": mitigations,
            "micros": round((time.perf_counter() - started) * 1e6, 1)}


def describe() -> dict[str, dict]:
    """The monitors themselves, for the catalog page."""
    def show(signal: Signal) -> dict:
        return {"pattern": signal.pattern, "weight": signal.weight, "note": signal.note,
                "languages": list(signal.languages)}
    return {category.id: {"signals": [show(s) for s in SIGNALS.get(category.id, [])],
                          "mitigations": [show(s) for s in MITIGATIONS.get(category.id, [])]}
            for category in CATEGORIES if category.id in BY_ID}
