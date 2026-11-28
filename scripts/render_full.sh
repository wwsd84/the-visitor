#!/bin/bash
# Render the full film shot by shot (resumable): out/full/NN_id.mp4
cd "$(dirname "$0")/.."
mkdir -p out/full
python3 - <<'PY' > out/full/ranges.txt
import re, json
t = open('src/full/timeline.ts').read()
for i, s in enumerate(json.loads(re.search(r'SHOTS = (\[.*?\]);', t).group(1))):
    print(f"{i:02d}_{s['id']} {s['from']} {s['from'] + s['dur'] - 1}")
PY
while read name a b; do
  f=out/full/$name.mp4
  if [ -s "$f" ]; then echo "skip $name"; continue; fi
  s=$(date +%s)
  npx remotion render FullFilm "$f.part.mp4" --frames=$a-$b --muted --crf=17 --log=error --timeout=240000 && mv "$f.part.mp4" "$f" && echo "done $name in $(( $(date +%s)-s ))s ($((b-a+1)) frames)"
done < out/full/ranges.txt
echo ALL_DONE
