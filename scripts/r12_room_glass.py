"""Round 12: the room after the shock wave (shot 32, src/v2/EmptyRoom.tsx). Builds, from the room plate itself and a real
photograph of shattered glass:

  room_panes.png     the door's four glazed panes as an alpha mask (from room_mattes.png, G), for the outside air
  room_remA/B.png    what is left of the glass (round 13): jagged pieces still held by each frame, as masks in two groups;
                     the shot renders each group as the scene behind it refracted by its own offset. No drawn edges
  room_shade.png     each piece's shading (multiply): darker where the frame holds it, clearer toward the broken tip,
                     a broad reflection at its own angle
  room_spec.png      the light the breaks catch: a thin, broken specular rim on the break edges facing the sun only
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
remg = [np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)]
spec = np.zeros((H, W), np.float32)
shade_all = np.ones((H, W), np.float32)
SUN = np.array([0.35, -0.94])                          # the light comes in from high outside: up-facing edges catch it
# the rim is never continuous: it catches the light in short runs
breaks = (cv2.GaussianBlur(rng.random((H, W)).astype(np.float32), (0, 0), 7) > 0.5).astype(np.float32)
breaks = cv2.GaussianBlur(breaks, (0, 0), 1.2)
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
    keep = [0.4, 0.22, 0.5, 0.3][k % 4]
    nv = int(14 + rng.integers(0, 8)); ang = np.sort(rng.random(nv) * 2 * np.pi)
    poly = []
    for t in ang:
        dx, dy = np.cos(t), np.sin(t)
        # the ray's distance to the pane's box edge (box shrunk a little: the putty line)
        rx = (w / 2 - 3) / max(1e-6, abs(dx)); ry = (h / 2 - 3) / max(1e-6, abs(dy)); R = min(rx, ry)
        f = 1.08 if rng.random() > keep else 0.55 + 0.38 * rng.random()         # past the frame = broken clean out
        poly.append((cx + dx * R * f, cy + dy * R * f))
    hm = np.zeros((H, W), np.uint8); cv2.fillPoly(hm, [np.array(poly, np.int32)], 1, cv2.LINE_8)
    r_mask0 = ((pm > 0) & (hm == 0)).astype(np.uint8)
    r_mask = r_mask0
    r_mask = cv2.morphologyEx(r_mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    rm = r_mask.astype(np.float32) * pm
    # (round 13) no drawn edges, no crack lines. The pieces are written as masks only, in two groups that the shot
    # renders as the scene behind them seen through glass, each group refracted by its own offset (src/v2/EmptyRoom.tsx).
    # What is drawn here is the light: a thin specular rim, broken, only on the break edges that face the sun.
    nc, cl = cv2.connectedComponents(r_mask0, 8)
    # how each piece passes the light: darker where the putty holds it (the frame's shadow and the thickness of the
    # glass seen at a slant), clearer toward the broken tip, with a broad reflection across it at the piece's own angle
    hole0 = ((pm > 0) & (r_mask0 == 0)).astype(np.uint8)
    d_hole = cv2.distanceTransform(1 - hole0, cv2.DIST_L2, 5)
    d_frame = cv2.distanceTransform(pm, cv2.DIST_L2, 5)
    t = d_frame / (d_frame + d_hole + 1e-3)
    for q in range(1, nc):
        grp = (q + k) % 2
        mq = (cl == q)
        remg[grp] = np.maximum(remg[grp], mq.astype(np.float32) * pm)
        a0 = rng.random() * np.pi; fq = 1 / (60 + rng.random() * 120)
        streak = 0.07 * np.cos(((xx * np.cos(a0) + yy * np.sin(a0)) * fq + rng.random() * 6) * 2 * np.pi)
        shade = 0.8 + 0.16 * t + streak - 0.05 * rng.random()
        shade_all[mq] = shade[mq]
    sm = cv2.GaussianBlur(r_mask0.astype(np.float32), (0, 0), 1.5)
    gy, gx = np.gradient(sm)
    nx, ny = -gx, -gy                                   # out of the glass, into the hole
    nn = np.hypot(nx, ny) + 1e-6
    face = (nx * SUN[0] + ny * SUN[1]) / nn
    near_hole = cv2.dilate(hole0, np.ones((7, 7), np.uint8)) > 0      # a break edge, not the putty line
    rim = (nn > 0.04) * np.clip((face - 0.35) / 0.4, 0, 1) * (r_mask0 > 0) * near_hole
    spec = np.maximum(spec, rim * breaks)
    ep = np.argwhere(spec > 0.6)
    for j in rng.choice(len(ep), size=min(len(ep), 6), replace=False):
        glints.append([int(ep[j][1]), int(ep[j][0]), round(float(rng.random()), 3), 0])

# soften the pieces' outlines to the plate's own softness
for gi, m_ in enumerate(remg):
    m_ = cv2.GaussianBlur(m_, (0, 0), 0.9)
    cv2.imwrite(P + f'room_rem{"AB"[gi]}.png', np.dstack([np.full((H, W, 3), 255, np.uint8), (m_ * 255).astype(np.uint8)]))
sh = cv2.GaussianBlur(np.clip(shade_all, 0, 1), (0, 0), 1.0)
cv2.imwrite(P + 'room_shade.png', (np.dstack([sh] * 3) * 255).astype(np.uint8))
sp = cv2.GaussianBlur(spec, (0, 0), 0.7)
cv2.imwrite(P + 'room_spec.png', np.dstack([np.full((H, W), 236, np.uint8), np.full((H, W), 246, np.uint8), np.full((H, W), 255, np.uint8), (np.clip(sp * 1.3, 0, 1) * 255).astype(np.uint8)]))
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
