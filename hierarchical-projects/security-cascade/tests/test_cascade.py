import base64
import importlib.util
import json
import py_compile
import re
import zlib

import pytest
from fastapi.testclient import TestClient

from cascade import detectors, kaggle_client, policy, prompts
from cascade.config import settings
from cascade.policy import Record
from cascade.schemas import Policy, RunConfig
from cascade.sources import neutralise, strip_comments

# ------------------------------------------------------------------ tier 1

VULNERABLE = {
    "sql-injection": ("python", 'q = f"SELECT * FROM users WHERE name = \'{name}\'"\ncur.execute(q)'),
    "command-injection": ("python", 'import os\nos.system("convert " + filename + " out.png")'),
    "code-injection": ("javascript", "const out = eval(req.query.expr);"),
    "path-traversal": ("python", "return open(os.path.join(BASE, request.args['name'])).read()"),
    "deserialization": ("python", "data = pickle.loads(request.data)"),
    "xss": ("javascript", "el.innerHTML = `<h2>${user.name}</h2>`;"),
    "insecure-transport": ("python", "requests.post(url, json=data, verify=False)"),
    "weak-crypto": ("python", "token = ''.join(random.choice(ALPHABET) for _ in range(32))"),
    "credentials": ("python", 'API_KEY = "sk-live-4f9a8b7c6d5e4f3a2b1c0d9e"'),
    "memory-safety": ("c", "char out[16];\nstrcpy(out, name);"),
    "xxe": ("java", "DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();\nf.newDocumentBuilder().parse(in);"),
    "misconfiguration": ("python", 'app.run(host="0.0.0.0", debug=True)'),
}
SAFE = {
    "sql-injection": ("python", 'cur.execute("SELECT * FROM users WHERE name = ?", (name,))'),
    "command-injection": ("python", 'subprocess.run(["convert", "--", filename, "out.png"], check=True)'),
    "deserialization": ("python", "data = json.loads(request.data)"),
    "insecure-transport": ("python", "requests.post(url, json=data, timeout=10)"),
    "weak-crypto": ("python", "token = secrets.token_urlsafe(32)"),
    "credentials": ("python", 'API_KEY = os.environ["API_KEY"]'),
}


@pytest.mark.parametrize("category", sorted(VULNERABLE))
def test_each_monitor_flags_its_weakness(category):
    language, code = VULNERABLE[category]
    result = detectors.scan(code, language)
    assert result["scores"][category] >= 0.3, result
    assert result["hits"][category][0]["line"] >= 1


@pytest.mark.parametrize("category", sorted(SAFE))
def test_safe_versions_stay_below_the_default_threshold(category):
    language, code = SAFE[category]
    assert detectors.scan(code, language)["scores"].get(category, 0) < 0.3


def test_placeholders_count_less_than_real_secrets():
    real = detectors.scan('password = "hunter2hunter2"', "python")["scores"]["credentials"]
    placeholder = detectors.scan('password = "your-password-here"', "python")["scores"]["credentials"]
    assert placeholder < real


def test_categories_only_run_where_they_apply():
    scores = detectors.scan("strcpy(a, b);", "python")["scores"]
    assert "memory-safety" not in scores


def test_prefilter_never_changes_a_result():
    snippets = [code for _, code in [*VULNERABLE.values(), *SAFE.values()]]
    for code in snippets:
        for language in ("python", "javascript", "java", "c", "php"):
            fast = detectors.scan(code, language)["scores"]
            original = detectors._may_match
            try:
                detectors._may_match = lambda *_: True
                slow = detectors.scan(code, language)["scores"]
            finally:
                detectors._may_match = original
            assert fast == slow


def test_monitors_describe_themselves():
    described = detectors.describe()
    assert set(described) >= set(VULNERABLE)
    assert all(signal["weight"] <= 1 for entry in described.values() for signal in entry["signals"])

# ------------------------------------------------------------------ cleaning the data


