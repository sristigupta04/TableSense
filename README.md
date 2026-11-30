# TableSense Starter Kit

AI table monitoring for restaurants: existing cameras -> table states (Free / Occupied / Eating / Needs clearing / Ready) ->
live floor map, waiter phone alerts, dining-time analytics, busy hours, staffing forecast, waiting queue.

**All the code is here.** You do not need to write anything to get a working demo. Your job is to run it, understand it,
connect real video, tune it, and present it.

---

## 1. See it working in 10 minutes (no camera needed)

Install once: **Python 3.11+** and **Node.js 20+**.

```bash
# Mac / Linux
python3 -m venv .venv && source .venv/bin/activate
# Windows (PowerShell)
#   py -3.11 -m venv .venv ; .venv\Scripts\Activate.ps1

pip install -r requirements.txt
python scripts/demo.py
```

Then open **http://localhost:5173**. You will see tables changing colour live, timers, queue, alerts.
Also try `/waiter` (phone view), `/analytics` (charts + staffing), `/settings`. API docs: http://localhost:8000/docs.

`demo.py` does everything: starts the API, simulates 8 weeks of history, trains the forecast, starts a fake restaurant, starts the dashboard.
Ctrl-C stops it all.

Run the tests any time (all should pass):
```bash
python -m pytest -q tests            # vision + tools tests
cd backend && python -m pytest -q    # API tests
```

---

## 2. What is in the kit

```
backend/          FastAPI server (Sristi)
  app/main.py       all API routes + WebSocket
  app/live.py       live table state + event processing + visits
  app/alerts.py     alert rules (service due, clearing, escalation, seat guests) + Web Push
  app/analytics.py  dining time, busy hours, staffing, queue ETA
  app/security.py   login (JWT) and roles
  app/layout.json   floor layout (table positions)  <- edit for your restaurant
frontend/         React dashboard + waiter app (Sristi)
  src/pages/        Floor, Waiter, Analytics, Settings, Login
  public/sw.js      service worker for push notifications
vision/           AI part (Vishal)
  config.yaml       ALL thresholds and model settings
  detect.py         YOLO + ByteTrack
  zones.py          table polygons
  state.py          the table state machine (the brain)
  pipeline.py       frame -> events
  publish.py        sends events to the API (retry + buffer)
  run.py            command line to run on video / RTSP
  overlay.py        draws boxes + states (for demo video)
  evaluate.py       accuracy report vs your hand labels
  train.py          fine-tune YOLO on your frames
analytics/forecast.py   LightGBM hourly forecast -> staffing page
tools/            fake_events.py, make_history.py, draw_zones.py, extract_frames.py, gen_vapid.py
tests/            vision + tools tests          backend/tests/  API tests
docker-compose.yml  postgres + backend + web (one command deployment)
```

---

## 3. Who does what

| | Vishal (data / AI) | Sristi (full-stack) |
|---|---|---|
| Start with | Section 4 (real video) | Section 6 (deploy), then improve the UI |
| Owns | `vision/`, `analytics/`, `tools/`, `tests/` | `backend/`, `frontend/`, `docker-compose.yml` |
| Never edit alone | the event format in `docs/contract.md` - change it together in a pull request |

Suggested first week: both run the demo (Section 1) and read `docs/contract.md`.
Vishal then collects video; Sristi reads the code in `backend/app` and `frontend/src` and customises the layout, colours, name and logo.

---

## 4. Connect REAL video (Vishal)

```bash
pip install -r requirements-vision.txt        # adds YOLO (downloads PyTorch, ~2 GB)

# 1. draw the tables on a frame of your video (opens a window; instructions are printed in the file header)
python tools/draw_zones.py --source data/clip1.mp4 --door

# 2. in other terminals start ONLY the API and the dashboard (NOT demo.py: it also runs the fake restaurant and resets the DB):
#      cd backend && uvicorn app.main:app --port 8000          |   cd frontend && npm install && npm run dev
#    table ids in zones.json (T01...) must match backend/app/layout.json - edit layout.json to your table count. Then:
python -m vision.run --source data/clip1.mp4 --zones vision/zones.json --show

# live camera:       --source rtsp://user:pass@192.168.1.20:554/stream1
# webcam:            --source 0
# only print events: --dry-run          faster than real time: --fast (virtual timestamps)
# save demo video:   --save out.mp4
```

The first run downloads the YOLO weights automatically. Camera tips: mount high, look slightly down, 1080p, include the chairs inside each table polygon.
`vision/zones.example.json` shows the file format.

**Improve accuracy (in this order):**
1. Tune `vision/config.yaml` (hold times, `person_anchor`, `imgsz`, model size `yolo11m.pt`).
2. Dishes missed? Extract frames (`tools/extract_frames.py`), label `plate`/`cup` in Roboflow, edit `vision/dataset.yaml`, run `python -m vision.train`, then `--model runs/detect/tablesense/weights/best.pt`.
3. Waiters counted as guests? Label a `staff` class and ignore it in `vision/detect.py` (the `PERSON_NAMES` set), or let waiters tap "Served".

