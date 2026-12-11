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

## Round-10 cold review and rebuild

A fresh reviewer scored the six shots still under 7 (1440p renders, frames it pulled itself, no builder notes): 29 3.5 · 31 4 · 06 5.5 · 26 5.5 · 32 5.5 · 16 6.5. It judged 29 and 31 as breaking the illusion at the climax, and said tuning could not fix 29.

One claim was wrong and is not acted on: that 26 (night) and 29 (day) are under two minutes apart. 26 is at −2:30, which is 08:22 local time (discovery 04:52 at −6:00). Impact is at 10:52, so night before dawn and morning daylight are consistent.

| Shot | Complaint | Rebuild |
|---|---|---|
| 29 airburst (3.5) | 2D sprites over a still; a soft grey bloom that never clips; the head survives its own burst; flat sound | **New technique: the event shown only through its light**, inside the real room of shots 10 and 32 (`src/v2/WindowLight.tsx`). The room is fitted as a box to the rectilinear plate (camera 1.5 m, window wall 2.0 m, left wall −0.95 m, the door's four panes). Every frame a 960×540 light map is ray traced: each surface point is lit only if its line to the fireball passes through a pane and misses both curtains, so the mullions and the curtain throw hard shadows that sweep across the wall and floor as it crosses (it is never seen: it is outside the window's view). The same test marched along each camera ray draws the beams in the air. The map multiplies the photograph (colour-dodge), so the burst clips the sensor and the room's own texture carries the light. After the burst the light cools and fades with the window's shape still on the wall. |
| 31 shock wave (4) | A haboob, not a blast; it engulfs nothing and the city comes back clearer; debris like dirt on the lens | **New technique: the wave shown by what it does** (`src/v2/BlastWave.tsx`, `scripts/r10_shock_maps.py`). A shock wave from 8 km up is invisible. It now crosses the real city plate from far right to our roof: 580 detected windows flash and go dark building by building, glitter falls, dust is torn off each roofline and rises through the streets until the far city is lost for good. The camera takes a hard jolt when the wave reaches our roof; paper and shards streak past. The sound follows physics: the far windows go in silence, and the boom, the debris and the glass round us land together on the jolt. |
| 32 empty room (5.5) | Glass intact while shards lie on the floor; flat grey shards; the clock stays on the black | Same room as 29, rebuilt in 2D (`src/v2/EmptyRoom.tsx`, `scripts/r10_room_curtains.py`): the panes are empty with a jagged fringe, the left curtain sways in the draft (cut out and warped strip by strip over the plate with it painted out), dust drifts in, the floor glass is broken edges and glints. The picture, the clock and the tag fade to black together. |
| 26 city wakes (5.5) | Day-for-night facade; one repeated phone sprite; dead left third | Facade crushed about 1.5 stops so it is lit by its own windows (stronger spill), phones in three colour temperatures with their own brightness, glow size and flicker, reframed onto the towers. |
| 06 TC3 (5.5) | The fireball runs through the "19 HOURS" title; flat global flash; white cut-out trail | The file card leaves as "Nineteen hours later" starts; the pop moves to the left so the fireball crosses clean sky. The flash lights the sky round the burst and the ground under it instead of lifting the frame. The trail is softened and lit by the dawn. |
| 16 console (6.5) | The inserted list too crisp and black; unreadable at 540p | Four rows at 1.6× the size, the panel's black lifted to the real screens' grey, LCD line structure, softened to match; its light falls on the desk. |

Not changed: 06's plate (the barest desert pan available; the shot is tagged RECONSTRUCTION).

## Round-11: second cold review of the round-10 rebuild, and the changes

A second fresh reviewer scored the round-10 renders: 31 3.5 · 32 4.5 · 29 5.0 · 06 5.5 · 26 6.0 · 16 6.3. The common thread: anything drawn on top of a photograph (shards, pane fringes, white window blocks, streak debris, warped dust) read as fake. Every change below removes a drawn element or replaces it with a photographed one.

| Shot | Complaint (confirmed on crops) | Change |
|---|---|---|
| 31 shock wave (3.5) | White blocks on the facades like missing textures; dark streaks like missiles; greasy dust smears on the tower; dusk light with streetlights at 10:52 a.m. | The plate's dusk sky is replaced (its own sky matte) by a clear winter morning, as on 15 February 2013, and **the real Chelyabinsk smoke train** (Plekhanov, CC BY-SA 3.0) hangs high over the city, pushed back by an air layer. The buildings are graded to late morning. No white flashes (the panes just go dark), glints are single pixels, the debris streaks are gone, the dust has no displacement filter, dust from far roofs sits behind the buildings, the haze stops below the tower's top. Harder jolt with a 3-frame smear. |
| 32 empty room (4.5) | Sawtooth curtain edge (6 px strips); wireframe shards; white glint balls; star-shaped pane fringe | Nothing drawn on the photograph any more: no shards, no fringe. The curtain is moved row by row (1 px), its wall-side edge held, the cloth filling out across the opening and a ripple running down the folds; it only widens over the window, so the painted-out plate never shows. A slow push toward the opening, then black. |
| 29 airburst (5.0) | Never shows the event; the white-out turns the panes to a matte and greys the curtains | **Cut on the flash**: the room carries the build (the light growing and its window shadow sweeping across the wall, its best part), and one frame before the burst it cuts outside to the burst itself over the city, the train behind it. The room never has to carry the white-out. The ×1,000 card gets a darker backing. |
| 06 TC3 (5.5) | Hard grey cut-out trail; the burst a round disc like the moon; credits about 8 px at 960 | The train is screen-blended light, soft-edged (3 px), so it glows over the sky instead of lying on it. The burst glow is half the size and squared in time (a flash, not a disc). All REAL PHOTO tags go from 23/22 px to 28/26 px, the first line bold. |
| 26 city wakes (6.0) | 85% lit in a grid; square halos; phones read as LEDs; clock label missing at frame 0 | About half the flats light, in clusters (whole floors and stacks wake together). The phone rectangles are gone (only their soft light in the room), and the square blurred spill is now a soft round glow. The clock's sub-label stays up when only the value rolls. |
| 16 console (6.3) | Rectangular glow past the bezel; insert too sharp; title ghosting over the list; "CANDIDATES" tiny | The box shadow is gone, the desk spill is halved, the insert is softened to the real screens' focus, the list is fully hidden under the chapter title, "CANDIDATES" is 36 px bold. |
| All of 29–32 | The clock holds 0:00 after impact | It counts on: +0:02 AFTER IMPACT at 31 ("a couple of minutes later"), +0:03 at 32, over a dark scrim on the bright skies. |

## Round-12: third cold review of the impact sequence, and the rebuilds

A fresh reviewer scored the round-11 renders: 31 3 · 29 4 · 06 5 · 16 5 · 32 5 · 26 6. Two claims were checked and not acted on: "×1,000 Hiroshima bombs" is right for this film's 15-megaton hypothetical (Chelyabinsk's ×30 is stated separately in act I), and night in 26 (08:22) against day in 29 (10:52) is consistent. Its point that the clock is frozen in 31 is the h:mm format: +0:02 is two minutes, and it does not tick in seconds.

