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
floor_y = 965 - (xx - 600) * 60 / 345                           # the back wall meets the floor: corner to the door sill
blob = ((g < 44) & (xx >= x0) & (xx < x1) & (yy > 830)).astype(np.uint8)
blob = cv2.morphologyEx(blob, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(blob, 8)
big = np.zeros_like(blob)
for i in range(1, n):
    if st[i][4] > 2000: big[lab == i] = 1
mask = cv2.dilate(big, np.ones((15, 15), np.uint8)).astype(np.float32)
mask[(xx < x0) | (xx >= x1 + 6)] = 0
out = src.copy()
# the walls: the shaded part and the window-lit part, each its own colour from just above the blob, carried down
shaded = src[780:830, 610:740].reshape(-1, 3).mean(0)
lit = src[760:820, 790:930].reshape(-1, 3).mean(0)
edge_x = 760.0
wl = np.clip((xx - (edge_x - 3)) / 6, 0, 1)[..., None]
wall = shaded * (1 - wl) + lit * wl
wall = wall * (1 - 0.06 * np.clip((yy - 830) / 150, 0, 1))[..., None]      # a little darker toward the floor
# the floor: boards from the lit floor by the door, toned from the corner's shade to the door's light
fl = src[900:1080, 1000:1340]
tile = np.zeros_like(src)
for oy in range(0, H, fl.shape[0]):
    for ox in range(0, W, fl.shape[1]):
        h_, w_ = min(fl.shape[0], H - oy), min(fl.shape[1], W - ox)
        tile[oy:oy + h_, ox:ox + w_] = fl[:h_, :w_]
tile = np.roll(tile, (-(900 % fl.shape[0]), -(560 % fl.shape[1])), (0, 1))
tm = tile.reshape(-1, 3).mean(0)
dark = src[1040:1080, 470:560].reshape(-1, 3).mean(0)                  # the floor in the corner, beyond the blob
light = src[1000:1060, 950:990].reshape(-1, 3).mean(0) * 0.8
u = np.clip((xx - 560) / (945 - 560), 0, 1)[..., None] ** 1.6
tone = dark * (1 - u) + light * u
floor = tile / tm * tone
skirt = np.abs(yy - floor_y) < 2.5                                       # a dark line where wall meets floor
fill = np.where((yy < floor_y)[..., None], wall, floor)
fill[skirt] *= 0.7
fill += np.random.default_rng(5).normal(0, 2.0, fill.shape).astype(np.float32)   # the plate's grain
m = cv2.GaussianBlur(mask, (0, 0), 4)[..., None]
out = src * (1 - m) + fill * m
cv2.imwrite(P + 'room_clean.jpg', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
cv2.imwrite('/tmp/claude-0/rev/r15/fork_b/hem/cmp.jpg', np.hstack([src[600:1080, 400:1100], out[600:1080, 400:1100]]).astype(np.uint8))
