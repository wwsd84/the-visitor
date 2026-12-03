#!/usr/bin/env python3
"""Contact sheets from fresh preview stills instead of rendered shots, in the same layout as contact_sheet.py,
so a cold review can run while the final render is still going.
    python3 scripts/preview_sheet.py <ranges.txt> <out dir> [scale]
Renders 4 stills per shot (8 %, 35 %, 62 %, 92 %) with scripts/stills.mjs (COMP=SixHours), then writes
<out dir>/sheetNN.jpg, tiles in <out dir>/f/ and 1920-wide frames in <out dir>/full/."""
import os, subprocess, sys

R, OUT = sys.argv[1], sys.argv[2]
scale = sys.argv[3] if len(sys.argv) > 3 else '1'
os.makedirs(f'{OUT}/f', exist_ok=True); os.makedirs(f'{OUT}/full', exist_ok=True); os.makedirs(f'{OUT}/raw', exist_ok=True)
FR = [0.08, 0.35, 0.62, 0.92]
shots = []
for l in open(R):
    name, a, b = l.split()[:3]; a, b = int(a), int(b)
    shots.append((name, [a + int((b - a) * fr) for fr in FR]))
frames = [str(f) for _, fs in shots for f in fs if not os.path.exists(f'{OUT}/raw/{f}.jpg')]
if frames:
    subprocess.run(['node', 'scripts/stills.mjs', f'{OUT}/raw', scale, *frames], check=True, env={**os.environ, 'COMP': os.environ.get('COMP', 'SixHours')})
for s, fs in shots:
    for i, f in enumerate(fs):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{OUT}/raw/{f}.jpg', '-filter_complex',
                        f"split[a][b];[a]scale=480:270,drawtext=text='{s} {i}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6[s];[b]scale=1920:-2[l]",
                        '-map', '[s]', f'{OUT}/f/{s}_{i}.jpg', '-map', '[l]', '-frames:v', '1', '-q:v', '3', f'{OUT}/full/{s}_{i}.jpg'], check=True)
n = 6
names = [s for s, _ in shots]
for k in range(0, len(names), n):
    grp = names[k:k + n]; ins = []
    for s in grp:
        for i in range(4): ins += ['-i', f'{OUT}/f/{s}_{i}.jpg']
    m = len(grp) * 4
    layout = '|'.join(f'{(j % 4) * 480}_{(j // 4) * 270}' for j in range(m))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', f'xstack=inputs={m}:layout={layout}', '-q:v', '3', f'{OUT}/sheet{k // n:02d}.jpg'], check=True)
print(len(names), 'shots')
