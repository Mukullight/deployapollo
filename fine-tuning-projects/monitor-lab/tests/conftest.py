import os
import pathlib
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
# Experiments, notifications and the run archive go to a scratch folder, never the real ones.
_scratch = pathlib.Path(tempfile.mkdtemp(prefix="monitor-lab-tests-"))
os.environ.setdefault("EXPERIMENTS_DIR", str(_scratch / "experiments"))
os.environ.setdefault("MONITOR_LAB_ARCHIVE", str(_scratch / "archive"))
for key in [k for k in os.environ if k.startswith("NOTIFY_")]:
    del os.environ[key]  # tests never send email or pushes
