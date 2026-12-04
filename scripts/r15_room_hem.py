"""32 (round 15): paint out the dark blob left at the foot of the left curtain in room_clean.jpg (the curtain's hem,
which the round-12 paint-out did not reach). The lifted hem uncovered it in the first frames.
Rebuilt from the plate's own structure: the shaded wall and the window-lit wall carried down to the floor line, the
floor below it textured from the plate's own lit floorboards, toned from shade at the corner to the light at the door.
Reads room_clean_r14.jpg (the round-14 plate, kept), writes room_clean.jpg."""
import cv2, numpy as np
P = 'public/assets/ph/plates/'
src = cv2.imread(P + 'room_clean_r14.jpg').astype(np.float32)
H, W = src.shape[:2]
g = cv2.cvtColor(src.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
x0, x1 = 560, 945
floor_y = np.where(xx < 600, 965 + (600 - xx) * 115 / 130,          # the left wall's skirting, down to the corner
                   965 - (xx - 600) * 60 / 345)                         # the back wall's, from the corner to the door sill
# the blob and its soft fringe, by hand (the hem's silhouette), widened and feathered
poly = np.array([(552, 975), (600, 940), (655, 900), (720, 845), (752, 812), (800, 830), (858, 892), (906, 960),
                 (938, 1020), (946, 1080), (520, 1080)], np.int32)
mask = np.zeros((H, W), np.uint8); cv2.fillPoly(mask, [poly], 1)
mask = cv2.dilate(mask, np.ones((21, 21), np.uint8)).astype(np.float32)
mask *= np.clip((952 - xx) / 10, 0, 1)
out = src.copy()
# the walls: the shaded part and the window-lit part, each its own colour from just above the blob, carried down
shaded = src[780:830, 610:740].reshape(-1, 3).mean(0)
lit = src[760:820, 790:930].reshape(-1, 3).mean(0)
edge_x = 760.0
wl = np.clip((xx - (edge_x - 3)) / 6, 0, 1)[..., None]
wall = shaded * (1 - wl) + lit * wl
wall = wall * (1 - 0.06 * np.clip((yy - 830) / 150, 0, 1))[..., None]      # a little darker toward the floor
# the floor: boards as long, faint streaks along the floor's run (noise smeared along one direction), toned from the
# corner's shade to the light at the door. Quiet on purpose: it is seen for a few frames, under a moving hem
rng = np.random.default_rng(7)
nz = rng.standard_normal((H, W)).astype(np.float32)
ang = np.deg2rad(-12)
kk = np.zeros((121, 121), np.float32); kk[57:64, :] = (cv2.getGaussianKernel(121, 30) @ cv2.getGaussianKernel(7, 1.2).T).T
kk = cv2.warpAffine(kk, cv2.getRotationMatrix2D((60, 60), np.rad2deg(ang), 1.0), (121, 121)); kk /= kk.sum()
grain = cv2.filter2D(nz, -1, kk); grain /= grain.std() + 1e-6
boards = (1 + 0.025 * grain)[..., None]
dark = src[1040:1080, 470:540].reshape(-1, 3).mean(0)                  # the floor in the corner, beyond the blob
light = src[960:1075, 952:972].reshape(-1, 3).mean(0)
u = np.clip((xx - 540) / (950 - 540), 0, 1)[..., None] ** 1.25
tone = dark * (1 - u) + light * u
floor = boards * tone
skirt = np.abs(yy - floor_y) < 2.5                                       # a dark line where wall meets floor
fill = np.where((yy < floor_y)[..., None], wall, floor)
fill[skirt] *= 0.75
fill += np.random.default_rng(5).normal(0, 2.0, fill.shape).astype(np.float32)   # the plate's grain
m = cv2.GaussianBlur(mask, (0, 0), 6)[..., None]
out = src * (1 - m) + fill * m
cv2.imwrite(P + 'room_clean.jpg', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
print('dark', dark, 'light', light)
cv2.imwrite('/tmp/claude-0/rev/r15/fork_b/hem/cmp.jpg', np.hstack([src[600:1080, 400:1100], out[600:1080, 400:1100]]).astype(np.uint8))

# --- the right-hand curtain, for its sway (round 15): the cut-out's inner edge is a ragged, blocky matte. Moved, it
# reads as torn. Rebuilt as one clean hem line: per row, the leftmost curtain pixel, taken as a running minimum over
# the row, as a smooth curve fitted to the edge and pushed out past its notches (so the plate's own curtain stays covered);
# what lies between it and the matte is filled with that row's edge colour. Writes room_curtainR.png (x >= 1380 only)
cur = cv2.imread(P + 'room_curtains.png', cv2.IMREAD_UNCHANGED).astype(np.float32)
X0 = 1380
a = cur[:, X0:, 3] / 255.0
left = np.full(H, float(W - X0), np.float32)
for y in range(H):
    xs = np.where(a[y] > 0.5)[0]
    if len(xs): left[y] = xs[0]
from scipy.ndimage import minimum_filter1d, gaussian_filter1d
ok = left < W - X0 - 1
ys_ = np.arange(H)[ok]
fit = np.polyval(np.polyfit(ys_, left[ok], 3), np.arange(H))
env = fit - np.percentile((fit - left)[ok], 97) - 2                # a gentle curve, outside all but the odd notch
env = np.minimum(env, gaussian_filter1d(minimum_filter1d(left, 9), 3))
# the fill: each row's edge colour, smoothed down the curtain, blended into the photographed curtain across a soft
# version of the old matte (so its notches leave no step)
cols = np.zeros((H, 3), np.float32)
for y in range(H):
    xs = np.where(a[y] > 0.5)[0]
    if len(xs): cols[y] = cur[y, X0 + min(xs[0] + 5, W - X0 - 1), :3]
cols = gaussian_filter1d(cols, 18, axis=0)
xx_ = np.arange(W - X0, dtype=np.float32)[None, :]
soft = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 5)[..., None]
rgb = cur[:, X0:, :3] * soft + cols[:, None, :] * (1 - soft)
al = np.clip(xx_ - env[:, None], 0, 1) * (0.94 + 0.06 * soft[..., 0])
al = np.maximum(al * (left[:, None] < W - X0 - 1), a)
outR = np.dstack([rgb, al])
full_ = np.zeros((H, W, 4), np.float32); full_[:, X0:] = outR
cv2.imwrite(P + 'room_curtainR.png', np.dstack([full_[..., :3], full_[..., 3:] * 255]).clip(0, 255).astype(np.uint8))
