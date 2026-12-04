"""Round 10, shot 32: the room plate split so the curtains can move in the draft.
room_curtains.png: the two curtains cut out (RGBA, 1920x1080); room_clean.jpg: the plate with the curtains painted out
(OpenCV inpainting) for what shows behind them when they sway."""
import cv2, numpy as np
im = cv2.imread('public/assets/ph/plates/room.jpg')
im = cv2.resize(im, (1920, 1080), interpolation=cv2.INTER_AREA)
m = cv2.imread('public/assets/ph/plates/room_mattes.png')[..., 2]  # red channel (BGR)
m = cv2.resize(m, (1920, 1080), interpolation=cv2.INTER_LINEAR)
m = (m > 110).astype(np.uint8) * 255
m[:60, :1000] = np.where(m[:60, :1000] > 0, 0, 0)  # the AC unit's edge, not cloth
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
soft = cv2.GaussianBlur(m, (0, 0), 1.6)
rgba = np.dstack([im, soft])
cv2.imwrite('public/assets/ph/plates/room_curtains.png', rgba)
hole = cv2.dilate(m, np.ones((15, 15), np.uint8))
small = cv2.resize(im, (960, 540)); hs = cv2.resize(hole, (960, 540))
clean = cv2.inpaint(small, hs, 9, cv2.INPAINT_TELEA)
clean = cv2.resize(clean, (1920, 1080), interpolation=cv2.INTER_CUBIC)
out = np.where(hole[..., None] > 0, clean, im)
out[:, 1000:] = im[:, 1000:]  # only the left curtain moves: the right one stays as photographed
cv2.imwrite('public/assets/ph/plates/room_clean.jpg', out, [cv2.IMWRITE_JPEG_QUALITY, 92])
cv2.imwrite('/tmp/claude-0/room_clean_prev.jpg', cv2.resize(out, (960, 540)))
print('ok')
