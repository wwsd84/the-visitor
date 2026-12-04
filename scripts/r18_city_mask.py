"""Round 18: tighten the 26 building mask along the rooflines.

city2_bldg.png (scripts/r8_city.py) starts 20-30 px above the far block's real roof, so a band of bright dawn sky was
graded as facade and read as a light seam against the sky. For each column, starting at the mask's top edge, clear the
mask while the dark plate is still sky-bright, plus a 2 px margin. Writes city2_bldg2.png beside it.
"""
import numpy as np
from PIL import Image

D = 'public/assets/ph/plates/'
m = np.array(Image.open(D + 'city2_bldg.png').convert('RGBA'))
lum = np.array(Image.open(D + 'city2_dark.jpg').convert('L')).astype(np.int16)
a = m[:, :, 3].copy()
H, W = a.shape
cleared = 0
for x in range(W):
    col = a[:, x]
    ys = np.nonzero(col > 8)[0]
    if not len(ys):
        continue
    y = ys[0]
    y0 = y
    while y < H and lum[y, x] > 200:
        y += 1
    if y > y0:
        a[y0:min(H, y + 2), x] = 0
        cleared += y + 2 - y0
m[:, :, 3] = a
Image.fromarray(m).save(D + 'city2_bldg2.png')
print('cleared px', cleared)
