"""Fake restaurant: sends realistic table events so the dashboard works WITHOUT any camera/AI.

  python tools/fake_events.py                    # default speed x10 (a 40 min meal = 4 real minutes)
  python tools/fake_events.py --speed 1          # real time
  python tools/fake_events.py --speed 30 --no-waiter   # nobody taps 'served' -> alerts fire

At speed > 1 the alert thresholds are shortened for the demo and restored when you press Ctrl-C.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import tsenv
tsenv.load()
import argparse
import os
import random
import signal
import time
from datetime import datetime, timezone

import httpx

STATES_FLOW = ["FREE", "OCCUPIED", "EATING", "NEEDS_CLEARING", "READY"]


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


class FakeTable:
    def __init__(self, tid, speed, rnd, busy):
        self.id, self.speed, self.rnd, self.busy = tid, speed, rnd, busy
        self.state, self.people = "READY", 0
        self.next_at = time.time() + rnd.uniform(0, 20)
        self.served_at = None

    def mins(self, a, b):                       # random virtual minutes -> real seconds
        return self.rnd.uniform(a, b) * 60 / self.speed

    def advance(self, now):
        """Returns (event_dict or None)."""
        if now < self.next_at:
            return None
        if self.state in ("FREE", "READY"):
            if self.rnd.random() > self.busy:
                self.next_at = now + self.mins(1, 4)
                return None
            self.state, self.people = "OCCUPIED", self.rnd.randint(1, 6)
            self.next_at = now + self.mins(4, 13)          # time before food arrives
            self.served_at = now + self.mins(1, 6) if self.rnd.random() < 0.75 else None
        elif self.state == "OCCUPIED":
            self.state, self.next_at = "EATING", now + self.mins(25, 55)
        elif self.state == "EATING":
            self.state, self.people, self.next_at = "NEEDS_CLEARING", 0, now + self.mins(2, 8)
        elif self.state == "NEEDS_CLEARING":
            self.state, self.next_at = "READY", now + self.mins(1, 12)
        return {"table_id": self.id, "state": self.state, "people_count": self.people,
                "dishes_detected": self.state in ("EATING", "NEEDS_CLEARING"), "confidence": round(self.rnd.uniform(0.8, 0.98), 2),
                "ts": now_iso(), "camera_id": "fake"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default=os.getenv("API_URL", "http://localhost:8000"))
    ap.add_argument("--api-key", default=os.getenv("INGEST_API_KEY", ""))
    ap.add_argument("--token", default=os.getenv("MANAGER_TOKEN", ""), help="manager JWT (only if AUTH_ENABLED=true)")
    ap.add_argument("--tables", type=int, default=8)
    ap.add_argument("--speed", type=float, default=10.0)
    ap.add_argument("--busy", type=float, default=0.8, help="0..1 chance an idle table gets guests")
    ap.add_argument("--no-waiter", action="store_true", help="never tap 'served' (forces service-due alerts)")
    ap.add_argument("--seed", type=int, default=None)
    a = ap.parse_args()
    rnd = random.Random(a.seed)
    h_ing = {"X-API-Key": a.api_key} if a.api_key else {}
    h_mgr = {"Authorization": f"Bearer {a.token}"} if a.token else {}
    c = httpx.Client(base_url=a.api, timeout=5)
    tables = [FakeTable(f"T{i:02d}", a.speed, rnd, a.busy) for i in range(1, a.tables + 1)]

    old = None
    if a.speed > 1:
        try:
            old = c.get("/api/settings", headers=h_mgr).json()
            demo = {"service_due_minutes": max(0.2, 10 / a.speed), "clearing_alert_minutes": max(0.1, 2 / a.speed),
                    "escalate_minutes": max(0.1, 3 / a.speed)}
            c.put("/api/settings", json=demo, headers=h_mgr)
            print(f"demo thresholds set (x{a.speed}): {demo}")
        except Exception as ex:
            print("could not shorten alert thresholds:", ex)
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))   # restore settings on kill too
    print(f"sending fake events for {a.tables} tables to {a.api} - Ctrl-C to stop")
    last_hb = 0
    try:
        while True:
            now = time.time()
            for t in tables:
                ev = t.advance(now)
                if ev:
                    r = c.post("/api/events", json=ev, headers=h_ing)
                    print(f"{ev['table_id']} -> {ev['state']:<15} people={ev['people_count']}  [{r.status_code}]")
                if (not a.no_waiter) and t.state == "OCCUPIED" and t.served_at and now >= t.served_at:
                    c.post(f"/api/tables/{t.id}/served", headers=h_mgr)
                    t.served_at = None
            if now - last_hb > 10:
                busy_n = sum(t.state in ("OCCUPIED", "EATING") for t in tables)
                q = rnd.randint(1, 4) if busy_n >= len(tables) - 1 else 0
                c.post("/api/heartbeat", json={"queue_count": q}, headers=h_ing)
                last_hb = now
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("\nstopped")
    finally:
        if old:
            keep = {k: old[k] for k in ("service_due_minutes", "clearing_alert_minutes", "escalate_minutes") if k in old}
            try:
                c.put("/api/settings", json=keep, headers=h_mgr)
                print("alert thresholds restored")
            except Exception:
                pass


if __name__ == "__main__":
    main()
