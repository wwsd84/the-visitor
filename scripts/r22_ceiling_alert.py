"""Shot 26, round 22, second part: the alert arrives in one dark bedroom.

The cold reviewer asked for a dark bedroom ceiling lit by a phone: cool, flickering screen light first, then a warm room light.
The room is a real one, the hotel room of the cold open and the phone-alert shot (Poly Haven "hotel_room", CC0, 16K HDRI),
seen from the bed looking up at the ceiling, the curtain and the wardrobe (scripts: a perspective view of the panorama,
written as linear float by proj.py).

Relit offline, in linear light:
  - the room's own lights are taken out: the downlights are painted out, and the light the photograph was lit with is
    divided out (a broad estimate of it), leaving the surfaces' own shade;
  - night: a faint cold ambient, the sheer curtain glowing very slightly with the dawn outside;
  - the phone: on the bed below the frame. Its screen wakes with a stutter, then pulses (an emergency alert repeats),
    cold light falling off across the ceiling from the bottom of the frame;
  - a bedside lamp: warm, from low left, switched on a second later.

usage: python3 -I scripts/r22_ceiling_alert.py <ceil_lin.npy> <out dir> [frames]
"""
import os, sys, numpy as np, cv2

src, out = sys.argv[1], sys.argv[2]
N = 44
frames = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else list(range(N))
os.makedirs(out, exist_ok=True)

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

lin = np.load(src).astype(np.float32)[..., ::-1]  # BGR -> RGB
H, W = lin.shape[:2]
lum = lambda im: im @ np.array([0.2126, 0.7152, 0.0722], np.float32)
L = lum(lin)

# paint out the downlights: small, very bright blobs
spots = (L > 4.0).astype(np.uint8)  # the lamp cores; the dilation below takes their glare
n, lab, st, _ = cv2.connectedComponentsWithStats(spots)
sm = np.zeros_like(spots)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 2500: sm[lab == i] = 1
sm = cv2.dilate(sm, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
# not on the sheer curtain (the bright window behind it breaks into small bright pieces too)
sh0 = cv2.GaussianBlur((L > 1.5).astype(np.float32), (0, 0), 25)
sm[sh0 > 0.15] = 0
logi = np.log(lin + 1e-3)
for c in range(3):
    ch = logi[..., c]
    lo, hi = ch.min(), ch.max()
    u8 = ((ch - lo) / (hi - lo) * 65535).astype(np.uint16)
    # inpaint on 8 bit (opencv limitation) in two halves of precision
    r8 = cv2.inpaint((u8 >> 8).astype(np.uint8), sm, 9, cv2.INPAINT_TELEA).astype(np.float32) * 256
    logi[..., c] = np.where(sm > 0, r8 / 65535 * (hi - lo) + lo, ch)
lin = np.exp(logi) - 1e-3
# the warm cove light over the curtain: pull its colour to neutral
warm = np.clip((lin[..., 0] - lin[..., 2]) / (lin[..., 0] + lin[..., 2] + 1e-3), 0, 1)
wm = sstep(0.18, 0.4, warm)[..., None]
lin = lin * (1 - wm) + lum(lin)[..., None] * np.array([0.95, 0.95, 0.98], np.float32) * wm

# divide out the photograph's own lighting (broadly), keep the surfaces' shade and texture
L = lum(lin)
illum = cv2.GaussianBlur(L, (0, 0), 90) + 0.05
alb = lin / illum[..., None] ** 0.8
alb = alb / np.percentile(lum(alb), 90) * 0.75
alb = np.clip(alb, 0, 1.6)


# the sheer curtain (the bright window behind it in the photo): where the dawn comes through
sheer = sstep(2.0, 6.0, cv2.GaussianBlur(lum(np.load(src)[..., ::-1]), (0, 0), 6))

ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
def point_light(px, py, r0):
    d2 = ((xs - px) ** 2 + (ys - py) ** 2) / (W * W)
    return 1.0 / (d2 + r0 * r0)

# the phone is close (on the bed under the frame): a tight pool at the bottom, falling away fast up the ceiling
PH = point_light(0.58 * W, 1.06 * H, 0.11); PH /= PH[H - 1, int(0.58 * W)]; PH = PH ** 1.5
LA = point_light(-0.08 * W, 1.05 * H, 0.16); LA /= LA[H - 1, 0]
# the wardrobe's faces turned away from the bed: no direct light from below on the ceiling-side of the cove (approx.)
C_PH = np.array([0.3, 0.55, 1.0], np.float32)
C_LA = np.array([1.0, 0.6, 0.3], np.float32)
C_AMB = np.array([0.35, 0.45, 0.7], np.float32)
C_DAWN = np.array([0.45, 0.55, 0.85], np.float32)

T_PHONE, T_LAMP = 5, 27
def phone_level(f):
    if f < T_PHONE: return 0.0
    k = f - T_PHONE
    if k < 4: return [0.35, 0.05, 0.8, 0.5][k]          # the screen waking, with a stutter
    # the alert repeats: a strong pulse every 9 frames, never fully off
    ph = (k - 4) % 9
    return 0.4 + 0.6 * np.exp(-ph / 2.2)

def lamp_level(f):
    if f < T_LAMP: return 0.0
    k = f - T_LAMP
    return [0.6, 0.15, 0.9][k] if k < 3 else 1.0

rng = np.random.default_rng(7)
for f in frames:
    pl, ll = phone_level(f), lamp_level(f)
    E = (0.006 * C_AMB)[None, None, :] * np.ones((H, W, 1), np.float32)
    E = E + (PH * 1.3 * pl)[..., None] * C_PH
    E = E + (LA * 0.45 * ll)[..., None] * C_LA
    img = alb * E
    # the sheer: a faint cold dawn behind it (its own light, not reflected), and the room light on its folds
    img = img + sheer[..., None] * (0.012 * C_DAWN)
    # the camera exposes for the dark: a filmic roll-off, then display gamma
    img = img * 2.2
    img = img / (1 + img)
    img = np.clip(img, 0, 1) ** (1 / 2.2)
    img = np.clip((img - 0.03) / 0.97, 0, 1) ** 1.25  # a film toe: the dark stays dark
    img = img + rng.normal(0, 0.012, img.shape[:2])[..., None]
    o8 = (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f'a_{f:03d}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])
    print('frame', f, flush=True)
