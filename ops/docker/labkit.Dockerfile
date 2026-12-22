# The labkit control-plane worker: schedules reconcile, launches and backfills, harvests and publishes.
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends git openssh-client ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.14 /uv /usr/local/bin/uv
WORKDIR /app
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 UV_PROJECT_ENVIRONMENT=/opt/venv PATH=/opt/venv/bin:$PATH
COPY pyproject.toml uv.lock ./
COPY packages/labkit/pyproject.toml packages/labkit/pyproject.toml
RUN mkdir -p packages/labkit/src/labkit && touch packages/labkit/src/labkit/__init__.py \
 && uv sync --locked --no-dev --no-install-workspace
COPY . .
RUN uv sync --locked --no-dev --package labkit --extra prefect \
 && useradd --create-home labkit && mkdir -p /work && chown labkit /work
USER labkit
ENV LABKIT_REPO_ROOT=/app LABKIT_WORK_DIR=/work
CMD ["python", "-m", "labkit.serve"]
