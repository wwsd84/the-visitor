"""Shot 26, round 25: the city wakes, the real time-lapse played in reverse (the whole shot: 150 frames, no cut).

The source is a locked-off time-lapse of the backs of terraced houses in Brussels ("Sunset on Avenue Marie-José,
Woluwe-Saint-Lambert", Trougnouf, Wikimedia Commons, CC BY 4.0), filmed from dusk into night. Played forward (round 24)
it told the wrong story: the sky darkens and rooms go out, people going to bed. Played backward over source frames
102 -> 76, the sky lifts from the city-lit overcast toward a violet blue hour and rooms come on: of the windows that
switch in that span, 39 switch on and 14 off (32 end lit that started dark), measured by scripts on the source.
Frames 103-107 (a plane's trail) are left out; nothing in the span has a direction a viewer could read backwards
(no traffic, people or smoke in frame; the overcast has no visible drift at this rate).
Every pixel of every frame gets the same treatment:
  - one exposure and white balance per frame (the facades' median brought to the blue-hour reference frame), plus a
    slow global exposure lift over the shot (the light coming up);
  - one global tone curve (a power on luminance, colour kept): the rooms, the brightest things in frame, keep their own
    interiors, everything else falls to pre-dawn;
  - a global cool split-tone over shadows and mids (never warm), a crossfade between neighbouring source frames, and one
    slow push from the full width of the source frame onto the block where the rooms come on.
No masks, no keys, no sky replacement: the sky and every window are the camera's.

usage: python3 -I scripts/r25_city_reversed.py <frames dir> <out dir> [frames: a-b or list]
"""
import os, sys, numpy as np, cv2

src, out = sys.argv[1], sys.argv[2]
W, H = 2560, 1440
NOUT, S0, S1 = 150, 102, 76   # played backward: source 102 -> 76, ~5.8x slower than filmed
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
    im = im * lerp(0.82, 1.08, sstep(0, 1, (S0 - k) / (S0 - S1)))   # the light coming up over the shot (global)
    L = np.maximum(lum(im), 1e-4)
    Lo = 0.9 * np.clip(L, 0, 1.2) ** 2.4             # one tone curve for the frame: evening to night
    o = im * (Lo / L)[..., None]
    sh = (1 - sstep(0.05, 0.55, Lo))[..., None]      # global split-tone: shadows and mids toward blue-violet, rooms kept
    o = o * (1 - sh * 0.45) + sh * 0.45 * Lo[..., None] * np.array([0.78, 0.84, 1.45], np.float32)
    _c[k] = o.astype(np.float32)
    return _c[k]

A0 = dict(cx=0.5, cy=0.5, w=1.0)     # the full width of the source: as much of the city as the camera saw
A1 = dict(cx=0.27, cy=0.53, w=0.52)  # onto the left block, where the rooms come on (the few that go off are on the tower, right)
for f in frames:
    t = f / (NOUT - 1)
    sk = lerp(S0, S1, t); k0 = int(np.ceil(sk)); k1 = max(S1, k0 - 1); a = k0 - sk   # backward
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
