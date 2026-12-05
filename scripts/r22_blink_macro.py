"""Shot 16, round 22: a blink comparator filmed close on a real monitor.

Round 21's cold review (5/10): "show the evidence: the moving object must be visible, not just named in a list." The
concept is replaced. After the establishing shot of the control room there is a hard cut to a macro of one monitor.
Four sequential exposures of a real star field (Rubin Observatory, Trifid/Lagoon field, NSF-DOE Vera C. Rubin
Observatory, CC BY 4.0) blink at about 3.75 Hz, displayed inverted (black stars on grey) the way asteroid-measuring
software shows them. One faint dot steps across the fixed stars. Then a tracking box snaps onto it and the
designation and "NEO?" flag come up.

It is built as a physical screen filmed by a macro lens: each screen pixel is a cell of red, green and blue subpixels
with a black matrix (sampled analytically, so the grid beats against the output pixels as faint moire); the screen
plane is tilted to the lens, so focus falls off across it; the panel's rolling refresh band, glass reflection of the
dark room, specks of dust on the glass, bloom, chromatic fringing and a slow handheld drift.

usage: python3 -I scripts/r22_blink_macro.py <outdir> [scale=1.3333] [frames: a-b or list]
Writes m_###.webp for local frames CUT..DUR-1 of shot 16.
"""
import os, sys, math, numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public/assets/archive/use/rubin_trifid_lagoon_10k.jpg')
ROOM = os.path.join(ROOT, 'public/assets/archive/use/cr_console_night.jpg')
CUT, DUR = 58, 150          # the hard cut (local frame) and the shot length
SNAP, LABEL, FLAG = 104, 111, 118   # tracking box, designation, NEO? flag
EXPF = 8                    # frames per exposure: 30/8 = 3.75 Hz

out = sys.argv[1]
SC = float(sys.argv[2]) if len(sys.argv) > 2 else 4 / 3
W, H = round(1920 * SC), round(1080 * SC)
if len(sys.argv) > 3:
    a = sys.argv[3]
    frames = list(range(int(a.split('-')[0]), int(a.split('-')[1]) + 1)) if '-' in a else [int(x) for x in a.split(',')]
else:
    frames = list(range(CUT, DUR))
os.makedirs(out, exist_ok=True)

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- the screen's own image, in screen pixels
SW, SH = 520, 300
src = cv2.imread(SRC).astype(np.float32) / 255
# a star-rich patch of the Milky Way beside the Trifid (top right of the frame), clear of the bright nebulae
crop = src[40:40 + 832, 3200:3200 + 1442]
lum = crop @ np.array([0.114, 0.587, 0.299], np.float32)
lum = cv2.resize(lum, (SW, SH), interpolation=cv2.INTER_AREA)
# take out the diffuse glow, keep the point sources: what a difference-ready survey frame looks like
bg = cv2.GaussianBlur(lum, (0, 0), 6)
stars = np.clip(lum - bg * 0.92, 0, None)
stars = stars / np.percentile(stars, 99.7)
stars = np.clip(stars, 0, 1.6)
rng = np.random.default_rng(7)

DOT0 = np.array([269.0, 168.0])   # a clear patch: no star within the path
DSTEP = np.array([9.0, -3.6])   # the object's step per exposure, in screen pixels (3 min apart)

def gauss_dot(img, x, y, peak, sig):
    ys, xs = np.mgrid[0:SH, 0:SW].astype(np.float32)
    img += peak * np.exp(-((xs - x) ** 2 + (ys - y) ** 2) / (2 * sig * sig))

