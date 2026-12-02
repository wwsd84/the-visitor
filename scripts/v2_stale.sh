#!/bin/bash
# Remove rendered shots (and their chunks) so render_full.sh renders them again: scripts/v2_stale.sh <outdir> id [id ...]
D=$1; shift
for id in "$@"; do
  for f in "$D"/[0-9][0-9]_"$id".mp4 "$D"/[0-9][0-9]_"$id".c*.mp4 "$D"/[0-9][0-9]_"$id".chunks.txt; do [ -e "$f" ] && rm -f -- "$f" && echo "stale $f"; done
done