| Shot | Complaint | Rebuild |
|---|---|---|
| 31 shock wave (3) | A uniform beige fog fading in, no front, no direction; the near tower fogs like the far blocks; no window visibly goes; different weather from 29 | **A visible front built from a real photograph.** The haboob wall (Taji, 2006) rolls in behind the skyline from the right, rising as it comes. In front of the buildings the dust is that photograph's own texture (large-scale shading flattened out), masked per pixel at 320×180 by the arrival map plus a right-to-left sweep and a billowed edge, rising from the streets behind the front; far blocks go first and stay lost. The arrival map is eroded so the dust reaches the near blocks' edges with no clear halo. Each pane glints as it swings out (a bright sliding highlight) and then goes dark, scaled by how bright that pane was in the photograph so dark glass never turns to soot. |
| 29 airburst (4) | Window already white before the flash; the flash a flat parallelogram; overcast grey rooftop, a pinhead fireball; weather differs from 31 | The room is exposed for the outside (darker, the glass not clipped before the light comes); the fireball's path sweeps 52° instead of 28°, so the pane light visibly travels across the wall and floor before the cut. On the roof the overcast is replaced (the plate's sky matte) by 31's clear winter sky; the burst leaves a large warm glow that cools over seconds; the raking light on the buildings is warmer and lasts after the burst. |
| 26 city wakes (6) | Phone light as blurry blobs that don't sit in the windows; muddy facade; static camera | Each phone is the room's own window cut from the lit plate to its exact rectangle, turned cold blue-white with a flicker; the warm room light follows. Facade lifted (0.3 → 0.56); push-in 1.1 → 1.3. |
| 32 empty room (5) | Glass intact, nothing says "after the blast"; curtains barely move | Jagged glass held in the frames, cut from the plate's own pane pixels, each piece reflecting the room at its own tilt; floor shards textured from a real photograph of a broken window in Chelyabinsk (CC BY-SA 3.0); dust through the holes; a dusty light wedge with motes; the left curtain whips in hard and settles into a billow (`scripts/r12_room_glass.py`). |
| 06 TC3 (5) | The meteor on screen in one frame of eight; contrail-like trail; card over an empty plate | Pre-dawn sky with stars. During "we knew exactly where" a dashed track draws to a PREDICTED ENTRY reticle (02:46 UTC, N. Sudan); the green-white fireball comes in along it, bursts on "exploded" with a flash that lights the desert, and its train twists slowly. The TC3 card follows the burst, in larger type; the "19 HOURS" pop has a backing. A distant, muffled boom on the flash. |
| 16 console (5) | The list floated beside the monitor; global exposure lift | The list is corner-pinned onto the real monitor's face as a lit LCD (scanlines, bloom, a blinking cursor), the room dims while only that screen glows onto the desk, and the camera pushes in until the monitor fills most of the frame and NEO? is the hero. |
| 06, 29, 31 | — | Found while building: the vignette helper returns a CSS string, and three shots rendered it as a text node instead of a layer. Fixed. |

## Round 13 (builder notes, before cold review)

Round-12 cold scores: 06 7.0, 16 6.0, 26 6.5, 29 5.5, 31 5.0, 32 6.0. Changes:

- **31 shockwave:** retimed so the front crosses the whole shot (the wave reaches our roof at local 196; the mix follows). The rising top edge is gone (it drew a seam across the tower). Over open sky the dust rises as a billowed crest; over buildings it follows the front. Near blocks keep about 40% dust, so they stay readable. The shot ends on the hit: a partial, textured burst of dust across the lens, with the jolt.
- **29 rooftop:** the train has depth: a diffuse envelope, a grey shaded underside, and a softer core. The fireball is five lobes of hot gas that swell and cool from white to orange. The flash lights the buildings' burst-facing sides with a warm wash that fades over about three seconds, and the rake relief is stronger after the burst. The ×1,000 card has a tight drop shadow instead of the dark radial blob.
- **16 control room:** the list is pinned inside monitor B's lit panel with full perspective; it is matched to the photo's softness and black level. The glow spill is cut, the push is capped at 2×, and the desk is on its own parallax layer. The "UNTIL IMPACT" sub-label under the slam clocks is now 52 px semibold with a shadow.
- **26 / 32:** see fork notes (city phone pools, room glass).

## Round 13 cold scores → Round 14 (builder notes)

Round-13 cold scores: 16 6.0, 26 5.5, 29 4.5, 31 4.5, 32 5.0. The "UNTIL IMPACT" slam sub-labels in 16, 24 and 28 now read at 540p. The reviewer flagged three more things: the slam holds for about 0.75 s; the small corner sub-label is about 6 px at 540p; "+0:02" reads as two seconds.

Round-14 changes:
- **29:** the room carries the approach alone. The light climbs to a fully blown window, with hard shadows sweeping the wall and a flinch, and the shot cuts outside at local 40. The bolide is then seen crossing and flaring for about 0.9 s before the burst. After the burst there is a bigger, longer fireball and a train that billows out, a soft rim light on the burst-facing sides, and a slow push all through.
- **31:**
  - The dust climbs each block from the street with a billowed crest, so the tower is swallowed from its foot instead of veiled all at once.
  - A darker core thickens behind the edge.
  - About 420 tumbling, motion-blurred debris fragments are thrown ahead of the front and toward the lens.
  - The haboob wall is on the horizon from the first frame.
  - The arrival lookup is noise-warped, so block boundaries billow.
  - The shot ends buried in the cloud.
- **32 (fork B):** the dusty real city (the 31 plate) now shows through the holes, with three dust layers and grit at three depths. The remnants refract it, the specular rims are stronger, and there is a strong first billow that settles.
- **16 (fork A):** levels to true black, practical bloom, a barrel-warped phosphor screen with glass reflections, and a push from frame 0.
- **26 (fork A):** rewritten at plate resolution. Real curtains under varied room light (lamp, ceiling, tube, TV), occasional silhouettes, hand-held phone points, and a blue-hour facade.
- **Clock:** the post-impact clock now reads "+2 MIN" / "+3 MIN".

## Round 14–15 cold scores → Round 16 (builder notes)

Round-14 cold scores: 16 6.0, 26 5.0, 29 5.0, 31 4.5, 32 6.0. Round 15 tuned the same techniques and scored 16 6.5, 26 5.5, 29 5.0, 31 3.0, 32 6.0.

Five rounds of procedural dust for 31 (noise masks, painted fronts, textured cards) never got past 5; the reviewer kept seeing a flat, blotchy 2D layer. Rule 1 says a shot under 6 is rebuilt with a different technique. So with the user's go-ahead, round 16 replaces the procedural smoke with **real footage**: NASA's 4K causeway camera at an Artemis launch ("Causeway Main Launch dust removal", NASA Image and Video Library, public domain).

The cloud is keyed off its flat blue sky by `scripts/r16_dust_key.py`. The key fits a sky model per frame, separates by chroma distance and fills holes. The launch towers and birds are painted out. The cloud is then graded by luminance onto a dust or smoke ramp, sped up, and written as RGBA WebP sequences in gitignored `public/assets`. No launch or rocket is shown.

- **31 shockwave, rebuilt:**
  - The ground cloud at 250–306 s (every 6th frame) is the dust wall. It rises behind the real city plate's skyline, above the foreground matte, and grows as it comes. The lobes stay framed in the sky, and a second, darker mass sits behind its flank. The sky and the light on the city go brown as it takes the sun.
  - A near front of the same footage rolls over the rooftops from the right. The windows blow out just ahead of its flank.
  - At the hit, the camera jolts and pushes into the cloud's lobes, which darken. Then the hard cut to 32 (no flat brown card).
  - The procedural mask, core, debris and lens cards are all gone.
- **29 rooftop:**
  - The train is real smoke: the launch's exhaust column at 90–110 s (every 2nd frame), graded as sunlit white smoke. Three time-offset copies are laid end to end along the path, the middle one reversed, in `src/v2/RealTrain.tsx`. It keeps boiling and spreading through the shot.
  - The bolide is twice as bright before the burst, with a bigger core and a longer wake. The push in doubles.
  - The clock now swaps to 0:00 on the cut, so "−0:01" and "0:00" no longer overlap.
