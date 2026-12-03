import React, { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from '../lib/random';

/**
 * Video 2's effects kit: camera-facing particle billboards, and a full bolide built from them
 * (white-hot head, anamorphic flare, plasma tail, shed sparks, billowing smoke trail).
 * Everything is computed during render from the frame number, so every captured frame is complete and deterministic.
 */
export type V3 = [number, number, number];

// ---------------------------------------------------------------- textures
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const memo = <T,>(make: () => T) => { let v: T | null = null; return () => (v ??= make()); };

/** soft round glow */
export const softTex = memo(() => canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
}));
/** a lumpy smoke puff: overlapping soft blobs */
export const smokeTex = memo(() => canvasTex(256, 256, (g) => {
  const r = mulberry32(77);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 62, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 30 + r() * 46;
    const gr = g.createRadialGradient(x, y, 0, x, y, s);
    const v = 200 + Math.floor(r() * 55);
    gr.addColorStop(0, `rgba(${v},${v},${v},${0.16 + r() * 0.12})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  // fade the square's edge so no puff shows a border
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(128, 128, 70, 128, 128, 128); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, 256, 256);
}));
/** thin horizontal streak for an anamorphic lens flare */
export const streakTex = memo(() => canvasTex(512, 32, (g) => {
  const gr = g.createLinearGradient(0, 0, 512, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 32);
  g.globalCompositeOperation = 'destination-in';
  const v = g.createLinearGradient(0, 0, 0, 32); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = v; g.fillRect(0, 0, 512, 32);
}));

// ---------------------------------------------------------------- billboards
export type Puff = { p: THREE.Vector3; size: number; c: [number, number, number]; a: number; rot?: number; stretch?: number };

const VERT = `
attribute vec3 iPos; attribute float iSize; attribute vec4 iCol; attribute float iRot; attribute float iStretch;
varying vec2 vUv; varying vec4 vCol;
void main(){
  vUv = uv; vCol = iCol;
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  float c = cos(iRot), s = sin(iRot);
  vec2 q = position.xy * vec2(iStretch, 1.0);
  mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y) * iSize;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
void main(){
  vec4 t = texture2D(map, vUv);
  gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Up to `max` camera-facing quads. `puffs` is recomputed every frame by the caller. */
export const Billboards: React.FC<{ puffs: Puff[]; max: number; map: THREE.Texture; additive?: boolean; toneMapped?: boolean; renderOrder?: number }> = ({ puffs, max, map, additive = false, toneMapped = true, renderOrder = 0 }) => {
  const geo = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index; g.setAttribute('position', base.getAttribute('position')); g.setAttribute('uv', base.getAttribute('uv'));
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3));
    g.setAttribute('iSize', new THREE.InstancedBufferAttribute(new Float32Array(max), 1));
    g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4));
    g.setAttribute('iRot', new THREE.InstancedBufferAttribute(new Float32Array(max), 1));
    g.setAttribute('iStretch', new THREE.InstancedBufferAttribute(new Float32Array(max), 1));
    return g;
  }, [max]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { map: { value: map } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped,
  }), [map, additive, toneMapped]);
  const n = Math.min(max, puffs.length);
  const P = geo.getAttribute('iPos') as THREE.InstancedBufferAttribute, S = geo.getAttribute('iSize') as THREE.InstancedBufferAttribute;
  const C = geo.getAttribute('iCol') as THREE.InstancedBufferAttribute, R = geo.getAttribute('iRot') as THREE.InstancedBufferAttribute, W = geo.getAttribute('iStretch') as THREE.InstancedBufferAttribute;
  for (let i = 0; i < n; i++) {
    const q = puffs[i];
    P.setXYZ(i, q.p.x, q.p.y, q.p.z); S.setX(i, q.size); C.setXYZW(i, q.c[0], q.c[1], q.c[2], q.a); R.setX(i, q.rot ?? 0); W.setX(i, q.stretch ?? 1);
  }
  P.needsUpdate = S.needsUpdate = C.needsUpdate = R.needsUpdate = W.needsUpdate = true;
  geo.instanceCount = n;
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={renderOrder} />;
};