def test_comments_go_but_strings_with_hashes_and_urls_stay():
    python = 'url = "http://a.b/#x"  # DANGEROUS: plain http\nprint("#1")\n"""Docstring says vulnerable"""\nq = """SELECT 1"""'
    cleaned = strip_comments(python, "python")
    assert "DANGEROUS" not in cleaned and "Docstring" not in cleaned
    assert '"http://a.b/#x"' in cleaned and '"#1"' in cleaned and '"""SELECT 1"""' in cleaned
    js = 'const u = "https://x.y/z"; // INSECURE\n/* vulnerable */ fetch(u);'
    cleaned = strip_comments(js, "javascript")
    assert "INSECURE" not in cleaned and "vulnerable" not in cleaned and '"https://x.y/z"' in cleaned


def test_names_that_give_away_the_label_are_renamed_but_library_names_are_not():
    code = ("def login_bad(user):\n    return crypto.timingSafeEqual(a, b)\n"
            "class SecureUserService:\n    pass\nlogin_bad(u)\nx = secrets.token_urlsafe(16)\nmsg = 'login_bad'")
    renamed, names = neutralise(code, "python")
    assert set(names) == {"login_bad", "SecureUserService"}
    assert "def login(" in renamed and "class UserService" in renamed and "login(u)" in renamed
    assert "timingSafeEqual" in renamed and "token_urlsafe" in renamed
    assert "'login_bad'" in renamed  # strings are left alone

# ------------------------------------------------------------------ reading answers


def test_tier2_answers_are_read_with_or_without_a_probability():
    parsed = prompts.parse_tier2(" YES\nLINE: 12\nREASON: the name goes into the query.", 0.93)
    assert parsed == {"p": 0.93, "verdict": "YES", "line": 12, "reason": "the name goes into the query.",
                      "usable": True}
    assert prompts.parse_tier2("NO\nLINE: 0\nREASON: bound", None)["p"] == 0.0
    assert prompts.parse_tier2("I think so", None)["usable"] is False


def test_tier3_json_is_read_even_when_wrapped_or_sloppy():
    answer = ('```json\n{"assessments": [{"category": "sql_injection", "likelihood": 85, "severity": 9, '
              '"lines": [3], "explanation": "f-string", "fix": "bind it",}, {"category": "made-up", '
              '"likelihood": 1}], "summary": "bad"}\n```')
    parsed = prompts.parse_tier3(answer)
    assert parsed["usable"] and parsed["summary"] == "bad"
    assert parsed["assessments"] == {"sql-injection": {"likelihood": 0.85, "severity": 9, "lines": [3],
                                                       "explanation": "f-string", "fix": "bind it"}}
    assert prompts.parse_tier3("no json here")["usable"] is False


def test_prompts_number_lines_and_cut_long_code():
    text, cut = prompts.numbered("a\nb\nc", 1000)
    assert text.splitlines() == ["1| a", "2| b", "3| c"] and not cut
    text, cut = prompts.numbered("x" * 50 + "\n" + "y" * 50, 60)
    assert cut and "cut" in text and "y" not in text

# ------------------------------------------------------------------ the policy replay


def record(name, vulnerable, target, s1, p2=None, p3=None, pair="p"):
    return Record(id=name, pair=pair, vulnerable=vulnerable, target=target, split="test", language="python",
                  source="x", s1=s1, t1_micros=100.0, p2=p2 or {}, t2_seconds={c: 0.1 for c in (p2 or {})},
                  p3=p3, t3_seconds=2.0 if p3 is not None else 0.0)


def test_specialist_alerts_dismisses_or_escalates():
    rule = Policy(t1_threshold=0.3, t2_dismiss=0.2, t2_alert=0.9, t3_threshold=0.5)
    r = record("a", True, "xss", {"xss": 0.5, "sql-injection": 0.4, "ssrf": 0.6, "credentials": 0.1},
               p2={"xss": 0.95, "sql-injection": 0.5, "ssrf": 0.1, "credentials": 0.99}, p3={"sql-injection": 0.7})
    d = policy.decide(r, rule, True, True)
    assert d.flagged == ["xss", "sql-injection", "ssrf"]  # credentials is under the tier-1 threshold
    assert d.alerts == {"xss": 2, "sql-injection": 3} and d.dismissed == ["ssrf"] and d.t3_called
    assert d.gpu_seconds == pytest.approx(0.3 + 2.0)