- **32 (fork B):** the glass has a cut-face highlight and a green inner edge. Five ragged shards hang and sway, refracting the outside. The outside is hazed, warm and lower in contrast, with four dust layers and grit drifting in. The clock starts on +3 MIN (an instant swap on the cut).
- **16 (fork A):**
  - The list is integrated into the screen: no even halo, and scanlines after the warp.
  - The dead-black middle gets screen spill and haze. The push to 1.72× is sharper.
  - A soft shadow sits over the top-left corner so the counter reads.
- **26 (fork A):**
  - The facade is about 1.3 stops darker, with falloff down the building.
  - The phone glows are bigger and light the curtains and frames, with two faint silhouettes.
  - Rooms light up across the whole shot.

## Round 16 cold scores → Round 17 (builder notes)

Round-16 cold scores: 16 6.0, 26 5.0, 29 5.0, 31 5.0 (up from 3.0: the real footage helped), 32 6.5.

The reviewer's main points:
- **31:**
  - The dust is flat sepia and drifts sideways instead of advancing.
  - Blue sky stays untouched on the left, and nothing in the city reacts.
  - The engulf is a lighter "stock cloud" blob, and the buildings stay crisp through it.
- **29:**
  - The room flash is a hard white parallelogram, which reads as a geometry glitch.
  - There is a cool-to-warm sepia jump after the flash.
  - The train reads as a cumulus band.
  - The HIROSHIMA label is illegible.
- **Overlays:** the clock sub-labels and the DRAMATIZATION tag are too small at 540p.

Round-17 changes:
- **31:**
  - The wall is five copies of the footage along the whole horizon. They rise from behind the skyline and grow toward the lens, with their cut-off base always below the frame.
  - Each cloud carries its own shading, a darkened copy of itself under a gradient mask, so the base goes near black-brown under sunlit crowns. (A `url()` mask or a nested mask on a layer this size hangs Chrome, so each copy is a sibling image with one mask list.)
  - The whole sky browns, and the Chelyabinsk train fades.
  - The wall's shadow sweeps across the city from the right, ahead of the front.
  - A low rolling base of dust runs along the streets.
  - Up to 900 grit specks and tumbling paper scraps blow past, thickening and speeding up.
  - The air turns brown and soft over the city in the last 40 frames, and the inside of the cloud is darker.
- **29:**
  - The room's light patch is lit by a ring of nine directions round the fireball (it is a glowing sheath, not a point). Every edge now has a soft penumbra, and the glass adds a faint mottle.
  - After the flash, a cool cast holds the photo's golden plate to the colour it had before. The rake light loses its sepia.
  - The train is thinner (110→190 px instead of 125→365) with a fainter envelope, so it stays a lit column continuous with the path.
  - Before the burst, the rake light on the buildings is hard-light at 1.7× strength, so the faces swing with the point.
- **16 (fork A):**
  - Monitor B was re-measured and is face-on. It now falls off off-axis and has sub-pixel stripes.
  - A dim desktop shows before the list opens as a window on it.
  - No bloom outside the bezel, the monitor lights the desk and keyboard, and the tone curve is opened.
- **26 (fork A):**
  - Phone light is clipped to each window's glass, with no round sprites.
  - Each room has its own colour temperature, source and curtain state, and there are three silhouettes in different poses.
  - The sky is a dawn gradient, and a facade detail layer is pulled from the photo.
- **32 (fork B):**
  - The glass is clear with a 13–15 px refraction offset, a faint chromatic split, a directional specular rim and a sliding sheen.
  - The dust motes are soft out-of-focus discs at three depths.
  - The outside is split into far and near layers with parallax as the camera drifts.
- **Overlays:**
  - The clock sub-label is 32 px semibold with a shadow.
  - The warning label is 38 px white on red.
  - The DRAMATIZATION tag is 30 px semibold on a darker plate.

## Round 17 cold scores → Round 18 (builder notes)

Cold reviewer (fresh agent, contact sheets only): 16 controlRoom2 6.0, 26 cityPhones 6.5, 29 airburst 5.5, 31 shockwave 5.0, 32 emptyRoom 6.0.

- 31 (5.0, so a new technique, per the rule for shots under 6): "soft stock smoke behind the buildings, coming from both sides; the sky and buildings stay sunlit; a uniform darkening, not occlusion". Rebuilt as a depth composite. A monocular depth estimate of the city plate (Depth Anything V2 Small, Apache-2.0; scripts/depth.py) drives an offline compositor (scripts/r18_shock_depth.py). One front comes in from the right and from the horizon, and every pixel farther away than the front is inside the dust, with an exponential falloff, so buildings ghost before they go. The far blocks go first, then the tower, then the roofs beside us. The wall's shadow and the dust thrown ahead of it take the sun ahead of the front. The billows are real NASA cloud footage with lifted local contrast. The composition keeps the sky, the train, the near front over our roof at the end, grit, the hit and the inside.
- 29 (5.5): "no moving light or shadows on the buildings; a global white fade in the room; the glow stays after the flash; the grade jumps". The city is relit every frame from the depth estimate (scripts/r18_airburst_relight.py): normals against the direction to the point, plus a sky-glow fill on upward faces and shadows marched through the depth buffer. This replaces the six fixed rake maps. The fireball's core, lobes and streak are gone within a second of the burst. There is one cold grade throughout. The sky glows more around the point before the burst, and the train is thicker. The room's white fade is confined to the window, and the bounce is cut so the hard patch dominates. The ×1,000 callout moved to the open left sky.
- 16, 26, 32: sent back to their builders with the reviewer's notes. For 16: hide the corner clock while the chapter card is up, make the screen emissive, and enlarge the list text. For 26: light within the first frames, a push in on a silhouette lifting a phone, lights locked to real windows, and the roofline seam fixed. For 32: real glass and debris on the floor and sill, refracting shards, light shafts with dust, and content through the last frame.

## Round 18 cold scores → Round 19 (builder notes)

Cold reviewer: 16 controlRoom2 6.0, 26 cityPhones 6.5, 29 airburst 5.5, 31 shockwave 6.0 (up from 5.0), 32 emptyRoom 6.0.

- Overlays, all shots:
  - The countdown read as minutes:seconds next to "+2 MIN", so it is now drawn with units: −2 H 31 MIN, the units smaller, in the slam and the corner.
  - The corner value is 50 px semibold and its label 36 px bold white.
  - The DRAMATIZATION tag is 32 px bold white on a near-solid chip.
- 31:
  - The front takes the bases of the blocks first (ground-hugging), and the far wall is hazed toward the sky and softened at its keyed edge.
  - The sky is the same cold overcast as 29, not a sunny blue.
  - The inside is darker and blurrier, without the bright blob.
- 29:
  - A larger, brighter fireball, whose glow goes with the core.
  - The train keeps a rope-like shape (less spread and blur).
  - The ×1,000 callout is held for 102 frames.
- 16 (fork):
  - One constant-speed push with no cut; the room's light no longer jumps at the hand-over.
  - The UI is softened into the screen, the glare streak removed, the glow kept inside the bezel.
  - The NEO? row holds about 38 frames.
- 26 (fork):
  - Light spill round every lit window.
  - Varied, moving silhouettes: a lamp with nobody in the room, someone walking past, a curtain pulled, the hero sitting up.
  - The balcony glows across the railings removed.
- 32 (fork):
  - The green edge strokes replaced by a real CC0 shattered-glass photo.
  - The view outside is a thick brown dust-out (continuity with 31), with dust-coloured shafts.
  - The push goes lower so the debris stays in frame; dust settles in the curtain folds.

## Round 19 cold scores → Round 20 (drastic changes)

Cold reviewer: 16 controlRoom2 6.0, 26 cityPhones 5.0, 29 airburst 5.0, 31 shockwave 6.0, 32 emptyRoom 6.5.