def exposure(e):
    """one of the four exposures: the same stars, a little re-registered, each with its own seeing and noise"""
    sh = [(0.0, 0.0), (0.25, -0.15), (-0.2, 0.2), (0.15, 0.3)][e]
    M = np.float32([[1, 0, sh[0]], [0, 1, sh[1]]])
    im = cv2.warpAffine(stars, M, (SW, SH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    im = cv2.GaussianBlur(im, (0, 0), [0.55, 0.7, 0.6, 0.8][e])
    d = DOT0 + DSTEP * e
    gauss_dot(im, d[0], d[1], 1.4, 1.3)
    r = np.random.default_rng(100 + e)
    im = im + r.normal(0, 0.035, im.shape).astype(np.float32)
    # inverted display: sky light grey, stars dark
    disp = 0.84 + 0.02 * (e % 2) - np.clip(im, 0, 1.3) * 0.7
    return np.clip(disp, 0, 1)

EXPO = [exposure(e) for e in range(4)]
FONT = cv2.FONT_HERSHEY_PLAIN

def screen(t):
    """the full screen image (RGB, screen pixels) at local frame t"""
    k = int((t - CUT) // EXPF) % 4
    pane = EXPO[k]
    img = (np.clip(np.dstack([pane * 0.97, pane * 0.985, pane]), 0, 1) * 255 + 0.5).astype(np.uint8)   # the panel's cool white
    # UI: pane border, exposure counter, timestamp (pixel font, no antialiasing: it is a screen)
    col = (46, 48, 54)
    cv2.rectangle(img, (4, 4), (SW - 5, SH - 5), col, 1, cv2.LINE_8)
    stamp = ['04:41:12', '04:44:12', '04:47:12', '04:50:12'][k]
    cv2.putText(img, f'EXP {k + 1}/4', (312, 116), FONT, 0.8, col, 1, cv2.LINE_8)
    cv2.putText(img, f'{stamp} UT', (312, 128), FONT, 0.8, (82, 84, 92), 1, cv2.LINE_8)
    d = DOT0 + DSTEP * k
    if t >= SNAP:
        # the tracking box snaps on: drawn big, closes on the dot in three frames
        u = min(1.0, (t - SNAP) / 3.0)
        half = 8 + (1 - u) * 18
        amber = (255, 158, 0)
        x0, y0 = int(round(d[0] - half)), int(round(d[1] - half))
        x1, y1 = int(round(d[0] + half)), int(round(d[1] + half))
        cv2.rectangle(img, (x0, y0), (x1, y1), amber, 1, cv2.LINE_8)
        # the path so far: the four positions, joined
        if t >= SNAP + 4:
            for e in range(3):
                p, q = DOT0 + DSTEP * e, DOT0 + DSTEP * (e + 1)
                cv2.line(img, (int(p[0]), int(p[1])), (int(q[0]), int(q[1])), (255, 191, 76), 1, cv2.LINE_8)
        if t >= LABEL:
            n = min(7, int((t - LABEL) * 1.5) + 1)   # types on
            cv2.putText(img, 'P21kR1x'[:n], (x1 + 5, y0 + 9), FONT, 0.8, (13, 13, 15), 1, cv2.LINE_8)
        if t >= FLAG:
            on = ((t - FLAG) // 6) % 2 == 0 or t >= FLAG + 18
            if on:
                cv2.rectangle(img, (x1 + 4, y0 + 13), (x1 + 42, y0 + 25), (255, 158, 0), -1, cv2.LINE_8)
                cv2.putText(img, 'NEO?', (x1 + 7, y0 + 23), FONT, 0.8, (13, 8, 0), 1, cv2.LINE_8)
    return img.astype(np.float32) / 255

# ---------------------------------------------------------------- the camera
F_PX = 12.0 * SC / (4 / 3)   # output pixels per screen pixel at the centre: 9 at 1440p (6.75 comp px)
YAW, PITCH = math.radians(13), math.radians(-5)
D = 1000.0
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def noise1(t, seed, freq):
    s = 0.0
    for i, (a, fq) in enumerate([(1.0, 1.0), (0.5, 2.3), (0.25, 5.1)]):
        s += a * math.sin(t * freq * fq + seed * (i + 1) * 1.7 + i)
    return s / 1.75

def camera(t):
    # centre of view in screen pixels: drifts by hand, eases toward the object as the box snaps
    focus_pull = sstep(SNAP - 6, SNAP + 14, t)
    uc = 286 + 4.0 * noise1(t, 1, 0.07) + 3 * focus_pull
    vc = 158 + 3.0 * noise1(t, 2, 0.06) - 2 * focus_pull
    roll = math.radians(0.5 * noise1(t, 3, 0.05))
    zoom = 1.0 + 0.10 * sstep(CUT, DUR, t) + 0.05 * focus_pull
    return uc, vc, roll, zoom

def rot(yaw, pitch, roll):
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    Rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    return Rz @ Rx @ Ry

def mapping(t):
    """output pixel -> screen coordinates (u, v) and depth along the ray, for the tilted screen plane"""
    uc, vc, roll, zoom = camera(t)
    R = rot(YAW, PITCH, roll)
    f = F_PX * D * zoom
    # ray through each output pixel
    rx = (xx - W / 2) / f; ry = (yy - H / 2) / f
    # plane: points P = C + u' * e1 + v' * e2, with C = (0,0,D); e1, e2 the rotated screen axes
    e1 = R @ np.array([1.0, 0, 0]); e2 = R @ np.array([0, 1.0, 0]); n = np.cross(e1, e2)
    # ray (rx, ry, 1) * s hits the plane where n . (s*r - C) = 0
    denom = n[0] * rx + n[1] * ry + n[2]
    s = (n[2] * D) / denom
    Px, Py, Pz = s * rx, s * ry, s - D
    u = Px * e1[0] + Py * e1[1] + Pz * e1[2] + uc
    v = Px * e2[0] + Py * e2[1] + Pz * e2[2] + vc
    return u.astype(np.float32), v.astype(np.float32), s.astype(np.float32)

room = cv2.imread(ROOM).astype(np.float32) / 255
room = cv2.resize(room[:, ::-1], (W, H), interpolation=cv2.INTER_AREA)
room = cv2.GaussianBlur(room, (0, 0), 30 * SC)[:, :, ::-1]   # RGB
# dust on the glass: soft specks fixed to the screen surface (screen-pixel coordinates)
specks = [(rng.uniform(150, 380), rng.uniform(60, 240), rng.uniform(0.6, 2.2), rng.uniform(0.05, 0.16)) for _ in range(26)]

TAU = 2 * math.pi
for t in frames:
    u, v, depth = mapping(float(t))
    img = screen(float(t))
    ui = np.clip(np.floor(u), 0, SW - 1).astype(np.float32); vi = np.clip(np.floor(v), 0, SH - 1).astype(np.float32)
    content = cv2.remap(img, ui, vi, cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
    inside = ((u >= 0) & (u < SW) & (v >= 0) & (v < SH)).astype(np.float32)
    fu = u - np.floor(u); fv = v - np.floor(v)
    # subpixels: three vertical stripes per pixel, raised-cosine profiles (they sum to a flat field once blurred)
    sub = np.dstack([0.5 + 0.5 * np.cos(TAU * (fu - c)) for c in (1 / 6, 0.5, 5 / 6)]) ** 1.6
    rowm = sstep(0.0, 0.12, fv) * sstep(1.0, 0.86, fv)
    lit = content * sub * rowm[..., None] * 2.9
    # rolling refresh: a faint darker band crawling down the panel (the shutter and the refresh beating)
    vroll = (t * 5.5) % (SH + 80) - 40
    lit *= (1 - 0.09 * np.exp(-((v - vroll) / 18) ** 2))[..., None]
    lit *= (1 + 0.015 * math.sin(t * 2.1))
    # dust specks on the glass, out of focus
    for (sx, sy, r, a) in specks:
        lit *= (1 - a * np.exp(-((u - sx) ** 2 + (v - sy) ** 2) / (2 * r * r)))[..., None]
    lit *= inside[..., None]
    # depth of field: focus on the object's place; everything nearer or farther softens (macro: very shallow)
    fx_d = depth[H // 2, W // 2]
    dz = np.abs(depth - fx_d) / fx_d
    b = np.clip(dz * 260 * SC, 0, 14 * SC)   # blur radius in output px
    b += 6 * SC * sstep(0.55, 1.0, np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2)))
    l1 = cv2.GaussianBlur(lit, (0, 0), 2.2 * SC); l2 = cv2.GaussianBlur(lit, (0, 0), 6 * SC); l3 = cv2.GaussianBlur(lit, (0, 0), 13 * SC)
    w0 = np.clip(1 - b / (2.2 * SC), 0, 1)
    w1 = np.clip(1 - np.abs(b - 2.2 * SC) / (3.8 * SC), 0, 1) * (b > 0.0)
    w2 = np.clip(1 - np.abs(b - 6 * SC) / (7 * SC), 0, 1)
    w3 = np.clip((b - 6 * SC) / (7 * SC), 0, 1)
    ws = w0 + w1 + w2 + w3 + 1e-4
    img_o = (lit * w0[..., None] + l1 * w1[..., None] + l2 * w2[..., None] + l3 * w3[..., None]) / ws[..., None]
    # bloom: the panel glows into the lens
    img_o = img_o + cv2.GaussianBlur(img_o, (0, 0), 14 * SC) * 0.22 + cv2.GaussianBlur(img_o, (0, 0), 60 * SC) * 0.12
    # the dark room reflected in the glass, and a soft sheen
    sheen = 0.05 * np.exp(-(((xx - W * 0.25) * 0.8 + (yy - H * 0.15) * 0.6) / (W * 0.35)) ** 2)
    img_o = img_o + room * 0.08 + sheen[..., None] * np.array([0.8, 0.85, 1.0], np.float32)
    # grade: film the panel slightly under, cool highlights, filmic shoulder
    img_o = img_o * 0.95
    img_o = img_o / (1 + 0.2 * img_o)
    img_o = img_o * np.array([0.96, 1.0, 1.05], np.float32)
    # chromatic fringe toward the edges (lens)
    rr = np.hypot((xx - W / 2) / W, (yy - H / 2) / W)
    k = 3.0 * SC * rr / rr.max()
    mxr = (xx - W / 2) * (1 + k / W * 2) + W / 2; myr = (yy - H / 2) * (1 + k / W * 2) + H / 2
    mxb = (xx - W / 2) * (1 - k / W * 2) + W / 2; myb = (yy - H / 2) * (1 - k / W * 2) + H / 2
    R_ = cv2.remap(img_o[..., 0], mxr.astype(np.float32), myr.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    B_ = cv2.remap(img_o[..., 2], mxb.astype(np.float32), myb.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    img_o = np.dstack([R_, img_o[..., 1], B_])
    # vignette and grain
    vig = 1 - 0.38 * sstep(0.3, 0.8, rr * 1.6)
    img_o = img_o * vig[..., None]
    g = np.random.default_rng(1000 + t).normal(0, 0.012, (H // 2, W // 2)).astype(np.float32)
    img_o = img_o + cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR)[..., None]
    o8 = (np.clip(img_o, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f'm_{t:03d}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
    print('frame', t, flush=True)
