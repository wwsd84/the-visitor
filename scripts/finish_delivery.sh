#!/usr/bin/env bash
# Assemble the 1440p master, cut the Shorts, and encode a single upload file under 2 GB.
# VIDEO=v1 (The Visitor, default) or VIDEO=v2 (Six Hours).
set -euo pipefail
cd "$(dirname "$0")/.."
VIDEO=${VIDEO:-v1}
if [ "$VIDEO" = v2 ]; then H=out/v2_hi; D=out/v2_deliver; NAME=Six_Hours; MIX=public/six_hours_mix.m4a
else H=out/full_hi; D=out/deliver; NAME=The_Visitor; MIX=out/full_mix_en.m4a; fi
mkdir -p $D; M=$D/${NAME}_1440p_master.mp4; F=$D/${NAME}_1440p.mp4
./scripts/assemble.sh $H $MIX $M
rm -rf $D/shorts && VIDEO=$VIDEO python3 scripts/make_shorts.py $M $MIX $D/shorts
echo "shorts done"
P=$(mktemp -d)
X="-c:v libx264 -preset slow -b:v 32M -maxrate 48M -bufsize 64M -pix_fmt yuv420p -profile:v high -x264-params keyint=60:min-keyint=30"
# a fine temporal film grain over the whole film (one texture over CG and photographs; it also dithers sky banding)
G=""; [ "$VIDEO" = v2 ] && G="-vf noise=c0s=4:c0f=t+u"
ffmpeg -nostdin -v error -y -i $M -an $G $X -pass 1 -passlogfile $P/p -f mp4 /dev/null
ffmpeg -nostdin -v error -y -i $M $G $X -pass 2 -passlogfile $P/p -map 0:v -map 0:a -c:a copy -movflags +faststart $F
rm -rf $P
echo "final $(stat -c %s $F)"
echo FINISHED