- Overlays, all shots:
  - The DRAMATIZATION tag is 40 px, and it is on from the second frame of a shot (it used to pop on after the cut).
  - The corner clock's H and MIN units are larger (38 px).
- 29:
  - The windowless block read as an untextured placeholder. A local-contrast pass on the plate brings up its real stains and joints.
  - The dark wedges in the sky are removed.
  - The relight casts hard shadows with little fill, and the light sits lower so it swings across the faces.
  - The auto-exposure dips deeper, so the city drops toward silhouette as the point blazes.
  - The fireball and bloom are bigger. The burst holds a full white clip for about nine frames.
  - After the flash, smoke from fires climbs from behind the rooftops (real smoke footage), so the city has changed.
  - The glow no longer leaves a dark ring. The room's wall light has crisp pane shapes instead of a doubled, ghosted patch.
  - The ×1,000 callout holds to the end of the shot.
- 31:
  - The wall is graded brown and dull with soft edges, so it reads as dust, not a sunlit cumulus.
  - Dust haze thickens over the city ahead of the wall, so the tower does not stand crisp in front of it.
  - The sky browns earlier. The camera buffets harder as the wall comes on, and keeps going inside it.
  - The debris is motion-blurred streaks, not confetti.
  - Inside, two layers of dust stream across each other; the shot no longer fades to near black.
- 16 and 26 (fork):
  - 16: the CANDIDATES screen is corner-pinned into the room with real spill and no halo, and its text is larger. The left monitors show search imagery, not solar disks. The chapter card gets a dip behind it.
  - 26: insets masked through the real panes, so the frames and curtains stay; many more windows at several depths; the dawn sky changes; the phone glow is a pool of light, not a blue pane.
- 32 (fork):
  - 31's city shows through the broken window as dust-veiled silhouettes, with haze drifting at three depths.
  - The curtains are opaque. The regrade gives deep shadow, with the door as the key light.
  - Falling glass and plaster settles on the sill and floor. The haze thins, then a darker roll comes in.

## Round 20 cold scores

16: 6 · 26: 6 · 29: 5.5 · 31: 5 · 32: 6. None passes. Notes: 31's wall still read as a cloud pasted behind a city that stays crisp, with the train hanging over it. In 29 the burst read as a grey wash with no colour, and the smoke as hard pillars. 16 and 26 still felt like insets. 32's shafts and debris were too faint to register.

## Round 21 changes (drastic)

- 31: rebuilt on real footage. A dust storm filmed from the ground ("Dust Storm on 7-5-2011", TheOkjoe, CC BY 3.0) is the whole sky. It is mirrored, graded and pushed in. The city is swallowed by depth as the front moves from the far blocks to our roof. The NASA cloud wall, the sky gradient, the smoke train and the brown overlay are all removed.
- 29: the flash is warm. At the burst the city goes to a hard black silhouette against a blown-out sky, then recovers. A warm cast follows the point, and the smoke columns after it are denser and feathered.
- Overlays: the corner clock is 60 px with 46 px units and a 44 px subtitle. The DRAMATIZATION tag is 46 px. The scrim behind the clock is softer, so it no longer smudges white frames.
- 16 and 26 (fork A) and 32 (fork B), rebuilt to the round-20 notes. 32 has rayed dust shafts, a swaying curtain, dust sheets outside and readable floor debris.

## Round 21 cold scores

16: 5 · 26: 6 · 29: 5 · 31: 6 · 32: 5. None passes.

From this round the working rules require a fundamentally different approach for every shot below 7 (CLAUDE.md, "When a shot fails review").

## Round 22 changes (concepts replaced)

- 16: keep about 2 s of the control room with the chapter card, then a hard cut to a full-frame macro of one monitor. Real survey exposures blink, one dot steps across the fixed stars, and a tracking box snaps on with NEO?. The discovery happens on screen.
- 26: real footage. A 6K time-lapse of a residential block, with windows coming on one by one in the footage itself (Woluwe-Saint-Lambert, CC BY 4.0) and a dawn sky. It intercuts with a dark bedroom ceiling as a phone lights it with an alert. The silhouettes are removed.
- 29 and 32: one room, one locked framing, before and after. In 29 the window-frame shadows swing across the wall as the bolide crosses, then the flash blooms into the room, followed by silence and the stat. The exterior skyline and the smoke pillars are gone. 32 is the same framing after the blast, dim and dust-choked, with no city through the window (shot 31 ends in a brown-out).
- 31: three cuts, all from one real storm. On the rooftop, the front is billowing and opaque: buildings go in lobe by lobe instead of ghosting, and the mirrored dust base is gone. Then real footage looking straight up as the wall's edge rolls over the sky. Then the hit, with brush thrashing and the camera knocked about. Then the murk, where only the street lights show.
- Text: the pop labels are bigger (the warning label 38→54 px, the others 30→40, subtitles 24→32). The chapter numeral is 84 px with a 5 px rule.

## Round 22 cold scores

16: 6 · 26: 6 · 29: 5 · 31: 5 · 32: 6. None passes, though every concept was replaced.

The reviewer's top fix for 31 was "replace the matte with real haboob footage", and for 26 "real lit windows from a real timelapse". Both shots already are real footage of exactly that. Either the grading and compositing make the real footage read as synthetic, or contact sheets at this size can't separate the two.

## Round 23 (first motion review: 16-frame strips + 3 full-res frames from the 1440p video, fresh cold reviewer)

| Shot | Score | Main complaint |
|---|---|---|
| 16 controlRoom2 | 5 | two title beats over a static room; the four blink exposures are not registered (whole field flickers); dot not visible in its box |
| 26 cityPhones | 5 | lit windows read as composited (wavy masks, blobs); inpainting smear by the bed; phone unreadable; no hand; "NOT A REAL ALERT" tiny |
| 29 airburst | 6 | archive opening excellent; after the white-out 10 of 16 samples are a static room, the stat lands on dead air |
| 31 shockwave | 4 | a haboob is the wrong physics (a shock wave is near-instant and invisible); no city, no window breaking |
| 32 emptyRoom | 5 | push never lands on the phone (tiny, unreadable, wrong time); shards like pins, dust like snow, static view outside |

Round-24 changes (drastic, per CLAUDE.md):
- 16: no room. One registered real star field for the whole shot (positive, so the clock slam and chapter card read on black sky); only the dot moves; box snaps on; pull back to the full plate.
- 26: untouched real footage only for the city; the bedroom becomes one locked macro (phone face down buzzing, lights the ceiling, silhouette hand); phone times consistent.
- 29: stay on the real archive through the flash and the swinging shadows after it; the room only for the stat, alive (trail and smoke in the window sky, light still settling).
- 31: concept replaced (see below).
- 32: locked on 29's exact framing, wrecked, real storm moving outside; then a macro insert of the phone among the glass, alert readable, 07:55.

## Round 24 (motion review, fresh cold reviewer; 31 held back pending real shock-wave archive)

| Shot | R23 | R24 | Main complaint |
|---|---|---|---|
| 16 controlRoom2 | 5 | 6 | plate great; detection beat built badly: dot visible during the card and too bright, EXP readout loops, no track, label mid-typing, pull-back reads as a crossfade with a grade jump, final flag a speck |
| 26 cityPhones | 5 | 6 | real footage good, but the sky darkens (dusk) and rooms go out, the opposite of waking; no sense of a million people |
| 29 airburst | 6 | 6 | archive is the best material; fictional clock over real footage; pasted-looking smoke trail; shadow sweep barely visible |
| 32 emptyRoom | 5 | 5 | panes not blown in, flat ochre fill for the storm, phone reads as CG; reviewer asks for real 2013 aftermath photos |

