# Six Hours: review round 5 (the 1440p final)

Every shot of the 1440p render was checked as it landed: frames from start, middle and end, chunk boundaries, and the flash detector. Problems found and fixed before the cold review:

| Shot | Problem found | Change |
|---|---|---|
| Trajectory (03) | The orbit line was missing for the first four seconds, then appeared at full length at the chunk boundary | A three.js buffer bug: `setFromPoints` reuses the first buffer it allocates, so a line could never grow past its first length (and a shorter one kept its old tail). The line now keeps a fixed point count and grows as intended |
| Probability (22) | A red "hit" line grazed Earth and ran on past it | Same buffer bug: the line kept the tail of an earlier, longer miss. Hits now end at the planet |
| Confirmation list (21) | The list sat in the top-left with the lower half of the frame empty; the follow-up list was 21 px (unreadable at 540p) | Panel moved down and enlarged (44 px rows), follow-up list at 29 px, gentler push-in so nothing leaves the frame |
| Phone alert (27) | The lock screen read 05:52 for the whole shot while the countdown ran from −1:22 to −0:12 | The lock screen tells the countdown's time (impact at 07:52 city time, so 06:30 → 07:40) and the alert's stamp ages ("40m ago") |
| Tunguska (30) | The fact card hung over Kulik's photograph and competed with the 80,000,000 count it repeats | The card leaves as the photograph arrives |
| Empty room (32) | The flash detector caught five one-frame flashes, seven frames apart: every glass glint on the floor peaked on the same 7-frame beat, a strobe | The shards lying in the aftermath catch the light slowly, each at its own rate, and smaller; the flying shards in 10 keep their quick flashes |
| Credits (40), upload notes | Still credited the Redoubt photo as the airburst's column | The Redoubt photo is now the shock wave's dust front; the Chelyabinsk trail credit notes it is mirrored and composited for the airburst |
| Thumbnails | A and B predated the room and trail rebuilds; D showed the old column | All re-rendered; D shows the rock an instant before it bursts. B (the Chelyabinsk fireball) now leads: D reads grey and flat at thumbnail size |

Checked and left as they are: the readout line sweeping down the survey frames (20, intentional, as in 01); the flashes the detector finds in 09 (meteor flicker, the ×30 card), 10 (the window breaking) and 29 (the ×1,000 card landing).
