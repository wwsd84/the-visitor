#!/usr/bin/env python3
"""Video 2 (Six Hours) mix: narration placed per placement.json, a three-part music arc ducked under the voice,
normalised to -14 LUFS. Writes public/six_hours_mix.m4a (picked up by the SixHours composition).
Usage: v2_mix.py [act1.mp3 act3.mp3 act4.mp3]   (defaults: The Visitor's licensed tracks)"""
import json, re, subprocess, sys
import numpy as np
SR = 48000; FPS = 30
D = 'story/video2-six-hours/'
t = open('src/v2/timeline.ts').read()
DUR = int(re.search(r'DURATION = (\d+)', t).group(1)) / FPS
SHOTS = json.loads(re.search(r'SHOTS = (\[.*?\]);', t).group(1))
S = {s['id']: s['from'] / FPS for s in SHOTS}
DURS = {s['id']: s['dur'] / FPS for s in SHOTS}
LINES = json.loads(re.search(r'LINES: .*?= (\[.*?\]);', t).group(1))
cue = lambda text: next(l['from'] for l in LINES if text in l['text']) / FPS
# Epidemic Sound: 'Question Mark' (Dream Cave), 'Mystical Tension' (Dream Cave), 'Never the End' (Stefan Ekström); kept out of git (licensed)
music = sys.argv[1:4] if len(sys.argv) >= 4 else ['audio/v2/music/question_mark.mp3', 'audio/v2/music/mystical_tension.mp3', 'audio/v2/music/never_the_end.mp3']

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()

N = int(DUR * SR) + SR
rng = np.random.default_rng(7)

def lp(x, hz):  # one-pole low-pass
    a = np.exp(-2 * np.pi * hz / SR); y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc = a * acc + (1 - a) * x[i]; y[i] = acc
    return y
def lpf(x, hz):  # faster low-pass for long signals (FFT brick-wall with a soft knee)
    X = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (fr / hz) ** 4); return np.fft.irfft(X, len(x))
def shape(n, pts):  # piecewise-linear envelope over n samples, pts = [(t_seconds, gain), ...]
    t = np.arange(n) / SR; return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def put(buf, at, mono, pan=0.0):
    i = int(at * SR); m = mono[: max(0, len(buf) - i)]
    buf[i:i + len(m), 0] += m * (1 - pan) ; buf[i:i + len(m), 1] += m * (1 + pan)

def buzz(d=0.45):  # a phone vibrating on a wooden nightstand
    n = int(d * SR); t = np.arange(n) / SR
    m = (np.sign(np.sin(2 * np.pi * 168 * t)) * 0.5 + np.sin(2 * np.pi * 336 * t) * 0.3) * (0.6 + 0.4 * np.sin(2 * np.pi * 31 * t))
    return lpf(m, 1400) * shape(n, [(0, 0), (0.02, 1), (d - 0.04, 1), (d, 0)]) * 0.045
def rumble(d, rise=2.0):  # deep, growing rumble
    n = int(d * SR); x = lpf(rng.standard_normal(n), 70) * 3.2 + lpf(rng.standard_normal(n), 260) * 0.5
    return x * shape(n, [(0, 0), (d * 0.5, 0.25), (d, 1.0)]) ** rise * 0.55
def rattle(d):  # window glass buzzing in its frame
    n = int(d * SR); t = np.arange(n) / SR; x = rng.standard_normal(n) * (np.sin(2 * np.pi * 47 * t) > 0.6)
    return (x - lpf(x, 2500)) * shape(n, [(0, 0), (d, 1)]) * 0.09
def boom(d=3.5):  # the burst: crack + falling sub
    n = int(d * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(70 * np.exp(-t * 1.1) + 24) / SR
    sub = np.sin(ph) * np.exp(-t * 1.3) * 1.0
    crack = rng.standard_normal(n) * np.exp(-t * 9) * 0.6
    return np.tanh((sub + lpf(crack, 3000)) * 1.6) * 0.6
def tick():
    n = int(0.06 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * 2200 * t) * np.exp(-t * 120) * 0.25 + rng.standard_normal(n) * np.exp(-t * 300) * 0.08
def rewind(d=0.9):  # tape spinning backwards: a rising, wobbling squeal
    n = int(d * SR); t = np.arange(n) / SR; f = 300 + 1800 * (t / d) ** 2
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.04 * np.sin(2 * np.pi * 13 * t))) / SR)
    return (x * 0.5 + lpf(rng.standard_normal(n), 3000) * 0.25) * shape(n, [(0, 0), (0.1, 0.6), (d - 0.05, 0.8), (d, 0)]) * 0.08