Blocker: upload.wikimedia.org has returned 429 to every download for over an hour (real Kalachevo shock-wave clip, CC BY 3.0, and the aftermath photos).

## Round 25 (motion review, fresh cold reviewer; 31 still held back)

Changes since round 24: 16 point appears only after the card, single EXP pass, drawn track, single-image pull-back; 26 real time-lapse played in reverse (sky lifts to dawn, rooms come on), phone macro removed; 29 archive runs longer, white-out to a real facade with wheeling tower shadows; 32 real 2013 archive photo of a blown-in school window, then a short wrecked-room shot, phone removed.

| Shot | R23 | R24 | R25 | Main complaint |
|---|---|---|---|---|
| 16 controlRoom2 | 5 | 6 | 5 | opens on dark vignette; card eats 7/16 of the strip; point ~4 px, lost among stars; colour astrophoto reads as wallpaper |
| 26 cityPhones | 5 | 6 | 6 | push drifts right into a dark tower; few windows switch on; no city scale |
| 29 airburst | 6 | 6 | 5.5 | archive half ~8; after it no visible white-out, shadow reads as a flat band, city doesn't match 26, stat fades early |
| 32 emptyRoom | 5 | 5 | 5 | caption covers the shattered panes; push ends on the frame; soft photo; room reads CG |

Reviewer-to-reviewer variance is now larger than the round-to-round change (each new reviewer asks for a different concept; round 25 asked 16 for monochrome survey plates, close to the round-22 build that scored 5). Next: a blind calibration review mixing these four with shots that passed at 7–8 in round 1 (19 dawnDomes, 24 corridor, 33 rubin), to check whether the bar has drifted before the next rebuild.

## Calibration (blind; four shots under test mixed with three that scored 7–8 in round 1)

Controls under the motion-review format: 33 rubin 6, 24 corridor 6.5, 19 dawnDomes 5. Shots under test: 26 6.5, 16 5.5, 29 5.5, 32 4.5. The motion format scores about 1.5–2.5 points below the round-1 contact-sheet format; the bar drifted, not the shots. Only 32 sat clearly below the film's own passed level.

## Round 26 (blind, same three controls mixed in)

Changes: 32 is all real archive (the CG room cut); 29 archive, then a 30-tile grid of the real fireball (30 × Chelyabinsk = 15 Mt), synthetic street cut; 16 magnified monochrome survey loupe so the point visibly jumps; 26 push re-aimed.

| Shot | R25 | R26 | Controls this round |
|---|---|---|---|
| 29 airburst | 5.5 | **7** (best in set) | 33 rubin 6 |
| 26 cityPhones | 6 | 6.5 | 24 corridor 6.5 |
| 16 controlRoom2 | 5 | 6 | 19 dawnDomes 5.5 |
| 32 emptyRoom | 4.5 (cal.) | 6 | |

All four now score at or above the controls. Follow-ups applied (26b): 32 one slow push on the wide (the medium crop read as a jump-zoom); 16 loupe enters after the card clears, smaller softer point.

## Round 27 (blind, controls mixed in: rubin 6, corridor 6.5, domes 6.5)

