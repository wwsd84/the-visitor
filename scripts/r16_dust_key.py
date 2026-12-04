# key a cloud frame (NASA causeway launch footage, public domain) against the blue sky; out: RGBA graded dust
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, out = sys.argv[1], sys.argv[2]
full = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
FH, FW, _ = full.shape
# sky model from the clear right part of the full frame (clouds have drifted left by t>=250 s)
ys, xs = np.mgrid[0:FH:16, 0:FW:16]
samp = full[::16, ::16]
mask = (xs > FW * 0.68) & (ys < FH * 0.85)
lum = samp.mean(-1)
mask &= np.abs(lum - np.median(lum[mask])) < 18
def feats(x, y):
    return [np.ones_like(x), x, y, x * x, y * y, x * y]
F = np.stack(feats(xs / FW, ys / FH), -1)[mask]
coef = [np.linalg.lstsq(F, samp[..., c][mask], rcond=None)[0] for c in range(3)]
# crop: the cloud mass, above the treeline
CROP = [int(v) for v in (sys.argv[4].split(',') if len(sys.argv) > 4 else '0,0,2300,1900'.split(','))]
GRADE = sys.argv[5] if len(sys.argv) > 5 else 'dust'
im = full[CROP[1]:CROP[3], CROP[0]:CROP[2]].copy()
H, W, _ = im.shape
for c in range(3):
    im[..., c] = ndi.grey_closing(im[..., c], size=(7, 7))  # birds, specks
# lattice + launch towers: find thin dark verticals, fill them from their surroundings (normalised convolution)
if GRADE == 'dust':
  Lr = im[1050:, 1150:2250].mean(-1)
  thin = (ndi.grey_closing(Lr, size=(1, 120)) - Lr) > 9
  thin = ndi.binary_dilation(thin, iterations=6)
  keep = (~thin).astype(np.float32)
  for c in range(3):
    z = im[1050:, 1150:2250, c]
    fill = ndi.gaussian_filter(z * keep, 14) / np.maximum(ndi.gaussian_filter(keep, 14), 1e-3)
    im[1050:, 1150:2250, c] = np.where(thin, fill, z)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
fx = feats((xx + CROP[0]) / FW, (yy + CROP[1]) / FH)
sky = np.stack([sum(cf[i] * fx[i] for i in range(6)) for cf in coef], -1)
d = im - sky
dist = np.sqrt((d[..., 0] - d[..., 2]) ** 2 + (d[..., 0] - d[..., 1]) ** 2 * 0.6 + (d.mean(-1) ** 2) * 0.35)
a = np.clip((dist - 7) / 22, 0, 1)
cov = ndi.gaussian_filter(a, 25)
a = np.maximum(a, np.clip((cov - 0.45) / 0.3, 0, 1))
a = ndi.gaussian_filter(a, 1.2)
a *= np.clip((H - 1 - yy) / 120, 0, 1)
if GRADE != 'dust':
    a *= np.clip(yy / 90, 0, 1) * np.clip(xx / 70, 0, 1) * np.clip((W - 1 - xx) / 70, 0, 1)
L = (im[..., 0] * 0.35 + im[..., 1] * 0.45 + im[..., 2] * 0.2) / 255
L = np.clip((L - 0.15) / 0.75, 0, 1) ** 0.9
lo, mid, hi = (np.array([46, 34, 26]), np.array([128, 98, 72]), np.array([214, 184, 146])) if GRADE == 'dust' else (np.array([78, 84, 98]), np.array([172, 170, 170]), np.array([250, 245, 236]))
t = L[..., None]
col = np.where(t < 0.5, lo + (mid - lo) * (t / 0.5), mid + (hi - mid) * ((t - 0.5) / 0.5))
rgba = Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8), 'RGBA')
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
if scale != 1.0:
    rgba = rgba.resize((round(W * scale), round(H * scale)), Image.LANCZOS)
rgba.save(out, **({'quality': 88, 'method': 4} if out.endswith('.webp') else {}))
