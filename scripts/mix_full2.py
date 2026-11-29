#!/usr/bin/env python3
"""Full-film mix with sound design.
Narration placed per narration_placement.json (-16 LUFS), music bed (-31 LUFS, voice-band dip, ducked under
the voice, and pulled almost out at closest approach), plus an effects bus built from the timeline:
yard crickets, a sub drone under the visitor, booms on the big beats, quake under the crust diagram,
surf under the tides, whooshes, and a soft typewriter key as each evidence-card row types on.
Usage: mix_full2.py narration.mp3 music.mp3 out.m4a [narration_new.mp3]"""
import json, re, subprocess, sys
narr, music, out = sys.argv[1:4]
narr2 = sys.argv[4] if len(sys.argv) > 4 else None
FPS = 30
t = open('src/full/timeline.ts').read()
DUR = int(re.search(r'DURATION = (\d+)', t).group(1)) / FPS
SHOTS = json.loads(re.search(r'SHOTS = (\[.*?\]);', t).group(1))
CARDS = json.loads(re.search(r'CARDS: Card\[\] = (\[.*\]);', t).group(1))
LINES = json.loads(re.search(r'LINES: [^=]*= (\[.*?\]);', t).group(1))
place = json.load(open('story/narration_placement.json'))
S = {}
for s in SHOTS: S.setdefault(s['id'], s)
def st(i): return S[i]['from'] / FPS
def en(i): return (S[i]['from'] + S[i]['dur']) / FPS
def cue(sub):
    for l in LINES:
        if sub in l['text'].replace('*', ''): return l['from'] / FPS
    raise SystemExit('cue? ' + sub)

SFX = 'audio/sfx/'
# Music that follows the story: discovery bed → tension through the arrival → hope for the aftermath.
def build_arc(path):
    A1, B0, B1, C0 = st('system') + 3, st('system') - 1.5, st('earthOrbitAfter') + 3, st('earthOrbitAfter') - 1
    g2 = (f"[0:a]atrim=end={A1},asetpts=PTS-STARTPTS,loudnorm=I=-31:TP=-8:LRA=7,afade=t=in:d=4,afade=t=out:st={A1 - 4.5}:d=4.5[a];"
          f"[1:a]atrim=start=6:end={6 + B1 - B0},asetpts=PTS-STARTPTS,loudnorm=I=-30:TP=-8:LRA=7,afade=t=in:d=4,afade=t=out:st={B1 - B0 - 4.5}:d=4.5,adelay={int(B0 * 1000)}|{int(B0 * 1000)}[b];"
          f"[2:a]atrim=end={DUR - C0},asetpts=PTS-STARTPTS,loudnorm=I=-31:TP=-8:LRA=7,afade=t=in:d=5,adelay={int(C0 * 1000)}|{int(C0 * 1000)}[c];"
          f"[a][b][c]amix=inputs=3:normalize=0,apad=whole_dur={DUR}[o]")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', music, '-i', 'audio/music_tension.mp3', '-i', 'audio/music_hope.mp3', '-filter_complex', g2, '-map', '[o]', '-t', str(DUR), '-ar', '48000', path], check=True)
import os
if os.path.exists('audio/music_tension.mp3'):
    build_arc('out/music_arc.wav'); music = 'out/music_arc.wav'
# (file, src_start, src_len, at, gain_dB, fade_in, fade_out)
ev = []
def bed(f, a, b, g, fi=0.5, fo=0.6, src=0.0, bridge=0.5):
    a = max(0, a - bridge)  # sound bridge: next scene's sound starts under the outgoing picture
    ev.append((f, src, b - a, a, g, fi, fo, None))
for sid in ('lookup', 'newLight', 'yardComets', 'moonrise', 'final', 'lookupEnd'):
    if sid in S: bed('crickets.mp3', st(sid), en(sid), -27, src=(st(sid) * 7.3) % 60)
bed('crickets.mp3', st('pullBack'), st('pullBack') + 2.5, -30, fo=2.0, src=20)
for sid, g in (('reveal', -19), ('spaghetti', -20), ('comets', -24), ('earthVisitor', -25), ('skyBends', -13), ('recede', -17)):
    bed('drone.mp3', st(sid), en(sid), g, fi=0.8, fo=1.5 if sid != 'recede' else 4.0, src=(st(sid) * 3.1) % 100)
bed('surf.mp3', st('earthNight'), en('earthNight'), -24, src=12)
if 'coast' in S: bed('surf.mp3', st('coast'), en('coast'), -18, src=40)
if 'observatory' in S: bed('crickets.mp3', st('observatory'), en('observatory'), -31, src=70)
for sid, g in (('city', -22), ('rooftops', -18), ('flash', -16)):
    if sid in S: bed('drone.mp3', st(sid), en(sid), g, fi=0.3, fo=1.0, src=30, bridge=0 if sid == 'flash' else 0.5)
