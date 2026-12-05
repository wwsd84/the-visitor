"""Shot 31, round 21: a real dust wall.

Twenty rounds of composited dust (launch-cloud footage laid along a depth front) never read as a real dust storm. This
uses one: the haboob that crossed Phoenix on 5 July 2011, filmed from the desert as the wall marched across a storm sky
("Dust Storm on 7-5-2011", TheOkjoe, CC BY 3.0, via Wikimedia Commons; frames 287.7-295.3 s, a locked-off take,
in public/assets/ph/haboob/, gitignored). Mirrored, it comes in from the right, as the blast's dust does in 29.

The footage becomes the sky behind the city (the city plate's own sky matte), its ground line on the city's horizon, and
it scales up through the shot as the wall comes on. Where the wall stands on the horizon in the footage (measured each
frame: the wall is dark against the bright sunset band), it continues into the city: every building farther away than
the front (the depth estimate of the plate, as in round 18) goes inside it, coloured by the wall's own pixels behind it.

usage: python3 -I scripts/r21_shock_haboob.py <disp.npy> <outdir> [scale=1.3333] [frames a-b or list]
"""
import os, sys, numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PL = os.path.join(ROOT, 'public/assets/ph/plates')
HB = os.path.join(ROOT, 'public/assets/ph/haboob')
HIT, DUR, NH = 196, 226, 229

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

plate = cv2.imread(os.path.join(PL, 'shock.jpg'))[:, :, ::-1].astype(np.float32) / 255
fg = cv2.imread(os.path.join(PL, 'shock_fg.png'), cv2.IMREAD_UNCHANGED)[:, :, 3].astype(np.float32) / 255
disp = np.load(disp_path)
plate = cv2.resize(plate, (W, H), interpolation=cv2.INTER_AREA)
fg = cv2.resize(fg, (W, H), interpolation=cv2.INTER_AREA)[..., None]
disp = cv2.GaussianBlur(cv2.resize(disp, (W, H), interpolation=cv2.INTER_AREA), (0, 0), 1.2 * SC)
lum = plate @ np.array([0.2126, 0.7152, 0.0722], np.float32)
plate = lum[..., None] + (plate - lum[..., None]) * 0.68
plate = np.clip((plate * 1.1 - 0.5) * 1.08 + 0.5, 0, 1) * np.array([1.0, 0.99, 0.97], np.float32)

xs = (np.arange(W, dtype=np.float32) / W)[None, :]
ys = (np.arange(H, dtype=np.float32) / H)[:, None]
HOR = 0.53          # the far skyline's base on screen
GL = 0.818          # the footage's ground line (fraction of its height)

