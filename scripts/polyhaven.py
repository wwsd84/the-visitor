#!/usr/bin/env python3
"""Fetch CC0 assets from Poly Haven into public/assets/ph/ (kept out of git; re-run this to restore them).
  models  → public/assets/ph/models/<id>/<id>.gltf (+ .bin + textures), 1k textures
  tex     → public/assets/ph/tex/<id>/{diff,nor,rough}.jpg, 2k
  hdri    → public/assets/ph/hdri/<id>.hdr, 2k
Usage: polyhaven.py            (everything in WANT)
"""
import json, os, sys, urllib.request

WANT = {
    'models': ['moon_rock_01', 'moon_rock_02', 'moon_rock_03', 'moon_rock_04', 'moon_rock_05', 'moon_rock_06', 'moon_rock_07',
               'painted_wooden_nightstand', 'old_bed_frame', 'WoodenChair_01', 'desk_lamp_arm_01',
               'alarm_clock_01', 'metal_office_desk', 'potted_plant_01', 'book_encyclopedia_set_01', 'mounted_fluorescent_lights',
               'classic_laptop', 'modern_arm_chair_01', 'covered_car',
               'office_notepads', 'stationery_supplies', 'clipboard', 'binder_notebook', 'steel_frame_shelves_01', 'wall_clock', 'drawer_cabinet', 'potted_plant_02', 'vintage_radio_transceiver'],
    'tex': ['wood_floor', 'painted_plaster_wall', 'snow_02', 'asphalt_snow', 'concrete_floor_02', 'brushed_concrete', 'dirty_carpet',
            'rock_face', 'aerial_asphalt_01'],
    'hdri': ['sunset_jhbcentral', 'modern_buildings', 'modern_buildings_night', 'rural_winter_roadside', 'winter_sky', 'snowy_park_01', 'kloofendal_48d_partly_cloudy_puresky', 'stierberg_sunrise', 'passendorf_snow', 'qwantani_dawn', 'small_empty_room_1', 'dry_field', 'hotel_room'],
}
ROOT = 'public/assets/ph'
UA = {'User-Agent': 'video-render-pipeline/1.0'}

def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(path + '.part', 'wb') as f:
        f.write(r.read())
    os.replace(path + '.part', path)

def files(asset):
    with urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{asset}', headers=UA), timeout=60) as r:
        return json.load(r)

def model(a):
    g = files(a)['gltf']['1k']['gltf']; d = f'{ROOT}/models/{a}'
    get(g['url'], f'{d}/{a}.gltf')
    for rel, inc in g.get('include', {}).items(): get(inc['url'], f'{d}/{rel}')

def tex(a):
    f = files(a); d = f'{ROOT}/tex/{a}'
    pick = {'diff': ['Diffuse', 'diff'], 'nor': ['nor_gl', 'nor'], 'rough': ['Rough', 'rough']}
    for out, keys in pick.items():
        for k in keys:
            if k in f and '2k' in f[k]:
                fmt = 'jpg' if 'jpg' in f[k]['2k'] else next(iter(f[k]['2k']))
                get(f[k]['2k'][fmt]['url'], f'{d}/{out}.jpg'); break

def hdri(a):
    get(files(a)['hdri']['2k']['hdr']['url'], f'{ROOT}/hdri/{a}.hdr')

for kind, fn in (('models', model), ('tex', tex), ('hdri', hdri)):
    for a in WANT[kind]:
        try: fn(a); print('ok', kind, a, flush=True)
        except Exception as e: print('FAIL', kind, a, e, flush=True)
