#!/usr/bin/env python3
"""Build the full film's timeline from the aligned narration: shots, captions, countdown, callouts."""
import json
FPS = 30
seg = json.load(open('story/narration_segments.json'))
for x in seg: x['src'] = 'old'
_new = json.load(open('story/narration_new_segments.json'))
for x in _new: x['src'] = 'new'
seg += _new  # new lines are indices 35..48
N = lambda k: 35 + k
# (scene, lines, lead s, tail s, min s, clock)
SHOTS = [
  ('flash', [], 0, 0, 3.0, None),
  ('eyeMoved', [0, 1], 1.0, 1.2, 9, ('TONIGHT', '', 'rewind')),
  ('lookup', [2], 2.0, 1.5, 6, None),
  ('eyeRing', [3, N(0)], 0.8, 3.0, 10, None),
  ('title', [], 0, 0, 4.5, ('', '', None)),
  ('galaxy', [4], 1.2, 1.0, 0, None),
  ('hubble', [N(1), N(2)], 0.8, 1.5, 0, None),
  ('galaxyMany', [5], 0.6, 2.0, 0, None),
  ('reveal', [6], 1.0, 1.2, 0, None),
  ('city', [N(3), 7], 1.0, 4.0, 0, None),
  ('spaghetti', [8, 9], 0.8, 4.0, 0, None),
  ('eyeLine', [10, N(4)], 1.0, 1.5, 0, ('−38 YEARS', 'UNTIL CLOSEST APPROACH', None)),
  ('path', [11, 12], 1.5, 1.5, 0, ('−30 YEARS', 'UNTIL CLOSEST APPROACH', None)),
  ('observatory', [N(5), N(6)], 1.0, 2.5, 0, None),
  ('comets', [13], 1.0, 3.0, 0, ('−12 YEARS', 'UNTIL CLOSEST APPROACH', None)),
  ('newLight', [N(7), 14, 15], 1.0, 2.5, 0, None),
  ('system', [16, N(8)], 1.0, 2.0, 0, ('−1 YEAR', 'UNTIL CLOSEST APPROACH', None)),
  ('neptune', [17], 0.8, 1.5, 0, ('−9 MONTHS', 'UNTIL CLOSEST APPROACH', None)),
  ('saturn', [18], 1.0, 2.5, 0, ('−5 MONTHS', 'UNTIL CLOSEST APPROACH', None)),
  ('jupiter', [19, N(9)], 1.0, 2.0, 0, ('−2 MONTHS', 'UNTIL CLOSEST APPROACH', None)),
  ('earthVisitor', [20], 1.0, 1.5, 0, ('−7 DAYS', 'UNTIL CLOSEST APPROACH', 'warn')),
  ('earthNight', [21], 0.8, 1.0, 0, None),
  ('coast', [N(10)], 1.0, 2.5, 0, None),
  ('crust', [22], 1.0, 2.0, 0, ('−1 DAY', 'UNTIL CLOSEST APPROACH', 'warn')),
  ('skyBends', [23], 1.5, 5.0, 0, ('0', 'CLOSEST APPROACH', 'warn')),
  ('rooftops', [N(11)], 1.0, 3.0, 0, None),
  ('moonOrbit', [24], 1.0, 2.0, 0, None),
  ('earthOrbit', [25], 1.0, 2.0, 0, None),
  ('recede', [26], 1.0, 5.0, 0, ('+1 DAY', 'SINCE CLOSEST APPROACH', None)),
  ('earthOrbitAfter', [27], 1.0, 2.0, 0, ('+1 YEAR', 'SINCE CLOSEST APPROACH', None)),
  ('yardComets', [28], 1.0, 2.0, 0, ('+10 YEARS', 'SINCE CLOSEST APPROACH', None)),
  ('moonrise', [29], 1.0, 2.5, 0, None),
  ('final', [30, N(12)], 1.5, 2.0, 0, ('TONIGHT', '', 'rewind')),
  ('pullBack', [31], 1.0, 2.5, 0, None),
  ('lookupEnd', [N(13), 32, 33, 34], 1.0, 4.5, 0, None),
  ('credits', [], 0, 0, 22, ('', '', None)),
]
GAP_MIN = 0.7
t = 0.0
shots, lines, clock, place = [], [], [], []
for scene, ls, lead, tail, mn, ck in SHOTS:
    start = t; cur = start + lead; prev_end = None
    for i in ls:
        s = seg[i]
        if prev_end is not None:
            prev_i = ls[ls.index(i) - 1]
            orig_gap = s['t0'] - seg[prev_i]['t1'] if (prev_i == i - 1 and seg[prev_i]['src'] == s['src']) else 1.0
            cur = prev_end + max(GAP_MIN, min(orig_gap, 1.6))
        dur = s['t1'] - s['t0']
        lines.append({'from': round(cur * FPS), 'to': round((cur + dur + 0.35) * FPS), 'text': s['text']})
        place.append({'line': i, 'at': round(cur, 3), 't0': s['t0'], 't1': s['t1'], 'src': s['src']})
        prev_end = cur + dur
    end = max((prev_end or start) + tail, start + (mn or 7.5))
    shots.append({'id': scene, 'from': round(start * FPS), 'dur': round(end * FPS) - round(start * FPS)})
    if ck is not None:
        clock.append({'from': round(start * FPS), 'value': ck[0], 'sub': ck[1], **({'tone': ck[2]} if ck[2] else {})})
    t = end
