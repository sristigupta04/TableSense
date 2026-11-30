"""Hourly occupancy forecast -> backend/data/forecast.json (the dashboard's staffing page uses it automatically).

  python analytics/forecast.py                          # reads history from the running API
  python analytics/forecast.py --token <manager JWT>    # if AUTH_ENABLED=true
  python analytics/forecast.py --csv data/history.csv   # or from a make_history.py CSV (builds the series locally)

Model: LightGBM (falls back to sklearn HistGradientBoosting) on calendar features + same-hour lags
(1..4 weeks back). Compared with a naive "same hour last week" baseline on the held-out last 7 days.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import tsenv
tsenv.load()
import argparse
import json
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd


def fetch_series(api, token, days):
    import httpx
    h = {"Authorization": f"Bearer {token}"} if token else {}
    c = httpx.Client(base_url=api, timeout=60, headers=h)
    s = c.get("/api/analytics/series", params={"days": days}); s.raise_for_status()
    st = c.get("/api/settings"); st.raise_for_status()
    return pd.DataFrame(s.json()), st.json()


def series_from_csv(path, tz_offset_min):
    """Rebuild hourly occupied-table counts from an events CSV (same logic as the backend)."""
    ev = pd.read_csv(path, parse_dates=["ts"]).sort_values("ts")
    ev["ts"] = ev["ts"].dt.tz_localize(None) + pd.Timedelta(minutes=tz_offset_min)
    rows = {}
    start = {}
    for r in ev.itertuples():
        occ = r.state in ("OCCUPIED", "EATING", "SERVICE_DUE")
        if occ and r.table_id not in start:
            start[r.table_id] = r.ts
        elif not occ and r.table_id in start:
            a, b = start.pop(r.table_id), r.ts
            cur = a
            while cur < b:
                hr_end = cur.floor("h") + pd.Timedelta(hours=1)
                seg = min(b, hr_end)
                rows[cur.floor("h")] = rows.get(cur.floor("h"), 0) + (seg - cur).total_seconds() / 3600
                cur = seg
    df = pd.DataFrame({"ts_local": list(rows), "occupied_tables": list(rows.values())})
    return df, {"open_hour": 11, "close_hour": 22}


def build_features(s: pd.Series) -> pd.DataFrame:
    """s: hourly series indexed by hour (local), complete (no gaps)."""
    df = pd.DataFrame({"y": s})
    df["hour"] = df.index.hour
    df["weekday"] = df.index.weekday
    df["is_weekend"] = (df.weekday >= 5).astype(int)
    for k in (1, 2, 3, 4):
        df[f"lag{k}w"] = s.shift(168 * k)
    df["lag_mean"] = df[[f"lag{k}w" for k in (1, 2, 3, 4)]].mean(axis=1)
    return df


FEATS = ["hour", "weekday", "is_weekend", "lag1w", "lag2w", "lag3w", "lag4w", "lag_mean"]


def make_model():
    try:
        import lightgbm as lgb
        return "lightgbm", lgb.LGBMRegressor(n_estimators=300, learning_rate=0.05, num_leaves=15, min_child_samples=10, verbose=-1)
    except Exception:
        from sklearn.ensemble import HistGradientBoostingRegressor
        return "sklearn-hgb", HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05)


def metrics(y, p):
    y, p = np.asarray(y), np.asarray(p)
    mask = y >= 0.5
    return {"mae": round(float(np.mean(np.abs(y - p))), 3),
            "wape": round(float(np.sum(np.abs(y - p)) / max(1e-9, np.sum(y))), 3),
            "mape": round(float(np.mean(np.abs(y[mask] - p[mask]) / y[mask])), 3) if mask.any() else None}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:8000")
    ap.add_argument("--token", default="")
    ap.add_argument("--csv", default=None)
    ap.add_argument("--tz-offset-min", type=int, default=0, help="only with --csv")
    ap.add_argument("--days", type=int, default=120)
    ap.add_argument("--out", default="backend/data/forecast.json")
    a = ap.parse_args()

    raw, st = (series_from_csv(a.csv, a.tz_offset_min) if a.csv else fetch_series(a.api, a.token, a.days))
    if raw.empty:
        raise SystemExit("no history yet - run tools/make_history.py first")
    raw["ts_local"] = pd.to_datetime(raw["ts_local"])
    s = raw.set_index("ts_local")["occupied_tables"].sort_index()
    idx = pd.date_range(s.index.min().floor("D"), s.index.max().ceil("h"), freq="h")
    s = s.reindex(idx, fill_value=0.0)
    open_h, close_h = int(st["open_hour"]), int(st["close_hour"])
    weeks = len(s) / 168
    if weeks < 5:
        raise SystemExit(f"need at least 5 weeks of history, have {weeks:.1f}. Run tools/make_history.py --weeks 8")

    df = build_features(s)
    open_mask = (df.hour >= open_h) & (df.hour < close_h)
    data = df[open_mask].dropna(subset=["lag4w"])
    cut = s.index.max() - pd.Timedelta(days=7)
    train, test = data[data.index <= cut], data[data.index > cut]
    name, model = make_model()
    model.fit(train[FEATS], train["y"])
    pred = np.clip(model.predict(test[FEATS]), 0, None)
    m_model, m_base = metrics(test["y"], pred), metrics(test["y"], test["lag1w"].fillna(0))
    print(f"[{name}] held-out week:  MAE={m_model['mae']}  WAPE={m_model['wape']}  MAPE={m_model['mape']}")
    print(f"[baseline same-hour-last-week]:  MAE={m_base['mae']}  WAPE={m_base['wape']}  MAPE={m_base['mape']}")

    model.fit(data[FEATS], data["y"])        # refit on everything, then predict the next 7 days
    last = s.index.max()
    fut_idx = pd.date_range((last + pd.Timedelta(hours=1)).floor("D") + pd.Timedelta(days=0), periods=24 * 8, freq="h")
    ext = pd.concat([s, pd.Series(np.nan, index=fut_idx[fut_idx > last])])
    fdf = build_features(ext).loc[fut_idx]
    fdf = fdf[(fdf.hour >= open_h) & (fdf.hour < close_h)]
    fdf = fdf.assign(p=np.clip(model.predict(fdf[FEATS]), 0, None))
    out = {"generated_at": datetime.now(timezone.utc).isoformat(), "model": name,
           "metrics": {"model": m_model, "baseline": m_base},
           "hourly": [{"ts_local": ts.strftime("%Y-%m-%dT%H:00"), "expected_tables": round(float(v), 2)} for ts, v in fdf["p"].items()]}
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(out, indent=1))
    print(f"wrote {a.out} ({len(out['hourly'])} hourly forecasts)")


if __name__ == "__main__":
    main()
