"""Simulate weeks of restaurant history -> posts to the API (and/or writes a CSV).

  python tools/make_history.py --weeks 8                      # post to http://localhost:8000
  python tools/make_history.py --weeks 8 --out data/history.csv --no-post
  python tools/make_history.py --weeks 8 --tz-offset-min 330  # India: local hours -> UTC timestamps

Pattern: lunch peak 12-14, dinner peak 19-21, busier Fri/Sat/Sun, groups of 1-6, dining time ~45 min.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import tsenv
tsenv.load()
import argparse
import csv
import json
import math
import os
import random
from datetime import datetime, timedelta
from pathlib import Path

HOUR_WEIGHT = {11: .35, 12: .95, 13: 1.0, 14: .6, 15: .25, 16: .2, 17: .3, 18: .6, 19: 1.0, 20: 1.0, 21: .55}
DAY_MULT = [.6, .6, .7, .8, 1.1, 1.4, 1.2]       # Mon..Sun


def load_tables():
    lay = json.loads((Path(__file__).resolve().parents[1] / "backend/app/layout.json").read_text())
    return [(t["id"], t["seats"]) for t in lay["tables"]]


def simulate(weeks: int, seed: int, tz_offset_min: int, peak_rate: float):
    rnd = random.Random(seed)
    tables = load_tables()
    events = []
    today = datetime.utcnow().date()
    start_day = today - timedelta(days=weeks * 7)
    off = timedelta(minutes=tz_offset_min)

    def add(tid, state, local_dt, people, dishes):
        events.append({"table_id": tid, "state": state, "people_count": people, "dishes_detected": dishes,
                       "confidence": round(rnd.uniform(.82, .98), 2), "ts": (local_dt - off).strftime("%Y-%m-%dT%H:%M:%SZ"),
                       "camera_id": "sim"})

    for d in range(weeks * 7):
        day = start_day + timedelta(days=d)
        busy_until = {tid: datetime.combine(day, datetime.min.time()) for tid, _ in tables}
        waiting = []   # (arrival, size)
        t = datetime.combine(day, datetime.min.time()) + timedelta(hours=11)
        close = datetime.combine(day, datetime.min.time()) + timedelta(hours=22)
        mult = DAY_MULT[day.weekday()]
        while t < close:
            rate_h = peak_rate * mult * HOUR_WEIGHT.get(t.hour, 0.1)
            for _ in range(_poisson(rnd, rate_h / 60)):
                waiting.append((t, min(6, max(1, int(rnd.gauss(3, 1.4))))))
            waiting = [(a, s) for a, s in waiting if (t - a) <= timedelta(minutes=15)]   # impatient guests leave
            for a, size in list(waiting):
                free = [(seats, tid) for tid, seats in tables if seats >= size and busy_until[tid] <= t]
                if not free:
                    continue
                seats, tid = min(free)
                dine = min(110, max(20, rnd.lognormvariate(math.log(44), .28))) * (1.2 if day.weekday() >= 5 else 1.0)
                eat_at, end = t + timedelta(minutes=rnd.uniform(4, 9)), t + timedelta(minutes=dine)
                clear = end + timedelta(minutes=rnd.uniform(2, 8))
                add(tid, "OCCUPIED", t, size, False)
                add(tid, "EATING", eat_at, size, True)
                add(tid, "NEEDS_CLEARING", end, 0, True)
                add(tid, "READY", clear, 0, False)
                busy_until[tid] = clear
                waiting.remove((a, size))
            t += timedelta(minutes=1)
    return events


def _poisson(rnd, lam):
    L, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= rnd.random()
        if p <= L:
            return k
        k += 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weeks", type=int, default=8)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--peak-rate", type=float, default=9.0, help="groups/hour arriving at peak on a weekday")
    ap.add_argument("--tz-offset-min", type=int, default=int(os.getenv("LOCAL_UTC_OFFSET_MIN", "0")))
    ap.add_argument("--api", default=os.getenv("API_URL", "http://localhost:8000"))
    ap.add_argument("--api-key", default=os.getenv("INGEST_API_KEY", ""))
    ap.add_argument("--out", default=None, help="write CSV here")
    ap.add_argument("--no-post", action="store_true")
    a = ap.parse_args()
    ev = simulate(a.weeks, a.seed, a.tz_offset_min, a.peak_rate)
    ev.sort(key=lambda e: e["ts"])
    print(f"simulated {len(ev)} events over {a.weeks} weeks")
    if a.out:
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        with open(a.out, "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(ev[0]))
            w.writeheader(); w.writerows(ev)
        print("wrote", a.out)
    if not a.no_post:
        import httpx
        c = httpx.Client(base_url=a.api, timeout=120, headers={"X-API-Key": a.api_key} if a.api_key else {})
        for i in range(0, len(ev), 2000):
            r = c.post("/api/events/bulk", json=ev[i:i + 2000])
            r.raise_for_status()
            print(f"posted {min(i + 2000, len(ev))}/{len(ev)}")
        print("done - open the Analytics page")


if __name__ == "__main__":
    main()
