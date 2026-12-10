"""Photo plates: cut a rectilinear 16:9 background out of a 16k CC0 HDR panorama (Poly Haven).

The camera convention matches three.js, so a 3D scene composited on top lines up with the photo:
the camera sits at the origin and looks along f = (sin(yaw)cos(pitch), sin(pitch), -cos(yaw)cos(pitch)),
and an equirect direction d samples u = atan2(d.z, d.x) / 2pi + 0.5, v = asin(d.y) / pi + 0.5.
The same panorama (2k) is used as scene.environment with rotation 0, so lighting matches too.

    python3 scripts/plates.py            # builds every plate in PLATES
    python3 scripts/plates.py dashcam    # one plate

Writes public/assets/ph/plates/<name>.jpg (3200x1800) and src/v2/plates.json (yaw/pitch/hfov per plate).
Source HDRs live in assets_src/plates_src/ (git-ignored; CC0, re-downloadable with --fetch).
"""
import json, os, sys, math, urllib.request
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets_src/plates_src')  # outside public/: the bundler copies public/ on every render
OUT = os.path.join(ROOT, 'public/assets/ph/plates')
W, H = 3200, 1800

# name: (hdri id, yaw deg, pitch deg, horizontal fov deg, exposure EV, grade)
PLATES = {
    'dashcam':   ('stierberg_sunrise', 134, -6, 84, -1.0, 'cold'),
    'chel':      ('passendorf_snow', 96, 7, 74, -0.6, 'cold'),
    'tc3':       ('aarfontein_pan', 185, 7, 72, -3.1, 'predawn'),  # a bare pan, like the flat sand of the Nubian strewn field
    'room':      ('small_empty_room_1', 112, -10, 100, -1.0, 'none'),
    'airburst':  ('sunset_jhbcentral', 100, 13, 72, -0.9, 'none'),
    'shock':     ('sunset_jhbcentral', 38, 3, 70, -0.4, 'none'),
    'cityNight': ('sunset_jhbcentral', 92, -6, 70, -3.4, 'night'),
    'cityDay':   ('sunset_jhbcentral', 92, -6, 70, -0.6, 'none'),
    'field':     ('dry_field', 60, -4, 52, -0.4, 'none'),
    'fieldWide': ('dry_field', 60, 10, 80, -0.4, 'none'),
    'hotelBed':  ('hotel_room', 152, -42, 46, -1.0, 'none'),
    'hotelWin':  ('hotel_room', 112, 2, 74, -1.4, 'none'),
    'hotelPhone': ('hotel_room', 150, -52, 26, -1.0, 'none'),
    # round 29b: the inner corridor where the building's people sheltered (Poly Haven debris_basement_corridor, CC0)
    'corrA':     ('debris_basement_corridor', 12, -5, 74, -1.4, 'none'),
}


def fetch(hid):
    p = os.path.join(SRC, f'{hid}_16k.hdr')
    if os.path.exists(p) and os.path.getsize(p) > 10_000_000:
        return p
    meta = json.load(urllib.request.urlopen(f'https://api.polyhaven.com/files/{hid}'))
    url = meta['hdri']['16k']['hdr']['url']
    os.makedirs(SRC, exist_ok=True)
    urllib.request.urlretrieve(url, p)
    return p


def aces(x):
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)


def srgb(x):
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.maximum(x, 1e-8), 1 / 2.4) - 0.055)


def grade(rgb, kind, yy):
    if kind == 'cold':
        rgb = rgb * np.array([0.96, 0.99, 1.04], np.float32)
    elif kind == 'predawn':
        rgb = rgb * np.array([0.92, 0.96, 1.08], np.float32)
    elif kind == 'night':
        # blue hour: keep the sky's last glow, sink the buildings
        lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        rgb = rgb * np.array([0.62, 0.78, 1.18], np.float32)
        sky = np.clip((0.5 - yy) * 3.0, 0, 1)[..., None]  # upper part of frame
        rgb = rgb * (0.55 + 0.9 * sky) + lum[..., None] * 0.02
    return rgb


