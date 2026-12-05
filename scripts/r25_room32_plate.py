"""Shot 32, round 25: the room after the shock wave, a new camera in the real room (Poly Haven small_empty_room_1, CC0).

Step 1 (this file, `view`): a rectilinear view out of the 16k HDR, turned toward the balcony door from the side so the
bare corner and the empty floor fill the right of frame (the round-24 framing looked straight at the door). Writes the
tone-mapped plate room32.jpg (2560x1440), the same exposed for the outside (room32_out.jpg) and, into the scratchpad given as the 2nd argument, the scene luminance (npy)
that the masks are keyed from.

Step 2 (`masks`): the panes (holes, the glass left in them as straight-edged pieces, their broken edges), the two
curtains as their own layers, the room behind the right curtain, and the glass on the floor (room32_*.png/jpg).

Also (`archive`): the real photograph that opens the shot ("Broken window in Chelyabinsk", 2013, Miass, Wikimedia
Commons, CC BY-SA 3.0; assets_src/chel_broken_window_1280.jpg), JPEG blocking softened and enlarged 3x with Lanczos and
a light unsharp mask, so the browser only ever scales it down during the push (chel_window_3x.jpg).

usage: python3 -I scripts/r25_room32_plate.py view <scratch dir>
       python3 -I scripts/r25_room32_plate.py masks <scratch dir>
       python3 -I scripts/r25_room32_plate.py archive -
"""
import os, sys, math, numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets_src/plates_src/small_empty_room_1_16k.hdr')
P = os.path.join(ROOT, 'public/assets/ph/plates')
W, H = 2560, 1440
YAW, PITCH, HFOV, EV = 148, -24, 104, -1.3      # plates.py convention (yaw 148 = pano_view 238)
EV_OUT = -5.0


def aces(x):
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)


def srgb(x):
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.maximum(x, 1e-8), 1 / 2.4) - 0.055)


