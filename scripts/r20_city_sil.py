"""Round 20, shot 32: a sky matte for the city plate (31's shock-wave plate), so the buildings can be shown as
silhouettes against the glowing dust. Sky = bright, smooth, connected to the top of the frame."""
import cv2, numpy as np
P = 'public/assets/ph/plates/'
im = cv2.imread(P + 'shock.jpg'); H, W = im.shape[:2]
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
mu = cv2.blur(g, (9, 9)); sd = np.sqrt(np.maximum(cv2.blur(g * g, (9, 9)) - mu * mu, 0))
cand = ((sd < 4.5) & (g > 150)).astype(np.uint8)
cand = cv2.morphologyEx(cand, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab = cv2.connectedComponents(cand)
top = set(np.unique(lab[:40][cand[:40] > 0]).tolist())
sky = np.isin(lab, list(top)).astype(np.uint8)
sky = cv2.morphologyEx(sky, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
# fill holes in the sky (clouds with texture): anything enclosed by sky above the skyline
inv = 1 - sky; n2, lab2, st, _ = cv2.connectedComponentsWithStats(inv)
for i in range(1, n2):
    x, y, w, h, a = st[i]
    if y + h < H * 0.55 and a < 40000: sky[lab2 == i] = 1
bld = cv2.GaussianBlur((1 - sky).astype(np.float32), (0, 0), 1.5)
out = np.dstack([im, (bld * 255).astype(np.uint8)])
cv2.imwrite(P + 'shock_bld.png', out)
cv2.imwrite('/tmp/claude-0/rev/r20/bld_s.jpg', cv2.resize((bld * 255).astype(np.uint8), (960, 540)))
print('sky frac', float(sky.mean()))
