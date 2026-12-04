"""Rectilinear view out of an equirectangular panorama (a real camera pointed inside a 360° photograph).
   pano_view.py <pano> <out> <yaw deg> <pitch deg> <hfov deg> <W> <H> [roll deg]
yaw 0 = the panorama's left edge, increasing to the right; pitch up is positive."""
import sys, numpy as np, cv2
cv2.setNumThreads(4)
def view(pano, yaw, pitch, hfov, W, H, roll=0.0):
    ph, pw = pano.shape[:2]
    f = (W / 2) / np.tan(np.radians(hfov) / 2)
    x, y = np.meshgrid(np.arange(W) - W / 2 + 0.5, np.arange(H) - H / 2 + 0.5)
    r = np.radians(roll); x, y = x * np.cos(r) - y * np.sin(r), x * np.sin(r) + y * np.cos(r)
    d = np.stack([x, -y, np.full_like(x, f)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True)
    p = np.radians(pitch); cy, sy = np.cos(p), np.sin(p)
    dy = d[..., 1] * cy + d[..., 2] * sy; dz = -d[..., 1] * sy + d[..., 2] * cy; dx = d[..., 0]
    lon = np.degrees(np.arctan2(dx, dz)) + yaw; lat = np.degrees(np.arcsin(np.clip(dy, -1, 1)))
    mx = ((lon % 360) / 360 * pw).astype(np.float32); my = ((90 - lat) / 180 * ph).astype(np.float32)
    return cv2.remap(pano, mx, my, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_WRAP)
if __name__ == '__main__':
    a = sys.argv; cv2.setNumThreads(4)
    pano = cv2.imread(a[1], cv2.IMREAD_COLOR)
    out = view(pano, float(a[3]), float(a[4]), float(a[5]), int(a[6]), int(a[7]), float(a[8]) if len(a) > 8 else 0)
    cv2.imwrite(a[2], out, [cv2.IMWRITE_JPEG_QUALITY, 93])
