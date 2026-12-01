import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { continueRender, delayRender, staticFile } from 'remotion';

/**
 * Lazy loaders for the Poly Haven (CC0) assets in public/assets/ph/ (fetched by scripts/polyhaven.py).
 * Each hook holds the frame (delayRender) until its asset is loaded, so a shot only pays for what it uses.
 */
const cache = new Map<string, Promise<unknown>>();
const done = new Map<string, unknown>();

function useAsset<T>(key: string, load: () => Promise<T>): T | null {
  const [v, setV] = useState<T | null>((done.get(key) as T) ?? null);
  useEffect(() => {
    if (v) return;
    const h = delayRender(`ph:${key}`, { timeoutInMilliseconds: 180000 });
    if (!cache.has(key)) cache.set(key, load().then((x) => { done.set(key, x); return x; }));
    (cache.get(key) as Promise<T>).then((x) => { setV(x); continueRender(h); });
  }, [key, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

export const usePHModel = (id: string) =>
  useAsset<GLTF>(`m:${id}`, () => new Promise((res, rej) => new GLTFLoader().load(staticFile(`assets/ph/models/${id}/${id}.gltf`), res, undefined, rej)));

export type PBR = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
const loadTex = (url: string, srgb: boolean) => new Promise<THREE.Texture>((res, rej) => new THREE.TextureLoader().load(url, (t) => {
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; res(t);
}, undefined, rej));
export const usePHTex = (id: string) =>
  useAsset<PBR>(`t:${id}`, async () => {
    const b = staticFile(`assets/ph/tex/${id}`);
    const [map, normalMap, roughnessMap] = await Promise.all([loadTex(`${b}/diff.jpg`, true), loadTex(`${b}/nor.jpg`, false), loadTex(`${b}/rough.jpg`, false)]);
    return { map, normalMap, roughnessMap };
  });
/** A PBR set with its own tiling (textures are cloned so different surfaces can repeat differently). */
export const tiled = (p: PBR | null, rx: number, ry: number): Partial<PBR> => {
  if (!p) return {};
  const c = (t: THREE.Texture) => { const k = t.clone(); k.repeat.set(rx, ry); k.needsUpdate = true; return k; };
  return { map: c(p.map), normalMap: c(p.normalMap), roughnessMap: c(p.roughnessMap) };
};

export const usePHHdri = (id: string) =>
  useAsset<THREE.DataTexture>(`h:${id}`, () => new Promise((res, rej) => new HDRLoader().load(staticFile(`assets/ph/hdri/${id}.hdr`), (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping; res(t);
  }, undefined, rej)));

/** A loaded glTF scene, cloned, centred and scaled so its bounding sphere has radius `r`. */
export const fitModel = (g: GLTF | null, r: number, opts: { dielectric?: boolean } = { dielectric: true }) => {
  if (!g) return null;
  const s = g.scene.clone(true);
  const box = new THREE.Box3().setFromObject(s); const sph = box.getBoundingSphere(new THREE.Sphere());
  const k = r / Math.max(1e-6, sph.radius);
  s.position.sub(sph.center.multiplyScalar(k)); s.scale.setScalar(k);
  const wrap = new THREE.Group(); wrap.add(s);
  s.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true;
    // scans are dielectric; the packed ARM texture's metalness channel otherwise turns them into black mirrors when nothing surrounds them
    const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
    m.material = mats.map((mt) => { const c = mt.clone(); if (opts.dielectric) { c.metalness = 0; c.metalnessMap = null; } return c; }) as unknown as THREE.Material;
    if (!Array.isArray(m.material) || (m.material as THREE.Material[]).length === 1) m.material = (m.material as unknown as THREE.Material[])[0];
  });
  return wrap;
};

/** Any texture file under public/ (e.g. 'assets/milky_way.jpg'). Load OUTSIDE the canvas and pass it in. */
export const useTexFile = (path: string, srgb = true) => useAsset<THREE.Texture>(`f:${path}`, () => loadTex(staticFile(path), srgb));
