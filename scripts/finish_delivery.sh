#!/usr/bin/env bash
# Assemble the 1440p master, cut the Shorts, and encode a single upload file under 2 GB.
set -euo pipefail
cd "$(dirname "$0")/.."
H=out/full_hi; D=out/deliver; M=$D/The_Visitor_1440p_master.mp4; F=$D/The_Visitor_1440p.mp4
ffmpeg -nostdin -v error -y -f concat -safe 0 -i $H/concat.txt -i out/full_mix_en.m4a -map 0:v -map 1:a -c copy -movflags +faststart $M
echo "master $(stat -c %s $M)"
rm -rf $D/shorts && python3 scripts/make_shorts.py $M out/full_mix_en.m4a $D/shorts
echo "shorts done"
P=$(mktemp -d)
X="-c:v libx264 -preset slow -b:v 32M -maxrate 48M -bufsize 64M -pix_fmt yuv420p -profile:v high -x264-params keyint=60:min-keyint=30"
ffmpeg -nostdin -v error -y -i $M -an $X -pass 1 -passlogfile $P/p -f mp4 /dev/null
ffmpeg -nostdin -v error -y -i $M $X -pass 2 -passlogfile $P/p -map 0:v -map 0:a -c:a copy -movflags +faststart $F
rm -rf $P
echo "final $(stat -c %s $F)"
echo FINISHED
