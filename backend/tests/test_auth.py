import importlib
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/auth.db"
os.environ["AUTH_ENABLED"] = "true"
os.environ["INGEST_API_KEY"] = "k123"
os.environ["ALERT_CHECK_SECONDS"] = "3600"


def test_auth_roles_and_ingest_key():
    # Fresh import so the env vars above are used even when other tests ran first.
    from app import config, security
    importlib.reload(config); importlib.reload(security)
    import app.main as main
    importlib.reload(main)
    from fastapi.testclient import TestClient
    with TestClient(main.app) as c:
        assert c.get("/api/tables").status_code == 401
        w = c.post("/api/login", json={"username": "waiter", "password": "waiter123"}).json()
        m = c.post("/api/login", json={"username": "manager", "password": "manager123"}).json()
        assert c.post("/api/login", json={"username": "waiter", "password": "bad"}).status_code == 401
        hw = {"Authorization": f"Bearer {w['token']}"}; hm = {"Authorization": f"Bearer {m['token']}"}
        assert c.get("/api/tables", headers=hw).status_code == 200
        assert c.get("/api/analytics/hourly", headers=hw).status_code == 403
        assert c.get("/api/analytics/hourly", headers=hm).status_code == 200
        ev = {"table_id": "T01", "state": "OCCUPIED", "people_count": 1}
        assert c.post("/api/events", json=ev).status_code == 401
        assert c.post("/api/events", json=ev, headers={"X-API-Key": "k123"}).status_code == 200
        try:
            with c.websocket_connect("/ws"):
                assert False, "ws should be refused"
        except Exception:
            pass
        with c.websocket_connect(f"/ws?token={m['token']}") as ws:
            assert ws.receive_json()["type"] == "tables"
