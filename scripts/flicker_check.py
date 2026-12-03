#!/usr/bin/env python3
"""Find single-frame flashes in rendered shots: a frame whose count of saturated pixels (or mean luma) jumps far
above both neighbours. Catches NaN pixels that bloom spreads into a blob for one frame.
    python3 scripts/flicker_check.py out/v2_hi/03_trajectory.mp4 [...]"""
import subprocess, sys
import numpy as np
W, H = 480, 270
for path in sys.argv[1:]:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
    hits = []
    prev = None
    sat = np.empty(len(fr)); luma = np.empty(len(fr))
    for i, f in enumerate(fr):
        f = f.astype(np.int16)
        sat[i] = ((f.max(-1) > 235) & ((f.max(-1) - f.min(-1)) > 60)).sum()  # bright and saturated
        luma[i] = f.mean()
    for i in range(1, len(fr) - 1):
        nb = max(sat[i - 1], sat[i + 1])
        if sat[i] > nb * 2.5 + 25: hits.append((i, 'sat', int(sat[i]), int(nb)))
        nl = max(luma[i - 1], luma[i + 1])
        if luma[i] > nl + 6: hits.append((i, 'luma', round(luma[i], 1), round(nl, 1)))
    print(path.split('/')[-1], len(fr), 'frames;', 'OK' if not hits else hits)
