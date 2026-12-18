"""Where things live and which ports are used. Read once from the environment at start."""
import os
import pathlib

from pydantic import BaseModel, Field

HERE = pathlib.Path(__file__).resolve().parent.parent
"""Where things live and which ports are used. Read once from the environment at start."""
import os
import pathlib

from pydantic import BaseModel, Field



import os
import pathlib
import shutil
HERE = pathlib.Path(__file__).resolve().parent.parent



DATA_DIR = pathlib.Path(os.environ.get("DATA_DIR", str(HERE / "data")))
RUNS_DIR = pathlib.Path(os.environ.get("RUNS_DIR", str(HERE / "runs")))
KAGGLE_BIN = pathlib.Path(
    os.environ.get("KAGGLE_BIN")
    or shutil.which("kaggle")
    or str(HERE / ".venv/bin/kaggle")
)
class Settings(BaseModel):
    api_port: int = Field(8601, ge=1024, le=65535)
    web_port: int = Field(8600, ge=1024, le=65535)
    kaggle_user: str = "mukulnamagiri"
    gpu: str = "NvidiaTeslaT4"
    gpu_price_per_hour: float = Field(0.35, ge=0, le=100)  # Kaggle retired the P100
    job_script: pathlib.Path = HERE / "kaggle/job.py"
    red_team_dir: pathlib.Path = HERE.parent.parent / "red-teaming-projects/watcher-demo/dashboard"
    data_dir: pathlib.Path = DATA_DIR
    runs_dir: pathlib.Path = RUNS_DIR
    kaggle_bin: pathlib.Path = KAGGLE_BIN


settings = Settings(
    **{key: value for key, value in {
        "api_port": os.environ.get("API_PORT"),
        "web_port": os.environ.get("WEB_PORT"),
        "kaggle_user": os.environ.get("KAGGLE_USER"),
    }.items() if value}
)




def kaggle_ready() -> bool:
    """Runs need a Kaggle token; everything else (catalog, data, fast monitors, the cascade designer) works without."""
    return bool(os.environ.get("KAGGLE_API_TOKEN"))