total = round(t * FPS)
callouts = []
for s in shots:
    if s['id'] == 'reveal': callouts.append({'from': s['from'] + 20, 'to': s['from'] + 170, 'text': '7 SUNS', 'sub': '40 KM ACROSS'})
# highlight a key phrase per caption: last 2-3 words
def hl(txt):
    w = txt.rstrip('.…').split(' ')
    n = 2 if len(w) > 4 else 1
    return ' '.join(w[:-n]) + ' *' + ' '.join(w[-n:]) + '*' + txt[len(txt.rstrip('.…')):]
import re as _re
def chunks(txt, maxc=72):
    parts = [p for p in _re.split(r'(?<=[.:?!])\s+', txt) if p]
    out = []
    for p in parts:
        while len(p) > maxc:
            cut = p.rfind(', ', 0, maxc)
            cut = cut + 1 if cut > 20 else (p.rfind(' ', 0, maxc))
            out.append(p[:cut].strip()); p = p[cut:].strip()
        out.append(p)
    # merge very short tails into the previous chunk when they fit
    merged = []
    for c in out:
        if merged and len(merged[-1]) + len(c) + 1 <= maxc and (len(c) < 22 or len(merged[-1]) < 22): merged[-1] += ' ' + c
        else: merged.append(c)
    return merged
split_lines = []
for l in lines:
    cs = chunks(l['text']); total_c = sum(len(c) for c in cs); f0 = l['from']; span = l['to'] - l['from']
    acc = 0
    for c in cs:
        a0 = f0 + round(span * acc / total_c); acc += len(c); a1 = f0 + round(span * acc / total_c)
        split_lines.append({'from': a0, 'to': a1 if acc < total_c else l['to'], 'text': c})
lines = split_lines
for l in lines: l['text'] = hl(l['text'])

def cue(sub, end=False):
    for l in lines:
        if sub in l['text'].replace('*', ''):
            return l['to'] if end else l['from']
    raise SystemExit('cue not found: ' + sub)
