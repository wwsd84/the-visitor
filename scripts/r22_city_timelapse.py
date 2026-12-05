"""Shot 26, round 22: the city wakes, from a real time-lapse.

The cold reviewer (round 21, 6/10): the windows were pasted cut-outs, larger than their openings, the silhouettes identical,
and nothing read as phones. The concept is replaced: the windows here are real. The source is a locked-off time-lapse of
the backs of terraced houses in Brussels running from dusk into night ("Sunset on Avenue Marie-José, Woluwe-Saint-Lambert",
Wikimedia Commons, CC BY 4.0), in which real rooms light up one by one.

The camera's exposure ramps up as the light goes, so its night frames look like day. Here:
  - every frame is normalised to the first one (per channel, on the facades), and what got brighter beyond the ambient is
    the light the rooms themselves give out: the emission, with each room's own interior, colour and curtains;
  - the city under it is the first frame graded down to the blue before dawn, lifting slowly toward the end;
  - a room's light is preceded by a cold flicker of a phone screen in that same window (its own shape), so every warm
    window starts as a phone;
  - the sky is keyed out (a still camera: one matte for all frames) and replaced with a dawn: deep blue overhead, a warm band
    rising at the horizon, the source's own clouds kept as a faint texture;
  - a slow push over the shot.

usage: python3 -I scripts/r22_city_timelapse.py <frames dir> <out dir> [scale=1.3333] [frames: a-b or list] [preview width]
"""
import os, sys, numpy as np, cv2

src, out = sys.argv[1], sys.argv[2]
SC = float(sys.argv[3]) if len(sys.argv) > 3 else 4 / 3
W, H = round(1920 * SC), round(1080 * SC)
NOUT = 106                  # output frames (the city part of the shot)
S0, S1 = 30, 121            # source frames used (1-based): from the first lights to the end
if len(sys.argv) > 4 and sys.argv[4] != 'all':
    a = sys.argv[4]
    frames = list(range(int(a.split('-')[0]), int(a.split('-')[1]) + 1)) if '-' in a else [int(x) for x in a.split(',')]
else:
    frames = list(range(NOUT))
os.makedirs(out, exist_ok=True)

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t

def load(k):
    return cv2.imread(os.path.join(src, f'w_{k:03d}.jpg'))[:, :, ::-1].astype(np.float32) / 255

ref = load(1)
SH, SW = ref.shape[:2]
lum = lambda im: im @ np.array([0.2126, 0.7152, 0.0722], np.float32)

