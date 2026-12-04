"""32 (round 18): the room's aftermath, baked into the plate. Reads room_clean.jpg, writes room_after.jpg.

  * glass on the floor and the sill, from a real photograph of window glass on an apartment floor (Paris 2004, CC0,
    Wikimedia Commons: "Broken window glass on apartment floor after break-in by firefighters due to water leak,
    Paris 2004.jpg"). The glass is moved over as its own light only (the photograph minus its blurred floor), so its
    green edges, highlights and the small bright fragments carry over and our floor shows through: one large flat
    piece copied to three places at three sizes, and the photograph's field of small fragments laid on the floor in
    front of the door and along the sill, in the floor's perspective
  * plaster dust: a pale dusting on the floor, heaviest at the door, a ridge of it on the sill, and a few chunks
  * the wall: a crack running up from the corner of the door opening, one across the left wall, and a patch of plaster
    knocked off the edge of the opening

python3 scripts/r18_room_aftermath.py   (needs assets_src/r18_glass/paris_floor_glass.jpg, 960px Commons thumbnail)"""
import cv2, numpy as np

P = 'public/assets/ph/plates/'
src = cv2.imread(P + 'room_clean.jpg').astype(np.float32)
H, W = src.shape[:2]
out = src.copy()
rng = np.random.default_rng(18)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def fbm(sig, seed):
    r = np.random.default_rng(seed)
    n = sum(cv2.GaussianBlur(r.standard_normal((H, W)).astype(np.float32), (0, 0), s) * w for s, w in ((sig, 1), (sig / 3, 0.5), (sig / 9, 0.25)))
    return n / (n.std() + 1e-6)


# ---------------------------------------------------------------- the glass, from the photograph
ph = cv2.imread('assets_src/r18_glass/paris_floor_glass.jpg').astype(np.float32)
bg = cv2.medianBlur(ph.astype(np.uint8), 41).astype(np.float32)
bg = cv2.GaussianBlur(bg, (0, 0), 6)
dev = ph - bg                                                   # the glass's own light and shade, colour kept
lum = dev.mean(2)

# the large flat piece
slab = np.array([(522, 456), (657, 409), (782, 425), (736, 502), (657, 490)], np.int32)
sm = np.zeros(ph.shape[:2], np.float32); cv2.fillPoly(sm, [slab], 1); sm = cv2.GaussianBlur(cv2.dilate(sm, np.ones((5, 5))), (0, 0), 1.5)
x0, y0, x1, y1 = 515, 400, 790, 510
gm = cv2.GaussianBlur(np.abs(cv2.Laplacian(dev.mean(2), cv2.CV_32F, ksize=3)), (0, 0), 1.5)
edge_w = np.clip(gm / 6, 0, 1)                                  # the piece's edges and chips carry; its flat middle hardly
sl_dev = dev[y0:y1, x0:x1] * (sm[y0:y1, x0:x1] * (0.25 + 0.75 * edge_w[y0:y1, x0:x1]))[..., None]
sl_m = sm[y0:y1, x0:x1]


def put(cx, cy, scale, ang, flip, gain, shade=1.0):
    d, m = sl_dev.copy(), sl_m.copy()
    if flip: d, m = d[:, ::-1], m[:, ::-1]
    h, w = m.shape
    M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, scale)
    M[0, 2] += cx - w / 2; M[1, 2] += cy - h / 2
    dw = cv2.warpAffine(d, M, (W, H)); mw = cv2.warpAffine(m, M, (W, H))
    global out
    out = out + dw * gain * shade
    # the piece is glass: the floor under it a touch greener and darker
    out = out * (1 - 0.06 * mw[..., None]) + np.array([150, 160, 140], np.float32) * 0.06 * mw[..., None] * shade


put(1160, 1035, 0.62, -8, False, 1.6)                          # in the light in front of the door
put(1345, 960, 0.36, 14, True, 1.4)                             # by the door's foot, smaller with distance
put(760, 1010, 0.45, 22, True, 1.3, 0.6)
put(1010, 975, 0.3, -30, False, 1.4)                       # in the shade by the corner

# the field of small fragments: the photograph's floor between the chair and the large piece (where the small pieces
# lie, already in perspective), keyed to its bright fragments, laid on our floor in front of the door
fx = np.clip((lum - 14) / 22, 0, 1) * (cv2.GaussianBlur(np.abs(lum), (0, 0), 1) > 8)
fx[400:520, 500:800] = 0                                        # (not the large piece again)
srcq = np.float32([[60, 150], [900, 150], [960, 400], [0, 400]])


def field(dstq, gain, seed_shift=0):
    M = cv2.getPerspectiveTransform(srcq, np.float32(dstq))
    d = cv2.warpPerspective(dev * fx[..., None], M, (W, H))
    global out
    out = out + d * gain


field([[960, 925], [1470, 925], [1600, 1080], [760, 1080]], 1.6)
field([[600, 955], [960, 935], [900, 1080], [420, 1080]], 0.9)   # into the shade on the left

# along the sill: a strip of the same fragments, squashed flat
M = cv2.getPerspectiveTransform(np.float32([[0, 200], [960, 200], [960, 300], [0, 300]]), np.float32([[968, 899], [1468, 905], [1468, 921], [968, 917]]))
out = out + cv2.warpPerspective(dev * fx[..., None], M, (W, H)) * 1.4

