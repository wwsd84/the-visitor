#!/bin/bash
# Put the finished Six Hours delivery on the `film` branch (Git LFS), in six-hours/, next to The Visitor.
# Uses a separate worktree, so main's checkout is untouched. Run after finish_delivery.sh.
#   scripts/upload_film_v2.sh
set -euo pipefail
cd "$(dirname "$0")/.."
D=out/v2_deliver
S=story/video2-six-hours
for f in "$D/Six_Hours_1440p.mp4" "$D/shorts/teaser.mp4" "$S/Six_Hours.en.srt" "$S/upload-package.md"; do
  [ -s "$f" ] || { echo "missing $f"; exit 1; }
done
W=$(mktemp -d /tmp/film-wt-XXXX)
git fetch -q origin film
git worktree add -q "$W" origin/film
trap 'git worktree remove --force "$W"' EXIT
cd "$W"
git checkout -q -B film origin/film
git lfs install --local >/dev/null
mkdir -p six-hours/shorts
cp "$OLDPWD/$D/Six_Hours_1440p.mp4" six-hours/
rm -f six-hours/shorts/*.mp4  # drop Shorts that are no longer in the delivery
cp "$OLDPWD"/$D/shorts/*.mp4 six-hours/shorts/
cp "$OLDPWD/$S/Six_Hours.en.srt" "$OLDPWD/$S/upload-package.md" six-hours/
cp "$OLDPWD"/$S/thumbnail_*.jpg six-hours/
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 six-hours/Six_Hours_1440p.mp4 | awk '{printf "%d:%02d", $1/60, $1%60}')
SHORTS=$(cd six-hours/shorts && ls *.mp4 | grep -v teaser | sed 's/\.mp4$//; s/.*/`&`/' | paste -sd, - | sed 's/,/, /g')
cat > six-hours/README.md <<EOF
**Six Hours**: a short documentary about what would happen if we spotted an asteroid six hours before it hit, and how often that has already happened.

### Downloads
- \`Six_Hours_1440p.mp4\`: the film, 2560×1440, 30 fps, $DUR, English stereo mix (−14 LUFS)
- \`Six_Hours.en.srt\`: subtitles
- \`shorts/\`: vertical 1080×1920 Shorts ($SHORTS) and a 20-second 1440p \`teaser.mp4\`
- \`thumbnail_*.jpg\`: thumbnail options
- \`upload-package.md\`: titles, description, chapters, tags, pinned comment and credits

Archive images and footage are credited in the film and in \`upload-package.md\`. The fictional alerts are marked DRAMATIZATION on screen.
EOF
# root README: point to both films
if ! grep -q "six-hours/" README.md; then
  printf '\n---\n\n**Six Hours** (the second film) is in [`six-hours/`](six-hours/README.md).\n' >> README.md
fi
git add -A
git status --short
git commit -qm "Add Six Hours: the 1440p film, Shorts, teaser, subtitles, thumbnails and upload notes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01SCBrBysmMkUe9uWyCFejoG"
for i in 1 2 3 4; do git push -u origin film && break; sleep $((i * 4)); done
git lfs ls-files | grep six-hours
echo UPLOADED
