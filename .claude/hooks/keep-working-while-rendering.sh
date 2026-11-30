#!/usr/bin/env bash
# Stop hook: if a render or encode is still running, send Claude back to work once instead of idling.
input=$(cat)
# Second stop in a row: let it through, so this can never loop.
if printf '%s' "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then exit 0; fi
running=$(pgrep -af 'remotion render|remotion still|ffmpeg|render_full\.sh|finish_delivery\.sh|make_shorts\.py|git lfs push|git push' | grep -v pgrep | head -3)
[ -z "$running" ] && exit 0
cat <<JSON
{"decision":"block","reason":"A render, encode or upload is still running in the background. Before stopping, follow the CLAUDE.md rule 'While something is rendering, keep working': find useful work that does not depend on that output (next scene, script, assets, captions, thumbnails, metadata, checks of finished shots, the next video) and do it. Stop only if nothing useful is left, and say what is still running."}
JSON
