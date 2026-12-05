"""32 (round 24), part B: the floor of the wrecked room, close up, for the insert of the dropped phone.

Writes public/assets/ph/plates/macro_floor.jpg (1920x1080) and macro_slab.png (the large piece's light alone): the floor seen from about 30 cm, looking steeply down,
with the phone left out (it is drawn on top in EmptyRoom.tsx through the same floor-to-screen homography, FLOOR_Q).

  * boards: Poly Haven "wood_floor" (CC0), laid in perspective (one texture tile = 1.0 m), turned 18 degrees to the
    view, raked by the dusty light from the window (top of frame) through its normal map, and graded to the room
  * plaster dust over it, in drifts, from fbm noise
  * glass, from a real photograph (Paris 2004, CC0, Wikimedia Commons: "Broken window glass on apartment floor after
    break-in by firefighters due to water leak, Paris 2004.jpg"; assets_src/r18_glass/paris_floor_glass.jpg): its
    large flat piece, moved over as its own light (photo minus its blurred floor), at three places, and its field of
    small fragments laid over the boards
  * depth of field: sharp in a band through the phone, softening toward the far boards and the near edge

python3 -I scripts/r24_phone_macro_plate.py
"""
import os, numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1920, 1080
# floor quad (metres: X across, Z away from the camera) -> screen corners; EmptyRoom.tsx has the same numbers
FLOOR_Q = [(-0.10, 0.0), (0.10, 0.0), (0.14, 0.22), (-0.14, 0.22)]   # steep, close: the phone fills a third of the frame
SCR_Q = [(0, H), (W, H), (W, 0), (0, 0)]
Hfs = cv2.getPerspectiveTransform(np.float32(FLOOR_Q), np.float32(SCR_Q))
Hsf = np.linalg.inv(Hfs)
rng = np.random.default_rng(24)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
P = np.stack([xx, yy, np.ones_like(xx)], -1) @ Hsf.T
X, Z = P[..., 0] / P[..., 2], P[..., 1] / P[..., 2]

# ---------------------------------------------------------------- the boards
tex = cv2.imread(os.path.join(ROOT, 'public/assets/ph/tex/wood_floor/diff.jpg')).astype(np.float32)
nor = cv2.imread(os.path.join(ROOT, 'public/assets/ph/tex/wood_floor/nor.jpg')).astype(np.float32) / 255
th = np.deg2rad(18)
U = (X * np.cos(th) - Z * np.sin(th)) * 2048 + 700
V = (X * np.sin(th) + Z * np.cos(th)) * 2048 + 300
mu, mv = (U % 2048).astype(np.float32), (V % 2048).astype(np.float32)
floor = cv2.remap(tex, mu, mv, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
n = cv2.remap(nor, mu, mv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) * 2 - 1      # BGR -> (z, y, x)
nx, ny = n[..., 2], n[..., 1]
# the light comes from the window, beyond the top of the frame and a little right: the grain's ridges catch it
rake = 1 + 1.1 * (0.35 * nx * np.cos(th) - 0.94 * ny)
lum = floor.mean(2, keepdims=True)
floor = (0.55 * floor + 0.45 * lum) * np.array([0.82, 0.9, 1.0], np.float32)          # greyed toward the room's floor
floor = floor * rake[..., None]


def fbm(sig, seed):
    r = np.random.default_rng(seed)
    out = sum(cv2.GaussianBlur(r.standard_normal((H, W)).astype(np.float32), (0, 0), s) * w for s, w in ((sig, 1), (sig / 3, 0.5), (sig / 9, 0.25), (sig / 27, 0.12)))
    return out / (out.std() + 1e-6)


# ---------------------------------------------------------------- plaster dust, in drifts
d = cv2.GaussianBlur(fbm(160, 1), (0, 0), 25)
d = d / (d.std() + 1e-6)
drift = np.clip(0.42 + 0.12 * d, 0, 1)                   # a fine even film, thicker in soft drifts
grain = np.clip(cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 0.8) * 0.9 + 0.5, 0, 1)
dust_a = np.clip(drift * (0.7 + 0.3 * grain), 0, 0.8)[..., None]
plaster = np.array([168, 180, 192], np.float32)
out = floor * (1 - dust_a) + plaster * dust_a * (0.8 + 0.2 * rake[..., None])

