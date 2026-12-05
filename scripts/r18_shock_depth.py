"""Shot 31, round 18: a depth-aware dust front, composited offline.

Earlier rounds laid cloud footage behind the skyline as a flat layer. Here a monocular depth estimate of the city plate
(Depth Anything V2 Small, Apache-2.0; scripts/depth.py writes shock_disp.npy) lets one dust front advance through
the city: it comes in from the right and from the horizon, and every pixel farther away than the front is inside the dust.
The far blocks go first, then the tower, then the roofs beside us. Ahead of the front the air thickens and the
wall's shadow takes the sun. The front's texture and its billowing top edge are real cloud footage (NASA launch ground
cloud, public domain, keyed and graded in r16_dust_key.py).

Writes RGBA frames: the city and the dust, with the open sky left transparent so the composition draws the sky and the
smoke train beneath them.

usage: python3 -I scripts/r18_shock_depth.py <disp.npy> <outdir> [scale=1.3333] [frames: a-b or list]
"""
import os, sys, numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PL = os.path.join(ROOT, 'public/assets/ph/plates')
DUST = os.path.join(ROOT, 'public/assets/ph/dust')
NF, HIT, DUR = 280, 196, 226

disp_path, out = sys.argv[1], sys.argv[2]
SC = float(sys.argv[3]) if len(sys.argv) > 3 else 4 / 3
W, H = round(1920 * SC), round(1080 * SC)
if len(sys.argv) > 4:
    a = sys.argv[4]
    frames = list(range(int(a.split('-')[0]), int(a.split('-')[1]) + 1)) if '-' in a else [int(x) for x in a.split(',')]
else:
    frames = list(range(DUR))
os.makedirs(out, exist_ok=True)

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t

# plate, foreground alpha (the city; the rest is sky) and depth (disparity: 1 near, 0 far), all at output size
plate = cv2.imread(os.path.join(PL, 'shock.jpg'))[:, :, ::-1].astype(np.float32) / 255
fg = cv2.imread(os.path.join(PL, 'shock_fg.png'), cv2.IMREAD_UNCHANGED)[:, :, 3].astype(np.float32) / 255
disp = np.load(disp_path)
# the composition shows the 3200x1800 plate at 0.6 (1920 wide): same framing, resampled to output size
plate = cv2.resize(plate, (W, H), interpolation=cv2.INTER_AREA)
fg = cv2.resize(fg, (W, H), interpolation=cv2.INTER_AREA)[..., None]
disp = cv2.resize(disp, (W, H), interpolation=cv2.INTER_AREA)
disp = cv2.GaussianBlur(disp, (0, 0), 1.2 * SC)
# grade as the old plate filter: saturate(0.68) brightness(1.1) contrast(1.08), slight warmth
lum = plate @ np.array([0.2126, 0.7152, 0.0722], np.float32)
plate = lum[..., None] + (plate - lum[..., None]) * 0.68
plate = np.clip((plate * 1.1 - 0.5) * 1.08 + 0.5, 0, 1)
plate = plate * np.array([1.02, 1.0, 0.95], np.float32)

xs = (np.arange(W, dtype=np.float32) / W)[None, :]
ys = (np.arange(H, dtype=np.float32) / H)[:, None]
HOR = 0.53  # the far skyline's base on screen

_cache = {}
def dust_frame(k):
    k = int(max(0, min(NF - 1, round(k))))
    if k not in _cache:
        if len(_cache) > 12: _cache.clear()
        im = cv2.imread(os.path.join(DUST, f'd_{k:03d}.webp'), cv2.IMREAD_UNCHANGED)
        im = im[:, :, [2, 1, 0, 3]].astype(np.float32) / 255
        sh, sw = im.shape[:2]
        # the footage frame is cut off at its top and at its left (the cloud ran out of the camera's frame): feather both away
        fy = np.clip((np.arange(sh, dtype=np.float32) / sh) / 0.28, 0, 1); fy = fy * fy * (3 - 2 * fy)
        fx = np.clip((np.arange(sw, dtype=np.float32) / sw - 0.02) / 0.3, 0, 1); fx = fx * fx * (3 - 2 * fx)
        im[..., 3] *= fy[:, None] * fx[None, :]
        im[..., :3] *= im[..., 3:4]  # premultiply
        _cache[k] = im
    return _cache[k]

def place(k, cx, bottom, scale, flip):
    """warp one cloud frame onto the canvas: centre x, bottom y (canvas px), scale (cloud px -> canvas px)"""
    src = dust_frame(k); sh, sw = src.shape[:2]
    s = scale * SC
    ax = -s if flip else s
    tx = cx - ax * sw / 2
    ty = bottom - s * sh
    M = np.array([[ax, 0, tx], [0, s, ty]], np.float32)
    return cv2.warpAffine(src, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)

def over(top, bot):
    return top + bot * (1 - top[..., 3:4])