shot = {s['id']: s for s in shots}
def S(i): return shot[i]['from']
def E(i): return shot[i]['from'] + shot[i]['dur']
cards = [
  {'type': 'hook', 'from': 6, 'to': S('flash') + shot['flash']['dur'] - 2, 'text': 'WHAT WOULD WE SEE FIRST?'},
  {'type': 'chapter', 'from': S('galaxy'), 'to': S('galaxy') + 72, 'num': 'I', 'title': "IT'S REAL"},
  {'type': 'chapter', 'from': S('eyeLine'), 'to': S('eyeLine') + 66, 'num': 'II', 'title': 'SPOTTING IT'},
  {'type': 'chapter', 'from': S('system'), 'to': S('system') + 66, 'num': 'III', 'title': 'ARRIVAL'},
  {'type': 'chapter', 'from': S('skyBends') - 2, 'to': S('skyBends') + 40, 'num': 'IV', 'title': 'CLOSEST APPROACH'},
  {'type': 'chapter', 'from': S('earthOrbitAfter'), 'to': S('earthOrbitAfter') + 66, 'num': 'V', 'title': 'AFTER'},
  {'type': 'chapter', 'from': S('final'), 'to': S('final') + 66, 'num': 'VI', 'title': 'TONIGHT'},
  {'type': 'stat', 'from': E('system') - 200, 'to': E('system') - 8, 'value': '58 KM/S', 'text': 'Earth to the Moon in under two hours'},
  {'type': 'label', 'from': S('lookup') + 10, 'to': E('lookup') - 6, 'text': "HE'S 12", 'sub': 'THE NIGHT IT STARTED'},
  {'type': 'label', 'from': S('newLight') + 10, 'to': E('newLight') - 8, 'text': "HE'S 38", 'sub': 'SAME YARD · SAME PATCH OF SKY'},
  {'type': 'label', 'from': S('rooftops') + 10, 'to': E('rooftops') - 8, 'text': "HE'S 50", 'sub': 'CENTRE ROOF'},
  {'type': 'label', 'from': S('galaxy') + 12, 'to': cue('In 2022') - 4, 'text': 'THE MILKY WAY', 'sub': '~100,000 LIGHT-YEARS ACROSS'},
  {'type': 'file', 'from': cue('In 2022'), 'to': min(cue('lighting', True) + 10, E('galaxy') - 2), 'title': 'OGLE-2011-BLG-0462', 'ref': '[1]',
   'rows': ['FIRST LONE BLACK HOLE {CONFIRMED}', 'SPOTTED 2011 · CONFIRMED {2022}', 'MASS ≈ {7} SOLAR MASSES', 'DISTANCE ≈ 5,000 LIGHT-YEARS', 'COMPANION STAR: {NONE}'],
   'source': 'Source: Sahu et al., Astrophysical Journal, 2022'},
  {'type': 'stat', 'from': cue('hundred million'), 'to': E('galaxyMany') - 4, 'value': '~100,000,000', 'text': 'Estimated black holes in our galaxy', 'ref': '[2]'},
  {'type': 'measure', 'from': cue('Squeeze seven') + 8, 'to': E('reveal') - 2, 'title': 'Event horizon', 'value': '≈ 41 KM',
   'rows': ['MASS ≈ {7} × THE SUN', 'ESCAPE SPEED AT EDGE = {LIGHT}']},
  {'type': 'term', 'from': cue('Astronomers call it'), 'to': E('spaghetti') - 4, 'title': 'Spaghettification', 'kind': 'noun',
   'body': 'Stretching of an object into a long, thin strand by the difference in gravity across it.', 'side': 'right'},
  {'type': 'graph', 'from': cue('For years') + 10, 'to': E('eyeLine') - 4},
  {'type': 'quote', 'from': S('hubble') + 14, 'to': S('hubble') + int(shot['hubble']['dur'] * 0.27), 'ref': '[1]',
   'text': 'We report the first unambiguous detection and mass measurement of an isolated stellar-mass black hole.',
   'who': 'KAILASH C. SAHU ET AL.', 'cite': 'THE ASTROPHYSICAL JOURNAL, 2022'},
  {'type': 'label', 'from': S('hubble') + int(shot['hubble']['dur'] * 0.3), 'to': E('hubble') - 10, 'text': 'HUBBLE SPACE TELESCOPE', 'sub': 'OGLE-2011-BLG-0462 · 2011–2017'},
  {'type': 'file', 'from': cue('The numbers come back'), 'to': E('observatory') - 4, 'title': 'THE VISITOR · ORBIT SOLUTION',
   'rows': ['MASS ≈ {7} SOLAR MASSES', 'SPEED ≈ {58} KM PER SECOND', 'PATH: THROUGH THE {INNER SOLAR SYSTEM}', 'CAN IT BE STOPPED: {NO}']},
  {'type': 'label', 'from': S('coast') + 12, 'to': E('coast') - 10, 'text': 'A COASTAL TOWN', 'sub': 'SIX DAYS BEFORE CLOSEST APPROACH'},
  {'type': 'label', 'from': S('path') + 10, 'to': S('path') + 130, 'text': 'THE SOLAR SYSTEM', 'sub': 'VIEWED FROM ABOVE'},
  {'type': 'label', 'from': S('comets') + 14, 'to': cue('The visitor goes') - 4, 'text': 'THE OORT CLOUD', 'sub': 'TRILLIONS OF ICY COMETS, FAR BEYOND NEPTUNE'},
  {'type': 'label', 'from': S('neptune') + 12, 'to': E('neptune') - 10, 'text': 'NEPTUNE', 'sub': '4.5 BILLION KM FROM THE SUN'},
  {'type': 'label', 'from': S('saturn') + 12, 'to': E('saturn') - 10, 'text': 'SATURN', 'sub': 'RINGS 280,000 KM ACROSS'},
  {'type': 'label', 'from': S('jupiter') + 12, 'to': E('jupiter') - 10, 'text': 'JUPITER', 'sub': 'AND THE ASTEROID BELT'},
  {'type': 'label', 'from': S('earthVisitor') + 12, 'to': E('earthVisitor') - 10, 'text': 'EARTH AND MOON', 'sub': 'THE VISITOR, UPPER RIGHT'},
  {'type': 'label', 'from': S('moonOrbit') + 12, 'to': E('moonOrbit') - 10, 'text': "THE MOON'S ORBIT"},
  {'type': 'label', 'from': S('earthOrbit') + 12, 'to': E('earthOrbit') - 10, 'text': "EARTH'S ORBIT", 'sub': 'AROUND THE SUN'},
  {'type': 'label', 'from': S('earthOrbitAfter') + 12, 'to': E('earthOrbitAfter') - 10, 'text': "EARTH'S NEW ORBIT"},
  {'type': 'file', 'from': cue('The nearest black hole'), 'to': E('final') - 4, 'title': 'GAIA BH1', 'ref': '[3]',
   'rows': ['NEAREST KNOWN BLACK HOLE', 'FOUND {2022}', 'DISTANCE ≈ {1,560} LIGHT-YEARS', 'MASS ≈ 10 SOLAR MASSES', 'ITS LIGHT LEFT AROUND {466 AD}'],
   'source': 'Source: El-Badry et al., MNRAS, 2023',
   'image': 'assets/evidence/gaia_bh1.jpg', 'imageCredit': 'Artist\'s concept · International Gemini Observatory/NOIRLab/NSF/AURA/J. da Silva/Spaceengine/M. Zamani'},
]
# Subtitles ship as a separate track (no burned-in captions).
def ts(fr):
    ms = round(fr / FPS * 1000); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); sec, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{sec:02d},{ms:03d}'
