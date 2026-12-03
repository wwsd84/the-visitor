import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { Terrain, Enclosure, n2 } from '../full/Remake';
import { keys } from '../lib/ease';
import { mulberry32 } from '../lib/random';
import { MONO, OSW } from '../ui/DocOverlay';

/** Places for video 2: observatory ridges at dawn, Rubin under a sky of asteroid trails, a city waking to an alert. */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
type V3 = [number, number, number];

/** Sky dome: night → dawn gradient with a glow (and, once risen, a disc) toward `sun`. */
export const Sky: React.FC<{ dawn: number; sun: V3; disc?: number; radius?: number }> = ({ dawn, sun, disc = 0, radius = 4000 }) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uDawn: { value: 0 }, uSun: { value: new THREE.Vector3() }, uDisc: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uDawn; uniform vec3 uSun; uniform float uDisc; varying vec3 vD;
      void main(){
        float h = clamp(vD.y, -0.2, 1.0);
        vec3 nightTop = vec3(0.006,0.010,0.025), nightHor = vec3(0.02,0.03,0.06);
        vec3 dawnTop = vec3(0.10,0.17,0.34), dawnHor = vec3(1.0,0.62,0.36);
        float k = pow(1.0 - clamp(h,0.0,1.0), 4.0);
        vec3 c = mix(mix(nightTop, nightHor, k), mix(dawnTop, dawnHor, k), uDawn);
        float g = max(dot(vD, normalize(uSun)), 0.0);
        c += vec3(1.0,0.55,0.25) * pow(g, 12.0) * (0.25 + 0.9*uDawn) * (0.3 + k);
        c += vec3(1.0,0.85,0.6) * smoothstep(0.9993, 0.9997, g) * uDisc * 6.0;
        if (vD.y < 0.0) c *= 0.35;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }), []);
  mat.uniforms.uDawn.value = dawn; mat.uniforms.uSun.value.set(...sun); mat.uniforms.uDisc.value = disc;
  return <mesh material={mat}><sphereGeometry args={[radius, 64, 32]} /></mesh>;
};

const SUN: V3 = [0.15, 0.06, -1];
const aim = (d: V3) => { const v = new THREE.Vector3(...d).normalize(); return { az: Math.atan2(v.x, v.z), alt: Math.asin(v.y) }; };
const ridge = (x: number, z: number) => 26 * Math.exp(-((z + 10) ** 2) / 900) + 6 * n2(x, z, 1.4) - 0.00025 * x * x - 0.00012 * (z + 10) * (z + 10);