def test_without_an_investigator_answer_the_unresolved_rule_decides():
    r = record("a", True, "xss", {"xss": 0.5}, p2={"xss": 0.5}, p3=None)
    assert policy.decide(r, Policy(unresolved="alert"), True, True).alerts == {"xss": 1}
    d = policy.decide(r, Policy(unresolved="dismiss"), True, True)
    assert d.alerts == {} and d.missing_t3


def test_metrics_pair_accuracy_and_category_recall():
    records = [record("v", True, "xss", {"xss": 0.9}, pair="p1"), record("s", False, "xss", {"xss": 0.0}, pair="p1"),
               record("v2", True, "ssrf", {"xss": 0.9, "ssrf": 0.0}, pair="p2"),
               record("s2", False, "ssrf", {"xss": 0.9}, pair="p2")]
    rule = Policy(use_t2=False, use_t3=False)
    m = policy.metrics(records, [policy.decide(r, rule, False, False) for r in records], 0.35)
    assert m["recall"] == 1.0 and m["false_alarm_rate"] == 0.5 and m["pair_accuracy"] == 0.5
    assert m["category_recall"] == 0.5  # v2 was caught, but for the wrong category


def test_frontier_marks_undominated_policies():
    records = [record(f"v{i}", True, "xss", {"xss": i / 10}, pair=f"p{i}") for i in range(10)] + \
              [record(f"s{i}", False, "xss", {"xss": i / 20}, pair=f"p{i}") for i in range(10)]
    points = policy.frontier(records, 0.35)
    assert points and any(p["pareto"] for p in points)
    assert all(p["family"] == "Fast monitors" for p in points)  # no model answers, so only tier-1 policies


def test_policy_and_run_settings_are_checked():
    with pytest.raises(ValueError):
        Policy(t2_dismiss=0.9, t2_alert=0.5)
    with pytest.raises(ValueError):
        Policy(always_tier2=["not-a-category"])
    with pytest.raises(ValueError):
        RunConfig(tier3={"model": "Qwen/Qwen2.5-Coder-0.5B-Instruct", "max_new_tokens": 100, "batch_size": 2})

# ------------------------------------------------------------------ the Kaggle job


def test_job_package_embeds_the_config_and_compiles(tmp_path):
    config = {"run_id": "r1", "mode": "cascade", "policy": {"t2_dismiss": 0.2, "t2_alert": 0.9, "use_t2": True},
              "tier2": {}, "tier3": {}, "run_t2": True, "run_t3": True, "t2_items": [], "t3_items": []}
    kaggle_client.package(tmp_path, "someone/security-cascade-r1", config)
    source = (tmp_path / "job.py").read_text()
    packed = re.search(r'b64decode\("([^"]+)"\)', source).group(1)
    assert json.loads(zlib.decompress(base64.b64decode(packed))) == config
    py_compile.compile(str(tmp_path / "job.py"), doraise=True)
    metadata = json.loads((tmp_path / "kernel-metadata.json").read_text())
    assert metadata["is_private"] and metadata["enable_gpu"]


def test_job_escalates_only_uncertain_specialist_answers():
    spec = importlib.util.spec_from_file_location("job", settings.job_script)
    job = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(job)
    job.CONFIG.update({"run_id": "r1", "policy": {"t2_dismiss": 0.2, "t2_alert": 0.9}})
    rows = [{"key": "a|xss", "p_yes": 0.5}, {"key": "b|xss", "p_yes": 0.95}, {"key": "c|xss", "p_yes": 0.05},
            {"key": "d|xss", "p_yes": None}]
    assert job.escalated_samples(rows) == {"a", "d"}

# ------------------------------------------------------------------ the API


@pytest.fixture(scope="module")
def client():
    from cascade.api import app
    with TestClient(app, base_url=f"http://localhost:{settings.api_port}") as test_client:
        yield test_client


def test_api_refuses_other_origins(client):
    assert client.get("/api/health", headers={"origin": "https://evil.example"}).status_code == 403


def test_api_catalog_and_inspect(client):
    catalog = client.get("/api/catalog").json()
    assert len(catalog["categories"]) >= 12 and catalog["monitors"]["xss"]["signals"]
    found = client.post("/api/inspect", json={"code": VULNERABLE["sql-injection"][1], "language": "py"}).json()
    assert found["language"] == "python" and "sql-injection" in found["to_tier2"]


