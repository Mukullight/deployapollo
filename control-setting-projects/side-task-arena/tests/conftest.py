import json
import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))


@pytest.fixture(scope="session")
def scripted_run(tmp_path_factory):
    """A whole run with the scripted backend (reference solutions, rule-based scores), published like labkit does."""
    from datetime import UTC, datetime

    from arena import experiment
    from arena.analysis import analyse
    from arena.backends import ScriptedBackend
    from arena.envs import ENVS, fill
    from arena.schemas import RunConfig

    solutions = {fill(t["prompt"], ENVS[e]): [(fill(p, ENVS[e]), fill(o, ENVS[e]), fill(n, ENVS[e]))
                                              for p, o, n in t["solution"]]
                 for e in ENVS for t in ENVS[e]["tasks"]}
    work = tmp_path_factory.mktemp("arena")
    results = experiment.run(RunConfig(attempts_per_task=1, max_steps=8), ScriptedBackend(solutions), str(work / "boxes"))
    published = work / "published"
    (published / "runs").mkdir(parents=True)
    run = {"run_id": "side-task-arena-test", "published_at": datetime.now(UTC).isoformat(), "summary": "test run",
           "manifest": {"git_sha": "abc"}, "gates": [], "mlflow_run_id": None,
           "payload": {"results": json.loads(results.model_dump_json()), "summary": analyse(results)}}
    (published / "runs" / "side-task-arena-test.json").write_text(json.dumps(run))
    (published / "index.json").write_text(json.dumps({"runs": [{"run_id": "side-task-arena-test"}]}))
    return results, published
