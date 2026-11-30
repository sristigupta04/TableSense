import cv2
import json
from ultralytics import YOLO
from vision.zones import Zones

model = YOLO("yolo11s.pt")

with open("vision/zones_restaurant_seating_v2.json", "r") as f:
    zone_data = json.load(f)

zones = Zones(zone_data["zones"], zone_data["frame_size"])
cap = cv2.VideoCapture("data/raw/restaurant_demo.mp4")

print("\nTime | " + " | ".join(zones.table_ids))
print("-" * 65)

for sec in [0, 5, 10, 15, 20, 25, 30, 35, 40]:
    cap.set(cv2.CAP_PROP_POS_MSEC, sec * 1000)
    ok, frame = cap.read()

    if not ok:
        continue

    result = model.predict(frame, classes=[0], conf=0.35, verbose=False)[0]
    points = []

    if result.boxes is not None:
        for box in result.boxes.xyxy.cpu().numpy():
            x1, y1, x2, y2 = box
            px = (x1 + x2) / 2
            py = y1 + 0.85 * (y2 - y1)
            points.append((px, py))

    counts = zones.count(points)
    print(f"{sec:2} sec | " + " | ".join(str(counts.get(t, 0)) for t in zones.table_ids))

cap.release()
