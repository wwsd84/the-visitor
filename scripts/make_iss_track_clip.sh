#!/usr/bin/env bash
# Shot 04 (round 29c): the plate for ShotIssTrack. Cuts 3.75 s of NASA's ISS night pass over Europe (public domain,
# archive_manifest.json), lifts the dim original (its lights sit at 3–10 % grey), denoises and upscales 2x.
# Then tracks the bright city the path ends on: python3 -I scripts/track_point.py <clip> 1180 594  → ISS_TX/ISS_TY.
set -euo pipefail
cd "$(dirname "$0")/.."
ffmpeg -v error -y -ss 17.0 -i public/assets/archive/use/iss_night_pass_europe_city_lights.mp4 -t 3.75 -an \
  -vf "hqdn3d=3:3:4:4,curves=all='0/0 0.02/0.0 0.05/0.1 0.1/0.28 0.25/0.6 0.5/0.86 1/1',eq=saturation=1.15,scale=2160:1440:flags=lanczos,unsharp=5:5:0.4" \
  -c:v libx264 -crf 14 -preset slow -pix_fmt yuv420p public/assets/archive/use/iss_track_clip.mp4
