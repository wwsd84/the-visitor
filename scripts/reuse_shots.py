#!/usr/bin/env python3
"""Copy previously rendered shots whose picture is unchanged (same scene, duration, and shot-relative
cards and countdown) into out/full under their new names, so render_full.sh only renders what changed.
Usage: reuse_shots.py OLD_TIMELINE.ts OLD_SHOT_DIR"""
import json, re, sys, shutil, os
def load(p):
    t = open(p).read()
    g = lambda k: json.loads(re.search(k + r'[^=]*= (\[.*?\]);\n', t).group(1))
    shots = g('SHOTS'); clock = g('CLOCK'); cards = g('CARDS') if 'CARDS' in t else []
    return shots, clock, cards
def sig(shot, clock, cards):
    a, b = shot['from'], shot['from'] + shot['dur']
    active = [c for c in clock if c['from'] <= a]
    ck = [(active[-1]['value'], active[-1].get('sub'), active[-1].get('tone'))] if active else []
    ck += [(c['value'], c.get('sub'), c.get('tone'), c['from'] - a) for c in clock if a < c['from'] < b]
    cd = [json.dumps({**c, 'from': c['from'] - a, 'to': c['to'] - a}, sort_keys=True) for c in cards if c['from'] < b and c['to'] > a]
    return json.dumps([shot['id'], shot['dur'], ck, sorted(cd)])
old = load(sys.argv[1]); new = load('src/full/timeline.ts'); src = sys.argv[2]
oldsig = {}
for i, s in enumerate(old[0]): oldsig[sig(s, old[1], old[2])] = f"{src}/{i:02d}_{s['id']}.mp4"
os.makedirs('out/full', exist_ok=True)
reused = 0
for i, s in enumerate(new[0]):
    k = sig(s, new[1], new[2]); dst = f"out/full/{i:02d}_{s['id']}.mp4"
    if k in oldsig and os.path.exists(oldsig[k]) and not os.path.exists(dst):
        shutil.copy(oldsig[k], dst); reused += 1; print('reuse', dst)
print('reused', reused, 'of', len(new[0]))
