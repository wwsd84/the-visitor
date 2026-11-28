#!/usr/bin/env python3
"""Full-film mix: each narration line placed at its timeline position (narration_placement.json),
narration at -16 LUFS, music bed at -31 LUFS with a voice-band dip, ducked under the voice."""
import json, re, subprocess, sys
narr, music, out = sys.argv[1:4]
t = open('src/full/timeline.ts').read()
DUR = int(re.search(r'DURATION = (\d+)', t).group(1)) / 30
place = json.load(open('story/narration_placement.json'))
parts, labels = [], []
for i, p in enumerate(place):
    a, b = max(0, p['t0'] - 0.06), p['t1'] + 0.18
    at = int(max(0, p['at'] - 0.06) * 1000)
    parts.append(f"[0:a]atrim=start={a}:end={b},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={b-a-0.06}:d=0.06,adelay={at}|{at}[v{i}]")
    labels.append(f"[v{i}]")
g = ";".join(parts) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0,apad=whole_dur={DUR}[vo];[vo]asplit=2[vo1][vo2]"
g += ";[vo1]loudnorm=I=-16:TP=-2:LRA=7[von]"
g += f";[1:a]atrim=end={DUR},asetpts=PTS-STARTPTS,loudnorm=I=-31:TP=-8:LRA=7,equalizer=f=2200:width_type=o:width=1.6:g=-4,afade=t=in:d=4,afade=t=out:st={DUR-6}:d=6[m]"
g += ";[m][vo2]sidechaincompress=threshold=0.015:ratio=8:attack=30:release=600[md];[von][md]amix=inputs=2:normalize=0,alimiter=limit=0.89[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", narr, "-i", music, "-filter_complex", g, "-map", "[out]", "-t", str(DUR), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", out], check=True)
print("wrote", out, round(DUR, 1), "s")
