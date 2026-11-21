import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { continueRender, delayRender, staticFile } from 'remotion';

// Every heavy asset is loaded once, before the first frame renders.
const textures = new Map<string, THREE.Texture>();
const gltfs = new Map<string, GLTF>();

const LINEAR = new Set(['earth_normal_4k.png', 'earth_specular_4k.png', 'earth_clouds_4k.jpg']);
const IMAGES = ['earth_day_4k.jpg', 'earth_night_4k.jpg', 'earth_normal_4k.png', 'earth_specular_4k.png', 'earth_clouds_4k.jpg', 'moon_4k.jpg'];
const HDRS = ['satara_night_4k.hdr'];
const MODELS = ['xbot.glb', 'michelle.glb', 'sketchfab/mother_child.glb', 'sketchfab/man_rigged.glb', 'sketchfab/telescope.glb', 'sketchfab/toon_boy.glb', 'sketchfab/toon_girl.glb', 'sketchfab/toon_telescope.glb'];

const loadAll = () =>
  Promise.all([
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
