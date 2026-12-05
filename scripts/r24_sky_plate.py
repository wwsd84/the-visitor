"""Shot 16, round 24: one registered sky plate for the blink (positive, white stars on black).

Round 23's motion review (5/10): the four exposures were not registered (the field flickered at 5 Hz), the room and two
title beats came first, and the dot was lost. This round there is no room and only ONE plate: the real Rubin image of
the Trifid and Lagoon field (NSF-DOE Vera C. Rubin Observatory, CC BY 4.0), graded so the sky goes to black. The
composition (src/v2/BlinkMacro.tsx) holds a tight crop on a dark lane of stars at the top right while the clock and the
chapter card play, steps one bright point across four positions over the identical pixels, boxes it, and pulls back to
the whole plate.

Also finds the lane: four positions in source pixels with no star brighter than the point anywhere near them.

usage: python3 -I scripts/r24_sky_plate.py <out.webp>
"""
import os, sys, numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public/assets/archive/use/rubin_trifid_lagoon_10k.jpg')
out = sys.argv[1]
im = cv2.imread(SRC).astype(np.float32) / 255           # BGR, 4096 x 2512
H, W = im.shape[:2]
# grade: sky to black (local background subtracted gently), stars kept, colour a little restrained
lum = im @ np.array([0.114, 0.587, 0.299], np.float32)
bg = cv2.GaussianBlur(cv2.medianBlur((lum * 255).astype(np.uint8), 41).astype(np.float32) / 255, (0, 0), 25)
g = np.clip(im - 0.55 * bg[..., None], 0, 1)             # keeps the nebulae, darkens the dusty sky between stars
g = np.clip((g - 0.035) / 0.9, 0, 1) ** 1.12
l2 = g @ np.array([0.114, 0.587, 0.299], np.float32)
g = l2[..., None] + (g - l2[..., None]) * 0.8
cv2.imwrite(out, (np.clip(g, 0, 1) * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 95])

# the lane: top-right dark region; step per exposure in source px
STEP = np.array([20.0, -8.0])
pts = cv2.GaussianBlur(np.clip(lum - bg, 0, None), (0, 0), 2)
best = []
for x in range(3250, 3850, 6):
    for y in range(160, 520, 6):
        s = 0.0
        for e in range(4):
            px, py = int(x + STEP[0] * e), int(y + STEP[1] * e)
            s = max(s, float(pts[py - 22:py + 22, px - 22:px + 22].max()))
        # prefer a lane with stars round it (a real field) but none near the point
        best.append((s, x, y))
best.sort()
print('lane candidates (max nearby star, x, y):', best[:6])
