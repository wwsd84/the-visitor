"""Cut the eruption column out of a real photograph, for the airburst shot.

Source: Redoubt Volcano, Alaska, eruption column of 21 April 1990, photograph R. Clucas, U.S. Geological Survey
(public domain), via Wikimedia Commons (File:MtRedoubtedit1.jpg). Kept in assets_src/plume_dl/ (git-ignored).

A difference matte: a smooth sky (a quadratic in x and y per channel) is fitted to the photo's sky outside a generous
outline of the column; alpha is how far each pixel is from that sky, and the column's colour is recovered without the
sky in it (fg = sky + (pixel - sky) / alpha). Then graded toward the city plate: less saturated, ash-grey.

    python3 -I scripts/plume_matte.py
Writes public/assets/archive/use/redoubt_plume.png (RGBA, cropped to the column).
"""
import os
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets_src/plume_dl/redoubt.jpg')
OUT = os.path.join(ROOT, 'public/assets/archive/use/redoubt_plume.png')

im = cv2.imread(SRC).astype(np.float32)  # BGR
H, W = im.shape[:2]
k = W / 1280  # the outline below was drawn on a 1280-wide preview
poly = np.array([(0, 160), (60, 150), (230, 40), (600, 5), (860, 0), (1180, 120), (1265, 190), (1262, 320), (1100, 335),
                 (1045, 460), (1050, 505), (800, 525), (785, 640), (640, 700), (430, 700), (420, 525), (215, 505),
                 (215, 440), (300, 400), (110, 335), (0, 250)], np.float32) * k
inside = np.zeros((H, W), np.uint8)
cv2.fillPoly(inside, [poly.astype(np.int32)], 1)
cut = int(640 * k)  # below this the summit and the range: the city skyline covers this part of the column anyway

# sky samples: well outside the outline, above the mountains
far = cv2.dilate(inside, np.ones((41, 41), np.uint8))
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
m = (far == 0) & (yy < cut)
X, Y = xx[m] / W, yy[m] / H
A = np.stack([np.ones_like(X), X, Y, X * X, X * Y, Y * Y], 1)
Xa, Ya = xx / W, yy / H
Aall = np.stack([np.ones_like(Xa), Xa, Ya, Xa * Xa, Xa * Ya, Ya * Ya], -1)
sky = np.zeros_like(im)
for c in range(3):
    coef, *_ = np.linalg.lstsq(A, im[..., c][m], rcond=None)
    sky[..., c] = Aall @ coef
print('sky fit residual', float(np.abs(im[m] - sky[m]).mean()))

# the difference is taken on a smoothed copy: film grain alone must not pass as cloud (it made a speckled fringe)
d = np.linalg.norm(cv2.GaussianBlur(im, (0, 0), 2.2) - sky, axis=-1)
alpha = np.clip((d - 10) / 30, 0, 1)
# a real ash column is opaque: close the holes where the stem's colour is near the sky's, and make the interior solid
closed = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71)))
core = cv2.GaussianBlur(cv2.erode((closed > 0.55).astype(np.float32), np.ones((13, 13), np.uint8)), (0, 0), 6)
alpha = np.maximum(np.where(alpha < 0.12, 0, alpha), core) ** 0.9  # isolated grain specks off
soft = cv2.GaussianBlur(inside.astype(np.float32), (0, 0), 14)
alpha *= soft
alpha *= np.clip((cut - yy) / (60 * k), 0, 1)  # fade out down at the summit
alpha = cv2.GaussianBlur(alpha, (0, 0), 0.8)

fg = sky + (im - sky) / np.maximum(alpha, 0.25)[..., None]  # floor: dividing by a tiny alpha amplified the grain
fg = np.clip(fg, 0, 255)
# grade: sunset salmon to ash grey with a little warmth left, so it sits in the plate's overcast sunset
lum = (fg @ np.array([0.114, 0.587, 0.299], np.float32))[..., None]
fg = lum + (fg - lum) * 0.24
fg = fg * np.array([1.02, 1.0, 1.0], np.float32) * 1.02 + 4

ys, xs = np.where(alpha > 0.02)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
rgba = np.dstack([np.clip(fg, 0, 255), alpha * 255])[y0:y1, x0:x1]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
cv2.imwrite(OUT, (rgba + 0.5).astype(np.uint8))
print('plume', rgba.shape[1], 'x', rgba.shape[0], 'mean alpha', float(alpha[y0:y1, x0:x1].mean()))
