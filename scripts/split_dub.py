#!/usr/bin/env python3
"""Split a dub take into its lines. Chooses N-1 cut points among the detected silences by dynamic
programming: each line's duration should be proportional to its text length, and cuts prefer long gaps.
Usage: split_dub.py take.mp3 lines.json START END out.json [LANG]  (LANG: also match transcript openings)"""
import json, math, re, subprocess, sys
src, lines_json, a, b, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
lang = sys.argv[6] if len(sys.argv) > 6 else None
L = json.load(open(lines_json))[a:b]; n = len(L)
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
log = subprocess.run(['ffmpeg', '-hide_banner', '-i', src, '-af', 'silencedetect=n=-42dB:d=0.18', '-f', 'null', '-'], capture_output=True, text=True).stderr
sil = list(zip([float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)], [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]))
lead = sil[0][1] if sil and sil[0][0] < 0.05 else 0.0
tail = sil[-1][0] if sil and sil[-1][1] > dur - 0.05 else dur
C = [s for s in sil if s[0] > lead + 0.05 and s[1] < tail - 0.05]
M = len(C)
w = [len(t) for t in L]; W = sum(w)
speech = (tail - lead) - 0.8 * (n - 1)
exp = [speech * x / W for x in w]
def seg_cost(t0, t1, i):
    d = max(t1 - t0, 0.05)
    return (math.log(d / exp[i])) ** 2
import difflib
sim = [0.0] * M
if lang:
    import numpy as np
    from faster_whisper import WhisperModel
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout
    wm = WhisperModel("small", device="cpu", compute_type="int8")
    ws = [(w.word, w.start) for sg in wm.transcribe(np.frombuffer(raw, dtype=np.float32), language=lang, word_timestamps=True, beam_size=5)[0] for w in sg.words]
    norm = lambda x: re.sub(r'[\s\W]+', '', x.lower())
    def after(t):
        return norm(''.join(w for w, st in ws if st >= t - 0.15))[:10]
    opening = [norm(x)[:10] for x in L]
    simm = [[difflib.SequenceMatcher(None, opening[i], after(C[j][1])).ratio() for j in range(M)] for i in range(n)]
else:
    simm = [[0.0] * M for _ in range(n)]
SW = 4.0
INF = 1e18
# dp[i][j]: best cost with line i ending at cut j (C[j] start); line i starts at C[j-prev] end
dp = [[INF] * M for _ in range(n)]; bk = [[-1] * M for _ in range(n)]
for j in range(M): dp[0][j] = seg_cost(lead, C[j][0], 0) - 1.5 * (C[j][1] - C[j][0])
for i in range(1, n - 1):
    for j in range(M):
        g = 1.5 * (C[j][1] - C[j][0])
        for k in range(j):
            if dp[i - 1][k] >= INF: continue
            v = dp[i - 1][k] + seg_cost(C[k][1], C[j][0], i) - g - SW * simm[i][k]
            if v < dp[i][j]: dp[i][j], bk[i][j] = v, k
best, bj = INF, -1
for j in range(M):
    if dp[n - 2][j] < INF:
        v = dp[n - 2][j] + seg_cost(C[j][1], tail, n - 1) - SW * simm[n - 1][j]
        if v < best: best, bj = v, j
cuts = []; j = bj
for i in range(n - 2, -1, -1): cuts.append(j); j = bk[i][j]
cuts = cuts[::-1]
edges = [lead] + [x for j in cuts for x in C[j]] + [tail]
segs = [{'t0': round(edges[2 * i], 3), 't1': round(edges[2 * i + 1], 3)} for i in range(n)]
r = [(s['t1'] - s['t0']) / e for s, e in zip(segs, exp)]
print(src, 'lines', n, 'fit ratio range %.2f–%.2f' % (min(r), max(r)), 'min cut gap %.2fs' % min(C[j][1] - C[j][0] for j in cuts))
json.dump(segs, open(out, 'w'), indent=0)
