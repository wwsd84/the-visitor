import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { keys } from '../lib/ease';
import { mulberry32 } from '../lib/random';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';
import { cueIn } from './Diagrams';
import * as TL from './timeline';
import { usePHModel, usePHTex, tiled, fitModel, useTexFile } from '../lib/ph';
import { SkyPhoto } from './Fx';
import { DracoApproach } from './Archive';
import { Sequence } from 'remotion';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** A photoscanned rock (Poly Haven, CC0) standing in for an asteroid, fitted to radius r (metres). Load `g` with usePHModel OUTSIDE the canvas. */
export const ScanRock: React.FC<{ g: GLTF; r: number; position?: THREE.Vector3 | [number, number, number]; rotation?: [number, number, number] }> = ({ g, r, position, rotation }) => {
  const obj = useMemo(() => fitModel(g, r), [g, r]);
  return obj ? <primitive object={obj} position={position} rotation={rotation} /> : null;
};

/** DART, 26 September 2022: a spacecraft flies into Dimorphos and shortens its orbit around Didymos by about 33 minutes. */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** A rubble-pile asteroid: a noisy, slightly squashed sphere. Units: metres. */
export const rockGeo = (r: number, seed: number, squash = 0.85, ridge = 0) => {
  const g = new THREE.IcosahedronGeometry(1, 6); const p = g.getAttribute('position') as THREE.BufferAttribute; const v = new THREE.Vector3();
  const R = mulberry32(seed); const ph = Array.from({ length: 9 }, () => [R() * 6, R() * 6, R() * 6, 1.5 + R() * 4]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let n = 0; for (const [a, b, c, k] of ph) n += Math.sin(v.x * k + a) * Math.sin(v.y * k + b) * Math.sin(v.z * k + c) / k;
    const eq = ridge * Math.exp(-(v.y * v.y) * 18); // Didymos's equatorial ridge
    v.multiplyScalar(r * (1 + 0.35 * n + eq)); v.y *= squash; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
};

/**
 * Didymos: a spinning top, as DART and the shape models show it (a rounded body, flattened at the poles, with a sharp
 * equatorial ridge), boulder-strewn. Round 3: the scanned boulder used before was blocky and read as a brick.
 */
const didymosGeo = (r: number) => {
  const g = new THREE.IcosahedronGeometry(1, 64); const p = g.getAttribute('position') as THREE.BufferAttribute; const v = new THREE.Vector3();
  // value noise on a hashed lattice (fBm), for the lumpy body: no repeating pattern
  const hash = (x: number, y: number, z: number) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  const vn = (x: number, y: number, z: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); const fx = x - ix, fy = y - iy, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy), t = fz * fz * (3 - 2 * fz);
    const L = (a: number, b: number, k: number) => a + (b - a) * k;
    return L(L(L(hash(ix, iy, iz), hash(ix + 1, iy, iz), u), L(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), u), w),
      L(L(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), u), L(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), u), w), t) - 0.5;
  };
  const fbm = (x: number, y: number, z: number) => { let a = 0, amp = 1, fr = 1.6; for (let o = 0; o < 6; o++) { a += amp * vn(x * fr + o * 17, y * fr + o * 9, z * fr + o * 3); amp *= 0.5; fr *= 2.1; } return a; };
  // boulders: a few hundred bumps of every size
  const R = mulberry32(65803);
  const bould = Array.from({ length: 420 }, () => { const z = R() * 2 - 1, a = R() * Math.PI * 2, q = Math.sqrt(1 - z * z); const s = 0.012 + Math.pow(R(), 3) * 0.07; return { c: new THREE.Vector3(q * Math.cos(a), z, q * Math.sin(a)), s, h: s * (0.5 + R() * 0.5) }; });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let bump = 0; for (const o of bould) { const d2 = v.distanceToSquared(o.c); if (d2 < o.s * o.s * 9) bump = Math.max(bump, o.h * Math.exp(-d2 / (o.s * o.s))); }
    // the top shape: a cone toward each pole from a ridge at the equator
    const top = 1 - 0.32 * Math.abs(v.y) + 0.04 * Math.exp(-(v.y * v.y) * 40);
    v.multiplyScalar(r * top * (1 + 0.2 * fbm(v.x, v.y, v.z) + bump)); v.y *= 0.9; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
};