# --- the sky matte, from the first and last frames (the camera does not move) ---
def sky_matte():
    small = lambda im: cv2.resize(im, (SW // 4, SH // 4), interpolation=cv2.INTER_AREA)
    a, b = small(ref), small(load(S1))
    la, lb = lum(a), lum(b)
    sd = lambda l: np.sqrt(np.maximum(cv2.GaussianBlur(l * l, (0, 0), 2) - cv2.GaussianBlur(l, (0, 0), 2) ** 2, 0))
    cand = ((la > 0.6) & (sd(la) < 0.03) & (lb > 0.45)).astype(np.uint8)  # smoothness from the first frame only (a plane crosses the last)
    cand = cv2.morphologyEx(cand, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # only the region connected to the top edge is sky
    n, lab = cv2.connectedComponents(cand)
    top = set(np.unique(lab[0][cand[0] > 0]))
    m = np.isin(lab, list(top)).astype(np.float32)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    m = cv2.resize(m, (SW, SH), interpolation=cv2.INTER_LINEAR)
    # refine the edge at full resolution: sky is bright in the first frame
    lr = lum(ref)
    # the coarse matte stops short of the roofline: in a wide band round its edge, decide by brightness (sky is bright,
    # the roofs and chimneys against it are not)
    near = cv2.dilate((m > 0.5).astype(np.uint8), np.ones((61, 61), np.uint8)) > 0
    fine = sstep(0.52, 0.64, cv2.GaussianBlur(lr, (0, 0), 0.7))
    # and the band must still be connected to the sky (no bright walls)
    fine = np.where(near, fine, 0)
    m = np.maximum((m > 0.5).astype(np.float32), fine * near)
    n2, lab2 = cv2.connectedComponents((m > 0.5).astype(np.uint8))
    keep = set(np.unique(lab2[0][m[0] > 0.5]))
    m = m * np.isin(lab2, list(keep))
    return cv2.GaussianBlur(m, (0, 0), 1.2)

SKY = sky_matte()
CITY = 1 - SKY
cmask = CITY > 0.95
xs = (np.arange(SW, dtype=np.float32) / SW)[None, :]
ys = (np.arange(SH, dtype=np.float32) / SH)[:, None]
# emission is only trusted well inside the city (the sky's own exposure ramp bleeds over the roofline), and not in the
# gardens and trees below the houses (lamps on wet branches, floodlights): rooms only
EMASK = cv2.erode((CITY > 0.5).astype(np.uint8), np.ones((25, 25), np.uint8)).astype(np.float32)
EMASK = cv2.GaussianBlur(EMASK, (0, 0), 3)
EMASK *= np.where(xs < 0.14, sstep(0.5, 0.42, ys), np.where(xs < 0.6, sstep(0.68, 0.6, ys), sstep(0.8, 0.74, ys))) * np.ones_like(xs)
# per-channel facade level of the reference frame
ref_lvl = np.array([np.median(ref[..., c][cmask]) for c in range(3)], np.float32)

# --- emission: what each frame has beyond the (normalised) ambient ---
_em = {}
def emission(k):
    if k in _em: return _em[k]
    if len(_em) > 6: _em.clear()
    im = load(k)
    lvl = np.array([np.median(im[..., c][cmask]) for c in range(3)], np.float32)
    norm = im * (ref_lvl / np.maximum(lvl, 1e-3))
    d = np.clip(norm - ref, 0, None)
    dl = lum(d)
    # rooms are blobs of light; wind in the trees is thin: open, and keep only clear increases
    m = sstep(0.06, 0.16, cv2.GaussianBlur(dl, (0, 0), 1.0))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    m = cv2.GaussianBlur(m, (0, 0), 0.8)
    m = m * EMASK
    e = norm * m[..., None]  # the lit room's own pixels (interior, curtains), where it lit
    _em[k] = (e, m)
    return _em[k]

# when does each pixel's room come on (for the phone flicker that leads it): the first source frame its light passes 0.5
def onset_map():
    on = np.full((SH // 4, SW // 4), 999, np.float32)
    for k in range(S0, S1 + 1, 2):
        _, m = emission(k)
        ms = cv2.resize(m, (SW // 4, SH // 4), interpolation=cv2.INTER_AREA)
        on = np.where((ms > 0.5) & (on > 998), k, on)
    _em.clear()
    on = cv2.resize(on, (SW, SH), interpolation=cv2.INTER_NEAREST)
    return on

cache = os.path.join(src, '_onset.npy')  # outside public/: the bundler copies public/ on every render
if os.path.exists(cache): ONSET = np.load(cache)
else: ONSET = onset_map(); np.save(cache, ONSET)
FINAL_E, FINAL_M = emission(S1)
FINAL_M = FINAL_M.copy(); FINAL_E = FINAL_E.copy()

# --- the night base: the first frame graded down to the blue before dawn ---
ref_l = lum(np.median(np.stack([load(k) for k in (1, 4, 8, 12)]), axis=0))  # a median: no birds or planes
# the clouds in the first frame's sky, kept as a faint texture on the new sky
cloud = cv2.GaussianBlur(ref_l, (0, 0), 3) - cv2.GaussianBlur(ref_l, (0, 0), 60)
HORIZ = 0.36  # roofline height (fraction of the source frame)

def sky_at(u):
    """dawn sky, u: 0 (deep blue) .. 1 (first warm light)"""
    top = np.array(lerp(np.array([0.02, 0.035, 0.09]), np.array([0.07, 0.11, 0.22]), u), np.float32)
    mid = np.array(lerp(np.array([0.05, 0.07, 0.16]), np.array([0.26, 0.27, 0.38]), u), np.float32)
    hor = np.array(lerp(np.array([0.1, 0.1, 0.17]), np.array([0.78, 0.5, 0.36]), u), np.float32)
    t = np.clip(ys / HORIZ, 0, 1)
    g1 = sstep(0.0, 0.7, t)[..., None]; g2 = sstep(0.55, 1.0, t)[..., None]
    sk = top * (1 - g1) + mid * g1
    sk = sk * (1 - g2) + hor * g2
    # the warm band is strongest to the left (where the sun will come up)
    sk = sk * (1 + 0.35 * u * (1 - xs[..., None]) * g2)
    # clouds: dark against the glow low down, faintly lit underneath as it warms
    c = np.clip(cloud, -0.15, 0.15)[..., None]
    sk = sk * (1 - 1.6 * np.clip(-c, 0, None)) + c.clip(0, None) * np.array([0.9, 0.55, 0.45]) * u * 0.8
    return np.clip(sk, 0, 1).astype(np.float32)

def city_base(u):
    g = lerp(0.085, 0.165, u)
    tint = np.array(lerp(np.array([0.72, 0.85, 1.25]), np.array([0.9, 0.92, 1.1]), u), np.float32)
    b = ref * g * tint
    # the rooftops catch the sky first
    b = b * (1 + 0.6 * u * sstep(HORIZ + 0.25, HORIZ - 0.02, ys)[..., None])
    return b

# --- the push (source px): from the whole width to the brick tower and the lit block beside it ---
A0 = dict(cx=0.5, cy=0.5, w=1.0)
A1 = dict(cx=0.63, cy=0.53, w=0.72)

for f in frames:
    t = f / (NOUT - 1)
    sk = lerp(S0, S1, t)
    k0 = int(np.floor(sk)); k1 = min(S1, k0 + 1); a = sk - k0
    e0, m0 = emission(k0); e1, m1 = emission(k1)
    E = e0 * (1 - a) + e1 * a
    u = sstep(0.0, 1.0, t) * 0.85 + 0.1
    base = city_base(u)
    # the room light: the camera's exposure made it the same brightness as day; in the dark it is the brightest thing
    # the night frames were white-balanced to the sodium skyglow: bring the rooms back to tungsten
    Eg = E * np.array([1.12, 0.98, 0.8], np.float32) * 1.8
    Eg = 1.3 * Eg / (1 + 1.1 * Eg)  # soft roll-off: lit walls keep their texture instead of clipping
    # its glow on the frame and the wall round it (small, so it stays inside the opening and its reveal)
    glow = cv2.GaussianBlur(Eg, (0, 0), 7) * 0.16 + cv2.GaussianBlur(Eg, (0, 0), 22) * 0.07
    # phones: a cold, flickering glow in the window during the ~14 source frames before its room lights
    lead = (ONSET - sk)
    pm = sstep(16, 10, lead) * sstep(-1.5, 1.0, lead) * FINAL_M
    fl = 0.65 + 0.35 * np.sin(sk * 7.3 + ONSET * 1.7) * np.sin(sk * 3.1 + ONSET * 0.9)
    phone = (pm * fl)[..., None] * np.array([0.32, 0.5, 0.95], np.float32) * (0.4 + 0.6 * lum(FINAL_E)[..., None] / max(1e-3, lum(FINAL_E).max()) * 2.5)
    phone = cv2.GaussianBlur(phone, (0, 0), 1.5)
    city = base * (1 - np.clip(lum(Eg)[..., None] * 1.2, 0, 1)) + Eg + glow + phone
    rgb = city * CITY[..., None] + sky_at(u) * SKY[..., None]
    # crop and push
    p = sstep(0, 1, t)
    cw = lerp(A0['w'], A1['w'], p) * SW
    ch = cw * H / W
    cx = lerp(A0['cx'], A1['cx'], p) * SW; cy = lerp(A0['cy'], A1['cy'], p) * SH
    cx = np.clip(cx, cw / 2, SW - cw / 2); cy = np.clip(cy, ch / 2, SH - ch / 2)
    s = W / cw
    M = np.array([[s, 0, W / 2 - s * cx], [0, s, H / 2 - s * cy]], np.float32)
    o = cv2.warpAffine(rgb, M, (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    # a touch of grain so the graded-down plate is not plastic
    rng = np.random.default_rng(f)
    o = o + rng.normal(0, 0.008, o.shape[:2])[..., None].astype(np.float32)
    o8 = (np.clip(o, 0, 1) ** (1 / 1.0) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f'c_{f:03d}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])
    print('frame', f, flush=True)
