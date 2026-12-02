# Six Hours — visual review, round 1 (no re-render)

Frames were pulled from the existing half-res preview (`out/v2_prev3`, 37 of 41 shots). Four frames per shot. Score out of 10 against the bar "would this pass in a LEMMiNO / Kurzgesagt-tier upload".

## Scores

| # | Shot | Score | Why |
|---|------|------:|-----|
| 00 | coldOpen | 6 | Phone + room read as real; black text cards fine |
| 01 | blink | 3 | Near-empty black frame with a tiny circle; reads as a placeholder |
| 02 | controlRoom | 5 | Room is OK; mannequin from behind for the 1st of 3 times |
| 03 | trajectory | 2 | A dot, a dashed line and a blue circle. Cheapest-looking shot in the film |
| 04 | dashcam | 3 | Cone trees, box buildings, flat road. Video-game 2005 |
| 05 | title | 6 | Works; smoke trail a bit lumpy |
| 06 | tc3 | 3 | First 3/4 is an empty gradient with a flat ground; only the meteorite photo is good |
| 07 | impactMap | 7 | Photoreal globe, clean |
| 08 | scale | 4 | Objects floating in a black void |
| 09 | chelyabinsk | 4 | Box city on a flat plane; the archive photo card at the end is good |
| 10 | window | 3 | Empty box room, black box "speaker", shards barely visible |
| 11 | blindSun | 5 | Clear diagram, plain |
| 12 | headOn | 3 | Starfield + two circles, again |
| 13 | ok2019 | 6 | Clean 3D Earth–Moon |
| 14 | staticDot | 3 | Starfield + one circle, again |
| 15 | okMiss | 6 | Good push to Earth |
| 16 | controlRoom2 | 5 | Same mannequin, 2nd time |
| 17 | size60 | 5 | Better: pitch + rock, still a void |
| 18 | sunApproach | 4 | Repeat of blindSun |
| 19 | dawnDomes | 8 | Real ESO photo |
| 20 | blink2 | 3 | Starfield + circle, 4th time |
| 21 | neocp | 3 | Dim, unreadable table |
| 22 | probability | 5 | OK; orbit lines thin |
| 23 | nightEarth | 7 | Good globe |
| 24 | corridor | 7 | Strong |
| 25 | dartCompare | 2 | One white bar on a dark background for 15 s |
| 26 | cityPhones | 2 | Floating rectangles of dots; no buildings readable |
| 27 | phoneAlert | 5 | Repeat of the cold open, darker |
| 28 | observerWatch | 5 | Mannequin, 3rd time |
| 29 | airburst | 4 | Plume OK; lollipop trees on a flat plane |
| 30 | tunguska | 6 | Reconstruction weak, archive photo strong |
| 31 | shockwave | 3 | Mush clouds over a flat field with lollipop trees |
| 32 | emptyRoom | 3 | Same empty box room |
| 33 | rubin | 8 | Real ISS + Rubin imagery |
| 34 | atlas | 5 | Globe fine; dome silhouette insert weak |
| 35 | surveyor | 6 | Render good; diagram plain |
| 36 | percent | 3 | Dot grid |

## The pattern

Everything that scores 7+ is either **a real photograph / archive footage** or **the photoreal globe**.
Everything at 2–4 is one of three things:
1. **Procedural primitives standing in for the real world**: cone trees, box buildings, box rooms (dashcam, chelyabinsk, tc3, window, emptyRoom, airburst, shockwave, cityPhones).
2. **Near-empty starfields**: blink, headOn, staticDot, blink2, trajectory (5 shots, ~35 s of black).
3. **Flat 2D data screens**: dartCompare, percent, neocp.

## Drastic changes (not tweaks)

1. **Every procedural landscape is replaced by a real photograph.** 16k CC0 HDR panoramas (Poly Haven) are reprojected to 16:9 photo plates, and the 3D fireball, plume, dust wall and glass are composited on top, lit by the same panorama.
   - dashcam → `stierberg_sunrise` (snow road at sunrise)
   - chelyabinsk → `passendorf_snow`
   - tc3 → `qwantani_dawn`
   - window / emptyRoom → `small_empty_room_1` (real room, real window)
   - airburst / shockwave / cityPhones → `sunset_jhbcentral`, the same city seen from the cold open's window, so the fictional city is one real place throughout
2. **The starfield shots become real telescope data.** Fields are cut from the real Rubin image, rendered as negative survey frames with real noise. The trajectory shot is rebuilt as 3D Earth approach.
3. **The data screens are rebuilt.**
   - dartCompare: full-bleed real DART imagery with huge kinetic numbers.
   - percent: a 3D inner solar system with thousands of asteroids, 40% lit.
   - neocp: full-screen and legible.

## What was rebuilt (round 1 → round 2)

| Shot | Before | Now |
|------|--------|-----|
| dashcam | cone trees, box blocks | real snowfield at sunrise (stierberg_sunrise), fireball composited, dashcam overlays |
| chelyabinsk | box city on a plane | real snowfield with the Sun in frame (passendorf_snow) |
| tc3 | empty gradient | real pre-dawn plateau (qwantani_dawn) with stars |
| window / emptyRoom | box room, black box | real room and window (small_empty_room_1); flash through the glass, glass shards with glints, settled shards and dust after |
| airburst / shockwave | lollipop trees on a plane | the cold open's real city skyline (sunset_jhbcentral); plume and dust wall rise from behind the buildings via a sky mask |
| cityPhones | floating dot grids | real night facade; each window lights from inside with its real frames and blinds |
| blink / headOn / staticDot / blink2 | sparse fake starfield | real Rubin survey data (Virgo cluster, CC BY 4.0), monochrome, per-exposure jitter |
| trajectory | dot + dashed line | 3D: photoreal Earth, scanned rock, the orbit run forward to the impact point |
| scale / size60 | objects in a black void | outdoors on an apron under a real sky |
| sunApproach | repeat of the blind-spot diagram | hero shot: the 60 m rock, dark side toward us, in front of the Sun |
| neocp | dim, unreadable | full-size, legible list with follow-up requests |
| dartCompare | one white bar | real DART image, day counter, then a ×1,224 zoom into the flight until 3 hours is visible |
| percent | dot grid | 3D inner solar system, 2,400 orbits: found vs still out there |
| controlRoom2 | 2nd identical back view | low angle from the screens, the face lit by the monitors |
