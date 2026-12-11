#!/usr/bin/env python3
"""Video 2 (Six Hours): build the timeline from the aligned narration.
Writes src/v2/timeline.ts (shots, caption lines, clock, cards), story/video2-six-hours/placement.json (for the mix)
and story/video2-six-hours/Six_Hours.en.srt."""
import json, re
FPS = 30
SLAMS = {'−6:00', '−3:00', '−0:10'}  # countdown values that slam full-screen
CUTS = {'0', '+3 MIN'}
NOSLAM = {'blink2'}  # round 32: the second −6:00 slam repeated 0:28's card; at 2:50 the corner clock says it  # values that swap instantly on the picture cut (no roll)
D = 'story/video2-six-hours/'
seg = json.load(open(D + 'segments_a.json')) + json.load(open(D + 'segments_b.json'))
assert len(seg) == 51, len(seg)
# round 29f: line 8 stops at "at most." (its last sentence, "They burn up high in the sky...", is cut; the scale chart shows it)
_w8 = {w['line']: w['words'] for w in json.load(open(D + 'words.json'))}[8]
_m = next(b for w, a, b in _w8 if w == 'most.')
seg[8] = {**seg[8], 't1': round(seg[8]['t0'] + _m + 0.12, 3), 'text': 'Every one of them was tiny. A few metres across at most.'}
B = lambda k: 21 + k  # second narration half starts at line 21

