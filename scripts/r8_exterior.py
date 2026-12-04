"""02: the control building at Paranal under the Milky Way (ESO/M. Zamani, CC BY 4.0, a 360° panorama).
One upstairs window is lit from inside (screens), then the camera turns inside the panorama: a real rotation, rendered
frame by frame to a video the shot plays. r8_exterior.py <out.mp4|still.jpg> [frame]"""
import sys, numpy as np, cv2
sys.path.insert(0, 'scripts'); from pano_view import view
cv2.setNumThreads(4)
P = cv2.imread('assets_src/r8/L__H9A4226P-EQ-CC.jpg').astype(np.float32) / 255
ph, pw = P.shape[:2]
# the window, picked in a 3200x1800 view at yaw 200, pitch 22, hfov 100 -> panorama pixels
def to_pano(pts, yaw=200, pitch=22, hfov=100, W=3200, H=1800):
    f = (W / 2) / np.tan(np.radians(hfov) / 2); out = []
    for x, y in pts:
        d = np.array([x - W / 2 + 0.5, -(y - H / 2 + 0.5), f]); d /= np.linalg.norm(d)
        p = np.radians(pitch); dy = d[1] * np.cos(p) + d[2] * np.sin(p); dz = -d[1] * np.sin(p) + d[2] * np.cos(p)
        lon = np.degrees(np.arctan2(d[0], dz)) + yaw; lat = np.degrees(np.arcsin(dy))
        out.append([(lon % 360) / 360 * pw, (90 - lat) / 180 * ph])
    return np.array(out, np.float32)
win = to_pano([(2082, 923), (2328, 856), (2340, 938), (2088, 998)])
x0, y0 = np.floor(win.min(0)).astype(int) - 60; x1, y1 = np.ceil(win.max(0)).astype(int) + 140
sub = P[y0:y1, x0:x1].copy()
m = np.zeros(sub.shape[:2], np.float32); cv2.fillPoly(m, [np.round(win - [x0, y0]).astype(np.int32)], 1.0, cv2.LINE_AA)
m = cv2.erode(m, np.ones((5, 5), np.uint8))
lum = cv2.GaussianBlur(sub.mean(-1), (0, 0), 3)
glass = cv2.GaussianBlur(m * np.clip((0.2 - lum) / 0.07, 0, 1), (0, 0), 1.5)   # the frames (lighter) stay as they are
yy = np.linspace(0, 1, sub.shape[0])[:, None]
# a room lit by screens behind a half-closed blind: warm ceiling light falling off downward, a blue screen glow low down
warm = np.array([0.34, 0.55, 0.78], np.float32); cool = np.array([0.62, 0.42, 0.30], np.float32)   # BGR
inside = warm[None, None] * (1 - yy[..., None]) + cool[None, None] * yy[..., None]
slat = 0.9 + 0.1 * np.sin(np.arange(sub.shape[0]) / 3.2)[:, None, None]
sub = sub * (1 - glass[..., None]) + (inside * slat + sub * 0.25) * glass[..., None]
spill = cv2.GaussianBlur(m, (0, 0), 26) * 0.06                                        # a faint spill on the wall round it
sub = sub + spill[..., None] * np.array([0.66, 0.5, 0.42], np.float32)
P[y0:y1, x0:x1] = sub
P8 = np.clip(P * 255, 0, 255).astype(np.uint8)
N = 240
def frame(i):
    t = i / (N - 1); e = t * t * (3 - 2 * t)
    return view(P8, 194 + 10 * e, 26 - 7 * e, 100 - 10 * e, 2560, 1440)
if __name__ == '__main__':
    out = sys.argv[1]
    if out.endswith('.jpg'):
        cv2.imwrite(out, frame(int(sys.argv[2]) if len(sys.argv) > 2 else 0), [cv2.IMWRITE_JPEG_QUALITY, 92]); sys.exit()
    import subprocess
    pr = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '2560x1440', '-r', '30', '-i', '-',
                           '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for i in range(N): pr.stdin.write(frame(i).tobytes())
    pr.stdin.close(); pr.wait(); print('wrote', out)
