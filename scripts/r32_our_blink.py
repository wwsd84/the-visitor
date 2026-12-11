#!/usr/bin/env python3
"""Round 32: the dramatized discovery frames of the story's rock (shots 02, 15, 34), in the same 269×256 CCD look as the real
2014 AA frames of shot 03's old panel: four exposures, minutes apart, in brightening dawn twilight (sky level and a
glow rising toward the lower right, where the Sun is below the horizon), so faint stars drown exposure by exposure.
The stars stay put; one dot steps across. Labelled DRAMATIZATION wherever it is shown."""
import numpy as np
from PIL import Image
W, H = 269, 256
rng = np.random.default_rng(452)
n = 110
sx, sy = rng.uniform(0, W, n), rng.uniform(0, H, n)
flux = 10 ** rng.uniform(1.0, 3.2, n)              # a few bright stars, many faint
yy, xx = np.mgrid[0:H, 0:W].astype(float)
POS = [(58, 176), (104, 160), (150, 144), (196, 128)]  # our dot, one step per exposure
for k in range(4):
    sky = 70 + 55 * k                                # twilight rising across the 10 minutes
    glow = (25 + 35 * k) * np.clip((xx / W + yy / H) - 0.6, 0, None) ** 1.5
    img = sky + glow
    for x, y, fl in zip(sx, sy, flux):
        s = 0.75 + 0.12 * np.log10(fl)
        x0, x1, y0, y1 = int(max(0, x - 8)), int(min(W, x + 9)), int(max(0, y - 8)), int(min(H, y + 9))
        img[y0:y1, x0:x1] += fl * np.exp(-((xx[y0:y1, x0:x1] - x) ** 2 + (yy[y0:y1, x0:x1] - y) ** 2) / (2 * s * s))
    px, py = POS[k]
    img += 520 * np.exp(-((xx - px) ** 2 + (yy - py) ** 2) / (2 * 0.95 ** 2))
    img += rng.normal(0, 9 + 3 * k, img.shape) + np.sqrt(np.clip(img, 0, None)) * rng.normal(0, 0.9, img.shape)
    # display stretch like the survey's own frames: black point under the sky, hard white clip
    lo, hi = sky - 30, sky + 420
    v = np.clip((img - lo) / (hi - lo), 0, 1) ** 0.8
    Image.fromarray((v * 255).astype(np.uint8)).convert('RGB').save(f'public/assets/archive/use/r32/our_blink/f_{k + 1}.png')
print('ok', POS)
