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
music = sys.argv[1:4] if len(sys.argv) >= 4 else ['audio/music.mp3', 'audio/music_tension.mp3', 'audio/music_hope.mp3']

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()

N = int(DUR * SR) + SR
voice = np.zeros((N, 2), np.float32)
src = {'a': load('audio/v2/narration_a.mp3'), 'b': load('audio/v2/narration_b.mp3')}
for p in json.load(open(D + 'placement.json')):
    a = src[p['src']]; i0 = max(0, int((p['t0'] - 0.06) * SR)); i1 = min(len(a), int((p['t1'] + 0.30) * SR))
    seg = a[i0:i1].copy(); k = min(len(seg) // 4, int(0.02 * SR))
    if k: seg[:k] *= np.linspace(0, 1, k)[:, None]; seg[-k:] *= np.linspace(1, 0, k)[:, None]
    o = int((p['at'] - 0.06) * SR); voice[o:o + len(seg)] += seg[: N - o]

# music arc: discovery → countdown → closing the gap, with crossfades
bed = np.zeros((N, 2), np.float32)
parts = [(music[0], 0.0, S['controlRoom2'] + 1.5, 0.0), (music[1], S['controlRoom2'] - 1.5, S['rubin'] + 1.5, 4.0), (music[2], S['rubin'] - 1.5, DUR, 0.0)]
for path, a, b, off in parts:
    m = load(path); n = int((b - a) * SR); i = int(off * SR)
    seg = m[i:i + n]
    if len(seg) < n: seg = np.concatenate([seg, m[: n - len(seg)]])  # loop if short
    seg = seg.copy(); fi, fo = int(3 * SR), int(3 * SR)
    seg[:fi] *= np.linspace(0, 1, fi)[:, None]; seg[-fo:] *= np.linspace(1, 0, fo)[:, None]
    seg /= max(1e-6, np.sqrt(np.mean(seg ** 2)))  # equal loudness per part
    bed[int(a * SR):int(a * SR) + n] += seg * 0.06
# silence the bed for the airburst beat, then let it return
for c, w in ((S['airburst'] - 0.3, 2.5),):
    i0, i1 = int(c * SR), int((c + w) * SR); bed[i0:i1] *= np.linspace(0.05, 1, i1 - i0)[:, None] ** 2
# duck under the voice (smoothed envelope)
env = np.abs(voice).max(axis=1); win = int(0.25 * SR)
env = np.convolve(env, np.ones(win) / win, mode='same'); duck = 1 - 0.55 * np.clip(env / (env.max() * 0.15 + 1e-6), 0, 1)
mix = voice + bed * duck[:, None]
mix = mix[: int(DUR * SR)]
open('out/v2_mix_raw.f32', 'wb').write(mix.astype(np.float32).tobytes())
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'out/v2_mix_raw.f32',
                '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'aac', '-b:a', '256k', 'public/six_hours_mix.m4a'], check=True)
print('wrote public/six_hours_mix.m4a', round(DUR, 2), 's')
