"""WebSocket hub, alert rules and Web Push."""
import asyncio
import json
import logging
from datetime import datetime

from fastapi import WebSocket
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import config
from .live import get_settings, iso, store, utcnow
from .models import PushSub

log = logging.getLogger("tablesense.alerts")


class Hub:
    def __init__(self):
        self.clients: set[WebSocket] = set()

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.clients.add(ws)

    def disconnect(self, ws: WebSocket):
        self.clients.discard(ws)

    async def broadcast(self, message: dict):
        dead = []
        for ws in list(self.clients):
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


hub = Hub()


class AlertEngine:
    def __init__(self):
        self.alerts: list[dict] = []          # newest last, capped
        self.fired: dict[tuple, dict] = {}    # key -> alert (active episodes)
        self.last_states: dict[str, str] = {}
        self.counter = 0

    def reset(self):
        self.alerts.clear(); self.fired.clear(); self.last_states.clear(); self.counter = 0

    def active(self) -> list[dict]:
        return [a for a in self.alerts if not a["resolved"]][-30:]

    def evaluate(self, db: Session, now: datetime | None = None) -> tuple[list[dict], bool]:
        """Returns (new_alerts, changed). Pure logic, easy to test."""
        now = now or utcnow()
        st = get_settings(db)
        snap = store.snapshot(db, now)
        queue = store.queue(now)
        desired: dict[tuple, tuple[str, str, str, str]] = {}   # key -> (type, level, role, message)
        for t in snap:
            tid = t["table_id"]
            tobj = store.tables.get(tid) or {}
            since = tobj.get("since")
            if t["service_due"]:
                mins = t["seated_seconds"] // 60
                desired[(tid, "service_due", t["seated_since"])] = (
                    "service_due", "warning", "waiter", f"{tid} waiting {mins} min - needs service")
                if t["seated_seconds"] >= (st["service_due_minutes"] + st["escalate_minutes"]) * 60:
                    desired[(tid, "escalated", t["seated_since"])] = (
                        "escalated", "critical", "manager", f"{tid} still not served after {mins} min")
            if t["raw_state"] == "NEEDS_CLEARING" and since and (now - since).total_seconds() >= st["clearing_alert_minutes"] * 60:
                desired[(tid, "needs_clearing", t["since"])] = (
                    "needs_clearing", "info", "waiter", f"{tid} needs clearing")
            if t["raw_state"] in ("READY", "FREE") and queue > 0:
                desired[(tid, "seat_guests", t["since"])] = (
                    "seat_guests", "info", "waiter", f"{tid} is ready - {queue} guest(s) waiting")
        new, changed = [], False
        for key, (typ, level, role, msg) in desired.items():
            if key not in self.fired:
                self.counter += 1
                a = {"id": self.counter, "type": typ, "level": level, "role": role, "table_id": key[0],
                     "message": msg, "ts": iso(now), "resolved": False}
                self.fired[key] = a
                self.alerts.append(a)
                new.append(a)
                changed = True
        for key, a in list(self.fired.items()):
            if key not in desired:
                a["resolved"] = True
                del self.fired[key]
                changed = True
        self.alerts = self.alerts[-200:]
        return new, changed

    def states_changed(self, db: Session, now: datetime | None = None) -> bool:
        cur = {t["table_id"]: t["state"] for t in store.snapshot(db, now)}
        if cur != self.last_states:
            self.last_states = cur
            return True
        return False


engine = AlertEngine()


def snapshot_message(db: Session) -> dict:
    return {"type": "tables", "data": store.snapshot(db), "queue_count": store.queue()}


async def push_all(db: Session, alert: dict):
    if not (config.VAPID_PRIVATE_KEY and config.VAPID_PUBLIC_KEY):
        return
    subs = list(db.scalars(select(PushSub)))
    targets = [s for s in subs if alert["role"] == "waiter" or s.role == "manager"]
    payload = json.dumps({"title": "TableSense", "body": alert["message"], "table_id": alert["table_id"]})
    for s in targets:
        try:
            await asyncio.to_thread(_send, s.subscription, payload)
        except Exception as ex:     # 404/410 = subscription gone
            log.warning("push failed (%s) - removing subscription", ex)
            db.delete(s); db.commit()


def _send(subscription: dict, payload: str):
    from pywebpush import webpush
    webpush(subscription_info=subscription, data=payload, vapid_private_key=config.VAPID_PRIVATE_KEY,
            vapid_claims={"sub": config.VAPID_SUBJECT}, ttl=60)
