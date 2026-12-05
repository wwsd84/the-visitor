"""Shot 26, round 24, second part: one locked macro of a phone face down on a nightstand, before dawn.

Round 23 (motion review 5/10) rejected the relit hotel bedroom: an inpainting smear on the wall, a flat phone, a lamp that
switched on with nobody there, and 17 minutes of countdown over what read as real-time action. This replaces it with one
locked frame, so the clock running reads as time passing:
  - a real nightstand top (Poly Haven "Dark Wood" texture, CC0) running back to a plaster wall, seen low and close, focus
    on the phone (depth of field from each pixel's distance);
  - the room lit only by a faint blue dawn from a window off-frame, growing slowly over the shot;
  - the phone lies face down. The alert arrives: it buzzes (hard, small jitter), and its screen's light leaks out round its
    edges: a thin bright outline on the wood, a halo over the table, a glow bouncing up the wall behind. A second buzz later;
  - a silhouette hand (silhouette only: no detail, a faint rim from the light) reaches in from the right, slides its
    fingers under the near edge and tips the phone up on its far edge, the screen turning to face the camera, its light
    flooding the table, the wall and the fingers. The shot then cuts to the lock screen full frame (src/v2/CityTimelapse.tsx).
Everything is rendered here in linear light: a ray per pixel against the table and wall planes, the phone as a box (its
back, metal sides and screen), the hand as capsules and polygons.

usage: python3 -I scripts/r24_phone_macro.py <wood texture> <plaster texture> <out dir> [frames]
"""
import os, sys, numpy as np, cv2

wood_p, plaster_p, out = sys.argv[1], sys.argv[2], sys.argv[3]
N = 50
frames = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else list(range(N))
os.makedirs(out, exist_ok=True)
W, H = 2560, 1440
LW, LH = 1280, 720                     # lighting resolution

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
lin = lambda srgb: np.clip(srgb, 0, 1) ** 2.2

# --- camera ---
C = np.array([0.0, 0.2, -0.47], np.float32)
T = np.array([0.0, 0.05, 0.0], np.float32)   # room above the phone for it to stand up in
fwd = (T - C) / np.linalg.norm(T - C)
right = np.array([1.0, 0.0, 0.0], np.float32)
up = np.cross(fwd, right); up /= np.linalg.norm(up)
FOC = (W / 2) / np.tan(np.radians(19.0))
def project(P):
    d = P - C
    xc, yc, zc = d @ right, d @ up, d @ fwd
    return np.stack([W / 2 + FOC * xc / zc, H / 2 - FOC * yc / zc], -1), zc

WALL_Z = 0.30
def rays(w, h):
    s = W / w
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    px, py = (xs + 0.5) * s, (ys + 0.5) * s
    d = fwd[None, None] * FOC + right[None, None] * (px - W / 2)[..., None] - up[None, None] * (py - H / 2)[..., None]
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    t_tab = np.where(d[..., 1] < -1e-6, -C[1] / np.minimum(d[..., 1], -1e-6), 1e9)
    t_wal = np.where(d[..., 2] > 1e-6, (WALL_Z - C[2]) / np.maximum(d[..., 2], 1e-6), 1e9)
    is_tab = t_tab < t_wal
    t = np.where(is_tab, t_tab, t_wal)
    P = C[None, None] + d * t[..., None]
    Nrm = np.where(is_tab[..., None], np.array([0, 1, 0], np.float32), np.array([0, 0, -1], np.float32))
    return P.astype(np.float32), Nrm.astype(np.float32), is_tab, (d @ fwd) * t

