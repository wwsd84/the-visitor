"""32 (round 24): the storm outside the broken window, from 31's real haboob footage (public/assets/ph/haboob2/u_*: the
dust wall boiling overhead, the last of the sky beyond it). The source is handheld; through a window it must not shake, so every
frame is aligned to the first (phase correlation on the blurred frame, translation only) and cropped to the steady
middle. Writes public/assets/ph/haboob2s/u_000..046.jpg (gitignored with the rest of public/assets).

python3 -I scripts/r24_storm_stab.py
"""
import os, numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, 'public/assets/ph/haboob2'); out = os.path.join(ROOT, 'public/assets/ph/haboob2s'); os.makedirs(out, exist_ok=True)
N = 47
fr = [cv2.imread(os.path.join(src, f'u_{i:03d}.jpg')) for i in range(N)]
g = [cv2.GaussianBlur(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 3) for f in fr]
win = cv2.createHanningWindow(g[0].shape[::-1], cv2.CV_32F)
acc = np.zeros(2); shifts = [acc.copy()]
for i in range(1, N):
    (dx, dy), _ = cv2.phaseCorrelate(g[i - 1], g[i], win)   # frame to frame 
    acc = acc + (dx, dy); shifts.append(acc.copy())
shifts = np.array(shifts)
H, W = fr[0].shape[:2]; m = 70
for i, f in enumerate(fr):
    M = np.float32([[1, 0, -shifts[i, 0]], [0, 1, -shifts[i, 1]]])
    st = cv2.warpAffine(f, M, (W, H), borderMode=cv2.BORDER_REFLECT)[m:H - m, m:W - m]
    cv2.imwrite(os.path.join(out, f'u_{i:03d}.jpg'), cv2.resize(st, (W, H), interpolation=cv2.INTER_CUBIC), [cv2.IMWRITE_JPEG_QUALITY, 92])
print('ok', np.round(shifts, 1).tolist())