# ---------------------------------------------------------------- plaster dust
# floor: heaviest at the door, thinning into the room, in drifts (the wind laid it)
d_door = np.clip((yy - 925) / 160, 0, 1)
near_door = np.exp(-np.maximum(0, np.abs(xx - 1215) - 260) / 160) * np.exp(-np.maximum(0, yy - 930) / 220)
floor_y = np.where(xx < 600, 965 + (600 - xx) * 115 / 130, np.where(xx < 950, 965 - (xx - 600) * 60 / 345, 924))
floor = np.clip((yy - floor_y) / 4, 0, 1) * np.clip((1400 - xx) / 30, 0, 1)
drift = np.clip(0.55 + 0.5 * fbm(14, 1), 0, 1) * np.clip(0.4 + 0.8 * fbm(3, 2), 0, 1)
dust_a = (0.08 + 0.32 * near_door) * drift * floor
speck = (fbm(0.8, 3) > 2.1) * floor * (0.3 + 0.7 * near_door) * 0.6
dust_c = np.array([214, 216, 212], np.float32)                  # BGR, a cool off-white
out = out * (1 - dust_a[..., None]) + dust_c * dust_a[..., None]
out = out * (1 - speck[..., None] * 0.5) + np.array([236, 238, 236], np.float32) * speck[..., None] * 0.5
# the sill: a ridge of dust along the door's foot
sill = np.exp(-((yy - 910) / 7) ** 2) * ((xx > 965) & (xx < 1470)) * np.clip(0.6 + 0.6 * fbm(6, 4), 0, 1)
out = out * (1 - 0.55 * sill[..., None]) + np.array([222, 224, 220], np.float32) * 0.55 * sill[..., None]

# a few chunks of plaster: pale, lit from the door, each with its contact shadow
for i in range(26):
    if i < 14: cx, cy = 560 + rng.random() * 360, 965 + rng.random() * 110     # below the crack, in the corner's shade
    else: cx, cy = 960 + rng.random() * 480, 930 + rng.random() * 140
    r = (2 + rng.random() * 7) * (0.6 + 0.4 * (cy - 900) / 180)
    n = 7; ang = np.sort(rng.random(n) * 2 * np.pi)
    poly = np.array([(cx + np.cos(a) * r * (0.6 + 0.5 * rng.random()), cy + np.sin(a) * r * 0.6 * (0.6 + 0.5 * rng.random())) for a in ang], np.int32)
    sh = np.zeros((H, W), np.float32); cv2.fillPoly(sh, [poly + np.array([2, 2])], 1); sh = cv2.GaussianBlur(sh, (0, 0), 1.5)
    out = out * (1 - 0.35 * sh[..., None])
    ch = np.zeros((H, W), np.float32); cv2.fillPoly(ch, [poly], 1); ch = cv2.GaussianBlur(ch, (0, 0), 0.6)
    lit = 0.75 + 0.25 * (cx > 940)
    col = np.array([200, 204, 204], np.float32) * lit * (0.9 + 0.2 * rng.random())
    out = out * (1 - ch[..., None]) + col * ch[..., None]

# ---------------------------------------------------------------- the wall


def crack(p0, ang0, L, width, seed, branches=3):
    r = np.random.default_rng(seed)
    m = np.zeros((H, W), np.float32)
    def walk(p, a, l, wd, depth):
        pts = [p]
        while l > 0:
            a += (r.random() - 0.5) * 0.9; st = 4 + r.random() * 9; l -= st
            pts.append((pts[-1][0] + np.cos(a) * st, pts[-1][1] + np.sin(a) * st))
            if depth < 2 and r.random() < 0.05 * branches / 3:
                walk(pts[-1], a + (r.random() - 0.5) * 1.8, l * 0.35, max(1, wd - 1), depth + 1)
        cv2.polylines(m, [np.array(pts, np.int32)], False, 1, int(wd), cv2.LINE_AA)
    walk(p0, ang0, L, width, 0)
    return m


cm = np.clip(crack((905, 92), -2.2, 230, 2, 11) + crack((520, 160), 2.0, 380, 2, 12, 4) + crack((940, 560), -2.6, 120, 1, 13), 0, 1)
cm = cv2.GaussianBlur(cm, (0, 0), 0.6)
lip = np.clip(np.roll(cm, (1, 1), (0, 1)) - cm, 0, 1)              # the crack's lower lip catches the light
out = out * (1 - 0.62 * cm[..., None]) + np.array([46, 50, 54], np.float32) * 0.62 * cm[..., None]
out = out + 26 * lip[..., None]

# plaster knocked off the edge of the opening: an irregular patch showing the grey render under the paint
cx, cy = 950, 620
ang = np.sort(rng.random(12) * 2 * np.pi)
poly = np.array([(cx + np.cos(a) * 16 * (0.5 + 0.6 * rng.random()), cy + np.sin(a) * 38 * (0.5 + 0.6 * rng.random())) for a in ang], np.int32)
pm = np.zeros((H, W), np.float32); cv2.fillPoly(pm, [poly], 1)
pm *= (xx < 958)
pm = cv2.GaussianBlur(pm, (0, 0), 0.8)
tex = 0.96 + 0.04 * fbm(5, 5)
under = (out * 0.82 * tex[..., None]) * np.array([0.97, 1.0, 1.02], np.float32)
out = out * (1 - pm[..., None]) + under * pm[..., None]
rim = np.clip(pm - cv2.GaussianBlur(cv2.erode(pm, np.ones((3, 3))), (0, 0), 1.0), 0, 1)
out = out + 30 * rim[..., None]
# the dust it shed, streaked down the reveal
streak = np.exp(-((xx - 950) / 6) ** 2) * np.clip((yy - 660) / 40, 0, 1) * np.clip((900 - yy) / 200, 0, 1) * 0.18
out = out * (1 - streak[..., None]) + np.array([210, 212, 210], np.float32) * streak[..., None]

cv2.imwrite(P + 'room_after.jpg', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
cv2.imwrite('/tmp/claude-0/rev/r18_after.jpg', cv2.resize(np.clip(out, 0, 255).astype(np.uint8), (1280, 720)))
print('ok')
