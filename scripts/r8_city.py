"""26: apartment towers before dawn (Mostafa Meraji, CC0, Wikimedia Commons), the city waking as the alert goes out.
Finds the windows in the photograph (glass darker than the facade round it), then writes two plates: every window dark
(the photo's few lit ones put out) and every window lit, each from its own pixels: the curtains and frames the photo
shows, brightened and warmed as if a lamp were on behind them, so no two are alike. The shot reveals them one by one.
r8_city.py <dark.jpg> <lit.jpg> <windows.ts> [debug.jpg]"""
import sys, numpy as np, cv2
im = cv2.imread('assets_src/r8/city/parand_17.jpg').astype(np.float32) / 255   # 3840x2880
Y0 = 330; im = im[Y0:Y0 + 2160]                                                     # 16:9, the tower's top to the street lights
H, W = im.shape[:2]
L = im @ np.array([0.114, 0.587, 0.299], np.float32)
loc = cv2.GaussianBlur(L, (0, 0), 22)
sky = np.zeros((H, W), np.uint8)
# the facades: not the sky (blue, smooth) and not the dark hillside
b, g, r = im[..., 0], im[..., 1], im[..., 2]
facade = ((r > b * 1.02) & (L > 0.18)).astype(np.uint8)
facade = cv2.morphologyEx(facade, cv2.MORPH_CLOSE, np.ones((41, 41), np.uint8))
dark = ((L < loc * 0.72) & (facade > 0)).astype(np.uint8)
bright = ((L > loc * 1.25) & (L > 0.55) & (facade > 0)).astype(np.uint8)
def boxes(m, amin, amax):
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), 8)
    out = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if not (amin <= a <= amax) or w < 6 or h < 8 or w > 3.2 * h or h > 3.5 * w: continue
        if a < 0.45 * w * h: continue                          # windows fill their box; railings and seams don't
        out.append((x, y, x + w, y + h))
    return out
win = boxes(dark | bright, 60, 9000)
lit_now = boxes(bright, 40, 9000)
# --- the grid: windows lie in columns at a steady spacing. Cluster the detections into columns, take each column's
# spacing, and fill the gaps between and beyond them; columns the detector missed are seeded by hand (1920 coords:
# x centre, width, height, first and last row's y centre, rows)
K = W / 1920
SEEDS = [(620, 14, 38, 267, 1055, 9), (1225, 44, 52, 216, 1045, 8), (1425, 30, 40, 278, 1015, 9)]
cols = []
for x0, y0, x1, y1 in sorted(win, key=lambda b: (b[0] + b[2]) / 2):
    cx = (x0 + x1) / 2
    if cols and abs(cols[-1]['cx'] - cx) < 0.6 * (x1 - x0): cols[-1]['b'].append((x0, y0, x1, y1)); cols[-1]['cx'] = np.mean([(b[0] + b[2]) / 2 for b in cols[-1]['b']])
    else: cols.append({'cx': cx, 'b': [(x0, y0, x1, y1)]})
out = []
for c in cols:
    bs = sorted(c['b'], key=lambda b: b[1])
    if len(bs) < 3: out += bs; continue
    w = np.median([b[2] - b[0] for b in bs]); h = np.median([b[3] - b[1] for b in bs])
    ys = [(b[1] + b[3]) / 2 for b in bs]; d = np.diff(ys); step = np.median(d[d > 0.6 * h]) if (d > 0.6 * h).any() else None
    have = list(bs)
    if step:
        # fill every gap that is a whole number of steps
        for a, b2 in zip(ys[:-1], ys[1:]):
            k = int(round((b2 - a) / step))
            for j in range(1, k): yc = a + (b2 - a) * j / k; have.append((int(c['cx'] - w / 2), int(yc - h / 2), int(c['cx'] + w / 2), int(yc + h / 2)))
    out += have
