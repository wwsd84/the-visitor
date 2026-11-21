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
g += f";[1:a]atrim=end={DURATION},asetpts=PTS-STARTPTS,volume=0.34,afade=t=in:d=3,afade=t=out:st={DURATION-4}:d=4[m]"
g += ";[m][vo1]sidechaincompress=threshold=0.04:ratio=6:attack=20:release=400[md];[vo2][md]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", take, "-i", music, "-filter_complex", g, "-map", "[out]", "-t", str(DURATION), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", out], check=True)
print("wrote", out)