const Ejecta: React.FC<{ at: THREE.Vector3; t: number }> = ({ at, t }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(() => { const r = mulberry32(5); return Array.from({ length: 700 }, () => {
    // a cone of debris thrown back toward where the spacecraft came from
    const a = r() * Math.PI * 2, s = Math.sqrt(r()) * 0.7;
    return { d: new THREE.Vector3(Math.cos(a) * s, Math.sin(a) * s, 1).normalize().multiplyScalar(30 + r() * 120), k: 0.6 + r() * 2.2 };
  }); }, []);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return; const o = new THREE.Object3D();
    parts.forEach((p, i) => { o.position.copy(at).addScaledVector(p.d, t); o.scale.setScalar(p.k * (1 + t * 0.2)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, parts.length]} visible={t > 0}><sphereGeometry args={[1, 5, 4]} /><meshBasicMaterial color={new THREE.Color(1.4, 1.25, 1.1)} transparent opacity={Math.max(0, 0.9 - t * 0.25)} toneMapped={false} /></instancedMesh>;
};

const Ring: React.FC<{ r: number; color: string; dashed?: boolean; o: number }> = ({ r, color, dashed, o }) => {
  const line = useMemo(() => {
    const pts = Array.from({ length: 181 }, (_, i) => { const a = (i / 180) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); });
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 40, gapSize: 30, transparent: true }) : new THREE.LineBasicMaterial({ color, transparent: true });
    const l = new THREE.Line(g, m); if (dashed) l.computeLineDistances(); return l;
  }, [r, color, dashed]);
  (line.material as THREE.LineBasicMaterial).opacity = o;
  return <primitive object={line} />;
};

