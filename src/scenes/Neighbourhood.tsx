import React, { useMemo } from 'react';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltf } from '../lib/assets';
import { mulberry32 } from '../lib/random';

/**
 * A real 3D street around the yard (CC BY models from Sketchfab, credited at the end):
 * houses with warm lit windows, trees, street lamps. Replaces the flat cut-out silhouettes.
 */
type Piece = { file: string; h: number; x: number; z: number; rot: number; lit?: number; porch?: [number, number, number] };

export const prep = (file: string, height: number, lit: number, seed: number) => {
  const src = gltf(`sketchfab/${file}.glb`);
  const m = SkeletonUtils.clone(src.scene) as THREE.Object3D;
  const r = mulberry32(seed);
  m.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = mats.map((mat) => {
      const name = (mat as THREE.Material).name || '';
      if (/Window_Glass/i.test(name)) {
        const g = (mat as THREE.MeshStandardMaterial).clone();
        const on = r() < lit;
        g.emissive = new THREE.Color(on ? '#ffb468' : '#0a0c10'); g.emissiveIntensity = on ? 2.2 : 0.2;
        g.color = new THREE.Color('#1a1a1a'); g.transparent = false; g.opacity = 1;
        return g;
      }
      if (file === 'trees') {
        const g = (mat as THREE.MeshStandardMaterial).clone();
        g.color = g.color.clone().multiply(new THREE.Color(0.32, 0.4, 0.42));
        return g;
      }
      if (file === 'street_lamp' && name === 'light') {
        const g = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, 1.4), toneMapped: false });
        return g;
      }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
  m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m);
  const size = box.getSize(new THREE.Vector3());
  m.position.set(-(box.min.x + size.x / 2), -box.min.y, -(box.min.z + size.z / 2));
  const inner = new THREE.Group(); inner.add(m); inner.scale.setScalar(height / size.y);
  const wrap = new THREE.Group(); wrap.add(inner);
  return wrap;
};

const Piece: React.FC<Piece & { seed: number; porchOn?: boolean }> = ({ file, h, x, z, rot, lit = 0.5, porch, seed, porchOn = true }) => {
  const obj = useMemo(() => prep(file, h, lit, seed), [file, h, lit, seed]);
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <primitive object={obj} />
      {porch && porchOn && <pointLight position={porch} intensity={6} distance={9} decay={2} color="#ffb066" />}
    </group>
  );
};

/** Houses face +z by default (the purple house faces +x). Rotation turns each toward the yard at the origin. */
const face = (x: number, z: number, own = 0) => Math.atan2(-x, -z) + own;
const STREET: Piece[] = [
  { file: 'house_american', h: 7.5, x: -26, z: -30, rot: face(-26, -30), lit: 0.45, porch: [0, 2.6, 7] },
  { file: 'house_victorian', h: 9.5, x: -2, z: -38, rot: face(-2, -38), porch: [0, 2.8, 5] },
  { file: 'house_suburban', h: 8.5, x: 20, z: -34, rot: face(20, -34, -Math.PI / 2), lit: 0.6, porch: [4.5, 2.5, 0] },
  { file: 'house_raised', h: 7.5, x: 40, z: -16, rot: face(40, -16), porch: [0, 3.5, 5] },
  { file: 'house_american', h: 7.5, x: -44, z: -8, rot: face(-44, -8), lit: 0.3, porch: [0, 2.6, 7] },
];
const TREES: [number, number, number, number][] = [[-14, -24, 9, 0.3], [9, -27, 10, 1.4], [31, -27, 9, 2.2], [-36, -20, 10, 0.9], [-8, -52, 11, 2.8], [26, -54, 12, 0.4], [50, -34, 11, 1.7], [-56, -30, 12, 2.5]];
const LAMPS: [number, number][] = [[-12, -16], [14, -18]];

/** `f`: frame in the shot. Late in long holds, a neighbour's porch light goes out (bedtime). */
export const Neighbourhood: React.FC<{ f?: number }> = ({ f = 0 }) => (
  <group>
    {STREET.map((p, i) => <Piece key={i} {...p} seed={11 + i} porchOn={!(i === 1 && f > 200)} />)}
    {TREES.map(([x, z, h, rot], i) => <Piece key={`t${i}`} file="trees" h={h} x={x} z={z} rot={rot} seed={40 + i} />)}
    {LAMPS.map(([x, z], i) => (
      <group key={`l${i}`}>
        <Piece file="street_lamp" h={5.2} x={x} z={z} rot={face(x, z)} seed={60 + i} />
        <pointLight position={[x, 4.9, z]} intensity={22} distance={16} decay={2} color="#ffc27a" />
      </group>
    ))}
    {/* A road in front of the houses */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -22]}><planeGeometry args={[140, 7]} /><meshStandardMaterial color="#1b1d21" roughness={0.95} /></mesh>
  </group>
);
