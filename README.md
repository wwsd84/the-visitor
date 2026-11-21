# Space voxel films

Cinematic, voxel-style 3D space videos made entirely in code: Remotion for the
timeline, Three.js for the 3D, no Blender. Renders on a CPU-only cloud machine.

## Pilot: "The Visitor" (60 s, 1920×1080, 30 fps)

| Shot | Frames | What happens |
|---|---|---|
| hook | 0–240 | Something dark crosses the stars |
| reveal | 240–660 | The black hole up close: accretion disk, lensed halo, photon ring |
| system | 660–1080 | The solar system and the path it will take |
| earth | 1080–1500 | Voxel Earth and the Moon, feeling the pull |
| backyard | 1500–1800 | Flash back: one kid's telescope, tonight |

Story, captions, countdown and callouts all live in `src/story.ts`.

## Layout

- `src/story.ts`: script, caption timing, countdown, callouts
- `src/scenes/`: one component per shot, plus shared 3D parts (`parts.tsx`)
- `src/lib/voxelPlanet.ts`: procedural voxel planets (Earth, Moon, Mars, gas giant, ice)
- `src/ui/Overlay.tsx`: captions, countdown HUD, callouts, letterbox
- `scripts/mix_audio.py`: places each narration line on its caption and ducks the music under it
- `audio/voiceover.mp3`: narration (ElevenLabs, "Steven – Deep Documentary Narrator")
- `audio/music.mp3`: music, **not committed** (licensed, and this repo is public). Download it
  again with the Epidemic Sound connector:
  (Epidemic Sound, "Path to the Abyss" by Christoffer Moe Ditlevsen; check your
  Epidemic Sound licence covers where you publish)

## Commands

```bash
npm ci
npm run studio      # live preview in the browser
npm run still       # one frame to out/still.png (add --frame=900)
npm run render      # silent video, ~17 min on a 4-core cloud machine
npm run mix         # narration + music to out/mix.m4a
npm run final       # out/pilot.mp4 with sound
```

Rendering is CPU-only (SwiftShader), roughly 0.6 s per frame at 1080p, so a
10-minute video is about 3 hours. Check shots with `npm run still` first.

## Credits (required by the licences)

- Earth and Moon maps: Solar System Scope, CC BY 4.0, based on NASA imagery
- Night photo "Satara Night": Poly Haven, CC0
- "Fabienne & Percy 001 - Mother and Child" and "Eric Rigged 001": Renderpeople on Sketchfab, CC BY 4.0
- "Telescope": topfrank2013 on Sketchfab, CC BY 4.0

Assets are not committed. Run `./scripts/fetch_assets.sh` (needs the Sketchfab API token saved on the cloud environment).
