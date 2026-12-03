import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BVHLoader, BVH } from 'three/examples/jsm/loaders/BVHLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { continueRender, delayRender, staticFile } from 'remotion';

// Every heavy asset is loaded once, before the first frame renders.
const textures = new Map<string, THREE.Texture>();
const gltfs = new Map<string, GLTF>();
const bvhs = new Map<string, BVH>();
const fbxs = new Map<string, THREE.Group>();
export const FBXS = ['Standing_Idle', 'Looking_Up', 'Looking_Up_alt', 'Pointing', 'Kneeling'].map((n) => `mixamo/${n}.fbx`);
export const BVHS = ['140_06', '140_07', '77_01', '77_02', '77_04', '139_03', '13_27', '14_24', '23_03', '82_05', '79_73', '141_20', '141_16', '143_18'].map((id) => `mocap/cmu_${id}.bvh`);

const LINEAR = new Set(['earth_normal_4k.png', 'earth_specular_4k.png', 'earth_clouds_4k.jpg']);
const IMAGES = ['earth_day_4k.jpg', 'earth_night_4k.jpg', 'earth_normal_4k.png', 'earth_specular_4k.png', 'earth_clouds_4k.jpg', 'moon_4k.jpg'];
const HDRS = ['satara_night_4k.hdr'];
const MODELS = ['xbot.glb', 'michelle.glb', 'sketchfab/mother_child.glb', 'sketchfab/man_rigged.glb', 'sketchfab/telescope.glb', 'sketchfab/toon_boy.glb', 'sketchfab/toon_girl.glb', 'sketchfab/toon_telescope.glb', 'sketchfab/astronaut.glb', 'sketchfab/house_american.glb', 'sketchfab/house_suburban.glb', 'sketchfab/house_raised.glb', 'sketchfab/house_victorian.glb', 'sketchfab/trees.glb', 'sketchfab/street_lamp.glb', 'sketchfab/radio_dish.glb', 'sketchfab/city_skyline.glb'];

// Text drawn into canvases (globe labels, control-room screens, the phone) must not draw before its web font has
// loaded: @fontsource faces load lazily, on first use in the DOM, and a canvas drawn earlier falls back to the system
// sans (or, with no generic family named, Times).
const FONTS = ['300 132px Oswald', '500 56px Oswald', '600 56px Oswald', '400 22px "IBM Plex Mono"', '500 22px "IBM Plex Mono"', '400 30px Inter', '700 38px Inter', '700 40px Cinzel'];

const loadAll = () =>
  Promise.all([
    ...FONTS.map((f) => document.fonts.load(f).then(() => undefined)),
    ...IMAGES.map(
      (n) =>
        new Promise<void>((res, rej) =>
          new THREE.TextureLoader().load(staticFile(`assets/${n}`), (t) => {
            t.colorSpace = LINEAR.has(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
            t.anisotropy = 8;
            textures.set(n, t);
            res();
          }, undefined, rej),
        ),
    ),
    ...HDRS.map(
      (n) =>
        new Promise<void>((res, rej) =>
          new HDRLoader().load(staticFile(`assets/${n}`), (t) => {
            t.mapping = THREE.EquirectangularReflectionMapping;
            textures.set(n, t);
            res();
          }, undefined, rej),
        ),
    ),
    ...BVHS.map(
      (n) =>
        new Promise<void>((res, rej) =>
          new BVHLoader().load(staticFile(`assets/${n}`), (b) => {
            bvhs.set(n, b);
            res();
          }, undefined, rej),
        ),
    ),
    ...FBXS.map(
      (n) =>
        new Promise<void>((res, rej) =>
          new FBXLoader().load(staticFile(`assets/${n}`), (g) => {
            fbxs.set(n, g);
            res();
          }, undefined, rej),
        ),
    ),
    ...MODELS.map(
      (n) =>
        new Promise<void>((res, rej) =>
          new GLTFLoader().load(staticFile(`assets/${n}`), (g) => {
            gltfs.set(n, g);
            res();
          }, undefined, rej),
        ),
    ),
  ]);

let ready = false;
let pending: Promise<void> | null = null;

export const useAssetsReady = () => {
  const [ok, setOk] = useState(ready);
  useEffect(() => {
    if (ok) return;
    const h = delayRender('loading assets', { timeoutInMilliseconds: 120000 });
    pending ??= loadAll().then(() => {
      ready = true;
    });
    pending.then(() => {
      setOk(true);
      continueRender(h);
    });
  }, [ok]);
  return ok;
};

export const tex = (n: string) => textures.get(n)!;
export const gltf = (n: string) => gltfs.get(n)!;
export const bvh = (n: string) => bvhs.get(n)!;
export const fbx = (n: string) => fbxs.get(n)!;
