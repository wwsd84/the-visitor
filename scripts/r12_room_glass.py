"""Round 12: the room after the shock wave (shot 32, src/v2/EmptyRoom.tsx). Builds, from the room plate itself and a real
photograph of shattered glass:

  room_panes.png     the door's four glazed panes as an alpha mask (from room_mattes.png, G, holes filled), for the
                     outside air
  room_remA/B.png    what is left of the glass (round 13): jagged pieces still held by each frame, as masks in two groups;
                     the shot renders each group as the scene behind it refracted by its own offset. Round 15: the
                     break follows straight fracture lines with fine saw-teeth and chips, and radial cracks run
                     through what is left, splitting it into pieces at their own tilts
  room_edge.png      (round 15) the break edges and the cracks seen through the glass's thickness: dark green-grey,
                     in short runs of varying weight
  room_shade.png     each piece's shading (multiply): darker where the frame holds it, clearer toward the broken tip,
                     a broad reflection at its own angle
  room_spec.png      the light the breaks catch: a few short glints on the break edges facing the sun only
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
hole_c = []
spec = np.zeros((H, W), np.float32)
shade_all = np.ones((H, W), np.float32)
edge_all = np.zeros((H, W), np.float32); crack_all = np.zeros((H, W), np.float32)
# (round 16) the glass has thickness: along every break a thin bright line where the cut face catches the day, and
# inside it a band of dark green (the light running through the glass's edge); the cracks the same, finer
hi_all = np.zeros((H, W), np.float32); band_all = np.zeros((H, W), np.float32); thick_all = np.zeros((H, W), np.float32)
fr_r = np.zeros((H, W), np.float32); fr_b = np.zeros((H, W), np.float32)
rng2 = np.random.default_rng(161)                     # (its own stream, so the round-15 break shapes stay as they are)
_v = cv2.GaussianBlur(rng2.standard_normal((H, W)).astype(np.float32), (0, 0), 5); _v /= _v.std()
hi_var = np.clip(0.72 + 0.3 * _v, 0.3, 1.0)            # the bright line comes and goes along the edge
shards = []
# a few short runs of the edge face the light and flash; most of it is dark
_z = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 5); _z /= _z.std()
rare = (_z > 1.3).astype(np.float32)
SUN = np.array([0.35, -0.94])                          # the light comes in from high outside: up-facing edges catch it
# the rim is never continuous: it catches the light in short runs
_z = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 4); _z /= _z.std()
breaks = np.clip((_z - 0.1) * 1.4, 0, 1).astype(np.float32)          # short runs, of varying weight
breaks = cv2.GaussianBlur(breaks, (0, 0), 1.2)
glints = []
for k, i in enumerate(panes):
    pm = (lab == i).astype(np.uint8)
    pm = cv2.morphologyEx(pm, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    # the matte has holes where the photo's reflections were (a rug seen in the glass): the whole pane is the opening
    cs, _ = cv2.findContours(pm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(pm, cs, -1, 1, -1)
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
    # (round 15) the break is never a clean line: fine saw-teeth and chips along it at two scales, from noise on the
    # signed distance to the polygon, and conchoidal chips bitten out of the edge
    sd = cv2.distanceTransform(hm, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - hm, cv2.DIST_L2, 5)
    n1 = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 1.0); n1 /= n1.std() + 1e-6
    n2 = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 6); n2 /= n2.std() + 1e-6
    hj = (sd + 1.5 * n1 + 0.5 * n2 > 0).astype(np.uint8)
    bd = np.argwhere(cv2.morphologyEx(hj, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) & pm)
    for j in rng.choice(len(bd), size=min(len(bd), 26), replace=False):
        py, px = bd[j]; r = 4 + rng.random() * 11; a0 = rng.random() * 2 * np.pi
        tri = np.array([(px + np.cos(a0 + d) * r * (0.6 + 0.6 * rng.random()), py + np.sin(a0 + d) * r * (0.6 + 0.6 * rng.random())) for d in (0, 2.1, 4.2)], np.int32)
        cv2.fillPoly(hj, [tri], 1)
    r_mask0 = ((pm > 0) & (hj == 0)).astype(np.uint8)
    r_mask0 = cv2.morphologyEx(r_mask0, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    # glass that is still there is held by the frame: drop specks floating loose in the hole
    ncc, lcc, scc, _ = cv2.connectedComponentsWithStats(r_mask0, 8)
    ring = (pm > 0) & (cv2.distanceTransform(pm, cv2.DIST_L2, 5) < 6)
    for q in range(1, ncc):
        if scc[q][4] < 150 or not (ring & (lcc == q)).any(): r_mask0[lcc == q] = 0
    hole0 = ((pm > 0) & (r_mask0 == 0)).astype(np.uint8)
    _ys, _xs = np.nonzero(hole0); hole_c.append((float(_xs.mean()), float(_ys.mean()), w, h, (pm > 0).copy()))
    # radial cracks: from the break out through what is left, toward the frame, wandering
    crk = np.zeros((H, W), np.uint8)
    eb = np.argwhere((cv2.dilate(hole0, np.ones((3, 3), np.uint8)) > 0) & (r_mask0 > 0))
    for j in rng.choice(len(eb), size=min(len(eb), 9), replace=False):
        py, px = eb[j]; ang = np.arctan2(py - cy, px - cx) + (rng.random() - 0.5) * 0.8
        L = 40 + rng.random() * 200; pts = [(px, py)]
        while L > 0:
            ang += (rng.random() - 0.5) * 0.3; st_ = 10 + rng.random() * 22; L -= st_
            pts.append((pts[-1][0] + np.cos(ang) * st_, pts[-1][1] + np.sin(ang) * st_))
            if rng.random() < 0.12:                                   # a branch
                b_ = ang + (rng.random() - 0.5) * 1.6; q0 = pts[-1]
                q1 = (q0[0] + np.cos(b_) * 30, q0[1] + np.sin(b_) * 30)
                cv2.line(crk, (int(q0[0]), int(q0[1])), (int(q1[0]), int(q1[1])), 1, 1, cv2.LINE_8)
        cv2.polylines(crk, [np.array(pts, np.int32)], False, 1, 1, cv2.LINE_8)
    crk = crk & r_mask0
    crack_all[crk > 0] = 1
    # the cracks split the glass into pieces that each sit at their own tilt: their own refraction group and shading
    nc, cl = cv2.connectedComponents((r_mask0 & (1 - cv2.dilate(crk, np.ones((2, 2), np.uint8)))).astype(np.uint8), 4)
    d_hole = cv2.distanceTransform(1 - hole0, cv2.DIST_L2, 5)
    d_frame = cv2.distanceTransform(pm, cv2.DIST_L2, 5)
    t = d_frame / (d_frame + d_hole + 1e-3)
    for q in range(1, nc):
        mq = (cl == q)
        if mq.sum() < 6: continue
        grp = int(rng.integers(0, 2))
        remg[grp] = np.maximum(remg[grp], mq.astype(np.float32) * pm)
        a0 = rng.random() * np.pi; fq = 1 / (60 + rng.random() * 120)
        streak = 0.07 * np.cos(((xx * np.cos(a0) + yy * np.sin(a0)) * fq + rng.random() * 6) * 2 * np.pi)
        shade = 0.93 + 0.05 * t + 0.35 * streak - 0.03 * rng.random()      # (r17) clear glass: barely darker
        shade_all[mq] = shade[mq]
    # (pixels on the crack lines themselves: glass too, in group A)
    cd_ = (cv2.dilate(crk, np.ones((2, 2), np.uint8)) & r_mask0) > 0
    remg[0] = np.maximum(remg[0], cd_.astype(np.float32))
    shade_all[cd_] = 0.82
    # the break edge seen through the glass's thickness: dark, in short irregular runs. Only a few points face the sun
    # and flash
    edge = (cv2.dilate(hole0, np.ones((5, 5), np.uint8)) > 0) & (r_mask0 > 0)
    edge_all[edge] = np.maximum(edge_all[edge], breaks[edge])
    sm = cv2.GaussianBlur(r_mask0.astype(np.float32), (0, 0), 1.5)
    gy, gx = np.gradient(sm); nx, ny = -gx, -gy; nn = np.hypot(nx, ny) + 1e-6
    face = (nx * SUN[0] + ny * SUN[1]) / nn
    rim = edge * np.clip((face - 0.55) / 0.3, 0, 1) * rare
    spec = np.maximum(spec, rim)
    ep = np.argwhere(spec > 0.5)
    for j in rng.choice(len(ep), size=min(len(ep), 8), replace=False):
        glints.append([int(ep[j][1]), int(ep[j][0]), round(float(rng.random()), 3), 0])
    gl_ = r_mask0 > 0
    d_glass = cv2.distanceTransform(1 - r_mask0, cv2.DIST_L2, 5)
    # (r17) the rim is specular: bright only where the cut face turns to the light, nearly gone elsewhere; inside it
    # one thin dark line. Out in the air beside it, the chromatic split of the light bent through the edge
    hi = gl_ & (d_hole <= 1.4)
    band = gl_ & (d_hole > 6.0) & (d_hole <= 7.4)                # (r18) the thin dark line, at the inner side of the thickness
    thick = gl_ & (d_hole > 1.4) & (d_hole <= 6.0)               # (r18) the edge's thickness, seen at an angle: green
    thick_all[thick] = np.maximum(thick_all[thick], 1 - (d_hole[thick] - 1.4) / 4.6 * 0.7)
    lit_ = np.clip((face - 0.05) / 0.6, 0, 1) ** 1.6
    hi_all[hi] = np.maximum(hi_all[hi], (0.06 + 0.94 * lit_[hi]) * hi_var[hi])
    band_all[band] = np.maximum(band_all[band], 1.0)
    out1 = (hole0 > 0) & (d_glass <= 2.2)
    fr_r[out1] = np.maximum(fr_r[out1], (np.roll(r_mask0, 3, 1) > 0)[out1] * 1.0)
    fr_b[out1] = np.maximum(fr_b[out1], (np.roll(r_mask0, -3, 1) > 0)[out1] * 1.0)
    # loose shards still hanging, cracked off but held at one corner: pivots on the frame's top edge or on a break edge
    # with glass above and open air below, deep enough for the shard to hang in
    def depth(xc, y0):
        d_ = 0
        while d_ < 220 and y0 + d_ < H and hole0[y0 + d_, xc]: d_ += 1
        return d_
    cand = []
    for xc in range(x + 22, x + w - 22, 3):
        col = hole0[y:y + h, xc]
        for yy_ in range(4, h - 50):
            if col[yy_] and not col[yy_ - 1] and (r_mask0[y + yy_ - 2, xc] or yy_ <= 6):
                dp = depth(xc, y + yy_)
                if dp >= 50: cand.append((xc, y + yy_, dp))
    taken = []
    for _ in range(2 if k in (0, 1) else 1):
        cc = [c for c in cand if all(abs(c[0] - t[0]) > 70 or abs(c[1] - t[1]) > 120 for t in taken)]
        if not cc: break
        xc, yc_, dp = cc[int(rng2.integers(0, len(cc)))]; taken.append((xc, yc_))
        L = min(60 + rng2.random() * 90, dp * 0.85)
        shards.append([int(xc), int(yc_), round(float(L), 1), round(float(14 + rng2.random() * 0.3 * L), 1),
                       round(float((rng2.random() - 0.5) * 0.3), 3), round(float(rng2.random()), 3)])

# soften the pieces' outlines to the plate's own softness
for gi, m_ in enumerate(remg):
    m_ = cv2.GaussianBlur(m_, (0, 0), 0.9)
    cv2.imwrite(P + f'room_rem{"AB"[gi]}.png', np.dstack([np.full((H, W, 3), 255, np.uint8), (m_ * 255).astype(np.uint8)]))
sh = cv2.GaussianBlur(np.clip(shade_all, 0, 1), (0, 0), 1.0)
cv2.imwrite(P + 'room_shade.png', (np.dstack([sh] * 3) * 255).astype(np.uint8))
band = np.clip(cv2.GaussianBlur(band_all, (0, 0), 0.6) * 0.42 * (0.6 + 0.4 * breaks), 0, 1)
crk_d = cv2.GaussianBlur(crack_all, (0, 0), 0.6) * 0.18          # (r19) the drawn cracks only faintly: the photographed ones lead
crk_h = np.clip(np.roll(crack_all, (-1, 1), (0, 1)) - crack_all, 0, 1) * 0.12 * hi_var    # the crack's lit face
hi = np.clip(cv2.GaussianBlur(hi_all, (0, 0), 0.5) * 1.0 + crk_h, 0, 1)
dk = np.clip(band + crk_d, 0, 1)
# (r19) no drawn green outline: the thickness only where you look through the edge, a faint grey-green, broken up,
# and along the break the light bends irregularly, bright here and dark there
_e = cv2.GaussianBlur(rng2.standard_normal((H, W)).astype(np.float32), (0, 0), 2.2); _e /= _e.std()
th = np.clip(cv2.GaussianBlur(thick_all * (thick_all > 0.55), (0, 0), 0.6) * 0.22 * breaks, 0, 1)
edge_band = cv2.GaussianBlur(thick_all, (0, 0), 0.8)
refr_hi = np.clip(edge_band * np.clip(_e - 0.6, 0, 1.5) * 0.45, 0, 1)
refr_dk = np.clip(edge_band * np.clip(-_e - 0.6, 0, 1.5) * 0.4, 0, 1)
band = band * 0.6 * breaks
# layers, bottom to top: green thickness, dark line, specular rim (RGB)
rgb = np.zeros((H, W, 3), np.float32); a_ = np.zeros((H, W), np.float32)
for al, col in ((th, (122, 134, 128)), (refr_dk, (40, 42, 40)), (refr_hi, (236, 238, 232)), (dk * 0.7, (40, 46, 44)), (hi, (250, 252, 246))):
    rgb = (rgb * (a_ * (1 - al))[..., None] + np.array(col, np.float32) * al[..., None]) / (a_ * (1 - al) + al + 1e-6)[..., None]   # 'over'
    a_ = a_ * (1 - al) + al
# the chromatic fringes, in the open air just beside the break: warm on one side, cool on the other
fr = cv2.GaussianBlur(fr_r, (0, 0), 0.7) * 0.3; fb = cv2.GaussianBlur(fr_b, (0, 0), 0.7) * 0.3
free = 1 - a_
for fx, col in ((fr, (255, 120, 70)), (fb, (80, 150, 255))):
    add = fx * free
    rgb = (rgb * a_[..., None] + np.array(col, np.float32) * add[..., None]) / (a_ + add + 1e-6)[..., None]
    a_ = a_ + add; free = 1 - a_
cv2.imwrite(P + 'room_edge.png', np.dstack([rgb[..., ::-1], a_ * 255]).clip(0, 255).astype(np.uint8))
shards = sorted(shards, key=lambda q: q[5])[:5]                         # 3 to 5 of them is plenty
for q in shards: q[3] = min(q[3], 38.0)
json.dump(shards, open('src/v2/room_shards.json', 'w')); print('shards', shards)

# (r19) the cracks themselves from a photograph: a pane cracked radially round its impact (CC0, Flickr via Openverse,
# "cracked glass 1", 24154309383). Its bright crack lines (the photo minus its blurred background) are placed on each
# pane with the impact on the hole, so the radial cracks run out through the glass that is left; kept only on glass
cp = cv2.imread('assets_src/r19_crack/c1.jpg').astype(np.float32)
cl_ = cp.mean(2); hp = np.clip(cl_ - cv2.GaussianBlur(cl_, (0, 0), 6), 0, None)
hp = cv2.GaussianBlur(np.clip((hp - 10) / 50, 0, 1), (0, 0), 0.5)
icx, icy = 555, 490                                                       # the impact in the photograph
glass_all = np.clip(remg[0] + remg[1], 0, 1)
crk_ph = np.zeros((H, W), np.float32)
for qi, (hx, hy, w_, h_, pmask) in enumerate(hole_c):
    sc = max(w_, h_) * (1.5 + 0.3 * qi % 2) / 768
    ang = [0, 140, 70, 210][qi % 4]
    M = cv2.getRotationMatrix2D((icx, icy), ang, sc); M[0, 2] += hx - icx; M[1, 2] += hy - icy
    crk_ph = np.maximum(crk_ph, cv2.warpAffine(hp, M, (W, H)) * pmask)
crk_ph *= glass_all
crk_dk = np.clip(np.roll(crk_ph, (1, 1), (0, 1)) - crk_ph, 0, 1)             # the shadowed side of each crack
cr = np.zeros((H, W, 4), np.float32)
a1 = np.clip(crk_ph * 0.55, 0, 1); a2 = np.clip(crk_dk * 0.25, 0, 1)
cr[..., :3] = (np.array([238, 242, 240], np.float32) * a1[..., None] + np.array([40, 44, 42], np.float32) * a2[..., None] * (1 - a1[..., None])) / (a1 + a2 * (1 - a1) + 1e-6)[..., None]
cr[..., 3] = (a1 + a2 * (1 - a1)) * 255
cv2.imwrite(P + 'room_cracks.png', cr.clip(0, 255).astype(np.uint8))
sp = cv2.GaussianBlur(spec, (0, 0), 0.7)
cv2.imwrite(P + 'room_spec.png', np.dstack([np.full((H, W), 236, np.uint8), np.full((H, W), 246, np.uint8), np.full((H, W), 255, np.uint8), (np.clip(sp * 1.3, 0, 1) * 255).astype(np.uint8)]))
pa = cv2.GaussianBlur(pane_all, (0, 0), 1.2)
cv2.imwrite(P + 'room_panes.png', np.dstack([np.full((H, W, 3), 255, np.uint8), (pa * 255).astype(np.uint8)]))

# --- glass on the floor: fragments lying flat, filled from the real photograph of the shattered pane
src = cv2.imread('assets_src/chel_broken_window_1280.jpg').astype(np.float32) / 255
shard = src[300:520, 340:520]                       # the broken pane: shards against the dark room behind it
fl = np.zeros((H, W, 4), np.float32)
# the floor in front of the door, between the curtains; denser by the threshold, thinning toward the camera
for n_ in range(230):
    u = rng.random() ** 1.6
    if n_ < 70:   # along the threshold of the door, where most of it fell
        yc = 908 + rng.random() * 26; xc = 965 + rng.random() * 520; u = 0.05
    elif n_ < 150:   # just inside, in the light
        yc = 935 + rng.random() * 70; xc = 940 + rng.random() * 520; u = 0.3 * rng.random()
    else:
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
    if rng.random() < 0.4: glints.append([int(xc), int(yc - rad.max() * 0.3), round(float(rng.random()), 3), 1])
fl[..., 3] = cv2.GaussianBlur(fl[..., 3], (0, 0), 0.5)
cv2.imwrite(P + 'room_floor.png', np.dstack([np.clip(fl[..., :3] * 255, 0, 255).astype(np.uint8), (fl[..., 3] * 255).astype(np.uint8)]))
json.dump(glints, open('src/v2/room_glints.json', 'w'))
print('glints', len(glints))
