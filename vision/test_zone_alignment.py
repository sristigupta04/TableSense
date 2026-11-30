import cv2
import json
import numpy as np

reference = cv2.imread("data/calibration/zones_reference.jpg")
current = cv2.imread("data/calibration/zoom_test.jpg")

if reference is None or current is None:
    raise SystemExit("Reference or current image missing")

with open("vision/zones.json", "r") as f:
    data = json.load(f)

orb = cv2.ORB_create(nfeatures=8000)

gray_ref = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
gray_cur = cv2.cvtColor(current, cv2.COLOR_BGR2GRAY)

kp_ref, des_ref = orb.detectAndCompute(gray_ref, None)
kp_cur, des_cur = orb.detectAndCompute(gray_cur, None)

if des_ref is None or des_cur is None:
    raise SystemExit("Not enough image features")

matcher = cv2.BFMatcher(cv2.NORM_HAMMING)
pairs = matcher.knnMatch(des_cur, des_ref, k=2)
good = [m for m, n in pairs if m.distance < 0.75 * n.distance]

print("Good matches:", len(good))

if len(good) < 30:
    raise SystemExit("Insufficient matches. Do not use transformed zones.")

src = np.float32([kp_cur[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
dst = np.float32([kp_ref[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)

H, mask = cv2.findHomography(src, dst, cv2.RANSAC, 5.0)

if H is None:
    raise SystemExit("Homography estimation failed")

inliers = int(mask.sum())
ratio = inliers / len(good)

print("Inliers:", inliers)
print("Inlier ratio:", round(ratio, 3))

if inliers < 30 or ratio < 0.25:
    raise SystemExit("Alignment not reliable. No zones transformed.")

# H maps current image coordinates to reference coordinates.
# Invert it to transfer reference zones onto the current image.
H_inv = np.linalg.inv(H)

preview = current.copy()

for table_id, points in data["zones"].items():
    polygon = np.array(points, dtype=np.float32).reshape(-1, 1, 2)

    transformed = cv2.perspectiveTransform(polygon, H_inv)
    transformed = np.round(transformed).astype(np.int32)

    cv2.polylines(preview, [transformed], True, (0, 255, 0), 3)

    x, y = transformed[0][0]
    cv2.putText(
        preview, table_id, (int(x), int(y) - 10),
        cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 0), 2
    )

cv2.imwrite("data/calibration/transformed_zones.jpg", preview)
print("SUCCESS: data/calibration/transformed_zones.jpg")
