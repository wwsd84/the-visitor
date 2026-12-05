"""Round 21, shot 32: horizontally tileable sheets of blowing dust (billowing fbm with streaks along the wind), for
the view through the window: a light one (sunlit dust) and a dark one (thick brown dust)."""
import cv2, numpy as np
P = 'public/assets/ph/plates/'
W, H = 2400, 700
rs = np.random.RandomState(7)
def octave(cw, ch):
    g = rs.rand(ch, cw).astype(np.float32)
    t = np.concatenate([g, g, g], 1)
    big = cv2.resize(t, (W * 3, H), interpolation=cv2.INTER_CUBIC)
    return big[:, W:2 * W]
def fbm(seed_shift, stretch):
    n = np.zeros((H, W), np.float32); amp = 1; tot = 0
    for cw, ch in [(6, 3), (12, 5), (24, 9), (48, 16), (96, 30), (192, 56)]:
        n += amp * octave(int(cw * stretch), ch); tot += amp; amp *= 0.55
    return n / tot
yy = np.linspace(0, 1, H)[:, None]
band = np.sin(np.pi * yy) ** 2
for name, col, gain, seed in [('dust_sheet_l.png', (236, 208, 166), 1.0, 1), ('dust_sheet_d.png', (122, 92, 64), 1.15, 2)]:
    rs = np.random.RandomState(seed * 11)
    n = fbm(seed, 1.0)
    streak = cv2.GaussianBlur(fbm(seed + 5, 3.0), (0, 0), sigmaX=18, sigmaY=1.5)   # long streaks along the wind
    v = 0.65 * n + 0.35 * streak
    v = (v - v.mean()) / (v.std() + 1e-6)
    a = np.clip(0.5 + 0.45 * v * gain, 0, 1) ** 1.6 * band
    shade = np.clip(0.85 + 0.25 * (n - n.mean()) / (n.std() + 1e-6) * 0.5, 0.6, 1.2)
    rgb = np.clip(np.array(col, np.float32)[None, None, ::-1] * shade[..., None], 0, 255)
    cv2.imwrite(P + name, np.dstack([rgb, a * 255]).astype(np.uint8))
    print(name, float(a.mean()))
