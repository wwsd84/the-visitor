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
AB_BURST = int(re.search(r'export const AB_BURST = (\d+);', open('src/v2/Airburst.tsx').read()).group(1))  # the burst frame in shot 29
CUTAWAY_HIT = int(re.search(r'export const CUTAWAY_HIT = (\d+);', open('src/v2/Cutaway.tsx').read()).group(1))
SHELTER_CUT = int(re.search(r'export const SHELTER_CUT = (\d+);', open('src/v2/Shelter.tsx').read()).group(1))
SHELTER_CUT = int(re.search(r'export const ROOM_SPLIT = (\d+);', open('src/v2/R31.tsx').read()).group(1))  # round 31: 28 is shot 10's room, after, then the cross-section
BW_OURS = int(re.search(r'export const BW_OURS = (\d+);', open('src/v2/BlastWave.tsx').read()).group(1))  # shot 31: the wave reaches our roof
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

# ---------------------------------------------------------------- recorded sound effects (Epidemic Sound; files kept out of git, licensed)
SFX = 'audio/v2/sfx/'
_cache = {}
def clip(name, start=0.0, dur=None, fin=0.005, fout=0.08):
    """A stereo slice of a recorded effect, peak-normalised to 0 dBFS, with short fades."""
    if name not in _cache: _cache[name] = load(SFX + name + '.mp3')
    a = _cache[name]; i0 = int(start * SR); i1 = len(a) if dur is None else min(len(a), i0 + int(dur * SR))
    x = a[i0:i1].copy(); x /= max(1e-6, np.abs(x).max())
    fi, fo = max(1, int(fin * SR)), max(1, int(fout * SR))
    x[:fi] *= np.linspace(0, 1, fi)[:, None]; x[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return x
def place(buf, at, x, db, swell=None):
    """Add stereo clip x at time `at` (s) with peak level `db` dBFS; `swell` = (start_gain, end_gain) linear ramp across the clip."""
    i = int(at * SR)
    if i < 0: x = x[-i:]; i = 0
    x = x[: max(0, len(buf) - i)] * 10 ** (db / 20)
    if swell: x = x * np.linspace(swell[0], swell[1], len(x))[:, None] ** 2
    buf[i:i + len(x)] += x

def sfx():
    out = np.zeros((N, 2), np.float32); c = S['coldOpen']; F = 1 / FPS
    # ---- the hook (frames match src/v2/ColdOpen.tsx: fly0 50, burst 172, black 180, line1 184, line2 228, rewind 268)
    place(out, c - 0.36, clip('buzz', 0.0, 1.75), -30)                       # two buzzes on the nightstand
    place(out, c + 50 * F, clip('rumble', 3.0, (172 - 50) * F + 0.3, fin=0.5), -10, swell=(0.15, 1.0))
    place(out, c + 172 * F - 0.25 - 2.76, clip('pass', 0.0, 2.76 + 0.25, fin=0.3), -11)  # the fireball's roar peaks just before the burst
    place(out, c + 120 * F, clip('rattle', 17.21 - 1.0, (172 - 120) * F, fin=0.4), -14, swell=(0.3, 1.0))
    place(out, c + 172 * F, clip('boom', 0.0, 3.0), -7)  # round 29f: 6 dB under the teaser's old level, so the climax (roomReturn) is the film's loudest hit
    # round 29f: the whole teaser sits 7.5 dB down (4.5 left it at +1.3 LU momentary under the climax). Before the output limiter the climax was already 8.6 dB louder, but the
    # limiter (−4.4 dBFS) flattened both to the same short-term loudness; kept under it, the teaser reads as the smaller hit
    out[:int((c + 180 * F) * SR)] *= 10 ** (-7.5 / 20)
    # hard cut to silence at black, then the text beats and the rewind
    i0, i1 = int((c + 180 * F) * SR), int((c + 184 * F) * SR); out[i0:i1] *= np.linspace(1, 0, i1 - i0)[:, None] ** 3
    out[i1:int(S['blink'] * SR)] = 0
    place(out, c + 184 * F, clip('glitch_thud'), -12); place(out, c + 228 * F, clip('glitch_thud'), -12)
    place(out, c + 266 * F - 0.15, clip('rewind', 0.0, 1.2), -9)
    # ---- the real Chelyabinsk dashcam (Magnitogorsk): the car's road noise under it; the flash is silent (the sound took
    # minutes to arrive). Then the title hit, peaking as the meteor passes the words.
    # round 29b: the dashcam opens the film; its road noise runs under it alone
    place(out, S['dashcam'], clip('road', 10.0, DURS['dashcam'], fin=0.15, fout=0.25), -16)
    place(out, S['title'] + 1.0 - 0.93, clip('impact15'), -3)
    # ---- countdown slams: a glitch and a trailer hit on each jump
    for ck in json.loads(re.search(r'CLOCK: Clock\[\] = (\[.*?\]);', t).group(1)):
        if ck.get('slam'):
            at = ck['from'] / FPS; place(out, at, clip('glitch'), -9); place(out, at - 0.22, clip('trailer_hit'), -7)
    # ---- B-roll cutaways: a whoosh peaking on the cut; number pops: a soft glitch thud
    for b2 in json.loads(re.search(r'INSERTS: .*?= (\[.*?\]);', t).group(1)):
        place(out, b2['from'] / FPS - 0.57, clip('whoosh'), -13)
    for cd in json.loads(re.search(r'CARDS: Card\[\] = (\[.*?\]);\n', t, re.S).group(1)):
        if cd['type'] == 'pop': place(out, cd['from'] / FPS, clip('glitch_thud'), -16)
    # ---- Act I/II: Chelyabinsk's explosion, then the window
    place(out, cue('It exploded'), clip('boom', 0.0, 4.0), -9)
    # 2008 TC3 (06): a distant, muffled boom as the real hot spot appears in the ring (TC3.hit = 556 in src/v2/R31.tsx)
    tb = clip('boom', 0.0, 3.5, fin=0.03, fout=1.4); tb = np.stack([lpf(tb[:, 0], 320), lpf(tb[:, 1], 320)], 1)
    place(out, S['tc3'] + 556 / FPS, tb / max(1e-6, np.abs(tb).max()), -19)
    place(out, cue('Around fifteen') - 18 / FPS, clip('glass_large'), -14)  # playbook recut: under the fictional climax, which is now the loudest
    # ---- the fiction's airburst: a felt rumble under the white-out; the front's wind building; the hit as it reaches us
    place(out, S['airburst'] + (AB_BURST - 2) / FPS, clip('rumble', 3.0, 6.0, fin=0.2, fout=1.5), -6)  # on the burst (frame AB_BURST of the shot)
    # Tunguska's map: a distant, quieter rumble as the drawn blast front runs out from the epicentre (frames 16-96 of TunguskaMap)
    place(out, S['tunguska'] + 16 / FPS, clip('rumble', 3.0, 3.4, fin=0.25, fout=1.4), -15, swell=(1.0, 0.5))
    # round 10 (src/v2/BlastWave.tsx): the wave moves at about the speed of sound, so the far windows go in silence and
    # everything is heard at once when it reaches our roof: the boom, the debris and the glass round us
    sw = S['shockwave']; fpass = BW_OURS / FPS
    # round 27: the real Kalachevo footage: a quiet village street under the trail, nothing coming that anyone can see or
    # hear; only a faint wind, then everything at once on BW_OURS (the real arrival, aligned to the frame)
    place(out, sw, clip('wind', 55.86 - fpass, fpass + 0.6, fin=0.5, fout=0.3), -24)
    place(out, sw + fpass - 0.03, clip('boom', 0.0, 2.5), -3); place(out, sw + fpass, clip('debris', 16.3, 3.0), -3)
    place(out, sw + fpass + 0.08, clip('glass_large'), -7)
    # round 29b: 32 is the empty room (the draft through the broken window), then the corridor: quieter, only a faint wind
    place(out, S['emptyRoom'], clip('wind', 10.0, SHELTER_CUT / FPS + 0.3, fin=0.6, fout=0.3), -21)
    place(out, S['emptyRoom'] + SHELTER_CUT / FPS, clip('wind', 20.0, DURS['emptyRoom'] - SHELTER_CUT / FPS, fin=0.05, fout=0.6), -30)
    # round 29c: the cutaway: the blast-side windows go as the wave front reaches the facade
    # (round 31: no glass here: the room is already broken when we see it)
    # ---- round 29f: the climax (src/v2/Climax.tsx): the curtain's glow building (frames 0-60), then outside, the head
    # climbing out of the sunrise (74-158), the burst on 158 (TAG + F1), white-out, black on 192; then a hard silence until
    # the archive. The burst is the loudest moment of the film (at least 2 LU over the cold open's)
    r = S['roomReturn']; CB, CK = 158, 192
    place(out, r - 0.6, clip('rumble', 3.0, CB * F + 0.6 + 0.3, fin=0.8), -4, swell=(0.12, 1.0))
    place(out, r + CB * F - 0.25 - 2.76, clip('pass', 0.0, 2.76 + 0.25, fin=0.3), -3)
    place(out, r + 100 * F, clip('rattle', 17.21 - 1.0, (CB - 100) * F, fin=0.4), -12, swell=(0.3, 1.0))
    # round 32 (auditor: the climax only ~4 LU over the voice): driven harder into the limiter, so it is denser, not just peakier
    place(out, r + CB * F, clip('boom', 0.0, 3.0), 6)
    place(out, r + CB * F - 0.02, clip('impact15'), 2)
    place(out, r + CB * F + 0.05, clip('glass_large'), -6)
    i0, i1 = int((r + (CK - 6) * F) * SR), int((r + CK * F) * SR); out[i0:i1] *= np.linspace(1, 0, i1 - i0)[:, None] ** 3
    # round 32: the black is really silent (the boom's and the glass's tails came back after 0.25 s and read −17 LUFS)
    out[i1:int((S['airburst'] + 1.6) * SR)] = 0
    # ---- the −2:00 bedroom: the alert buzzes three times (frames match the alert variant)
    place(out, S['phoneAlert'] - 0.36, clip('buzz', 0.0, 2.6), -30)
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
parts = [(music[0], S['blink'], S['size60'] + 1.5, 0.0), (music[1], S['size60'] - 1.5, S['emptyRoom'] + 1.5, 0.0), (music[2], S['emptyRoom'] + SHELTER_CUT / FPS - 3.0, DUR, 54.0)]  # round 29b: act IV's music rises under the people in the corridor, so the chapter break no longer sounds like an ending  # act IV: the build peaks on DART, the outro sits under the credits
for path, a, b, off in parts:
    m = load(path); n = int((b - a) * SR); i = int(off * SR)
    seg = m[i:i + n]
    if len(seg) < n: seg = np.concatenate([seg, m[: n - len(seg)]])  # loop if short
    seg = seg.copy(); fi, fo = int(3 * SR), int(3 * SR)
    seg[:fi] *= np.linspace(0, 1, fi)[:, None]; seg[-fo:] *= np.linspace(1, 0, fo)[:, None]
    seg /= max(1e-6, np.sqrt(np.mean(seg ** 2)))  # equal loudness per part
    bed[int(a * SR):int(a * SR) + n] += seg * 0.045  # ≈2.5 dB under the first cut
# silence the bed for the airburst beat, then let it return
# round 9: the music drains away while the point crosses the sky (silent, as the real one was), holds low through the
# burst, and comes back after it
ab = S['airburst'] + AB_BURST / FPS
for c0, c1, g0, g1 in ((S['airburst'] + 0.1, ab - 0.1, 1.0, 0.06), (ab - 0.1, ab + 0.6, 0.06, 0.06), (ab + 0.6, ab + 3.2, 0.06, 1.0)):
    i0, i1 = int(c0 * SR), int(c1 * SR); bed[i0:i1] *= np.linspace(np.sqrt(g0), np.sqrt(g1), i1 - i0)[:, None] ** 2
# playbook recut: the music steps back 3 dB under the last minutes (the phones, the watch) and is gone through the room's
# return and its black, so the climax has room
# round 31 (auditor: the impact only ~4 LU over the narration): −4.4 dB here, not −3
i0, i1 = int(S['cityPhones'] * SR), int((S['roomReturn'] - 1.5) * SR); bed[i0:i1] *= 0.6
i2 = int(S['roomReturn'] * SR); bed[i1:i2] *= np.linspace(0.6, 0, i2 - i1)[:, None]; bed[i2:int((ab + 0.6) * SR)] = 0  # (the airburst beat's own ramp brings it back from ab + 0.6)
# (round 29b: the dashcam opens the film, before the music starts on the survey field)
# round 29b (auditor: a flat 3.6 LU mix): the bed steps back 4 dB under chapters I–II, so the countdown has somewhere to
# build to; through chapter III it climbs back from −3 dB to +2 dB up to the phones
def ramp(a, b, g0, g1):
    i0, i1 = int(a * SR), int(b * SR); bed[i0:i1] *= np.linspace(g0, g1, i1 - i0)[:, None]
ramp(S['title'] + 4.0, S['size60'], 0.63, 0.63); ramp(S['size60'], S['blink2'], 0.63, 0.7); ramp(S['blink2'], S['cityPhones'], 0.7, 1.26)
# round 31 (auditor: the credits music at −12/−13 LUFS, hotter than the film): 4 dB down under the credits
ramp(S['credits'] - 1.0, S['credits'], 1.0, 0.63); ramp(S['credits'], DUR, 0.63, 0.63)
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
# one fixed gain to −14 LUFS (never dynamic, so quiet moments stay quiet), then a limiter so the booms can't clip
gain = -14.0 - float(M['input_i']) + 2.5  # what the limiter takes off the peaks
def encode(g):
    af = f"volume={g:.3f}dB,alimiter=limit=0.6:attack=5:release=120:level=false"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *RAW, '-af', af, '-ar', str(SR), '-c:a', 'aac', '-b:a', '256k', 'public/six_hours_mix.m4a'], check=True)
    dec = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'public/six_hours_mix.m4a', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return float(np.abs(np.frombuffer(dec, np.float32)).max())
# the AAC encoder now and then throws a one-sample spike (seen: +0.2 dBFS out of a -12 dBFS passage), and whether it
# does depends on the exact input; the limiter caps at -4.4 dBFS, so check the decoded file and nudge the gain if needed
def loudness():
    e = subprocess.run(['ffmpeg', '-nostats', '-i', 'public/six_hours_mix.m4a', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[0-9.]+) LUFS', e)[-1])
# the limiter's loss depends on the mix, so measure the encoded file and correct the gain (one or two passes)
for _ in range(3):
    for dg in (0.0, -0.013, 0.011, -0.027, 0.023):
        pk = encode(gain + dg)
        if pk < 0.89: break
    lu = loudness()
    print('integrated', lu, 'LUFS')
    if abs(lu + 14.0) <= 0.15: break
    gain += -14.0 - lu
print('decoded peak', round(20 * np.log10(pk), 2), 'dBFS')
print('wrote public/six_hours_mix.m4a', round(DUR, 2), 's')
