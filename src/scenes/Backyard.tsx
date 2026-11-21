import React, { useMemo } from 'react';
import * as THREE from 'three';
import { VoxelInstances } from './parts';
import { VoxelData } from '../lib/voxelPlanet';
import { fbm3, mulberry32 } from '../lib/random';

type V = [number, number, number, string];

const pack = (vox: V[], size = 1): VoxelData => {
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const mats = new Float32Array(vox.length * 16);
  const cols = new Float32Array(vox.length * 3);
  vox.forEach(([x, y, z, hex], i) => {
    m.makeScale(size, size, size).setPosition(x * size, y * size, z * size);
    mats.set(m.elements, i * 16);
    c.set(hex);
    cols.set([c.r, c.g, c.b], i * 3);
  });
  return { matrices: mats, colors: cols, count: vox.length };
};

const buildYard = (): V[] => {
  const rnd = mulberry32(5);
  const v: V[] = [];
  // Ground: grass top over dirt, gentle height variation.
  for (let x = -30; x <= 30; x++)
    for (let z = -26; z <= 14; z++) {
      const h = Math.floor(fbm3(x * 0.08, 0, z * 0.08, 3, 2) * 2.2);
      for (let y = -2; y <= h; y++) {
        const top = y === h;
        const g = rnd();
        v.push([x, y, z, top ? (g > 0.7 ? '#3f7d34' : g > 0.3 ? '#356d2d' : '#2e6128') : y > -1 ? '#6b4a2f' : '#57402c']);
      }
    }
  // Picket fence along the back.
  for (let x = -30; x <= 30; x++) {
    v.push([x, 3, -18, '#d9d4c7']);
    if (x % 2 === 0) for (let y = 1; y <= 5; y++) v.push([x, y, -18, '#ebe6da']);
  }
  // House on the right.
  for (let x = 12; x <= 22; x++)
    for (let z = -14; z <= -6; z++)
      for (let y = 1; y <= 9; y++) {
        const wall = x === 12 || x === 22 || z === -6 || z === -14;
        if (!wall) continue;
        const win = z === -6 && y >= 4 && y <= 6 && ((x >= 14 && x <= 16) || (x >= 18 && x <= 20));
        const door = x === 12 && z >= -9 && z <= -8 && y <= 5;
        v.push([x, y, z, win ? '#ffcf7a' : door ? '#5b3a24' : y === 1 ? '#a39a8c' : '#d8cdb9']);
      }
  for (let i = 0; i <= 6; i++)
    for (let x = 11 + i; x <= 23 - i; x++)
      for (let z = -15; z <= -5; z++) if (x === 11 + i || x === 23 - i || i === 6) v.push([x, 10 + i, z, '#7a3b2e']);
  // Tree on the left.
  for (let y = 1; y <= 7; y++) v.push([-20, y, -12, '#5a3d26'], [-19, y, -12, '#5a3d26']);
  for (let x = -25; x <= -14; x++)
    for (let y = 6; y <= 14; y++)
      for (let z = -17; z <= -7; z++) {
        const d = Math.hypot(x + 19.5, (y - 10) * 1.1, z + 12);
        if (d < 5.2 && fbm3(x * 0.4, y * 0.4, z * 0.4, 2, 8) > 0.38) v.push([x, y, z, rnd() > 0.5 ? '#2f6b34' : '#275a2c']);
      }
  return v;
};

// A small voxel kid, scale 0.5, looking up through the telescope.
const buildKid = (): V[] => {
  const v: V[] = [];
  const skin = '#f1c7a0', shirt = '#3d6fd6', pants = '#2b3346', hair = '#f2c14e', shoe = '#222';
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) v.push([x, y, z, c]);
  };
  box(-2, -1, 0, 0, -1, 1, shoe); box(1, 2, 0, 0, -1, 1, shoe);
  box(-2, -1, 1, 5, -1, 0, pants); box(1, 2, 1, 5, -1, 0, pants);
  box(-2, 2, 6, 11, -1, 1, shirt);
  box(-4, -3, 7, 11, -1, 0, shirt); box(3, 4, 7, 11, 0, 2, shirt); // right arm reaching forward
  box(3, 4, 7, 8, 3, 3, skin);
  box(-3, 3, 12, 17, -3, 3, skin);
  box(-3, 3, 17, 18, -3, 3, hair); box(-3, 3, 13, 17, -3, -3, hair); box(-3, -3, 14, 17, -3, 3, hair); box(3, 3, 14, 17, -3, 3, hair);
  box(-1, 1, 19, 20, -1, 1, hair); // bun
  box(-2, -2, 15, 15, 3, 3, '#1b1b1b'); box(1, 1, 15, 15, 3, 3, '#1b1b1b'); // eyes
  return v;
};

export const Backyard: React.FC<{ time: number; frame: number }> = ({ time }) => {
  const yard = useMemo(() => pack(buildYard()), []);
  const kid = useMemo(() => pack(buildKid(), 0.28), []);
  return (
    <group>
      <hemisphereLight args={['#5b74c9', '#0a0d14', 0.35]} />
      <directionalLight position={[-30, 40, 20]} intensity={0.55} color="#9db4ff" />
      {/* Warm light spilling from the house windows */}
      <pointLight position={[-3, 6, 6]} intensity={40} distance={20} decay={2} color="#a9c0ff" />
      <pointLight position={[17, 5, -3]} intensity={140} distance={40} decay={2} color="#ffb85c" />
      <VoxelInstances data={yard} />
      <group position={[0, 1.1, 0]} rotation={[0, 0.5, 0]}>
        <VoxelInstances data={kid} />
        {/* Telescope on a tripod */}
        <group position={[0.9, 2.5, 1.2]} rotation={[-0.95, 0, -0.18]}>
          <mesh>
            <cylinderGeometry args={[0.32, 0.26, 3.6, 32]} />
            <meshStandardMaterial color="#eef0f4" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0, 1.85, 0]}>
            <cylinderGeometry args={[0.36, 0.36, 0.3, 32]} />
            <meshStandardMaterial color="#1c1f27" roughness={0.5} />
          </mesh>
        </group>
        {[0, 2.1, 4.2].map((a) => (
          <mesh key={a} position={[0.9 + Math.cos(a) * 0.5, 1.2, 1.2 + Math.sin(a) * 0.5]} rotation={[Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]}>
            <cylinderGeometry args={[0.05, 0.05, 2.5, 8]} />
            <meshStandardMaterial color="#2a2d35" />
          </mesh>
        ))}
      </group>
      {/* Window glow halos */}
      {[15, 19].map((x) => (
        <mesh key={x} position={[x, 5, -5.4]}>
          <planeGeometry args={[3, 3]} />
          <meshBasicMaterial color={[2.6, 1.7, 0.7]} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 30 + Math.sin(time * 0.1) * 0.2, -150]}>
        <sphereGeometry args={[3.5, 48, 32]} />
        <meshBasicMaterial color={[1.25, 1.25, 1.35]} toneMapped={false} />
      </mesh>
    </group>
  );
};