def road(d):  # tyres on a cold road, heard from inside the car
    n = int(d * SR); return (lpf(rng.standard_normal(n), 380) * 1.6 + lpf(rng.standard_normal(n), 90) * 2.5) * shape(n, [(0, 0), (0.15, 1), (d - 0.1, 1), (d, 0)]) * 0.11
def hit(d=2.2):  # low cinematic hit for the title
    n = int(d * SR); t = np.arange(n) / SR; return np.tanh(np.sin(2 * np.pi * np.cumsum(55 * np.exp(-t * 2) + 30) / SR) * np.exp(-t * 2.2) * 1.4) * 0.5

def shatter(d=2.0):  # glass: a sharp crack, then a spray of tinkles settling
    n = int(d * SR); t = np.arange(n) / SR; x = rng.standard_normal(n)
    crack = (x - lpf(x, 3000)) * np.exp(-t * 18) * 0.7
    tk = np.zeros(n)
    for _ in range(90):
        i = int(min(d - 0.1, rng.exponential(0.35)) * SR); fr = 2500 + rng.random() * 6000; m = int(0.05 * SR)
        tt = np.arange(m) / SR; tk[i:i + m] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 90) * (0.05 + rng.random() * 0.12)
    return (crack + tk) * 0.6
def roar(d):  # an approaching blast front: broadband noise swelling, darkening low end
    n = int(d * SR); x = lpf(rng.standard_normal(n), 400) * 2.0 + lpf(rng.standard_normal(n), 90) * 3.0
    return x * shape(n, [(0, 0), (d * 0.6, 0.25), (d, 1)]) ** 1.6 * 0.4
def swell(d=3.0):  # a felt, sub-bass pressure swell
    n = int(d * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * 32 * t) * shape(n, [(0, 0), (0.4, 1), (d, 0)]) * 0.35

def whoosh(d=0.7):  # air rushing past: band-passed noise swelling and falling
    n = int(d * SR); x = rng.standard_normal(n); x = lpf(x, 1800) - lpf(x, 250)
    return x * shape(n, [(0, 0), (d * 0.55, 1), (d, 0)]) ** 2 * 0.12

def sfx():
    out = np.zeros((N, 2), np.float32); c = S['coldOpen']; F = 1 / FPS
    # cold open (frame numbers match src/v2/ColdOpen.tsx: fly0 50, burst 172, black 180, line1 184, line2 228, rewind 268)
    put(out, c + 0 * F, buzz()); put(out, c + 30 * F, buzz())
    put(out, c + 50 * F, rumble((172 - 50) * F), pan=-0.1)
    put(out, c + 120 * F, rattle((172 - 120) * F), pan=0.2)
    put(out, c + 171 * F, boom())
    # hard cut to silence at black: kill everything from the cold open (the boom included) for the text beats
    i0 = int((c + 180 * F) * SR); i1 = int((c + 184 * F) * SR); out[i0:i1] *= np.linspace(1, 0, i1 - i0)[:, None] ** 3
    out[i1:int(S['blink'] * SR)] = 0
    for at, fn in ((184, tick), (228, tick)):
        put(out, c + at * F, fn())
    put(out, c + 262 * F, rewind())
    # dashcam: only road noise; the flash is silent
    put(out, S['dashcam'], road(S['title'] - S['dashcam']))
    put(out, S['title'], hit())
    # countdown slams: a glitch tick and a low hit on each jump
    for ck in json.loads(re.search(r'CLOCK: Clock\[\] = (\[.*?\]);', t).group(1)):
        if ck.get('slam'): put(out, ck['from'] / FPS, hit(1.6) * 0.8); put(out, ck['from'] / FPS, tick() * 1.5)
    # B-roll cutaways: a whoosh into each
    for b in json.loads(re.search(r'INSERTS: .*?= (\[.*?\]);', t).group(1)):
        put(out, b['from'] / FPS - 0.35, whoosh(), pan=0.3)
    # number pops: a soft thump on each
    for cd in json.loads(re.search(r'CARDS: Card\[\] = (\[.*?\]);\n', t, re.S).group(1)):
        if cd['type'] == 'pop': put(out, cd['from'] / FPS, hit(1.0) * 0.45)
    # Act I/II impacts
    put(out, cue('It exploded'), hit(2.6))
    put(out, cue('Around fifteen') - 18 / FPS, shatter(), pan=-0.15)
    # the fiction's airburst: a felt pressure swell under the white-out; the roar of the front; the hit as it reaches us
    put(out, S['airburst'] + 24 / FPS, swell())
    sw = S['shockwave']; fpass = (np.hypot(400, 6580) - 5200) / 1500 * DURS['shockwave']
    put(out, sw, roar(fpass)); put(out, sw + fpass - 0.05, boom(2.5))
    put(out, S['emptyRoom'] + 26 / FPS, shatter(2.4), pan=0.1)
    return out
