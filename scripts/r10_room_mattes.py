"""Round 10: mattes for the room plate (public/assets/ph/plates/room.jpg) used by the light pass in src/v2/WindowLight.tsx.
Writes room_curtains.png (640x360): R = curtain coverage (the dark cloth), G = the glazed panes (bright glass)."""
import numpy as np
from PIL import Image, ImageFilter
src = 'public/assets/ph/plates/room.jpg'
im = np.asarray(Image.open(src).convert('RGB').resize((1280, 720), Image.LANCZOS)).astype(np.float32) / 255
r, g, b = im[..., 0], im[..., 1], im[..., 2]
lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
cur = ((lum < 0.36) & (b >= r - 0.01)).astype(np.float32)
glass = (lum > 0.86).astype(np.float32)
H, W = lum.shape; xx = np.arange(W)[None, :].repeat(H, 0)
glass[:, : int(W * 0.5)] = 0; glass[:, int(W * 0.79):] = 0   # the door's glazing only
out = np.zeros((H, W, 3), np.uint8)
c = Image.fromarray((cur * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
gl = Image.fromarray((glass * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5))
out[..., 0] = np.asarray(c); out[..., 1] = np.asarray(gl)
Image.fromarray(out).resize((640, 360), Image.BILINEAR).save('public/assets/ph/plates/room_mattes.png')
print('ok', cur.mean(), glass.mean())