# ---------------------------------------------------------------- glass, from the photograph
ph = cv2.imread(os.path.join(ROOT, 'assets_src/r18_glass/paris_floor_glass.jpg')).astype(np.float32)
bg = cv2.GaussianBlur(cv2.medianBlur(ph.astype(np.uint8), 41).astype(np.float32), (0, 0), 6)
dev = ph - bg
dl = dev.mean(2)
slab = np.array([(522, 456), (657, 409), (782, 425), (736, 502), (657, 490)], np.int32)
sm = np.zeros(ph.shape[:2], np.float32); cv2.fillPoly(sm, [slab], 1); sm = cv2.GaussianBlur(cv2.dilate(sm, np.ones((5, 5))), (0, 0), 1.5)
x0, y0, x1, y1 = 515, 400, 790, 510
gm = cv2.GaussianBlur(np.abs(cv2.Laplacian(dl, cv2.CV_32F, ksize=3)), (0, 0), 1.2)
edge_w = np.clip(gm / 6, 0, 1)
sl_dev = dev[y0:y1, x0:x1] * (sm[y0:y1, x0:x1] * (0.3 + 0.7 * edge_w[y0:y1, x0:x1]))[..., None]
sl_m = sm[y0:y1, x0:x1]


def put(cx, cy, scale, ang, flip, gain, sy=1.0):
    global out
    dd, m = sl_dev.copy(), sl_m.copy()
    if flip: dd, m = dd[:, ::-1], m[:, ::-1]
    h, w = m.shape
    M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, scale)
    M[1] *= sy                                         # squashed into the floor's perspective
    M[0, 2] += cx - w / 2 * 1; M[1, 2] += cy - h / 2 * sy
    dw = cv2.warpAffine(dd, M, (W, H)); mw = cv2.warpAffine(m, M, (W, H))[..., None]
    # under the glass the floor is darker and a touch green; the glass's own light on top
    out = out * (1 - 0.22 * mw) + np.array([80, 92, 76], np.float32) * 0.22 * mw + dw * gain


put(1560, 300, 1.25, -24, False, 1.5, 0.75)     # far right, past the phone
put(330, 820, 2.3, 16, True, 1.4, 0.8)          # near left: big, it will fall out of focus
put(1350, 760, 1.5, -64, False, 1.6, 0.8)       # by the phone's right edge
put(560, 250, 0.9, 40, True, 1.3, 0.7)

# the field of small fragments: the photograph's floor between the chair and the large piece, laid over the boards
fx = np.clip((dl - 14) / 22, 0, 1) * (cv2.GaussianBlur(np.abs(dl), (0, 0), 1) > 8)
fx[400:520, 500:800] = 0
fx[:180] = 0                                                    # (not the chair's feet)
srcq = np.float32([[60, 150], [900, 150], [960, 400], [0, 400]])
for dst, g in (([[0, 0], [1920, 0], [1920, 560], [0, 560]], 1.7), ([[-200, 380], [2100, 380], [2300, 1080], [-400, 1080]], 2.2)):
    M = cv2.getPerspectiveTransform(srcq, np.float32(dst))
    out = out + cv2.warpPerspective(dev * fx[..., None], M, (W, H)) * g

# ---------------------------------------------------------------- grade: the room's dusty dark, lit from the window
win = np.clip(1.15 - 0.85 * (yy / H) ** 0.9, 0.25, 1.2)[..., None]
out = out * win * 0.62
out = out * np.array([0.86, 0.95, 1.08], np.float32)   # BGR: warm dust light
# ---------------------------------------------------------------- depth of field (focus band through the phone, y ~ 520)
fz = np.abs(yy - 540) / 540
sig = np.clip((fz - 0.22) * 10, 0, 7)                     # a macro lens at 30 cm: the focus is a thin band
res = out.copy()
for s in (1.5, 3, 4.5, 6, 7.5):
    b = cv2.GaussianBlur(out, (0, 0), s)
    w = np.clip(1 - np.abs(sig - s) / 1.5, 0, 1)[..., None] * (sig >= s - 1.5)[..., None]
    res = res * (1 - w) + b * w
# the large piece on its own (its light, on black, for a screen blend): one lies across the phone's corner, in focus
sl = np.clip(sl_dev * 1.7, 0, 255)
cv2.imwrite(os.path.join(ROOT, 'public/assets/ph/plates/macro_slab.png'), np.dstack([sl, np.full(sl.shape[:2], 255, np.float32)]).astype(np.uint8))
cv2.imwrite(os.path.join(ROOT, 'public/assets/ph/plates/macro_floor.jpg'), np.clip(res, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
print('ok', Hfs.tolist())
