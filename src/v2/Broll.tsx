import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame, Sequence } from 'remotion';
import { ShotDomes } from './Places';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { mulberry32 } from '../lib/random';
import { MONO } from '../ui/DocOverlay';

/** Short B-roll cutaways (1.5–2.5 s) dropped into long diagram stretches to keep the eye moving. */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);

/** A dome's slit opening on the stars, the telescope tube inside, the dome turning. */
export const BrollDome: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const open = ease(interpolate(f, [0, dur], [0.35, 1], clamp));
  const spin = -0.12 + f * 0.003; const slit = 0.22;
  return (
    <Stage cam={{ pos: [5.5 - f * 0.02, 0.8, 12.5], target: [0, 4.8, 0], fov: 44 }} bloom={1.2} bloomThreshold={0.55} background="#02030a">
      <Starfield radius={300} time={f / 30} />
      <group rotation={[0, spin, 0]}>
        {/* drum and dome with a slit along one meridian */}
        <mesh position={[0, 2, 0]}><cylinderGeometry args={[4, 4, 4, 64, 1, true]} /><meshStandardMaterial color="#c9ccd2" roughness={0.5} metalness={0.3} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 4, 0]}><sphereGeometry args={[4, 64, 32, Math.PI / 2 + slit, Math.PI * 2 - slit * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#dfe2e7" roughness={0.35} metalness={0.4} side={THREE.FrontSide} /></mesh>
        <mesh position={[0, 4, 0]}><sphereGeometry args={[3.98, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#3a1a16" roughness={1} side={THREE.BackSide} /></mesh>
        {/* the shutter, sliding down off the slit */}
        <mesh position={[0, 4, 0]}><sphereGeometry args={[4.03, 32, 32, Math.PI / 2 - slit, slit * 2, (Math.PI / 2) * open, (Math.PI / 2) * (1 - open) + 0.001]} /><meshStandardMaterial color="#b9bcc2" roughness={0.4} metalness={0.4} side={THREE.DoubleSide} /></mesh>
        {/* the telescope inside, pointing up through the slit */}
        <group position={[0, 3.4, 0.8]} rotation={[-0.55, 0, 0]}>
          <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.75, 0.75, 3.4, 32, 1, true]} /><meshStandardMaterial color="#1a1c22" roughness={0.6} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 3.3, 0]} rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[0.6, 0.78, 32]} /><meshStandardMaterial color="#2b2e36" side={THREE.DoubleSide} /></mesh>
        </group>
        <pointLight position={[0, 4.5, 1]} intensity={6} distance={7} color="#ff3a2a" />
      </group>
      <ambientLight intensity={0.05} />
      <directionalLight position={[-6, 8, 6]} intensity={0.35} color="#9fb4e0" />
    </Stage>
  );
};

/** A telescope's primary mirror: a light sweeps across it and a glint flares. */
export const BrollMirror: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const sweep = interpolate(f, [0, dur], [-6, 6], clamp);
  const hex = useMemo(() => new THREE.CylinderGeometry(0.59, 0.59, 0.06, 6).rotateX(Math.PI / 2), []);
  const segs = useMemo(() => { const out: [number, number][] = []; for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) { const x = (q + r / 2) * 1.05, y = r * 0.91; if (Math.hypot(x, y) < 3.3 && Math.hypot(x, y) > 0.6) out.push([x, y]); } return out; }, []);
  return (
    <Stage cam={{ pos: [2.4, -1.5, 6.5 - f * 0.01], target: [0, 0, 0], fov: 42 }} bloom={1.4} bloomThreshold={0.6} background="#020305">
      {segs.map(([x, y], i) => (
        <mesh key={i} geometry={hex} position={[x, y, -(Math.hypot(x, y) ** 2) * 0.02]}>
          <meshStandardMaterial color="#aeb6c4" metalness={0.55} roughness={0.22} />
        </mesh>
      ))}
      <pointLight position={[sweep, 1.5, 3]} intensity={18} distance={12} color="#d8e4ff" />
      <pointLight position={[-3, -3, 4]} intensity={1.2} distance={12} color="#ffb27a" />
      <ambientLight intensity={0.18} color="#8fa2c4" />
      <hemisphereLight args={['#9fb4e0', '#1a140e', 0.35]} />
      {/* the support ring around the mirror */}
      <mesh position={[0, 0, -0.15]}><torusGeometry args={[3.6, 0.12, 12, 96]} /><meshStandardMaterial color="#2a2d34" roughness={0.6} metalness={0.5} /></mesh>
    </Stage>
  );
};

/** A macro shot of a screen: orbit-solution numbers scrolling, shallow focus. */
export const BrollData: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const rows = useMemo(() => {
    const r = mulberry32(31); const fx = (n: number, d: number) => (r() * n).toFixed(d);
    return Array.from({ length: 70 }, (_, i) => i % 9 === 4 ? 'IMPACT PROBABILITY      0.11  ▲' : `${String(i).padStart(3, '0')}  ${fx(360, 5)}  ${fx(2, 6)}  ${fx(1, 7)}  ${fx(30, 4)}  ${fx(9, 3)}`);
  }, []);
  const y = -f * 6;
  const col = (blur: number) => (
    <div style={{ position: 'absolute', left: 260, top: 80, transform: `translateY(${y}px)`, filter: blur ? `blur(${blur}px)` : undefined }}>
      <div style={{ fontFamily: MONO, fontSize: 38, color: '#ffb24a', letterSpacing: 3, marginBottom: 18 }}>ORBIT SOLUTION · P21kR1x · 214 OBS</div>
      {rows.map((l, i) => <div key={i} style={{ fontFamily: MONO, fontSize: 34, lineHeight: '52px', letterSpacing: 2, color: l.startsWith('IMPACT') ? '#ff5a3c' : 'rgba(170,220,255,0.85)', textShadow: '0 0 12px rgba(120,190,255,0.5)' }}>{l}</div>)}
    </div>
  );
  void dur;
  return (
    <AbsoluteFill style={{ background: '#03060a', perspective: 900, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: 'rotateY(-24deg) rotateX(8deg) scale(1.25)', transformOrigin: '30% 50%' }}>
        {col(6)}
        <AbsoluteFill style={{ WebkitMaskImage: 'linear-gradient(180deg, transparent 22%, #000 42%, #000 58%, transparent 78%)' }}>{col(0)}</AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.25) 0px, rgba(0,0,0,0.25) 2px, rgba(0,0,0,0) 3px, rgba(0,0,0,0) 5px)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 45% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.85) 100%)' }} />
    </AbsoluteFill>
  );
};

/** Domes on the ridge, slits opening: a slice from the middle of the film's dawn-domes set. */
const BrollDomes: React.FC<{ dur: number }> = () => <Sequence from={-140}><ShotDomes dur={297} mode="open" /></Sequence>;
void BrollDome;
export const BROLL: Record<string, React.FC<{ dur: number }>> = { dome: BrollDomes, mirror: BrollMirror, data: BrollData };
