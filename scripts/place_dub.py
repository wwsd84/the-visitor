#!/usr/bin/env python3
"""Lay a dub language's lines on the film timeline at the English lines' positions.
Each line gets the time until the next line starts (minus a breath); longer lines are sped up (atempo, max 1.3x)
and, if still long, started a little earlier into the preceding gap. Output: a full-length mono WAV.
Usage: place_dub.py LANG out.wav"""
import json, re, subprocess, sys
lang, out = sys.argv[1], sys.argv[2]
FPS = 30
DUR = int(re.search(r'DURATION = (\d+)', open('src/full/timeline.ts').read()).group(1)) / FPS
place = json.load(open('story/narration_placement.json'))
SHOTS = json.loads(re.search(r'SHOTS = (\[.*?\]);', open('src/full/timeline.ts').read()).group(1))
def shot_start(t):
    st = 0.0
    for sh in SHOTS:
        if sh['from'] / FPS <= t + 1e-6: st = sh['from'] / FPS
    return st
segs = json.load(open(f'audio/dub/{lang}_0.json')) + json.load(open(f'audio/dub/{lang}_1.json'))
assert len(segs) == len(place) == 49
filters, labels, report, cues = [], [], [], []
prev_end = 0.0
MAXT = 1.15
for k, p in enumerate(place):
    s = segs[k]; take = f'{lang}_{0 if k < 25 else 1}'
    d = s['t1'] - s['t0'] + 0.12
    nxt = place[k + 1]['at'] if k + 1 < len(place) else DUR - 2
    want = p['at']
    # 1) start a little earlier into the silence before it (never on top of the previous line)
    start = max(want, prev_end + 0.3)
    need = start + d - (nxt - 0.25)
    if need > 0: start = max(prev_end + 0.3, shot_start(want) + 0.35, start - min(need, 1.2))
    # 2) speed up a little
    slot = (nxt - 0.25) - start
    tempo = min(MAXT, max(1.0, d / max(slot, 0.1)))
    dd = d / tempo
    prev_end = start + dd  # 3) if still long, the next line simply starts after this one ends
    cues.append((start, start + dd, json.load(open(f'story/dub/{lang}.json'))[k]))
    report.append((k, round(d, 2), round(slot, 2), round(tempo, 2), round(start - want, 2), round(prev_end - (nxt - 0.25), 2)))
    ms = int(start * 1000)
    idx = 0 if k < 25 else 1
    filters.append(f"[{idx}:a]atrim=start={max(0, s['t0'] - 0.04)}:end={s['t1'] + 0.08},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={max(0, d - 0.06)}:d=0.06"
                   + (f",atempo={tempo:.3f}" if tempo > 1.001 else '') + f",adelay={ms}|{ms}[l{k}]")
    labels.append(f'[l{k}]')
g = ';'.join(filters) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0,apad=whole_dur={DUR}[o]"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'audio/dub/{lang}_0.mp3', '-i', f'audio/dub/{lang}_1.mp3', '-filter_complex', g, '-map', '[o]', '-t', str(DUR), '-ac', '1', '-ar', '48000', out], check=True)
sped = [r for r in report if r[3] > 1.0]; shifted = [r for r in report if r[4] < 0]; over = [r for r in report if r[5] > 0.05]
print(lang, 'sped up', len(sped), 'max tempo', max([r[3] for r in report]), '| started early', len(shifted), '| pushes next line later by', [(r[0], r[5]) for r in over])

def ts(x):
    ms = round(x * 1000); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); sec, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{sec:02d},{ms:03d}'
with open(f'story/The_Visitor.{lang}.srt', 'w') as fh:
    for i, (a, b, t) in enumerate(cues, 1): fh.write(f"{i}\n{ts(a)} --> {ts(b + 0.3)}\n{t}\n\n")

subprocess.run(['python3', 'scripts/reflow_srt.py', f'story/The_Visitor.{lang}.srt'], check=True, stdout=subprocess.DEVNULL)