export const ShotDart: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const didyG = usePHModel('moon_rock_03'), dimoG = usePHModel('moon_rock_05'); const mw = useTexFile('assets/milky_way.jpg');
  const rock = usePHTex('rock_face'); const dGeo = useMemo(() => didymosGeo(390), []);
  const hit = cueIn('dart', 'In 2022', 24) + 226; // lands on "…into an asteroid" (word-aligned)
  const CARD_END = (TL.CARDS.find((c) => c.type === 'file' && c.title === 'DART')?.to ?? 11769) - (TL.SHOTS.find((x) => x.id === 'dart')?.from ?? 11367);
  const ORBIT = 1190; // Dimorphos's distance from Didymos, metres (approx.)
  // after the hit Dimorphos rides the new, tighter orbit (it stayed on the old radius, off both drawn rings)
  const shrink = 1 - 0.045 * interpolate(f, [hit + 100, hit + 150], [0, 1], clamp);
  const ang = -0.9 + f * 0.0018; const mpos = new THREE.Vector3(Math.cos(ang) * ORBIT * shrink, 0, Math.sin(ang) * ORBIT * shrink);
  // the spacecraft comes in from behind the camera's side
  const k = interpolate(f, [hit - 70, hit], [0, 1], clamp);
  const craft = mpos.clone().add(new THREE.Vector3(0, 60, 1).normalize().multiplyScalar(2600 * (1 - k)));
  const flash = interpolate(f, [hit, hit + 3, hit + 40], [0, 1, 0], clamp);
  const ej = Math.max(0, (f - hit) / 30);
  const rings = interpolate(f, [hit + 70, hit + 110], [0, 1], clamp);
  const after = interpolate(f, [hit + 100, hit + 150], [0, 1], clamp);
  const lab = interpolate(f, [hit + 100, hit + 130], [0, 1], clamp);
  const zoom = interpolate(f, [hit + 40, dur], [0, 1], { ...clamp, easing: (x) => x * x * (3 - 2 * x) });
  const cam = {
    pos: [keys(f, [0, hit], [880, 520]) * (1 - zoom) + 300 * zoom, keys(f, [0, hit], [300, 210]) * (1 - zoom) + 2400 * zoom, keys(f, [0, hit], [2250, 1880]) * (1 - zoom) + 2600 * zoom] as [number, number, number],
    // aim left of the pair once zoomed out, so the file card on the left doesn't cover Didymos
    // (only while the card is up: after it goes the pair recentres, rather than leave the left 40% of the frame empty)
    target: [mpos.x * 0.5 * (1 - zoom) - interpolate(f, [hit, CARD_END, CARD_END + 70], [520, 470, 0], { ...clamp, easing: (x) => x * x * (3 - 2 * x) }), 0, mpos.z * 0.5 * (1 - zoom)] as [number, number, number], fov: 40,
  };
  if (!didyG || !dimoG || !mw || !rock) return null;
  return (
    <AbsoluteFill>
      <Stage cam={cam} bloom={1.2} bloomThreshold={0.6} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={40000} k={0.32} rotation={[0.4, 1.2, 0.2]} />
        <mesh geometry={dGeo} rotation={[0.2, f * 0.01, 0]}><meshStandardMaterial normalMap={tiled(rock, 9, 5).normalMap} normalScale={new THREE.Vector2(0.6, 0.6)} color="#a8a6a2" roughness={1} /></mesh>
        <ScanRock g={dimoG} r={80} position={mpos} rotation={[0.3, f * 0.004, 0.1]} />
        {k < 1 && (
          <group position={craft} rotation={[0, 0, 0.3]}>
            <mesh><boxGeometry args={[2, 2, 2]} /><meshStandardMaterial color="#d8d2c4" metalness={0.5} roughness={0.4} /></mesh>
            {[-1, 1].map((s) => <mesh key={s} position={[s * 6, 0, 0]}><boxGeometry args={[8.5, 0.1, 2.4]} /><meshStandardMaterial color="#1d2a4a" metalness={0.3} roughness={0.3} emissive="#0d1a33" /></mesh>)}
            <pointLight intensity={2} distance={200} color="#ffe2b0" />
          </group>
        )}
        {flash > 0 && <mesh position={mpos}><sphereGeometry args={[25 + flash * 55, 24, 16]} /><meshBasicMaterial color={new THREE.Color(3 * flash, 2.7 * flash, 2.3 * flash)} transparent opacity={flash * 0.8} toneMapped={false} /></mesh>}
        <Ejecta at={mpos} t={ej} />
        <Ring r={ORBIT} color="#cfd5de" dashed o={rings * 0.7} />
        <group scale={[1 - 0.045 * after, 1, 1 - 0.045 * after]}><Ring r={ORBIT} color={AMBER} o={after} /></group>
        {/* space light: one hard sun, black shadows, a faint blue bounce */}
        <ambientLight intensity={0.006} color="#8fa6d8" />
        <directionalLight position={[-5000, 900, 1500]} intensity={4.5} color="#fff4e6" />
      </Stage>
      {/* the real approach, from DART's own camera, up to the moment of impact */}
      {f < hit && <Sequence durationInFrames={hit}><DracoApproach dur={hit} /></Sequence>}
      <div style={{ position: 'absolute', right: 120, top: 110, textAlign: 'right', opacity: lab }}>
        {/* round 29c: the proof of the 33 minutes was set at 22 px (about 7 px on a phone) */}
        <div style={{ fontFamily: OSW, fontSize: 40, letterSpacing: 6, color: '#f2f2f0' }}>DIMORPHOS'S ORBIT</div>
        <div style={{ fontFamily: MONO, fontSize: 36, color: '#c3c9d2', marginTop: 12 }}>BEFORE · 11 H 55 MIN</div>
        <div style={{ fontFamily: MONO, fontSize: 36, color: AMBER, marginTop: 6 }}>AFTER · 11 H 22 MIN</div>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 64, color: AMBER, marginTop: 6 }}>−33 MIN</div>
        <div style={{ fontFamily: MONO, fontSize: 24, color: '#8a929e', marginTop: 12 }}>ORBIT CHANGE EXAGGERATED FOR VISIBILITY</div>
      </div>
    </AbsoluteFill>
  );
};
