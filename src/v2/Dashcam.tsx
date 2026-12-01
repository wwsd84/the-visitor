import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { mulberry32 } from '../lib/random';
import { OSW, MONO } from '../ui/DocOverlay';
import { Sky } from './Places';
import { Blocks } from './Impact';
import { Meteor, meteorHead, V3, Env } from './Fx';
import { usePHTex, usePHHdri, tiled } from '../lib/ph';

/**
 * The real-event jolt: a reconstruction of a Chelyabinsk dashcam, 15 February 2013, 09:20.
 * A car drives a snowy road; the fireball crosses the sky, outshines the Sun and swings every shadow across the road.
 * The flash is silent; the shock wave came minutes later.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const FROM: V3 = [-1400, 900, -2600], TO: V3 = [700, 380, -2200];
const F0 = 6, F1 = 74;

const Lamps: React.FC = () => {
  const list = useMemo(() => Array.from({ length: 14 }, (_, i) => i), []);
  return (
    <group>
      {list.map((i) => [-7.5, 7.5].map((x) => (
        <group key={`${i}${x}`} position={[x, 0, -i * 32]}>
          <mesh position={[0, 4.5, 0]} castShadow><cylinderGeometry args={[0.09, 0.12, 9, 6]} /><meshStandardMaterial color="#3a3d42" roughness={0.6} /></mesh>
          <mesh position={[x < 0 ? 0.9 : -0.9, 8.9, 0]} castShadow><boxGeometry args={[1.8, 0.12, 0.25]} /><meshStandardMaterial color="#3a3d42" /></mesh>
        </group>
      )))}
    </group>
  );
};

/** Snowbanks and trees along the verge, with a few parked cars. */
const Verge: React.FC = () => {
  const r = useMemo(() => mulberry32(41), []);
  const items = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ side: i % 2 ? 1 : -1, z: -i * 11 - r() * 6, s: 0.7 + r() * 0.7, car: r() < 0.25 })), [r]);
  return (
    <group>
      {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 9.5, 0.35, -200]} receiveShadow><boxGeometry args={[3, 0.7, 500]} /><meshStandardMaterial color="#e9edf2" roughness={0.95} /></mesh>)}
      {items.map((t, i) => t.car ? (
        <mesh key={i} position={[t.side * 6.3, 0.7, t.z]} castShadow receiveShadow><boxGeometry args={[1.8, 1.4, 4.2]} /><meshStandardMaterial color={['#6b2f2f', '#2f3a4a', '#8c8c8c', '#20262c'][i % 4]} roughness={0.5} metalness={0.3} /></mesh>
      ) : (
        <group key={i} position={[t.side * (12 + (i % 3)), 0, t.z]} scale={t.s}>
          <mesh position={[0, 1.2, 0]} castShadow><cylinderGeometry args={[0.15, 0.2, 2.4, 5]} /><meshStandardMaterial color="#2b231d" /></mesh>
          <mesh position={[0, 3.6, 0]} castShadow><coneGeometry args={[2.0, 3.4, 8]} /><meshStandardMaterial color="#33423a" roughness={1} /></mesh>
          <mesh position={[0, 5.6, 0]} castShadow><coneGeometry args={[1.5, 3.0, 8]} /><meshStandardMaterial color="#3b4b42" roughness={1} /></mesh>
          <mesh position={[0, 7.2, 0]} castShadow><coneGeometry args={[0.9, 2.2, 8]} /><meshStandardMaterial color="#dfe6ec" roughness={1} /></mesh>
        </group>
      ))}
    </group>
  );
};

