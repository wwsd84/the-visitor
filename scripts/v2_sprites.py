#!/usr/bin/env python3
"""Round 29f: cut the scale chart's rendered scans (DevSprites stills, FMT=png) to their bounding boxes.
Usage: v2_sprites.py <stills dir>  ->  public/assets/v2/sprites/<id>.png and src/v2/sprites.json ({id: [w_px, h_px]})."""
import json, os, re, sys
from PIL import Image
src = sys.argv[1]
ids = re.findall(r"id: '(\w+)'", open('src/v2/Dev29f.tsx').read().split('export const SPRITES')[1].split('];')[0])
os.makedirs('public/assets/v2/sprites', exist_ok=True)
out = {}
for k, i in enumerate(ids):
    im = Image.open(f'{src}/{k}.png').convert('RGBA')
    a = im.split()[3].point(lambda v: 255 if v > 8 else 0)
    box = a.getbbox(); assert box, i
    c = im.crop(box); c.save(f'public/assets/v2/sprites/{i}.png', optimize=True)
    out[i] = list(c.size); print(i, box, c.size)
json.dump(out, open('src/v2/sprites.json', 'w'))
