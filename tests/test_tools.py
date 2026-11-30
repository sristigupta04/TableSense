import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from tools.draw_zones import ZoneEditor
from tools.make_history import simulate


def test_zone_editor_flow():
    ed = ZoneEditor(["T01", "T02"])
    for p in [(0, 0), (10, 0), (10, 10)]:
        ed.add_point(*p)
    ed.undo(); ed.add_point(10, 10); ed.add_point(0, 10)
    assert ed.finish() and ed.current_name == "T02"
    assert not ed.finish()                      # fewer than 3 points
    ed.skip()
    assert ed.current_name is None and list(ed.zones) == ["T01"]


def test_history_simulation_is_consistent():
    ev = simulate(weeks=1, seed=1, tz_offset_min=0, peak_rate=9)
    assert len(ev) > 100
    by_table = {}
    for e in sorted(ev, key=lambda e: e["ts"]):
        by_table.setdefault(e["table_id"], []).append(e["state"])
    for states in by_table.values():            # every table goes OCCUPIED -> EATING -> NEEDS_CLEARING -> READY repeatedly
        assert states[:4] == ["OCCUPIED", "EATING", "NEEDS_CLEARING", "READY"]
        assert len(states) % 4 == 0
