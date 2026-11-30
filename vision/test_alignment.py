import cv2
import numpy as np

ref = cv2.imread("data/calibration/reference.jpg")
cur = cv2.imread("data/calibration/zoom_test.jpg")

if ref is None or cur is None:
    raise SystemExit("Reference or test image missing")

orb = cv2.ORB_create(nfeatures=5000)

g1 = cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY)
g2 = cv2.cvtColor(cur, cv2.COLOR_BGR2GRAY)

k1, d1 = orb.detectAndCompute(g1, None)
k2, d2 = orb.detectAndCompute(g2, None)

matcher = cv2.BFMatcher(cv2.NORM_HAMMING)
pairs = matcher.knnMatch(d2, d1, k=2)

good = [m for m, n in pairs if m.distance < 0.75 * n.distance]

print("Reference features:", len(k1))
print("Current features:", len(k2))
print("Good matches:", len(good))

if len(good) < 10:
    raise SystemExit("Not enough matches for reliable alignment")

src = np.float32([k2[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
dst = np.float32([k1[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)

H, mask = cv2.findHomography(src, dst, cv2.RANSAC, 5.0)

if H is None:
    raise SystemExit("Alignment failed")

inliers = int(mask.sum())
print("Reliable matching inliers:", inliers, "/", len(good))

warped = cv2.warpPerspective(cur, H, (ref.shape[1], ref.shape[0]))
preview = cv2.addWeighted(ref, 0.5, warped, 0.5, 0)

cv2.imwrite("data/calibration/aligned_test.jpg", warped)
cv2.imwrite("data/calibration/alignment_preview.jpg", preview)

print("Saved: data/calibration/alignment_preview.jpg")