# (shot id, narration lines, lead s, tail s, min s, clock (value, sub, tone) or None)
SHOTS = [
  # round 29b ("real first"): the film opens on the real Chelyabinsk dashcam, NOBODY SAW IT COMING / IT CAME OUT OF THE
  # SUN, then the fictional phone: the premise (the Sun) is on screen in the first three seconds
  ('dashcam',      [],             0,   0,   4.0, ('', '', None)),
  ('coldOpen',     [],             0,   0,   10,  None),  # VFX flash-forward: the fictional rock over the city, no narration
  # round 29d: the countdown from the first discovery shot (04:52 at the telescope against the city's 07:52 read as three hours)
  # round 31: real 2014 AA frames here, so no fictional clock over them: the −6:00 slams in on "This one doesn't"
  ('blink',        [0],            1.2, 1.0, 0,   None),
  # round 29b: the same survey field, not a parked-truck still: dot after dot is flagged and tagged MISS
  ('blinkMiss',    [1],            0.6, 0.6, 0,   None),
  # round 29f: the dead zone after "This one doesn't." (8 s without a voice) is cut to the title's trail pass: shorter tail,
  # shorter title, the voice back half a second into chapter I
  ('trajectory',   [2],            0.8, 0.6, 5,   ('−6:00', 'UNTIL IMPACT', 'warn')),
  # round 30: 2.6 s (with the chapter card gone, the voice is back sooner)
  ('title',        [],             0,   0,   2.6, ('', '', None)),
  # round 29c: chapter I runs tight (the auditor's first exit sat in its pauses): shorter tails and leads between shots
  ('tc3',          [3, 4, 5],      0.5, 0.6, 0,   None),
  ('impactMap',    [6, 7],         0.4, 0.6, 0,   None),
  # round 29f: line 8 ends at "at most." ("They burn up high..." cut: the chart says it); "But the one that hurt people"
  # opens chapter II on the real trail photograph
  ('scale',        [8],            0.4, 0.6, 0,   None),
  ('chelyabinsk',  [9, 10, 11],    0.6, 1.5, 0,   None),
  ('window',       [12, 13],       0.8, 2.0, 0,   None),
  ('blindSun',     [14, 15],       0.8, 1.5, 0,   None),
  # playbook recut: the 2019 OK "second blind spot" (lines 16-20) is cut. It was never paid off (the fictional rock is caught
  # because it moves), and "imagine one that's bigger" then introduced a 60 m rock straight after a 100 m one
  # round 29b: no countdown before there is anything to count from. Chapter III opens on the size comparison itself (the
  # console still with its early detection inset is gone); the −6:00 slams in on the discovery, "At four fifty-two… one does"
  ('size60',       [B(0), B(1)],   1.4, 0.8, 0,   None),
  ('sunApproach',  [B(2)],         0.4, 0.6, 0,   None),
  ('dawnDomes',    [B(3)],         0.5, 0.4, 0,   None),
  ('blink2',       [B(4)],         0.6, 1.2, 0,   ('−6:00', 'UNTIL IMPACT', 'warn')),
  ('neocp',        [B(5)],         0.6, 0.6, 0,   ('−5:40', 'UNTIL IMPACT', 'warn')),
  ('probability',  [B(6), B(7)],   0.6, 1.8, 0,   None),
  ('nightEarth',   [B(8)],         0.8, 1.2, 0,   ('−4:30', 'UNTIL IMPACT', 'warn')),
  ('corridor',     [B(9)],         0.8, 1.2, 0,   ('−3:00', 'UNTIL IMPACT', 'warn')),
  ('dartCompare',  [B(10), B(11)], 0.8, 1.5, 0,   None),
  ('cityPhones',   [B(12)],        0.8, 1.0, 0,   ('−2:30', 'UNTIL IMPACT', 'warn')),
  ('phoneAlert',   [B(13)],        0.6, 1.0, 0,   None),
  ('observerWatch',[B(14)],        1.0, 1.2, 0,   ('−0:10', 'UNTIL IMPACT', 'warn')),
  # playbook recut: back in the cold open's room at 07:51 (the same lens, the same light), white-out, a second of black
  # round 29f: the exterior (the burst over the city, 4.4 s), then the curtain tag, white, black
  ('roomReturn',   [],             0,   0,   7.6, ('', '', None)),
  ('airburst',     [B(15)],        2.0, 2.0, 0,   ('0', 'IMPACT', 'warn')),
  ('tunguska',     [B(16)],        0.8, 1.2, 0,   ('', '', None)),  # real event: no countdown
  ('shockwave',    [B(17)],        0.8, 0.6, 0,   ('+2 MIN', 'AFTER IMPACT', 'warn')),  # "a couple of minutes later"
  ('emptyRoom',    [B(18)],        0.4, 2.8, 6.0,   ('+3 MIN', 'AFTER IMPACT', 'warn')),
  ('rubin',        [B(19), B(20)], 1.2, 1.2, 0,   ('', '', None)),
  ('atlas',        [B(21)],        0.6, 1.0, 0,   None),
  ('surveyor',     [B(22)],        0.6, 1.0, 0,   None),
  ('percent',      [B(23)],        0.6, 1.0, 0,   None),
  ('dart',         [B(24), B(25)], 0.8, 2.5, 0,   None),
  # round 29b: the ending goes back to where the film began, a survey field before dawn (it closed on two VLT stills, a
  # telescope that doesn't hunt asteroids): dots blink and miss; the field brightens toward the glare; one dot moves
  ('bookend',      [B(26), B(27), B(28), B(29)], 1.2, 2.6, 0, ('TODAY', '', 'rewind')),
  ('credits',      [],             0,   0,   20,  ('', '', None)),
]
used = [i for s in SHOTS for i in s[1]]
CUT_LINES = [16, 17, 18, 19, 20]  # the 2019 OK passage (see SHOTS)
assert used == [i for i in range(51) if i not in CUT_LINES], 'every kept line exactly once, in order'

