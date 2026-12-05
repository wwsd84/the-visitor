"""Round 20, shot 32: the room's light map (multiplied over the room, the window itself left untouched).
The only light in the room is the dusty day through the broken door: bright at the opening, a wedge of light
down to the floor on the left where the shafts land, the corners and the wall by the outlet strip in deep shadow."""
import cv2, numpy as np
P = 'public/assets/ph/plates/'
H, W = 1080, 1920
panes = cv2.imread(P + 'room_panes.png', cv2.IMREAD_UNCHANGED)[..., 3].astype(np.float32) / 255
# the window: the glass plus its frame (dilated), kept at full brightness
win = cv2.dilate((panes > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71))).astype(np.float32)
win = cv2.GaussianBlur(win, (0, 0), 10)
glow = cv2.GaussianBlur(panes, (0, 0), 260); glow /= glow.max()
near = cv2.GaussianBlur(panes, (0, 0), 90); near /= near.max()
SHAFT = np.array([[980, 110], [1490, 110], [1480, 900], [1180, 1080], [330, 1080], [700, 620]], np.int32)
sh = np.zeros((H, W), np.float32); cv2.fillPoly(sh, [SHAFT], 1.0); sh = cv2.GaussianBlur(sh, (0, 0), 70)
pool = np.zeros((H, W), np.float32); cv2.ellipse(pool, (780, 1035), (430, 90), -4, 0, 360, 1.0, -1); pool = cv2.GaussianBlur(pool, (0, 0), 45)
L = 0.2 + 0.5 * glow + 0.3 * near + 0.22 * sh + 0.35 * pool
L = np.clip(L, 0, 1)
L = np.maximum(L, win)
rgb = np.stack([L * (1 - 0.38 * (1 - L)), L * (1 - 0.16 * (1 - L)), L], -1)     # BGR: shadows go warm brown, the window stays white
cv2.imwrite(P + 'room_light.png', np.clip(rgb * 255, 0, 255).astype(np.uint8))
print('light', float(L.min()), float(L.mean()))
