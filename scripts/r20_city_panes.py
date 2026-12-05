"""Round 20, shot 26: the glass of every window in the city plate, so a room's light is seen only through its panes
and the real frames, mullions and curtains stay in front of it.

For each window the finder listed (src/v2/city_windows.ts, composition px; plate px = 2x), the window's frame is
found as the bright bars that run the full height or width of the opening (the PVC frame and the mullion catch the
dusk; glass and curtains don't make full-length bright lines). The panes are the cells between those bars. Their
texture (the curtain folds and nets the photograph shows behind the glass) is kept as a grey level, so a lamp behind
lights the curtain, not a flat card.

Writes public/assets/ph/plates/city3_panes.png (3840x2160 RGBA: RGB = curtain transmission, A = glass) and
src/v2/city_panes.ts (each window's opening, outer frame included, in composition px).
r20_city_panes.py [debug.jpg]"""
import sys, json, numpy as np, cv2

P = 'public/assets/ph/plates/'
im = cv2.imread(P + 'city2_dark.jpg').astype(np.float32) / 255
H, W = im.shape[:2]
L = im @ np.array([0.114, 0.587, 0.299], np.float32)
s = open('src/v2/city_windows.ts').read()
WIN, _ = json.JSONDecoder().raw_decode(s[s.index('export default ') + 15:])

# measured by eye (plate px): the two windows the shot leans on, whose white nets behind white frames defeat the tests
OVERRIDE = {(2406, 853): [(2409, 875, 2420, 961), (2425, 875, 2460, 961), (2465, 875, 2485, 961)],
            (2406, 1090): [(2410, 1112, 2417, 1194), (2424, 1112, 2461, 1194), (2469, 1112, 2484, 1194)]}
