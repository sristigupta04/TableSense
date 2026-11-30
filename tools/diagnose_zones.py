import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import cv2
from ultralytics import YOLO
from vision.zones import Zones

model = YOLO("yolo11s.pt")
zones = Zones.load("vision/zones_restaurant_seating_v2.json")
cap = cv2.VideoCapture("data/raw/restaurant_demo.mp4")

colors = {
    "T01": (0,255,0), "T02": (255,0,0),
    "T03": (0,255,255), "T04": (255,0,255),
    "T05": (0,165,255), "T06": (255,255,0),
    "DOOR": (200,200,200)
}

for sec in [0, 5, 10, 15, 20, 25, 30, 35, 40]:
    cap.set(cv2.CAP_PROP_POS_MSEC, sec * 1000)
    ok, frame = cap.read()
    if not ok:
        continue

    result = model.predict(frame, classes=[0], conf=0.35, verbose=False)[0]

    for name, poly in zones._polys.items():
        import numpy as np
        pts = np.array(poly.exterior.coords, dtype=np.int32)
        cv2.polylines(frame, [pts], True, colors.get(name,(255,255,255)), 2)
        x, y = pts[0]
        cv2.putText(frame, name, (x, y-8),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7,
                    colors.get(name,(255,255,255)), 2)

    if result.boxes is not None:
        for box in result.boxes.xyxy.cpu().numpy():
            x1, y1, x2, y2 = map(int, box)
            px = (x1+x2)//2
            py = int(y1 + 0.85 * (y2-y1))
            counts = zones.count([(px,py)])
            matched = next((k for k,v in counts.items() if v), "OUTSIDE")

            cv2.rectangle(frame,(x1,y1),(x2,y2),(255,255,255),2)
            cv2.circle(frame,(px,py),7,(0,0,255),-1)
            cv2.putText(frame,matched,(x1,max(20,y1-8)),
                        cv2.FONT_HERSHEY_SIMPLEX,0.6,(0,0,255),2)

    cv2.putText(frame,f"Time: {sec}s",(15,30),
                cv2.FONT_HERSHEY_SIMPLEX,0.8,(255,255,255),2)

    cv2.imwrite(f"data/processed/diagnostic_{sec:02d}s.jpg",frame)

cap.release()
print("Diagnostic images saved in data/processed/")
