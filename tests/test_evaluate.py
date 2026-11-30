import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd

from vision.evaluate import evaluate


def test_evaluate_accuracy_and_confusion():
    events = pd.DataFrame({"time_s": [15, 100], "table_id": ["T01", "T01"], "state": ["OCCUPIED", "NEEDS_CLEARING"], "people": [2, 0]})
    labels = pd.DataFrame({"table_id": ["T01"] * 4, "time_s": [5, 50, 120, 130], "state": ["FREE", "OCCUPIED", "NEEDS_CLEARING", "READY"]})
    r = evaluate(labels, events)
    assert r["n"] == 4 and r["accuracy"] == 0.75
    assert r["confusion"].loc["READY", "NEEDS_CLEARING"] == 1
    assert r["per_state"]["OCCUPIED"]["recall"] == 1.0
