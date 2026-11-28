#!/usr/bin/env python3
"""Split a one-take narration into script lines at its longest pauses; check lengths against the text."""
import json, re, subprocess, sys
audio, lines_json, out_json = sys.argv[1:4]
lines = [l for act in json.load(open(lines_json)) for l in act]
n = len(lines)
log = subprocess.run(["ffmpeg", "-i", audio, "-af", "silencedetect=noise=-38dB:d=0.3", "-f", "null", "-"], capture_output=True, text=True).stderr
starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
dur = float(re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).group(3)) + 60 * int(re.search(r"Duration: (\d+):(\d+)", log).group(2))
gaps = sorted(zip(starts, ends), key=lambda g: g[1] - g[0], reverse=True)[: n - 1]
gaps.sort()
cuts = [0.0] + [(a + b) / 2 for a, b in gaps] + [dur]
segs = []
for i, l in enumerate(lines):
    a, b = cuts[i], cuts[i + 1]
    # speech start inside the segment = end of the gap that opened it
    lead = 0.0 if i == 0 else gaps[i - 1][1] - a
    segs.append({"text": l, "start": round(a, 3), "end": round(b, 3), "lead": round(lead, 3), "speech": round(b - a - lead, 2), "chars": len(l)})
json.dump(segs, open(out_json, "w"), indent=1)
rates = [s["chars"] / max(s["speech"], 0.1) for s in segs]
med = sorted(rates)[len(rates) // 2]
for i, (s, r) in enumerate(zip(segs, rates)):
    flag = "  <-- CHECK" if r < med * 0.55 or r > med * 1.8 else ""
    print(f"{i:2d} {s['speech']:5.2f}s {s['chars']:3d}ch {r:5.1f}ch/s  {s['text'][:60]}{flag}")
print("total", round(dur, 2), "s; median", round(med, 1), "ch/s")
