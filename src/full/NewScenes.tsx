import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield, BlackHole } from '../scenes/parts';
import { MocapCharacter } from '../scenes/Mocap';
import { TwilightSky } from '../scenes/Silhouette';
import { keys } from '../lib/ease';
import { mulberry32 } from '../lib/random';
import { LensStars } from './Lens';
import { ShotSkyBends } from './Scenes2';
import { SceneGalaxy } from '../scenes/Galaxy';
import { AMBER, MONO } from '../ui/DocOverlay';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
type V3 = [number, number, number];
const ease = (x: number) => x * x * (3 - 2 * x);

// ---------------------------------------------------------------- Cold-open flash-forward
/** Three seconds of the sky bending, lifted from late in the closest-approach shot. */
export const FlashForward: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const flash = interpolate(f, [dur - 6, dur - 3, dur], [0, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Sequence from={-175}><ShotSkyBends dur={283} /></Sequence>
      <AbsoluteFill style={{ backgroundColor: '#fff', opacity: flash * 0.6 }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- Galaxy, continued after the Hubble cutaway
export const GalaxyContinued: React.FC<{ offset: number; total: number }> = ({ offset, total }) => (
  <Sequence from={-offset}><SceneGalaxy dur={total} /></Sequence>
);

// ---------------------------------------------------------------- Hubble evidence (real image)
/**
 * The real Hubble image of OGLE-2011-BLG-0462 (NASA, ESA, K. Sahu / STScI; heic2210b), LEMMiNO style:
 * a rough-framed photo on black, then a push into the four dated frames, each outlined in amber in turn.
 */
const IW = 1666, IH = 1332;
const STRIP = { x0: 120, x1: 1545, y0: 945, y1: 1215 };
const FRAMES = [131, 501, 871, 1254].map((x) => ({ x, w: 281, y: 958, h: 248 }));
export const HubbleEvidence: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const z = ease(interpolate(f, [dur * 0.28, dur * 0.5], [0, 1], clamp));
  const fitWhole = 760 / IH, fitStrip = 1720 / (STRIP.x1 - STRIP.x0);
  const s = (fitWhole + (fitStrip - fitWhole) * z) * (1 + (f / dur) * 0.04);
  const cx = IW / 2 - 230 * (1 - z) / fitWhole + ((STRIP.x0 + STRIP.x1) / 2 - IW / 2) * z;
  const cy = IH / 2 + ((STRIP.y0 + STRIP.y1) / 2 - IH / 2) * z;
  const o = interpolate(f, [0, 14], [0, 1], clamp);
  const step = interpolate(f, [dur * 0.52, dur * 0.92], [0, 4], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: '#050506' }}>
      <div style={{ position: 'absolute', left: 960, top: 540, width: IW, height: IH, transformOrigin: '0 0', opacity: o,
        transform: `scale(${s}) translate(${-cx}px, ${-cy}px)` }}>
        <Img src={staticFile('assets/evidence/heic2210b.jpg')} style={{ width: IW, height: IH, display: 'block' }} />
        <div style={{ position: 'absolute', inset: -14, border: '14px solid #ecebe6', filter: 'url(#rough)', opacity: 1 - z }} />
        {FRAMES.map((r, i) => {
          const a = interpolate(step, [i, i + 0.25, i + 1.6], [0, 1, i === 3 ? 1 : 0.25], clamp);
          return <div key={i} style={{ position: 'absolute', left: r.x - 6, top: r.y - 6, width: r.w + 12, height: r.h + 12, border: `${6 / Math.max(s, 0.5)}px solid ${AMBER}`, opacity: a * z }} />;
        })}
        {/* The moved star, ringed once the last frame lights up */}
        {(() => { const k = interpolate(step, [3, 3.4], [0, 1], clamp); const pulse = 1 + 0.12 * Math.sin(f * 0.25);
          return <div style={{ position: 'absolute', left: 1379 - 22 * pulse, top: 1078 - 22 * pulse, width: 44 * pulse, height: 44 * pulse, borderRadius: '50%', border: `${4 / Math.max(s, 0.5)}px solid ${AMBER}`, opacity: k * z, boxShadow: `0 0 ${10 / s}px ${AMBER}` }} />; })()}
      </div>
      <div style={{ position: 'absolute', right: 90, bottom: 58, fontFamily: MONO, fontSize: 13, letterSpacing: 1.4, color: '#8d949e' }}>
        IMAGE: NASA, ESA, KAILASH SAHU (STSCI) · PROCESSING: JOSEPH DePASQUALE (STSCI)
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- City scale
const windowTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 64, 256);
    const r = mulberry32(7);
    for (let y = 4; y < 252; y += 8) for (let x = 3; x < 61; x += 6) {
      if (r() < 0.38) { const w = r(); g.fillStyle = w < 0.75 ? '#ffcf8a' : w < 0.9 ? '#ffe9c2' : '#9fc7ff'; g.globalAlpha = 0.45 + r() * 0.55; g.fillRect(x, y, 3, 4); }
    }
    g.globalAlpha = 1;
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
    return t;
  };
})();
const City: React.FC = () => {
  const mesh = useMemo(() => {
    const r = mulberry32(21); const N = 1400;
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: '#0b0e14', roughness: 0.9, emissive: '#ffffff', emissiveMap: windowTex(), emissiveIntensity: 1.6 });
    const m = new THREE.InstancedMesh(geo, mat, N); const o = new THREE.Object3D();
    for (let i = 0; i < N; i++) {
      const x = (r() - 0.5) * 1400, z = -250 - r() * 500;
      const core = Math.exp(-((x / 70) ** 2)) * Math.exp(-(((z + 520) / 140) ** 2));
      const h = 5 + Math.pow(r(), 2.2) * 26 + core * (25 + r() * 75);
      o.position.set(x, 0, z); o.scale.set(6 + r() * 10, h, 6 + r() * 10); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.frustumCulled = false; return m;
  }, []);
  return <primitive object={mesh} />;
};
export const SceneCityScale: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [-25, 15]), 12, 300], target: [0, 95, -600], fov: 24 }} bloom={1.1} bloomThreshold={0.6} background="#000">
      <TwilightSky glowDir={-0.6} />
      <Starfield time={t} brightness={0.9} />
      <fog attach="fog" args={['#0d1420', 300, 1300]} />
      <hemisphereLight args={['#3a4d7a', '#05070a', 0.35]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -400]}><planeGeometry args={[3000, 1600]} /><meshStandardMaterial color="#07090d" roughness={1} /></mesh>
      <City />
      <group position={[0, 215, -900]}><BlackHole time={t} scale={30} intensity={1.0} /></group>
    </Stage>
  );
};

