"""Matte the Taji haboob (2006, public domain, Ahodges7 / Wikimedia Commons) into an RGBA dust wall for the shock-wave shot.
Wires, masts and poles in front of the wall are removed with a black-hat morphological fill; the sky is keyed out on the
dust's warm cast (R - B) and its density, and the foot of the wall (behind the buildings in the photo) is closed solid."""
import sys, numpy as np, cv2
src, dst = sys.argv[1], sys.argv[2]
im = cv2.imread(src)  # BGR, 3840x986
x0, x1, y0, y1 = 560, 3110, 0, 412
c = im[y0:y1, x0:x1].astype(np.float32)
# remove thin dark structures (wires, masts, the pole): black-hat with growing kernels, filled from the closing
for k in (9, 25):
    ker = cv2.getStructuringElement(cv2.MORPH_RECT, (k, k))
    cl = cv2.morphologyEx(c, cv2.MORPH_CLOSE, ker)
    bh = (cl - c).max(axis=2)
    m = cv2.GaussianBlur((bh > 4).astype(np.float32), (0, 0), 2.0)[..., None].clip(0, 1)
    c = c * (1 - m) + cv2.GaussianBlur(cl, (0, 0), 2.5) * m
    op = cv2.morphologyEx(c, cv2.MORPH_OPEN, ker)  # and thin light ones (the pole's lit side)
    th = (c - op).max(axis=2)
    m = cv2.GaussianBlur((th > 6).astype(np.float32), (0, 0), 2.0)[..., None].clip(0, 1)
    c = c * (1 - m) + cv2.GaussianBlur(op, (0, 0), 2.5) * m
# the masts left faint vertical streaks in the body of the wall: smear the lower part sideways (dust tolerates it)
hb = cv2.blur(c, (41, 1))
wy = np.clip((np.arange(c.shape[0]) / c.shape[0] - 0.35) / 0.4, 0, 1)[:, None, None]
c = c * (1 - wy) + hb * wy
b, g, r = c[..., 0], c[..., 1], c[..., 2]
warm = cv2.GaussianBlur(r - b, (0, 0), 4)
lum = cv2.GaussianBlur(0.3 * r + 0.59 * g + 0.11 * b, (0, 0), 4)
# dust: warm cast and/or darker than the overcast sky beside it
s1 = np.clip((warm + 7) / 12, 0, 1)
s2 = np.clip((148 - lum) / 30, 0, 1)
a = np.clip(np.maximum(s1, s2 * 0.9), 0, 1)
H, W = a.shape
yy = (np.arange(H) / H)[:, None]
a = np.maximum(a, np.clip((yy - 0.72) / 0.2, 0, 1))  # the foot closes solid
a = cv2.morphologyEx(a, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))  # no thin lines left in the sky
a = cv2.GaussianBlur(a, (0, 0), 3) ** 1.15
# the photo cuts the crest of the wall at its top edge: fade the top rows so it ends in sky, not a line
a *= np.clip(yy / 0.06, 0, 1)
# fade the far left and right ends so the card has no vertical edge
xx = np.arange(W) / W
a *= (np.clip(xx / 0.1, 0, 1) * np.clip((1 - xx) / 0.1, 0, 1))[None, :]



out = np.dstack([c.clip(0, 255), (a * 255)]).astype(np.uint8)
# headroom above the crest, so the card's top edge is always clear sky
out = np.vstack([np.zeros((90, W, 4), np.uint8), out]); out[:90, :, :3] = out[90:91, :, :3]
cv2.imwrite(dst, out)
print(dst, out.shape)
