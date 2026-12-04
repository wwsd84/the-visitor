"""29: light maps for the airburst, made from the plate itself (Poly Haven, CC0), so the relight follows its real surfaces.
 rakeL / rakeT: the plate's own relief lit at a grazing angle (a directional derivative of its luminance) from the left
   (the fireball coming in low) and from above (the burst), grey round 0.5 for an overlay blend, alpha = the buildings;
 rays: shafts of light through the cloud, radiating from the burst point (a zoom blur of the bright sky).
r8_airburst_maps.py <burst x> <burst y>   (round 9: 1400 320)   (composition pixels, 1920x1080)"""
import sys, numpy as np, cv2
W, H = 1920, 1080
pl = cv2.resize(cv2.imread('public/assets/ph/plates/airburst.jpg'), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
fg = cv2.resize(cv2.imread('public/assets/ph/plates/airburst_fg.png', cv2.IMREAD_UNCHANGED)[..., 3], (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
L = pl @ np.array([0.114, 0.587, 0.299], np.float32)
def rake(ang_deg, gain, sig=1.2):
    a = np.radians(ang_deg); dx, dy = np.cos(a), -np.sin(a)     # direction toward the light (y down in the image)
    Ls = cv2.GaussianBlur(L, (0, 0), sig)
    gx = cv2.Sobel(Ls, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(Ls, cv2.CV_32F, 0, 1, ksize=3) / 8
    d = -(gx * dx + gy * dy)                                    # relief whose lit side faces the light
    d = np.tanh(d * gain) * 0.5 + 0.5
    a8 = np.clip(cv2.erode(fg, np.ones((3, 3), np.uint8)) * 255, 0, 255)
    g = np.clip(d * 255, 0, 255)
    return np.dstack([g, g, g, a8]).astype(np.uint8)
cv2.imwrite('public/assets/ph/plates/airburst_rakeL.png', rake(165, 9.0))
cv2.imwrite('public/assets/ph/plates/airburst_rakeT.png', rake(80, 9.0))
# round 9: the bolide crosses the frame, so the light swings: a fan of rakes from 160 deg (low left) to 35 deg (the burst,
# upper right), crossfaded in the shot by the light's direction from the buildings
for a in (160, 135, 110, 85, 60, 35):
    cv2.imwrite(f'public/assets/ph/plates/airburst_rake{a}.png', rake(a, 9.0))
# the open sky, small, for the light shafts drawn in the shot (alpha = sky, brighter where the cloud is lit)
sm = cv2.resize(1 - fg, (640, 360), interpolation=cv2.INTER_AREA)
cl = cv2.resize(L, (640, 360), interpolation=cv2.INTER_AREA)
al = np.clip(sm * (0.55 + 0.45 * (cl - cl.min()) / (np.ptp(cl) + 1e-6)), 0, 1)
cv2.imwrite('public/assets/ph/plates/airburst_sky.png', np.dstack([np.full_like(al, 255)] * 3 + [al * 255]).astype(np.uint8))
bx, by = float(sys.argv[1]), float(sys.argv[2])
sky = (1 - fg) * np.clip((L - cv2.GaussianBlur(L, (0, 0), 50)) / 0.06, 0, 1) ** 1.5   # the brighter gaps in the cloud
acc = np.zeros_like(sky); n = 48
for i in range(n):                                              # zoom blur out from the burst point
    s = 1 + 0.9 * i / n; M = np.float32([[s, 0, bx * (1 - s)], [0, s, by * (1 - s)]])
    acc += cv2.warpAffine(sky, M, (W, H), flags=cv2.INTER_LINEAR) * (1 - i / n)
acc /= np.percentile(acc, 99.5) + 1e-6
yy, xx = np.mgrid[0:H, 0:W]; acc *= np.exp(-np.hypot(xx - bx, yy - by) / 900)   # fading with distance
acc *= cv2.GaussianBlur(1 - fg, (0, 0), 2)                     # in the sky only: the buildings stand in front
rays = np.clip(np.clip(acc, 0, 1) * 255, 0, 255).astype(np.uint8)
cv2.imwrite('public/assets/ph/plates/airburst_rays.png', np.dstack([rays * 0.92, rays * 0.97, rays]).astype(np.uint8))
print('ok')