def view(scr):
    img = cv2.imread(SRC, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1]
    EH, EW = img.shape[:2]
    y, p = math.radians(YAW), math.radians(PITCH)
    f = np.array([math.sin(y) * math.cos(p), math.sin(p), -math.cos(y) * math.cos(p)])
    r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r)
    u = np.cross(r, f)
    tx = math.tan(math.radians(HFOV) / 2); ty = tx * H / W
    X, Y = np.meshgrid(((np.arange(W) + 0.5) / W * 2 - 1) * tx, (1 - (np.arange(H) + 0.5) / H * 2) * ty)
    d = f[None, None] + X[..., None] * r[None, None] + Y[..., None] * u[None, None]
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    uu = np.arctan2(d[..., 2], d[..., 0]) / (2 * math.pi) + 0.5
    vv = np.arcsin(np.clip(d[..., 1], -1, 1)) / math.pi + 0.5
    mx = (uu * EW - 0.5).astype(np.float32) % EW
    my = ((1 - vv) * EH - 0.5).astype(np.float32)
    out = cv2.remap(np.ascontiguousarray(img), mx, my, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_WRAP)
    del img
    out = np.maximum(out, 0)
    np.save(os.path.join(scr, 'room32_lum.npy'), (out @ np.array([0.2126, 0.7152, 0.0722], np.float32)).astype(np.float32))
    o = srgb(aces(out * 2 ** EV))
    cv2.imwrite(os.path.join(P, 'room32.jpg'), (o[..., ::-1] * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
    # the same view exposed for what is outside the door (the loggia, the trees and towers past it), for the holes
    o = srgb(aces(out * 2 ** EV_OUT))
    cv2.imwrite(os.path.join(P, 'room32_out.jpg'), (o[..., ::-1] * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
    print('view ok')


# the room's glazing, in plate pixels (2560x1440): the balcony door's four panes, measured on room32.jpg. The right
# leaf runs on behind the right-hand curtain (to x 1440, then the jamb), so the panes are carried on under it
PANES = {
    'UL': [(447, -60), (825, -60), (935, 642), (622, 677)],
    'UR': [(913, -60), (1440, -60), (1440, 592), (997, 640)],
    'LL': [(634, 719), (940, 680), (974, 917), (705, 964)],
    'LR': [(1002, 679), (1440, 624), (1440, 820), (1030, 892)],
}
# the right-hand curtain's outline (its hem and white lining included)
CUR_R = [(1193, -5), (1512, -5), (1490, 500), (1462, 900), (1462, 995), (1445, 1035), (1420, 1052), (1395, 1060), (1365, 1060),
         (1340, 1052), (1312, 1052), (1302, 1072), (1292, 1090), (1258, 1082), (1228, 1052), (1205, 1032), (1193, 1000)]


def homog(quad):
    return cv2.getPerspectiveTransform(np.float32([(0, 0), (1, 0), (1, 1), (0, 1)]), np.float32(quad))


def shards(rng, name):
    """What is left of a pane: a few pieces still held by the frame, cut by straight fractures (glass breaks in straight
    runs, never in a torn line): a big piece wedged in a corner or two, its free edge a chain of straight cracks, and
    long thin slivers along the edges. In pane units (0..1 both ways)."""
    out = []
    corners = [(0, 0), (1, 0), (1, 1), (0, 1)]
    ok = [c for c in range(4) if not (name in ('UL', 'UR') and c in (0, 1))]
    for c in rng.choice(ok, size=min(len(ok), 1 + int(rng.random() < 0.6)), replace=False):
        cu, cv = corners[c]; su, sv = (1 if cu == 0 else -1), (1 if cv == 0 else -1)
        a, b = 0.22 + 0.4 * rng.random(), 0.18 + 0.35 * rng.random()      # how far it runs along each side
        n = 2 + int(rng.random() * 3)                                        # straight runs in its free edge
        pts = [(cu, cv), (cu + su * a, cv)]
        for i in range(1, n + 1):                                            # from the end on one side to the other
            t = i / (n + 1); r = (0.35 + 0.3 * rng.random()) if i % 2 else (0.85 + 0.5 * rng.random())   # notches and spikes
            pts.append((cu + su * a * (1 - t) * r, cv + sv * b * t * r))
        pts.append((cu, cv + sv * b))
        out.append(pts)
    # a tall spike standing up off the bottom rail, as in the Chelyabinsk photograph
    if rng.random() < 0.7:
        t0 = 0.15 + 0.6 * rng.random(); L = 0.08 + 0.1 * rng.random(); h = 0.25 + 0.3 * rng.random()
        out.append([(t0, 1), (t0 + L, 1), (t0 + L * 0.7, 1 - h * 0.45), (t0 + L * (0.2 + 0.4 * rng.random()), 1 - h), (t0 + L * 0.1, 1 - h * 0.5)])
    for e in range(4):
        if name in ('UL', 'UR') and e == 0: continue
        for _ in range(int(rng.random() * 2.4)):
            t0 = rng.random() * 0.7; L = 0.12 + 0.3 * rng.random(); d = 0.025 + 0.06 * rng.random()
            m = t0 + L * (0.2 + 0.6 * rng.random())
            loc = [(t0, 0), (t0 + L, 0), (m + L * 0.1 * rng.random(), d * (0.6 + 0.5 * rng.random())), (m - L * 0.15, d)]
            uv = lambda t, dd: [(t, dd), (1 - dd, t), (1 - t, 1 - dd), (dd, 1 - t)][e]
            out.append([uv(t, dd) for t, dd in loc])
    return out


def masks(scr):
    rng = np.random.default_rng(25)
    plate = cv2.imread(os.path.join(P, 'room32.jpg')).astype(np.float32)
    lum = np.load(os.path.join(scr, 'room32_lum.npy'))
    S = 4                                                            # supersampled masks, AA by downscaling
    def poly(img, pts, val=255):
        cv2.fillPoly(img, [np.int32(np.round(np.float32(pts) * S))], val, cv2.LINE_AA)
    panes = np.zeros((H * S, W * S), np.uint8); rem = np.zeros_like(panes); edge = np.zeros_like(panes)
    for name, q in PANES.items():
        poly(panes, q)
        Hm = homog(q)
        for sh in shards(rng, name):
            pts = cv2.perspectiveTransform(np.float32(sh)[None], Hm)[0]
            poly(rem, pts)
            # the broken edges catch the light: every side but the one on the frame, brightness varying piece to piece
            b = int(110 + 120 * rng.random())
            for i in range(1, len(pts) - 1):                                   # the cracks, not the sides in the frame
                p0, p1 = pts[i], pts[i + 1]
                cv2.line(edge, tuple(np.int32(p0 * S)), tuple(np.int32(p1 * S)), int(b * (0.3 + 0.7 * rng.random())), int(1.2 * S), cv2.LINE_AA)
    rem = cv2.bitwise_and(rem, panes); edge = cv2.bitwise_and(edge, cv2.dilate(panes, np.ones((9, 9), np.uint8)))
    holes = cv2.subtract(panes, rem)
    down = lambda m: cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA)
    alpha = lambda m: np.dstack([np.full((H, W, 3), 255, np.uint8), down(m)])   # CSS masks read the alpha channel
    cv2.imwrite(os.path.join(P, 'room32_holes.png'), alpha(holes))
    cv2.imwrite(os.path.join(P, 'room32_rem.png'), alpha(rem))
    cv2.imwrite(os.path.join(P, 'room32_remedge.png'), alpha(edge))
    # the curtains: the right one traced (its edge against the shadowed wall is as dark as the cloth), the left keyed
    # off the light frame and jamb on the scene luminance (the cloth is ten times darker)
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    curR = np.zeros((H * S, W * S), np.uint8)
    poly(curR, CUR_R)
    curR = cv2.GaussianBlur(down(curR).astype(np.float32) / 255, (0, 0), 0.7)
    curL = np.clip((0.16 - lum) / 0.08, 0, 1) * (X < 780)
    curL = cv2.GaussianBlur(curL.astype(np.float32), (0, 0), 0.8)
    for n, a in (('curR', curR), ('curL', curL)):
        cv2.imwrite(os.path.join(P, f'room32_{n}.png'), np.dstack([plate, a[..., None] * 255]).astype(np.uint8))
    # the room behind the right-hand curtain, for when the draft lifts it: the door's frame carried on to its jamb, the
    # wall beyond, the floor under the hem
    back = plate.copy()
    hole = cv2.dilate((curR > 0.02).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    fline = lambda x: 922 - (x - 1197) * (32 / 363)                 # the floor line along the window wall
    for y in range(0, H):
        xs = np.where(hole[y])[0]
        if len(xs) == 0: continue
        for x in xs:
            if y < fline(x) - 2:
                if x < 1440: back[y, x] = plate[y, 1182]               # door rows: the frame and rails run on
                elif x < 1474: back[y, x] = plate[200:880, 975:990].mean((0, 1)) * 0.93   # the jamb
                else: back[y, x] = plate[y, min(W - 1, 1530 + (x - 1474))] * 0.9      # the wall in the curtain's shade
    fl = hole & (Y >= np.vectorize(fline)(X) - 2)
    back = cv2.inpaint(np.clip(back, 0, 255).astype(np.uint8), (fl * 255).astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
    cv2.imwrite(os.path.join(P, 'room32_back.jpg'), np.clip(back, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
    # glass on the floor: the light of a real photograph of window glass on a floor (Paris 2004, CC0, Wikimedia
    # Commons), its glints and green edges only (the photo minus its blurred self), laid on our floor fanning out from
    # the door, thickest by the sill
    g = cv2.imread(os.path.join(ROOT, 'assets_src/r18_glass/paris_floor_glass.jpg')).astype(np.float32)[250:720]
    hp = g - cv2.GaussianBlur(g, (0, 0), 5)
    a = np.clip((hp.max(2) - 6) / 40, 0, 1)
    a[140:270, 500:800] = 0                                          # the photo's one large piece: left out
    col = np.clip(200 + 2.2 * hp, 0, 255)
    gh, gw = a.shape
    # the photo's far edge on the door's sill, its near edge at the bottom of frame: the small far pieces by the door
    dst = np.float32([(690, 1006), (1300, 922), (2000, 1440), (330, 1440)])
    M = cv2.getPerspectiveTransform(np.float32([(0, 0), (gw, 0), (gw, gh), (0, gh)]), dst)
    aw = cv2.warpPerspective(a, M, (W, H)); cw = cv2.warpPerspective(col, M, (W, H))
    # thickest in front of the door, thinning away from it
    r = np.hypot((X - 900) / 700, (Y - 960) / 380)
    aw *= np.clip(1.25 - 0.8 * r, 0.12, 1)
    # larger pieces lying flat: straight-edged, squashed into the floor's perspective, faint, one edge catching light
    big = np.zeros((H * S, W * S), np.uint8); bige = np.zeros_like(big)
    for i in range(16):
        t = rng.random() ** 1.4
        cx = 720 + rng.random() * 620 + t * (rng.random() - 0.45) * 800; cy = 990 + t * 400 + rng.random() * 20
        sz = (10 + 26 * rng.random()) * (0.6 + 1.2 * t)
        n = 3 + int(rng.random() * 3); ang = np.sort(rng.random(n) * 2 * np.pi); rr = 0.5 + 0.5 * rng.random(n)
        pts = np.stack([cx + np.cos(ang) * rr * sz, cy + np.sin(ang) * rr * sz * (0.28 + 0.2 * t)], 1)
        poly(big, pts, int(50 + 50 * rng.random()))
        j = int(rng.random() * n)
        cv2.line(bige, tuple(np.int32(pts[j] * S)), tuple(np.int32(pts[(j + 1) % n] * S)), int(150 + 105 * rng.random()), int(1.3 * S), cv2.LINE_AA)
    big = down(big).astype(np.float32) / 255; bige = down(bige).astype(np.float32) / 255
    A = np.clip(np.maximum(aw, np.maximum(big * 0.5, bige)), 0, 1)
    C = cw * (aw / np.maximum(A, 1e-3))[..., None] + np.array([196, 214, 200], np.float32) * (1 - aw / np.maximum(A, 1e-3))[..., None]
    cv2.imwrite(os.path.join(P, 'room32_glass.png'), np.dstack([np.clip(C, 0, 255), A[..., None] * 255]).astype(np.uint8))
    print('masks ok')


def archive(_):
    im = cv2.imread(os.path.join(ROOT, 'assets_src/chel_broken_window_1280.jpg'))
    im = cv2.fastNlMeansDenoisingColored(im, None, 2.5, 2.5, 5, 15)
    big = cv2.resize(im, None, fx=3, fy=3, interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    big = big + 0.45 * (big - cv2.GaussianBlur(big, (0, 0), 2.2))
    cv2.imwrite(os.path.join(P, 'chel_window_3x.jpg'), np.clip(big, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
    print('archive ok')


if __name__ == '__main__':
    {'view': view, 'masks': masks, 'archive': archive}[sys.argv[1]](sys.argv[2])
