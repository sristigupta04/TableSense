"""Fine-tune YOLO on your own labelled frames (e.g. to detect 'plate', 'cup', 'staff').

1. python tools/extract_frames.py --source data/clip1.mp4 --every 5 --out data/frames
2. Label them in Roboflow or CVAT, export in "YOLOv8/YOLO11" format, unzip to data/dataset/
3. Check vision/dataset.yaml points to it
4. python -m vision.train --epochs 50
5. Use the result:  python -m vision.run --model runs/detect/tablesense/weights/best.pt ...
"""
import argparse


def main():
    from ultralytics import YOLO
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="yolo11s.pt")
    ap.add_argument("--data", default="vision/dataset.yaml")
    ap.add_argument("--epochs", type=int, default=50)
    ap.add_argument("--imgsz", type=int, default=960)
    ap.add_argument("--batch", type=int, default=8)
    ap.add_argument("--device", default=None)
    a = ap.parse_args()
    model = YOLO(a.base)
    model.train(data=a.data, epochs=a.epochs, imgsz=a.imgsz, batch=a.batch, device=a.device, name="tablesense", patience=15)
    print(model.val())


if __name__ == "__main__":
    main()