def footage(t):
    """the haboob frame for comp frame t, mirrored, graded to the cold storm light of 29, scaled and placed"""
    k = int(np.clip(round(t), 0, NH - 1)) + 1
    raw = cv2.imread(os.path.join(HB, f'h_{k:03d}.jpg'))
    fh, fw = raw.shape[:2]
    # a desert tree stands on the footage's horizon: painted out (dark branches against the bright band, in its box)
    x0, x1, y0, y1 = int(0.6 * fw), int(0.92 * fw), int(0.5 * fh), int(0.86 * fh)
    g = cv2.cvtColor(raw[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY).astype(np.float32)
    bg = cv2.medianBlur(raw[y0:y1, x0:x1], 31)
    gb = cv2.cvtColor(bg, cv2.COLOR_BGR2GRAY).astype(np.float32)
    m = ((gb - g) > 10).astype(np.uint8) * 255
    m = cv2.dilate(m, np.ones((5, 5), np.uint8))
    mask = np.zeros((fh, fw), np.uint8); mask[y0:y1, x0:x1] = m
    mask[int(GL * fh) + 2:] = 0  # the ground itself is never seen
    fill = cv2.inpaint(raw, mask, 3, cv2.INPAINT_NS)
    fill = cv2.GaussianBlur(fill, (0, 0), 2.5)
    fm = cv2.GaussianBlur(cv2.dilate(mask, np.ones((7, 7), np.uint8)).astype(np.float32) / 255, (0, 0), 3)[..., None]
    raw = (raw * (1 - fm) + fill * fm).astype(np.uint8)
    im = raw[:, ::-1, ::-1].astype(np.float32) / 255
    # grade: a little darker and warmer in the dust, the sky kept cold
    l = im @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    im = l[..., None] + (im - l[..., None]) * 0.85
    im = np.clip(im * 1.1, 0, 1) * np.array([1.08, 1.0, 0.86], np.float32)  # the dust a warm grey-brown, like 32's
    # scale: it fills the width, then grows as the wall comes on, anchored at the right edge on the ground line
    s = (W / fw) * lerp(1.0, 1.7, sstep(0, HIT + 10, t) ** 1.6)
    gx, gy = W, HOR * H + 0.012 * H               # canvas anchor (right edge, horizon)
    ax, ay = fw, GL * fh                          # footage anchor (right edge, ground line)
    M = np.array([[s, 0, gx - s * ax], [0, s, gy - s * ay]], np.float32)
    canvas = cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    # where the wall stands on the horizon: dark against the bright band; one value per column
    band = canvas[int(gy - 0.03 * H * s / (W / fw)):int(gy - 0.004 * H), :, :].mean(axis=(0, 2))
    wallcol = np.clip((0.62 - band) / 0.12, 0, 1)
    wallcol = cv2.GaussianBlur(wallcol[None, :].astype(np.float32), (0, 0), 70 * SC)[0]
    return canvas, wallcol, gy

# billow noise for the front (fixed fields, drifted per frame): ~60 px and ~20 px lobes, zero-mean, unit-ish range
_r = np.random.default_rng(22)
def _noise(cell):
    a = _r.random((H // cell + 3, (2 * W) // cell + 3)).astype(np.float32)
    a = cv2.resize(a, ((a.shape[1]) * cell, (a.shape[0]) * cell), interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(a, (0, 0), cell * 0.35)
    return (a - a.mean()) / (a.std() * 3 + 1e-6)
NZ, NZ2 = _noise(int(60 * SC)), _noise(int(20 * SC))

for f in frames:
    t = float(f)
    sky, wallcol, gy = footage(t)
    # the dust's colour at each city pixel: the wall's own pixels behind it, down to just above its base, then its base
    # colour carried down (blurred, so the desert scrub below the footage's ground line never shows)
    ycut = int(gy - 0.01 * H)
    soft = cv2.GaussianBlur(sky, (0, 0), 5 * SC)
    dust = soft.copy()
    # the wall's own colour per column, from the band above its base where it stands; where it does not stand yet, the
    # nearest wall to its right (it comes from the right). Never the sky's
    b0 = int(ycut - 0.07 * H)
    bandc = soft[b0:ycut].mean(axis=0)                       # (W, 3)
    wl = wallcol.copy(); colc = bandc.copy(); last = bandc[-1].copy()
    for x in range(W - 1, -1, -1):
        if wl[x] > 0.5: last = bandc[x]
        colc[x] = bandc[x] * wl[x] + last * (1 - wl[x])
    colc = cv2.GaussianBlur(colc[None].astype(np.float32), (0, 0), 20 * SC)[0]
    # texture: the wall body reflected about its base, as luminance relative to its local mean (billows, not streaks)
    ry = np.clip(2 * ycut - np.arange(ycut, H), 0, H - 1)
    rl = cv2.GaussianBlur(soft[ry].mean(axis=2), (0, 0), 8 * SC)
    tex = np.clip(rl / (cv2.GaussianBlur(rl, (0, 0), 60 * SC) + 1e-3), 0.82, 1.18)
    # round 22: the reflection read as a mirror image on water. Below the wall's base the body is its own colour with soft,
    # drifting, non-repeating lobes (the front's billow noise), and only a trace of the reflected texture
    lob = np.roll(NZ, -int(t * 1.5 * SC) % NZ.shape[1], axis=1)[:H, :W]
    tex = 1 + 0.25 * (tex - 1) + 0.15 * lob[ycut:]
    dust[ycut:] = colc[None] * tex[..., None]
    # in the sky rows the city's dust is the wall where it stands, its colour elsewhere
    wmask = np.clip((0.62 - soft[:ycut].mean(axis=2)) / 0.12, 0, 1)[..., None]
    dust[:ycut] = soft[:ycut] * wmask + colc[None] * (1 - wmask)
    # no seam at the wall's base: its body fades in over a band above it
    band = int(0.07 * H); yb = ycut - band
    wb = sstep(0, 1, (np.arange(band, dtype=np.float32) / band))[:, None, None]
    body = colc[None] * (1 + 0.15 * lob[yb:ycut])[..., None]
    dust[yb:ycut] = dust[yb:ycut] * (1 - wb) + body * wb
    dust *= (1 - 0.2 * sstep(HOR, 1.0, ys))[..., None]       # its base, under its own mass, darker
    # the front's depth (disparity): far blocks first, the tower, then the roofs beside us
    # round 22: the rooftop part ends at frame 150 (then real footage of the hit takes over), so the front reaches the near
    # roofs by then
    Fd = float(np.interp(t, [0, 40, 70, 100, 125, 142, 152], [0.02, 0.1, 0.24, 0.42, 0.62, 0.8, 0.92]))
    cov = wallcol[None, :, None] * np.ones((H, 1, 1), np.float32)
    n = cv2.GaussianBlur(dust.mean(axis=2), (0, 0), 3 * SC)
    # round 22 (cold review: "the tower turns uniformly translucent", "a hard matte-cut edge"): the front is billowing, not a
    # plane: two scales of drifting noise push it in and out, so a building goes in lobe by lobe, and once inside it is gone
    # (a short fog distance), not ghosted
    ox_ = int(t * 2.2 * SC) % NZ.shape[1]
    nz = np.roll(NZ, -ox_, axis=1)[:H, :W] + 0.5 * np.roll(NZ2, -int(t * 4.5 * SC) % NZ2.shape[1], axis=1)[:H, :W]
    Feff = Fd + 0.05 * (n - 0.4) + 0.09 * nz + 0.14 * sstep(HOR - 0.08, 1.0, ys) * sstep(10, 60, t)
    behind = np.clip(Feff - disp, 0, None)
    inside = ((1 - np.exp(-behind / 0.018)) * sstep(-0.005, 0.005, Feff - disp))[..., None] * cov
    ahead = np.clip(disp - Feff, 0, 1)[..., None]
    shadow = sstep(0.45, 0.0, ahead) * sstep(10, 70, t) * cov
    city = plate * (1 - 0.55 * shadow)
    dimg = sstep(30, 190, t)
    city = city * (1 - 0.22 * dimg) * np.array([1.0, 0.95, 0.88], np.float32) ** dimg
    haze_a = np.clip(0.6 * np.exp(-ahead / 0.09) * cov + 0.32 * dimg * (1 - disp[..., None]) ** 0.7, 0, 0.92) * sstep(5, 40, t)
    city = city * (1 - haze_a) + dust * haze_a
    city = city * (1 - inside) + dust * inside
    rgb = city * fg + sky * (1 - fg)
    o8 = (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f's_{f:03d}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])
    print('frame', f, flush=True)
