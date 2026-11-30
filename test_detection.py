import cv2
from ultralytics import YOLO

model = YOLO("yolo11s.pt")
cap = cv2.VideoCapture("data/raw/restaurant_demo.mp4")

print("\nTime | People detected")
print("----------------------")

for sec in [0, 5, 10, 15, 20, 25, 30, 35, 40]:
    cap.set(cv2.CAP_PROP_POS_MSEC, sec * 1000)
    ok, frame = cap.read()

    if ok:
        result = model.predict(frame, classes=[0], conf=0.35, verbose=False)
        print(f"{sec:2} sec | {len(result[0].boxes)}")

cap.release()