GAP_MIN = 0.7
t = 0.0
shots, lines, clock, place = [], [], [], []
for sid, ls, lead, tail, mn, ck in SHOTS:
    start = t; cur = start + lead; prev_end = None
    for k, i in enumerate(ls):
        s = seg[i]
        if prev_end is not None:
            p = seg[ls[k - 1]]
            gap = s['t0'] - p['t1'] if (ls[k - 1] == i - 1 and p['src'] == s['src']) else 1.0
            cur = prev_end + max(GAP_MIN, min(gap, 1.6))
        dur = s['t1'] - s['t0']
        lines.append({'from': round(cur * FPS), 'to': round((cur + dur + 0.35) * FPS), 'text': s['text']})
        place.append({'line': i, 'at': round(cur, 3), 't0': s['t0'], 't1': s['t1'], 'src': s['src']})
        prev_end = cur + dur
    end = max((prev_end or start) + tail, start + (mn or 5.0))
    shots.append({'id': sid, 'from': round(start * FPS), 'dur': round(end * FPS) - round(start * FPS)})
    if ck is not None:
        clock.append({'from': round(start * FPS), 'value': ck[0], 'sub': ck[1], **({'tone': ck[2]} if ck[2] else {}),
                      **({'slam': True} if ck[0] in SLAMS and sid not in NOSLAM else {}), **({'cut': True} if ck[0] in CUTS else {})})
        # only the milestones slam full-screen (the start of the six hours, halfway, the last minutes): slammed at every jump
        # the same centre card turned into a template by the third; the other values arrive in the running corner clock
    t = end
total = round(t * FPS)
shot = {s['id']: s for s in shots}
# round 29b: the last ten minutes run (the clock sat frozen on −0:10): a −0:01 key at the end of the watch
_w = shot['observerWatch']; _w = _w['from'] + _w['dur'] - 10
clock.insert(next(k for k, c in enumerate(clock) if c['from'] > _w), {'from': _w, 'value': '−0:01', 'sub': 'UNTIL IMPACT', 'tone': 'warn'})
# and the TODAY clock leaves with the bookend's picture (cut to black on "…and looks for the one that isn't")
_BB = int(re.search(r'BOOKEND_BLACK = (\d+)', open('src/v2/Survey.tsx').read()).group(1))
_lk = next(l['from'] for l, p in zip(lines, place) if p['line'] == B(29))
clock.insert(next(k for k, c in enumerate(clock) if c['from'] > _lk), {'from': _lk + _BB, 'value': '', 'sub': ''})
S = lambda i: shot[i]['from']
E = lambda i: shot[i]['from'] + shot[i]['dur']
def L(i):  # frames of narration line i
    return next(l for l, p in zip(lines, place) if p['line'] == i)

