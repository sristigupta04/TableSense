"""Draw table zones on a video frame (needs a screen). Creates vision/zones.json.

  python tools/draw_zones.py --source data/clip1.mp4 --out vision/zones.json
  python tools/draw_zones.py --source data/clip1.mp4 --tables T01 T02 T03 --door

Mouse: LEFT click = add corner      Keys: ENTER/SPACE = finish this table   z = undo point
       s = skip table               q = save and quit
Include the chairs in each polygon: people sit on the chairs, not on the table.
"""
import argparse
import json
from pathlib import Path


class ZoneEditor:
    """Pure logic (no GUI) so it can be tested."""

    def __init__(self, names):
        self.names, self.idx, self.zones, self.cur = list(names), 0, {}, []

    @property
    def current_name(self):
        return self.names[self.idx] if self.idx < len(self.names) else None

    def add_point(self, x, y):
        if self.current_name:
            self.cur.append([int(x), int(y)])

    def undo(self):
        if self.cur:
            self.cur.pop()

    def finish(self):
        if len(self.cur) >= 3 and self.current_name:
            self.zones[self.current_name] = self.cur
            self.cur, self.idx = [], self.idx + 1
            return True
        return False

    def skip(self):
        if self.current_name:
            self.cur, self.idx = [], self.idx + 1


def main():
    import cv2
    import numpy as np
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True)
    ap.add_argument("--out", default="vision/zones.json")
    ap.add_argument("--tables", nargs="*", default=[f"T{i:02d}" for i in range(1, 9)])
    ap.add_argument("--door", action="store_true", help="also draw the DOOR/queue zone")
    ap.add_argument("--frame", type=int, default=30, help="which frame number to draw on")
    ap.add_argument("--append", action="store_true", help="load existing zones and add new ones")
    a = ap.parse_args()

    cap = cv2.VideoCapture(int(a.source) if a.source.isdigit() else a.source)
    cap.set(cv2.CAP_PROP_POS_FRAMES, a.frame)
    ok, frame = cap.read()
    if not ok:
        raise SystemExit("cannot read a frame from the source")
    h, w = frame.shape[:2]
    scale = min(800 / w, 450 / h, 1.0)
    display_w, display_h = int(w * scale), int(h * scale)
    ed = ZoneEditor(a.tables + (["DOOR"] if a.door else []))
    if a.append:
        out_path = Path(a.out)
        if not out_path.exists():
            raise SystemExit("Existing zones file not found")
        saved = json.loads(out_path.read_text(encoding="utf-8"))
        if saved.get("frame_size") != [w, h]:
            raise SystemExit("Frame size mismatch. Use the same video resolution.")
        ed.zones.update(saved.get("zones", {}))

    def on_mouse(ev, x, y, *_):
        if ev == cv2.EVENT_LBUTTONDOWN:
            ed.add_point(round(x / scale), round(y / scale))

    cv2.namedWindow("draw zones", cv2.WINDOW_NORMAL)
    cv2.resizeWindow("draw zones", display_w, display_h)
    cv2.setMouseCallback("draw zones", on_mouse)
    while True:
        vis = frame.copy()
        for name, pts in ed.zones.items():
            cv2.polylines(vis, [np.array(pts, np.int32)], True, (0, 220, 120), 2)
            cv2.putText(vis, name, tuple(pts[0]), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 220, 120), 2)
        if ed.cur:
            cv2.polylines(vis, [np.array(ed.cur, np.int32)], False, (0, 160, 255), 2)
            for p in ed.cur:
                cv2.circle(vis, tuple(p), 4, (0, 160, 255), -1)
        msg = f"Draw: {ed.current_name}  (click corners, ENTER=done, z=undo, s=skip, q=save+quit)" if ed.current_name else "All done - press q to save"
        cv2.putText(vis, msg, (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        cv2.imshow("draw zones", cv2.resize(vis, (display_w, display_h)))
        k = cv2.waitKey(30) & 0xFF
        if k in (13, 32):
            ed.finish()
        elif k == ord("z"):
            ed.undo()
        elif k == ord("s"):
            ed.skip()
        elif k == ord("q"):
            break
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps({"frame_size": [w, h], "zones": ed.zones}, indent=2))
    print(f"saved {len(ed.zones)} zones to {a.out}")


if __name__ == "__main__":
    main()
