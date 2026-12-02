import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Stage } from '../scenes/Stage';
import meta from './plates.json';

/**
 * Photo plates: real photographs (cut from 16k CC0 panoramas by scripts/plates.py) as the background of a 3D shot.
 * The 3D camera sits at the origin and looks exactly where the plate was cut, with the same field of view,
 * so anything placed in world space lands in the photograph where it should; the panorama itself lights it.
 */
export type PlateName = keyof typeof meta;
type V3 = [number, number, number];

export const plateInfo = (name: PlateName) => {
  const m = meta[name];
  const y = THREE.MathUtils.degToRad(m.yaw), p = THREE.MathUtils.degToRad(m.pitch);
  const f = new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f);
  const tx = Math.tan(THREE.MathUtils.degToRad(m.hfov) / 2), ty = tx * 9 / 16;
  const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(ty));
  return { ...m, f, r, u, tx, ty, vfov };
};

/** World point on the ray through screen position (x, y) in [-1, 1] (y up), `d` units from the camera. */
export const onPlate = (name: PlateName, x: number, y: number, d: number): V3 => {
  const P = plateInfo(name);
  const v = P.f.clone().addScaledVector(P.r, x * P.tx).addScaledVector(P.u, y * P.ty).normalize().multiplyScalar(d);
  return [v.x, v.y, v.z];
};
/** Screen position (x, y in [-1, 1], y up) of a world point, for DOM overlays that follow 3D things. */
export const toPlate = (name: PlateName, p: THREE.Vector3 | V3) => {
  const P = plateInfo(name); const v = Array.isArray(p) ? new THREE.Vector3(...p) : p;
  const z = v.dot(P.f); return { x: v.dot(P.r) / z / P.tx, y: v.dot(P.u) / z / P.ty, z };
};
/** The same, in pixels of a 1920x1080 frame. */
export const toPx = (name: PlateName, p: THREE.Vector3 | V3) => { const s = toPlate(name, p); return { x: (s.x + 1) * 960, y: (1 - s.y) * 540 }; };

/** A camera-facing quad that exactly fills the frame at distance d. */
const Quad: React.FC<{ name: PlateName; tex: THREE.Texture; d: number; k?: number; order: number; opacity?: number; transparent?: boolean }> = ({ name, tex, d, k = 1, order, opacity = 1, transparent = false }) => {
  const P = plateInfo(name);
  const q = useMemo(() => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(P.r, P.u, P.f.clone().negate())), [name]); // eslint-disable-line react-hooks/exhaustive-deps
  if (opacity <= 0) return null;
  const pos = P.f.clone().multiplyScalar(d);
  return (
    <mesh position={pos} quaternion={q} renderOrder={order} frustumCulled={false}>
      <planeGeometry args={[2 * d * P.tx, 2 * d * P.ty]} />
      <meshBasicMaterial map={tex} color={new THREE.Color(k, k, k)} toneMapped={false} depthWrite={false} depthTest={false} fog={false} transparent={transparent || opacity < 1} opacity={opacity} />
    </mesh>
  );
};

/**
 * A 3D stage over a photo plate. `fg` (the plate with its sky cut out) is drawn after anything with renderOrder < 5,
 * so smoke and dust rise from behind the skyline; give things renderOrder >= 6 to pass in front of the buildings.
 */
export const PlateStage: React.FC<{
  name: PlateName; plate: THREE.Texture; fg?: THREE.Texture | null; fgOpacity?: number; k?: number;
  bloom?: number; bloomThreshold?: number; far?: number; children?: React.ReactNode;
}> = ({ name, plate, fg = null, fgOpacity = 1, k = 1, bloom = 1.0, bloomThreshold = 0.9, far = 30000, children }) => {
  const P = plateInfo(name);
  const target = P.f.clone().multiplyScalar(100);
  return (
    <Stage cam={{ pos: [0, 0, 0], target: [target.x, target.y, target.z], fov: P.vfov }} bloom={bloom} bloomThreshold={bloomThreshold} background="#000" far={far}>
      <Quad name={name} tex={plate} d={far * 0.95} k={k} order={-10} />
      {fg && <Quad name={name} tex={fg} d={far * 0.9} k={k} order={5} transparent opacity={fgOpacity} />}
      {children}
    </Stage>
  );
};