voice = np.zeros((N, 2), np.float32)
src = {'a': load('audio/v2/narration_a.mp3'), 'b': load('audio/v2/narration_b.mp3')}
for p in json.load(open(D + 'placement.json')):
    a = src[p['src']]; i0 = max(0, int((p['t0'] - 0.06) * SR)); i1 = min(len(a), int((p['t1'] + 0.30) * SR))
    seg = a[i0:i1].copy(); k = min(len(seg) // 4, int(0.02 * SR))
    if k: seg[:k] *= np.linspace(0, 1, k)[:, None]; seg[-k:] *= np.linspace(1, 0, k)[:, None]
    o = int((p['at'] - 0.06) * SR); voice[o:o + len(seg)] += seg[: N - o]

# music arc: discovery → countdown → closing the gap, with crossfades
bed = np.zeros((N, 2), np.float32)
parts = [(music[0], S['blink'], S['controlRoom2'] + 1.5, 0.0), (music[1], S['controlRoom2'] - 1.5, S['rubin'] + 1.5, 0.0), (music[2], S['rubin'] - 1.5, DUR, 60.0)]  # act IV: the build peaks on DART, the outro sits under the credits
for path, a, b, off in parts:
    m = load(path); n = int((b - a) * SR); i = int(off * SR)
    seg = m[i:i + n]
    if len(seg) < n: seg = np.concatenate([seg, m[: n - len(seg)]])  # loop if short
    seg = seg.copy(); fi, fo = int(3 * SR), int(3 * SR)
    seg[:fi] *= np.linspace(0, 1, fi)[:, None]; seg[-fo:] *= np.linspace(1, 0, fo)[:, None]
    seg /= max(1e-6, np.sqrt(np.mean(seg ** 2)))  # equal loudness per part
    bed[int(a * SR):int(a * SR) + n] += seg * 0.045  # ≈2.5 dB under the first cut
# silence the bed for the airburst beat, then let it return
for c, w in ((S['airburst'] - 0.3, 2.5),):
    i0, i1 = int(c * SR), int((c + w) * SR); bed[i0:i1] *= np.linspace(0.05, 1, i1 - i0)[:, None] ** 2
# the dashcam jolt plays without music (the real flash was silent); the music comes back on the title
i0, i1, i2 = int((S['dashcam'] - 0.25) * SR), int(S['dashcam'] * SR), int(S['title'] * SR)
bed[i0:i1] *= np.linspace(1, 0, i1 - i0)[:, None]; bed[i1:i2] = 0
# duck under the voice (smoothed envelope)
env = np.abs(voice).max(axis=1); win = int(0.25 * SR)
env = np.convolve(env, np.ones(win) / win, mode='same'); duck = 1 - 0.55 * np.clip(env / (env.max() * 0.15 + 1e-6), 0, 1)
mix = voice + bed * duck[:, None] + sfx()
mix = mix[: int(DUR * SR)]
open('out/v2_mix_raw.f32', 'wb').write(mix.astype(np.float32).tobytes())
# two-pass loudnorm in linear mode: one fixed gain for the whole film, so quiet moments (the hook's phone buzz) stay quiet
RAW = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'out/v2_mix_raw.f32']
m = subprocess.run(['ffmpeg', '-hide_banner', '-y', *RAW, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=20:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
M = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
af = (f"loudnorm=I=-14:TP=-1.5:LRA=20:linear=true:measured_I={M['input_i']}:measured_TP={M['input_tp']}:"
      f"measured_LRA={M['input_lra']}:measured_thresh={M['input_thresh']}:offset={M['target_offset']}")
subprocess.run(['ffmpeg', '-v', 'error', '-y', *RAW, '-af', af, '-ar', str(SR), '-c:a', 'aac', '-b:a', '256k', 'public/six_hours_mix.m4a'], check=True)
print('wrote public/six_hours_mix.m4a', round(DUR, 2), 's')