def build(name):
    hid, yaw, pitch, hfov, ev, kind = PLATES[name]
    img = cv2.imread(fetch(hid), cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)  # BGR float32
    img = img[..., ::-1]
    EH, EW = img.shape[:2]
    y, p = math.radians(yaw), math.radians(pitch)
    f = np.array([math.sin(y) * math.cos(p), math.sin(p), -math.cos(y) * math.cos(p)])
    r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r)
    u = np.cross(r, f)
    tx = math.tan(math.radians(hfov) / 2); ty = tx * H / W
    xs = (np.arange(W) + 0.5) / W * 2 - 1
    ys = 1 - (np.arange(H) + 0.5) / H * 2
    X, Y = np.meshgrid(xs * tx, ys * ty)
    d = f[None, None] + X[..., None] * r[None, None] + Y[..., None] * u[None, None]
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    uu = np.arctan2(d[..., 2], d[..., 0]) / (2 * math.pi) + 0.5
    vv = np.arcsin(np.clip(d[..., 1], -1, 1)) / math.pi + 0.5
    mx = (uu * EW - 0.5).astype(np.float32) % EW
    my = ((1 - vv) * EH - 0.5).astype(np.float32)
    out = cv2.remap(np.ascontiguousarray(img), mx, my, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_WRAP)
    del img
    out = np.maximum(out, 0) * (2 ** ev)
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32)
    out = grade(aces(out), kind, yy)
    out = srgb(np.clip(out, 0, 1))
    os.makedirs(OUT, exist_ok=True)
    cv2.imwrite(os.path.join(OUT, f'{name}.jpg'), (out[..., ::-1] * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
    print('plate', name, hid, f'yaw={yaw} pitch={pitch} hfov={hfov}')


def main():
    names = [a for a in sys.argv[1:] if not a.startswith('-')] or list(PLATES)
    for n in names:
        build(n)
    meta = {n: {'hdri': v[0], 'yaw': v[1], 'pitch': v[2], 'hfov': v[3]} for n, v in PLATES.items()}
    with open(os.path.join(ROOT, 'src/v2/plates.json'), 'w') as fh:
        json.dump(meta, fh, indent=1)


if __name__ == '__main__':
    main()


def skymask(name):
    """A foreground cut-out of a plate: alpha 0 in the sky (smooth, bright, connected to the top edge), 1 elsewhere.
    Composited over 3D smoke and dust so they rise from behind the skyline. Writes <name>_fg.png."""
    im = cv2.imread(os.path.join(OUT, f'{name}.jpg')).astype(np.float32) / 255
    L = cv2.GaussianBlur(im.mean(axis=2), (0, 0), 2)
    gx = cv2.Sobel(L, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=3)
    G = cv2.GaussianBlur(np.hypot(gx, gy), (0, 0), 2)
    cand = ((G < 0.035) & (L > 0.42)).astype(np.uint8)
    n, lab = cv2.connectedComponents(cand, connectivity=4)
    top = set(np.unique(lab[0][cand[0] > 0]))
    sky = np.isin(lab, list(top)).astype(np.uint8)
    sky = cv2.morphologyEx(sky, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    # fill small holes inside the sky (birds, cloud texture) and keep every pixel above the skyline column-wise
    filled = sky.copy()
    for x in range(sky.shape[1]):
        col = sky[:, x]; nz = np.where(col == 0)[0]
        first = nz[0] if len(nz) else col.size
        filled[:first, x] = 1
    # specks of cloud texture misread as buildings: drop small foreground islands that don't reach the bottom edge
    fgc = (1 - filled).astype(np.uint8)
    n2, lab2, stats, _ = cv2.connectedComponentsWithStats(fgc, connectivity=8)
    for i in range(1, n2):
        x0, y0, w0, h0, area = stats[i]
        if area < 6000 and y0 + h0 < fgc.shape[0] - 2:
            filled[lab2 == i] = 1
    filled = cv2.dilate(filled, np.ones((9, 9), np.uint8))  # grow the sky 4 px: no bright rim around the buildings
    a = 1 - cv2.GaussianBlur(filled.astype(np.float32), (0, 0), 1.2)
    # The photo itself has a bright halo along every edge against the sky (lens, sharpening). Over smoke or dust it showed
    # as a white outline traced round the skyline. In a band just inside the edge, take the colour from the building's
    # interior (inpainted inward) wherever the edge is brighter than that.
    fgm = (1 - filled).astype(np.uint8)
    dist = cv2.distanceTransform(fgm, cv2.DIST_L2, 5)
    band = ((dist > 0) & (dist < 7)).astype(np.uint8)
    u8 = (im * 255).astype(np.uint8)
    inner = cv2.inpaint(u8, cv2.bitwise_or(band, filled.astype(np.uint8)), 6, cv2.INPAINT_TELEA).astype(np.float32) / 255
    w = (np.clip((im.mean(axis=2) - inner.mean(axis=2)) / 0.06, 0, 1) * band)[..., None]
    im = im * (1 - w) + inner * w
    rgba = np.dstack([im, a])
    cv2.imwrite(os.path.join(OUT, f'{name}_fg.png'), (rgba * 255 + 0.5).astype(np.uint8))
    print('mask', name, f'sky={filled.mean():.2f}')


if __name__ == '__main__' and '--masks' in sys.argv:
    for n in ('airburst', 'shock'):
        skymask(n)


def city_lit():
    """cityLit.jpg: the night plate with every window in src/v2/city_rooms.json lit from inside.
    Glass (dark in daylight) glows; frames and mullions (bright in daylight) stay dark, as they do at night."""
    rooms = json.load(open(os.path.join(ROOT, 'src/v2/city_rooms.json')))
    night = cv2.imread(os.path.join(OUT, 'cityNight.jpg')).astype(np.float32) / 255
    day = cv2.imread(os.path.join(OUT, 'cityDay.jpg')).astype(np.float32) / 255
    L = day.mean(axis=2)
    out = night.copy()
    for i, (x0, y0, x1, y1, warm) in enumerate(rooms):
        col = np.array([0.42, 0.72, 1.0] if warm else [1.0, 0.86, 0.68], np.float32)  # BGR
        glass = np.clip(1.25 - L[y0:y1, x0:x1] * 1.35, 0, 1) ** 1.2
        yy = np.linspace(0, 1, y1 - y0, dtype=np.float32)[:, None]
        xx = np.linspace(-1, 1, x1 - x0, dtype=np.float32)[None, :]
        lamp = (0.55 + 0.45 * yy) * (1 - 0.35 * xx * xx)  # light pooled low and centre: a phone, a bedside lamp
        k = 0.65 + 0.55 * ((i * 0.618) % 1)  # some rooms bright, some only a phone screen
        lit = col[None, None] * (glass * lamp)[..., None] * 1.15 * k
        out[y0:y1, x0:x1] = np.maximum(out[y0:y1, x0:x1], lit)
    cv2.imwrite(os.path.join(OUT, 'cityLit.jpg'), (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
    print('cityLit', len(rooms))


if __name__ == '__main__' and '--city' in sys.argv:
    city_lit()


def winmask(name, thr=0.5):
    """<name>_win.png: white where the plate's window/curtain is bright (light comes through), feathered. Used as a CSS mask."""
    im = cv2.imread(os.path.join(OUT, f'{name}.jpg')).astype(np.float32) / 255
    L = cv2.GaussianBlur(im.mean(axis=2), (0, 0), 6)
    m = np.clip((L - thr) / 0.12, 0, 1)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    m = cv2.GaussianBlur(m, (0, 0), 10)
    cv2.imwrite(os.path.join(OUT, f'{name}_win.png'), (m * 255 + 0.5).astype(np.uint8))
    print('winmask', name, f'{m.mean():.2f}')


if __name__ == '__main__' and '--win' in sys.argv:
    winmask('hotelWin')
