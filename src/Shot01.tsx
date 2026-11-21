import React from 'react';
import { AbsoluteFill, interpolate, Easing, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from './scenes/Stage';
import { NightLandscape, TwilightSky } from './scenes/Silhouette';
import { Starfield, BlackHole } from './scenes/parts';
import { MocapCharacter } from './scenes/Mocap';
import { Model, ContactShadow } from './scenes/Stargaze';
import { keys } from './lib/ease';
import * as THREE from 'three';
import { mulberry32 } from './lib/random';

// Dark lawn: generated grass blades, tiled.
let grassTex: THREE.Texture | null = null;
const grass = () => {
  if (grassTex) return grassTex;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!; const r = mulberry32(11);
  g.fillStyle = '#121a0e'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 26000; i++) { const x = r() * N, y = r() * N, l = 3 + r() * 9, t = r();
    g.strokeStyle = t > 0.7 ? '#24361a' : t > 0.35 ? '#1a2913' : '#0c1309'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - l); g.stroke(); }
  grassTex = new THREE.CanvasTexture(c); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(10, 10); grassTex.colorSpace = THREE.SRGBColorSpace; grassTex.anisotropy = 8;
  return grassTex;
};
import { useAssetsReady } from './lib/assets';

// Eased curve with a small settle: rises to `peak` by `end`, settles to `hold` by `settle`.
const gaze = (f: number, start: number, end: number, settle: number, peak: number, hold: number) =>
  interpolate(f, [start, end, settle], [0, peak, hold], {
    easing: Easing.bezier(0.42, 0, 0.25, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

/** Shot 1: the boy in the yard at night, noticing something and slowly looking up. */
export const Shot01: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!ok) return null;
  // Performance: head leads, neck follows, chest last (overlapping action)
  const head = gaze(f, 52, 100, 122, -0.6, -0.55);
  const neck = gaze(f, 58, 108, 128, -0.22, -0.2);
  const chest = gaze(f, 66, 116, 136, -0.13, -0.12);
  // Camera: low three-quarter, slow push-in, slight tilt up following his gaze
  const camZ = keys(f, [0, 180], [3.3, 2.5]);
  const camX = keys(f, [0, 180], [1.55, 1.2]);
  const lookY = keys(f, [0, 70, 150], [1.0, 1.05, 1.32]);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [camX, 0.62, camZ], target: [0.05, lookY, 0], fov: 32 }} bloom={0.5} bloomThreshold={1.1} background="#000">
        <TwilightSky glowDir={-0.9} />
        <Starfield time={f / fps} count={12000} radius={700} brightness={1.0} />
        <group position={[0, -0.05, -20]}>
          <NightLandscape />
        </group>
        {/* Ground: dark lawn that catches the light */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[22, 64]} />
          <meshStandardMaterial map={grass()} color="#9aa38f" roughness={1} />
        </mesh>
        {/* Light: cool moon rim from behind, warm window fill from front-left, dim sky */}
        <hemisphereLight args={['#4a5f9e', '#0a0c10', 0.45]} />
        <directionalLight position={[-3, 5, -6]} intensity={2.2} color="#a8c0ff" />
        <pointLight position={[1.4, 1.5, 2.4]} intensity={4} distance={8} decay={2} color="#ffb66e" />
        <pointLight position={[1.6, 2.2, 1.8]} intensity={0.8} distance={6} decay={2} color="#c9d6ff" />
        <MocapCharacter
          file="sketchfab/toon_boy.glb" height={1.45} source="xbot.glb" clip="idle"
          time={f / fps} anchor={0} loop lockXZ rotationY={0.25} relaxHands={0}
          overrides={{ CC_Base_Head: [head, 0, 0], CC_Base_NeckTwist01: [neck, 0, 0], CC_Base_Spine02: [chest, 0, 0] }}
        />
        <ContactShadow position={[0, 0, 0]} size={0.9} opacity={0.6} />
        <Model file="sketchfab/telescope.glb" height={1.3} position={[0.7, 0, -0.4]} rotationY={-1.2} />
        <ContactShadow position={[0.7, 0, -0.4]} size={0.8} opacity={0.5} />
        <group position={[-6, 18, -40]}>
          <BlackHole time={f / fps} scale={interpolate(f, [0, 180], [0.22, 0.5])} intensity={interpolate(f, [60, 170], [0.0, 0.5], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
        </group>
      </Stage>
    </AbsoluteFill>
  );
};