**Measure accuracy (needed for the final report):**
```bash
python -m vision.run --source data/test_clip.mp4 --zones vision/zones.json --dry-run --fast --log-events data/pred_events.csv
# write data/labels.csv by hand-labelling the true table state at ~300 moments: table_id,time_s,state
python -m vision.evaluate --labels data/labels.csv --events data/pred_events.csv
```

---

## 5. Run the pieces separately (Sristi)

```bash
# API
cd backend && uvicorn app.main:app --reload --port 8000      # docs at /docs
# Dashboard
cd frontend && npm install && npm run dev                    # http://localhost:5173
# Fake data
python tools/fake_events.py                                  # live fake restaurant (speed x10)
python tools/fake_events.py --no-waiter                      # nobody taps 'served' -> red alerts + manager escalation
python tools/make_history.py --weeks 8                       # simulated history for charts
python analytics/forecast.py                                 # (re)train forecast
```

**Phone alerts (push):** `python tools/gen_vapid.py` -> paste the 3 lines into `.env` (copy from `.env.example`) -> restart the API.
Open the site on your phone, `/waiter`, tap **Enable phone alerts**. Push needs HTTPS: use `ngrok http 5173` or Cloudflare Tunnel while testing, or deploy (below).

**Login:** set `AUTH_ENABLED=true` in `.env` and change the passwords. Users: `manager` (everything) and `waiter` (waiter page only).
The vision code can be protected with `INGEST_API_KEY` (pass `--api-key`). Before real use also set a strong `JWT_SECRET`.

**Time zone:** `LOCAL_UTC_OFFSET_MIN=330` for India so "busy hours" use local time.

---

## 6. Deploy (one command)

```bash
cp .env.example .env        # edit it
docker compose up --build   # dashboard http://localhost:8080  API http://localhost:8000
```
Runs Postgres + API + web (nginx). Put it behind HTTPS on a VPS/Render/Railway for phone push. The vision program runs where the cameras are
(or on a GPU machine) and posts to `https://your-site/api/events` with `--api` and `--api-key`.
Note: the Docker files could not be test-built when this kit was created (no Docker daemon available), so expect to fix small things on first build.

---

## 7. How it works (30 seconds)

```
camera -> YOLO finds people & dishes -> zones assign them to tables -> state machine (hold times, smoothing)
-> event {table, state, people, ts} -> POST /api/events -> saved + visit tracked -> WebSocket -> dashboard & alerts -> push to phone
```
Table states and rules: `vision/state.py` (top of file explains). Alert rules: `backend/app/alerts.py`. Thresholds you can change live:
`/settings` page (service-due minutes etc.) and `vision/config.yaml` (AI hold times).
**SERVICE_DUE** is decided by the backend: table `OCCUPIED` longer than the setting and nobody tapped **Served**.

## 8. API in one table

| Route | Who | What |
|---|---|---|
| `POST /api/events` | vision | one state change (the contract, see `docs/contract.md`) |
| `POST /api/heartbeat` | vision | `{queue_count}` people waiting at the door |
| `POST /api/events/bulk` | tools | history import |
| `GET /api/tables`, `/api/alerts`, `/api/queue`, `/api/layout` | UI | live data |
| `WS /ws` | UI | live push of tables + alerts |
| `POST /api/tables/{id}/served` / `cleaned` | waiter | stop service timer / mark clean |
| `GET/PUT /api/settings` | manager | alert thresholds, tables per waiter, opening hours |
| `GET /api/analytics/dining-time` / `hourly` / `staffing` / `series` | manager | charts + forecast input |
| `POST /api/login`, `POST /api/push/subscribe` | UI | auth, phone alerts |

## 9. Honest limits (say them in your presentation)

- Detection quality depends on camera angle; heavy occlusion hurts. Pre-trained YOLO sees cups/bowls/bottles, not every plate - fine-tune for better dishes.
- Staff vs guests is not separated by default (waiters tap "Served"; optional `staff` class).
- The forecast on simulated data is noisy (hold-out MAPE about 43%, WAPE 32%, a bit better than "same hour last week"); real data and holiday/weather features will change that. The 25% MAPE target is for real data.
- Tables are rebuilt in memory on restart (state comes from the last stored event). DB tables are created automatically; there are no Alembic migrations yet.
- 2D floor map only (3D view is a nice extra).

## 10. Privacy

Do not store raw video. This kit stores only events (table, state, count, time). No faces, no identities; tracker IDs are not saved.
Show a notice that cameras are used for table analytics, and get written permission before recording any restaurant.

## 11. Presentation checklist

1. Live demo: video -> dashboard -> phone alert.  2. Accuracy report (`vision.evaluate`).  3. Analytics + staffing page.
4. Architecture slide (Section 7).  5. Privacy + limits slides.  6. Optional promo video: screen-record the dashboard (`--save` output works too).
