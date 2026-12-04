"""Round 12: the room after the shock wave (shot 32, src/v2/EmptyRoom.tsx). Builds, from the room plate itself and a real
photograph of shattered glass:

  room_panes.png     the door's four glazed panes as an alpha mask (from room_mattes.png, G), for the outside air
  room_remnants.png  what is left of the glass: jagged teeth still held by each frame, cut from the plate's own pane
                     pixels and turned to backlit glass (a shade darker, a green-grey cast, a dark refracting edge and a
                     thin bright rim where the break catches the light); radial cracks run from the tips to the frame
  room_floor.png     the glass on the floor and the sill: fragments lying flat (squashed into the floor's perspective),
                     each filled with a patch of the real photograph of the shattered pane (Chelyabinsk school, 2013)
  src/v2/room_glints.json   points on the fragments and the break edges that catch the light as the camera moves

python3 scripts/r12_room_glass.py   (needs public/assets/ph/plates/room_clean.jpg, room_mattes.png and
assets_src/chel_broken_window_1280.jpg)"""
import json, numpy as np, cv2

P = 'public/assets/ph/plates/'
rng = np.random.default_rng(12)
plate = cv2.imread(P + 'room_clean.jpg').astype(np.float32) / 255              # BGR, 1920x1080
H, W = plate.shape[:2]
m = cv2.imread(P + 'room_mattes.png')[..., 1]
m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)
n, lab, st, cen = cv2.connectedComponentsWithStats((m > 128).astype(np.uint8), 8)
panes = [i for i in range(1, n) if st[i][4] > 3000 and st[i][1] < 880]       # the floor's sheen is not glass
print('panes', [list(st[i][:4]) for i in panes])

