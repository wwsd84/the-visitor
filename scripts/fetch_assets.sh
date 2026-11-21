#!/bin/bash
# Downloads the realistic textures and models into public/assets (not committed).
# Earth/Moon maps: Solar System Scope, CC BY 4.0 (credit required), based on NASA imagery.
# Character: "Michelle" (Mixamo) as shipped in the three.js examples.
# Ground/wood: Poly Haven, CC0.
set -euo pipefail
cd "$(dirname "$0")/.."
A=public/assets; mkdir -p $A
get() { [ -s "$A/$2" ] || curl -fsSL --retry 3 -o "$A/$2" "$1"; }
SSS=https://www.solarsystemscope.com/textures/download
get $SSS/8k_earth_daymap.jpg earth_day.jpg
get $SSS/8k_earth_nightmap.jpg earth_night.jpg
get $SSS/8k_earth_clouds.jpg earth_clouds.jpg
get $SSS/8k_earth_normal_map.tif earth_normal.tif
get $SSS/8k_earth_specular_map.tif earth_specular.tif
get $SSS/8k_moon.jpg moon.jpg
get $SSS/8k_stars_milky_way.jpg milky_way.jpg
get https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/models/gltf/Michelle.glb michelle.glb
echo done