/** Domes on a ridge before sunrise. mode 'open': slits open toward the glow. mode 'close': the Sun rises, the domes close, the camera cranes up. */
export const ShotDomes: React.FC<{ dur: number; mode: 'open' | 'close' }> = ({ dur, mode }) => {
  const f = useCurrentFrame();
  const p = f / dur;
  const dawn = mode === 'open' ? interpolate(p, [0, 1], [0.35, 0.5]) : interpolate(p, [0, 1], [0.6, 1]);
  const disc = mode === 'close' ? interpolate(p, [0.25, 0.6], [0, 1], clamp) : 0;
  const sun: V3 = [SUN[0], mode === 'close' ? interpolate(p, [0, 1], [0.0, 0.08]) : -0.01, SUN[2]];
  const open = mode === 'open' ? interpolate(f, [0, 40], [0.6, 1], clamp) : interpolate(p, [0.1, 0.75], [1, 0], clamp);
  const { az, alt } = aim([SUN[0], 0.2, SUN[2]]);
  const cam = mode === 'open'
    ? { pos: [keys(f, [0, dur], [34, 28]), keys(f, [0, dur], [30, 31]), keys(f, [0, dur], [44, 38])] as V3, target: [-4, 26, -16] as V3, fov: 42 }
    : { pos: [keys(f, [0, dur], [30, 40]), keys(f, [0, dur], [31, 70]), keys(f, [0, dur], [40, 70])] as V3, target: [-2, keys(f, [0, dur], [27, 40]), -30] as V3, fov: 44 };
  const domes: [number, number, number][] = [[-14, -12, 6.5], [6, -8, 5], [22, -18, 4]];
  return (
    <AbsoluteFill>
      <Stage cam={cam} bloom={0.9} bloomThreshold={0.7} background="#02030a">
        <Sky dawn={dawn} sun={sun} disc={disc} />
        <group scale={1}><Starfield radius={3000} time={f / 30} /></group>
        <Terrain size={[3600, 3000]} seg={240} at={[0, 0, -60]} color="#2b2621" fn={ridge} rough={0.95} />
        <fog attach="fog" args={[new THREE.Color("#1a1620").lerp(new THREE.Color("#c9927a"), dawn).getStyle(), 150, 1400]} />
        {domes.map(([x, z, r], i) => (
          <group key={i} position={[x, ridge(x, z) - 0.4, z]}><Enclosure r={r} az={az} alt={alt} open={open} /></group>
        ))}
        <hemisphereLight args={['#9fb4d8', '#1a1410', 0.25 + dawn * 0.5]} />
        <directionalLight position={[SUN[0] * 500, 40 + sun[1] * 900, SUN[2] * 500]} intensity={0.4 + dawn * 2.2} color="#ffb47a" castShadow shadow-mapSize={[2048, 2048]} />
      </Stage>
    </AbsoluteFill>
  );
};

/** Short trails of moving asteroids scattered across a star field (a long exposure). */
const Streaks: React.FC<{ n: number; t: number }> = ({ n, t }) => {
  const geo = useMemo(() => {
    const r = mulberry32(77); const pos: number[] = []; const col: number[] = [];
    for (let i = 0; i < n; i++) {
      const th = -Math.PI / 2 + (r() - 0.5) * 1.6, ph = 1.08 + r() * 0.42; const R = 1800;
      const d = new THREE.Vector3(Math.cos(th) * Math.sin(ph), Math.cos(ph), Math.sin(th) * Math.sin(ph)).multiplyScalar(R);
      const dir = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.3, r() - 0.5).normalize().multiplyScalar(14 + r() * 26);
      pos.push(d.x, d.y, d.z, d.x + dir.x, d.y + dir.y, d.z + dir.z);
      const b = 1.4 + r() * 1.6; col.push(b * 1.0, b * 0.85, b * 0.6, b * 1.0, b * 0.85, b * 0.6);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, [n]);
  return <lineSegments geometry={geo}><lineBasicMaterial vertexColors transparent opacity={Math.min(1, t)} toneMapped={false} fog={false} /></lineSegments>;
};

/** Rubin Observatory: a big enclosure on a Chilean ridge, the sky filling with asteroid trails. */
export const ShotRubin: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const { az, alt } = aim([0.3, 0.55, -1]);
  const lab = interpolate(f, [20, 45, dur - 30, dur - 8], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(f, [0, dur], [-40, -30]), keys(f, [0, dur], [22, 26]), keys(f, [0, dur], [52, 44])], target: [0, 30, -20], fov: 46 }} bloom={1.0} bloomThreshold={0.5} background="#010208">
        <Sky dawn={0} sun={[0, -0.3, -1]} />
        <Starfield radius={3000} time={f / 30} />
        <Streaks n={Math.round(interpolate(f, [0, dur * 0.8], [40, 900], clamp))} t={1} />
        <Terrain size={[3600, 3000]} seg={220} at={[0, 0, -60]} color="#2a2420" fn={(x, z) => ridge(x, z) * 0.8} rough={0.95} />
        <fog attach="fog" args={["#0a0d18", 200, 1600]} />
        <group position={[0, ridge(0, -10) * 0.8 - 0.3, -10]}><Enclosure r={11} az={az} alt={alt} open={1} /></group>
        <hemisphereLight args={['#5d6f96', '#0c0a08', 0.35]} />
        <directionalLight position={[-200, 300, 100]} intensity={0.35} color="#9fb2dd" />
      </Stage>
      <div style={{ position: 'absolute', left: 120, bottom: 150, opacity: lab }}>
        <div style={{ width: 40, height: 2, background: '#ffb24a', marginBottom: 16 }} />
        <div style={{ fontFamily: OSW, fontSize: 34, letterSpacing: 8, color: '#f2f2f0' }}>VERA C. RUBIN OBSERVATORY</div>
        <div style={{ fontFamily: MONO, fontSize: 23, letterSpacing: 3, color: '#a7afba', marginTop: 8 }}>CERRO PACHÓN, CHILE · ILLUSTRATION</div>
      </div>
    </AbsoluteFill>
  );
};

