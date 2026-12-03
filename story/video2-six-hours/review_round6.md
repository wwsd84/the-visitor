# Six Hours: review round 6 (fixes from the round-5 cold review)

The round-5 cold reviewer scored the 1440p render shot by shot. Everything under 6 was rebuilt with a different technique; the 5s got the specific change the reviewer asked for.

| Shot | Round-5 score and complaint | Change |
|---|---|---|
| Shock wave (31), 3 | The dust front was the Redoubt ash cloud stretched 1.7× and tiled four times: smeared vertically, stepped along its top, with soft round blobs in front | A real haboob: the Taji, Iraq panorama (2006, public domain), matted by `scripts/haboob_matte.py` (wires, masts and the pole removed with black-hat/top-hat fills, the sky keyed on the dust's warm cast and density, headroom above the crest). It is used at its own proportions, as two overlapping cards (one mirrored) that grow as the wall approaches; it rises behind the skyline and swallows the city. The wall's top edge had been a hard line: texture wrap bled the solid foot into the top row (now clamped). The particle puffs only appear when the front is close. |
| Airburst (29), 4 | After the flash, seven seconds of a static trail | What is left of the rock keeps burning: a glowing cloud at the burst point that rises and cools from white-hot through orange to dull red, lighting the city warm from above while the daylight under the trail dims. The trail widens through the shot. |
| Empty room (32), 4 | The glass left in the frame was white vector outlines with drawn cracks | First pass: outlines and cracks removed, the remnants kept as filled shapes. On the 1440p check those read as flat grey cut-outs, so the frame is now simply empty: the glass on the floor and its glints tell what happened, and warm dust drifts in through the open frame. The flying glass in 10 keeps its full treatment. |
| Sun approach (18), 4 | A flat orange disc, a CG potato | Rebuilt on the real Sun in ultraviolet (SDO AIA 171, NASA/SDO), with a feathered corona; the rock crosses it as a small notch. 11, 35 and 36 use the same real Sun. |
| 2019 OK (13, 15), 5 | A tiny Earth inside a huge dashed ellipse, 80% black | Earth and Moon drawn larger (the frame says NOT TO SCALE); the orbit plane is a faint lit disc with range rings every 100,000 km; the framing fills the orbit; a MOON'S ORBIT label. In 15 the rock's label no longer collides with the 70,000 km gap label. |
| Trajectory (03), head-on (12), 5 | Mostly black frames | A real Milky Way panorama behind both, bright enough to read, laid so the band crosses the view. |
| ATLAS (34), 5 | A night globe with nothing beside it | The globe moves left; the right half is an all-sky map of one night: survey fields tile the dark sky as the night goes on, the counter runs to 100%, and the patch around the Sun stays empty all night ("THE SUN · NEVER COVERED"). It carries both halves of the line. |
| Dart comparison (25), 5 | "WHAT WE HAVE: 3 HOURS" while the clock read −2:03 | The countdown's keyframe at the city alert moved from −2:00 to −2:30, so the clock reads about −2:40 when the narrator says "with three hours". Every shot that shows the clock (24 to 28) re-rendered. |
| Control room (16), 5 | The DRAMATIZATION tag sat on the candidates monitor's text | The tag has a solid backing in this shot. |
| Twilight blink (20) | The DETAIL caption crowded the tag at bottom-left | Moved to the top-right under the exposure readout, on a backing. |
| Confirmation list (21) | A scan hairline swept the list: it read as a rendering fault | Removed. |
| Tunguska (30) | The file card's rows never finished typing before it left | That card types at twice the speed, so every row lands. |
| Control room, empty (38) | The dead wall behind the desks was a blank panel | A framed print of the Rubin Observatory's Trifid Nebula first-look image (NSF–DOE Vera C. Rubin Observatory) hangs on it, so the wall reads as a real room. |
| Blink shots (01, 20) | (found on the 1440p check) A "readout line" swept down the frame every exposure, darkening the area below it: a 2 Hz strobe that read as a fault, as the hairline in 21 had | Removed; the hot pixels and the faint bad column stay. |
| Dart comparison (25) | (found on the 1440p check) "WHAT WE HAVE: 3 HOURS" lands while the clock reads −2:38 | The card reads "WHAT WE HAVE · LESS THAN / 3 HOURS". |
| Tunguska (30) | (found on the 1440p check) the small lines under 80,000,000 sat straight on the busy 1929 photograph | They get a solid backing, as the warning pop has. |
| Credits (40), upload notes | | The shock-wave front is credited to the Taji haboob photograph (Ahodges7, Wikimedia Commons, public domain). Solar System Scope (CC BY 4.0) is credited for the Earth, Moon and Milky Way maps, which had been missing. |

Left as they are: 17 (the 60 m rock already has contact shadows; the scan's fine detail at that scale is a known limit); the intentional flashes the detector finds in 09, 10 and 29.
