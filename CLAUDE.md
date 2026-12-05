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

## When a shot fails review: drastic change, never a tweak

The aim is to clear 7 in one or two rounds, not to creep up over dozens of reviews.

- Every shot under 7 gets a **fundamentally different approach** in the next round. Change at least one of these:
  - the source (new real footage or a new photo plate);
  - the composition or camera angle;
  - the core technique.
  Adjusting the parameters of the same build doesn't count.
- Aim each change at **+2 points or more**. If a planned change would plausibly gain only half a point, it isn't drastic enough: pick a bigger one.
- **Fix the main complaint first.** Ask the reviewer what one change would most raise the score, and make that change the centre of the rebuild.
- **Two strikes.** If a shot misses 7 twice with the same concept, throw the concept out. Re-storyboard the moment with a different idea, a different shot, or real archive footage, or cut it and cover the line another way.
- Before rendering, compare the new stills side by side with the failed ones. If a cold viewer couldn't tell at a glance that it's a different shot, it isn't drastic enough.

## Quality bar: push every shot to the highest level, whatever the effort or time

1. **Score every shot.** After each pass, score every shot /10 against LEMMiNO / Kurzgesagt-tier reference frames (story/<video>/review_*.md). Nothing ships below 7. A shot under 6 is rebuilt with a different technique, not tuned.
2. **Real beats synthetic.** Anything real (landscape, city, room, sky, object) uses real photography, archive footage or photogrammetry scans first (Poly Haven CC0 plates and scans, NASA/ESA/ESO archive). Procedural primitives (boxes, cones, spheres) are for diagrams only.
3. **Look at every shot before calling it done.** Contact sheet with at least 4 frames per shot, plus first/last frames and every flash peak; black-frame detection; check for clipping and hard edges. Never report a render as good without having looked.
4. **Iterate on stills, not renders.** Test single frames (scripts/stills.mjs) after every change; a full render is never the way to find out how something looks.
5. **Independent review each round.** A separate reviewer agent scores the contact sheets cold, without the builder's reasoning, before a preview goes to the user.
6. **Reference first.** Gather 3–5 real reference frames per scene before building it; compare side by side.
7. **Variety.** No composition or camera angle more than twice in a film.
8. **Legible at phone size.** Check all on-screen text at a 540p downscale; minimum sizes; no thin labels on busy backgrounds.
9. **Sound gets the same rigour.** Recorded effects only, synced to on-screen events by frame; music licensed; loudness measured (−14 LUFS).
10. **No time or effort cap.** If a better technique exists, use it. Render the final at full resolution and review that too.
11. **Machine guardrails.** Heavy source assets live outside public/ (the bundler copies public/ on every render); clear stale /tmp/remotion-webpack-bundle-* dirs during long renders; check free disk before starting one.
