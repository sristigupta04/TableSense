"""Measure table-state predictions against manually labelled video moments.

Labels CSV columns: table_id,time_s,state
Events CSV columns: time_s,table_id,state,people
"""
import argparse

import pandas as pd

STATES = ["FREE", "OCCUPIED", "EATING", "NEEDS_CLEARING", "READY"]


def predicted_state_at(
    events: pd.DataFrame,
    table_id: str,
    t: float,
    initial: str = "FREE",
) -> str:
    e = events[
        (events.table_id == table_id)
        & (events.time_s <= t)
    ]
    return e.iloc[-1]["state"] if len(e) else initial


def evaluate(labels: pd.DataFrame, events: pd.DataFrame) -> dict:
    required_labels = {"table_id", "time_s", "state"}
    required_events = {"table_id", "time_s", "state"}
    if not required_labels.issubset(labels.columns):
        missing = sorted(required_labels - set(labels.columns))
        raise ValueError(f"Labels CSV is missing columns: {', '.join(missing)}")
    if not required_events.issubset(events.columns):
        missing = sorted(required_events - set(events.columns))
        raise ValueError(f"Events CSV is missing columns: {', '.join(missing)}")
    if labels.empty:
        raise ValueError("Labels CSV contains no labelled moments")

    events = events.sort_values("time_s")
    pred = [
        predicted_state_at(events, r.table_id, r.time_s)
        for r in labels.itertuples()
    ]
    df = labels.assign(pred=pred)
    acc = float((df.state == df.pred).mean())
    cm = pd.crosstab(df.state, df.pred).reindex(
        index=STATES,
        columns=STATES,
        fill_value=0,
    )

    per = {}
    for state in STATES:
        tp = int(cm.loc[state, state])
        predicted_count = int(cm[state].sum())
        support = int(cm.loc[state].sum())
        fp = predicted_count - tp
        fn = support - tp

        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = (
            2 * precision * recall / (precision + recall)
            if precision + recall
            else 0.0
        )
        per[state] = {
            "precision": round(precision, 3),
            "recall": round(recall, 3),
            "f1": round(f1, 3),
            "support": support,
        }

    return {
        "accuracy": round(acc, 3),
        "n": len(df),
        "confusion": cm,
        "per_state": per,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--labels", required=True)
    ap.add_argument("--events", required=True)
    a = ap.parse_args()

    r = evaluate(pd.read_csv(a.labels), pd.read_csv(a.events))
    print(f"Accuracy: {r['accuracy']:.1%} on {r['n']} labelled moments")
    print("\nConfusion matrix (rows = truth, columns = prediction):")
    print(r["confusion"].to_string(), "\n")
    print("Per-state metrics:")
    for state, values in r["per_state"].items():
        print(
            f"{state:<15} "
            f"precision={values['precision']:.3f}  "
            f"recall={values['recall']:.3f}  "
            f"F1={values['f1']:.3f}  "
            f"support={values['support']}"
        )


if __name__ == "__main__":
    main()
