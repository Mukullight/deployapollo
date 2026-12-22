"""The run registry: one row per run and an append-only log of its state changes (PostgreSQL; SQLite in tests).

State changes are compare-and-set on the current state, so two reconcilers racing on one run cannot both move it,
and replaying a step that already happened is a no-op rather than an error.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, create_engine, event, select, update
from sqlalchemy.engine import CursorResult, Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from .manifest import ACTIVE, TRANSITIONS, RunManifest, RunState


class Base(DeclarativeBase):
    pass


class RunRow(Base):
    __tablename__ = "runs"

    run_id: Mapped[str] = mapped_column(String(120), primary_key=True)
    project: Mapped[str] = mapped_column(String(60), index=True)
    state: Mapped[str] = mapped_column(String(20), index=True)
    manifest: Mapped[dict[str, Any]] = mapped_column(JSON)
    kaggle_kernel: Mapped[str | None] = mapped_column(String(200))
    kaggle_version: Mapped[str | None] = mapped_column(String(20))
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    message: Mapped[str] = mapped_column(Text, default="")
    metrics: Mapped[dict[str, float] | None] = mapped_column(JSON)
    gates: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    mlflow_run_id: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class EventRow(Base):
    __tablename__ = "run_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    run_id: Mapped[str] = mapped_column(ForeignKey("runs.run_id"), index=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    from_state: Mapped[str | None] = mapped_column(String(20))
    to_state: Mapped[str] = mapped_column(String(20))
    message: Mapped[str] = mapped_column(Text, default="")


class TransitionError(RuntimeError):
    pass


def _sqlite_foreign_keys(connection: Any, _record: Any) -> None:
    connection.execute("PRAGMA foreign_keys=ON")


def _now() -> datetime:
    return datetime.now(UTC)


class Registry:
    def __init__(self, url_or_engine: str | Engine):
        self.engine = create_engine(url_or_engine, future=True) if isinstance(url_or_engine, str) else url_or_engine
        if self.engine.dialect.name == "sqlite":  # enforce foreign keys as Postgres does, so tests catch violations
            event.listen(self.engine, "connect", _sqlite_foreign_keys)
        Base.metadata.create_all(self.engine)

    def create(
        self, manifest: RunManifest, state: RunState = RunState.QUEUED, deadline: datetime | None = None
    ) -> RunRow:
        with Session(self.engine) as session, session.begin():
            existing = session.get(RunRow, manifest.run_id)
            if existing is not None:
                return existing
            now = _now()
            row = RunRow(
                run_id=manifest.run_id,
                project=manifest.project,
                state=state.value,
                manifest=manifest.model_dump(mode="json"),
                kaggle_kernel=manifest.kaggle_kernel,
                deadline=deadline,
                message="",
                created_at=now,
                updated_at=now,
            )
            session.add(row)
            session.flush()  # the event references the run; without a relationship() the insert order is not implied
            session.add(
                EventRow(run_id=manifest.run_id, at=now, from_state=None, to_state=state.value, message="created")
            )
            return row

    def transition(self, run_id: str, to: RunState, message: str = "", **fields: Any) -> bool:
        """Move a run to `to`. True if this call moved it; False if it was already there. Raises on an illegal move."""
        with Session(self.engine) as session, session.begin():
            row = session.get(RunRow, run_id)
            if row is None:
                raise TransitionError(f"unknown run {run_id}")
            current = RunState(row.state)
            if current == to:
                return False
            if to not in TRANSITIONS[current]:
                raise TransitionError(f"{run_id}: {current} -> {to} is not allowed")
            now = _now()
            values: dict[str, Any] = {"state": to.value, "updated_at": now, "message": message or row.message, **fields}
            if to == RunState.PUBLISHED:
                values["published_at"] = now
            result = session.execute(
                update(RunRow).where(RunRow.run_id == run_id, RunRow.state == current.value).values(**values)
            )
            moved = result.rowcount if isinstance(result, CursorResult) else 1
            if not moved:  # someone else moved it between our read and write
                return False
            session.add(EventRow(run_id=run_id, at=now, from_state=current.value, to_state=to.value, message=message))
            return True

    def note(self, run_id: str, message: str) -> None:
        """Record an event that does not change the run's state."""
        with Session(self.engine) as session, session.begin():
            row = session.get(RunRow, run_id)
            if row is None:
                raise KeyError(run_id)
            row.updated_at = _now()
            session.add(
                EventRow(run_id=run_id, at=row.updated_at, from_state=row.state, to_state=row.state, message=message)
            )

    def update(self, run_id: str, **fields: Any) -> None:
        with Session(self.engine) as session, session.begin():
            session.execute(update(RunRow).where(RunRow.run_id == run_id).values(updated_at=_now(), **fields))

    def get(self, run_id: str) -> RunRow | None:
        with Session(self.engine, expire_on_commit=False) as session:
            return session.get(RunRow, run_id)

    def list(
        self, project: str | None = None, states: set[RunState] | frozenset[RunState] | None = None
    ) -> list[RunRow]:
        query = select(RunRow).order_by(RunRow.created_at.desc())
        if project:
            query = query.where(RunRow.project == project)
        if states:
            query = query.where(RunRow.state.in_([s.value for s in states]))
        with Session(self.engine, expire_on_commit=False) as session:
            return list(session.scalars(query))

    def active(self) -> list[RunRow]:
        return self.list(states=ACTIVE)

    def latest_published(self, project: str) -> RunRow | None:
        query = (
            select(RunRow)
            .where(RunRow.project == project, RunRow.state == RunState.PUBLISHED.value)
            .order_by(RunRow.published_at.desc())
            .limit(1)
        )
        with Session(self.engine, expire_on_commit=False) as session:
            return session.scalars(query).first()

    def events(self, run_id: str) -> list[EventRow]:
        with Session(self.engine, expire_on_commit=False) as session:
            return list(session.scalars(select(EventRow).where(EventRow.run_id == run_id).order_by(EventRow.id)))