cards = [
  # playbook recut: "WOULD WE EVEN SEE IT COMING?" contradicted "WE SAW IT SIX HOURS AWAY"; and 04:52 against the alert's 07:52
  # read as three hours. The telescope is three time zones east of the city: say so
  # round 29c: no second clock (three times on screen at once was a puzzle): the card states the stakes instead
  # round 29d: the −6:00 slam says it (four "six hours" in seven seconds were too many)
  # round 30: no chapter card here (title card, chapter card, still photo: the auditor's first skip point); chapters renumbered
  # off before the photograph of the real fragment, which gets the frame to itself; the 19 hours are the pop's to say
  {'type': 'file', 'from': L(4)['from'], 'to': E('tc3') - 6, 'title': '2008 TC3', 'ref': '[1]',
   'rows': ['FIRST ASTEROID SPOTTED {BEFORE IMPACT}', 'SIZE ≈ {4} METRES', 'FELL: NUBIAN DESERT, SUDAN', 'METEORITES: {RECOVERED}'],
   'source': 'Source: Jenniskens et al., Nature, 2009'},
  # round 31: the 13 is the evidence wall's own header (src/v2/R31.tsx ShotCaught)
  {'type': 'chapter', 'from': S('chelyabinsk') + 6, 'to': S('chelyabinsk') + 72, 'num': 'I', 'title': 'THE BLIND SPOT'},
  {'type': 'file', 'from': L(11)['from'], 'to': E('chelyabinsk') - 6, 'title': 'CHELYABINSK, RUSSIA', 'ref': '[3]',
   'rows': ['15 FEBRUARY {2013}', 'SIZE ≈ {18} METRES', 'SPEED ≈ {19} KM PER SECOND', 'ENERGY ≈ {500} KILOTONS', 'SEEN BEFORE IMPACT: {NO}'],
   'source': 'Source: Popova et al., Science, 2013'},
  {'type': 'chapter', 'from': S('size60') + 6, 'to': S('size60') + 72, 'num': 'II', 'title': 'SIX HOURS'},
  # round 29f: the card only once the pull-out has settled (it faded in over the rock mid-zoom)
  # round 32: shot 12 carries its own labels on the real tower photo
  # {'type': 'measure', 'from': L(B(1))['from'] + 92, 'to': E('size60') - 6, 'title': 'The rock (fiction)', 'value': '60 M', 'rows': ['≈ {3} × WIDER THAN CHELYABINSK', 'MOST ROCKS THIS SIZE: {NEVER SEEN}']},
  # (round 29b: the DAWN TWILIGHT label is drawn by the shot itself, top right: bottom left it sat on the photo credit)
  {'type': 'file', 'from': L(B(16))['from'] + 30, 'to': E('tunguska') - 6, 'title': 'TUNGUSKA, SIBERIA', 'ref': '[4]',
   'rows': ['30 JUNE {1908}', 'SIZE ≈ {50–100} METRES', 'FOREST FLATTENED ≈ {2,150} KM²', 'TREES DOWN ≈ {80 MILLION}', 'CRATER: {NONE}'],
   'source': 'Source: Encyclopaedia Britannica'},
  {'type': 'chapter', 'from': S('rubin') + 6, 'to': S('rubin') + 72, 'num': 'III', 'title': 'CLOSING THE GAP'},
  # round 31: the 40 % is drawn by the dot field itself (src/v2/R31.tsx ShotDotField)
  {'type': 'file', 'from': L(B(24))['from'] + 20, 'to': L(B(25))['from'] - 4, 'title': 'DART', 'ref': '[6]',
   'rows': ['IMPACT: 26 SEPTEMBER {2022}', 'TARGET: DIMORPHOS, ≈ {150} M', 'ORBIT CHANGED BY {33} MINUTES'],
   'source': 'Source: Thomas et al., Nature, 2023'},
]

# kinetic number pops, each landing on its spoken word (word times from scripts/v2_word_times.py)
import os as _os
WORDS = {w['line']: w['words'] for w in json.load(open(D + 'words.json'))} if _os.path.exists(D + 'words.json') else {}
def W(i, word, nth=1, lead=0.12):  # global frame where line i says `word` (nth occurrence)
    p = next(p for p in place if p['line'] == i); k = 0
    for w, a, b in WORDS.get(i, []):
        if re.sub(r'[^a-z0-9]', '', w.lower()).startswith(word):
            k += 1
            if k == nth: return round((p['at'] + a - lead) * FPS)
    raise SystemExit(f'word {word!r} not found in line {i}')
def pop(i, word, nth=1, dur=72, **kw):
    a = W(i, word, nth); return {'type': 'pop', 'from': a, 'to': a + dur, **kw}
