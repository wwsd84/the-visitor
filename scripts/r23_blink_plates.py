"""Shot 16, round 23: four sharp exposures of a real Rubin star field, shown as negatives, for a full-frame blink.

Round 22's cold review (6/10): the simulated monitor (pixel grid, defocus, reflection) read as "a phone photo of a
screen, not data". This round the blink is the data itself, full frame and crisp: a patch of the Milky Way beside the
Trifid nebula (NSF-DOE Vera C. Rubin Observatory, CC BY 4.0), diffuse glow removed so only the point sources remain,
inverted (black stars on white) the way asteroid-measuring software shows plates. Each exposure is re-registered by
a fraction of a pixel and has its own seeing and noise; one faint object steps along a clear lane between them.
The box, the trail of earlier positions and the labels are drawn by the composition (src/v2/BlinkMacro.tsx), which
reads the object's positions from DOT below.

usage: python3 -I scripts/r23_blink_plates.py <outdir> [scale=1.3333]
Writes e_0..3.webp at output size, and prints the object's composition-pixel positions.
"""
import os, sys, numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public/assets/archive/use/rubin_trifid_lagoon_10k.jpg')
out = sys.argv[1]
SC = float(sys.argv[2]) if len(sys.argv) > 2 else 4 / 3
W, H = round(1920 * SC), round(1080 * SC)
os.makedirs(out, exist_ok=True)

# the object's place in each exposure, in composition pixels (1920x1080): a clear lane right of centre
DOT0 = np.array([1156.0, 708.0])
DSTEP = np.array([30.0, -12.0])

src = cv2.imread(SRC).astype(np.float32) / 255
# a 16:9 patch at the top right of the frame (stars of the Sagittarius Milky Way, the Trifid's glow below it)
x0, y0, cw = 2560, 0, 1536
crop = src[y0:y0 + cw * 9 // 16, x0:x0 + cw]
lum = crop @ np.array([0.114, 0.587, 0.299], np.float32)
lum = cv2.resize(lum, (W, H), interpolation=cv2.INTER_CUBIC)
bg = cv2.medianBlur((np.clip(lum, 0, 1) * 255).astype(np.uint8), 31).astype(np.float32) / 255
bg = cv2.GaussianBlur(bg, (0, 0), 8 * SC)
stars = np.clip(lum - bg, 0, None)
stars = stars / np.percentile(stars, 99.8)
# a short-exposure look: drop the faintest stars (the Milky Way's unresolved haze of them would bury a faint mover)
T = float(os.environ.get('THR', 0.22))
stars = np.clip(stars - T, 0, None) / (1 - T)

def score_lane(p0, step, s):
    """how much starlight lies on the object's lane and inside the box round each position"""
    d = cv2.GaussianBlur(np.clip(s, 0, 2), (0, 0), 3 * SC)
    tot = 0.0
    for e in range(4):
        x, y = (p0 + step * e) * SC
        r = int(34 * SC)
        tot += float(d[int(y) - r:int(y) + r, int(x) - r:int(x) + r].max())
    return tot

if os.environ.get('FIND'):
    best = []
    for x in range(820, 1250, 8):
        for y in range(420, 760, 8):
            best.append((score_lane(np.array([x, y], float), DSTEP, stars), x, y))
    best.sort(); print(best[:8]); sys.exit()

ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
for e in range(4):
    sh = [(0.0, 0.0), (0.35, -0.2), (-0.25, 0.3), (0.2, 0.4)][e]
    M = np.float32([[1, 0, sh[0]], [0, 1, sh[1]]])
    im = cv2.warpAffine(stars, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    im = cv2.GaussianBlur(im, (0, 0), [0.6, 0.85, 0.7, 0.95][e] * SC)
    x, y = (DOT0 + DSTEP * e) * SC
    sg = 1.7 * SC
    im += 1.05 * np.exp(-((xs - x) ** 2 + (ys - y) ** 2) / (2 * sg * sg))
    im += np.random.default_rng(50 + e).normal(0, 0.03, im.shape).astype(np.float32)
    # negative: paper-white sky, black stars; a gentle curve so faint stars still read
    v = np.clip(im, 0, 1.4) / 1.4
    v = v ** 0.75
    disp = 0.93 - 0.9 * v
    rgb = np.dstack([disp * 0.985, disp * 0.99, disp])
    o8 = (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, f'e_{e}.webp'), o8[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 94])
print('DOT', [list(map(float, DOT0 + DSTEP * e)) for e in range(4)])