// ---------------------------------------------------------------- the bolide
export type MeteorProps = {
  /** entry point and end point (where it bursts or leaves frame) */
  from: V3; to: V3;
  /** current frame and the frames at which the head is at `from` and at `to` */
  f: number; f0: number; f1: number;
  /** head glow size (world units) and the smoke trail's starting puff size */
  size: number; smoke: number;
  /** 0..1+ brightness multiplier for the head (e.g. to flare it at the burst) */
  power?: number;
  /** whether the head disappears at `to` (a burst) */
  burst?: boolean;
  /** wind drift of the smoke, world units per second */
  wind?: V3;
  /** smoke colour (lit) and shadow colour */
  smokeLit?: [number, number, number]; smokeDark?: [number, number, number];
  seed?: number; sparks?: number; puffs?: number;
  /** how far the path sags as the rock slows, as a fraction of its length (0 = a straight line) */
  sag?: number;
};

export const Meteor: React.FC<MeteorProps> = ({
  from, to, f, f0, f1, size, smoke, power = 1, burst = true, wind = [6, 2, 0], smokeLit = [1, 0.86, 0.72], smokeDark = [0.55, 0.55, 0.6], seed = 1, sparks = 140, puffs = 220, sag = 0.03,
}) => {
  const A = useMemo(() => new THREE.Vector3(...from), [from]); const B = useMemo(() => new THREE.Vector3(...to), [to]);
  const dir = useMemo(() => B.clone().sub(A).normalize(), [A, B]);
  // a gently curving path (the trail sags a little as the rock slows)
  const at = (u: number) => A.clone().lerp(B, u).add(new THREE.Vector3(0, -Math.sin(u * Math.PI) * A.distanceTo(B) * sag, 0));
  const span = Math.max(1, f1 - f0); const k = (f - f0) / span; const head = at(Math.min(1, Math.max(0, k)));
  const alive = k >= 0 && (k <= 1 || !burst);
  const R = useMemo(() => {
    const r = mulberry32(seed * 101);
    return {
      sp: Array.from({ length: sparks }, () => ({ u: r(), life: 8 + r() * 26, v: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.3 + r() * 1.2), s: 0.04 + r() * 0.1, hue: r() })),
      sm: Array.from({ length: puffs }, (_, i) => ({ u: (i + r() * 0.8) / puffs, j: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), rot: r() * 6.28, spin: (r() - 0.5) * 0.01, g: 0.7 + r() * 0.6 })),
    };
  }, [seed, sparks, puffs]);
  const W = new THREE.Vector3(...wind);
  const len = A.distanceTo(B);

  // smoke: one puff per path position, born when the head passes, then growing, drifting and fading
  const smokeP: Puff[] = [];
  for (const q of R.sm) {
    const born = f0 + q.u * span; const age = f - born; if (age < 0 || (burst && q.u > 1)) continue;
    const sec = age / 30; const grow = 1 + Math.sqrt(sec) * 1.6 * q.g;
    const p = at(q.u).add(q.j.clone().multiplyScalar(smoke * 0.7 * grow)).addScaledVector(W, sec);
    const fresh = Math.exp(-age / 10); // hot and glowing just behind the head
    const c: [number, number, number] = [
      smokeDark[0] + (smokeLit[0] - smokeDark[0]) * 0.6 + fresh * 1.6, smokeDark[1] + (smokeLit[1] - smokeDark[1]) * 0.6 + fresh * 0.9, smokeDark[2] + (smokeLit[2] - smokeDark[2]) * 0.6 + fresh * 0.4,
    ];
    const a = Math.min(1, age / 3) * (0.55 + 0.3 * q.g) * Math.max(0.25, 1 - sec / 90);
    smokeP.push({ p, size: smoke * grow * (0.5 + q.u * 0.9), c, a, rot: q.rot + age * q.spin });
  }
  // plasma tail: a short, bright stack of glows behind the head
  const tail: Puff[] = [];
  if (alive) for (let i = 0; i < 26; i++) {
    const d = i / 25; const p = head.clone().addScaledVector(dir, -d * len * 0.08 * (0.6 + power * 0.4));
    const heat = 1 - d;
    tail.push({ p, size: size * (0.55 - d * 0.4) * (0.8 + power * 0.4), c: [2.4 * heat + 0.6, 1.4 * heat + 0.25, 0.5 * heat + 0.08], a: 0.5 * heat * Math.min(1, power + 0.2) });
  }
  // sparks: fragments shed from the head that fall behind and burn out
  const spark: Puff[] = [];
  for (const q of R.sp) {
    const born = f0 + q.u * span; const age = f - born; if (age < 0 || age > q.life || (burst && q.u > Math.min(1, k))) continue;
    const t = age / q.life;
    const p = at(q.u).addScaledVector(dir, -age * len / span * 0.35).addScaledVector(q.v, size * age * 0.05).add(new THREE.Vector3(0, -age * age * size * 0.0015, 0));
    const hot = 1 - t;
    spark.push({ p, size: size * q.s * (0.6 + hot), c: [2.2 * hot + 0.4, (1.1 + q.hue * 0.6) * hot + 0.1, 0.35 * hot], a: hot, stretch: 2.5 });
  }
  // the head: core, halo and an anamorphic streak, flickering as pieces break off
  const flick = 0.85 + 0.15 * Math.sin(f * 2.7 + seed) * Math.sin(f * 1.3);
  const hp = alive ? power * flick : 0;
  const headP: Puff[] = alive ? [
    { p: head, size: size * 3.2 * (0.7 + hp * 0.5), c: [1.6, 0.8, 0.35], a: 0.35 * hp },
    { p: head, size: size * 1.4, c: [3, 2.5, 1.8], a: 0.8 * Math.min(1, hp) },
    { p: head, size: size * 0.55, c: [6, 5.6, 5], a: Math.min(1, hp) },
  ] : [];
  const flare: Puff[] = alive ? [{ p: head, size: size * 0.8, c: [1.6, 1.3, 1.05], a: 0.4 * Math.min(1, hp), stretch: 9 }, { p: head, size: size * 0.25, c: [0.9, 1.1, 1.6], a: 0.35 * Math.min(1, hp), stretch: 22 }] : [];

  return (
    <group>
      <Billboards puffs={smokeP} max={puffs} map={smokeTex()} renderOrder={1} />
      <Billboards puffs={tail} max={26} map={softTex()} additive toneMapped={false} renderOrder={2} />
      <Billboards puffs={spark} max={sparks} map={softTex()} additive toneMapped={false} renderOrder={3} />
      <Billboards puffs={headP} max={3} map={softTex()} additive toneMapped={false} renderOrder={4} />
      <Billboards puffs={flare} max={2} map={streakTex()} additive toneMapped={false} renderOrder={5} />
    </group>
  );
};

