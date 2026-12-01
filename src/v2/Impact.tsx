import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { Terrain, n2, Forest } from '../full/Remake';
import { keys } from '../lib/ease';
import { mulberry32 } from '../lib/random';
import { Sky } from './Places';
import { cueIn } from './Diagrams';
import { Meteor, Plume, ShockShell, Billboards, smokeTex, shake, Puff, Env } from './Fx';
import { usePHTex, usePHHdri, tiled, PBR } from '../lib/ph';

/** Video 2's impacts: the 2008 desert trail, Chelyabinsk, glass blowing in, the airburst, the shock front, Tunguska. */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
type V3 = [number, number, number];
const V = (a: V3) => new THREE.Vector3(...a);

// ---------------------------------------------------------------- shared pieces
/** A meteor's smoke trail: a twisting tube that thickens and drifts with the wind. `grow` 0..1 draws it along its path. */
const Trail: React.FC<{ from: V3; to: V3; grow: number; age: number; radius: number; color: string; lit: string; twist?: number; seed?: number }> = ({ from, to, grow, age, radius, color, lit, twist = 1, seed = 1 }) => {
  const geo = useMemo(() => {
    const a = V(from), b = V(to); const n = 40; const pts: THREE.Vector3[] = [];
    const side = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3(0, 1, 0)).normalize();
    for (let i = 0; i <= n; i++) {
      const u = i / n; const p = a.clone().lerp(b, u);
      // winds at different heights shear the trail into a zigzag over the minutes after the fireball
      const w = Math.sin(u * 9 * twist + seed) * 0.6 + Math.sin(u * 23 * twist + seed * 2) * 0.25;
      p.addScaledVector(side, w * radius * 6 * age).add(new THREE.Vector3(0, Math.sin(u * 5 + seed) * radius * 2 * age, 0));
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 160, 1, 12, false);
    // taper: thin at the start, thick where it slowed and broke up
    const pos = g.getAttribute('position') as THREE.BufferAttribute; const tmp = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const ring = Math.floor(i / 13) / 160; const c = curve.getPointAt(Math.min(1, ring));
      tmp.fromBufferAttribute(pos, i).sub(c).multiplyScalar(radius * (0.25 + ring * 1.4) * (0.6 + age * 0.8)).add(c);
      pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    g.computeVertexNormals(); return g;
  }, [from, to, radius, Math.round(age * 40), twist, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  if (grow <= 0) return null;
  geo.setDrawRange(0, Math.floor(geo.index!.count * Math.min(1, grow) / 6) * 6);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color={color} emissive={lit} emissiveIntensity={0.35} roughness={1} transparent opacity={0.85} depthWrite={false} />
    </mesh>
  );
};
/** The fireball itself: a white-hot core with a glow sprite. */
const glowTex = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,236,200,0.8)'); gr.addColorStop(0.5, 'rgba(255,170,90,0.25)'); gr.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); t = new THREE.CanvasTexture(c); return t;
  };
})();
const Fireball: React.FC<{ at: THREE.Vector3; size: number; power: number }> = ({ at, size, power }) => power <= 0 ? null : (
  <group position={at}>
    <sprite scale={[size * (1 + power), size * (1 + power), 1]}><spriteMaterial map={glowTex()} color={new THREE.Color(3 * power, 2.7 * power, 2.2 * power)} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} transparent /></sprite>
  </group>
);