31 rebuilt on the real Kalachevo footage (Христофор Балько, CC BY 3.0; fetched via the user's Drive after Wikimedia throttled this container): tilt from the trail to the village, then the quiet street with the real boom on BW_OURS. Mix: no approaching roar, everything at once on the arrival.

| Shot | Before | R27 |
|---|---|---|
| 31 shockwave | 4 | **7** (best in set) |
| 32 emptyRoom | 6 | 6 |
| 16 controlRoom2 | 6 | 5.5 (point made too faint in 26b; dead hold at the end) |

Round 28 changes: 16 visible point with a ring on each new exposure, the field keeps moving, the loupe closes in on the flag; 32 colder and darker, slower fade.

## Round 28 (blind, controls: rubin 5.5, domes 6)

| Shot | R27 | R28 |
|---|---|---|
| 16 controlRoom2 | 5.5 | 6.5 |
| 32 emptyRoom | 6 | 6.5 |

All rebuilt shots now score at or above the shots that passed in round 1, judged by the same blind reviewers (the bar the user chose after the calibration). Last fix: 16's loupe close-in capped so all four exposure positions stay in the panel. Delivered and uploaded after this round.

## Round 29: cold-audience playbook (film and Shorts)

Four independent passes on the round-28 export, saved before any notes were exchanged (`playbook_review/`). They were labelled as simulated first watches, from contact sheets every 2 s, the opening at 0.5 s steps and the loudness log:
- a cold viewer and a briefed auditor for the film;
- the same pair for the four Shorts.

Film verdict was RECUT. The payoff FAILED: the climax never returned to the cold open's room. Scroll, legibility, craft and story were borderline. Shorts: 1, 3 and 4 needed recuts; short 2 (2019 OK) needed a rebuild and was not to be published.

What changed (drastic, not tuned):

| Finding | Change |
|---|---|
| Clock read 04:52 at the telescope but 07:52 on screen | One clock throughout: 04:52 at the telescope, 01:52 in the city; impact 07:52 city time |
| Payoff: the opening room never comes back | The cold-open room replays at the climax (same SFX, glow, white-out, then silence). An aftermath of the same room in grey daylight replaces the archive window |
| Too slow to the scenario | 2019 OK section cut (4 lines, 4 shots). The scenario starts 38 s sooner; film is now 6:54 |
| Reconstructions read as footage | Chelyabinsk and window shots tagged RECONSTRUCTION; the window photo is labelled only with what its source says |
| Rock on the Sun read as a black disc | A thick amber ring with "IT'S HERE · YOU CAN'T SEE IT" |
| Filler (ISS aurora, the VLT shown as the Hungarian telescope) | Removed; the real Catalina dome opens chapter I |
| Hairline trajectory, small "60 M" | Path redrawn as a thick tube; size set as a 132 px number |
| Faces at the end of the control-room pan | Pan played at half speed and cropped; no faces in frame |
| Loudness flat, window louder than the climax | Window glass −9 dB, music out under the room return, hard silence after the white-out |
| Shorts: letterbox, unreadable text, no captions, CTA in the UI zone | New builder on a clean render: 9:16 crops that pan with the subject, word-timed captions, phone-size numbers and tags, title and "FULL FILM · SIX HOURS" at the top. Short 2 dropped; three Shorts |

Next: a fresh cold viewer on the revised export, with none of these findings shared.

## Round 29b: recut from the fresh playbook review

Reports: `playbook_review/round29_film_cold_viewer.md` and `round29_film_auditor.md`, written independently on the round-29 master and saved before either was read against the other. Auditor verdict: RECUT (provisional). Each change below targets a named exit point or a trust error, not a tweak.

| Finding | Change |
|---|---|
| 2:08 "1,232" against the spoken "fifteen hundred" (count-up caught mid-count, flagged twice) | Static "≈ 1,500" |
| 4:42 "79,654,074" invents precision | Static "≈ 80 MILLION" |
| The fireball (film 1:44 and thumbnail B) flew *toward* the Sun | Path mirrored: it enters from the Sun's glare and runs down-left; thumbnail B now shows the trail coming out of the Sun, caption "IT CAME OUT OF THE SUN" (was "WE'D SEE IT TOO LATE", which contradicted the answer) |
| The 60 m card gave away the ×1,000 climax | Rows now "≈ 3 × wider than Chelyabinsk · most rocks this size: never seen"; the 18 m rock stands on the same ground line |
| Two different alerts for one event | One text on every phone ("Asteroid impact at 07:52. Extreme threat. Stay inside, away from windows.") |
| Sun not mentioned until 2:15 (cold viewer); auditor Option A | The film opens on the real Magnitogorsk dashcam: "NOBODY SAW IT COMING. / IT CAME OUT OF THE SUN." Then the phone; the card reads "THE NEXT ONE, WE SAW SIX HOURS AWAY." The phone frame is pushed in 2.3× so the headline reads |
| First exit 0:16–0:24: a static still of a parked truck | The cold open's survey field continues: dot after dot is flagged and tagged MISS (with miss distances), the 04:52 dot stays ringed |
| 2:30–3:07 stall: −6:00 frozen 36 s, detection inset 30 s early, nebula backdrop | Chapter III opens on the size plate itself; no clock or console until the discovery; −6:00 slams in on "At four fifty-two… one does"; gaps tightened (~5 s) |
| Paranal / VLT shown as the survey telescope, twice | Dawn twilight is the real Catalina Sky Survey dome graded from night to dawn; the VLT stills at the end are gone |
| −0:10 frozen in the ops room | The clock runs −0:10 → −0:01 |
| 4:51 payoff told, not shown | New shot: the empty room with glass on the floor, then the building's inner corridor (Poly Haven CC0 panorama) with a family kneeling against the wall around a phone and a man by the far door, silhouettes only; act IV's music rises under it, so the chapter break no longer sounds like an ending |
| 6:08–6:33: 25 s of two borrowed stills | Bookend: a twilight survey field; harmless dots tagged MISS; the glare climbs on "every night, before sunrise"; on "…the one that isn't" one dot moves and an orange ring starts to draw; cut to black (with the clock) before it closes |
| Too many fiction labels | DRAMATIZATION and RECONSTRUCTION only |
| Legends too small on a phone | Stat lines 20 → 32 px, orbit legend and "telescopes still in darkness" 22–23 → 40 px; the 40 % panel adds "rocks like ours (60 m): most still unfound" |
| No end screen | REAL / FICTION card moved up; "WATCH NEXT" heading with the lower half clear for The Visitor |
| Flat mix (3.6 LU) | Bed −4 dB under chapters I–II, climbing from −3 to +2 dB through chapter III to the phones |
| Repetition: DART's 10 months twice | DART card drops the flight-time row |

Not changed: the 5:14 "white rectangle" is the third Rubin tile entering (intentional); chapter IV order kept (the auditor's own case against: moving DART forward risks the build to the thesis line).

Next: render, assemble, then a fresh cold viewer and auditor on the new export (playbook section 4), without these notes.

## Round 29c (after the round-29b cold viewer, auditor and per-shot scorer)

Every shot under 6 got a new technique or source, not a tweak. Science and continuity errors the auditor found were fixed at the source.

| Shot (29b score) | Main complaint | Round 29c change |
|---|---|---|
| 28 emptyRoom (3) | torn panorama, sticker silhouettes, blue phone blob | Replaced by an architectural cutaway of one floor (code-drawn perspective): the wave front sweeps in, blast-side windows burst and the glass lands deep in empty rooms, then a push-in on the inner corridor where small warm figures shelter (phone glows). Glass SFX on the hit. |
| 12 size60 (4) | floating rocks, no real reference | True-scale 2D chart: a log pull-out from Chelyabinsk's 18 m rock to the 60 m rock beside a 20-storey block, car and person; measure card; labels fade at the frame edges. |
| 16 neocp (4) | a table on a slide | The list on the control room's centre monitor (dark page, new row drops in, cursor, follow-up requests from observatories west of the discovery), push-in until it fills the frame. |
| 20 dartCompare (4) | bar chart, near-black launch line | Real DART approach footage (the part the later DART shot doesn't use), tracked zoom on Didymos, a 306-day counter on "ten months"; on "With three hours" the footage stops and goes cold and a red "3 HOURS" lands. |
| 08 scale (5) | mannequin lineup | Same 2D chart family: person, car, TC3, CX1, BX1 (< 1 m) at true scale; "But the one that hurt people" hard-cuts to the frozen real dashcam frame. |
| 22 phoneAlert / cold open | clipped/washed body text | Three-line body, darker card and heavier weight; DRAMATIZATION 34 px on a dark box; "6 HOURS EARLIER" 76 px amber. |
| 04 trajectory (5) | stock CG globe, plastic hotspot, laser line: "a video game" | Real ISS night footage over Europe (NASA, 2020), lifted from its dim original; one bright city tracked through the clip, the camera pushes in as the ground slides under, and the predicted path comes down out of the black above the horizon onto it: "ORBIT RUN FORWARD · ENDS HERE". Footage tag bottom right, DRAMATIZATION bottom left. |
| 17 probability (5) | same globe again, a counter | A target plot: the daylit Earth face-on and 900 dots, one per orbit that fits the sightings; each run shrinks the cloud and the share on the disc is counted live (8 → 15 → 39 %). |
| 22 phoneAlert (5) | a phone on a desk, then nothing happens | The building cutaway before the blast (same floor as 28): an alert ring pings on every person, people walk out of the window-side rooms through their doors into the inner corridor and sit. Shot 28 then breaks the windows of the rooms they left. |
| 31 surveyor (5) | repeated shot 11's Sun–Earth wedge | Three beats: NASA's illustration of NEO Surveyor; WISE's real infrared image of an asteroid (four bright dots in heat); a dial of angle from the real Sun (SDO), Surveyor's 45° against the ground's dark-sky-only reach. |
| 32 percent (5) | particles in a solar system, a duplicate stat card | A unit chart: 100 rocks, 40 light up as FOUND, 60 stay dashed outlines; the timeline's ≈ 40 % card holds the left. |
| 33 dart | Hubble before/after was a generic illustration | All real: DART's camera on the approach, the real last (red, loss-of-signal) frame, then Hubble's 8 Oct 2022 image of the debris tail with the orbit change drawn over it (11 h 55 → 11 h 22, −33 min), then Hubble's December image of the boulders knocked off Dimorphos. |
| 22 phoneAlert (follow-up) | walking figures read as dots | Figures walking to the corridor get legs, arms and a swinging stride; seated figures unchanged. |
| 17 probability (follow-up) | the globe showed the Pacific while the city is in Iberia | The globe is turned so the Atlantic, Africa and Iberia face the camera; slower drift. |
| 35 credits | no next step | "WATCH NEXT · THE VISITOR" with its thumbnail; new archive lines credited (ISS, WISE, two Hubble images). |

Science/continuity: the orbit, the corridor and the globe all end on the same fictional city (Iberia); follow-up sites are ones still in darkness west of the discovery (Antalya, Calar Alto, La Palma; on the list also Crete, La Sagra, Tenerife), not the Americas or Hawaii; the 01:52 card is gone (hook card: SIX HOURS BEFORE IMPACT); exposure stamps precede 04:52; bookend label states the twilight sweep; the Sun ring sits off the disc; 2024 BX1 "< 1 M"; "13 caught" verified (ESA NEOCC, Oct 2026: 2026 RW1 is the 13th). Relay-globe labels hand over one at a time (they had piled up).

Pacing: chapter I gaps closed (−3.6 s); chapter IV opens on Rubin's real asteroid swarm.

Shorts retimed (−3.6 s from Chelyabinsk on); short 3 opens on the real DART footage; short 2 drops the 01:52 line. Upload chapters: 0:37 / 1:36 / 2:25 / 4:54 / 6:04 / 6:26.

## Round 29d (after the round-29c cold viewer, auditor and per-shot scorer; mean 6.75)

Every shot under 7 got a new source, composition or technique.

| Shot (29c score) | Main complaint | Round 29d change |
|---|---|---|
| 16 neocp (5) | CG control room, list unreadable | The room is gone: the public NEO list fills the frame, rows slide down as the new 100-score object drops in with a NEW badge; follow-up requests to Antalya, Crete, Calar Alto, La Palma list on the right. |
| 20 dartCompare (5) | footage dim, the point lost | DART's real DRACO image of Didymos and Dimorphos, slow push, Dimorphos ringed; a 306-day flight counter on the left, then "OURS · 3 HOURS" slams in on the line. |
| 08 scale (5) | flat cartoon rocks, mannequins | Rocks carry real asteroid surface (Didymos, DART), clipped to each outline and shaded; person and car as dark rim-lit silhouettes; the frozen dashcam frame is labelled as archive. |
| 12 size60 (6) | same | Same real-surface rocks at true scale beside the 20-storey block. |
| 06 tc3 (6) | empty desert, prediction too late | The prediction starts 4 s earlier, and a 19-hour countdown to TC3's predicted 02:46 UTC runs down to the strike. |
| 09 chelyabinsk (6) | photo crop lost the city | The real trail photo covers the whole shot, framed low so the city sits under the trail, then pushes up the trail. |
| 14 dawnDomes (6) | CG domes | Real photo: ESO's Paranal telescope domes at twilight, graded from night to dawn. |
| 29 rubin (6) | logo and white tiles in the swarm | Starts after the logo and white tiles; only the dense real asteroid mosaic. |

Auditor and cold-viewer fixes: the opening clock is −6:00 UNTIL IMPACT (no more 04:52 vs six vs three hours) and the hook card is gone; the bookend ends on a push-in to the ringed moving object labelled MOVING OBJECT; the end card (REAL/FICTION and WATCH NEXT) now holds the last 12 s, after the credits; shot 13's FICTION label is on a dark box at twice the size; on shot 18 Antalya's label runs west, so it no longer covers the discovery site. The climax replay of the cold open stays on purpose: the film tells the viewer it will come back to it.

## Round 30 (after the round-29g playbook review: cold viewer 7/10, auditor RECUT with 15 shots under 7)

Reports: a simulated first watch (title and thumbnail B, frames every 2 s, captions, loudness) and the hard auditor (brief, per-shot scores, growth audit), run independently. Every shot under 7 got a new source, composition or technique; where a concept had already failed twice, it was replaced.

| Shot (29g score) | Main complaint | Round 30 change |
|---|---|---|
| 24 roomReturn (4) | the pasted, semi-transparent trail and a flat brown matte, at the climax | Light only, on the untouched real plate: a second, colder sun grows in the dawn glare over the ridge (a rock coming straight at you barely moves), the facades facing it catch its light, the sky clips to white from that side, white, hard cut to black. The hillside is a silhouette (the glare is masked to the sky). |
| 25 airburst (6; the tile wall was 5.5) | "30×" and "×1,000" at once; the climax handed back to the 2013 archive; "how far from the city?" | A true-scale altitude chart: kilometres up the side, Everest (8.8 km) and Chelyabinsk's real burst (30 km, with a thumbnail of the real flash) for scale; ours goes off at 8 km, ×1,000 Hiroshima; the shock front sets off for the city, ≈35 km downrange. |
| 22 phoneAlert (5) / 28 emptyRoom (5) | capsule pawns: a game look (and two earlier concepts failed) | A flat architectural cross-section with standing silhouettes. 22: people at the windows; on "don't go to the window" the window zones flag red; on "go to the middle" they walk into the corridor; STAY THERE. 28: the shock front crosses, the windows burst into the outer rooms; the rooms are empty, everyone is in the corridor. |
| 23 observerWatch (5) | an empty chair under "the person who found it" | A close-up on the countdown screen itself; the chair is out of frame. |
| 30 atlas (5) | a dashboard sky map | The blind-spot diagram of shot 11 returns: ATLAS sweeps the night cone (a beam rocking through it); the red cone toward the Sun stays, STILL BLIND. |
| 31 surveyor (6) | static render plus a gauge | NASA's illustration (≈2027), then the same diagram: the craft appears sunward of Earth and the red blind spot shrinks on "much closer to the Sun's glare" (THE BLIND SPOT, SMALLER). The thesis drawn at 2:03 is visibly closed. |
| 32 percent (5) | an icon grid; card said "over 140 m", narration "city" | Rubin's real Virgo Cluster image, where every tri-coloured dash is an asteroid; found ones ringed one by one. The card now reads "big enough to destroy a city (140 m and up)". |
| 15 blink2 (6) | repeated the 0:14 survey layout | Into 14's real twilight photograph, pushed up into the dawn sky as through an eyepiece; a faint point steps between exposures and is ringed, MOVING OBJECT, 04:52. |
| 18 nightEarth (6) | a slow globe of pins, small labels | Each follow-up site's ping now moves one big number: CHANCE IT HITS 39 % → 58 → 81 → 96 → 99 %. |
| 20 dartCompare (6) | one still held 13 s; "OURS: 3 HOURS" confused against the title | On "With three hours" the still gives way to the real city time-lapse (which 21 continues): you can only move people. The label reads OURS · FROM CERTAIN TO IMPACT. |
| 34 bookend (6) | near-empty frames under "somebody points a telescope" | A real photograph of a telescope at dawn (ESO, Paranal) under that line; back to the field for "the one that isn't". |
| 05/06 opening (first skip point) | title card, chapter card, still photo | The chapter I card is gone (chapters renumbered I–III); the title runs 2.6 s, not 3.2. |
| 11 blindSun (5) | "PowerPoint diagram, 14 s, carrying the central idea" (the cold viewer's clearest aha) | The diagram keeps "came from the direction of the Sun … can't look there"; on "Anything coming at us out of the daytime sky" it dissolves into real SOHO coronagraph footage: the Sun hidden behind a disc as Comet Lovejoy dives past it (Dec 2011). Only a comet's blazing tail shows up there; a dark rock would not. |
| 02 blink (6) | "static synthetic field" | Real discovery frames: the Catalina Sky Survey's four exposures of asteroid 2014 AA (1 Jan 2014, public domain), shown pixel-true in a large viewer; the stars stay put, one dot steps across and is flagged MOVING OBJECT. Labelled "what a real find looks like"; 2014 AA hit Earth 21 hours later. |
| 01 coldOpen (7) | the alert on screen ~1.5 s | The phone holds 2.5 s before the cut to the curtain; the fireball, burst and black keep their frames (the mix is unchanged). |
| all archive tags | two label systems; only the boxed one survives 540p | One boxed lower-third everywhere: the REAL/ARCHIVE line 36 px in a dark box with an amber edge, the credit 28 px on a dark backing. Grey footers on the new diagrams 20 → 26 px. |
| 06 tc3 | "hide the counter under 19 HOURS" | The TIME TO IMPACT counter steps aside while the 19 HOURS pop is up. |
| Shorts | captions collided with "7 DAYS"/"3 HOURS" in short 3 | Retimed to the round-30 timeline; short 1 ends on the SOHO footage; short 3 sets the two durations as its own cards (the film's numbers are hidden in the clean render) and its second segment is the city. Teaser's title beat 4.5 → 2.4 s (the title is 2.6 s). |

Upload chapters: 0:35 / 1:24 / 2:17 / 4:43 / 5:54 / 6:16; end screen from 6:21.

## Round 31 (after the round-30 playbook review: auditor RECUT with 13 shots under 7)

Every shot under 7 got a new source, composition or technique. The climax city concept had missed twice, so it was replaced with real archive, as were the history and the blind-spot diagrams.

| Shot (30 score) | Main complaint | Round 31 change |
|---|---|---|
| 24 roomReturn (5) | Mount Fuji on the horizon; the "airburst" read as sunrise; two strikes | Concept dropped. The curtain glow (the cold open's room), then a hard cut to Ivanov's real 2013 dashcam: every shadow on the road swings as the fireball passes. Labelled real and ≈1/30 of ours. Flash on the boom, then white, then black, then silence. |
| 25 airburst (6) | the climax resolved as an infographic | Out of the black, the same dashcam seconds later: the trail hanging across the sky, slowed. Ours against it as supers: 8 km up (theirs 30), ×1,000 Hiroshima (theirs ×30). |
| 03 blinkMiss (6) | a synthetic galaxy field next to a real one; fiction counter over real images | Rubin's real first nights over Virgo: a new asteroid dot each night, then the pull-out to the asteroid belt, far from Earth. |
| 06 tc3 (6) | a daytime dome still, then a near-black desert; the first skip point | All real: the expedition truck in the Nubian desert; the Meteosat-8 infrared of the night, the predicted point ringed, 19 h running out; on "exploded" the real hot spot inside the ring; the HRV flash; the students' search line behind a meteorite; the fragment macro. |
| 07 impactMap (6.5) | two globe holds | A wall of real pictures of the caught impactors (each with where it fell and its warning); 2023 CX1 grows to full frame; then 2024 BX1's real fireball over Berlin. |
| 10 window (6.5) | an empty CG room under "people went to their windows"; a 12 s archive hold | A black silhouette at the glass, lit white at the flash, holds through "one to two minutes later, the shock wave"; cut on "arrived" to the archive window. |
| 18 nightEarth (6.5) | the third globe in 20 s | Three real night photographs of the observatories that take the next look (TÜBİTAK Antalya, GOTO and the TNG on La Palma); the odds step 39 → 81 → 96 → 99 % in one corner, labelled OUR STORY · FICTION; a longitude ribbon runs the hand-off west. |
| 20 dartCompare (6.5) | a DART still held 8 s | One to-scale timeline: 306 days draw across the frame; ours at the same scale is 0.04 % (a magnifier finds it). |
| 23 observerWatch (6) | no person under "the person who found it" | The observer is in it: head and shoulders, out of focus, black against the screens; the corner clock steps aside. |
| 28 emptyRoom (6.5) | the payoff as a schematic | The room from shot 10, same camera: window gone, glass on the floor, dust, nobody there; then the cross-section for a beat. |
| 30 atlas (6) | the third wedge diagram, no real ATLAS | ATLAS's own discovery frames of 2024 YR4 as a 2×2 sheet; the first grows to full frame and the four blink, the asteroid jumping in ATLAS's circle; then "≈ 1 week" of warning for a rock like ours, if it comes out of the dark. |
| 31 surveyor (6.5) | an 8 s static render | The NASA illustration, then real WISE infrared on "it sees heat" (an asteroid as warm dots among blue stars), then the shrinking wedge (now the only wedge after 2:02). |
| 32 percent (6.5) | a card over a galaxy | The percentage as quantity: one dot per 25 city-killers, ≈40 % lit; beside it, rocks like ours, a few percent lit. |
| 33 dart (8) | the red frame read as a glitch | "SIGNAL LOST" on the loss-of-signal frame. |
| 35 credits (7) | credited a figure not on screen; music hot | Credits name the silhouette's source; an ARCHIVE line; music 4 dB down. |
| Shorts | short 3's DART crop | Crops follow the new shot 20 layout. |


## Round 33 (after the round-32 cold review: RECUT, 17 shots under 7)

Round 32 cold scores: 8 for 00, 06, 22, 26, 33; 7 for 02, 03, 07, 08, 11, 13, 17, 19, 20, 28, 29, 31, 32, 35; 6 for 05, 09, 10, 12, 14, 15, 16, 18, 23, 24, 27, 30, 34; 5 for 01, 04, 21, 25. Whole film: hook 7, clarity 5, pacing 6, trust 6, sound 7.

| Shot (32 score) | Main complaint | Round 33 change |
|---|---|---|
| 01 cold open (5), 22 alert | "Impact at 08:52" against "04:52, six hours before" read as four hours | The alert carries no clock time: "Asteroid impact within 2 hours." |
| 04 trajectory (5) | Orbit drawn onto night-side Europe from the ISS; REAL and DRAMATIZATION tags together; fades | New: the story's own last exposure, the four positions joined and run forward in red; "IT HITS EARTH" under the −6:00 slam |
| 05 title (6) | Trail unlabelled until the last half second | The REAL PHOTO tag comes up with the trail |
| 06 tc3 (8) | "Night of 7 October" | "Night of 6–7 October 2008" (impact 02:46 UT on the 7th) |
| 09 chelyabinsk (6) | Opening dashcam repeats | Not changed: the one other real video on Commons (Yekaterinburg CCTV) could not be fetched (Commons rate limit) |
| 10 window (6) | Drawn frame captioned REAL PHOTO | RECONSTRUCTION first: "real photo of the trail, window drawn" |
| 12 size60 (6, second strike) | Pasted rock held 17 s | New concept: the scale only for "Sixty metres across" (ILLUSTRATION), then on "Not even rare" the real 2024 YR4 seen by Gemini South (the stars streak, the dot is the rock) |
| 14 dawnDomes (6) | Generic Paranal time-lapse, wrong place | The footage gets the window drawn on it (the only place to look, low toward the coming Sun) and a bar that runs out; tagged STANDS IN FOR OUR TELESCOPE |
| 15 blink2 (6) | 02 again; "six hours before" beside −5:5x | The dawn rises through the field, a SKY meter runs to TOO BRIGHT; labelled THE FIND |
| 16 neocp (6) | Real room, no credit | DRAMATIZATION · A REAL ESO CONTROL ROOM STANDS IN, E. Facon/ESO |
| 18 nightEarth (6) | Antalya "still dark" 1½ h after a dawn 11° east | The hand-off goes straight to La Palma (59° west, full night) |
| 21 cityPhones (5) | Anonymous houses, no credit | "1,000,000 · PEOPLE, MOSTLY ASLEEP"; tagged and credited as a Brussels time-lapse standing in |
| 23 observerWatch (6) | A still room stood in for 6 s | New: the real Sun clearing the horizon behind an ESO dome as the counter runs out: SUNRISE · NOTHING CAN LOOK THAT WAY NOW |
| 24, 25, 27 climax (6, 5, 6) | Real 2013 footage playing our fiction | Every tag says STAND-IN; 25's "seconds after the flash" (wrong) is now "30× smaller than ours" |
| 30 atlas (6) | 2024 YR4 invisible at 540p | A big ring follows it and its path is drawn through the earlier sightings |
| 34 bookend (6) | Domes a third time, 22 s, header collision | The five real catches as tiles, each stamped HARMLESS on the word; the third domes insert removed; header shortened |
| 35 credits | Silhouette credited but not in the film | Credit removed (the film has no 3D figure now) |

### Round 33 cold review (master33): RECUT (light)
Scores: 8 = 00 02 05 11 15 17 19 20 24 26 27 33 · 7 = 01 03 04 06 07 08 09 10 13 14 16 18 21 22 25 29 30 32 35 · 6 = 12 28 31 34 · 5 = 23.
Film: hook 8, clarity 7, pacing 6.5, trust 8, sound 8 (−14.2 LUFS, −2.4 dBTP).
Under 7 → round 34 drastic fixes:
- 12: YR4 label pair illegible in glare → solid plate, lower-left.
- 23: "SUNRISE" contradicts the clock (window closed at −5h58) → new concept.
- 28: drawn window muddy → open on the real blown-in Chelyabinsk window (callback), then cross-section.
- 31: "≈2027 LAUNCH" collides with the infrared label → move, trim.
- 34: "OUR SIX HOURS · DRAMATIZATION" header over REAL tiles → "WHAT REALLY HAPPENED: 13 CAUGHT, ALL HARMLESS".
Also: 25 "30× SMALLER" → "≈30× LESS ENERGY"; check Kulik photo date.