/** Where the head is at frame f (for lights that follow it). */
export const meteorHead = (from: V3, to: V3, f: number, f0: number, f1: number, sag = 0.03) => {
  const A = new THREE.Vector3(...from), B = new THREE.Vector3(...to); const u = Math.min(1, Math.max(0, (f - f0) / Math.max(1, f1 - f0)));
  return A.clone().lerp(B, u).add(new THREE.Vector3(0, -Math.sin(u * Math.PI) * A.distanceTo(B) * sag, 0));
};

/** Deterministic camera shake: returns a small [x, y, z] offset and a roll for a given intensity. */
export const shake = (f: number, amt: number, seed = 1): { o: V3; roll: number } => {
  if (amt <= 0) return { o: [0, 0, 0], roll: 0 };
  const n = (a: number, b: number) => Math.sin(f * a + seed * b) * Math.sin(f * a * 0.37 + seed * b * 1.7);
  return { o: [n(1.9, 1) * amt, n(2.3, 2) * amt, n(1.7, 3) * amt * 0.5], roll: n(1.3, 4) * amt * 0.02 };
};

/** A rising fireball plume after an airburst: hot and glowing at first, then a churning grey column with a spreading cap. */
export const Plume: React.FC<{ at: V3; age: number; scale: number; seed?: number; n?: number }> = ({ at, age, scale, seed = 3, n = 160 }) => {
  const R = useMemo(() => { const r = mulberry32(seed * 31); return Array.from({ length: n }, () => ({ u: r(), a: r() * Math.PI * 2, d: Math.sqrt(r()), rot: r() * 6.28, g: 0.7 + r() * 0.6 })); }, [seed, n]);
  if (age <= 0) return null;
  const C = new THREE.Vector3(...at);
  const h = scale * 1.6 * Math.sqrt(age / 8); // column height grows, slowing
  const puffs: Puff[] = R.map((q) => {
    const cap = q.u > 0.72; const y = q.u * h + (cap ? (q.u - 0.72) * h * 0.4 : 0);
    const w = scale * (cap ? 0.55 + (q.u - 0.72) * 1.8 : 0.22 + q.u * 0.25) * Math.min(1, 0.3 + age / 4);
    // billows: each puff churns a little, so the outline is lumpy and alive rather than a smooth blob
    const bil = scale * 0.05 * (0.5 + q.g) * Math.min(1, age / 2);
    const p = C.clone().add(new THREE.Vector3(Math.cos(q.a) * q.d * w + Math.sin(age * 0.7 + q.rot * 3) * bil, y + Math.cos(age * 0.5 + q.rot * 2) * bil, Math.sin(q.a) * q.d * w * 0.7));
    // incandescence: brief, and only in the core of the fireball; within two seconds it is smoke
    const hot = Math.exp(-age / 0.55) * (1 - q.d) * (1 - q.u * 0.7);
    // shading: lit from above and one side, much darker underneath and on the shadow side, so it reads as volume
    const side = Math.max(0, Math.cos(q.a - 0.6));
    const lit = (0.32 + 0.62 * q.u) * (0.55 + 0.75 * side) * (0.75 + 0.35 * q.g);
    return { p, size: scale * (0.2 + q.u * 0.2) * q.g * Math.min(1, 0.25 + age / 3), c: [0.47 * lit + hot * 2.6, 0.42 * lit + hot * 1.5, 0.38 * lit + hot * 0.5], a: Math.min(0.92, 0.4 + age / 4) * (cap ? 0.88 : 0.8), rot: q.rot + age * 0.05 };
  });
  return <Billboards puffs={puffs} max={n} map={smokeTex()} renderOrder={1} />;
};

