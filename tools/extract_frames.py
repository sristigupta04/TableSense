"""Save every Nth second of a video as JPG frames, ready for labelling (Roboflow / CVAT).

  python tools/extract_frames.py --source data/clip1.mp4 --every 5 --out data/frames
"""
import argparse
from pathlib import Path


def main():
    import cv2
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True)
    ap.add_argument("--every", type=float, default=5.0, help="seconds between saved frames")
    ap.add_argument("--out", default="data/frames")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(a.source)
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    step, i, n = max(1, int(fps * a.every)), 0, 0
    stem = Path(a.source).stem
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if i % step == 0:
            cv2.imwrite(str(out / f"{stem}_{i:07d}.jpg"), frame); n += 1
        i += 1
    print(f"saved {n} frames to {out}")


if __name__ == "__main__":
    main()
