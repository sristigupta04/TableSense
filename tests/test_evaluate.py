import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd
import pytest

from vision.evaluate import evaluate


def test_evaluate_accuracy_and_confusion():
    events = pd.DataFrame({
        "time_s": [15, 100],
        "table_id": ["T01", "T01"],
        "state": ["OCCUPIED", "NEEDS_CLEARING"],
        "people": [2, 0],
    })
    labels = pd.DataFrame({
        "table_id": ["T01"] * 4,
        "time_s": [5, 50, 120, 130],
        "state": ["FREE", "OCCUPIED", "NEEDS_CLEARING", "READY"],
    })
    result = evaluate(labels, events)
    assert result["n"] == 4 and result["accuracy"] == 0.75
    assert result["confusion"].loc["READY", "NEEDS_CLEARING"] == 1
    assert result["per_state"]["OCCUPIED"]["recall"] == 1.0
    assert "f1" in result["per_state"]["OCCUPIED"]


def test_evaluate_computes_precision_recall_and_f1_correctly():
    labels = pd.DataFrame([
        {"table_id": "T01", "time_s": 1, "state": "FREE"},
        {"table_id": "T02", "time_s": 1, "state": "OCCUPIED"},
        {"table_id": "T03", "time_s": 1, "state": "OCCUPIED"},
        {"table_id": "T04", "time_s": 1, "state": "EATING"},
        {"table_id": "T05", "time_s": 1, "state": "NEEDS_CLEARING"},
        {"table_id": "T06", "time_s": 1, "state": "READY"},
    ])
    events = pd.DataFrame([
        {"table_id": "T01", "time_s": 0, "state": "FREE"},
        {"table_id": "T02", "time_s": 0, "state": "FREE"},
        {"table_id": "T03", "time_s": 0, "state": "OCCUPIED"},
        {"table_id": "T04", "time_s": 0, "state": "EATING"},
        {"table_id": "T05", "time_s": 0, "state": "READY"},
        {"table_id": "T06", "time_s": 0, "state": "READY"},
    ])

    result = evaluate(labels, events)

    assert result["accuracy"] == 0.667
    assert result["n"] == 6
    assert result["per_state"]["FREE"] == {
        "precision": 0.5, "recall": 1.0, "f1": 0.667, "support": 1
    }
    assert result["per_state"]["OCCUPIED"] == {
        "precision": 1.0, "recall": 0.5, "f1": 0.667, "support": 2
    }
    assert result["per_state"]["NEEDS_CLEARING"] == {
        "precision": 0.0, "recall": 0.0, "f1": 0.0, "support": 1
    }


def test_evaluate_rejects_empty_labels():
    labels = pd.DataFrame(columns=["table_id", "time_s", "state"])
    events = pd.DataFrame(columns=["table_id", "time_s", "state"])

    with pytest.raises(ValueError, match="no labelled moments"):
        evaluate(labels, events)


def test_evaluate_rejects_missing_columns():
    labels = pd.DataFrame([{"table_id": "T01", "time_s": 1}])
    events = pd.DataFrame(columns=["table_id", "time_s", "state"])

    with pytest.raises(ValueError, match="state"):
        evaluate(labels, events)
