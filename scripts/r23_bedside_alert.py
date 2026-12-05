"""Shot 26, round 23, second part: the alert arrives in one dark bedroom.

Round 22 (cold 6/10): a near-black first frame; the hotel's info cards on the table read as a hotel, not a home; the room went
warm while the lamp was visibly off; the alert could not be read. Here: the phone is already lit at frame 0, so the room is
dim but visible from the cut; the info cards, the hotel slips and the desk items behind the headboard are painted out of the
plate (inpainted, the real charging cable redrawn over it); the reading lamp's head visibly lights (its face and translucent
shell glow, with bloom) on the frame its warm light arrives; the alert itself is read in a full-frame lock-screen insert,
drawn in the shot (src/v2/CityTimelapse.tsx).

The room is real: the hotel room of the cold open and the phone-alert shot (Poly Haven "hotel_room", CC0, 16K HDRI), seen
from the bed toward the bedside niche: the pillow, the reading lamp on its gooseneck, the charging cable running off the
table, the wardrobe and the bathroom door (a perspective view of the panorama, linear float, from proj.py).

Relit offline, in linear light, from the surfaces' own shade (the photograph's lighting broadly divided out):
  - night: almost black, a faint cold ambient;
  - the phone lies face-up on the sheet at the end of its cable, drawn as the light source: a dark slab, its screen a cold
    lock screen with an alert banner (no brand, no readable text). The screen wakes with a stutter, then the alert flashes
    every 8 frames: each flash throws a hard cold pool over the sheet and up the pillow and the wardrobe, and the room
    drops back toward black between;
  - the reading lamp comes on (warm, from its head over the table) and stays: the last frames are a lit room, the phone
    still glowing.

usage: python3 -I scripts/r23_bedside_alert.py <bed_lin.npy> <out dir> [frames]
"""
import os, sys, numpy as np, cv2

src, out = sys.argv[1], sys.argv[2]
N = 60
frames = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else list(range(N))
os.makedirs(out, exist_ok=True)

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

lin = np.load(src).astype(np.float32)[..., ::-1]  # BGR -> RGB
H, W = lin.shape[:2]

# --- make it a home: paint out the hotel's tent cards and slips on the table, and the desk items behind the headboard ---
S = 1.28  # the polygons were read off a 2000 px wide preview
CARDS = [(720, 518), (800, 500), (864, 504), (908, 538), (952, 628), (952, 700), (830, 708), (730, 698)]
SLIPS = [(772, 712), (860, 698), (990, 708), (1062, 768), (1052, 796), (878, 816), (776, 748)]
DESK = [(0, 0), (275, 0), (275, 64), (0, 64)]
pm = np.zeros((H, W), np.uint8)
for poly in (CARDS, SLIPS, DESK):
    cv2.fillPoly(pm, [(np.array(poly, np.float32) * S).astype(np.int32)], 255)
