"""Draws zones, boxes and table states on a frame (for --show / --save, and for your demo video)."""
import cv2
import numpy as np

COLORS = {  # BGR
    "FREE": (120, 200, 90), "READY": (180, 210, 40), "OCCUPIED": (255, 140, 40),
    "EATING": (255, 170, 80), "NEEDS_CLEARING": (30, 170, 245),
}


def draw(frame, pipeline):
    z = pipeline.zones
    for tid, pts in z.raw.items():
        sx, sy = z._scale
        poly = np.array([(x * sx, y * sy) for x, y in pts], np.int32)
        if tid == z.DOOR:
            col, label = (200, 200, 200), f"DOOR queue={pipeline.queue_count}"
        else:
            m = pipeline.machines.get(tid)
            col = COLORS.get(m.state, (255, 255, 255)) if m else (255, 255, 255)
            label = f"{tid} {m.state} p={pipeline.last_counts.get(tid, 0)}" if m else tid
        overlay = frame.copy()
        cv2.fillPoly(overlay, [poly], col)
        cv2.addWeighted(overlay, 0.25, frame, 0.75, 0, frame)
        cv2.polylines(frame, [poly], True, col, 2)
        cv2.putText(frame, label, tuple(poly[0]), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2, cv2.LINE_AA)
    det = pipeline.last_det
    if det:
        for x1, y1, x2, y2, tid in det.boxes_people:
            cv2.rectangle(frame, (int(x1), int(y1)), (int(x2), int(y2)), (255, 255, 255), 1)
            if tid is not None:
                cv2.putText(frame, f"#{tid}", (int(x1), int(y1) - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
        for x1, y1, x2, y2, _ in det.boxes_dishes:
            cv2.rectangle(frame, (int(x1), int(y1)), (int(x2), int(y2)), (0, 200, 255), 1)
    return frame
