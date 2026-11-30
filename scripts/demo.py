"""ONE COMMAND DEMO (Windows / Mac / Linux):   python scripts/demo.py

Starts the backend, loads 8 weeks of simulated history, trains the forecast, starts the fake restaurant
and the dashboard. Open http://localhost:5173 . Press Ctrl-C to stop everything.
Options: --no-frontend (API only), --speed 20 (fake restaurant speed), --keep-db (do not reset the database)
"""
import argparse
import os
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
PY = sys.executable
procs = []


def run(cmd, cwd=ROOT, **kw):
    return subprocess.run(cmd, cwd=cwd, check=True, **kw)


def spawn(cmd, cwd=ROOT, env=None):
    p = subprocess.Popen(cmd, cwd=cwd, env=env)
    procs.append(p)
    return p


def wait_health(url, tries=40):
    for _ in range(tries):
        try:
            urlopen(url, timeout=2).read()
            return True
        except Exception:
            time.sleep(0.5)
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-frontend", action="store_true")
    ap.add_argument("--keep-db", action="store_true")
    ap.add_argument("--speed", default="20")
    a = ap.parse_args()

    (ROOT / "data").mkdir(exist_ok=True)
    db = ROOT / "backend/data/tablesense.db"
    (ROOT / "backend/data").mkdir(exist_ok=True)
    if not a.keep_db:
        for f in (db, ROOT / "backend/data/forecast.json"):
            if f.exists():
                f.unlink()

    env = dict(os.environ, ALERT_CHECK_SECONDS="2")
    print(">> starting backend on :8000")
    spawn([PY, "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd=ROOT / "backend", env=env)
    if not wait_health("http://localhost:8000/api/health"):
        sys.exit("backend did not start - run: pip install -r requirements.txt")

    print(">> simulating 8 weeks of history (about 20 seconds)")
    run([PY, "tools/make_history.py", "--weeks", "8"])
    print(">> training forecast model")
    run([PY, "analytics/forecast.py"])

    print(f">> starting fake restaurant (speed x{a.speed})")
    spawn([PY, "tools/fake_events.py", "--speed", a.speed])

    if not a.no_frontend:
        npm = shutil.which("npm")
        if not npm:
            print("npm not found - install Node.js 20+ to see the dashboard (API is still running)")
        else:
            fe = ROOT / "frontend"
            if not (fe / "node_modules").exists():
                print(">> npm install (first time only)")
                run([npm, "install", "--no-audit", "--no-fund"], cwd=fe)
            print(">> starting dashboard on http://localhost:5173")
            spawn([npm, "run", "dev"], cwd=fe)
    print("\nREADY:  dashboard http://localhost:5173   |   API docs http://localhost:8000/docs   |   Ctrl-C to stop\n")
    try:
        while True:
            time.sleep(1)
            if procs[0].poll() is not None:
                break
    except KeyboardInterrupt:
        pass
    finally:
        for p in reversed(procs):
            try:
                p.send_signal(signal.SIGINT if os.name != "nt" else signal.CTRL_BREAK_EVENT)
            except Exception:
                pass
        time.sleep(2)
        for p in procs:
            if p.poll() is None:
                p.terminate()


if __name__ == "__main__":
    main()
