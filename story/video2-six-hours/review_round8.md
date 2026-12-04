# Six Hours: review round 8 (the set pieces the round-6 cold review scored lowest)

Round 7 fixed concrete defects and left the lowest-scoring set pieces for a rebuild. Round 8 is that rebuild. Every one of these shots was rebuilt with a different technique, not tuned. Real photography and footage replaced CG wherever possible.

| Shot | Round-6 score and complaint | Round-8 rebuild |
|---|---|---|
| 02 control room, outside (4) | A CG building | ESO's 360° panorama of the Paranal control building under the Milky Way (ESO/M. Zamani, CC BY 4.0). It is reprojected per frame into a slow camera turn (`scripts/r8_exterior.py`, `scripts/pano_view.py`), with one window lit from inside: warm and cool light behind blind slats, and a faint spill. |
| 16 console at night (6) | CG desks | The VLT Antu console photograph (E. Facon/ESO) relit as night: room light off, each screen's emission spread as a blurred light map in linear light (`scripts/r8_console.py`). The candidate list is drawn live onto one real monitor through a homography (`src/v2/RealRoom.tsx`), with a glass reflection over it. |
| 28 the observer's desk (4) | CG room; the window stayed at dawn while the clock said morning | A real operator's desk in daylight (ESO/M. Zamani). It is morning, which matches the clock. The corridor plot, the countdown (driven by the film's clock, so it matches the overlay minute for minute) and a defocused IMPACT WARNING are on the real monitors, with the window's sheen on the glass. |
| 38 the room today (5) | CG room | The real VLT control room on an ordinary night (ESO 360° panorama, `scripts/r8_room.py`), labelled REAL PHOTO. The DRAMATIZATION tag is removed. |
| 26 the city wakes (4) | Window lights pasted on a CG/HDRI skyline | A real photograph of apartment towers before dawn (Mostafa Meraji, CC0). `scripts/r8_city.py` finds all 166 windows and writes two plates: one with every window dark (the photo's few lit ones put out), and one with every window lit from its own pixels, so each room keeps its own curtains and frame. In the shot (`src/v2/CityWake.tsx`) a phone's cold glow appears in a dark room. The room light then follows in 78% of windows, catching with a stutter and spilling over the sill, tower after tower. |
| 29 airburst (3) | The climax was a white wash with no direction | Light from the burst point now rakes the facades: directional relief maps from the plate (`scripts/r8_airburst_maps.py`), glints sweeping the window glass, a highlight band moving across the tower, and god rays (a zoom blur of the sky's own cloud detail from the burst). These run before the white-out and after it in the ember light. |
| 04 dashcam (5) | A reconstruction of a dashcam, under the caption "THIS ONE WAS REAL" | **Real footage**: a dashcam recording of the Chelyabinsk fireball, Magnitogorsk, 15 February 2013 (Noo4891, Wikimedia Commons, public domain). It plays at 1.2× so that the real flash lands on frame 80, and the caption follows it. The camera's own date stamp stays in (its clock was ten minutes off). The road noise of a car replaces the footsteps in the snow. |
| 06 2008 TC3 over Sudan (5) | The plate was grassland with mesas | A bare desert pan (Poly Haven `aarfontein_pan`, CC0) graded to pre-dawn. It is flat and empty, like the sand of the Nubian strewn field, with low hills on the horizon. The meteor and its trail were re-lit by the new environment. |
| 40 credits | | ESO control-room images, the Parand photograph and the Magnitogorsk dashcam are added. The same goes for the upload description and `archive_manifest.json`. |

## Builder's check (stills and 1440p frames)

- 02: reads as a real place at once. The lit window is the only sign of the story.
- 04: the strongest change in the film. Real footage under "THIS ONE WAS REAL" now means what it says.
- 06: a desert before dawn. The ground is very dark, and the scrub on the far horizon is the only thing that is not Saharan.
- 16, 28: real rooms, with the screen content sitting in the monitors' perspective. In 28 the big monitor closest to the lens is blurred, as its depth calls for.
- 26: the city waking is legible at 540p: first points of cold light, then the rooms.
- 29: the post-flash frames are still mostly white for about half a second (by design: the flash), and the raking light carries the build-up.
- 38: a real photograph with a slow pan. The REAL PHOTO tag is small on the light floor but legible.

## Round-8 cold review (1440p renders, contact sheets plus frames the reviewer pulled itself)

Scores: 02 6 · 04 6 · 06 6 · 16 5 · 26 5 · 28 5.5 · 29 3.5 · 38 6 · 40 6. The round-6 scores for the same shots were 02 4 · 04 5 · 06 5 · 16 6 · 26 4 · 28 4 · 29 3 · 38 5. The real material raised the floor; nothing reached 7.

The reviewer's verdict: the real archive material is where the film looks most professional. Composites still give themselves away through lighting (an evenly lit facade under a pre-dawn sky, exposure washes instead of point-source flashes). Graphics are too dense for their timing. 29 is the weakest image in the film, and it now follows real footage of the real event.

Fixed straight after the review:

| Shot | Complaint | Change |
|---|---|---|
| 06 | The drawn desert and fireball carried no tag between two REAL PHOTO cutaways (a labelling error) | RECONSTRUCTION tag. Dramatization tags now step aside wherever a real photo is cut into a dramatized shot. |
| 06 | "19 hours" said twice (card and pop); the card covered the real meteorite photo | The card drops its WARNING row and leaves before the fragment photo. |
| 28 | The chair's sign reads "3P6 TELESCOPE OPERATOR" (ESO captions the photo as Paranal, but the sign names another telescope, not our survey) | The lettering is painted out (`scripts/r8_desk.py`); the blank sheet and its ESO logo stay. |
| 28 | "UNTIL IMPACT" illegible over the bright blinds at 540p | A soft dark pool under the clock in this shot (`clockScrim`). |
| 04 | The caption was readable for about 1 s before the cut; a flat grey slab behind it | The flash moves to frame 52, so the caption holds the last 1.5 s. A soft dark pool replaces the box. The push keeps the camera's date stamp in frame. |
| 26 | Day-lit facade under a twilight sky; phone glows read as specks | Facade down about 1 stop under a cool blue cast. The phone screens are twice the size, with a brighter glow. |
| 16 | The chapter title sat on the candidates list; the insert was too crisp | The list comes up after the title has gone. The insert is softened to the photo's sharpness. |
| 29 | The remnant was a soft orange disc; the flash a flat global white; the trail flat beige | Rebuilt: see below. |
| 29, 31, 32 | The clock dropped from −H:MM to a bare "0" | It reads 0:00. |
| 40 | A 10 s wall of small grey text; "made by hand" nearly invisible | Two pages, 27 px type in a brighter grey. The made-by-hand line is warm and legible. REAL/FICTION is lower in frame. |

Not changed, and why:
- **28, empty chair:** the film shows no people except as statues or silhouettes, and the empty chair is the observer's point of view.
- **38, still panorama:** its length is set by the narration.
- **06, "19 hours":** the figure used by NASA and in the coverage of the event; discovery at 06:39 UTC to impact at 02:46 UTC is 20.1 h, so "about 19 hours" understates slightly. Kept as sourced.
- **"13 asteroids":** checked and correct. The reviewer counted 11 by the end of 2024; ESA's NEO Coordination Centre newsletter of October 2026 names 2026 RW1 (6 September 2026, Indian Ocean) as the 13th asteroid detected before impact, with 2026 JN4 (May 2026, Australia) before it.
- **29:** rebuilt from scratch straight after this review (below).

## 29 rebuilt (round 9)

The reviewer's brief: a small overexposed point crossing the sky in 2–3 s, light and shadows swinging as it passes, the camera's exposure pumping, a white sunlit train, and a core that fades rather than an orange disc. The new shot (`src/v2/Airburst.tsx`) drops the 3D fireball and builds everything in 2D over the real plate, with the plate's own matte holding the buildings in front of the sky effects.

| Element | How |
|---|---|
| The point | A hard white point with bloom and a horizontal lens streak, crossing from the left edge to a point right of the tower in 2.2 s. It brightens steeply and flares twice as it breaks up. A short ionised wake trails it. |
| Timing | The burst lands on "explodes" in the narration (frame 67 of the shot, `AB_BURST`). Two fragments go off after it (frames 76 and 86). |
| Swinging light | Six rake maps of the plate's own relief, lit from 160° to 35° (`scripts/r8_airburst_maps.py`), crossfaded by the point's direction from the buildings. The tower's glass highlight and the window glints follow the point. |
| Moving shadows | Shafts of light through the air: the open sky round the point, radially blurred out from it on a canvas every frame. The buildings block it, so the tower and the white block throw dark wedges that swing as the point moves. |
| Auto-exposure | The camera chases the light with a lag: the flash blows out before the exposure clamps, the city drops to near-silhouette for about a second after the burst, then recovers. |
| Burst and core | A bright point that blooms and fades over about 4 s, cooling slightly. There is no disc and no flat global white: the glare falls off from the burst point. |
| Train | The real Chelyabinsk train, regraded white (`chelyabinsk_trail_white_flip.png`: the blue sky showing through its thin parts removed, soft sunlit shading kept). A graduated grade darkens the sky so it reads. |
| Sound | The music drains away while the point crosses (the real one was silent), holds low through the burst, and returns over 2.5 s. The rumble lands on the burst. |


## Round-9 cold review (1440p renders; the reviewer pulled its own frames)

Scores: 29 5 (was 3.5) · 06 6.5 · 16 6.5 · 26 5.5 · 28 7 · 31 6 · 32 6 · 40 7.

29 complaints, and the changes made:

| Complaint | Change |
|---|---|
| From f60 to f100 the tower turns into a smooth grey cylinder (the haze and the glass highlight washed out the photo) | The light shafts now run at full strength only in the open sky, behind the buildings. In front of them they are a thin haze at 40%. The tower's highlight is a third as strong. |
| The flash is weak, then the city dips darker than before the blast ("an eclipse") | The burst clips the sensor for about 8 frames, falling off from the burst point (not a flat white). The exposure dip is kept (the round-8 reviewer asked for it) but its depth is halved. |
| The back half is a static plate; the pre-flares read as flicker | A slow handheld drift throughout, a jolt at the flash, and the train drifting and climbing on the wind. The flares now rise over 4 frames and decay over 7. |
| The foreground windows glow flat white | The glints are half as strong at the flash. |

Other fixes: 26's phone light now falls on the ceiling and wall above a small phone of varied size and angle, instead of a centred blue dot. 16 and 28 get a stronger dark pool under the clock.

Not changed, and why:
- **06, scrub on the horizon; the reused Chelyabinsk trail:** the plate is the barest desert pan Poly Haven has. There is no photograph of TC3's own trail, and the shot is tagged RECONSTRUCTION. Its dead holds sit under narration.
- **31, the overlay fades in at its first frame:** correct. The real Tunguska map (30) comes between 29 and 31 and carries no clock.
- **32, its first frame is a flat brown:** the dust of the front, carried over the cut from 31; it clears in under a second.