for f in frames:
    t = float(f)
    # the front: its depth (in disparity) runs from the horizon to our roof; it leads on the right
    p = sstep(0, HIT + 4, t) ** 1.0
    # front depth (disparity): far blocks ~0.1-0.3, the tower ~0.45, the roofs beside us 0.75-1
    Fd = float(np.interp(t, [0, 60, 100, 140, 170, 188, HIT + 2], [0.02, 0.1, 0.24, 0.42, 0.62, 0.82, 1.08]))
    lead = lerp(0.62, -0.25, sstep(-20, 150, t))     # its left flank sweeps from right of centre to beyond the left edge
    tall = lerp(0.55, 3.6, p ** 1.25)                # cloud scale: nearer is bigger
    bottom = H * (HOR + 0.42 + 0.5 * p)              # the cloud frame's own faded base stays below the skyline
    # the wall: three cloud frames along the front, mirrored so their billowing flank faces left (the way it moves)
    wall = np.zeros((H, W, 4), np.float32)
    cw = 1725 * tall * SC
    for i, (off, sc, k0) in enumerate([(0.0, 1.0, 0), (0.5, 1.12, 70), (1.0, 1.2, 140), (1.5, 1.25, 210)]):
        cx = lead * W + cw * (0.38 + off)
        lay = place(t * 0.9 + k0, cx, bottom + i * 30 * SC, tall * sc, True)
        wall = over(wall, lay)  # nearest first is the leading one: draw the trailing ones behind
    wall = cv2.GaussianBlur(wall, (0, 0), 3.0 * SC)  # round 20: softer still: dust, not a crisp cumulus  # the keyed edge is too crisp for a cloud kilometres away
    # below and behind the cloud frames' faded bases the wall continues to the ground: solid dust, to the right of the flank
    flank = sstep(lead - 0.02, lead + 0.10, xs)
    base_y = sstep(HOR - 0.12 * (1 + 2 * p), HOR + 0.1, ys)
    fill_a = np.clip(flank * base_y, 0, 1)
    # the fill's colour: the wall's own colour where it has one, else a dark dust brown with the cloud's texture
    wa = wall[..., 3:4]
    wrgb = np.where(wa > 1e-3, wall[..., :3] / np.maximum(wa, 1e-3), 0)
    tex = cv2.GaussianBlur(wrgb.mean(axis=2), (0, 0), 6 * SC)[..., None]
    # the body of the wall low down: another cloud frame, its dense middle stretched over the lower frame, for texture only
    body = place(t * 0.9 + 35, W * 0.55, H * (1.55 + 0.3 * p), tall * 1.5, False)
    ba = body[..., 3:4]; brgb = np.where(ba > 1e-3, body[..., :3] / np.maximum(ba, 1e-3), 0)
    flat = np.array([0.36, 0.28, 0.2], np.float32) * (0.75 + 0.5 * tex)
    bw = np.clip(ba * 1.4, 0, 1)
    fill_rgb = brgb * bw + flat * (1 - bw)
    cov = np.maximum(wa, fill_a[..., None])
    dust_rgb = (wrgb * wa + fill_rgb * (1 - wa) * fill_a[..., None]) / np.maximum(cov, 1e-3)
    # the dense interior of the footage is soft: lift its local contrast so the billows inside the wall read
    lo = cv2.GaussianBlur(dust_rgb, (0, 0), 18 * SC)
    dust_rgb = np.clip(lo + (dust_rgb - lo) * 1.5, 0, 1)
    # round 20: it read as a sunlit cumulus. Dust is brown and dull: highlights rolled off hard, colour pulled to the soil
    dl = dust_rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    dl = 0.55 * dl / (0.55 + dl)  * 1.55
    dust_rgb = dl[..., None] * np.array([1.0, 0.8, 0.6], np.float32) * 1.05
    hz = 0.4 * (1 - sstep(0, 120, t))
    dust_rgb = dust_rgb * (1 - hz) + np.array([0.56, 0.5, 0.44], np.float32) * hz
    # the wall is lit from above: its lower half, under its own mass, goes dark
    dust_rgb *= (1 - 0.4 * sstep(HOR - 0.25, HOR + 0.4, ys))[..., None]
    dust_rgb *= lerp(1.0, 0.72, sstep(60, 190, t))
    # billows: the cloud's own luminance pushes the front's depth in and out, so its edge through the city is lumpy
    n = cv2.GaussianBlur(wrgb.mean(axis=2), (0, 0), 3 * SC)
    Feff = Fd + 0.06 * (xs - 0.5) + 0.07 * (n - 0.45) + 0.16 * sstep(HOR - 0.08, 1.0, ys) * sstep(10, 60, t)
    # inside: everything farther than the front (and covered by the wall's footprint)
    # exponential fog behind the front: buildings just inside it ghost through before they go
    behind = np.clip(Feff - disp, 0, None)
    inside = ((1 - np.exp(-behind / 0.05)) * sstep(-0.01, 0.01, Feff - disp))[..., None] * cov
    # the city ahead of it: the wall's shadow and the dust thrown ahead of it
    ahead = np.clip(disp - Feff, 0, 1)[..., None]
    shadow = sstep(0.45, 0.0, ahead) * sstep(10, 70, t)
    city = plate * (1 - 0.62 * shadow * np.array([1.0, 1.04, 1.1], np.float32))
    dimg = sstep(50, 190, t)
    city = city * (1 - 0.35 * dimg) * np.array([1.0, 0.93, 0.82], np.float32) ** dimg
    # round 20: the air fills with dust ahead of the wall, so nothing stands crisp in front of it (the tower read as pasted on)
    haze_a = np.clip(0.65 * np.exp(-ahead / 0.09) * cov + 0.38 * dimg * (1 - disp[..., None]) ** 0.7, 0, 0.95) * sstep(5, 40, t)
    haze_rgb = np.array([0.47, 0.38, 0.28], np.float32) * (0.85 + 0.3 * tex) * lerp(1.0, 0.7, dimg)
    city = city * (1 - haze_a) + haze_rgb * haze_a
    city = city * (1 - inside) + dust_rgb * inside
    # sky: the wall over the open sky (alpha), its own shade
    sky_a = (1 - fg) * cov
    rgb = city * fg + dust_rgb * sky_a
    a = np.clip(fg + sky_a, 0, 1)
    rgb = rgb / np.maximum(a, 1e-3)
    o = np.dstack([np.clip(rgb, 0, 1), a])
    o8 = (o * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f's_{f:03d}.webp'), o8[:, :, [2, 1, 0, 3]], [cv2.IMWRITE_WEBP_QUALITY, 90])
    print('frame', f, flush=True)
