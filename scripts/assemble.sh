#!/usr/bin/env bash
# Join a render directory's shots (in ranges.txt order) and mux the mix: assemble.sh <render dir> <mix.m4a> <out.mp4>
set -euo pipefail
cd "$(dirname "$0")/.."
H=$1; MIX=$2; OUTF=$3
missing=0; : > "$H/concat.txt"
while read -r name a b; do
  if [ -s "$H/$name.mp4" ]; then echo "file '$name.mp4'" >> "$H/concat.txt"; else echo "MISSING $name" >&2; missing=1; fi
done < "$H/ranges.txt"
[ $missing = 0 ] || { echo "not all shots rendered" >&2; exit 1; }
ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$H/concat.txt" -i "$MIX" -map 0:v -map 1:a -c copy -shortest -movflags +faststart "$OUTF"
echo "assembled $OUTF $(stat -c %s "$OUTF")"
