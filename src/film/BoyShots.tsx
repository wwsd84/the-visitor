import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, Easing, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../scenes/Stage';
import { TwilightSky } from '../scenes/Silhouette';
import { Neighbourhood } from '../scenes/Neighbourhood';
import { GroundMist, PassingCar, RedFlashlight, ShootingStar } from '../full/Extras';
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

export const ease = (f: number, a: number, b: number, from: number, to: number) =>
  interpolate(f, [a, b], [from, to], { easing: Easing.bezier(0.42, 0, 0.25, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

/** The night yard: sky, distant houses, lawn, lighting, telescope. */
export const Yard: React.FC<{ f: number; children: React.ReactNode; noStars?: boolean; starBright?: number; meteor?: number; flashlight?: boolean; bh?: { scale: number; intensity: number; pos?: [number, number, number] } }> = ({ f, children, bh, noStars, starBright = 1.0, meteor, flashlight = true }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      <TwilightSky glowDir={-0.9} />
      {!noStars && <Starfield time={f / fps} count={12000} radius={700} brightness={starBright} />}
      <Neighbourhood f={f} />
      <GroundMist t={f / fps} />
      <PassingCar f={f} />
      {flashlight && <RedFlashlight />}
      {meteor !== undefined && <ShootingStar f={f} f0={meteor} from={[-120, 150, -300]} to={[40, 95, -320]} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial map={grass()} color="#5d6656" roughness={1} />
      </mesh>
      <hemisphereLight args={['#4a5f9e', '#0a0c10', 0.4]} />
      <directionalLight position={[-3, 5, -6]} intensity={2.2} color="#a8c0ff" />
      {/* Storified-style diorama light: a cool, crisp key on the figure, a cold rim from the sky, teal haze. */}
      <fog attach="fog" args={['#0c1824', 30, 160]} />
      <spotLight position={[2.6, 3.8, 3.2]} angle={0.45} penumbra={0.85} intensity={38} distance={14} decay={2} color="#d6e6ff" />
      <spotLight position={[-2.5, 2.6, -3.5]} angle={0.6} penumbra={0.9} intensity={22} distance={12} decay={2} color="#7fb4d8" />
      <pointLight position={[1.4, 1.5, 2.4]} intensity={0.8} distance={6} decay={2} color="#ffb66e" />
      {children}
      {bh && (
        <group position={bh.pos ?? [-6, 18, -40]}>
          <BlackHole time={f / fps} scale={bh.scale} intensity={bh.intensity} />
        </group>
      )}
    </>
  );
};

// ---- Staging geometry (all directions computed, then audited) ----
/** Telescope eyepiece, in the model's own space (measured with a marker), for height 1.3. */
const EP_LOCAL = new THREE.Vector3(0, 0.88, 0.36);
const TELESCOPE_ELEV = THREE.MathUtils.degToRad(25);
const rotY = (v: THREE.Vector3, yaw: number) => v.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
/** Stage a boy at the origin facing `yaw`, with the telescope's eyepiece `reach` metres in front of him. */
export const stage = (yaw: number, reach = 0.45, teleH = 1.3) => {
  const k = teleH / 1.3; const EPL = EP_LOCAL.clone().multiplyScalar(k);
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const ep = fwd.clone().multiplyScalar(reach).setY(EPL.y);
  // Telescope points along the boy's facing direction, 25° up; it rotates about its own origin.
  const teleYaw = Math.atan2(-fwd.x, -fwd.z);
  const telePos = ep.clone().sub(rotY(EPL, teleYaw));
  const sky = ep.clone().add(new THREE.Vector3(fwd.x * Math.cos(TELESCOPE_ELEV), Math.sin(TELESCOPE_ELEV), fwd.z * Math.cos(TELESCOPE_ELEV)).multiplyScalar(40));
  return { yaw, ep: ep.toArray() as [number, number, number], sky: sky.toArray() as [number, number, number], telePos: [telePos.x, 0, telePos.z] as [number, number, number], teleYaw, teleH };
};
/** Camera for a staged boy: to his side (`side` = +1 right / -1 left), a little behind, so boy + telescope + eye line all read. */
export const sideCam = (st: ReturnType<typeof stage>, side: number, dist: number, back: number, h: number): [number, number, number] => {
  const fwd = new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x).multiplyScalar(side);
  return right.multiplyScalar(dist).addScaledVector(fwd, -back).setY(h).toArray() as [number, number, number];
};
export const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Tonight: at his telescope, he looks at the eyepiece, then lifts his eyes to the patch of sky it points at. */
const LOOK = stage(Math.PI - 0.75);
export const ShotLookUp: React.FC<{ meteor?: number }> = ({ meteor }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const target = LOOK.sky; // held pose: eyes up along the tube
  const tilt = ease(f, 80, 175, 0, 1);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: lerp3(sideCam(LOOK, 1, 2.3, 0.8, 1.0), sideCam(LOOK, 1, 1.9, 0.9, 0.9), ease(f, 0, 180, 0, 1)), target: lerp3([LOOK.ep[0] * 0.5, 1.05, LOOK.ep[2] * 0.5], [LOOK.sky[0] * 0.03, 1.75, LOOK.sky[2] * 0.03], tilt), fov: 38 }} bloom={0.5} bloomThreshold={1.1} background="#000">
        <Yard f={f} meteor={meteor}>
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Standing_Idle.fbx" time={1} plaster lockXZ rotationY={LOOK.yaw} relaxHands={0.3}
            lookAt={{ target, weight: 1 }} audit="boy" />
          <ContactShadow size={0.9} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={1.3} position={LOOK.telePos} rotationY={LOOK.teleYaw} />
          <ContactShadow position={LOOK.telePos} size={0.8} opacity={0.5} />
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
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Kneeling.fbx" time={4.6} plaster lockXZ rotationY={0.35} relaxHands={0} />
          <ContactShadow size={1.0} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={1.05} position={[0.55, 0, -0.35]} rotationY={-1.2} />
          <ContactShadow position={[0.55, 0, -0.35]} size={0.7} opacity={0.5} />
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};

/** Closing wide: small boy at his telescope, eyes on the eyepiece; camera cranes up into the stars. */
const FIN = stage(-2.75, 0.27, 1.06);
const KNEEL_YAW = 0; // kneeling, body square to the telescope, eye at the eyepiece
export const ShotFinal: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: lerp3(sideCam(FIN, -1, 5.5, 2.0, 0.6), sideCam(FIN, -1, 5.0, 2.4, 1.8), ease(f, 0, 240, 0, 1)), target: [FIN.ep[0] * 0.5, keys(f, [0, 240], [0.95, 3.6]), FIN.ep[2] * 0.5], fov: 40 }} bloom={0.7} bloomThreshold={0.9} background="#000">
        <Yard f={f} starBright={interpolate(f, [60, 220], [1.0, 2.6], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}>
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Kneeling.fbx" time={4.6} plaster lockXZ rotationY={FIN.yaw + KNEEL_YAW} relaxHands={0}
            lookAt={{ target: FIN.ep, weight: 1 }} audit="boy" />
          <ContactShadow size={0.9} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={FIN.teleH} position={FIN.telePos} rotationY={FIN.teleYaw} />
          <ContactShadow position={FIN.telePos} size={0.8} opacity={0.5} />
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};
