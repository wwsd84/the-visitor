"""Round 10, shot 31: the blast wave as its effects on the real city plate (public/assets/ph/plates/shock.jpg).
Finds the windows on each facade (dark panes on light walls, local-contrast threshold, connected components) and gives
each building an arrival time: the wave comes from far right, behind the skyline, and reaches our roof last.
Writes src/v2/shock_windows.json: { windows: [[x, y, w, h, arrival], ...], roofs: [[x0, y0, x1, y1, arrival], ...],
arrival: 80x45 grid of arrival frames (plate px / 40) for the dust veil }."""
import json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

im = Image.open('public/assets/ph/plates/shock.jpg').convert('L')
W, H = im.size
L = np.asarray(im).astype(np.float32) / 255
mean = np.asarray(im.filter(ImageFilter.BoxBlur(26))).astype(np.float32) / 255
# buildings: (x0, y0, x1, y1, arrival frame at its right edge, dark-window threshold)
B = [
    (2440, 730, 2900, 1000, 30, 0.08), (1690, 830, 1900, 1000, 36, 0.08), (2020, 760, 2300, 940, 38, 0.08),
    (0, 820, 380, 1170, 44, 0.07), (370, 980, 520, 1180, 46, 0.07), (720, 930, 1010, 1460, 50, 0.07),
    (1020, 0, 1700, 1400, 58, 0.06),
    (1730, 900, 2560, 1800, 80, 0.09), (1190, 1160, 1960, 1800, 92, 0.09),
    (2340, 840, 3200, 1800, 112, 0.08),
]
SPREAD = 14  # frames for the wave to cross the widest building, right to left
wins = []
for (x0, y0, x1, y1, arr, th) in B:
    sub = L[y0:y1, x0:x1]; m = mean[y0:y1, x0:x1]
    mask = (sub < m - th)
    mask = ndi.binary_opening(mask, iterations=2)
    lab, n = ndi.label(mask)
    for sl in ndi.find_objects(lab):
        if sl is None: continue
        h = sl[0].stop - sl[0].start; w = sl[1].stop - sl[1].start; a = w * h
        if a < 260 or a > 14000 or w > 260 or h > 200 or w < 12 or h < 14: continue
        x = x0 + sl[1].start; y = y0 + sl[0].start
        # earlier buildings in the list are farther; a window that falls inside a nearer building belongs to it
        owner = arr
        for (bx0, by0, bx1, by1, barr, _) in B:
            if bx0 <= x + w / 2 < bx1 and by0 <= y + h / 2 < by1: owner = max(owner, barr) if barr >= arr else owner
        t = owner + SPREAD * (1 - (x + w / 2) / W)
        wins.append([int(x), int(y), int(w), int(h), round(float(t), 1)])
# roof lines the wave lifts dust from (x0, y0, x1, y1): the skyline tops
roofs = [[2440, 760, 2900, 740], [1700, 840, 1900, 840], [0, 835, 380, 840], [740, 1090, 1000, 1080], [1730, 905, 2560, 900],
         [1190, 1170, 1960, 1170], [2340, 850, 3200, 830], [0, 1585, 900, 1595]]
for r in roofs:
    xm = (r[0] + r[2]) / 2; ym = (r[1] + r[3]) / 2
    arr = max([b[4] for b in B if b[0] <= xm < b[2] and b[1] - 40 <= ym < b[3]] or [120])
    if r[1] > 1500: arr = 122
    r.append(round(arr + SPREAD * (1 - xm / W), 1))
# arrival grid for the dust veil: the sky behind gets it first, the nearest roof last
G = np.full((45, 80), 20.0)
for (x0, y0, x1, y1, arr, _) in B:
    G[y0 // 40:(y1 + 39) // 40, x0 // 40:(x1 + 39) // 40] = arr
G[1580 // 40:, :900 // 40] = 122
G += SPREAD * (1 - (np.arange(80)[None, :] * 40 + 20) / W)
G = ndi.gaussian_filter(G, 1.6, mode='nearest')  # no block edges in the haze
json.dump({'windows': wins, 'roofs': roofs, 'arrival': np.round(G, 1).tolist()}, open('src/v2/shock_windows.json', 'w'))
print(len(wins), 'windows')
vis = Image.open('public/assets/ph/plates/shock.jpg').convert('RGB')
from PIL import ImageDraw
d = ImageDraw.Draw(vis)
for x, y, w, h, t in wins: d.rectangle([x, y, x + w, y + h], outline=(255, int(255 * min(1, t / 130)), 0), width=4)
vis.resize((1600, 900)).save('/tmp/claude-0/shock_windows.jpg')
