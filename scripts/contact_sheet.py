#!/usr/bin/env python3
"""Contact sheets for review: 4 frames per shot (8%, 35%, 62%, 92%), 6 shots per sheet, labelled.
    python3 scripts/contact_sheet.py <render dir with ranges.txt> <out dir>
Writes <out dir>/sheetNN.jpg (1920x1620), tiles in <out dir>/f/ and 1920-wide frames in <out dir>/full/. Reads only existing renders."""
import os, subprocess, sys

D, OUT = sys.argv[1], sys.argv[2]
os.makedirs(f'{OUT}/f', exist_ok=True); os.makedirs(f'{OUT}/full', exist_ok=True)
shots = [l.split()[0] for l in open(f'{D}/ranges.txt')]
shots = [s for s in shots if os.path.exists(f'{D}/{s}.mp4')]
FR = [0.08, 0.35, 0.62, 0.92]
for s in shots:
    p = f'{D}/{s}.mp4'
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
    for i, fr in enumerate(FR):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{dur * fr:.2f}', '-i', p, '-frames:v', '1', '-filter_complex',
                        f"split[a][b];[a]scale=480:270,drawtext=text='{s} {i}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6[s];[b]scale=1920:-2[l]",
                        '-map', '[s]', f'{OUT}/f/{s}_{i}.jpg', '-map', '[l]', '-frames:v', '1', '-q:v', '3', f'{OUT}/full/{s}_{i}.jpg'], check=True)
n = 6
for k in range(0, len(shots), n):
    grp = shots[k:k + n]; ins = []
    for s in grp:
        for i in range(4): ins += ['-i', f'{OUT}/f/{s}_{i}.jpg']
    m = len(grp) * 4
    layout = '|'.join(f'{(j % 4) * 480}_{(j // 4) * 270}' for j in range(m))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', f'xstack=inputs={m}:layout={layout}', '-q:v', '3', f'{OUT}/sheet{k // n:02d}.jpg'], check=True)
print(len(shots), 'shots')