// ---------------------------------------------------------------- 1. 2008 TC3 over the Nubian desert
export const ShotDesertTrail: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const hit = cueIn('tc3', 'Nineteen hours later', Math.round(dur * 0.4));
  const pick = cueIn('tc3', 'Students', Math.round(dur * 0.7));
  const k = interpolate(f, [hit - 10, hit + 50], [0, 1], clamp);
  const A: V3 = [-1800, 900, -2600], B: V3 = [600, 260, -1800];
  const head = V(A).lerp(V(B), k);
  const flash = interpolate(f, [hit + 40, hit + 50, hit + 80], [0, 1, 0], clamp);
  const age = interpolate(f, [hit + 50, dur], [0.05, 1], clamp);
  const tilt = interpolate(f, [pick + 40, pick + 110], [0, 1], { ...clamp, easing: (x) => x * x * (3 - 2 * x) });
  const dawn = 0.55 + flash * 0.3;
  const dune = (x: number, z: number) => 5 * n2(x * 0.6, z * 0.8, 1) + 2 * n2(x * 2, z * 1.6, 1.3);
  const stones = useMemo(() => { const r = mulberry32(3); return Array.from({ length: 16 }, () => [(r() - 0.5) * 5, 2 - r() * 6, 0.1 + r() * 0.16] as V3); }, []);
  const camZ = keys(f, [0, dur], [20, 14]); const camY = dune(0, camZ) + 1.7;
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [0, camY, camZ], target: [-120 + 120 * tilt, camY + 260 - 261.2 * tilt, camZ - 900 + 895 * tilt], fov: 50 }} bloom={1.2} bloomThreshold={0.6} background="#0a0a12">
        <Sky dawn={dawn} sun={[0.7, -0.05, -1]} />
        <Starfield radius={3000} time={f / 30} />
        <Terrain size={[4000, 4000]} seg={220} at={[0, 0, -400]} color="#b08a62" fn={dune} rough={1} />
        <fog attach="fog" args={['#8f7068', 300, 3200]} />
        <Meteor from={A} to={B} f={f} f0={hit - 10} f1={hit + 50} size={70} smoke={20} power={1.2 + k * 1.2} seed={2} wind={[5, 2, 0]} smokeLit={[0.85, 0.7, 0.68]} smokeDark={[0.42, 0.38, 0.44]} />
        <Fireball at={head} size={160} power={flash * 1.4} />
        {stones.map(([x, z, s], i) => <mesh key={i} position={[x, dune(x, z) + s * 0.4, z]} rotation={[i, i * 2, 0]}><dodecahedronGeometry args={[s, 0]} /><meshStandardMaterial color="#1b1816" roughness={0.6} /></mesh>)}
        <hemisphereLight args={['#c9a4a0', '#3a2a1e', 0.55 + flash]} />
        <directionalLight position={[700, 60, -1000]} intensity={0.9 + flash * 4} color="#ffb98a" castShadow shadow-mapSize={[2048, 2048]} />
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. Chelyabinsk, 15 February 2013
const blockTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d')!; const r = mulberry32(12);
    g.fillStyle = '#b9b4ab'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = r() < 0.12 ? '#e8c890' : '#2c323a'; g.fillRect(x * 32 + 7, y * 32 + 9, 18, 16);
      g.fillStyle = 'rgba(90,90,90,0.4)'; g.fillRect(x * 32, y * 32 + 30, 32, 2);
    }
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();
export const Blocks: React.FC<{ seed?: number; n: number; area: [number, number, number, number]; pbr?: PBR | null }> = ({ seed = 5, n, area, pbr = null }) => {
  // Soviet-era panel blocks in faded pastels; per-building window textures are made once, not every frame
  const PAL = ['#d8d2c4', '#c9ccd0', '#d6cbb8', '#b9c3cc', '#d9c9b6', '#c4c8c0'];
  const list = useMemo(() => { const r = mulberry32(seed); return Array.from({ length: n }, () => {
    const w = 14 + r() * 40, fl = 5 + Math.floor(r() * 12); const tex = blockTex().clone(); tex.repeat.set(w / 32, fl / 16); tex.needsUpdate = true;
    return { x: area[0] + r() * (area[1] - area[0]), z: area[2] + r() * (area[3] - area[2]), w, d: 12, fl, rot: r() < 0.5 ? 0 : Math.PI / 2, tex, col: PAL[Math.floor(r() * PAL.length)] };
  }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      {list.map((b, i) => {
        const h = b.fl * 2.9; const detail = pbr ? tiled(pbr, Math.max(1, Math.round(b.w / 6)), Math.max(1, Math.round(h / 6))) : {};
        return (
          <group key={i} position={[b.x, 0, b.z]} rotation={[0, b.rot, 0]}>
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[b.w, h, b.d]} /><meshStandardMaterial map={b.tex} normalMap={detail.normalMap} roughnessMap={detail.roughnessMap} color={b.col} roughness={0.95} /></mesh>
            <mesh position={[0, h + 0.15, 0]}><boxGeometry args={[b.w + 0.4, 0.3, b.d + 0.4]} /><meshStandardMaterial color="#f2f4f7" roughness={0.8} /></mesh>
          </group>
        );
      })}
    </group>
  );
};
export const ShotChelyabinsk: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const snow = usePHTex('snow_02'), env = usePHHdri('snowy_park_01'), conc = usePHTex('brushed_concrete');
  const boom = cueIn('chelyabinsk', 'It exploded', Math.round(dur * 0.55));
  const k = interpolate(f, [boom - 140, boom], [0, 1], clamp);
  const A: V3 = [-2200, 1500, -2400], B: V3 = [900, 620, -2100];
  const head = V(A).lerp(V(B), Math.min(1, k));
  const peak = interpolate(f, [boom - 12, boom, boom + 30], [0, 1, 0], clamp);
  const power = k > 0 && k < 1 ? 0.5 + k * 0.6 : peak * 2;
  const age = interpolate(f, [boom, dur], [0.05, 0.5], clamp);
  // the fireball outshines the Sun: its light swings the shadows across the snow
  const fl = head.clone();
  if (!snow || !env || !conc) return null;
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(f, [0, dur], [-6, 4]), 1.7, 30], target: [keys(f, [0, dur], [-200, 60]), 260, -1200], fov: 52 }} bloom={1.4} bloomThreshold={0.62} background="#9fb3c9">
        <Sky dawn={0.7 + power * 0.25} sun={[0.6, 0.05, -1]} />
        <Env tex={env!} k={0.4} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -600]} receiveShadow><planeGeometry args={[5000, 3000]} /><meshStandardMaterial {...tiled(snow, 500, 300)} color="#e6ebf1" roughness={1} /></mesh>
        {[-60, 60].map((x) => <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x * 0.4, 0.02, -300]}><planeGeometry args={[9, 700]} /><meshStandardMaterial color="#6d7178" roughness={0.9} /></mesh>)}
        <Blocks n={40} area={[-420, 420, -900, -60]} pbr={conc} />
        <fog attach="fog" args={['#b8c4d2', 200, 2600]} />
        <Meteor from={A} to={B} f={f} f0={boom - 140} f1={boom} size={95 + k * 60} smoke={46} power={0.9 + k * 1.6} seed={4} wind={[9, 3, 2]} smokeLit={[1.05, 1.0, 0.94]} smokeDark={[0.72, 0.74, 0.78]} puffs={300} sparks={180} />
        <Fireball at={head} size={240} power={peak * 2} />
        <hemisphereLight args={['#c6d4e6', '#7d8796', 0.7 + power * 1.5]} />
        <directionalLight position={[600, 80, -1000]} intensity={1.0} color="#ffcf9e" />
        {power > 0 && <directionalLight position={[fl.x, fl.y, fl.z]} intensity={power * 3.5} color="#fff4e0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-500} shadow-camera-right={500} shadow-camera-top={500} shadow-camera-bottom={-500} shadow-camera-far={6000} />}
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3. the window
/** A window from inside. Light floods in; then the shock wave bows the glass and blows it into the room. */
/** A pale February morning seen through a window: sky gradient, low blocks on the horizon, and the fading trail. */
const winterSky = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 683; const g = c.getContext('2d')!; const r = mulberry32(44);
    const sky = g.createLinearGradient(0, 0, 0, 683); sky.addColorStop(0, '#7f94ab'); sky.addColorStop(0.55, '#c3c6c6'); sky.addColorStop(0.72, '#e6d6bd'); sky.addColorStop(1, '#d9cbb6');
    g.fillStyle = sky; g.fillRect(0, 0, 1024, 683);
    // the trail, drifting and spreading
    g.save(); g.translate(120, 120); g.rotate(0.2);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(250,246,238,${0.05 + r() * 0.04})`; g.beginPath(); g.ellipse(k * 22, (r() - 0.5) * 6, 30 + k * 0.8, 9 + k * 0.5, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
    // the far side of the street
    for (let x = -20; x < 1024;) { const w = 50 + r() * 110, h = 50 + r() * 140; g.fillStyle = `rgb(${92 + r() * 14},${96 + r() * 12},${104 + r() * 10})`; g.fillRect(x, 683 - 150 - h, w, h + 150);
      g.fillStyle = 'rgba(40,44,52,0.35)'; for (let wy = 683 - 140 - h; wy < 683 - 160; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 14) g.fillRect(wx, wy, 6, 8); x += w + 4 + r() * 10; }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();

export const ShotWindow: React.FC<{ dur: number; empty?: boolean }> = ({ dur, empty = false }) => {
  const f = useCurrentFrame();
  const blast = empty ? 26 : (cueIn('window', 'Around fifteen', Math.round(dur * 0.45)) - 18);
  const light = empty ? 1.1 : interpolate(f, [0, 10, 70, 110], [3.2, 2.4, 1.6, 1.15], clamp);
  const bow = interpolate(f, [blast - 6, blast], [0, 1], clamp);
  const t = Math.max(0, (f - blast) / 30);
  const shards = useMemo(() => {
    const r = mulberry32(empty ? 8 : 6); return Array.from({ length: 260 }, () => {
      const x = (r() - 0.5) * 1.5, y = 0.9 + r() * 1.3;
      return { p: new THREE.Vector3(x, y, -1.98), v: new THREE.Vector3(x * 1.0 + (r() - 0.5) * 1.2, (r() - 0.1) * 1.0, 0.6 + r() * 1.1), s: 0.015 + r() * 0.05, w: new THREE.Vector3(r() * 9, r() * 9, r() * 9) };
    });
  }, [empty]);
  // shard poses are computed during render (not in an effect) so every captured frame has them
  const poses = shards.map((s) => {
    // time to reach the floor: y0 + vy t - 4.9 t² = 0; after that the shard lies still
    const tl = (s.v.y + Math.sqrt(s.v.y * s.v.y + 19.6 * s.p.y)) / 9.8; const tt = Math.min(t, tl);
    const p = s.p.clone().addScaledVector(s.v, tt); p.y -= 4.9 * tt * tt; if (p.y < 0.02) p.y = 0.02;
    return { p, r: [s.w.x * tt, s.w.y * tt, s.w.z * tt] as [number, number, number], s: s.s };
  });
  const shardGeo = useMemo(() => new THREE.TetrahedronGeometry(1, 0), []);
  const shardMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#dceaf2', roughness: 0.05, metalness: 0.8, emissive: '#9fc4dc', emissiveIntensity: 0.25 }), []);
  // the sky outside: blazing at the flash, then an ordinary winter morning so the room and the breaking glass read
  const m = 0.9 + (light - 1.15) * 1.5;
  const outside = new THREE.Color(m, m, m);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(f, [0, dur], [0.9, 0.6]), 1.45, keys(f, [0, dur], [2.6, 2.3])], target: [-0.1, 1.4, -2], fov: 46 }} bloom={1.2} bloomThreshold={0.7} background="#000">
        {/* back wall with the window opening; the bright sky beyond */}
        <mesh position={[0, 1.5, -2.6]}><planeGeometry args={[6, 4]} /><meshBasicMaterial map={winterSky()} color={outside} toneMapped={false} /></mesh>
        {[[-1.95, 1.75, 2.4, 3.5], [1.95, 1.75, 2.4, 3.5], [0, 0.42, 1.6, 0.84], [0, 3.0, 1.6, 1.0]].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, -2.0]} receiveShadow><boxGeometry args={[w, h, 0.25]} /><meshStandardMaterial color={empty ? '#b8b2a8' : '#c9b9a0'} roughness={0.9} /></mesh>
        ))}
        {[[-0.79, 1.65, 0.05, 1.67], [0.79, 1.65, 0.05, 1.67], [0, 1.65, 0.04, 1.67], [0, 0.86, 1.62, 0.05], [0, 2.48, 1.62, 0.05]].map(([x, y, w, h], i) => (
          <mesh key={`f${i}`} position={[x, y, -1.96]}><boxGeometry args={[w, h, 0.06]} /><meshStandardMaterial color="#e8e4dc" roughness={0.9} /></mesh>
        ))}
        {t <= 0 && [-0.39, 0.39].map((x) => (
          <mesh key={x} position={[x, 1.67, -1.98 + bow * 0.06]} scale={[1, 1, 1]}><planeGeometry args={[0.74, 1.58]} /><meshStandardMaterial color="#cfe0ea" transparent opacity={0.18} roughness={0.05} metalness={0.6} /></mesh>
        ))}
        {t > 0 && poses.map((q, i) => <mesh key={i} geometry={shardGeo} material={shardMat} position={q.p} rotation={q.r} scale={q.s} />)}
        {/* the room */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow><planeGeometry args={[8, 8]} /><meshStandardMaterial color={empty ? '#7a6f63' : '#6b5642'} roughness={0.8} /></mesh>
        <mesh position={[-2.2, 1.5, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[8, 3]} /><meshStandardMaterial color="#a89e90" roughness={0.9} /></mesh>
        <mesh position={[0, 2.95, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[8, 8]} /><meshStandardMaterial color="#8c857b" roughness={1} /></mesh>
        <mesh position={[0, 0.45, -1.82]}><boxGeometry args={[1.3, 0.5, 0.08]} /><meshStandardMaterial color="#e3e0da" roughness={0.5} /></mesh>
        {!empty && (
          <group>
            <mesh position={[0.95, 0.72, -0.9]} castShadow><boxGeometry args={[0.9, 0.04, 0.6]} /><meshStandardMaterial color="#5a4632" roughness={0.6} /></mesh>
            {[[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]].map(([x, z], i) => <mesh key={i} position={[0.95 + x, 0.36, -0.9 + z]}><boxGeometry args={[0.04, 0.72, 0.04]} /><meshStandardMaterial color="#4a3a2a" /></mesh>)}
            <mesh position={[0.8, 0.79, -0.8]}><cylinderGeometry args={[0.045, 0.04, 0.1, 16]} /><meshStandardMaterial color="#efeae0" /></mesh>
            {/* a chair with a coat over its back */}
            <mesh position={[-1.0, 0.45, -0.6]} castShadow><boxGeometry args={[0.45, 0.05, 0.45]} /><meshStandardMaterial color="#3c3128" /></mesh>
            <mesh position={[-1.0, 0.8, -0.82]} castShadow><boxGeometry args={[0.45, 0.7, 0.05]} /><meshStandardMaterial color="#3c3128" /></mesh>
            <mesh position={[-1.0, 0.85, -0.78]} castShadow><boxGeometry args={[0.5, 0.75, 0.12]} /><meshStandardMaterial color="#2e3a4c" roughness={1} /></mesh>
          </group>
        )}
        <ambientLight intensity={0.15} />
        <directionalLight position={[-0.6, 3, -5]} intensity={1.6 * light} color="#fff2e0" castShadow shadow-mapSize={[2048, 2048]} />
        <pointLight position={[0, 1.6, -0.9]} intensity={1.2 * light} distance={5} color="#fff0dc" />
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4. farmland: the airburst and the shock front
const fieldTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; const r = mulberry32(21);
    const cols = ['#3e4a2a', '#4f5a30', '#6b6236', '#3a3f26', '#5a4a2c', '#46512c'];
    for (let y = 0; y < 1024; y += 128) for (let x = 0; x < 1024;) {
      const w = 90 + Math.floor(r() * 220); g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, y, w, 128);
      g.strokeStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < 128; k += 6) { g.beginPath(); g.moveTo(x, y + k); g.lineTo(x + w, y + k); g.stroke(); }
      g.fillStyle = 'rgba(20,24,14,0.9)'; g.fillRect(x + w - 3, y, 3, 128); x += w;
    }
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 8); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
})();
const Trees: React.FC<{ n: number; bend: (x: number, z: number) => number; seed?: number }> = ({ n, bend, seed = 2 }) => {
  const list = useMemo(() => { const r = mulberry32(seed); return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 30); return { x: -900 + (i % 30) * 60 + r() * 20, z: -120 - row * 180 + r() * 20, h: 9 + r() * 6 };
  }); }, [n, seed]);
  return (
    <group>
      {list.map((t, i) => { const b = bend(t.x, t.z); return (
        <group key={i} position={[t.x, 0, t.z]} rotation={[b * 0.9, 0, 0]}>
          <mesh position={[0, t.h * 0.35, 0]} castShadow><cylinderGeometry args={[0.25, 0.35, t.h * 0.7, 6]} /><meshStandardMaterial color="#2a2118" /></mesh>
          <mesh position={[0, t.h * 0.8, 0]} castShadow><sphereGeometry args={[t.h * 0.32, 10, 8]} /><meshStandardMaterial color="#1f2a17" roughness={1} /></mesh>
        </group>); })}
    </group>
  );
};
/** City on the horizon: a band of low blocks. */
const Skyline: React.FC = () => {
  const list = useMemo(() => { const r = mulberry32(31); return Array.from({ length: 80 }, (_, i) => ({ x: -1400 + i * 36 + r() * 10, w: 20 + r() * 30, h: 20 + r() * (i > 30 && i < 50 ? 140 : 60) })); }, []);
  return <group position={[0, 0, -3200]}>{list.map((b, i) => <mesh key={i} position={[b.x, b.h / 2, 0]}><boxGeometry args={[b.w, b.h, 30]} /><meshStandardMaterial color="#20242c" /></mesh>)}</group>;
};
const BURST: V3 = [400, 1100, -6500];
export const ShotAirburst: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const t0 = 24;
  const flash = interpolate(f, [t0, t0 + 4, t0 + 30, t0 + 120], [0, 1, 0.55, 0.12], clamp);
  const white = interpolate(f, [t0, t0 + 3, t0 + 50], [0, 1, 0.15], clamp);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [0, 6, 60], target: [80, 260, -3000], fov: 48 }} bloom={1.6} bloomThreshold={0.55} background="#0c1018" far={20000}>
        <Sky dawn={0.45 + flash * 0.5} sun={[0.4, -0.04, -1]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2500]} receiveShadow><planeGeometry args={[8000, 6000]} /><meshStandardMaterial map={fieldTex()} roughness={1} /></mesh>
        <Trees n={150} bend={() => 0} />
        <Skyline />
        <fog attach="fog" args={['#2a2e38', 600, 6500]} />
        {/* the rock arrives from high on the left and bursts */}
        <Meteor from={[BURST[0] - 3600, BURST[1] + 2600, BURST[2] + 900]} to={BURST} f={f} f0={t0 - 40} f1={t0} size={220} smoke={110} power={2.2} seed={9} wind={[12, 4, 0]} smokeLit={[0.95, 0.82, 0.7]} smokeDark={[0.36, 0.36, 0.42]} />
        <Fireball at={V(BURST)} size={1400} power={flash * 1.6} />
        <ShockShell at={BURST} r={60 + Math.max(0, f - t0) * 95} o={interpolate(f, [t0, t0 + 6, t0 + 60], [0, 1, 0], clamp)} />
        <Plume at={BURST} age={Math.max(0, (f - t0 - 4) / 30)} scale={1700} seed={4} n={220} />
        <hemisphereLight args={['#7d8db0', '#1a150f', 0.35 + white * 2]} />
        <directionalLight position={[BURST[0], BURST[1], BURST[2]]} intensity={flash * 9} color="#fff3e2" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-1200} shadow-camera-right={1200} shadow-camera-top={1200} shadow-camera-bottom={-1200} shadow-camera-far={12000} />
        <directionalLight position={[2000, 80, -6000]} intensity={0.6} color="#ffb47a" />
      </Stage>
      <AbsoluteFill style={{ background: '#fff8ee', opacity: white * 0.85, mixBlendMode: 'screen' }} />
    </AbsoluteFill>
  );
};
/** The blast front crosses the fields: an arc of dust racing outward from the burst, trees leaning as it passes. */
const dustTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!; const r = mulberry32(44);
    for (let i = 0; i < 2600; i++) {
      const x = r() * 1024, y = 256 - Math.pow(r(), 0.7) * 256, rad = 10 + r() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); const a = 0.08 + 0.12 * (y / 256);
      gr.addColorStop(0, `rgba(150,132,112,${a})`); gr.addColorStop(1, 'rgba(150,132,112,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(6, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();
export const ShotShockwave: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const C = [BURST[0], BURST[2]];
  const rad = interpolate(f, [0, dur], [5200, 6700]);
  const camD = Math.hypot(0 - C[0], 80 - C[1]);
  const fPass = ((camD - 5200) / 1500) * dur; // when the front reaches the camera
  // trees lean as the front reaches them, and go down just behind it
  const bend = (x: number, z: number) => { const d = Math.hypot(x - C[0], z - C[1]); return d < rad ? Math.min(1.35, (rad - d) / 70) : 0; };
  const wall = useMemo(() => { const r = mulberry32(61); return Array.from({ length: 300 }, () => ({ a: (r() - 0.5) * 0.7, back: r() * r() * 260, h: Math.pow(r(), 1.6), s: 0.6 + r() * 0.8, rot: r() * 6.28, sh: 0.7 + r() * 0.3 })); }, []);
  const debris = useMemo(() => { const r = mulberry32(62); return Array.from({ length: 160 }, () => ({ a: (r() - 0.5) * 0.5, ahead: r() * 90, h: 3 + r() * 40, s: 0.6 + r() * 2.2, ph: r() * 6.28 })); }, []);
  const puffs: Puff[] = wall.map((q) => {
    const rr = rad - q.back; const p = new THREE.Vector3(C[0] + Math.sin(q.a) * rr, 0, C[1] + Math.cos(q.a) * rr);
    p.y = 20 + q.h * (220 - q.back * 0.4) + Math.sin(f * 0.05 + q.rot) * 6;
    const c = (0.26 + 0.2 * q.h) * q.sh; return { p, size: (90 + q.h * 160) * q.s, c: [c * 1.2, c * 1.02, c * 0.85], a: 0.92 - q.back / 600, rot: q.rot + f * 0.01 };
  });
  const bits: Puff[] = debris.map((q) => {
    const rr = rad + q.ahead; const p = new THREE.Vector3(C[0] + Math.sin(q.a) * rr, q.h + Math.sin(f * 0.3 + q.ph) * 3, C[1] + Math.cos(q.a) * rr);
    return { p, size: q.s, c: [0.12, 0.1, 0.08], a: 0.9, rot: q.ph + f * 0.3 };
  });
  const near = interpolate(f, [fPass - 40, fPass], [0, 1], clamp);
  const sh = shake(f, near * near * 2.5, 5);
  const engulf = interpolate(f, [fPass - 6, fPass + 6], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(f, [0, dur], [-20, -10]) + sh.o[0], 5 + sh.o[1], 80], target: [0, 50 + near * 40, -1500], fov: 52, roll: sh.roll }} bloom={1.0} bloomThreshold={0.6} background="#1a1d24" far={20000}>
        <Sky dawn={0.6} sun={[0.4, -0.02, -1]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2500]} receiveShadow><planeGeometry args={[8000, 6000]} /><meshStandardMaterial map={fieldTex()} roughness={1} /></mesh>
        <Trees n={150} bend={bend} seed={7} />
        <Skyline />
        <fog attach="fog" args={['#3a3a40', 500, 6000]} />
        {/* the shock front: a billowing wall of dust racing across the fields, with debris thrown ahead of it */}
        <Billboards puffs={puffs} max={300} map={smokeTex()} renderOrder={1} />
        <Billboards puffs={bits} max={160} map={smokeTex()} renderOrder={2} />
        <hemisphereLight args={['#c0b5aa', '#2a2119', 0.7]} />
        <directionalLight position={[1500, 300, -4000]} intensity={1.3} color="#ffcf9e" castShadow />
      </Stage>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 60%, rgba(120,104,88,0.85), rgba(70,60,50,1))', opacity: engulf }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 5. Tunguska: the flattened forest, from above
export const ShotTunguska: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const logs = useMemo(() => {
    const r = mulberry32(19); const o = new THREE.Object3D(); const geo = new THREE.CylinderGeometry(0.55, 0.75, 13, 5); geo.rotateZ(Math.PI / 2); geo.translate(6.5, 0.6, 0);
    const N = 9000; const down = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#c9b99e', roughness: 1 }), N);
    let k = 0;
    while (k < N) {
      const a = r() * Math.PI * 2, d = 45 + Math.sqrt(r()) * 520;
      // trunks point away from the centre of the blast, with a little scatter
      o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.rotation.set(0, -a + (r() - 0.5) * 0.22, 0); o.scale.setScalar(0.7 + r() * 0.5); o.updateMatrix(); down.setMatrixAt(k++, o.matrix);
    }
    const sg = new THREE.CylinderGeometry(0.25, 0.35, 12, 5); sg.translate(0, 6, 0);
    const stand = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: '#4a3e33', roughness: 1 }), 160);
    for (let i = 0; i < 160; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 40; o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); stand.setMatrixAt(i, o.matrix); }
    return { down, stand };
  }, []);
  // aerial reveal: low over the fallen trunks, rising until the whole radial pattern shows
  const up = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const camPos: V3 = [60 + 40 * up, 70 + 830 * up, 200 + 260 * up];
  // archive look: flicker, gate weave, scratches and dust that change every few frames
  const r = mulberry32(Math.floor(f / 2) + 1); const flick = 0.94 + r() * 0.1; const wx = (r() - 0.5) * 3, wy = (r() - 0.5) * 2;
  const scratches = Array.from({ length: 3 }, () => ({ x: r() * 1920, o: r() < 0.6 ? 0.25 + r() * 0.3 : 0, w: 1 + r() * 1.5 }));
  const specks = Array.from({ length: 10 }, () => ({ x: r() * 1920, y: r() * 1080, s: 1 + r() * 4, o: r() < 0.5 ? 0.6 : 0 }));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ filter: `sepia(0.85) saturate(0.55) contrast(1.22) brightness(${0.92 * flick})`, transform: `translate(${wx}px, ${wy}px) scale(1.01)` }}>
      <Stage cam={{ pos: camPos, target: [-60 * (1 - up), 0, -20], fov: 50 }} bloom={0.6} bloomThreshold={0.8} background="#a7b0b6" far={8000}>
        <Sky dawn={0.85} sun={[0.6, 0.3, -1]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[4000, 64]} /><meshStandardMaterial color="#4a4836" roughness={1} /></mesh>
        <primitive object={logs.down} />
        <primitive object={logs.stand} />
        <Forest ground={() => 0} n={3200} area={[-1600, 1600, -1600, 1600]} avoid={[0, 0, 600]} />
        <fog attach="fog" args={['#9aa3a8', 700, 2600]} />
        <hemisphereLight args={['#dfe6ea', '#3a3426', 0.9]} />
        <directionalLight position={[800, 900, -400]} intensity={1.6} color="#fff0dc" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-700} shadow-camera-right={700} shadow-camera-top={700} shadow-camera-bottom={-700} />
      </Stage>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 45%, rgba(20,12,4,0.75) 100%)' }} />
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {scratches.map((q, i) => <line key={i} x1={q.x} y1={0} x2={q.x + 6} y2={1080} stroke="#f4ead6" strokeWidth={q.w} opacity={q.o} />)}
        {specks.map((q, i) => <circle key={`d${i}`} cx={q.x} cy={q.y} r={q.s} fill="#1a1208" opacity={q.o} />)}
      </svg>
      <div style={{ position: 'absolute', left: 120, bottom: 84, fontFamily: "'IBM Plex Mono', monospace", fontSize: 20, letterSpacing: 6, color: 'rgba(244,234,214,0.8)' }}>SIBERIA, 1908 · RECONSTRUCTION</div>
    </AbsoluteFill>
  );
};
