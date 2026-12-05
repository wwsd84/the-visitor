"""Shot 32, round 22: the aftermath plate, framed exactly as shot 29's room (room.jpg), for a hard before/after cut.

room_after.jpg (r18) painted out the left curtain so a canvas could whip it into the room. The whipped curtain read as a
warping triangle, so round 22 puts the plate's own curtain back, still, hanging. The original room is restored over the
painted band; the aftermath's glass on the floor and the cracks in the wall stay.

usage: python3 -I scripts/r22_room_after_plate.py
"""
import os, numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'public/assets/ph/plates')
after = cv2.imread(os.path.join(P, 'room_after.jpg')).astype(np.float32)
room = cv2.resize(cv2.imread(os.path.join(P, 'room.jpg')), (1920, 1080), interpolation=cv2.INTER_AREA).astype(np.float32)
d = np.abs(after - room).mean(2)
m = (d > 10).astype(np.float32)
box = np.zeros_like(m); box[:, 520:955] = 1
m = cv2.dilate(m * box, np.ones((9, 9), np.uint8), iterations=3)
m = cv2.GaussianBlur(m, (0, 0), 6)[..., None]
out = room * m + after * (1 - m)
cv2.imwrite(os.path.join(P, 'room_after2.jpg'), np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
print('ok')
