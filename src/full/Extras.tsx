import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { mulberry32 } from '../lib/random';

/** Soft round sprite texture shared by mist and dust. */
const blob = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c); return t;
  };
})();

/** Low ground mist: big, faint, camera-facing puffs hugging the lawn, drifting slowly. */
export const GroundMist: React.FC<{ t: number; count?: number; opacity?: number }> = ({ t, count = 70, opacity = 0.07 }) => {
  const puffs = useMemo(() => {
    const r = mulberry32(77);
    return Array.from({ length: count }, () => {
      const a = r() * Math.PI * 2, d = 3 + r() * 45;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d - 8, y: 0.25 + r() * 0.6, s: 5 + r() * 9, v: 0.06 + r() * 0.12, ph: r() * 10 };
    });
  }, [count]);
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: blob(), color: '#9fb4cf', transparent: true, opacity, depthWrite: false, fog: true }), [opacity]);
  return (
    <group>
      {puffs.map((p, i) => (
        <sprite key={i} material={mat} position={[p.x + Math.sin(t * p.v + p.ph) * 2.5 + t * p.v, p.y, p.z]} scale={[p.s, p.s * 0.32, 1]} />
      ))}
    </group>
  );
};

/** A single meteor streak across the sky between frames [f0, f0+len). */
export const ShootingStar: React.FC<{ f: number; f0: number; len?: number; from: [number, number, number]; to: [number, number, number] }> = ({ f, f0, len = 16, from, to }) => {
  const p = (f - f0) / len;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0, 0, 0]), 3));
    return g;
  }, []);
  if (p < 0 || p > 1) return null;
  const A = new THREE.Vector3(...from), B = new THREE.Vector3(...to);
  const head = A.clone().lerp(B, p), tail = A.clone().lerp(B, Math.max(0, p - 0.35));
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  pos.setXYZ(0, head.x, head.y, head.z); pos.setXYZ(1, tail.x, tail.y, tail.z); pos.needsUpdate = true;
  const fade = Math.sin(Math.PI * p);
  const col = geo.getAttribute('color') as THREE.BufferAttribute;
  col.setXYZ(0, 2.6 * fade, 2.5 * fade, 2.2 * fade); col.needsUpdate = true;
  return <lineSegments geometry={geo} frustumCulled={false}><lineBasicMaterial vertexColors toneMapped={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></lineSegments>;
};

/** A car driving along the road behind the yard: two headlights and their light pool. */
export const PassingCar: React.FC<{ f: number; period?: number; offset?: number }> = ({ f, period = 420, offset = 60 }) => {
  const k = ((f + offset) % period) / 260; // drives for 260 frames, then the road is empty
  if (k > 1) return null;
  const x = -75 + k * 150, z = -21.2;
  return (
    <group position={[x, 0.7, z]}>
      {[-0.7, 0.7].map((dz, i) => (
        <mesh key={i} position={[2.1, 0, dz]}><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color={[3, 2.8, 2.3]} toneMapped={false} /></mesh>
      ))}
      <mesh position={[-2.1, 0.05, 0]}><boxGeometry args={[0.1, 0.18, 1.5]} /><meshBasicMaterial color={[2.2, 0.15, 0.1]} toneMapped={false} /></mesh>
      <spotLight position={[2.3, 0, 0]} target-position={[x + 12, 0, z]} angle={0.5} penumbra={0.8} intensity={60} distance={26} color="#fff2d6" />
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[4.2, 0.9, 1.8]} /><meshStandardMaterial color="#121418" roughness={0.6} metalness={0.4} /></mesh>
    </group>
  );
};

/** An astronomer's red flashlight lying on the lawn, glowing on the grass. */
export const RedFlashlight: React.FC<{ position?: [number, number, number] }> = ({ position = [-0.55, 0.035, 0.65] }) => (
  <group position={position} rotation={[0, 0.7, Math.PI / 2]}>
    <mesh><cylinderGeometry args={[0.025, 0.025, 0.17, 16]} /><meshStandardMaterial color="#1d1f24" roughness={0.5} metalness={0.6} /></mesh>
    <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.028, 0.028, 0.012, 16]} /><meshBasicMaterial color={[2.6, 0.12, 0.08]} toneMapped={false} /></mesh>
    <pointLight position={[0, 0.25, 0]} intensity={0.9} distance={1.6} decay={2} color="#ff2a18" />
  </group>
);

/** Fine dust drifting past the lens in close space shots, for depth and scale. */
export const SpaceDust: React.FC<{ t: number; count?: number; spread?: number }> = ({ t, count = 500, spread = 14 }) => {
  const camera = useThree((s) => s.camera);
  const { geo, base } = useMemo(() => {
    const r = mulberry32(5); const base = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) base[i] = (r() - 0.5) * 2;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return { geo: g, base };
  }, [count]);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const c = camera.position;
  for (let i = 0; i < count; i++) {
    const w = (v: number) => ((v % 2) + 3) % 2 - 1; // wrap into [-1,1)
    pos.setXYZ(i, c.x + w(base[i * 3] + t * 0.012) * spread, c.y + w(base[i * 3 + 1] + t * 0.004) * spread * 0.6, c.z + w(base[i * 3 + 2] - t * 0.02) * spread);
  }
  pos.needsUpdate = true;
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={blob()} size={0.06} color="#c9b49a" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
};
