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

## Round-8 cold review

(Below: the independent reviewer's scores on the 1440p renders.)
