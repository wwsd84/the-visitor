#!/usr/bin/env python3
"""Align a dub take to its lines using speech recognition: transcribe with word timestamps, then find each
line's opening in the transcript by fuzzy matching (in order), and snap every cut to the nearest silence.
Usage: align_dub.py take.mp3 lines.json START END LANG out.json"""
import json, re, subprocess, sys, difflib
import numpy as np
from faster_whisper import WhisperModel
src, lines_json, a, b, lang, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6]
L = json.load(open(lines_json))[a:b]; n = len(L)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout
m = WhisperModel("small", device="cpu", compute_type="int8")
segs, _ = m.transcribe(np.frombuffer(raw, dtype=np.float32), language=lang, word_timestamps=True, beam_size=5)
words = [(w.word, w.start, w.end) for s in segs for w in s.words]
norm = lambda s: re.sub(r'[\W_]+', '', s.lower())
# Flatten transcript to characters with times.
chars, times = [], []
for w, t0, t1 in words:
    c = norm(w)
    for k, ch in enumerate(c): chars.append(ch); times.append(t0 + (t1 - t0) * k / max(1, len(c)))
H = ''.join(chars)
log = subprocess.run(['ffmpeg', '-hide_banner', '-i', src, '-af', 'silencedetect=n=-42dB:d=0.15', '-f', 'null', '-'], capture_output=True, text=True).stderr
sil = list(zip([float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)], [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]))
starts, pos = [], 0
for i, line in enumerate(L):
    key = norm(line)[:14]
    if i == 0: starts.append(times[0] if times else 0); continue
    best, bp = 0, pos
    lo, hi = pos, min(len(H), pos + 900)
    for p in range(lo, hi):
        r = difflib.SequenceMatcher(None, key, H[p:p + len(key)]).ratio()
        if r > best: best, bp = r, p
    pos = bp + 1
    starts.append(times[bp])
    if best < 0.45: print(f'  weak match line {a+i}: {best:.2f}', file=sys.stderr)
# Snap: each cut = silence whose end is closest before the line start (within 1.2 s).
segs_out = []
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
cut = []
for i in range(1, n):
    t = starts[i]
    cand = [s for s in sil if s[1] <= t + 0.25 and s[1] >= t - 1.2]
    cut.append(max(cand, key=lambda s: s[1]) if cand else (t - 0.12, t - 0.02))
lead = sil[0][1] if sil and sil[0][0] < 0.05 else 0.0
tail = sil[-1][0] if sil and sil[-1][1] > dur - 0.05 else dur
edges = [lead] + [x for c in cut for x in c] + [tail]
segs_out = [{'t0': round(edges[2 * i], 3), 't1': round(edges[2 * i + 1], 3)} for i in range(n)]
json.dump(segs_out, open(out, 'w'), indent=0)
print(src, 'aligned', n, 'lines; durations', [round(s['t1'] - s['t0'], 1) for s in segs_out])
