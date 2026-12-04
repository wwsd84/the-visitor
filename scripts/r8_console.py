"""16: the VLT's Antu console (E. Facon/ESO, CC BY 4.0), relit as night: the room lights off, the screens the only light.
Each screen's own colour lights the desk, wall and shelves round it, falling off with distance (a 2.5D relight of the
real photograph). Writes the plate and the screen corners (plate pixels) for the shot.  r8_console.py <out.jpg> <out.json>"""
import sys, json, numpy as np, cv2
def blur(m, sig):  # a wide blur, done small and scaled back up
    d = 8; sm = cv2.resize(m, (m.shape[1] // d, m.shape[0] // d), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(sm, (0, 0), sig / d), (m.shape[1], m.shape[0]), interpolation=cv2.INTER_LINEAR)
cv2.setNumThreads(4)
im = cv2.imread('assets_src/r8/L_EF_16N1005440-CC.jpg').astype(np.float32) / 255
S = im.shape[1] / 1800                                      # corners were picked on an 1800-px-wide copy
Y0 = 300; H = int(round(im.shape[1] * 9 / 16)); im = im[Y0:Y0 + H]
k = 3840 / im.shape[1]; im = cv2.resize(im, (3840, 2160), interpolation=cv2.INTER_AREA)
def q(pts): return [[x * S * k, (y * S - Y0) * k] for x, y in pts]
SCREENS = {
  'A': q([(328, 580), (583, 590), (580, 772), (330, 783)]), 'B': q([(593, 582), (835, 578), (833, 780), (597, 775)]),
  'C': q([(1168, 607), (1433, 618), (1425, 825), (1162, 805)]), 'D': q([(1437, 622), (1745, 635), (1732, 875), (1433, 840)]),
  'TL': q([(62, 132), (428, 125), (428, 375), (66, 382)]), 'CRT': q([(553, 168), (833, 172), (823, 382), (560, 380)]),
  'TR': q([(1250, 148), (1527, 152), (1523, 363), (1245, 358)]), 'LAP': q([(10, 845), (283, 812), (313, 958), (42, 992)]),
}
lin = im ** 2.2
L = np.zeros_like(lin) + np.array([0.008, 0.005, 0.0035], np.float32)   # BGR: a faint cool ambient (the corridor, the stars)
emit = np.zeros(lin.shape[:2], np.float32)
for name, pts in SCREENS.items():
    m = np.zeros(lin.shape[:2], np.float32); cv2.fillPoly(m, [np.round(np.array(pts)).astype(np.int32)], 1.0, cv2.LINE_AA)
    emit = np.maximum(emit, m)
    c = (lin * m[..., None]).sum((0, 1)) / max(1, m.sum())
    if name == 'B': c = np.array([0.05, 0.035, 0.03], np.float32)   # BGR
    area = m.sum() / (3840 * 2160)
    near = blur(m, 70); far = blur(m, 260)
    near /= max(near.max(), 1e-6); far /= max(far.max(), 1e-6)
    # light falls off downward and outward from the screen; the brighter and bigger, the more it lights
    L += (near * 0.5 + far * 0.16)[..., None] * c[None, None] * (0.6 + 10 * area)
emit = cv2.GaussianBlur(emit, (0, 0), 1.2)
relit = lin * L * 1.6
out = relit * (1 - emit[..., None]) + lin * 0.62 * emit[..., None]
glow = blur(lin * emit[..., None], 28) * 0.12                  # a little halation round the screens
out = out + glow
out = np.clip(out, 0, 1) ** (1 / 2.2)
cv2.imwrite(sys.argv[1], np.clip(out * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
open(sys.argv[2], 'w').write('// screen corners in the 3840x2160 plate (written by ' + sys.argv[0] + ')\nexport default ' + json.dumps({k2: [[round(a, 1), round(b, 1)] for a, b in v] for k2, v in SCREENS.items()}) + ' as Record<string, number[][]>;\n')
