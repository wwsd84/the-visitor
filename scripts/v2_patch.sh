#!/bin/bash
# Re-render only part of a finished shot and splice it in (one re-encode of that shot), instead of rendering the whole shot.
#   scripts/v2_patch.sh <outdir> <NN_id> <global first frame> <global last frame>
# Writes the 90000 timescale Remotion uses: assemble.sh joins shots with stream copy, and a different timescale crammed the
# patched shot into a few milliseconds of the master. The shot's own range comes from <outdir>/ranges.txt (written by render_full.sh). Same render settings as render_full.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$1; NAME=$2; A=$3; B=$4
read -r _ S E < <(grep "^$NAME " "$OUT/ranges.txt")
[ "$A" -ge "$S" ] && [ "$B" -le "$E" ] && [ "$A" -le "$B" ] || { echo "range $A-$B outside $NAME ($S-$E)"; exit 1; }
F=$OUT/$NAME.mp4; P=$OUT/$NAME.patch.mp4
npx remotion render ${COMP:-SixHours} "$P" --frames=$A-$B --muted --crf=17 --log=error --timeout=300000 --scale=${SCALE:-1.3333333333333333} --concurrency=${CONC:-3}
a=$((A - S)); b=$((B - S + 1)); n=$((E - S + 1))
parts="[0:v]trim=end_frame=$a,setpts=PTS-STARTPTS[x];[1:v]setpts=PTS-STARTPTS[y];[0:v]trim=start_frame=$b,setpts=PTS-STARTPTS[z];[x][y][z]concat=n=3:v=1:a=0[v]"
[ $a -eq 0 ] && parts="[1:v]setpts=PTS-STARTPTS[y];[0:v]trim=start_frame=$b,setpts=PTS-STARTPTS[z];[y][z]concat=n=2:v=1:a=0[v]"
[ $b -eq $n ] && parts="[0:v]trim=end_frame=$a,setpts=PTS-STARTPTS[x];[1:v]setpts=PTS-STARTPTS[y];[x][y]concat=n=2:v=1:a=0[v]"
ffmpeg -nostdin -v error -y -i "$F" -i "$P" -filter_complex "$parts" -map '[v]' -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r 30 -video_track_timescale 90000 "$F.part.mp4"
got=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 "$F.part.mp4" | tr -d ,)
[ "$got" = "$n" ] || { echo "frame count $got != $n"; rm -f "$F.part.mp4"; exit 1; }
mv "$F.part.mp4" "$F"; rm -f "$P"
echo "patched $NAME $A-$B"