if WORDS:
    for c in cards:  # (see the 2008 TC3 card above)
        # round 12: the card comes after the burst, over the glowing train (it sat over an empty plate before the fireball)
        # round 31: over the real Meteosat-8 view, on "a boulder about four metres across" (the shot is all real evidence now)
        if c.get('title') == '2008 TC3': c['from'] = W(3, 'boulder', lead=0.2); c['to'] = W(4, 'for', lead=0.3); c['fast'] = True; c['big'] = True
    cards += [
      # round 31: the 19 hours is the shot's own counter, running out on "exploded" (src/v2/R31.tsx ShotTC3Real)
      pop(10, 'nineteen', value='19 KM/S', label='≈ 68,000 KM/H', side='right', back=True),  # round 32: backed (it overprinted the lamp post)
      pop(11, 'hiroshima', value='×30', label='HIROSHIMA BOMBS', icons=30, side='right'),
      pop(13, 'fifteen', value='≈ 1,500', label='PEOPLE HURT', sub='MOSTLY BY FLYING GLASS', side='left'),
      # round 30: the ×1,000 is drawn by the altitude chart itself (src/v2/R30.tsx)
      pop(B(16), 'eighty', dur=84, value='≈ 80 MILLION', label='TREES FLATTENED', sub='TUNGUSKA, 1908', side='right', back=True),
      pop(B(20), 'two', value='2,000+', label='NEW ASTEROIDS', sub='IN RUBIN\'S FIRST WEEKS', side='right'),
      # round 29f: the illustration's hold gets its fact (the static render sat 8 s with nothing new)
      pop(B(22), 'launch', value='≈ 2027', label='LAUNCH', sub='NASA NEO SURVEYOR', side='right', back=True),
    ]

# B-roll cutaways over long diagram stretches, each on its word
inserts = []
if WORDS:
    # playbook recut: the real Catalina dome opens chapter I, so "This isn't made up" lands on a real photograph, not the drawn desert
    # (which now arrives on "a boulder"); the VLT over the Hungarian discovery (wrong telescope, wrong country) is gone
    # round 31: the daytime dome still is gone (a night discovery; first skip point): 06 opens on the real expedition
    # round 29c: the surveyor shot now opens on the NASA illustration itself (src/v2/Archive.tsx ShotSurveyorIR)
    # the real Chelyabinsk school windows belong here, under the injuries they caused (they sat under "the rooms are empty")
    # round 29f: from "One to two minutes later": the reconstructed room is held 3.5 s, not 7
    # round 31: from "arrived": the room (now with the watcher at the glass) carries the first line, the real window the glass
    inserts.append({'from': W(12, 'arrived', lead=0.1), 'dur': E('window') - W(12, 'arrived', lead=0.1), 'kind': 'chelSchool'})
    # real archive material replacing whole CG shots: Act IV opens on the ISS at sunrise, then Rubin's first image and its asteroid swarm;
    # the twilight survey and the closing shot are ESO photographs of Paranal
    sw, two = W(B(20), 'switched', lead=0.2), W(B(20), 'two', lead=0.2)
    # playbook recut: the ISS aurora (no asteroid in it) is gone: chapter IV opens on Rubin's own shot
    # round 29b: and from the chapter card on (it opened on a drawn, generic dome)
    # round 29c: the chapter opens on asteroids, Rubin's real detections (12 s of nebula read as filler); the nebula only for "switched on"
    # round 29f: and the nebula is gone (decorative, nothing to do with asteroids): the detections throughout
    inserts += [{'from': S('rubin'), 'dur': two - S('rubin'), 'kind': 'rubinSwarmOpen'},
                {'from': two, 'dur': E('rubin') - two, 'kind': 'rubinSwarm'},
]
    # the real thing, right after each reconstruction: Chelyabinsk's trail over the city, a TC3 fragment where it fell, Tunguska in 1929
    # round 29d: the real photograph of the trail over the city from the first frame of the chapter (the pasted snowfield composite scored 6)
    # round 29f: the one still held 17 s is split: Uragan's trail, the real dashcam from "Just after sunrise" (its flash on
    # "exploded"), Plekhanov's trail from the flash on
    ex = S('chelyabinsk'); js = W(10, 'just', lead=0.2); hp = W(11, 'exploded', lead=0) + 4
    inserts += [{'from': ex, 'dur': js - ex, 'kind': 'chelTrail1'}, {'from': js, 'dur': hp - js, 'kind': 'chelDash'},
                {'from': hp, 'dur': E('chelyabinsk') - hp, 'kind': 'chelTrail2'},
                {'from': W(5, 'sand'), 'dur': E('tc3') - W(5, 'sand'), 'kind': 'tc3Fragment'},
                # round 29f: the real 2023 CX1 fireball over northern France, from "a Hungarian astronomer" until Berlin
                {'from': W(7, 'hungarian', lead=0.3), 'dur': W(7, '2024', lead=0.3) - W(7, 'hungarian', lead=0.3), 'kind': 'cx1Sky'},
                {'from': W(B(16), 'siberia'), 'dur': E('tunguska') - W(B(16), 'siberia'), 'kind': 'tunguskaKulik'},
                # round 30: "somebody points a telescope at the brightest, hardest part of the sky": a real telescope at
                # twilight (the survey field sat empty for 6 s under it); back to the field for "and looks for the one that isn't"
                {'from': W(49, 'somebody', lead=0.3), 'dur': W(50, 'and', lead=0.25) - W(49, 'somebody', lead=0.3), 'kind': 'telescopeUT'}]