with open('story/The_Visitor.en.srt', 'w') as fh:
    for i, l in enumerate(lines, 1):
        fh.write(f"{i}\n{ts(l['from'])} --> {ts(l['to'])}\n{l['text'].replace('*', '').strip()}\n\n")
open('src/full/timeline.ts', 'w').write(
  '// Generated by scripts/build_timeline.py. Do not edit by hand.\n'
  f'export const FPS = {FPS};\nexport const DURATION = {total};\n'
  f'export const SHOTS = {json.dumps(shots)};\n'
  f'export const LINES: {{ from: number; to: number; text: string }}[] = {json.dumps(lines, ensure_ascii=False)};\n'
  f"export const CLOCK: {{ from: number; value: string; sub: string; tone?: 'warn' | 'rewind' }}[] = {json.dumps(clock, ensure_ascii=False)};\n"
  f'export const CALLOUTS: {{ from: number; to: number; text: string; sub?: string }}[] = [];\n'
  f"import type {{ Card }} from '../ui/DocOverlay';\nexport const CARDS: Card[] = {json.dumps(cards, ensure_ascii=False)};\n")
json.dump(place, open('story/narration_placement.json', 'w'), indent=1)
print('shots', len(shots), 'total', round(t, 1), 's =', f'{int(t//60)}:{int(t%60):02d}')
for s in shots: print(f"  {s['id']:16s} {s['from']/FPS:6.1f}s  {s['dur']/FPS:5.1f}s")

import subprocess as _sp; _sp.run(['python3', 'scripts/reflow_srt.py', 'story/The_Visitor.en.srt'], check=True, stdout=_sp.DEVNULL)
