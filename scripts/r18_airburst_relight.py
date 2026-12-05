"""Shot 29, round 18: the fireball's light on the city, from a depth estimate of the plate.

The cold reviewer: "the buildings get no moving light or shadows from the fireball". The old rake maps were six fixed
relief images crossfaded by angle. Here the plate is lifted into 3D from a monocular depth estimate (Depth Anything V2
Small; scripts/depth.py), and for every frame the point's light is computed on it: each surface's normal against the
direction to the point (roofs and the sides turned toward it light, faces turned away stay dark), and shadows cast by
marching from each pixel toward the point through the depth buffer (the tower's shadow swings across the roofs as the
point crosses the sky).

Writes RGBA frames: rgb = the plate's own colour, warmed (what the city looks like in the point's light), alpha = how much
of that light each pixel gets. The composition adds them over the plate (plus-lighter) scaled by the point's brightness.

usage: python3 -I scripts/r18_airburst_relight.py <disp.npy> <outdir> [scale] [frames a-b or list]
"""
import os, sys, numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PL = os.path.join(ROOT, 'public/assets/ph/plates')
F_IN, BURST = 2, 67

disp_path, out = sys.argv[1], sys.argv[2]
SC = float(sys.argv[3]) if len(sys.argv) > 3 else 4 / 3
W, H = round(1920 * SC), round(1080 * SC)
if len(sys.argv) > 4:
    a = sys.argv[4]
    frames = list(range(int(a.split('-')[0]), int(a.split('-')[1]) + 1)) if '-' in a else [int(x) for x in a.split(',')]
else:
    frames = list(range(F_IN, BURST + 60))
os.makedirs(out, exist_ok=True)

def ease(x): return x * x * (3 - 2 * x)
def clamp01(x): return min(1.0, max(0.0, x))
A, B = (-70.0, 175.0), (1400.0, 320.0)
def head(f):
    u = clamp01((f - F_IN) / (BURST - F_IN)); k = ease(u) * 0.35 + u * 0.65
    return (A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k)
def core(f):
    if f < BURST: return head(f)
    age = clamp01((f - BURST) / (267 - BURST)); return (B[0] + 30 * ease(age), B[1] - 40 * ease(age))

plate = cv2.imread(os.path.join(PL, 'airburst_lc.jpg'))[:, :, ::-1].astype(np.float32) / 255
fg = cv2.imread(os.path.join(PL, 'airburst_fg_lc.png'), cv2.IMREAD_UNCHANGED)[:, :, 3].astype(np.float32) / 255
disp = np.load(disp_path)

# work at a lower resolution for the geometry (normals, shadows), then upsample the light
GW, GH = 960, 540
d = cv2.resize(disp, (GW, GH), interpolation=cv2.INTER_AREA)
fgm = cv2.resize(fg, (GW, GH), interpolation=cv2.INTER_AREA)
d = cv2.bilateralFilter(d.astype(np.float32), 9, 0.05, 6)
# camera: 60 degree horizontal field of view; depth from disparity (near roof ~12 m, far skyline ~600 m)
fpx = 0.5 * GW / np.tan(np.radians(30))
a_, b_ = 0.08, 0.0
dd = np.clip(d, 0.06, 1.0)
inv = a_ * dd + b_ + 0.0003
Z = 1.0 / inv
xs, ys = np.meshgrid(np.arange(GW, dtype=np.float32), np.arange(GH, dtype=np.float32))
X = (xs - GW / 2) / fpx * Z; Y = (ys - GH / 2) / fpx * Z
P = np.dstack([X, Y, Z])
# normals from the 3D points (central differences), smoothed
dx = np.zeros_like(P); dy = np.zeros_like(P)
dx[:, 1:-1] = (P[:, 2:] - P[:, :-2]) * 0.5; dy[1:-1] = (P[2:] - P[:-2]) * 0.5
N = np.cross(dy, dx)
N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-6
N = cv2.GaussianBlur(N, (0, 0), 1.5)
N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-6
# make normals face the camera
flip = (N * P).sum(axis=2, keepdims=True) > 0
N = np.where(flip, -N, N)

def light_dir(sx, sy):
    # the point is ~40 km away: a direction, through its screen position (composition px -> geometry px)
    u = sx * GW / 1920; v = sy * GH / 1080
    L = np.array([(u - GW / 2) / fpx, (v - GH / 2) / fpx, 1.0], np.float32)
    # it is far higher than its place on screen suggests (and the size of a small sun): lift the direction toward the zenith,
    # so it rakes the roofs and decks instead of only backlighting the facades
    L[1] -= 0.45; L /= np.linalg.norm(L)  # round 20: less lift, so the light swings across the faces as the point crosses
    return L, u, v

def shadow(L, steps=48, stride=6.0):
    """march from every city pixel toward the light in 3D; occluded where the depth buffer is in front of the ray"""
    vis = np.ones((GH, GW), np.float32)
    for i in range(1, steps + 1):
        t = (i * stride) ** 1.25  # metres along the ray, growing steps
        Q = P + L[None, None, :] * t
        qz = Q[..., 2]
        u = Q[..., 0] / qz * fpx + GW / 2; v = Q[..., 1] / qz * fpx + GH / 2
        inb = (u >= 0) & (u < GW - 1) & (v >= 0) & (v < GH - 1)
        ui = np.clip(u, 0, GW - 1).astype(np.int32); vi = np.clip(v, 0, GH - 1).astype(np.int32)
        zb = Z[vi, ui]; isc = fgm[vi, ui] > 0.5
        occ = inb & isc & (zb < qz - 1.5) & (qz - zb < 60)
        vis = np.where(occ, vis * 0.05, vis)  # round 20: hard shadows (a point brighter than the sun)
    return vis

warm = np.array([1.0, 0.9, 0.74], np.float32)
lit_rgb = np.clip(plate * warm * 1.05, 0, 1)
lit_rgb = cv2.resize(lit_rgb, (W, H), interpolation=cv2.INTER_AREA)
fg_out = cv2.resize(fg, (W, H), interpolation=cv2.INTER_AREA)

for f in frames:
    sx, sy = core(f)
    L, u, v = light_dir(sx, sy)
    ndl = np.clip((N * L[None, None, :]).sum(axis=2), 0, 1)
    # a wrap term: the point is big and bright and the air scatters it; faces just past the terminator still catch some
    wrap = np.clip(((N * L[None, None, :]).sum(axis=2) + 0.25) / 1.25, 0, 1)
    vis = shadow(L)
    vis = cv2.GaussianBlur(vis, (0, 0), 0.6)
    # and the whole sky round it glows: every upward-facing surface gets a share, unshadowed
    up = np.clip(-N[..., 1], 0, 1)
    # round 20: hard light, little fill, so the light can be strong without going milky: lit faces blaze, shadows stay dark
    I = (0.9 * ndl + 0.1 * wrap) * (0.03 + 0.97 * vis) + 0.06 * up
    # silhouettes facing the point catch a rim of it
    I = cv2.GaussianBlur(I, (0, 0), 0.9)  # the depth's normals are noisy on flat walls: keep the light broad
    I = np.clip(I * fgm, 0, 1)
    Iw = cv2.resize(I, (W, H), interpolation=cv2.INTER_CUBIC)
    Iw = np.clip(Iw, 0, 1) * fg_out
    o = np.dstack([lit_rgb, Iw])
    cv2.imwrite(os.path.join(out, f'l_{f:03d}.webp'), (o[:, :, [2, 1, 0, 3]] * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    print('frame', f, flush=True)
