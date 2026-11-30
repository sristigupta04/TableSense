"""Measure how accurate the table states are (Task V8).

1. Run the pipeline and log its events:
     python -m vision.run --source data/test_clip.mp4 --zones vision/zones.json --dry-run --fast --log-events data/pred_events.csv
2. Hand-label the TRUE state of each table at some moments (a CSV you write while watching the clip):
     table_id,time_s,state
     T01,10,FREE
     T01,60,OCCUPIED
     T01,400,NEEDS_CLEARING
   (about 300 labelled moments across all tables is a good test set; use clips NOT used for training)
3. python -m vision.evaluate --labels data/labels.csv --events data/pred_events.csv
"""
import argparse

import pandas as pd

STATES = ["FREE", "OCCUPIED", "EATING", "NEEDS_CLEARING", "READY"]


def predicted_state_at(events: pd.DataFrame, table_id: str, t: float, initial="FREE") -> str:
    e = events[(events.table_id == table_id) & (events.time_s <= t)]
    return e.iloc[-1]["state"] if len(e) else initial


def evaluate(labels: pd.DataFrame, events: pd.DataFrame) -> dict:
    events = events.sort_values("time_s")
    pred = [predicted_state_at(events, r.table_id, r.time_s) for r in labels.itertuples()]
    df = labels.assign(pred=pred)
    acc = float((df.state == df.pred).mean())
    cm = pd.crosstab(df.state, df.pred).reindex(index=STATES, columns=STATES, fill_value=0)
    per = {}
    for s in STATES:
        tp = int(cm.loc[s, s]); fp = int(cm[s].sum() - tp); fn = int(cm.loc[s].sum() - tp)
        per[s] = {"precision": round(tp / (tp + fp), 3) if tp + fp else None,
                  "recall": round(tp / (tp + fn), 3) if tp + fn else None, "support": int(cm.loc[s].sum())}
    return {"accuracy": round(acc, 3), "n": len(df), "confusion": cm, "per_state": per}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--labels", required=True)
    ap.add_argument("--events", required=True)
    a = ap.parse_args()
    r = evaluate(pd.read_csv(a.labels), pd.read_csv(a.events))
    print(f"Accuracy: {r['accuracy']:.1%} on {r['n']} labelled moments  (target >= 90%)\n")
    print("Confusion matrix (rows = truth, columns = prediction):")
    print(r["confusion"].to_string(), "\n")
    for s, v in r["per_state"].items():
        print(f"{s:<15} precision={v['precision']}  recall={v['recall']}  support={v['support']}")


if __name__ == "__main__":
    main()
