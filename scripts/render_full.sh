#!/bin/bash
# Render the full film shot by shot (resumable): out/full/NN_id.mp4
cd "$(dirname "$0")/.."
OUT=${OUT:-out/full}; mkdir -p $OUT
python3 - <<'PY' > $OUT/ranges.txt
import re, json
t = open('src/full/timeline.ts').read()
for i, s in enumerate(json.loads(re.search(r'SHOTS = (\[.*?\]);', t).group(1))):
    print(f"{i:02d}_{s['id']} {s['from']} {s['from'] + s['dur'] - 1}")
PY
while read name a b; do
  f=$OUT/$name.mp4
  if [ -s "$f" ]; then echo "skip $name"; continue; fi
  s=$(date +%s)
  # Retry a crashed shot (browser out of memory) with fewer parallel tabs.
  for c in ${CONC:-3} 2 1; do
    npx remotion render FullFilm "$f.part.mp4" --frames=$a-$b --muted --crf=17 --log=error --timeout=300000 --scale=${SCALE:-1} --concurrency=$c \
      && mv "$f.part.mp4" "$f" && echo "done $name in $(( $(date +%s)-s ))s ($((b-a+1)) frames)" && break
    echo "retry $name with concurrency below $c"
  done
done < $OUT/ranges.txt
echo ALL_DONE