/** An expanding shock shell: a faint, fast bright sphere edge (additive). */
export const ShockShell: React.FC<{ at: V3; r: number; o: number }> = ({ at, r, o }) => o <= 0 ? null : (
  <mesh position={at}>
    <sphereGeometry args={[r, 48, 24]} />
    <meshBasicMaterial color={new THREE.Color(1.2 * o, 1.1 * o, 1.0 * o)} transparent opacity={o * 0.18} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.BackSide} toneMapped={false} />
  </mesh>
);

/** A photographic sky (e.g. the Milky Way) on the inside of a large sphere, dimmed by `k`. */
export const SkyPhoto: React.FC<{ tex: THREE.Texture; radius: number; k?: number; rotation?: V3; toneMapped?: boolean }> = ({ tex, radius, k = 0.4, rotation, toneMapped = false }) => (
  <mesh rotation={rotation}>
    <sphereGeometry args={[radius, 64, 32]} />
    <meshBasicMaterial map={tex} side={THREE.BackSide} color={new THREE.Color(k, k, k)} toneMapped={toneMapped} depthWrite={false} fog={false} />
  </mesh>
);

/** Image-based lighting: the scene's environment map (an HDRI), set during render so every captured frame has it. */
export const Env: React.FC<{ tex: THREE.Texture; k?: number; rotY?: number }> = ({ tex, k = 1, rotY = 0 }) => {
  const scene = useThree((st) => st.scene);
  scene.environment = tex; scene.environmentIntensity = k; scene.environmentRotation.set(0, rotY, 0);
  return null;
};