/** A city before dawn. Phones light up in dark windows, one by one, then whole buildings. */
const Windows: React.FC<{ t: number }> = ({ t }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const r = mulberry32(9); const items: { m: THREE.Matrix4; at: number; warm: boolean }[] = [];
    const blocks: [number, number, number, number, number][] = []; // x, z, w, d, floors
    for (let i = 0; i < 70; i++) blocks.push([(r() - 0.5) * 900, -80 - r() * 700, 30 + r() * 40, 20 + r() * 20, 5 + Math.floor(r() * 14)]);
    for (const [x, z, w, , fl] of blocks) {
      const cols = Math.floor(w / 4.2); const wave = r();
      for (let c = 0; c < cols; c++) for (let k = 0; k < fl; k++) {
        const m = new THREE.Matrix4().makeTranslation(x - w / 2 + 2.1 + c * 4.2, 3 + k * 3.2, z + 0.05);
        // the alert arrives everywhere at once: a wave of lit screens sweeps out from the near-left across the city
        const d = Math.hypot(x + 450, z + 80) / 1100; void wave;
        const at = r() < 0.04 ? r() * 0.15 : 0.12 + d * 0.6 + r() * 0.06;
        items.push({ m, at, warm: r() < 0.15 });
      }
    }
    return { items, blocks };
  }, []);
  useLayoutEffect(() => {
    const mesh = ref.current!; const col = new THREE.Color();
    data.items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m);
      const on = THREE.MathUtils.clamp((t - it.at) * 12, 0, 1);
      const flare = 1 + 1.6 * Math.exp(-Math.max(0, t - it.at) * 40) * on; // each screen flares as the alert lands
      col.setRGB(0.012, 0.014, 0.02).lerp(it.warm ? new THREE.Color(2.2, 1.5, 0.8) : new THREE.Color(0.9 * flare, 1.3 * flare, 2.4 * flare), on);
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <group>
      {data.blocks.map(([x, z, w, d, fl], i) => (
        <mesh key={i} position={[x, (fl * 3.2 + 2) / 2, z - d / 2]}><boxGeometry args={[w, fl * 3.2 + 2, d]} /><meshStandardMaterial color="#0c0e12" roughness={0.9} /></mesh>
      ))}
      <instancedMesh ref={ref} args={[undefined, undefined, data.items.length]}><planeGeometry args={[2.2, 1.6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    </group>
  );
};
export const ShotCityPhones: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(f, [0, dur], [-30, -10]), 70, 140], target: [0, 20, -400], fov: 40 }} bloom={1.3} bloomThreshold={0.45} background="#010206">
        <Sky dawn={0.12} sun={[0.3, -0.05, -1]} />
        <Starfield radius={3000} time={f / 30} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -400]}><planeGeometry args={[4000, 3000]} /><meshStandardMaterial color="#030405" roughness={1} /></mesh>
        <fog attach="fog" args={["#0b0d14", 120, 1100]} />
        <Windows t={f / dur} />
        <ambientLight intensity={0.06} color="#6f85b0" />
      </Stage>
    </AbsoluteFill>
  );
};
