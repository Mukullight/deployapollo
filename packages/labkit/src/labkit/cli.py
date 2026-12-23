"""labkit: the command line for the experiment platform.

labkit projects                         list projects and their adapters
labkit launch monitor-lab --config c.json --set recipe.epochs=2
labkit reconcile [--loop 300]           advance queued and running runs (what the scheduler calls)
labkit harvest RUN_ID [--from DIR]      harvest one run now (e.g. after a crashed harvest)
labkit approve RUN_ID --reason "..."    publish a run a gate rejected
labkit backfill monitor-lab|all         import runs made before the platform existed
labkit status [--project P]             the registry
labkit contracts [--check]              export JSON Schemas for the dashboards (CI runs --check)
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from pathlib import Path
from typing import Any

from .config import Settings
from .contracts import PublishedRun, ResultsIndex
from .manifest import RunState
from .projects import build, load_adapter, load_projects


def _set(config: dict[str, Any], assignment: str) -> None:
    key, _, raw = assignment.partition("=")
    try:
        value: Any = json.loads(raw)
    except json.JSONDecodeError:
        value = raw
    node = config
    *parents, leaf = key.split(".")
    for part in parents:
        node = node.setdefault(part, {})
    node[leaf] = value


def export_contracts(settings: Settings, check: bool) -> int:
    folder = settings.repo_root / "contracts"
    folder.mkdir(exist_ok=True)
    schemas: dict[str, dict[str, Any]] = {
        "published-run": PublishedRun.model_json_schema(),
        "results-index": ResultsIndex.model_json_schema(),
    }
    for project in load_projects(settings).values():
        schemas[f"{project.id}.payload"] = load_adapter(project).payload_model.model_json_schema()
    stale = []
    for name, schema in schemas.items():
        path = folder / f"{name}.schema.json"
        text = json.dumps(schema, indent=2, sort_keys=True) + "\n"
        if check:
            if not path.exists() or path.read_text() != text:
                stale.append(path.name)
        else:
            path.write_text(text)
    if stale:
        print(f"Contracts are out of date: {', '.join(stale)}. Run `labkit contracts` and commit.", file=sys.stderr)
        return 1
    print(f"{len(schemas)} contracts {'up to date' if check else 'written'} in {folder}")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="labkit", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("-v", "--verbose", action="store_true")
    parser.add_argument("--no-commit", action="store_true", help="write results/ in place instead of committing")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("projects")
    launch = sub.add_parser("launch")
    launch.add_argument("project")
    launch.add_argument("--config", type=Path)
    launch.add_argument("--set", action="append", default=[], metavar="KEY=VALUE")
    reconcile = sub.add_parser("reconcile")
    reconcile.add_argument("--loop", type=int, metavar="SECONDS")
    harvest = sub.add_parser("harvest")
    harvest.add_argument("run_id")
    harvest.add_argument("--from", dest="source", type=Path)
    approve = sub.add_parser("approve")
    approve.add_argument("run_id")
    approve.add_argument("--reason", required=True)
    backfill = sub.add_parser("backfill")
    backfill.add_argument("project")
    republish = sub.add_parser("republish", help="re-harvest published runs with the current adapter")
    republish.add_argument("project")
    republish.add_argument(
        "--run", dest="run_ids", action="append", metavar="RUN_ID", help="default: every published run"
    )
    republish.add_argument("--reason", required=True)
    archive = sub.add_parser("archive", help="download runs' outputs into the local archive folder")
    archive.add_argument("run_ids", nargs="*", metavar="RUN_ID")
    archive.add_argument("--all", action="store_true", help="every run the registry knows")
    status = sub.add_parser("status")
    status.add_argument("--project")
    contracts = sub.add_parser("contracts")
    contracts.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s"
    )
    settings = Settings.from_env()

    if args.command == "projects":
        for project in load_projects(settings).values():
            where = project.path.relative_to(settings.repo_root)
            print(f"{project.id:<20} {project.title:<22} {where}  ({project.adapter})")
        return 0
    if args.command == "contracts":
        return export_contracts(settings, args.check)

    only = [args.project] if getattr(args, "project", None) not in (None, "all") else None
    orchestrator = build(settings, only=only, commit=not args.no_commit)

    if args.command == "launch":
        config: dict[str, Any] = json.loads(args.config.read_text()) if args.config else {}
        for assignment in args.set:
            _set(config, assignment)
        manifest = orchestrator.launch(args.project, config)
        print(manifest.run_id)
        return 0
    if args.command == "reconcile":
        while True:
            for run_id, outcome in orchestrator.reconcile().items():
                print(f"{run_id}: {outcome}")
            if not args.loop:
                return 0
            time.sleep(args.loop)
    if args.command == "harvest":
        print(orchestrator.harvest(args.run_id, output_dir=args.source).value)
        return 0
    if args.command == "approve":
        orchestrator.approve(args.run_id, args.reason)
        return 0
    if args.command == "backfill":
        targets = list(orchestrator.adapters) if args.project == "all" else [args.project]
        for project in targets:
            for run_id, outcome in orchestrator.backfill(project).items():
                print(f"{project}  {run_id}: {outcome}")
        return 0
    if args.command == "republish":
        published = orchestrator.registry.list(project=args.project, states={RunState.PUBLISHED})
        for run_id in args.run_ids or [row.run_id for row in published]:
            orchestrator.republish(run_id, args.reason)
            print(f"{run_id}: republished")
        return 0
    if args.command == "archive":
        targets = [row.run_id for row in orchestrator.registry.list()] if args.all else args.run_ids
        failed = 0
        for run_id in targets:
            try:
                print(f"{run_id}: {orchestrator.archive_run(run_id)}")
            except Exception as error:
                failed += 1
                print(f"{run_id}: not archived ({error})")
        return 1 if failed else 0
    if args.command == "status":
        for row in orchestrator.registry.list(project=args.project):
            print(f"{row.run_id:<45} {row.state:<11} {row.updated_at:%Y-%m-%d %H:%M}  {row.message[:70]}")
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