bed('quake.mp3', st('crust'), en('crust'), -17, fi=1.2, fo=1.2, src=2)
for at, g in ((st('title'), -12), (st('reveal'), -14), (cue('At its closest'), -10)) + (((st('flash') + 0.05, -11), (en('flash') - 0.15, -13)) if 'flash' in S else ()):
    ev.append(('boom.mp3', 0, 4.3, at, g, 0.005, 0.8, None))
for at, g in ((st('comets') + 0.2, -18), (st('recede') + 0.3, -17)):
    ev.append(('whoosh.mp3', 0, 10.4, at, g, 0.3, 1.5, None))
# Whooshes on cuts from Earth out into space, sweeping left to right
for sid in ('galaxy', 'system', 'pullBack'):
    if sid in S: ev.append(('whoosh.mp3', 1.5, 4.5, st(sid) - 1.6, -20, 0.4, 1.6, ('sweep', 3.5)))
# Countdown ticks
CLOCK = json.loads(re.search(r'CLOCK: [^=]*= (\[.*?\]);', t).group(1))
for c in CLOCK:
    if c['value']: ev.append(('tick.mp3', 0.0, 0.1, c['from'] / FPS + 0.07, -17, 0.002, 0.03, None))
# A slow heartbeat under the last stretch of the approach, stopping dead before closest approach
ev.append(('heartbeat.mp3', 2.0, st('skyBends') - 1.2 - st('earthVisitor'), st('earthVisitor'), -24, 2.0, 0.08, None))
# Yard life: wind in the trees, a car passing behind (left to right), focuser clicks at the eyepiece
for sid in ('lookup', 'newLight', 'moonrise', 'final', 'lookupEnd'):
    if sid in S:
        bed('wind.mp3', st(sid), en(sid), -31, src=(st(sid) * 3.7) % 120)
        ev.append(('car.mp3', 0.5, 8.5, st(sid) + 0.2, -29, 0.8, 1.5, ('sweep', 8.0)))
for sid in ('eyeMoved', 'eyeRing', 'eyeLine'):
    if sid in S:
        for k in (0.35, 0.62): ev.append(('click.mp3', 0.0, 0.2, st(sid) + k, -22, 0.002, 0.05, None))
# Distant dogs and sirens where people are
if 'rooftops' in S: ev.append(('dog.mp3', 3.0, min(9.0, en('rooftops') - st('rooftops')), st('rooftops') + 1.0, -27, 0.5, 1.5, ('static', -0.5)))
if 'yardComets' in S: ev.append(('dog.mp3', 14.0, 6.0, st('yardComets') + 1.5, -30, 0.5, 1.5, ('static', 0.6)))
if 'city' in S: bed('sirens.mp3', st('city'), en('city'), -26, src=20)
if 'coast' in S: bed('sirens.mp3', st('coast'), en('coast'), -27, src=60)
KEYS = [(0.385, 0.17), (1.175, 0.13)]
def key(at, k=0, g=-25): a, l = KEYS[k % 2]; ev.append(('type.mp3', a, l, at, g, 0.003, 0.04, None))
for c in CARDS:
    f0 = c['from'] / FPS
    if c['type'] == 'file':
        key(f0 + 0.15, 0, -23)
        for i, _ in enumerate(c['rows']): key((c['from'] + 14 + i * 16) / FPS, i + 1)
    elif c['type'] == 'term': key(f0 + 0.15, 0, -23); key((c['from'] + 12) / FPS, 1)
    elif c['type'] == 'stat': key(f0 + 0.15, 0, -23); key((c['from'] + 10) / FPS, 1)
    elif c['type'] == 'measure':
        key(f0 + 0.15, 0, -23)
        for i, _ in enumerate(c['rows']): key((c['from'] + 26 + i * 14) / FPS, i + 1)
    elif c['type'] == 'graph': key(f0 + 0.15, 0, -24)

files = sorted({e[0] for e in ev})
inputs = ['-i', narr, '-i', music] + sum((['-i', SFX + f] for f in files), []) + (['-i', narr2] if narr2 else [])
N2 = 2 + len(files)
idx = {f: i + 2 for i, f in enumerate(files)}
parts, vl = [], []
for i, p in enumerate(place):
    a, b = max(0, p['t0'] - 0.06), p['t1'] + 0.18
    at = int(max(0, p['at'] - 0.06) * 1000)
    src_in = f"{N2}:a" if p.get('src') == 'new' else "0:a"
    parts.append(f"[{src_in}]atrim=start={a}:end={b},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={b-a-0.06}:d=0.06,adelay={at}|{at}[v{i}]")
    vl.append(f"[v{i}]")
