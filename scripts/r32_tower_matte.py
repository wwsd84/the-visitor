"""Round 32, shot 12: cut a tower block out of its overcast sky (flat, bright, grey), so a rock can stand behind it.
usage: python3 -I scripts/r32_tower_matte.py <in.jpg> <out.png>"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

im = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(im).astype(np.float32) / 255
lum = a.mean(2); sat = a.max(2) - a.min(2)
# sky: bright and colourless; keep only the part connected to the top edge
cand = (lum > 0.62) & (sat < 0.12)
cand = ndimage.binary_opening(cand, iterations=2)
lab, n = ndimage.label(cand)
top = set(np.unique(lab[0])) - {0}
sky = np.isin(lab, list(top))
sky = ndimage.binary_fill_holes(sky) & cand | sky
alpha = (~sky).astype(np.float32)
# soften the edge by a pixel or two
alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
out = np.dstack([a, alpha])
Image.fromarray((out * 255).astype(np.uint8), 'RGBA').save(sys.argv[2])
print('sky fraction', sky.mean())