pm = cv2.dilate(pm, np.ones((23, 23), np.uint8))  # past the white cards' soft edges
lg = np.log(np.maximum(lin, 1e-4)).astype(np.float32)
q = 4  # inpaint coarse (the hole is large; a smooth fill reads as the dark wood and the table under night light)
lo = cv2.resize(lg, (W // q, H // q), interpolation=cv2.INTER_AREA)
mlo = cv2.dilate(cv2.resize(pm, (W // q, H // q), interpolation=cv2.INTER_NEAREST), np.ones((3, 3), np.uint8))
fill = np.stack([cv2.inpaint(lo[..., c].copy(), mlo, 6, cv2.INPAINT_TELEA) for c in range(3)], -1)
fill = cv2.GaussianBlur(fill, (0, 0), 1.0)
fill = cv2.resize(fill, (W, H), interpolation=cv2.INTER_CUBIC)
fill = fill + np.random.default_rng(3).normal(0, 0.03, (H, W, 1)).astype(np.float32)  # the plate's own fine noise
pmf = cv2.GaussianBlur(pm.astype(np.float32) / 255, (0, 0), 3)[..., None]
lin = np.exp(lg * (1 - pmf) + fill * pmf).astype(np.float32)
lum = lambda im: im @ np.array([0.2126, 0.7152, 0.0722], np.float32)

# the surfaces' own shade: divide out the photograph's broad lighting
L = lum(lin)
illum = cv2.GaussianBlur(L, (0, 0), 120) + 0.05
alb = lin / illum[..., None] ** 0.75
alb = alb / np.percentile(lum(alb), 92) * 0.8
alb = np.clip(alb, 0, 1.4)

ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
def point_light(px, py, r0, p=1.0):
    d2 = ((xs - px) ** 2 + (ys - py) ** 2) / (W * W)
    v = 1.0 / (d2 + r0 * r0); v /= v.max()
    return v ** p

# the phone on the sheet (output px): far-left, far-right, near-right, near-left corners of its body
BODY = np.array([[1236, 1136], [1338, 1122], [1380, 1266], [1268, 1281]], np.float32)  # a phone's size beside the pillow
BODY = BODY.mean(axis=0) + (BODY - BODY.mean(axis=0)) * 1.3  # large enough to read at phone size
PC = BODY.mean(axis=0)
PH = point_light(PC[0], PC[1] - 30, 0.05, 1.2)     # its screen, just above the sheet
# the light falls up the wardrobe and pillow more than a flat falloff says (they face it); the sheet round it blazes
LA = point_light(1062, 600, 0.06, 1.2)                # the reading lamp's head
LA_DOWN = point_light(1080, 960, 0.12, 1.0)           # and its pool on the table and the sheet below

C_PH = np.array([0.42, 0.62, 1.0], np.float32)
C_LA = np.array([1.0, 0.62, 0.32], np.float32)
C_AMB = np.array([0.3, 0.4, 0.62], np.float32)

T_ALERT, T_LAMP = 2, 42
def phone_level(f):
    if f < T_ALERT: return 0.42                   # the screen is already on: the room is dim but there from the cut
    ph = (f - T_ALERT) % 8                        # the alert flashes every 8 frames
    return 0.36 + 0.64 * np.exp(-ph / 1.6)

def lamp_level(f):
    if f < T_LAMP: return 0.0
    k = f - T_LAMP
    return [0.7, 0.25, 1.0][k] if k < 3 else 1.0

# the reading lamp's head (output px): its face, at the lower end, and the translucent shell above it
def ell(c, ax, ang, sig):
    m = np.zeros((H, W), np.float32); cv2.ellipse(m, c, ax, ang, 0, 360, 1.0, -1, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), sig)
BULB = ell((1077, 571), (22, 12), -22, 3)
SHELL = ell((1060, 538), (32, 49), -22, 2) * np.clip((ys - 495) / 85, 0, 1)

# --- the phone itself: a lock screen with an alert banner, warped onto the sheet ---
SW_, SH_ = 400, 840
def screen_tex(flash):
    t = np.zeros((SH_, SW_, 3), np.float32)
    g = np.linspace(0, 1, SH_, dtype=np.float32)[:, None, None]
    t[:] = np.array([0.16, 0.26, 0.55], np.float32) * (1 - g) + np.array([0.05, 0.08, 0.2], np.float32) * g
    # the big clock: soft white shapes (not readable at this size, and blurred)
    for i, x0 in enumerate([70, 150, 230]):
        cv2.rectangle(t, (x0, 300), (x0 + 60, 390), (0.85, 0.9, 1.0), -1)
    t[300:390] = cv2.GaussianBlur(t[300:390], (0, 0), 6)
    # the alert banner: a pale rounded card near the top with a red warning mark and grey lines
    card = np.zeros((SH_, SW_), np.uint8)
    cv2.rectangle(card, (30, 90), (370, 250), 255, -1)
    card = cv2.GaussianBlur(card, (0, 0), 6).astype(np.float32) / 255
    t = t * (1 - card[..., None]) + np.array([0.93, 0.94, 0.97], np.float32) * card[..., None]
    cv2.rectangle(t, (52, 112), (104, 164), (0.95, 0.18, 0.12), -1)
    for y0, w in [(118, 230), (150, 250), (190, 280), (218, 200)]:
        cv2.rectangle(t, (124 if y0 < 170 else 52, y0), (int((124 if y0 < 170 else 52) + w * (0.8 if y0 < 170 else 1.1)), y0 + 14), (0.45, 0.47, 0.52), -1)
    # the alert flash: the whole screen washes toward white
    t = t * (1 - 0.55 * flash) + 0.55 * flash
    return t

def warp_to(tex, quad):
    h, w = tex.shape[:2]
    M = cv2.getPerspectiveTransform(np.array([[0, 0], [w, 0], [w, h], [0, h]], np.float32), quad)
    return cv2.warpPerspective(tex, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)

# the screen sits inside the body with a thin bezel
def inset(q, a):
    c = q.mean(axis=0); return c + (q - c) * a
SCREEN = inset(BODY, 0.9)
bm = np.zeros((H, W), np.float32); cv2.fillConvexPoly(bm, BODY.astype(np.int32), 1.0); bm = cv2.GaussianBlur(bm, (0, 0), 1.2)
# the slab's edge: a dark sliver below its near side (its thickness)
edge = np.zeros((H, W), np.float32)
cv2.fillConvexPoly(edge, (BODY + np.array([0, 9], np.float32)).astype(np.int32), 1.0); edge = cv2.GaussianBlur(edge, (0, 0), 1.2)
screen_m = warp_to(np.ones((SH_, SW_, 1), np.float32), SCREEN)
screen_m = cv2.GaussianBlur(screen_m.reshape(H, W), (0, 0), 1.0)[..., None]
# the cable: from where the photo's cable leaves the table to the phone's far end
cab = np.zeros((H, W), np.float32)
pts = (np.array([[690, 496], [735, 540], [765, 600], [790, 660], [820, 720], [845, 780], [868, 848]], np.float32) * S).astype(np.int32)
pts = np.vstack([pts, [[1118, 1098], [1160, 1114], [1222, 1124], [1284, 1118]]]).astype(np.int32)
cv2.polylines(cab, [pts], False, 1.0, 6, cv2.LINE_AA); cab = cv2.GaussianBlur(cab, (0, 0), 1.0)

rng = np.random.default_rng(7)
for f in frames:
    pl, ll = phone_level(f), lamp_level(f)
    flash = 0.0 if f < T_ALERT else float(np.exp(-((f - T_ALERT) % 8) / 1.2))
    E = (0.012 * C_AMB)[None, None, :] * np.ones((H, W, 1), np.float32)
    E = E + (PH * 4.2 * pl)[..., None] * C_PH
    E = E + (LA * 1.6 * ll + LA_DOWN * 0.9 * ll)[..., None] * C_LA
    img = alb * E
    # the cable (white plastic) catches the light like the sheet
    img = img * (1 - cab[..., None]) + (np.array([0.9, 0.9, 0.9], np.float32) * E) * cab[..., None]
    # the phone: a dark slab, its screen emitting
    slab = np.array([0.05, 0.052, 0.058], np.float32) * E  # dark glass and metal: lit only by the room's light
    img = img * (1 - edge[..., None]) + slab * 0.5 * edge[..., None]
    img = img * (1 - bm[..., None]) + slab * bm[..., None]
    if pl > 0:
        scr = warp_to(screen_tex(flash), SCREEN)
        img = img * (1 - screen_m) + scr * (1.6 * pl + 0.2) * screen_m
    # the lamp's head lights: the face blazes, the shell glows
    if ll > 0:
        img = img + (BULB * 9.0 * ll)[..., None] * np.array([1.0, 0.86, 0.62], np.float32)
        img = img * (1 - SHELL[..., None] * 0.7 * ll) + (SHELL * 1.4 * ll)[..., None] * np.array([1.0, 0.8, 0.55], np.float32) * 0.7 * ll
    # the camera exposes for the dark: filmic roll-off, display gamma, a film toe
    img = img * 2.0
    img = img / (1 + img)
    disp = np.clip(img, 0, 1) ** (1 / 2.2)
    disp = np.clip((disp - 0.03) / 0.97, 0, 1) ** 1.15
    # the screen blooms in the lens
    if pl > 0:
        bl = cv2.GaussianBlur(screen_m[..., 0] * (0.6 + 0.4 * flash) * pl, (0, 0), 14)[..., None] * np.array([0.5, 0.7, 1.0], np.float32)
        disp = 1 - (1 - disp) * (1 - 0.7 * bl)
    if ll > 0:
        lb = (cv2.GaussianBlur(BULB, (0, 0), 10) * 2.2 + cv2.GaussianBlur(BULB + SHELL * 0.3, (0, 0), 40) * 1.2)[..., None] * ll
        disp = 1 - (1 - disp) * (1 - np.clip(lb, 0, 1) * np.array([1.0, 0.78, 0.5], np.float32))
    disp = disp + rng.normal(0, 0.012, disp.shape[:2])[..., None]
    o8 = (np.clip(disp, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f'b_{f:03d}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])
    print('frame', f, flush=True)
