"""Shot 29, round 20: the windowless block in front of the tower read as an untextured grey slab (a placeholder) once
graded. It is a real wall, stained and weathered: a local-contrast pass (CLAHE on luminance, strongest on the city and
none on the sky) brings its stains, streaks and panel joints up so it reads as concrete. Writes airburst_lc.jpg and
airburst_fg_lc.png next to the originals (gitignored, like them).

usage: python3 -I scripts/r20_airburst_plate.py
"""
import os, numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PL = os.path.join(ROOT, 'public/assets/ph/plates')
im = cv2.imread(os.path.join(PL, 'airburst.jpg'))
fg = cv2.imread(os.path.join(PL, 'airburst_fg.png'), cv2.IMREAD_UNCHANGED)
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)
Lc = lab[:, :, 0]
cl = cv2.createCLAHE(clipLimit=3.2, tileGridSize=(24, 14)).apply(Lc)
# a fine detail boost on top (stains, joints), from a high-pass of the original
f32 = Lc.astype(np.float32)
hp = f32 - cv2.GaussianBlur(f32, (0, 0), 6)
m = cv2.GaussianBlur(fg[:, :, 3].astype(np.float32) / 255, (0, 0), 3)
# the flat, bright slab gets the most: weight by low local variance
var = cv2.GaussianBlur(hp * hp, (0, 0), 40)
flat = np.clip(1.0 - var / (np.percentile(var, 60) + 1e-3), 0, 1)
k = m * (0.55 + 0.45 * flat)
newL = f32 * (1 - k) + (cl.astype(np.float32) + 1.8 * hp * flat) * k
lab[:, :, 0] = np.clip(newL, 0, 255).astype(np.uint8)
out = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
cv2.imwrite(os.path.join(PL, 'airburst_lc.jpg'), out, [cv2.IMWRITE_JPEG_QUALITY, 94])
fg2 = fg.copy(); fg2[:, :, :3] = out
cv2.imwrite(os.path.join(PL, 'airburst_fg_lc.png'), fg2)
print('ok')
