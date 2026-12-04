import sys, numpy as np, torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation
mid = 'depth-anything/Depth-Anything-V2-Small-hf'
proc = AutoImageProcessor.from_pretrained(mid); model = AutoModelForDepthEstimation.from_pretrained(mid).eval()
for src, out in zip(sys.argv[1::2], sys.argv[2::2]):
    im = Image.open(src).convert('RGB')
    acc = None
    for size in (518, 910):  # two scales averaged: global layout + finer edges
        inp = proc(images=im, return_tensors='pt', size={'height': size, 'width': int(size * im.width / im.height) // 14 * 14})
        with torch.no_grad(): d = model(**inp).predicted_depth[None]
        d = torch.nn.functional.interpolate(d, size=(im.height, im.width), mode='bicubic', align_corners=False)[0, 0].numpy()
        d = (d - d.min()) / (d.max() - d.min()); acc = d if acc is None else acc + d
    disp = acc / 2  # relative inverse depth: 1 near, 0 far
    np.save(out, disp.astype(np.float32))
    Image.fromarray((disp * 255).astype(np.uint8)).save(out.replace('.npy', '.png'))
    print('ok', out, disp.shape)