// ---------------------------------------------------------------- Observatories
const Dome: React.FC<{ open: number; rot: number; glow: number }> = ({ open, rot, glow }) => {
  const gap = 0.16 + open * 0.42; // slit half-width (radians)
  const mat = <meshStandardMaterial color="#e8eaec" roughness={0.45} metalness={0.1} side={THREE.DoubleSide} />;
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[4.2, 4.4, 3.2, 48]} />{mat}</mesh>
      <mesh position={[0, 3.2, 0]}><sphereGeometry args={[4.2, 48, 24, gap, Math.PI - gap * 2, 0, Math.PI / 2]} />{mat}</mesh>
      <mesh position={[0, 3.2, 0]}><sphereGeometry args={[4.2, 48, 24, Math.PI + gap, Math.PI - gap * 2, 0, Math.PI / 2]} />{mat}</mesh>
      <mesh position={[0, 3.25, 0]}><sphereGeometry args={[4.05, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#0b0908" emissive="#ff9a4a" emissiveIntensity={0.015 + glow * 0.07} roughness={1} side={THREE.BackSide} /></mesh>
      <mesh position={[0, 5.2, 0.6]} rotation={[-0.75, 0, 0]}><cylinderGeometry args={[0.55, 0.55, 5.5, 24]} /><meshStandardMaterial color="#2b2f36" roughness={0.6} /></mesh>
    </group>
  );
};
const ObservatoryShot: React.FC<{ f: number; dur: number; cam: { pos: V3; target: V3; fov: number }; rot: number; seed: number }> = ({ f, dur, cam, rot, seed }) => {
  const open = ease(interpolate(f, [8, dur * 0.7], [0, 1], clamp));
  const r = mulberry32(seed);
  return (
    <Stage cam={cam} bloom={0.9} bloomThreshold={0.7} background="#000">
      <TwilightSky glowDir={-0.8} />
      <Starfield time={f / 30} brightness={1.4} seed={seed} />
      <fog attach="fog" args={['#0b1320', 30, 140]} />
      <hemisphereLight args={['#6f86c0', '#0a0c12', 0.9]} />
      <directionalLight position={[-20, 25, -30]} intensity={1.6} color="#a9c2ff" />
      <directionalLight position={[18, 10, 30]} intensity={1.3} color="#c9d6ff" />
      <pointLight position={[0, 6.2, 0]} intensity={6 * open} distance={14} color="#ffb46a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[200, 64]} /><meshStandardMaterial color="#14171c" roughness={1} /></mesh>
      {[...Array(5)].map((_, i) => <mesh key={i} position={[(r() - 0.5) * 160, -14, -60 - r() * 80]}><sphereGeometry args={[26 + r() * 20, 24, 12]} /><meshStandardMaterial color="#0a0c10" roughness={1} /></mesh>)}
      <Dome open={open} rot={rot} glow={open * 0.8} />
    </Stage>
  );
};
export const SceneObservatories: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const a = Math.round(dur * 0.36), b = Math.round(dur * 0.66);
  if (f < a) return <ObservatoryShot f={f} dur={a} rot={0.2} seed={3} cam={{ pos: [keys(f, [0, a], [-15, -12]), 2.2, 18], target: [-7, 5, 0], fov: 38 }} />;
  if (f < b) { const g = f - a; return <ObservatoryShot f={g} dur={b - a} rot={-0.6} seed={9} cam={{ pos: [9, 1.0, keys(g, [0, b - a], [14, 11])], target: [-4, 6.5, -4], fov: 46 }} />; }
  const g = f - b;
  return <ObservatoryShot f={g + 20} dur={dur - b} rot={0.9} seed={15} cam={{ pos: [keys(g, [0, dur - b], [-6, -4]), 14, 22], target: [-6, 4, 0], fov: 34 }} />;
};

