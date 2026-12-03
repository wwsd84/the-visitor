"""Cut the real Chelyabinsk smoke trail out of its sky, for the title (the trail behind the words is the real one).

Source: public/assets/archive/use/chelyabinsk_2013_trail_from_drama_theatre.jpg (Alex Alishevskikh / A. Plekhanov,
credited as in Archive.tsx). The sky there is a smooth blue gradient, so a difference matte is clean: fit a quadratic sky
per channel outside a dilated trail mask, alpha from the distance to that sky, the trail's colour recovered without the
sky in it, graded to a dim, warm, lit-from-below smoke for a night title.

    python3 -I scripts/trail_matte.py
Writes public/assets/archive/use/chelyabinsk_trail_matte.png (RGBA, night grade, for the title) and
chelyabinsk_trail_day.png (its own daylight colour, for the Chelyabinsk sky shot), and prints where the head sits.
"""
import os
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public/assets/archive/use/chelyabinsk_2013_trail_from_drama_theatre.jpg')
OUT = os.path.join(ROOT, 'public/assets/archive/use/chelyabinsk_trail_matte.png')

im = cv2.imread(SRC).astype(np.float32)  # BGR
H, W = im.shape[:2]
# first guess at the trail: red well above the blue sky's red
blur = cv2.GaussianBlur(im, (0, 0), 3)
rough = (blur[..., 2] > 110).astype(np.uint8)
rough[: int(H * 0.0)] = 0
rough[:, int(W * 0.94):][: int(H * 0.2)] = 0  # the building corner at top right
far = cv2.dilate(rough, np.ones((61, 61), np.uint8))
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
m = (far == 0) & ~((xx > W * 0.93) & (yy < H * 0.2))
X, Y = xx[m] / W, yy[m] / H
A = np.stack([np.ones_like(X), X, Y, X * X, X * Y, Y * Y], 1)
Aall = np.stack([np.ones_like(xx), xx / W, yy / H, (xx / W) ** 2, xx * yy / (W * H), (yy / H) ** 2], -1)
sky = np.zeros_like(im)
for c in range(3):
    coef, *_ = np.linalg.lstsq(A, im[..., c][m], rcond=None)
    sky[..., c] = Aall @ coef
print('sky residual', float(np.abs(im[m] - sky[m]).mean()))
d = np.linalg.norm(cv2.GaussianBlur(im, (0, 0), 1.5) - sky, axis=-1)
alpha = np.clip((d - 14) / 90, 0, 1)
alpha[(xx > W * 0.93) & (yy < H * 0.2)] = 0
alpha *= cv2.GaussianBlur(far.astype(np.float32), (0, 0), 12)  # nothing far from the trail (sensor noise, dust)
alpha = cv2.GaussianBlur(alpha, (0, 0), 0.7)
fg = sky + (im - sky) / np.maximum(alpha, 0.3)[..., None]
fg = np.clip(fg, 0, 255)
# daylight version: the photo's own pixels. Its sky is blue like the plate's, so where the smoke is thin the bit of sky in
# a pixel blends in; recovering the colour by dividing by a small alpha made the shadowed smoke muddy with a dark fringe
day = im.copy()
# night grade: the smoke keeps its own shading (the lit puffs, the shadowed undersides), desaturated, darker, warm
lum = (fg @ np.array([0.114, 0.587, 0.299], np.float32))[..., None]
fg = lum + (fg - lum) * 0.35
fg = fg * np.array([0.78, 0.9, 1.04], np.float32)  # BGR: warmer
ys, xs = np.where(alpha > 0.02)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
rgba = np.dstack([np.clip(fg, 0, 255), alpha * 255])[y0:y1, x0:x1]
cv2.imwrite(OUT, (rgba + 0.5).astype(np.uint8))
cv2.imwrite(OUT.replace('_matte.png', '_day.png'), (np.dstack([day, alpha * 255])[y0:y1, x0:x1] + 0.5).astype(np.uint8))
# the head: the right-most column with real smoke in it
col = np.where((alpha > 0.3).any(0))[0].max()
hy = float(np.mean(np.where(alpha[:, col - 6:col + 1] > 0.3)[0]))
print('crop', x0, y0, x1, y1, 'size', x1 - x0, y1 - y0, 'head (in crop)', col - x0, round(hy - y0))
