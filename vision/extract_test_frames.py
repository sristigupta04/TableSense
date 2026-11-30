import cv2

video = "data/raw/clip02.mp4"

for sec in [30, 60, 120]:
    cap = cv2.VideoCapture(video)
    cap.set(cv2.CAP_PROP_POS_MSEC, sec * 1000)
    ok, frame = cap.read()

    if ok:
        path = f"data/calibration/clip02_{sec}s.jpg"
        cv2.imwrite(path, frame)
        print("Saved:", path)
    else:
        print("Failed:", sec)

    cap.release()
