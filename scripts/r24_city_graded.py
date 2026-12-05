"""Shot 26, round 24: the city wakes, the real time-lapse as filmed (the whole shot: 150 frames, no cut).

Round 23 (motion review 5/10): the lit windows read as composited (wavy masks, blobs, smeared interiors). Round 24 drops
per-window work entirely. The source is a locked-off time-lapse of the backs of terraced houses in Brussels ("Sunset on
Avenue Marie-José, Woluwe-Saint-Lambert", Trougnouf, Wikimedia Commons, CC BY 4.0), in which real rooms light up one by
one. Every pixel of every frame gets the same treatment:
  - one exposure and white balance per frame (the facades' median brought back to the first frame's: the camera's own
    exposure ramp taken out), the same three numbers for the whole frame;
  - one global tone curve (a power on luminance, colour kept) that takes the evening exposure down to night: the rooms,
    being the brightest things in frame, stay bright with their own interiors, everything else falls to the blue;
  - a global cool split-tone in the shadows, a crossfade between neighbouring source frames, and a slow push.
No masks, no keys, no sky replacement: the sky and every window are the camera's.

usage: python3 -I scripts/r24_city_graded.py <frames dir> <out dir> [frames: a-b or list]
"""
import os, sys, numpy as np, cv2

src, out = sys.argv[1], sys.argv[2]
W, H = 2560, 1440
NOUT, S0, S1 = 150, 58, 120   # the section where the sky has settled to night and rooms keep lighting, played ~2.4x slower
frames = list(range(NOUT))
if len(sys.argv) > 3:
    a = sys.argv[3]
    frames = list(range(int(a.split('-')[0]), int(a.split('-')[1]) + 1)) if '-' in a else [int(x) for x in a.split(',')]
os.makedirs(out, exist_ok=True)

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
lum = lambda im: im @ np.array([0.2126, 0.7152, 0.0722], np.float32)
def load(k): return cv2.imread(os.path.join(src, f'w_{k:03d}.jpg'))[:, :, ::-1].astype(np.float32) / 255

ref = load(1)
SH, SW = ref.shape[:2]
band = np.zeros((SH, SW), bool); band[int(0.45 * SH):int(0.7 * SH)] = True   # the facades (a fixed band of the frame)
ref_lvl = np.array([np.median(ref[..., c][band]) for c in range(3)], np.float32)

_c = {}
def graded(k):
    if k in _c: return _c[k]
    if len(_c) > 4: _c.clear()
    im = load(k)
    lvl = np.array([np.median(im[..., c][band]) for c in range(3)], np.float32)
    im = im * (ref_lvl / lvl)                        # one exposure and white balance for the frame
    L = np.maximum(lum(im), 1e-4)
    Lo = 0.9 * np.clip(L, 0, 1.2) ** 2.4             # one tone curve for the frame: evening to night
    o = im * (Lo / L)[..., None]
    sh = (1 - sstep(0.0, 0.25, Lo))[..., None]       # global split-tone: shadows toward blue
    o = o * (1 - sh * 0.35) + sh * 0.35 * Lo[..., None] * np.array([0.7, 0.9, 1.45], np.float32)
    _c[k] = o.astype(np.float32)
    return _c[k]

A0 = dict(cx=0.5, cy=0.46, w=0.88)
A1 = dict(cx=0.57, cy=0.52, w=0.62)  # ending tighter on the tower and the block to its right, where most rooms light (clear of a plane's trail at the top right)
for f in frames:
    t = f / (NOUT - 1)
    sk = lerp(S0, S1, t); k0 = int(np.floor(sk)); k1 = min(S1, k0 + 1); a = sk - k0
    rgb = graded(k0) * (1 - a) + graded(k1) * a
    p = sstep(0, 1, t)
    cw = lerp(A0['w'], A1['w'], p) * SW; ch = cw * H / W
    cx = np.clip(lerp(A0['cx'], A1['cx'], p) * SW, cw / 2, SW - cw / 2)
    cy = np.clip(lerp(A0['cy'], A1['cy'], p) * SH, ch / 2, SH - ch / 2)
    s = W / cw
    M = np.array([[s, 0, W / 2 - s * cx], [0, s, H / 2 - s * cy]], np.float32)
    o = cv2.warpAffine(rgb, M, (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    o8 = (np.clip(o, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f'c_{f:03d}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
    print('frame', f, flush=True)
