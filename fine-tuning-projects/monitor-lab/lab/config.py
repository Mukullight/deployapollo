"""Where things live and which ports are used. Read once from the environment at start."""
import os
import pathlib
import shutil

from pydantic import BaseModel, Field

HERE = pathlib.Path(__file__).resolve().parent.parent

DATA_DIR = pathlib.Path(os.environ.get("DATA_DIR", str(HERE / "data")))
RUNS_DIR = pathlib.Path(os.environ.get("RUNS_DIR", str(HERE / "runs")))
EXPERIMENTS_DIR = pathlib.Path(os.environ.get("EXPERIMENTS_DIR", str(HERE / "experiments")))
# A copy of every run, kept whatever happens on Kaggle: the repository's git-ignored archive/ folder, beside labkit's.
# MONITOR_LAB_ARCHIVE=off turns it off (a deployment, whose files are read-only and runs never start).
_archive = os.environ.get("MONITOR_LAB_ARCHIVE", str(HERE.parent.parent / "archive" / "monitor-lab"))
ARCHIVE_DIR = None if _archive.strip().lower() in ("", "off", "none") else pathlib.Path(_archive)
KAGGLE_BIN = pathlib.Path(os.environ.get("KAGGLE_BIN") or shutil.which("kaggle") or str(HERE / ".venv/bin/kaggle"))


class Settings(BaseModel):
    api_port: int = Field(8501, ge=1024, le=65535)
    web_port: int = Field(8500, ge=1024, le=65535)
    kaggle_user: str = "mukulnamagiri"
    gpu: str = "NvidiaTeslaT4"  # Kaggle retired the P100
    job_script: pathlib.Path = HERE / "kaggle/job.py"
    red_team_dir: pathlib.Path = HERE.parent.parent / "red-teaming-projects/watcher-demo/dashboard"
    data_dir: pathlib.Path = DATA_DIR
    runs_dir: pathlib.Path = RUNS_DIR
    experiments_dir: pathlib.Path = EXPERIMENTS_DIR
    archive_dir: pathlib.Path | None = ARCHIVE_DIR
    kaggle_bin: pathlib.Path = KAGGLE_BIN


settings = Settings(
    **{key: value for key, value in {
        "api_port": os.environ.get("API_PORT"),
        "web_port": os.environ.get("WEB_PORT"),
        "kaggle_user": os.environ.get("KAGGLE_USER"),
    }.items() if value}
)