out = np.zeros((H, W, 4), np.float32)
kept = []
for x0, y0, x1, y1 in WIN:
    X0, Y0, X1, Y1 = [int(round(v * 2)) for v in (x0, y0, x1, y1)]
    w, h = X1 - X0, Y1 - Y0
    if w < 14 or h < 14 or h > 2.4 * w or h < 0.55 * w: continue
    if any(max(0, min(X1, a1) - max(X0, a0)) * max(0, min(Y1, b1) - max(Y0, b0)) > 0.15 * w * h for a0, b0, a1, b1, *_ in kept): continue
    px, py = max(2, int(w * 0.18)), max(2, int(h * 0.14))
    ax0, ay0, ax1, ay1 = max(0, X0 - px), max(0, Y0 - py), min(W, X1 + px), min(H, Y1 + py)
    c = L[ay0:ay1, ax0:ax1]
    fr = np.percentile(c, 96)                        # the frame's own level (it is the brightest thing in the opening)
    wall = np.median(np.concatenate([L[ay0:ay1, ax0:ax0 + 2].ravel(), L[ay0:ay1, ax1 - 2:ax1].ravel()]))
    thr = max(wall * 1.04, 0.62 * fr + 0.38 * np.percentile(c, 25))
    br = (c > thr).astype(np.float32)
    # bars: columns/rows bright over most of the opening's height/width (measured over the detected glass span only)
    iy0, iy1, ix0, ix1 = Y0 - ay0, Y1 - ay0, X0 - ax0, X1 - ax0
    col = br[iy0:iy1].mean(0); row = br[:, ix0:ix1].mean(1)
    vb = col > 0.55; hb = row > 0.55
    # the outer frame: the first bar from each side (fall back to the detected rect)
    cols = np.where(vb)[0]; rows = np.where(hb)[0]
    def outer(idx, lo, hi, n):
        a = idx[idx < lo + (hi - lo) * 0.35]; b = idx[idx > hi - (hi - lo) * 0.35]
        return (a.min() if len(a) else max(0, lo - 1)), (b.max() if len(b) else min(n - 1, hi))
    fx0, fx1 = outer(cols, ix0, ix1, c.shape[1]); fy0, fy1 = outer(rows, iy0, iy1, c.shape[0])
    if fx1 - fx0 < 10 or fy1 - fy0 < 10: continue
    m = np.zeros_like(c)
    m[fy0:fy1 + 1, fx0:fx1 + 1] = 1
    m[:, vb] = 0; m[hb, :] = 0
    # the panes themselves: glass is far darker than the frame and the wall round it. Split the opening into dark and
    # light (Otsu), take each large dark blob's bounding box (curtains can leave light holes in it) and keep it only
    # where it is mostly dark: rectangles of glass, inside the frame's bars
    gmed = np.percentile(c[iy0:iy1, ix0:ix1], 30)          # the glass (the darkest third of the opening)
    dk = (c < gmed + 0.38 * max(0.02, wall - gmed)).astype(np.uint8)   # the frame's rails and the sill shadow stay out
    dk = cv2.morphologyEx(dk, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(dk, 4)
    boxes = np.zeros_like(c)
    for i in range(1, n):
        bx, by, bw, bh, ar = st[i]
        if ar < 0.06 * w * h or bw < 4 or bh < 6: continue
        sub = dk[by:by + bh, bx:bx + bw]
        # trim rows/columns at the box's edges that are mostly light (a blob can leak along a shadow line)
        rr = sub.mean(1) > 0.5; cc = sub.mean(0) > 0.5
        if rr.sum() < 4 or cc.sum() < 3: continue
        def run(v):   # the longest unbroken run (a rail or the sill's shadow line splits glass from what is below it)
            best, start = (0, -1), None
            for k, x in enumerate(list(v) + [False]):
                if x and start is None: start = k
                elif not x and start is not None:
                    if k - start > best[1] - best[0] + 1: best = (start, k - 1)
                    start = None
            return best
        def runs(v):
            out, start = [], None
            for k, x in enumerate(list(v) + [False]):
                if x and start is None: start = k
                elif not x and start is not None: out.append((start, k - 1)); start = None
            return out
        # a blob can hold two panes joined along the sill's shadow: each run of dark columns (split by the mullion) is
        # a pane, its height the longest run of dark rows within it
        for c0, c1 in runs(cc):
            if c1 - c0 < 3: continue
            r0, r1 = run(sub[:, c0:c1 + 1].mean(1) > 0.5)
            if r1 - r0 < 5: continue
            boxes[by + r0:by + r1 + 1, bx + c0:bx + c1 + 1] = 1
    m = m * boxes if boxes.sum() > 0.4 * m.sum() else m   # light curtains: the glass is not dark; the frame's bars alone
    m = cv2.erode(m, np.ones((2, 2), np.uint8))
    if (X0, Y0) in OVERRIDE:
        m = np.zeros_like(c)
        for qx0, qy0, qx1, qy1 in OVERRIDE[(X0, Y0)]: m[qy0 - ay0:qy1 - ay0, qx0 - ax0:qx1 - ax0] = 1
    if m.sum() < 0.25 * w * h:
        # light curtains behind light frames: neither the dark-glass nor the bar test holds. The opening inset by the
        # frame's width, less its mullions (the columns brightest against their neighbours)
        m = np.zeros_like(c); fx, fy = max(2, int(w * 0.09)), max(2, int(h * 0.08))
        m[iy0 + fy:iy1 - fy, ix0 + fx:ix1 - fx] = 1
        prof = cv2.GaussianBlur(c[iy0 + fy:iy1 - fy, ix0:ix1].mean(0, keepdims=True), (0, 0), 0.8)[0]
        loc = prof - cv2.blur(prof[None], (15, 1))[0]
        bars = np.where(loc > max(0.02, 1.4 * loc.std()))[0]
        for bx in bars:
            if fx < bx < ix1 - ix0 - fx: m[:, max(0, ix0 + bx - 2):ix0 + bx + 3] = 0
    if m.sum() < 0.25 * w * h: continue
    # what is behind the glass: curtain folds, nets, a blind, as a transmission (0.35 .. 1)
    gl = c[m > 0]
    lo, hi = np.percentile(gl, 5), np.percentile(gl, 97)
    t = np.clip((c - lo) / max(1e-3, hi - lo), 0, 1)
    t = cv2.GaussianBlur(t, (0, 0), 0.8)
    t = 0.45 + 0.55 * t
    a = cv2.GaussianBlur(m, (0, 0), 0.7) * m.clip(0, 1)
    a = np.maximum(a, cv2.GaussianBlur(m, (0, 0), 0.6) * 0.8)
    sl = out[ay0:ay1, ax0:ax1]
    sl[..., 0:3] = np.where(a[..., None] > sl[..., 3:4], t[..., None], sl[..., 0:3])
    sl[..., 3] = np.maximum(sl[..., 3], a)
    kept.append((X0, Y0, X1, Y1))
    # the opening, frame included (composition px)
    WIN_OUT = (ax0 + fx0) / 2, (ay0 + fy0) / 2, (ax0 + fx1 + 1) / 2, (ay0 + fy1 + 1) / 2
    kept[-1] = (X0, Y0, X1, Y1, *WIN_OUT)

o8 = (out.clip(0, 1) * 255).astype(np.uint8)
cv2.imwrite(P + 'city3_panes.png', cv2.cvtColor(o8, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_PNG_COMPRESSION, 9])
rects = [[round(v, 1) for v in k[4:]] for k in kept]
open('src/v2/city_panes.ts', 'w').write('// each window\'s opening (outer frame included), composition px [x0, y0, x1, y1]; its glass is the alpha of\n'
    '// public/assets/ph/plates/city3_panes.png (written by scripts/r20_city_panes.py)\nexport default ' + json.dumps(rects) + ' as number[][];\n')
print(len(rects), 'windows')
if len(sys.argv) > 1:
    d = (im * 255).astype(np.uint8).copy()
    d[out[..., 3] > 0.5] = (np.array([40, 160, 255]) * 0.6 + d[out[..., 3] > 0.5] * 0.4).astype(np.uint8)
    cv2.imwrite(sys.argv[1], d)
