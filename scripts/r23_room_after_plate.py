"""Shot 32, round 23: the aftermath plate, made harder.

Starts from room_after2.jpg (scripts/r22_room_after_plate.py: 29's framing, the left curtain restored) and adds:
  - the window frame bent by the blast: the central mullion bowed into the room, the transom sagging (the pane mattes
    are warped with it, so the holes and the glass left in them follow the bent frame);
  - both curtains caked in plaster dust, heaviest low down and on the folds;
  - the left curtain torn across: the cloth below the tear is cut out as its own layer (room_flap.png) so a draft can
    move it, and the plate behind it is darkened (the shadow behind the cloth shows when it swings).

Writes room_after3.jpg, room_flap.png and *_3.png versions of room_panes, room_remA/B, room_shade, room_edge, room_cracks.
usage: python3 -I scripts/r23_room_after_plate.py
"""
import os, numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'public/assets/ph/plates')
W, H = 1920, 1080
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
# the bend: the mullion bows (x), the transom sags (y)
wx = np.exp(-((X - 1215) / 170) ** 2) * ((X > 930) & (X < 1530))
bow = 17 * np.sin(np.pi * np.clip((Y - 90) / 850, 0, 1)) * wx
sag = 11 * np.sin(np.pi * np.clip((X - 960) / 540, 0, 1)) * np.exp(-((Y - 690) / 140) ** 2) * (X > 930) * (X < 1530)
fade = np.clip((940 - Y) / 30, 0, 1)        # nothing moves below the sill
mx = (X - bow * fade).astype(np.float32); my = (Y - sag * fade).astype(np.float32)
def warp(im):
    return cv2.remap(im, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
for n in ['room_panes', 'room_remA', 'room_remB', 'room_shade', 'room_edge', 'room_cracks']:
    im = cv2.imread(os.path.join(P, n + '.png'), cv2.IMREAD_UNCHANGED)
    cv2.imwrite(os.path.join(P, n + '_3.png'), warp(im))
plate = warp(cv2.imread(os.path.join(P, 'room_after2.jpg'))).astype(np.float32)
cur = cv2.imread(os.path.join(P, 'room_curtains.png'), cv2.IMREAD_UNCHANGED)[..., 3].astype(np.float32) / 255
cur = warp(cur)
# plaster dust caked into the cloth: multi-scale noise, heavier toward the hem and on the lit folds
rng = np.random.default_rng(7)
def noise(s):
    n = rng.random((H // s + 2, W // s + 2)).astype(np.float32)
    return cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC)[:H, :W]
nz = cv2.GaussianBlur(0.45 * noise(20) + 0.35 * noise(60) + 0.2 * noise(200), (0, 0), 3)
lum = plate.mean(2) / 255
low = np.clip((Y - 300) / 700, 0, 1)
cake = np.clip(low ** 1.3 * (0.12 + 0.5 * nz) + 0.18 * lum * low, 0, 0.6) * cur
dust = np.array([150, 166, 182], np.float32)   # BGR: a pale plaster grey-beige
plate = plate * (1 - cake[..., None]) + dust * cake[..., None]
# the tear across the left curtain: a ragged line; below it the cloth is its own layer
xs = np.arange(W, dtype=np.float32)
tear = 650 + 0.22 * (xs - 560) + 7 * np.sin(xs * 0.025) + 3 * np.sin(xs * 0.09 + 1) + 1.5 * np.sin(xs * 0.31)
left = (X < 1000) & (cur > 0.5)
flap_a = (left & (Y > tear[None, :])).astype(np.float32)
# a ragged hem on the flap (torn, not cut)
hem = 1012 + 6 * np.sin(xs * 0.03) + 4 * np.sin(xs * 0.11 + 2) + 2 * np.sin(xs * 0.37)
flap_a *= (Y < hem[None, :])
# frayed edge along the tear: a few thin threads hang from it
for x in np.where(rng.random(W) < 0.05)[0]:
    if x < 570 or x > 980: continue
    y0 = int(tear[x]); L = int(rng.integers(3, 12))
    if left[y0 - L:y0, x].all(): flap_a[y0 - L:y0, x] = 0.8
flap_a = cv2.GaussianBlur(flap_a, (0, 0), 0.8)
flap = np.dstack([plate, flap_a[..., None] * 255]).astype(np.uint8)
cv2.imwrite(os.path.join(P, 'room_flap.png'), flap)
# behind the flap: the shadowed space behind the cloth, and the gap of the tear dark
inside = cv2.erode(cur, np.ones((7, 7), np.uint8)) * (X < 1000)
under = np.clip(cv2.dilate(flap_a, np.ones((15, 15), np.uint8)), 0, 1) * inside
plate = plate * (1 - 0.6 * under[..., None])
cv2.imwrite(os.path.join(P, 'room_after3.jpg'), np.clip(plate, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
print('ok')
