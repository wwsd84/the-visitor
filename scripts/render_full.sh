#!/bin/bash
# Render the full film shot by shot (resumable): $OUT/NN_id.mp4
# Each shot is rendered in chunks of $CHUNK frames, so a killed run loses at most one chunk.
cd "$(dirname "$0")/.."
OUT=${OUT:-out/full}; CHUNK=${CHUNK:-120}; COMP=${COMP:-FullFilm}; export TL=${TL:-src/full/timeline.ts}; mkdir -p $OUT
python3 - <<'PY' > $OUT/ranges.txt
import re, json
import os; t = open(os.environ['TL']).read()
for i, s in enumerate(json.loads(re.search(r'SHOTS = (\[.*?\]);', t).group(1))):
    print(f"{i:02d}_{s['id']} {s['from']} {s['from'] + s['dur'] - 1}")
PY
render() { # file first last
  # Retry a crashed render (browser out of memory) with fewer parallel tabs.
  local k
  for k in ${CONC:-3} 2 1; do
    npx remotion render $COMP "$1.part.mp4" --frames=$2-$3 --muted --crf=17 --log=error --timeout=300000 --scale=${SCALE:-1} --concurrency=$k \
      && mv "$1.part.mp4" "$1" && return 0
    echo "retry $1 with concurrency below $k"
  done
  return 1
}
while read -u 3 name a b; do
  f=$OUT/$name.mp4
  if [ -s "$f" ]; then echo "skip $name"; continue; fi
  s=$(date +%s); list=$OUT/$name.chunks.txt; : > "$list"; ok=1
  for ((c = a; c <= b; c += CHUNK)); do
    e=$((c + CHUNK - 1)); [ $e -gt $b ] && e=$b
    p=$OUT/$name.c$(printf %05d $c).mp4
    [ -s "$p" ] || render "$p" $c $e || { ok=0; break; }
    echo "file '$(basename "$p")'" >> "$list"
  done
  [ $ok = 1 ] || { echo "FAILED $name"; continue; }
  ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$list" -c copy "$f.part.mp4" && mv "$f.part.mp4" "$f" \
    && rm -f $OUT/$name.c*.mp4 "$list" && echo "done $name in $(( $(date +%s)-s ))s ($((b-a+1)) frames)"
done 3< $OUT/ranges.txt
echo ALL_DONE
