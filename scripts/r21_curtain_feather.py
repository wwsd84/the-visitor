"""Round 21, shot 32: feather the curtain mattes so the hems and edges don't read as cut-outs. The colour is bled
outward under the edge first (so the soft edge carries cloth colour, not a halo), then the alpha is softened."""
import cv2, numpy as np
P = 'public/assets/ph/plates/'
for src, dst in [('room_curtains.png', 'room_curtains_f.png'), ('room_curtainR.png', 'room_curtainR_f.png')]:
    im = cv2.imread(P + src, cv2.IMREAD_UNCHANGED).astype(np.float32)
    a = im[..., 3] / 255
    solid = (a > 0.9).astype(np.float32)
    col = im[..., :3] * solid[..., None]
    # bleed colour outward: normalized blur of the solid interior
    num = cv2.GaussianBlur(col, (0, 0), 4); den = cv2.GaussianBlur(solid, (0, 0), 4)[..., None]
    bled = np.where(den > 1e-3, num / np.maximum(den, 1e-3), 0)
    rgb = np.where(solid[..., None] > 0, im[..., :3], bled)
    # soften the matte: erode a hair, then blur (stronger toward the bottom, where the hems are)
    ae = cv2.erode(a, np.ones((3, 3), np.uint8))
    s1 = cv2.GaussianBlur(ae, (0, 0), 1.3); s2 = cv2.GaussianBlur(ae, (0, 0), 2.6)
    yy = np.linspace(0, 1, a.shape[0])[:, None]
    w = np.clip((yy - 0.7) / 0.2, 0, 1)
    af = s1 * (1 - w) + s2 * w
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(af * 255, 0, 255)]).astype(np.uint8)
    cv2.imwrite(P + dst, out)
    print(dst)
