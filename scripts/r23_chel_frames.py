"""Shot 29, round 23: the real Chelyabinsk fireball (dashcam, Aleksandr Ivanov, 15 Feb 2013, CC BY 3.0, Wikimedia Commons)
opens the shot. Frames 660..840 of the clip (the crossing, the flash peaking at clip frame 737, then the camera's
exposure dropping on the fragments burning out and the trail left behind; round 24 runs the archive through them) are
cleaned of the dashcam's burned-in text (counter and timestamp, top right and bottom right) by inpainting, and written
as public/assets/ph/chel/c_000..180.jpg (c_k = clip frame 660 + k).

usage: ffmpeg -i chel.ogv -vf "select=between(n\\,660\\,840)" -vsync 0 -start_number 660 <raw>/r_%04d.png
       python3 -I scripts/r23_chel_frames.py <raw dir>
"""
import os, sys, numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw = sys.argv[1]
out = os.path.join(ROOT, 'public/assets/ph/chel'); os.makedirs(out, exist_ok=True)
BOXES = [(918, 56, 1204, 106), (888, 596, 1208, 678)]
for k in range(181):
    im = cv2.imread(os.path.join(raw, f'r_{660 + k:04d}.png'))
    m = np.zeros(im.shape[:2], np.uint8)
    for x0, y0, x1, y1 in BOXES: m[y0:y1, x0:x1] = 255
    fill = cv2.inpaint(im, m, 9, cv2.INPAINT_TELEA)
    # soften the filled patch (inpaint streaks), feathered into the frame
    soft = cv2.GaussianBlur(fill, (0, 0), 4)
    fm = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 5)[..., None]
    res = fill * (1 - 0.7 * fm) + soft * (0.7 * fm)
    cv2.imwrite(os.path.join(out, f'c_{k:03d}.jpg'), np.clip(res, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
print('ok')