// ---------------------------------------------------------------- Coast at night
const Water: React.FC<{ level: number; t: number }> = ({ level, t }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(80, 60, 120, 90), []);
  const base = useMemo(() => Float32Array.from(geo.getAttribute('position').array as Float32Array), [geo]);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1];
    pos.setZ(i, Math.sin(x * 0.55 + t * 1.3) * 0.05 + Math.sin(y * 0.8 - t * 1.7 + x * 0.2) * 0.06 + Math.sin((x + y) * 1.9 + t * 2.4) * 0.02);
  }
  pos.needsUpdate = true; geo.computeVertexNormals();
  return <mesh geometry={geo} frustumCulled={false} rotation={[-Math.PI / 2, 0, 0]} position={[0, level, -18]}><meshStandardMaterial color="#3d6a92" roughness={0.42} metalness={0.05} /></mesh>;
};
export const SceneCoast: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const level = interpolate(f, [0, dur * 0.9], [-0.25, 0.95], clamp);
  const steps = [0, 1, 2, 3, 4];
  return (
    <Stage cam={{ pos: [4.4, 2.3, 6.4], target: [-5, 2.0, -12], fov: 62 }} bloom={1.0} bloomThreshold={0.7} background="#000">
      <TwilightSky glowDir={-0.4} />
      <Starfield time={t} brightness={1.0} />
      <fog attach="fog" args={['#0a1522', 10, 60]} />
      <hemisphereLight args={['#5a72b0', '#05070a', 0.9]} />
      {/* The visitor, a bright disk low over the sea; its light on the water */}
      <group position={[-16, 8, -46]}><BlackHole time={t} scale={2.2} intensity={1.6} /></group>
      <directionalLight position={[-16, 8, -46]} intensity={4.5} color="#ffc48a" />
      <pointLight position={[-1.6, 2.2, -1.2]} intensity={10} distance={9} color="#ffb66e" />
      {/* House front: wall, lit window, door, porch steps */}
      <mesh position={[-2.2, 2.2, -6.2]}><boxGeometry args={[7, 4.4, 6.3]} /><meshStandardMaterial color="#2c3037" roughness={0.9} /></mesh>
      <mesh position={[-2.2, 4.4, -6.2]} rotation={[0, 0, 0]}><cylinderGeometry args={[0.01, 4.4, 2.2, 4, 1, false, Math.PI / 4]} /><meshStandardMaterial color="#1c1f24" roughness={0.9} /></mesh>
      <mesh position={[-3.6, 2.4, -3.0]}><planeGeometry args={[1.3, 1.1]} /><meshBasicMaterial color={[2.4, 1.6, 0.8]} toneMapped={false} /></mesh>
      <mesh position={[-1.0, 1.55, -3.03]}><planeGeometry args={[1.0, 2.1]} /><meshStandardMaterial color="#2c241c" roughness={0.8} /></mesh>
      <mesh position={[-1.0, 0.45, -2.6]}><boxGeometry args={[2.4, 0.12, 1.0]} /><meshStandardMaterial color="#3a3128" roughness={0.9} /></mesh>
      {steps.map((i) => <mesh key={i} position={[-1.0, 0.36 - i * 0.18, -2.0 + i * 0.32]}><boxGeometry args={[1.6, 0.16, 0.32]} /><meshStandardMaterial color="#4a3f33" roughness={0.9} /></mesh>)}
      <mesh position={[1.4, 0.9, -2.2]}><boxGeometry args={[0.12, 1.8, 0.12]} /><meshStandardMaterial color="#2a2520" /></mesh>
      {/* Sea wall in the distance */}
      <mesh position={[0, 0.2, -22]}><boxGeometry args={[80, 1.4, 1.2]} /><meshStandardMaterial color="#15181d" roughness={1} /></mesh>
      <Water level={level} t={t} />
    </Stage>
  );
};

