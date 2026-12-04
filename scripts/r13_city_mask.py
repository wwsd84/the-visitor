"""Round 13, shot 26: the towers' mask on the dark city plate (public/assets/ph/plates/city2_dark.jpg), so the shot can
sink the facades toward black under the windows while the sky keeps its dawn colour. Writes city2_bldg.png (alpha)."""
import numpy as np, cv2
P = 'public/assets/ph/plates/'
im = cv2.imread(P + 'city2_dark.jpg').astype(np.float32) / 255
H, W = im.shape[:2]
b, g, r = im[..., 0], im[..., 1], im[..., 2]
L = 0.114 * b + 0.587 * g + 0.299 * r
m = ((r > b * 1.02) & (L > 0.16)).astype(np.uint8)
m[:, : int(W * 0.28)] = 0                                   # the pink horizon and the hills left of the first tower
m[: int(H * 0.36), : int(W * 0.302)] = 0                     # (the horizon's pink band sits right against the tower)
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
# fill holes (windows, balconies) inside each tower
ff = m.copy(); mask = np.zeros((H + 2, W + 2), np.uint8); cv2.floodFill(ff, mask, (5, 5), 1)
m = m | (1 - ff)
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2)
cv2.imwrite(P + 'city2_bldg.png', np.dstack([np.zeros((H, W, 3), np.uint8), (a * 255).astype(np.uint8)]))
print('ok', a.mean())
