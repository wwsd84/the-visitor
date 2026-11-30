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
# Poly Haven 360 night photo (CC0)
get https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/satara_night_4k.hdr satara_night_4k.hdr
# Sketchfab models (CC BY): needs the Sketchfab API token saved on the environment.
mkdir -p $A/sketchfab
sk() { [ -s "$A/sketchfab/$2" ] && return; u=$(curl -fsS -H "Authorization: Token proxy-injected" "https://api.sketchfab.com/v3/models/$1/download" | python3 -c "import json,sys;print(json.load(sys.stdin)['glb']['url'])"); curl -fsSL -o "$A/sketchfab/$2" "$u"; }
sk 8c9bfd4fb8a444b3a42a4fc31935a2fb mother_child.glb   # Renderpeople, "Fabienne & Percy 001"
sk a46bc9f67aaa415bb4f3241eef900e7f man_rigged.glb     # Renderpeople, "Eric Rigged 001"
sk 7220b6283360440fbbf8ccff08e25a7f telescope.glb      # topfrank2013, "Telescope"
# Earth/Moon 4k versions
for f in earth_day earth_night earth_clouds moon; do [ -s $A/${f}_4k.jpg ] || ffmpeg -v error -y -i $A/$f.jpg -vf scale=4096:2048 -q:v 3 $A/${f}_4k.jpg; done
[ -s $A/earth_normal_4k.png ] || ffmpeg -v error -y -i $A/earth_normal.tif -vf scale=4096:2048 $A/earth_normal_4k.png
[ -s $A/earth_specular_4k.png ] || ffmpeg -v error -y -i $A/earth_specular.tif -vf scale=4096:2048 -pix_fmt gray $A/earth_specular_4k.png
echo done
# 3D neighbourhood (CC BY, Sketchfab)
sk 798ffaeadacf4e08a2665785422fb45d house_american.glb   # AleixoAlonso, "American House"
sk b8375c5e5e6b40639fc06492fbd95fcb house_suburban.glb   # mbuannoart, "Suburban House"
sk bdd2465e5ff54fe09701cd55b9543b25 house_raised.glb     # spaceparmesan, "LP Americans House Mobile"
sk f4678340de204c829e79a01f216e1be0 house_victorian.glb  # simlion, "Suburban shabby house low poly"
sk 6fad6d1b2d7e4b2187ea6e6a721606ff trees.glb            # Sereib, "Trees (low-Poly, 4k Tris / Tree)"
sk 6881aa1e84b047d79860fa9297e05e22 street_lamp.glb      # bez_glaza, "Street Lamp"
sk a66968728cc44317be7bc3b102deddc8 radio_dish.glb       # somnbody, "Green Bank Telescope"
sk b0035b8713b048bb8ddf311ee67c28c8 city_skyline.glb     # 99.Miles, "Low Poly Night City Building Skyline"
curl -sL -o public/assets/evidence/heic2210b.jpg https://esahubble.org/media/archives/images/large/heic2210b.jpg
curl -sL -o public/assets/evidence/gaia_bh1.jpg https://noirlab.edu/public/media/archives/images/large/noirlab2227a.jpg