import os
if os.environ.get('PLACED'):  # narration already laid out on the timeline (dub tracks)
    g = f"[0:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur={DUR}[vo];[vo]asplit=3[vo1][vo2][vo3]"
else:
    g = ";".join(parts) + f";{''.join(vl)}amix=inputs={len(vl)}:normalize=0,apad=whole_dur={DUR}[vo];[vo]asplit=3[vo1][vo2][vo3]"
g += ";[vo1]loudnorm=I=-16:TP=-2:LRA=7[von]"
# Music: pulled nearly out across closest approach, back for the aftermath.
a0, b0 = st('skyBends') + 0.4, st('skyBends') + 6.0
env = f"(1-0.85*min(1,max(0,(t-{a0})/1.5))*min(1,max(0,({b0}-t)/2.5)))"
# Holds: after the last line in these shots the voice stops and the music comes forward (~+6 dB).
def last_line_end(sid):
    a, b = S[sid]['from'], S[sid]['from'] + S[sid]['dur']
    return max(l['to'] for l in LINES if a <= l['from'] < b) / FPS
bumps = []
for sid in ('eyeRing', 'reveal', 'spaghetti', 'comets', 'skyBends', 'recede', 'lookupEnd'):
    h0, h1 = last_line_end(sid) + 0.3, en(sid) + 0.4
    if h1 - h0 > 1.2: bumps.append(f"min(1,max(0,(t-{h0:.2f})/0.8))*min(1,max(0,({h1:.2f}-t)/0.6))")
env += "*(1+1.0*(" + "+".join(bumps) + "))"
if 'hubble' in S:
    h0, h1 = st('hubble'), en('hubble')
    env += f"*(1-0.45*min(1,max(0,(t-{h0})/1.5))*min(1,max(0,({h1}-t)/1.5)))"
q = cue('At its closest')
env += f"*(1-0.97*min(1,max(0,(t-{q - 1.8})/0.6))*min(1,max(0,({q + 0.4}-t)/0.3)))"
g += (f";[1:a]atrim=end={DUR},asetpts=PTS-STARTPTS,loudnorm=I=-31:TP=-8:LRA=7,equalizer=f=2200:width_type=o:width=1.6:g=-4,"
      f"volume='{env}':eval=frame,afade=t=in:d=4,afade=t=out:st={DUR-6}:d=6[m]")
g += ";[m][vo2]sidechaincompress=threshold=0.015:ratio=8:attack=30:release=600[md]"
# Effects bus
splits = {}
for f in files:
    n = sum(1 for e in ev if e[0] == f)
    g += f";[{idx[f]}:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit={n}" + ''.join(f"[{f[:-4]}{k}]" for k in range(n))
    splits[f] = 0
el = []
for j, (f, src, ln, at, gain, fi, fo, pan) in enumerate(ev):
    k = splits[f]; splits[f] += 1
    ms = int(at * 1000)
    pf = ''
    if pan and pan[0] == 'sweep':
        D = pan[1]; pf = f"aeval='val(0)*(1.2-min(1,t/{D}))*0.85|val(1)*(0.2+min(1,t/{D}))*0.85':c=same,"
    elif pan and pan[0] == 'static':
        x = pan[1]; pf = f"aeval='val(0)*{min(1, 1 - x):.2f}|val(1)*{min(1, 1 + x):.2f}':c=same,"
    g += (f";[{f[:-4]}{k}]atrim=start={src}:duration={ln},asetpts=PTS-STARTPTS,afade=t=in:d={fi},afade=t=out:st={max(0, ln - fo)}:d={fo},"
          f"{pf}volume={gain}dB,adelay={ms}|{ms}[e{j}]")
    el.append(f"[e{j}]")
g += f";{''.join(el)}amix=inputs={len(el)}:normalize=0,apad=whole_dur={DUR}[fx]"
g += ";[fx][vo3]sidechaincompress=threshold=0.02:ratio=3:attack=40:release=500[fxd]"
g += ";[von][md][fxd]amix=inputs=3:normalize=0,alimiter=limit=0.89[out]"
pre = out + '.pre.wav'
subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", g, "-map", "[out]", "-t", str(DUR), "-ar", "48000", pre], check=True)
# Master: two-pass loudnorm (linear) to -14 LUFS integrated, -1.5 dBTP true peak.
m = subprocess.run(["ffmpeg", "-hide_banner", "-i", pre, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
J = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={J['input_i']}:measured_TP={J['input_tp']}:measured_LRA={J['input_lra']}"
      f":measured_thresh={J['input_thresh']}:offset={J['target_offset']}:linear=true")
gain = -14 - float(J["input_i"]) + 0.9
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", pre, "-af", f"volume={gain:.2f}dB,alimiter=limit=0.89:attack=1:release=60:level=disabled", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", out], check=True)
os.remove(pre)
print("wrote", out, round(DUR, 1), "s,", len(ev), "effects")
