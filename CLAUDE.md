# Working rules for this repo

## While something is rendering, keep working

Renders, encodes and uploads here take minutes to hours. Never sit idle waiting for one.

- Start long jobs in the background (resumable: `scripts/render_full.sh` skips finished shots and chunks).
- While a job runs, find useful work that does not depend on its output and finish it. In rough order:
  1. Check what has already finished (frame counts, stills, contact sheets) and fix problems found.
  2. Next steps that are ready now: captions/SRTs, thumbnails, titles, descriptions, upload notes, credits.
  3. Script, research, storyboards and assets for upcoming scenes or the next video.
  4. Code cleanups and scripts that make the next render faster or safer.
- Don't edit anything the running job is reading in a way that changes its output mid-render (a change that only affects frames it has already passed, or a different shot, is fine).
- Don't start a second heavy render alongside one that is running unless the machine has spare cores; it slows both.
- When the job finishes or is killed at the time limit, verify it and restart or continue right away.
- Stop only when nothing useful is left, and say what is still running.

A Stop hook (`.claude/hooks/keep-working-while-rendering.sh`) enforces this: if a render, encode or upload is still running, the first attempt to stop is sent back with this reminder.