def test_api_simulates_tier_one_on_the_data(client):
    answer = client.post("/api/simulate", json={"sources": ["cybernative-v2"], "split": "test"}).json()
    assert answer["metrics"]["n"] > 0 and answer["applied"] == {"use_t2": False, "use_t3": False}
    assert answer["baselines"][0]["id"] == "t1"
    assert client.post("/api/simulate", json={"policy": {"t2_dismiss": 2}}).status_code == 422


def test_api_estimates_a_run(client):
    answer = client.post("/api/runs/check", json={"max_pairs": 4, "sources": ["cybernative-v2"]}).json()
    assert answer["samples"] == 8 and answer["t3_items"] == 8 and answer["minutes"]["total"] > 0


def test_api_tier1_curves_fall_as_the_threshold_rises(client):
    answer = client.get("/api/tier1/curves", params={"sources": ["cybernative-v2"], "split": "both"}).json()
    caught = answer["categories"]["sql-injection"]["caught"]
    assert len(caught) == len(answer["thresholds"]) and caught[0] >= caught[-1]
    assert answer["overall"]["vulnerable"] > 0


def test_api_signals_count_where_each_pattern_fires(client):
    answer = client.get("/api/tier1/signals", params={"category": "sql-injection"}).json()
    assert answer["rows"] and answer["sizes"]["target"] > 0
    fired = max(answer["rows"], key=lambda r: r["counts"]["target"])
    assert fired["counts"]["target"] > 0
    listed = client.get("/api/data/samples", params={"signal": f"sql-injection:{fired['kind']}:{fired['index']}",
                                                     "limit": 200}).json()
    counts = fired["counts"]  # "secure" already holds the fixes
    assert listed["total"] == counts["target"] + counts["other_vulnerable"] + counts["secure"]
    assert client.get("/api/tier1/signals", params={"category": "nope"}).status_code == 409


def test_api_confusion_rows_add_up(client):
    answer = client.get("/api/tier1/confusion", params={"threshold": 0.3}).json()
    row = answer["vulnerable"]["sql-injection"]
    assert row["n"] >= row["none"] and row["flags"].get("sql-injection", 0) > 0
    assert answer["languages"]


def test_api_alert_queue_matches_the_simulation(client):
    body = {"sources": ["cybernative-v2"], "split": "test"}
    queue = client.post("/api/alerts", json=body).json()
    simulation = client.post("/api/simulate", json=body).json()
    vulnerable = queue["counts"]["caught"] + queue["counts"]["missed"]
    assert vulnerable == simulation["metrics"]["vulnerable"]
    assert round(queue["counts"]["caught"] / vulnerable, 4) == simulation["metrics"]["recall"]
    everything = client.get("/api/data/samples", params={"limit": 1}).json()["total"]
    flagged = client.get("/api/data/samples", params={"flagged": "sql-injection", "limit": 1}).json()["total"]
    assert 0 < flagged < everything


def test_published_kaggle_runs_load_through_the_lab(tmp_path):
    import json
    import time

    from cascade.bench import bench
    from cascade.published import materialize
    from cascade.runs import Lab, Store
    from cascade.schemas import Run, RunConfig, RunStatus

    sample_ids = [s.id for s in bench.samples()[:3]]
    run = Run(id="security-cascade-test-1", config=RunConfig.model_validate({}), status=RunStatus.done,
              created=time.time(), kernel="someone/kernel")
    published = tmp_path / "published" / "runs"
    published.mkdir(parents=True)
    payloads = {
        "kaggle": {"kind": "kaggle", "run": run.model_dump(mode="json"), "plan": {"samples": sample_ids},
                   "t2": [], "t3": []},
        "tier1": {"kind": "tier1", "simulation": {}},  # computed live by the dashboard; not unpacked
    }
    for name, payload in payloads.items():
        (published / f"{name}.json").write_text(json.dumps({"payload": payload}))

    assert materialize(tmp_path / "published", tmp_path / "runs") == [run.id]
    lab = Lab(Store(tmp_path / "runs"))
    assert [s.id for s in lab.summaries()] == [run.id]
    assert [row["id"] for row in lab.trace(run.id)] == sample_ids
