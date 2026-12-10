import React, { useMemo } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { mulberry32 } from '../lib/random';
import { useTexFile } from '../lib/ph';
import { MocapCharacter } from '../scenes/Mocap';
import { PlateStage, plateInfo, toPx } from './Plates';
import { V3 } from './Fx';

/**
 * Round 29b, "But the rooms behind them are empty.": shown, not told. Cut A: an empty room after the shock wave, glass
 * across the floor, grey light from the blown-out window (the room plate). Cut B, as the line ends: where the people are,
 * in the building's inner corridor (Poly Haven debris_basement_corridor, CC0): a few dark figures kneeling and sitting
 * against the wall, away from every window, one lit by a phone. Silhouettes only, no faces.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
export const SHELTER_CUT = 84; // frames of cut A
const H_CAM = 1.95; // measured off the plate: the floor 5 m out sits ~21° below the horizon

export const ShotShelter: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const plate = useTexFile('assets/ph/plates/corrA.jpg');
  const I = plateInfo('corrA');
  const fwd = new THREE.Vector3(I.f.x, 0, I.f.z).normalize(), side = new THREE.Vector3(I.r.x, 0, I.r.z).normalize();
  const G = (lat: number, d: number): V3 => { const v = fwd.clone().multiplyScalar(d).addScaledVector(side, lat); return [v.x, -H_CAM, v.z]; };
  const yaw = Math.atan2(-fwd.x, -fwd.z);
  const motes = useMemo(() => { const R = mulberry32(11); return Array.from({ length: 60 }, () => ({ x: R() * 1920, y: R() * 1080, r: 0.8 + R() * 2.2, v: 0.1 + R() * 0.25, ph: R() * 6.28 })); }, []);
  if (f < SHELTER_CUT) {
    const u = ease(f / SHELTER_CUT);
    return (
      <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
        <Img src={staticFile('assets/ph/plates/room_after.jpg')} style={{ position: 'absolute', width: 1920, height: 1080, transformOrigin: '60% 70%', transform: `scale(${1.08 + 0.06 * u})`, filter: 'brightness(0.86) saturate(0.55) contrast(1.05)' }} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 80% at 60% 45%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.55) 100%)' }} />
        {motes.map((m, i) => <div key={i} style={{ position: 'absolute', left: m.x + Math.sin(f * 0.02 + m.ph) * 14, top: (m.y - f * m.v + 1080) % 1080, width: m.r * 2, height: m.r * 2, borderRadius: '50%', background: 'rgba(235,232,225,0.3)', filter: 'blur(1px)' }} />)}
      </AbsoluteFill>
    );
  }
  const g = f - SHELTER_CUT, n = dur - SHELTER_CUT;
  const push = 1.02 + 0.06 * ease(Math.min(1, g / n));
  const phoneAt = G(-0.85, 5.3); const ph = toPx('corrA', [phoneAt[0], phoneAt[1] + 0.55, phoneAt[2]]);
  if (!plate) return null;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '45% 60%', filter: 'brightness(0.74) saturate(0.6) contrast(1.1)' }}>
        <PlateStage name="corrA" plate={plate} k={1} bloom={0.6} bloomThreshold={0.95} far={200}>
          {/* a family against the inner wall (kneeling, sitting), and a man standing further down by the door */}
          <MocapCharacter file="sketchfab/man_rigged.glb" height={1.8} source="mixamo/Kneeling.fbx" time={4.6} plaster silhouette lockXZ position={G(-1.15, 4.3)} rotationY={yaw - 0.7} relaxHands={0.2} />
          <MocapCharacter file="sketchfab/man_rigged.glb" height={1.66} source="mixamo/Kneeling.fbx" time={4.6} plaster silhouette lockXZ position={G(-1.0, 6.3)} rotationY={yaw + 2.4} relaxHands={0.2} />
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.2} source="mixamo/Kneeling.fbx" time={4.6} plaster silhouette lockXZ position={G(-0.7, 5.3)} rotationY={yaw + 1.3} relaxHands={0} />
          <MocapCharacter file="sketchfab/man_rigged.glb" height={1.78} source="mixamo/Standing_Idle.fbx" time={1.2 + g / 30} plaster silhouette lockXZ position={G(-0.2, 9.8)} rotationY={yaw + 0.2} relaxHands={0.35} />
        </PlateStage>
      </AbsoluteFill>
      {/* the phone they are all looking at: a small cold glow in the middle of the group */}
      <AbsoluteFill style={{ mixBlendMode: 'screen', background: `radial-gradient(circle at ${ph.x}px ${ph.y}px, rgba(170,195,255,0.5) 0px, rgba(120,150,230,0.14) 34px, rgba(0,0,0,0) 180px)` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 75% 80% at 45% 55%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)' }} />
      {motes.map((m, i) => <div key={i} style={{ position: 'absolute', left: m.x + Math.sin(f * 0.02 + m.ph) * 12, top: (m.y - g * m.v * 0.6 + 1080) % 1080, width: m.r * 1.6, height: m.r * 1.6, borderRadius: '50%', background: 'rgba(225,228,235,0.18)', filter: 'blur(1px)' }} />)}
    </AbsoluteFill>
  );
};
