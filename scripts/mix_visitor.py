#!/usr/bin/env python3
"""Place the recorded narration lines on the short cut's caption starts, duck music under them."""
import subprocess, sys
FPS, DURATION = 30, 55.0
CUTS = [0.0, 2.7, 4.84, 9.0, 14.36, 15.88, 17.28, 21.31, 24.12, 26.39, 30.35, 32.3]
LEAD = [0.0, 0.35, 0.26, 0.39, 0.26, 0.28, 0.29, 0.39, 0.24, 0.33, 0.27]
STARTS = [345, 432, 528, 668, 828, 885, 962, 1128, 1262, 1440, 1560]
take, music, out = sys.argv[1:4]
parts, labels = [], []
for i, (a, b) in enumerate(zip(CUTS, CUTS[1:])):
    at = max(0, int((STARTS[i] / FPS + 0.1 - LEAD[i]) * 1000))
    parts.append(f"[0:a]atrim=start={a}:end={b},asetpts=PTS-STARTPTS,afade=t=out:st={b-a-0.08}:d=0.08,adelay={at}|{at}[v{i}]")
    labels.append(f"[v{i}]")
g = ";".join(parts) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0,apad=whole_dur={DURATION}[vo];[vo]asplit=2[vo1][vo2]"
# Narration at a normal speech level; music as a quiet bed ~12 dB under it, ducking a further ~8 dB under the voice.
g += ";[vo1]loudnorm=I=-16:TP=-2:LRA=7[von]"
g += f";[1:a]atrim=end={DURATION},asetpts=PTS-STARTPTS,loudnorm=I=-31:TP=-8:LRA=7,equalizer=f=2200:width_type=o:width=1.6:g=-4,afade=t=in:d=3,afade=t=out:st={DURATION-4}:d=4[m]"
g += ";[vo2]volume=1[side];[m][side]sidechaincompress=threshold=0.015:ratio=8:attack=30:release=600:makeup=1[md]"
g += ";[von][md]amix=inputs=2:normalize=0,alimiter=limit=0.89[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", take, "-i", music, "-filter_complex", g, "-map", "[out]", "-t", str(DURATION), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", out], check=True)
print("wrote", out)
