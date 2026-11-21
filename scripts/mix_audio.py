#!/usr/bin/env python3
"""Cut one narration take into lines and place each line on its caption.

usage: mix_audio.py TAKE.mp3 MUSIC.mp3 OUT.m4a

CUTS are the times (seconds, inside the take) between lines, picked from
`ffmpeg -af silencedetect`. STARTS are the caption start frames in src/story.ts.
"""
import subprocess, sys

FPS = 30
DURATION = 60.0
CUTS = [0.0, 2.7, 4.84, 9.0, 14.36, 15.88, 17.28, 21.31, 24.12, 26.39, 30.35, 32.3]
LEAD = [0.0, 0.35, 0.26, 0.39, 0.26, 0.28, 0.29, 0.39, 0.24, 0.33, 0.27]  # silence at the head of each cut
STARTS = [15, 124, 262, 405, 675, 765, 868, 1095, 1275, 1515, 1680]

take, music, out = sys.argv[1:4]
parts, labels = [], []
for i, (a, b) in enumerate(zip(CUTS, CUTS[1:])):
    at_ms = max(0, int((STARTS[i] / FPS + 0.1 - LEAD[i]) * 1000))
    parts.append(f"[0:a]atrim=start={a}:end={b},asetpts=PTS-STARTPTS,afade=t=out:st={b-a-0.08}:d=0.08,adelay={at_ms}|{at_ms}[v{i}]")
    labels.append(f"[v{i}]")
n = len(labels)
graph = ";".join(parts)
graph += f";{''.join(labels)}amix=inputs={n}:normalize=0,apad=whole_dur={DURATION}[vo]"
graph += f";[vo]asplit=2[vo1][vo2]"
# Music: fade in/out, ducked under the voice with sidechain compression.
graph += f";[1:a]atrim=end={DURATION},asetpts=PTS-STARTPTS,volume=0.32,afade=t=in:d=2,afade=t=out:st={DURATION-3}:d=3[m]"
graph += ";[m][vo1]sidechaincompress=threshold=0.04:ratio=6:attack=20:release=400[md]"
graph += ";[vo2][md]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", take, "-i", music, "-filter_complex", graph,
                "-map", "[out]", "-t", str(DURATION), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", out], check=True)
print("wrote", out)