export const ShotDashcam: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const snow = usePHTex('snow_02'), road = usePHTex('asphalt_snow'), env = usePHHdri('snowy_park_01'), conc = usePHTex('brushed_concrete');
  const k = interpolate(f, [F0, F1], [0, 1], clamp);
  const head = meteorHead(FROM, TO, f, F0, F1);
  // brightness: it outshines the Sun near the end of its flight
  const pw = interpolate(f, [F0, F0 + 20, F1 - 16, F1 - 4, F1 + 6], [0.4, 0.8, 2.2, 6, 0], clamp);
  const wash = interpolate(f, [F1 - 14, F1 - 3, F1 + 10, F1 + 24], [0, 0.85, 0.6, 0], clamp);
  // the car drives on; small bumps
  const z = 30 - f * 0.42; const bump = Math.sin(f * 0.9) * 0.012 + Math.sin(f * 2.3) * 0.006;
  const cam = { pos: [1.6, 1.35 + bump, z] as V3, target: [1.2, 1.9, z - 30] as V3, fov: 72 };
  const ldir = head.clone().normalize();
  const sec = 26 + Math.floor(f / 30);
  const caption = interpolate(f, [F1 + 10, F1 + 16], [0, 1], clamp);
  if (!snow || !road || !env || !conc) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ filter: `contrast(1.12) saturate(0.72) blur(0.5px) brightness(${1 + wash * 0.6})` }}>
        <Stage cam={cam} bloom={1.5} bloomThreshold={0.65} background="#a9b8c8">
          <Sky dawn={0.75 + pw * 0.08} sun={[0.75, 0.06, -1]} />
          <Env tex={env} k={0.45} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -200]} receiveShadow><planeGeometry args={[600, 600]} /><meshStandardMaterial {...tiled(snow, 120, 120)} color="#e8edf3" roughness={1} /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -200]} receiveShadow><planeGeometry args={[14, 600]} /><meshStandardMaterial {...tiled(road, 3, 130)} color="#b4b8bf" roughness={1} /></mesh>
          {[-3.5, 0, 3.5].map((x) => <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, -200]} receiveShadow><planeGeometry args={[0.16, 600]} /><meshStandardMaterial color="#c3c8cf" roughness={0.9} /></mesh>)}
          <Lamps />
          <Verge />
          <group position={[0, 0, -120]}><Blocks n={36} area={[-260, 260, -420, -40]} seed={8} pbr={conc} /></group>
          <fog attach="fog" args={['#b8c4d2', 80, 900]} />
          <Meteor from={FROM} to={TO} f={f} f0={F0} f1={F1} size={60 + k * 120} smoke={40} power={pw} seed={13} wind={[4, 1, 0]} smokeLit={[1, 0.95, 0.88]} smokeDark={[0.75, 0.76, 0.8]} />
          <hemisphereLight args={['#c6d4e6', '#7d8796', 0.75 + pw * 0.25]} />
          <directionalLight position={[600, 80, -1000]} intensity={0.8} color="#ffcf9e" />
          {/* the fireball's light: every lamp post's shadow swings across the road */}
          <directionalLight position={[ldir.x * 80, ldir.y * 80, ldir.z * 80]} intensity={pw * 2.2} color="#fff2dc" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-60} shadow-camera-right={60} shadow-camera-top={60} shadow-camera-bottom={-60} shadow-camera-near={1} shadow-camera-far={300} shadow-bias={-0.0005} />
        </Stage>
      </AbsoluteFill>
      {/* dashcam look: scanlines and the on-screen date and time */}
      <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.10) 0px, rgba(0,0,0,0.10) 1px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 3px)' }} />
      <div style={{ position: 'absolute', left: 44, top: 34, fontFamily: MONO, fontSize: 34, color: '#f2f2f2', textShadow: '0 0 3px #000, 0 0 1px #000', letterSpacing: 2 }}>2013/02/15 09:20:{String(sec).padStart(2, '0')}</div>
      <div style={{ position: 'absolute', right: 48, top: 34, fontFamily: MONO, fontSize: 30, color: '#ff4a3a', textShadow: '0 0 3px #000' }}>● REC</div>
      <div style={{ position: 'absolute', left: 44, bottom: 40, fontFamily: MONO, fontSize: 18, letterSpacing: 4, color: 'rgba(255,255,255,0.75)', textShadow: '0 0 3px #000' }}>CHELYABINSK, RUSSIA · RECONSTRUCTION</div>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: caption }}>
        <div style={{ textAlign: 'center', background: 'rgba(0,0,0,0.55)', padding: '26px 54px' }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 96, letterSpacing: 6, color: '#f4f1ea' }}>THIS ONE WAS REAL.</div>
          <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 8, color: '#ffb24a', marginTop: 8 }}>NOBODY SAW IT COMING</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
