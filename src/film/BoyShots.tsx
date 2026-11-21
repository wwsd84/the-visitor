import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, Easing, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../scenes/Stage';
import { NightLandscape, TwilightSky } from '../scenes/Silhouette';
import { Starfield, BlackHole } from '../scenes/parts';
import { MocapCharacter } from '../scenes/Mocap';
import { Model, ContactShadow } from '../scenes/Stargaze';
import { keys } from '../lib/ease';
import { mulberry32 } from '../lib/random';

let grassTex: THREE.Texture | null = null;
const grass = () => {
  if (grassTex) return grassTex;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!; const r = mulberry32(11);
  g.fillStyle = '#0d1409'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 30000; i++) { const x = r() * N, y = r() * N, l = 4 + r() * 12, t = r();
    g.strokeStyle = t > 0.7 ? '#223317' : t > 0.35 ? '#172510' : '#0a1007'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - l); g.stroke(); }
  grassTex = new THREE.CanvasTexture(c); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(26, 26); grassTex.colorSpace = THREE.SRGBColorSpace; grassTex.anisotropy = 8;
  return grassTex;
};

/** Telescope model: at rotationY 0 its objective points toward -Z (≈25° up). Yaw that aims it from `at` toward `target`. */
const aimTelescope = (at: [number, number, number], target: [number, number, number]) => Math.atan2(-(target[0] - at[0]), -(target[2] - at[2]));

const ease = (f: number, a: number, b: number, from: number, to: number) =>
  interpolate(f, [a, b], [from, to], { easing: Easing.bezier(0.42, 0, 0.25, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

/** The night yard: sky, distant houses, lawn, lighting, telescope. */
const Yard: React.FC<{ f: number; children: React.ReactNode; bh?: { scale: number; intensity: number; pos?: [number, number, number] } }> = ({ f, children, bh }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      <TwilightSky glowDir={-0.9} />
      <Starfield time={f / fps} count={12000} radius={700} brightness={1.0} />
      <group position={[0, -0.05, -20]}><NightLandscape /></group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial map={grass()} color="#5d6656" roughness={1} />
      </mesh>
      <hemisphereLight args={['#4a5f9e', '#0a0c10', 0.4]} />
      <directionalLight position={[-3, 5, -6]} intensity={2.2} color="#a8c0ff" />
      <pointLight position={[1.4, 1.5, 2.4]} intensity={4} distance={8} decay={2} color="#ffb66e" />
      {children}
      {bh && (
        <group position={bh.pos ?? [-6, 18, -40]}>
          <BlackHole time={f / fps} scale={bh.scale} intensity={bh.intensity} />
        </group>
      )}
    </>
  );
};

/** Standing at the telescope, he notices something and looks up at it. */
// He faces three-quarters away from camera; the visitor hangs exactly where he faces.
const LOOK_YAW = Math.PI - 0.75;
const LOOK_DIR: [number, number] = [Math.sin(LOOK_YAW), Math.cos(LOOK_YAW)];
const BH_POS: [number, number, number] = [LOOK_DIR[0] * 34, 21, LOOK_DIR[1] * 34];
export const ShotLookUp: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const look = ease(f, 40, 100, 0, 1);
  // Camera behind his shoulder: starts on him, then tilts up along his gaze to the visitor.
  const tx = keys(f, [0, 70, 170], [0.1, 0.4, BH_POS[0] * 0.18]);
  const ty = keys(f, [0, 70, 170], [1.05, 1.4, 4.6]);
  const tz = keys(f, [0, 70, 170], [0, -0.6, BH_POS[2] * 0.18]);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(f, [0, 180], [-1.7, -1.4]), 0.75, keys(f, [0, 180], [2.4, 2.0])], target: [tx, ty, tz], fov: 36 }} bloom={0.5} bloomThreshold={1.1} background="#000">
        <Yard f={f} bh={{ pos: BH_POS, scale: interpolate(f, [0, 180], [0.5, 0.9]), intensity: interpolate(f, [50, 170], [0, 0.6], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Standing_Idle.fbx" time={f / fps} loop lockXZ rotationY={LOOK_YAW} relaxHands={0}
            lookAt={{ target: BH_POS, weight: look }} audit="boy" />
          <ContactShadow size={0.9} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={1.3} position={[0.75, 0, -0.1]} rotationY={aimTelescope([0.75, 0, -0.1], BH_POS)} />
          <ContactShadow position={[0.75, 0, -0.1]} size={0.8} opacity={0.5} />
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};

/** Kneeling at the telescope: low side angle, slow push. */
export const ShotKneel: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(f, [0, 180], [-2.2, -1.7]), 0.5, keys(f, [0, 180], [1.9, 1.5])], target: [0.2, 0.62, -0.2], fov: 34 }} bloom={0.5} bloomThreshold={1.1} background="#000">
        <Yard f={f} bh={{ scale: 0.3, intensity: 0.35, pos: [10, 20, -42] }}>
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Kneeling.fbx" time={Math.min(f / fps, 4.6)} lockXZ rotationY={0.35} relaxHands={0} />
          <ContactShadow size={1.0} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={1.05} position={[0.55, 0, -0.35]} rotationY={-1.2} />
          <ContactShadow position={[0.55, 0, -0.35]} size={0.7} opacity={0.5} />
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};

const FINAL_BH: [number, number, number] = [-4, 14, -30];
/** Closing wide: small boy under a big sky, camera cranes up to the visitor. */
export const ShotFinal: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [3.4, keys(f, [0, 240], [0.4, 1.4]), 6.5], target: [0, keys(f, [0, 240], [1.2, 4.5]), -2], fov: 40 }} bloom={0.6} bloomThreshold={1.0} background="#000">
        <Yard f={f} bh={{ scale: 0.9, intensity: interpolate(f, [0, 120], [0.3, 0.75], { extrapolateRight: 'clamp' }), pos: FINAL_BH }}>
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Standing_Idle.fbx" time={f / fps + 2} anchor={2} loop lockXZ rotationY={Math.atan2(FINAL_BH[0], FINAL_BH[2])} relaxHands={0}
            lookAt={{ target: FINAL_BH, weight: 1 }} audit="boy" />
          <ContactShadow size={0.9} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={1.3} position={[0.7, 0, -0.4]} rotationY={aimTelescope([0.7, 0, -0.4], FINAL_BH)} />
          <ContactShadow position={[0.7, 0, -0.4]} size={0.8} opacity={0.5} />
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};