# --- the static plate: albedo with depth of field, at full resolution ---
P_f, N_f, tab_f, z_f = rays(W, H)
wood = lin(cv2.imread(wood_p)[:, :, ::-1].astype(np.float32) / 255)
plaster = lin(cv2.imread(plaster_p)[:, :, ::-1].astype(np.float32) / 255)
def sample(tex, u, v):
    th, tw = tex.shape[:2]
    return cv2.remap(tex, ((u % 1) * tw).astype(np.float32), ((v % 1) * th).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
alb_t = sample(wood, P_f[..., 0] / 0.55 + 0.31, P_f[..., 2] / 0.55 + 0.17)
alb_t = (alb_t.mean(-1, keepdims=True) * 0.45 + alb_t * 0.55) * 1.5   # a duller, browner wood: the screen's light stays cold on it
pl = sample(plaster, P_f[..., 0] / 0.45, P_f[..., 1] / 0.45)
pl = cv2.GaussianBlur(pl, (0, 0), 1.5)
pl = pl.mean() + (pl - pl.mean()) * 0.18           # a plain painted wall: the plaster's grain, not its damage
pl = pl / pl.mean() * 0.5 * np.array([1.0, 0.97, 0.93], np.float32)
alb = np.where(tab_f[..., None], alb_t, pl).astype(np.float32)
# depth of field: focus on the phone (~0.5 m)
ZF = float(np.linalg.norm(T - C))
coc = np.abs(1 / np.maximum(z_f, 1e-3) - 1 / ZF) * 26.0    # blur sigma (px)
levels = [0, 2.5, 6, 12, 22]
stack = [alb] + [cv2.GaussianBlur(alb, (0, 0), s) for s in levels[1:]]
out_alb = np.zeros_like(alb)
cc = np.clip(coc, 0, levels[-1])
for i in range(len(levels) - 1):
    a, b = levels[i], levels[i + 1]
    w_ = np.clip(1 - np.abs(cc - a) / (b - a), 0, 1) if i > 0 else np.clip(1 - cc / b, 0, 1)
    out_alb += stack[i] * w_[..., None]
w_last = np.clip((cc - levels[-2]) / (levels[-1] - levels[-2]), 0, 1)
out_alb += stack[-1] * w_last[..., None]
ALB = out_alb
P_l, N_l, tab_l, _ = rays(LW, LH)

# --- the phone: a box (half extents x: long side, y: thickness, z: short side) ---
HX, HY, HZ = 0.0375, 0.004, 0.0775   # portrait: its long side runs away from the camera
def phone_world(theta, jx=0.0, jz=0.0, yaw=0.0):
    """corners of the phone box in world space; theta tips it up on its far edge (screen turning toward the camera)"""
    sx = np.array([-1, 1, 1, -1, -1, 1, 1, -1], np.float32) * HX
    sy = np.array([-1, -1, -1, -1, 1, 1, 1, 1], np.float32) * HY
    sz = np.array([-1, -1, 1, 1, -1, -1, 1, 1], np.float32) * HZ
    p = np.stack([sx, sy + HY, sz], -1)          # lying flat, bottom (screen) on the table
    piv = np.array([0, 0, HZ], np.float32)
    q = p - piv
    c, s = np.cos(theta), np.sin(theta)
    q = np.stack([q[:, 0], q[:, 1] * c - q[:, 2] * s, q[:, 1] * s + q[:, 2] * c], -1)
    p = q + piv
    cy_, sy_ = np.cos(yaw), np.sin(yaw)
    p = np.stack([p[:, 0] * cy_ + p[:, 2] * sy_, p[:, 1], -p[:, 0] * sy_ + p[:, 2] * cy_], -1)
    return p + np.array([jx + 0.004, 0, jz], np.float32)
def xform(p, theta, jx=0.0, jz=0.0, yaw=0.0):
    """local phone points (x long, y thickness in [-HY, HY], z short) to world, as phone_world"""
    p = p + np.array([0, HY, 0], np.float32)
    piv = np.array([0, 0, HZ], np.float32)
    q = p - piv
    c, s_ = np.cos(theta), np.sin(theta)
    q = np.stack([q[:, 0], q[:, 1] * c - q[:, 2] * s_, q[:, 1] * s_ + q[:, 2] * c], -1)
    p = q + piv
    cy_, sy_ = np.cos(yaw), np.sin(yaw)
    p = np.stack([p[:, 0] * cy_ + p[:, 2] * sy_, p[:, 1], -p[:, 0] * sy_ + p[:, 2] * cy_], -1)
    return (p + np.array([jx + 0.004, 0, jz], np.float32)).astype(np.float32)
# the body's rounded outline (corner radius 11 mm), as a ring of points with outward normals
RAD, KQ = 0.011, 10
ring, rn = [], []
for cx_, cz_, a0 in [(HX - RAD, HZ - RAD, 0), (-(HX - RAD), HZ - RAD, 90), (-(HX - RAD), -(HZ - RAD), 180), (HX - RAD, -(HZ - RAD), 270)]:
    for k in range(KQ + 1):
        an = np.radians(a0 + 90 * k / KQ)
        ring.append((cx_ + RAD * np.cos(an), cz_ + RAD * np.sin(an))); rn.append((np.cos(an), np.sin(an)))
ring, rn = np.array(ring, np.float32), np.array(rn, np.float32)
TOP = np.stack([ring[:, 0], np.full(len(ring), HY, np.float32), ring[:, 1]], -1)
BOT = np.stack([ring[:, 0], np.full(len(ring), -HY, np.float32), ring[:, 1]], -1)
INNER = np.stack([ring[:, 0] * 0.9, np.full(len(ring), -HY - 1e-4, np.float32), ring[:, 1] * 0.955], -1)   # the screen inside its bezel

# faces: (corner indices, name); bottom = screen (0,1,2,3), top = back (4,5,6,7)
FACES = [((3, 2, 1, 0), 'screen'), ((4, 5, 6, 7), 'back'), ((0, 1, 5, 4), 'near'), ((2, 3, 7, 6), 'far'),
         ((0, 4, 7, 3), 'left'), ((1, 2, 6, 5), 'right')]

def screen_tex(clock):
    """the lock screen (the same alert as the full-frame insert and shot 27), in portrait, linear light"""
    from PIL import Image, ImageDraw, ImageFont
    F = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
    tw, th = 760, 1600
    im = Image.new('RGB', (tw, th))
    d = ImageDraw.Draw(im)
    for y in range(th):
        g = y / th
        d.line([(0, y), (tw, y)], fill=tuple(int(255 * v) for v in (0.11 * (1 - g) + 0.03 * g, 0.16 * (1 - g) + 0.04 * g, 0.28 * (1 - g) + 0.07 * g)))
    d.text((tw / 2, 330), clock, font=ImageFont.truetype(F % 'Light', 230), fill=(232, 237, 246), anchor='mm')
    d.rounded_rectangle((44, 560, tw - 44, 1080), 46, fill=(242, 243, 247))
    d.rounded_rectangle((44, 560, tw - 44, 690), 46, fill=(198, 34, 24))
    d.rectangle((44, 640, tw - 44, 690), fill=(198, 34, 24))
    d.text((84, 626), 'EMERGENCY ALERT', font=ImageFont.truetype(F % 'Bold', 54), fill=(255, 255, 255), anchor='lm')
    d.text((84, 770), 'Extreme threat.', font=ImageFont.truetype(F % 'Bold', 64), fill=(17, 17, 17), anchor='lm')
    d.text((84, 850), 'Stay indoors.', font=ImageFont.truetype(F % 'Bold', 64), fill=(17, 17, 17), anchor='lm')
    d.text((84, 950), 'Move to an inner room,', font=ImageFont.truetype(F % 'Regular', 46), fill=(40, 40, 40), anchor='lm')
    d.text((84, 1010), 'away from windows.', font=ImageFont.truetype(F % 'Regular', 46), fill=(40, 40, 40), anchor='lm')
    t = np.asarray(im).astype(np.float32) / 255
    return lin(t)
# the lock screen's clock follows the corner countdown (impact at 07:52): src/v2/timeline.ts runs it from −2:30 at global
# frame 8277 (starting 14 frames in) to −0:10 at 8699, as DocOverlay's runningValue does; G0 = this part's first frame
G0 = int(os.environ.get('G0', '8347'))
def clock_at(f):
    t = min(1.0, max(0.0, (G0 + f - (8277 + 14)) / (8699 - (8277 + 14))))
    cd = 10 + int(np.ceil(140 * (1 - t) - 1e-9))
    m = 7 * 60 + 52 - cd
    return f'{m // 60:02d}:{m % 60:02d}'
_stex = {}
def stex(clock):
    if clock not in _stex: _stex[clock] = screen_tex(clock)
    return _stex[clock]

# --- timing (frames of the bedroom part) ---
BUZZ = [(3, 12), (22, 29)]
T_HAND0, T_HAND1, T_LIFT0, T_LIFT1 = 29, 38, 38, 49
def buzzing(f): return any(a <= f < b for a, b in BUZZ)
def screen_on(f):
    if f < BUZZ[0][0]: return 0.0
    k = f - BUZZ[0][0]
    return [0.6, 0.2, 1.0][k] if k < 3 else 1.0          # the screen wakes with the alert
def lift(f): return np.radians(70) * sstep(T_LIFT0, T_LIFT1, f) ** 1.15
def dawn(f): return 0.55 + 0.45 * sstep(0, N + 30, f)     # the room slowly greys toward dawn (time passing)

# --- the hand: a silhouette (capsules for fingers and thumb, polygons for palm and forearm), in mm from the fingertips ---
# fingers as tapered polygons with round tips (centre v, tip u, base u, base width, tip width), palm down, seen from above
FINGERS = [(-24, 8, 92, 17.5, 15), (-8, 0, 96, 18, 15.5), (8, 6, 94, 17.5, 15), (23, 24, 92, 15.5, 13)]
THUMB = ((168, -34), (112, -50), 22, 18)
BACK = [(90, -33), (90, 32), (150, 36), (205, 29), (205, -28), (160, -40)]
ARM = [(200, -28), (200, 29), (420, 38), (1000, 44), (1000, -42), (420, -36)]
def hand_mask(tip, axis, ppm):
    a = axis / np.linalg.norm(axis); b = np.array([a[1], -a[0]])
    P = lambda u, v: (tip + (a * u + b * v) * ppm)
    m = np.zeros((H, W), np.uint8)
    sh = 2
    to = lambda pts: np.round(np.array(pts, np.float64) * (1 << sh)).astype(np.int32)
    def taper(p0, p1, w0, w1):
        p0, p1 = np.array(p0, np.float64), np.array(p1, np.float64)
        dvec = (p1 - p0) / np.linalg.norm(p1 - p0); nvec = np.array([-dvec[1], dvec[0]])
        poly = [P(*(p0 + nvec * w0 / 2)), P(*(p1 + nvec * w1 / 2)), P(*(p1 - nvec * w1 / 2)), P(*(p0 - nvec * w0 / 2))]
        cv2.fillConvexPoly(m, to(poly), 255, cv2.LINE_AA, sh)
        c = P(*p1); cv2.circle(m, tuple(to(c)), int(w1 / 2 * ppm * (1 << sh)), 255, -1, cv2.LINE_AA, sh)
    for v, tu, bu, wb, wt in FINGERS:
        taper((bu, v), (tu, v), wb, wt)
    taper(THUMB[0], THUMB[1], THUMB[2], THUMB[3])
    for poly in (BACK, ARM):
        cv2.fillPoly(m, [to([P(u, v) for u, v in poly])], 255, cv2.LINE_AA, sh)
    return m.astype(np.float32) / 255

C_DAWN = np.array([0.42, 0.55, 0.85], np.float32)
C_PH = np.array([0.55, 0.7, 1.0], np.float32)

rng = np.random.default_rng(11)
jit = rng.normal(0, 1, (N, 3)).astype(np.float32)
for f in frames:
    on = screen_on(f)
    th = lift(f)
    jx = jz = yaw = 0.0
    if buzzing(f) and th == 0:
        jx, jz, yaw = jit[f, 0] * 0.0007, jit[f, 1] * 0.0005, jit[f, 2] * np.radians(0.35)
    corners = phone_world(th, jx, jz, yaw)
    # --- lighting (linear irradiance) on the table and the wall, at the lighting resolution ---
    P, Nn, tab = P_l, N_l, tab_l
    dn = dawn(f)
    E = np.zeros(P.shape, np.float32)
    # the dawn from a window off to the left: the table faintly, the wall in a soft cool patch
    win = np.exp(-(((P[..., 0] + 0.25) / 0.28) ** 2) - (((P[..., 1] - 0.28) / 0.22) ** 2))
    E += (np.where(tab, 0.010, 0.006 + 0.03 * win) * dn)[..., None] * C_DAWN
    # contact shadow of the phone (ambient occlusion), in the phone's own frame
    cyw, syw = np.cos(-yaw), np.sin(-yaw)
    lx = (P[..., 0] - jx - 0.004) * cyw + (P[..., 2] - jz) * syw
    lz = -(P[..., 0] - jx - 0.004) * syw + (P[..., 2] - jz) * cyw
    dxo, dzo = np.maximum(np.abs(lx) - HX, 0), np.maximum(np.abs(lz) - HZ, 0)
    dout = np.sqrt(dxo ** 2 + dzo ** 2)
    ao = 0.8 * (1 - sstep(0, np.radians(8), th))
    E *= np.where(tab, 1 - ao * np.exp(-dout / 0.006), 1)[..., None]
    # the screen's light leaking out round the edges while it lies face down (more as the near edge starts to lift)
    leak = on * (1 - sstep(np.radians(8), np.radians(30), th)) * (1.0 + 2.5 * sstep(0, np.radians(10), th))
    if buzzing(f): leak *= 1.0 + 0.08 * np.sin(f * 2.7)
    if leak > 0:
        ridge = 1.0 / (1 + (dout / 0.0018) ** 2)
        halo = 1.0 / (1 + (dout / 0.022) ** 2) ** 1.5
        # nothing reaches the wood under a phone lying flat; once it lifts, the gap fills with light (no hard edge)
        lifted = sstep(0, np.radians(10), th)
        Et = np.where(dout > 0, 0.9 * ridge * (1 - lifted) + 0.32 * halo, 0.32 * lifted)
        # the bounce up the wall behind (the lit wood round the phone acting as a low, up-facing source)
        dw = np.sqrt(P[..., 0] ** 2 + P[..., 1] ** 2 + P[..., 2] ** 2) + 1e-4
        Ew = 0.011 * (P[..., 2] / dw) * ((P[..., 1] + 0.02) / dw) / (dw ** 2 + 0.01)
        E += (leak * np.where(tab, Et, Ew))[..., None] * C_PH
        E += (leak * 0.004) * C_PH                         # the room as a whole lifts a little with it
    # the screen itself, once it is tipped up toward the camera
    sc = corners[[0, 1, 2, 3]].mean(axis=0)
    n_s = -np.cross(corners[1] - corners[0], corners[3] - corners[0]); n_s /= np.linalg.norm(n_s)
    if n_s[1] > 0: n_s = -n_s                                # the screen face points away from the back
    sface = sstep(np.radians(5), np.radians(35), th) * on
    if sface > 0:
        v = sc[None, None] - P
        d = np.linalg.norm(v, axis=-1) + 1e-4
        cos_e = np.clip(-(v @ n_s) / d, 0, 1)
        cos_r = np.clip(np.sum(Nn * v, -1) / d, 0, 1)
        E += (sface * 0.0011 * cos_e * cos_r / (d ** 2 + 0.0004))[..., None] * C_PH
        E += (sface * 0.006) * C_PH
    Ef = cv2.resize(E, (W, H), interpolation=cv2.INTER_LINEAR)
    img = ALB * Ef
    # --- the phone: a rounded slab; the faces of a convex body that face the camera never overlap, so no sorting ---
    amb = 0.008 * dn * C_DAWN + leak * 0.02 * C_PH + sface * 0.02 * C_PH
    top, bot = xform(TOP, th, jx, jz, yaw), xform(BOT, th, jx, jz, yaw)
    ptop, _ = project(top); pbot, _ = project(bot)
    cen = (top.mean(axis=0) + bot.mean(axis=0)) / 2
    layer = np.zeros((H, W, 3), np.float32); alpha = np.zeros((H, W), np.uint8)
    SHB = 3
    I = lambda q: np.round(q * (1 << SHB)).astype(np.int32)
    # the metal sides
    nr = len(ring)
    for i in range(nr):
        j = (i + 1) % nr
        quad3 = np.array([top[i], top[j], bot[j], bot[i]])
        n3 = quad3.mean(axis=0) - cen; n3[...] = n3 - np.dot(n3, (top[0] - bot[0]) / np.linalg.norm(top[0] - bot[0])) * (top[0] - bot[0]) / np.linalg.norm(top[0] - bot[0])
        if np.dot(n3, C - quad3.mean(axis=0)) <= 0: continue
        q = np.array([ptop[i], ptop[j], pbot[j], pbot[i]], np.float32)
        facing = np.dot(n3 / (np.linalg.norm(n3) + 1e-9), (C - quad3.mean(axis=0)) / np.linalg.norm(C - quad3.mean(axis=0)))
        col = (0.05 + 0.1 * facing ** 4) * amb + 0.006 * leak * C_PH + 0.01 * sface * C_PH
        cv2.fillConvexPoly(alpha, I(q), 255, cv2.LINE_AA, SHB)
        cv2.fillConvexPoly(layer, I(q), tuple(float(c) for c in col), cv2.LINE_8, SHB)
    # the glass back (when its face is toward the camera), or the screen
    n_back = np.cross(top[1] - top[0], top[nr // 2] - top[0])
    if np.dot(n_back, top.mean(axis=0) - cen) < 0: n_back = -n_back
    if np.dot(n_back, C - top.mean(axis=0)) > 0:
        bm = np.zeros((H, W), np.uint8); cv2.fillPoly(bm, [I(ptop)], 255, cv2.LINE_AA, SHB)
        cv2.fillPoly(alpha, [I(ptop)], 255, cv2.LINE_AA, SHB)
        bmf = bm.astype(np.float32)[..., None] / 255
        yy = np.arange(H, dtype=np.float32)[:, None, None]
        ytop, ybot = ptop[:, 1].min(), ptop[:, 1].max()
        ramp = np.clip((ybot - yy) / max(1.0, ybot - ytop), 0, 1) ** 2
        col = 0.02 * amb + ramp * (0.004 * leak + 0.0025 * dn) * C_PH
        layer = layer * (1 - bmf) + col * bmf
        # the camera bump near one corner: a rounded square, its rim catching a little light
        bc = np.array([[-HX + 0.013, HY + 0.0008, HZ - 0.016]], np.float32)
        sq = np.array([[x, 0, z] for x, z in [(-0.008, -0.008), (0.008, -0.008), (0.008, 0.008), (-0.008, 0.008)]], np.float32) + bc
        bq, _ = project(xform(sq, th, jx, jz, yaw))
        cm = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(cm, I(bq), 255, cv2.LINE_AA, SHB)
        cmf = cm.astype(np.float32)[..., None] / 255
        rimc = np.clip(cmf - cv2.erode(cm, np.ones((5, 5), np.uint8)).astype(np.float32)[..., None] / 255, 0, 1)
        layer = layer * (1 - cmf) + 0.008 * amb * cmf + rimc * (0.05 * amb + 0.006 * leak * C_PH)
        # the chamfer round the back's edge: a fine line of reflected light that draws the phone in the dark
        ed = np.zeros((H, W), np.float32)
        cv2.polylines(ed, [I(ptop)], True, 1.0, 2, cv2.LINE_AA, SHB)
        layer = layer + cv2.GaussianBlur(ed, (0, 0), 0.8)[..., None] * (0.012 * leak + 0.006 * dn + 0.002) * C_PH
    else:
        cv2.fillPoly(alpha, [I(pbot)], 255, cv2.LINE_AA, SHB)
        sm0 = np.zeros((H, W), np.uint8); cv2.fillPoly(sm0, [I(pbot)], 255, cv2.LINE_AA, SHB)
        layer = layer * (1 - sm0[..., None] / 255.0) + 0.003 * (sm0[..., None] / 255.0)   # the black bezel
        pin, _ = project(xform(INNER, th, jx, jz, yaw))
        # standing on its far edge, the screen's top is the phone's near end
        cq = np.array([[-HX * 0.9, -HY, -HZ * 0.955], [HX * 0.9, -HY, -HZ * 0.955], [HX * 0.9, -HY, HZ * 0.955], [-HX * 0.9, -HY, HZ * 0.955]], np.float32)
        q4, _ = project(xform(cq, th, jx, jz, yaw))
        STEX = stex(clock_at(f))
        th_, tw_ = STEX.shape[:2]
        Mh = cv2.getPerspectiveTransform(np.array([[0, 0], [tw_, 0], [tw_, th_], [0, th_]], np.float32), q4.astype(np.float32))
        st = cv2.warpPerspective(STEX, Mh, (W, H), flags=cv2.INTER_LINEAR)
        smk = np.zeros((H, W), np.uint8); cv2.fillPoly(smk, [I(pin)], 255, cv2.LINE_AA, SHB)
        smf = smk.astype(np.float32)[..., None] / 255
        layer = layer * (1 - smf) + st * smf * (1.5 * on)
    af = alpha.astype(np.float32)[..., None] / 255
    img = img * (1 - af) + layer * af
    # --- the hand ---
    if f >= T_HAND0:
        grip = corners[1] * 0.72 + corners[2] * 0.28             # its right edge, near the end that lifts
        tip, ztip = project(grip[None])
        tip = tip[0] + np.array([-12, 6], np.float32)
        ppm = FOC / float(ztip[0]) / 1000 * 0.82
        ka = sstep(T_HAND0, T_HAND1, f)
        off = np.array([1300, 260], np.float32) * (1 - ka)      # coming in from the right
        ax = np.array([0.97, 0.22], np.float32)                  # fingertips to wrist: off to the right
        ax = ax + np.array([0.0, 0.3], np.float32) * sstep(T_LIFT0, T_LIFT1, f)
        hm = hand_mask(tip + off, ax, ppm)
        hm = cv2.GaussianBlur(hm, (0, 0), 2.0)[..., None]
        # a faint rim only round the outside (not between the fingers), from the light in front of it
        hc = cv2.morphologyEx(hm[..., 0], cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        rim = np.clip(hc - cv2.GaussianBlur(cv2.erode(hc, np.ones((7, 7), np.uint8)), (0, 0), 3), 0, 1)[..., None] * hm
        img = img * (1 - hm) + hm * 0.0008 * C_DAWN + rim * (0.002 * leak + 0.012 * sface) * C_PH
    # --- camera: exposure, filmic roll-off, gamma, a toe; the screen and the leak bloom; grain ---
    x = img * 9.0
    x = x / (1 + x)
    disp = np.clip(x, 0, 1) ** (1 / 2.2)
    disp = np.clip((disp - 0.02) / 0.98, 0, 1) ** 1.08
    bright = np.clip(disp - 0.6, 0, 1)
    disp = 1 - (1 - disp) * (1 - 0.5 * cv2.GaussianBlur(bright, (0, 0), 18))
    disp = disp + rng.normal(0, 0.01, disp.shape[:2])[..., None]
    o8 = (np.clip(disp, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f'm_{f:03d}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
    print('frame', f, flush=True)