pane_all = np.zeros((H, W), np.float32)
rem = np.zeros((H, W, 4), np.float32)
glints = []
for k, i in enumerate(panes):
    pm = (lab == i).astype(np.uint8)
    pm = cv2.morphologyEx(pm, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    pane_all = np.maximum(pane_all, pm)
    x, y, w, h = st[i][:4]
    cx, cy = x + w / 2, y + h / 2
    yy, xx = np.mgrid[0:H, 0:W]
    # the hole: a polygon round the pane centre with straight sides (glass breaks in lines). Most vertices sit close to
    # the frame; a few are the tips of teeth still held by the putty. Each pane breaks differently: one keeps a lot
    keep = [0.5, 0.25, 0.65, 0.35][k % 4]
    nv = int(14 + rng.integers(0, 8)); ang = np.sort(rng.random(nv) * 2 * np.pi)
    poly = []
    for t in ang:
        dx, dy = np.cos(t), np.sin(t)
        # the ray's distance to the pane's box edge (box shrunk a little: the putty line)
        rx = (w / 2 - 3) / max(1e-6, abs(dx)); ry = (h / 2 - 3) / max(1e-6, abs(dy)); R = min(rx, ry)
        f = 1.08 if rng.random() > keep else 0.45 + 0.45 * rng.random()         # past the frame = broken clean out
        poly.append((cx + dx * R * f, cy + dy * R * f))
    hm = np.zeros((H, W), np.uint8); cv2.fillPoly(hm, [np.array(poly, np.int32)], 1, cv2.LINE_8)
    r_mask0 = ((pm > 0) & (hm == 0)).astype(np.uint8)
    r_mask = r_mask0
    r_mask = cv2.morphologyEx(r_mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    rm = r_mask.astype(np.float32) * pm
    # backlit glass: a little darker than the open hole, a green-grey cast, a faint reflection of the room
    g = plate * np.array([0.90, 0.93, 0.91], np.float32) + np.array([0.01, 0.015, 0.01], np.float32)
    refl = (0.06 * (1 + np.sin((xx + yy * 0.6) / 37.0 + k))).astype(np.float32)[..., None]
    g = g - refl * 0.25
    # each piece hangs at its own tilt: it reflects the room (the plate mirrored: the dark curtain, the wall) a little
    # more or less, and passes a little more or less light
    mir = cv2.GaussianBlur(plate[:, ::-1], (0, 0), 2.5)
    nc, cl = cv2.connectedComponents(r_mask0, 8)
    ra = np.zeros((H, W), np.float32); rb = np.ones((H, W), np.float32)
    for q in range(1, nc):
        ra[cl == q] = 0.06 + 0.16 * rng.random(); rb[cl == q] = 0.95 + 0.07 * rng.random()
    g = (g * rb[..., None]) * (1 - ra[..., None]) + mir * ra[..., None]
    # the break: a dark refracting edge two pixels wide on the remnant side of the hole, a thin bright rim beside it
    hole = (pm > 0) & (r_mask == 0)
    hole_d = cv2.dilate(hole.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    edge = (r_mask > 0) & hole_d
    edge2 = (r_mask > 0) & (cv2.dilate(hole.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & ~edge
    for c in range(3):
        g[..., c] = np.where(edge, g[..., c] * [0.66, 0.72, 0.69][c], g[..., c])
        g[..., c] = np.where(edge2, np.minimum(1, g[..., c] * 1.06 + 0.04), g[..., c])
    a = rm.copy()
    # cracks: from the tip of a tooth to the frame, hair-thin
    cr = np.zeros((H, W), np.uint8)
    pts = np.argwhere(edge)
    for _ in range(4):
        if not len(pts): break
        py, px = pts[rng.integers(0, len(pts))]
        ang = np.arctan2(py - cy, px - cx) + (rng.random() - 0.5) * 0.9
        L = 30 + rng.random() * 120
        cv2.line(cr, (int(px), int(py)), (int(px + np.cos(ang) * L), int(py + np.sin(ang) * L)), 1, 1, cv2.LINE_AA)
    cr = (cr > 0) & (r_mask > 0)
    for c in range(3): g[..., c] = np.where(cr, g[..., c] * 0.85, g[..., c])
    rem[..., :3] = np.where(rm[..., None] > 0, g, rem[..., :3])
    rem[..., 3] = np.maximum(rem[..., 3], a)
    # glints on the break edges, where light catches the cut glass
    ep = np.argwhere(edge)
    for j in rng.choice(len(ep), size=min(len(ep), 7), replace=False):
        glints.append([int(ep[j][1]), int(ep[j][0]), round(float(rng.random()), 3), 0])

# soften the remnant's outline by half a pixel so it sits in the photograph
rem[..., 3] = cv2.GaussianBlur(rem[..., 3], (0, 0), 0.6)
out = np.dstack([np.clip(rem[..., :3] * 255, 0, 255).astype(np.uint8), (rem[..., 3] * 255).astype(np.uint8)])
cv2.imwrite(P + 'room_remnants.png', out)
pa = cv2.GaussianBlur(pane_all, (0, 0), 1.2)
cv2.imwrite(P + 'room_panes.png', np.dstack([np.full((H, W, 3), 255, np.uint8), (pa * 255).astype(np.uint8)]))

# --- glass on the floor: fragments lying flat, filled from the real photograph of the shattered pane
src = cv2.imread('assets_src/chel_broken_window_1280.jpg').astype(np.float32) / 255
shard = src[300:520, 340:520]                       # the broken pane: shards against the dark room behind it
fl = np.zeros((H, W, 4), np.float32)
# the floor in front of the door, between the curtains; denser by the threshold, thinning toward the camera
for _ in range(130):
    u = rng.random() ** 1.6
    yc = 925 + u * 150; xc = 930 + rng.random() * (470 + u * 140) - u * 60
    s = (3 + rng.random() * 10) * (0.6 + 1.1 * u)                 # nearer pieces are larger
    nv = int(rng.integers(3, 6)); ang = np.sort(rng.random(nv) * 2 * np.pi); rad = s * (0.5 + rng.random(nv))
    poly = np.stack([xc + np.cos(ang) * rad, yc + np.sin(ang) * rad * 0.38], 1).astype(np.int32)   # lying flat
    mk = np.zeros((H, W), np.uint8); cv2.fillPoly(mk, [poly], 1, cv2.LINE_AA)
    ys, xs = np.nonzero(mk)
    if not len(ys): continue
    ox, oy = rng.integers(0, shard.shape[1] - 40), rng.integers(0, shard.shape[0] - 40)
    tx = (xs - xs.min()) % 40 + ox; ty = (ys - ys.min()) % 40 + oy
    tex = shard[ty, tx]
    base = plate[ys, xs]
    lum = tex.mean(1, keepdims=True)
    col = base * 0.86 + lum * np.array([0.2, 0.22, 0.21]) + 0.02
    fl[ys, xs, :3] = col; fl[ys, xs, 3] = 0.85
    # its far edge catches the window: a bright rim
    e = cv2.morphologyEx(mk, cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    ey, ex = np.nonzero(e & (np.arange(H)[:, None] < yc))
    fl[ey, ex, :3] = np.minimum(1, fl[ey, ex, :3] + 0.18); fl[ey, ex, 3] = 0.9
    if rng.random() < 0.3: glints.append([int(xc), int(yc - rad.max() * 0.3), round(float(rng.random()), 3), 1])
fl[..., 3] = cv2.GaussianBlur(fl[..., 3], (0, 0), 0.5)
cv2.imwrite(P + 'room_floor.png', np.dstack([np.clip(fl[..., :3] * 255, 0, 255).astype(np.uint8), (fl[..., 3] * 255).astype(np.uint8)]))
json.dump(glints, open('src/v2/room_glints.json', 'w'))
print('glints', len(glints))