# the Tunguska file card leaves as Kulik's photograph arrives (its 80 million is the pop that follows)
for c in cards:
    if c.get('title') == 'TUNGUSKA, SIBERIA': c['to'] = W(B(16), 'siberia') + 10; c['fast'] = True  # a short-lived card: its rows type fast enough to finish
# light-based transitions at chosen cuts: white (fireball into the window), dust (shock front into the room), glow (monitor light), dip (chapter breaks; dipIn: black only after the cut, so 32 keeps its picture to its last frame)
trans = [{'at': S('window'), 'kind': 'white'}, {'at': S('roomReturn'), 'kind': 'glow'},
         {'at': S('chelyabinsk'), 'kind': 'dip'}, {'at': S('rubin'), 'kind': 'dipIn'}, {'at': S('tc3'), 'kind': 'dip'}]

ts_out = f"""// Generated by scripts/v2_build_timeline.py. Do not edit by hand.
import type {{ Card, Clock }} from '../ui/DocOverlay';
export const FPS = {FPS};
export const DURATION = {total};
export const SHOTS = {json.dumps(shots)};
export const LINES: {{ from: number; to: number; text: string }}[] = {json.dumps(lines, ensure_ascii=False)};
export const CLOCK: Clock[] = {json.dumps(clock, ensure_ascii=False)};
export const CARDS: Card[] = {json.dumps(cards, ensure_ascii=False)};
export const INSERTS: {{ from: number; dur: number; kind: string }}[] = {json.dumps(inserts)};
export const TRANS: {{ at: number; kind: string }}[] = {json.dumps(trans)};
"""
import os
os.makedirs('src/v2', exist_ok=True)
open('src/v2/timeline.ts', 'w').write(ts_out)
json.dump(place, open(D + 'placement.json', 'w'), indent=1)

def tc(fr):
    ms = round(fr / FPS * 1000); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'
def chunks(txt, maxc=84):
    parts = [p for p in re.split(r'(?<=[.:?!])\s+', txt) if p]; out = []
    for p in parts:
        if out and len(out[-1]) + len(p) + 1 <= maxc: out[-1] += ' ' + p
        else: out.append(p)
    return out
n = 0; srt = []
for l in lines:
    cs = chunks(l['text']); tot = sum(len(c) for c in cs); acc = 0; span = l['to'] - l['from']
    for c in cs:
        a = l['from'] + round(span * acc / tot); acc += len(c); b = l['from'] + round(span * acc / tot)
        n += 1; srt.append(f'{n}\n{tc(a)} --> {tc(b)}\n{c}\n')
open(D + 'Six_Hours.en.srt', 'w').write('\n'.join(srt))
print(f'{len(shots)} shots, {total} frames = {int(total / FPS // 60)}:{total / FPS % 60:04.1f}')
for s in shots: print(f"  {s['id']:14s} {s['from'] / FPS:6.1f}s  {s['dur'] / FPS:5.1f}s")