// ---------------------------------------------------------------- Rooftops: neighbours on every roof, looking up
const ROOF_FIGS: { file: string; height: number; x: number; y: number; z: number; yaw: number; t: number }[] = [
  { file: 'sketchfab/toon_boy.glb', height: 1.78, x: -9.2, y: 4.0, z: -6, yaw: 0.4, t: 1.0 },
  { file: 'sketchfab/toon_girl.glb', height: 1.66, x: -3.0, y: 5.0, z: -7.5, yaw: -0.3, t: 2.5 },
  { file: 'sketchfab/toon_boy.glb', height: 1.25, x: -2.2, y: 5.0, z: -7.2, yaw: -0.2, t: 4.0 },
  { file: 'sketchfab/man_rigged.glb', height: 1.8, x: 3.6, y: 3.6, z: -5.5, yaw: 0.1, t: 3.0 },
  { file: 'sketchfab/toon_girl.glb', height: 1.64, x: 9.8, y: 4.6, z: -8, yaw: -0.5, t: 0.5 },
  { file: 'sketchfab/toon_girl.glb', height: 1.2, x: 10.7, y: 4.6, z: -7.6, yaw: -0.4, t: 1.5 },
];
const HOUSES = [
  { x: -9.5, w: 6, h: 4.0, d: 6, z: -7 }, { x: -2.7, w: 6.5, h: 5.0, d: 7, z: -8.5 },
  { x: 3.6, w: 5.5, h: 3.6, d: 6, z: -6.5 }, { x: 10.2, w: 6.5, h: 4.6, d: 7, z: -9 },
];
export const SceneRooftops: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const bh: V3 = [3, 26, -48];
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [-7, 6]), 4.6, 4.0], target: [keys(f, [0, dur], [-4, 7]), 10.5, -16], fov: 46 }} bloom={1.0} bloomThreshold={0.65} background="#000">
      <LensStars lens={[0, 0.83, -0.56]} thetaE={0.28} time={t} count={26000} brightness={1.4} />
      <group position={bh}><BlackHole time={t} scale={3.4} intensity={1.3} /></group>
      <fog attach="fog" args={['#0b1422', 18, 90]} />
      <hemisphereLight args={['#4c5f90', '#05070a', 0.5]} />
      <directionalLight position={bh} intensity={2.4} color="#ffc995" />
      <directionalLight position={[10, 6, 14]} intensity={0.9} color="#9fb8ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[200, 200]} /><meshStandardMaterial color="#0b0d11" roughness={1} /></mesh>
      {HOUSES.map((h, i) => (
        <group key={i} position={[h.x, 0, h.z]}>
          <mesh position={[0, h.h / 2, 0]}><boxGeometry args={[h.w, h.h, h.d]} /><meshStandardMaterial color="#14171c" roughness={0.95} /></mesh>
          <mesh position={[-h.w * 0.25, h.h * 0.45, h.d / 2 + 0.01]}><planeGeometry args={[0.9, 0.8]} /><meshBasicMaterial color={[2.0, 1.35, 0.7]} toneMapped={false} /></mesh>
          <mesh position={[h.w * 0.2, h.h * 0.45, h.d / 2 + 0.01]}><planeGeometry args={[0.9, 0.8]} /><meshBasicMaterial color={i % 2 ? [0.1, 0.1, 0.12] : [2.0, 1.35, 0.7]} toneMapped={false} /></mesh>
        </group>
      ))}
      {ROOF_FIGS.map((p, i) => (
        // Whole body turned toward the visitor (yaw 0 faces +z), small personal variation; the head then looks up at it.
        <MocapCharacter key={i} file={p.file} height={p.height} source="mixamo/Standing_Idle.fbx" time={p.t} plaster lockXZ position={[p.x, p.y, p.z]}
          rotationY={Math.atan2(bh[0] - p.x, bh[2] - p.z) + p.yaw * 0.35} relaxHands={0.3} audit={`roof${i}`}
          lookAt={{ target: bh, weight: 1 }} />
      ))}
    </Stage>
  );
};