for x, w, h, ya, yb, n in SEEDS:
    for j in range(n):
        yc = (ya + (yb - ya) * j / (n - 1)) * K; xc = x * K
        out.append((int(xc - w * K / 2), int(yc - h * K / 2), int(xc + w * K / 2), int(yc + h * K / 2)))
win = [b for b in out if b[3] < H - 4 and b[1] > 4]
print(len(win), 'windows after the grid fill')
# --- the two plates
rng = np.random.default_rng(7)
darkp = im.copy(); litp = im.copy()
TINTS = [np.array(t, np.float32)[::-1] for t in [(1.0, 0.78, 0.5), (1.0, 0.86, 0.66), (1.0, 0.72, 0.42), (0.78, 0.86, 1.0), (0.95, 0.9, 0.85)]]
for x0, y0, x1, y1 in win:
    patch = im[y0:y1, x0:x1]; Lp = L[y0:y1, x0:x1]
    face = np.percentile(Lp, 90)
    glass = np.clip((face * 0.92 - Lp) / (face * 0.25 + 1e-3), 0, 1)
    glass = cv2.GaussianBlur(glass, (0, 0), 0.8)
    hh, ww = Lp.shape; core = Lp[hh // 5:hh - hh // 5, ww // 5:ww - ww // 5]
    was_lit = core.mean() > 0.5 and core.max() > 0.72
    if was_lit:                                                                  # put the photo's lit window out
        glass = np.clip((Lp - 0.42) / 0.15, 0, 1)
        d = patch * 0.16 * np.array([1.15, 1.0, 0.9], np.float32)
        darkp[y0:y1, x0:x1] = patch * (1 - glass[..., None]) + d * glass[..., None]
        continue
    t = TINTS[rng.integers(len(TINTS))]
    h, w = y1 - y0, x1 - x0
    ins = np.zeros((h, w), np.float32); ix, iy = max(1, int(w * 0.1)), max(1, int(h * 0.1))
    ins[iy:h - iy, ix:w - ix] = 1; ins = cv2.GaussianBlur(ins, (0, 0), 1.0)              # inside the frame only
    g2 = np.clip((face * 0.85 - Lp) / (face * 0.3 + 1e-3), 0, 1) * ins                 # glass, not the white frame
    sm = cv2.GaussianBlur(patch, (0, 0), 1.6)                                         # the curtain, without the sensor noise
    m = Lp[g2 > 0.5].mean() if (g2 > 0.5).any() else Lp.mean()
    gain = np.clip(rng.uniform(0.5, 0.75) / max(m, 1e-3), 1.8, 6)
    yy = np.linspace(1.0, 0.7, h)[:, None, None]                                      # the lamp is up by the ceiling
    flat = np.array(t, np.float32) * rng.uniform(0.45, 0.65)
    lit = np.clip((sm * gain * t * 0.6 + flat * 0.4) * yy, 0, 1)
    frame = patch * (1 - 0.18 * ins[..., None])                                       # frames go a little dark against it
    litp[y0:y1, x0:x1] = lit * g2[..., None] + frame * (1 - g2[..., None])
cv2.imwrite(sys.argv[1], np.clip(darkp * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
cv2.imwrite(sys.argv[2], np.clip(litp * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
open(sys.argv[3], 'w').write('// windows in the 26 plate, composition pixels [x0, y0, x1, y1] (written by scripts/r8_city.py)\nexport default '
    + str([[float(round(v / K, 1)) for v in b] for b in win]) + ' as number[][];\n')
dbg = (litp * 255).astype(np.uint8).copy()
for x0, y0, x1, y1 in win: cv2.rectangle(dbg, (x0, y0), (x1, y1), (0, 255, 0), 2)
if len(sys.argv) > 4: cv2.imwrite(sys.argv[4], cv2.resize(dbg, (1920, 1080)))
print(len(win), 'windows,', len(lit_now), 'lit in the photo')
np.save('/tmp/claude-0/-home-user/7f1cda34-97bd-5419-9021-0bffa5aaebf5/scratchpad/r8/city_win.npy', np.array(win))
