# The contract (Vishal <-> Sristi)

Change this file only in a pull request that BOTH approve. The code that implements it:
`backend/app/schemas.py` (server side) and `vision/publish.py` + `vision/state.py` (vision side).

## POST /api/events  (vision -> backend)

```json
{
  "camera_id": "cam1",
  "table_id": "T02",
  "state": "OCCUPIED",
  "people_count": 3,
  "dishes_detected": false,
  "confidence": 0.91,
  "ts": "2026-11-29T14:03:22Z"
}
```

- `state`: `FREE | OCCUPIED | EATING | NEEDS_CLEARING | READY` (`SERVICE_DUE` is accepted but treated as OCCUPIED: the backend decides service-due itself).
- `ts`: ISO-8601, UTC. If missing, the server uses its own clock.
- Send an event ONLY when something changes (state change, or more guests joined). Same-state events update the headcount.
- Optional header `X-API-Key` when `INGEST_API_KEY` is set.

## POST /api/heartbeat  (vision -> backend)
`{"camera_id": "cam1", "queue_count": 2}` - people standing in the DOOR zone. Counts as 0 if no heartbeat for 120 s.

## Visits
A visit starts at the first OCCUPIED/EATING event of a table and ends at the next NEEDS_CLEARING/READY/FREE event. Dining time = end - start.

## Live state returned to the UI: GET /api/tables and WebSocket /ws

```json
{"type": "tables", "queue_count": 2, "data": [{
  "table_id": "T02", "state": "SERVICE_DUE", "raw_state": "OCCUPIED",
  "since": "...Z", "seated_since": "...Z", "seated_seconds": 612,
  "service_due": true, "served": false, "people_count": 3, "dishes_detected": false, "confidence": 0.91 }]}
{"type": "alerts", "data": [{"id": 4, "type": "service_due", "level": "warning", "role": "waiter",
  "table_id": "T02", "message": "T02 waiting 10 min - needs service", "ts": "...Z", "resolved": false}]}
```

Alert types: `service_due`, `escalated` (to manager), `needs_clearing`, `seat_guests`.

## Analytics JSON (backend -> charts)
`/api/analytics/dining-time`, `/hourly`, `/staffing`, `/series` - see `backend/app/analytics.py`. The forecast file
`backend/data/forecast.json` (written by `analytics/forecast.py`) is picked up automatically by `/staffing`.
