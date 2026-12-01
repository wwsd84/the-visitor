import React, { useMemo } from 'react';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage, Cam } from '../scenes/Stage';
import { Starfield, BlackHole } from '../scenes/parts';
import { TwilightSky } from '../scenes/Silhouette';
import { gltf } from '../lib/assets';
import { prep } from '../scenes/Neighbourhood';
import { MocapCharacter } from '../scenes/Mocap';
import { LensStars } from './Lens';
import { keys } from '../lib/ease';
import { mulberry32 } from '../lib/random';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';

/**
 * Art-directed rebuilds of four shots (city, observatories, coast, rooftops):
 * real models, reflective water, and LEMMiNO-style annotations drawn over the 3D.
 */

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
type V3 = [number, number, number];
const W = 1920, H = 1080;

// ---------------------------------------------------------------- shared helpers

/** Tileable water normal map, built from integer-frequency waves so it repeats seamlessly. */
export const waterNormals = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const N = 256; const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d')!; const img = g.createImageData(N, N); const r = mulberry32(31);
    const waves = Array.from({ length: 16 }, () => {
      const fx = Math.round((r() - 0.5) * 18) || 1, fy = Math.round((r() - 0.5) * 18) || 2;
      return { fx, fy, a: (0.4 + r()) / Math.hypot(fx, fy), p: r() * Math.PI * 2 };
    });
    const k = (2 * Math.PI) / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let dx = 0, dy = 0;
      for (const w of waves) { const cs = Math.cos(k * (w.fx * x + w.fy * y) + w.p) * w.a; dx += cs * w.fx; dy += cs * w.fy; }
      const n = new THREE.Vector3(-dx * 0.22, -dy * 0.22, 1).normalize(); const i = (y * N + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
})();

/** Reflective water (three.js Water: real planar reflection, rippled, with a glitter path toward `sun`). */
export const Sea: React.FC<{ t: number; y: number; w: number; d: number; at?: [number, number]; size: number; sun: V3; sunColor: string; color: string; distortion: number; res?: number }> = (p) => {
  const water = useMemo(() => {
    const m = new Water(new THREE.PlaneGeometry(p.w, p.d), {
      textureWidth: p.res ?? 1536, textureHeight: p.res ?? 1536, waterNormals: waterNormals(),
      sunDirection: new THREE.Vector3(...p.sun).normalize(), sunColor: new THREE.Color(p.sunColor),
      waterColor: new THREE.Color(p.color), distortionScale: p.distortion, fog: true,
    });
    m.rotation.x = -Math.PI / 2; m.frustumCulled = false;
    return m;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  water.position.set(p.at?.[0] ?? 0, p.y, p.at?.[1] ?? 0);
  const u = (water.material as THREE.ShaderMaterial).uniforms;
  u.time.value = p.t; u.size.value = p.size;
  (u.sunDirection.value as THREE.Vector3).set(...p.sun).normalize();
  return <primitive object={water} />;
};

/** A GLB scaled to a height (or width), centred on x/z with its base at y = 0. */
const fitModel = (file: string, o: { height?: number; width?: number; tweak?: (m: THREE.Mesh) => void }) => {
  const m = SkeletonUtils.clone(gltf(file).scene) as THREE.Object3D;
  m.traverse((n) => { const mesh = n as THREE.Mesh; if (!mesh.isMesh) return; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; o.tweak?.(mesh); });
  m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m); const s = box.getSize(new THREE.Vector3());
  m.position.set(-(box.min.x + s.x / 2), -box.min.y, -(box.min.z + s.z / 2));
  const inner = new THREE.Group(); inner.add(m); inner.scale.setScalar(o.height ? o.height / s.y : (o.width ?? 1) / s.x);
  const wrap = new THREE.Group(); wrap.add(inner);
  return wrap;
};
export const Model: React.FC<{ file: string; height?: number; width?: number; position?: V3; rotationY?: number; tweak?: (m: THREE.Mesh) => void; k?: string }> = ({ file, height, width, position = [0, 0, 0], rotationY = 0, tweak, k = '' }) => {
  const obj = useMemo(() => fitModel(file, { height, width, tweak }), [file, height, width, k]); // eslint-disable-line react-hooks/exhaustive-deps
  return <group position={position} rotation={[0, rotationY, 0]}><primitive object={obj} /></group>;
};

/** Soft round sprite texture. */
export const blob = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c); return t;
  };
})();
export const Glow: React.FC<{ position: V3; scale: [number, number]; color: string; opacity: number }> = ({ position, scale, color, opacity }) => (
  <sprite position={position} scale={[scale[0], scale[1], 1]}>
    <spriteMaterial map={blob()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
  </sprite>
);

/** Project world points to 1920x1080 overlay pixels for a Stage camera. */
const projector = (cam: Cam) => {
  const c = new THREE.PerspectiveCamera(cam.fov ?? 40, W / H, 0.1, 5000);
  c.position.set(...cam.pos); c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(...cam.target);
  c.updateMatrixWorld(true); c.updateProjectionMatrix();
  const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0);
  const px = (p: V3) => { const v = new THREE.Vector3(...p).project(c); return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H }; };
  const radius = (p: V3, r: number) => { const a = px(p); const b = px(new THREE.Vector3(...p).addScaledVector(right, r).toArray() as V3); return Math.hypot(b.x - a.x, b.y - a.y); };
  return { px, radius };
};

const AnnoText: React.FC<{ x: number; y: number; title: string; sub?: string; o: number; align?: 'left' | 'center' }> = ({ x, y, title, sub, o, align = 'left' }) => (
  <div style={{ position: 'absolute', left: x, top: y, opacity: o, transform: align === 'center' ? 'translateX(-50%)' : undefined, textAlign: align, whiteSpace: 'nowrap' }}>
    <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 24, letterSpacing: 6, color: '#f4f2ec', textShadow: '0 2px 12px #000' }}>{title}</div>
    {sub && <div style={{ fontFamily: MONO, fontSize: 17, letterSpacing: 2, color: AMBER, marginTop: 4, textShadow: '0 2px 10px #000' }}>{sub}</div>}
  </div>
);

// ---------------------------------------------------------------- 1. City: the shadow set down over downtown

const windowTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 64, 256);
    const r = mulberry32(7);
    for (let y = 4; y < 252; y += 8) for (let x = 3; x < 61; x += 6) {
      if (r() < 0.3) { const w = r(); g.fillStyle = w < 0.7 ? '#ffc77e' : w < 0.9 ? '#ffe6c0' : '#a9cbff'; g.globalAlpha = 0.35 + r() * 0.65; g.fillRect(x, y, 3, 4); }
    }
    g.globalAlpha = 1;
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
})();

/** Sprawl around downtown: instanced blocks with lit windows, plus a carpet of sodium street lights. */
export const Sprawl: React.FC<{ t: number }> = ({ t }) => {
  const { blocks, lights, beacons } = useMemo(() => {
    const r = mulberry32(21); const N = 1700;
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: '#0d1118', roughness: 0.85, metalness: 0.2, emissive: '#ffffff', emissiveMap: windowTex(), emissiveIntensity: 1.25 });
    const m = new THREE.InstancedMesh(geo, mat, N); const o = new THREE.Object3D(); const tops: number[] = [];
    let k = 0;
    for (let i = 0; i < N * 3 && k < N; i++) {
      const x = (r() - 0.5) * 2600, z = -470 - r() * 900;
      if (Math.abs(x) < 330 && z > -820) continue; // leave room for downtown
      const near = Math.exp(-((x / 520) ** 2)) * Math.exp(-(((z + 700) / 300) ** 2));
      const h = 6 + Math.pow(r(), 2.6) * 24 + near * Math.pow(r(), 1.5) * 120;
      o.position.set(x, 0, z); o.rotation.y = (r() - 0.5) * 0.3; o.scale.set(10 + r() * 22, h, 10 + r() * 22); o.updateMatrix(); m.setMatrixAt(k++, o.matrix);
      if (h > 70) tops.push(x, h + 2, z);
    }
    m.count = k; m.frustumCulled = false;
    // Street lights: a jittered grid of warm points, denser toward the centre.
    const pts: number[] = [];
    for (let gx = -1500; gx <= 1500; gx += 22) for (let gz = -460; gz >= -1500; gz -= 22) {
      const d = Math.exp(-((gx / 900) ** 2)) * Math.exp(-(((gz + 760) / 520) ** 2));
      if (r() < 0.35 + d * 0.6) pts.push(gx + (r() - 0.5) * 14, 1.5, gz + (r() - 0.5) * 14);
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(tops, 3));
    return { blocks: m, lights: lg, beacons: bg };
  }, []);
  const blink = 0.25 + 0.75 * Math.max(0, Math.sin(t * 3.4)) ** 6;
  return (
    <group>
      <primitive object={blocks} />
      <points geometry={lights} frustumCulled={false}>
        <pointsMaterial map={blob()} size={7} sizeAttenuation color={[2.2, 1.35, 0.6]} toneMapped={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <points geometry={beacons} frustumCulled={false}>
        <pointsMaterial map={blob()} size={9 * blink} sizeAttenuation color={[3, 0.25, 0.15]} toneMapped={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
};

/** Downtown: three instances of a real night-skyline model, lit windows boosted. */
const brightWindows = (m: THREE.Mesh) => {
  const mat = (m.material as THREE.MeshStandardMaterial).clone();
  if (mat.map) { mat.emissiveMap = mat.map; mat.emissive = new THREE.Color('#ffffff'); mat.emissiveIntensity = 0.9; }
  mat.color = new THREE.Color('#3a4250'); mat.roughness = 0.6; mat.metalness = 0.3;
  m.material = mat;
};
const DOWNTOWN = { x: 0, z: -660 };

export const SceneCityScale: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const cam: Cam = { pos: [keys(f, [0, dur], [-26, 14]), 12, keys(f, [0, dur], [340, 300])], target: [0, 128, -640], fov: 36 };
  const R = 178, BZ = -930; // shadow radius and depth: behind downtown, sized so the dark part just covers it
  const bhY = keys(f, [20, 100], [900, R]);
  const bh: V3 = [0, bhY, BZ];
  const P = projector(cam);
  const c = P.px([0, R, BZ]); const rr = P.radius([0, R, BZ], R);
  const ring = interpolate(f, [100, 132], [0, 1], clamp);
  const lab = interpolate(f, [112, 134], [0, 1], clamp);
  const brk = interpolate(f, [150, 176], [0, 1], clamp);
  const pulse = interpolate(f, [250, 262, 330], [0, 1, 0.25], clamp);
  const out = interpolate(f, [dur - 50, dur - 20], [1, 0], clamp);
  const gy = P.px([0, -4, -600]).y; const bl = { x: c.x - rr, y: gy }, br = { x: c.x + rr, y: gy };
  const circ = 2 * Math.PI * rr * 1.2;
  const la = -0.62; const lx = c.x + Math.cos(la) * rr * 1.2, ly = c.y + Math.sin(la) * rr * 1.2;
  return (
    <AbsoluteFill>
      <Stage cam={cam} bloom={1.15} bloomThreshold={0.62} background="#000">
        <group scale={4}><TwilightSky glowDir={0} /></group>
        <Starfield time={t} brightness={0.8} radius={3000} count={14000} />
        <fog attach="fog" args={['#131a2a', 400, 1700]} />
        <hemisphereLight args={['#33456e', '#05070a', 0.4]} />
        <pointLight position={bh} intensity={3.2} distance={0} decay={0} color="#ffb877" />
        {/* Far shore and land */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2950]}><planeGeometry args={[9000, 5000]} /><meshStandardMaterial color="#07090d" roughness={1} /></mesh>
        <Model file="sketchfab/city_skyline.glb" height={250} position={[DOWNTOWN.x, 0, DOWNTOWN.z]} tweak={brightWindows} />
        <Model file="sketchfab/city_skyline.glb" height={205} position={[DOWNTOWN.x - 250, 0, DOWNTOWN.z - 70]} rotationY={0.7} tweak={brightWindows} k="l" />
        <Model file="sketchfab/city_skyline.glb" height={215} position={[DOWNTOWN.x + 245, 0, DOWNTOWN.z - 55]} rotationY={-0.6} tweak={brightWindows} k="r" />
        <Sprawl t={t} />
        <Sea t={t} y={0.5} w={4000} d={900} at={[0, 0]} size={3.2} sun={[0, 0.2, -1]} sunColor="#ffb06a" color="#020810" distortion={4} res={2048} />
        <group position={bh}><BlackHole time={t} scale={R} disk={false} lensStrength={1.6} /></group>
      </Stage>
      {/* LEMMiNO-style annotation: the edge of the dark part, and how much of the city it covers */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: out }}>
        <circle cx={c.x} cy={c.y} r={rr * 1.2} fill="none" stroke={AMBER} strokeWidth={2 + pulse * 2.5} strokeDasharray="10 9"
          strokeDashoffset={circ * (1 - ring)} style={{ filter: `drop-shadow(0 0 ${4 + pulse * 14}px ${AMBER})` }} opacity={ring} />
        <line x1={lx} y1={ly} x2={lx + 70 * lab} y2={ly - 70 * lab} stroke={AMBER} strokeWidth={2} opacity={lab} />
        <line x1={lx + 70} y1={ly - 70} x2={lx + 70 + 180 * lab} y2={ly - 70} stroke={AMBER} strokeWidth={2} opacity={lab} />
        <g opacity={brk}>
          <line x1={bl.x} y1={bl.y + 14} x2={bl.x + (br.x - bl.x) * brk} y2={br.y + 14} stroke="#f4f2ec" strokeWidth={2} />
          <line x1={bl.x} y1={bl.y + 4} x2={bl.x} y2={bl.y + 24} stroke="#f4f2ec" strokeWidth={2} />
          <line x1={br.x} y1={br.y + 4} x2={br.x} y2={br.y + 24} stroke="#f4f2ec" strokeWidth={2} opacity={brk > 0.98 ? 1 : 0} />
        </g>
      </svg>
      <AnnoText x={lx + 82} y={ly - 140} title="EVENT HORIZON" sub="≈ 41 KM ACROSS" o={lab * out} />
      <AnnoText x={(bl.x + br.x) / 2} y={bl.y + 34} title="DOWNTOWN" o={brk * out} align="center" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. Observatories around the world

/** Rolling terrain: a displaced plane. `fn` gives height at (x, z). */
export const Terrain: React.FC<{ size: [number, number]; seg?: number; at?: V3; color: string; fn: (x: number, z: number) => number; rough?: number }> = ({ size, seg = 200, at = [0, 0, 0], color, fn, rough = 1 }) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size[0], size[1], seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, fn(p.getX(i) + at[0], p.getZ(i) + at[2]));
    g.computeVertexNormals(); return g;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={geo} position={[at[0], at[1], at[2]]} receiveShadow><meshStandardMaterial color={color} roughness={rough} /></mesh>;
};
export const n2 = (x: number, z: number, s: number) => Math.sin(x * 0.013 * s + 1.3) * Math.cos(z * 0.011 * s + 0.4) + 0.5 * Math.sin(x * 0.031 * s - z * 0.024 * s + 2.1) + 0.25 * Math.sin(x * 0.07 * s + z * 0.061 * s);

/** Panel seams for dome metal. */
export const seamTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!;
    g.fillStyle = '#e9ecef'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = 'rgba(70,80,95,0.55)'; g.lineWidth = 2;
    for (let x = 0; x < 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    for (let y = 0; y < 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
})();

/** A proper telescope enclosure: panelled drum, catwalk, dome with a narrow shutter slit, red-lit interior, truss telescope. */
export const Enclosure: React.FC<{ r?: number; az: number; alt: number; open: number }> = ({ r = 6, az, alt, open }) => {
  const gap = 0.05 + open * 0.13;
  const metal = <meshStandardMaterial map={seamTex()} color="#f2f4f6" roughness={0.38} metalness={0.15} side={THREE.DoubleSide} />;
  const drumH = r * 1.15;
  return (
    <group>
      <mesh position={[0, drumH / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[r, r * 1.02, drumH, 64, 1, true]} />{metal}</mesh>
      <mesh position={[0, drumH + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r * 0.98, r * 1.18, 64]} /><meshStandardMaterial color="#3a3f47" roughness={0.7} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, drumH + 0.55, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[r * 1.18, 0.035, 6, 96]} /><meshStandardMaterial color="#9aa1aa" roughness={0.5} /></mesh>
      <mesh position={[0, 1.3, r * 1.01]}><planeGeometry args={[1.4, 2.6]} /><meshStandardMaterial color="#59616c" roughness={0.6} /></mesh>
      <group position={[0, drumH, 0]} rotation={[0, az, 0]}>
        <mesh castShadow><sphereGeometry args={[r, 72, 36, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, 0, Math.PI / 2]} />{metal}</mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} rotation={[0, -Math.PI / 2 + s * gap, 0]}><torusGeometry args={[r * 1.005, 0.07, 6, 48, Math.PI / 2]} /><meshStandardMaterial color="#c9ced4" roughness={0.4} /></mesh>
        ))}
        <mesh><sphereGeometry args={[r * 0.97, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#120707" emissive="#ff2a14" emissiveIntensity={0.015 + open * 0.05} roughness={1} side={THREE.BackSide} /></mesh>
        <pointLight position={[0, r * 0.25, 0]} intensity={1.6 * open} distance={r * 1.8} color="#ff3a1e" />
        {/* Truss telescope on its mount, aimed through the slit */}
        <group position={[0, r * 0.12, 0]} rotation={[Math.PI / 2 - alt, 0, 0]}>
          {[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return (
            <mesh key={i} position={[Math.cos(a) * r * 0.22, r * 0.45, Math.sin(a) * r * 0.22]}><cylinderGeometry args={[0.05, 0.05, r * 0.9, 6]} /><meshStandardMaterial color="#2b2f36" metalness={0.6} roughness={0.4} /></mesh>); })}
          <mesh position={[0, r * 0.9, 0]}><torusGeometry args={[r * 0.24, 0.09, 8, 32]} /><meshStandardMaterial color="#2b2f36" metalness={0.6} roughness={0.4} /></mesh>
          <mesh position={[0, 0, 0]}><cylinderGeometry args={[r * 0.26, r * 0.26, 0.5, 32]} /><meshStandardMaterial color="#1c1f24" metalness={0.5} roughness={0.5} /></mesh>
        </group>
      </group>
    </group>
  );
};

/** The patch of sky every site turns to, marked with a thin amber ring. */
const TargetMark: React.FC<{ dir: V3; o: number; dist?: number; size?: number }> = ({ dir, o, dist = 1500, size = 60 }) => {
  const v = new THREE.Vector3(...dir).normalize().multiplyScalar(dist);
  return (
    <sprite position={[v.x, v.y, v.z]} scale={[size, size, 1]}>
      <spriteMaterial map={ringTex()} color={[2.2, 1.4, 0.55]} transparent opacity={o} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </sprite>
  );
};
const ringTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([16, 12]); g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke();
    t = new THREE.CanvasTexture(c); return t;
  };
})();

const SiteLabel: React.FC<{ f: number; dur: number; title: string; sub: string }> = ({ f, dur, title, sub }) => {
  const o = interpolate(f, [10, 24, dur - 14, dur - 2], [0, 1, 1, 0], clamp);
  const bar = interpolate(f, [10, 24], [0, 56], clamp);
  return (
    <div style={{ position: 'absolute', left: 110, bottom: 118, opacity: o }}>
      <div style={{ width: bar, height: 4, background: AMBER, marginBottom: 12 }} />
      <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 30, letterSpacing: 9, color: '#f4f4f1', textShadow: '0 2px 14px rgba(0,0,0,0.9)' }}>{title}</div>
      <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: 2.5, color: '#b9c0c8', marginTop: 6, textShadow: '0 2px 10px #000' }}>{sub}</div>
    </div>
  );
};

const TARGET: V3 = [0.48, 0.37, -0.79]; // the patch of sky, same in every shot
const aim = (d: V3) => ({ az: Math.atan2(d[0], d[2]), alt: Math.asin(new THREE.Vector3(...d).normalize().y) });

export const CloudSea: React.FC<{ t: number; y: number }> = ({ t, y }) => {
  const puffs = useMemo(() => { const r = mulberry32(12); return Array.from({ length: 160 }, () => ({ x: (r() - 0.5) * 3000, z: -180 - r() * 1500, s: 160 + r() * 300, v: r() * 2 })); }, []);
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: blob(), color: '#a3b1cc', transparent: true, opacity: 0.5, depthWrite: false, fog: true }), []);
  return <group>{puffs.map((p, i) => <sprite key={i} material={mat} position={[p.x + t * p.v, y + Math.sin(i) * 6, p.z]} scale={[p.s, p.s * 0.28, 1]} />)}</group>;
};

export const Forest: React.FC<{ ground: (x: number, z: number) => number; n: number; area: [number, number, number, number]; avoid?: [number, number, number] }> = ({ ground, n, area, avoid }) => {
  const mesh = useMemo(() => {
    const tiers = [[1.0, 0.45, 0.0], [0.78, 0.4, 0.28], [0.55, 0.36, 0.52], [0.32, 0.3, 0.72]].map(([w, h, y]) => { const c = new THREE.ConeGeometry(w, h, 8); c.translate(0, y + h / 2, 0); return c; });
    const trunk = new THREE.CylinderGeometry(0.05, 0.07, 0.2, 5); trunk.translate(0, 0.1, 0);
    const geo = mergeGeometries([trunk, ...tiers])!;
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#0b1611', roughness: 1 }), n);
    const o = new THREE.Object3D(); const r = mulberry32(4); let k = 0;
    while (k < n) {
      const x = area[0] + r() * (area[1] - area[0]), z = area[2] + r() * (area[3] - area[2]);
      if (avoid && Math.hypot(x - avoid[0], z - avoid[1]) < avoid[2]) continue;
      const h = 16 + r() * 16; o.position.set(x, ground(x, z) - 0.5, z); o.scale.set(h * 0.34, h, h * 0.34); o.rotation.y = r() * 6; o.updateMatrix(); m.setMatrixAt(k++, o.matrix);
    }
    m.frustumCulled = false; return m;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <primitive object={mesh} />;
};

const dishTweak = (m: THREE.Mesh) => { m.material = new THREE.MeshStandardMaterial({ color: '#dfe3e8', roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }); };

export const SceneObservatories: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const a = Math.round(dur * 0.36), b = Math.round(dur * 0.66);
  const { az, alt } = aim(TARGET);
  // Mauna Kea: domes on the summit above a sea of cloud.
  if (f < a) {
    const g = f, t = g / 30;
    const open = keys(g, [30, 150], [0, 1]); const turn = keys(g, [25, 170], [0, 1]);
    const hk = (x: number, z: number) => n2(x, z, 1) * 3.2 + Math.max(0, -z - 60) * -0.55;
    return (
      <AbsoluteFill>
        <Stage cam={{ pos: [keys(g, [0, a], [-38, -28]), 15, 52], target: [8, 21, -20], fov: 40 }} bloom={1.0} bloomThreshold={0.7} background="#000">
          <group scale={4}><TwilightSky glowDir={2.6} /></group>
          <Starfield time={t} brightness={1.5} radius={3000} count={20000} seed={3} />
          <fog attach="fog" args={['#0c1424', 120, 1400]} />
          <hemisphereLight args={['#6d82b8', '#0b0a0c', 0.75]} />
          <directionalLight position={[-60, 40, 30]} intensity={1.7} color="#b4c8ff" castShadow />
          <TargetMark dir={TARGET} o={interpolate(g, [40, 70], [0, 0.9], clamp)} />
          <Terrain size={[900, 700]} at={[0, 0, -150]} color="#2a1d19" fn={hk} />
          <CloudSea t={t} y={-95} />
          <group position={[12, hk(12, -14), -14]}><Enclosure r={7} az={turn * az + (1 - turn) * 1.2} alt={alt} open={open} /></group>
          <group position={[-24, hk(-24, -46), -46]}><Enclosure r={6} az={turn * az + (1 - turn) * -0.8} alt={alt} open={open} /></group>
          <group position={[46, hk(46, -38), -38]}><Enclosure r={5} az={turn * az + (1 - turn) * 2.4} alt={alt} open={open} /></group>
        </Stage>
        <SiteLabel f={g} dur={a} title="MAUNA KEA · HAWAIʻI" sub="4,200 M, ABOVE THE CLOUDS" />
      </AbsoluteFill>
    );
  }
  // Green Bank: the radio dish in its forested valley.
  if (f < b) {
    const g = f - a, t = g / 30, d = b - a;
    const hk = (x: number, z: number) => n2(x, z, 0.6) * 9 + Math.max(0, Math.abs(x) - 180) * 0.35;
    const blink = 0.2 + 0.8 * Math.max(0, Math.sin(t * 3.1)) ** 8;
    return (
      <AbsoluteFill>
        <Stage cam={{ pos: [keys(g, [0, d], [150, 125]), hk(140, 170) + 42, 170], target: [-10, 62, -150], fov: 40 }} bloom={1.0} bloomThreshold={0.7} background="#000">
          <group scale={4}><TwilightSky glowDir={-2.2} /></group>
          <Starfield time={t} brightness={1.4} radius={3000} count={18000} seed={9} />
          <fog attach="fog" args={['#0b1320', 160, 1200]} />
          <hemisphereLight args={['#5f76ad', '#06080a', 0.7]} />
          <directionalLight position={[80, 90, 60]} intensity={1.8} color="#b9ccff" />
          <TargetMark dir={TARGET} o={interpolate(g, [15, 45], [0, 0.9], clamp)} />
          <Terrain size={[1400, 1200]} at={[0, 0, -250]} seg={160} color="#121912" fn={hk} />
          <Forest ground={hk} n={1400} area={[-600, 600, -800, 140]} avoid={[0, -150, 110]} />
          <group position={[0, hk(0, -150), -150]} rotation={[0, keys(g, [0, d], [-0.5, 0.15]), 0]}>
            <Model file="sketchfab/radio_dish.glb" height={148} tweak={dishTweak} />
          </group>
          <pointLight position={[0, hk(0, -150) + 150, -150]} intensity={30 * blink} distance={40} color="#ff2a10" />
        </Stage>
        <SiteLabel f={g} dur={d} title="GREEN BANK · WEST VIRGINIA" sub="100-METRE RADIO DISH" />
      </AbsoluteFill>
    );
  }
  // Cerro Paranal: a laser guide star under the Milky Way.
  const g = f - b, t = g / 30, d = dur - b;
  const hk = (x: number, z: number) => n2(x, z, 0.8) * 1.2 + Math.max(0, -z - 120) * 0.25 * (1 + Math.sin(x * 0.01));
  const laser = interpolate(g, [30, 42], [0, 1], clamp);
  const ld = new THREE.Vector3(...TARGET).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ld);
  const e = new THREE.Euler().setFromQuaternion(q);
  const L = 2600; const top: V3 = [6, hk(6, -20) + 9.5, -20];
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [keys(g, [0, d], [-20, -14]), 3.0, keys(g, [0, d], [42, 35])], target: [6, 20, -22], fov: 50 }} bloom={1.15} bloomThreshold={0.6} background="#000">
        <group scale={4}><TwilightSky glowDir={1.0} /></group>
        <Starfield time={t} brightness={2.0} radius={3000} count={26000} seed={15} />
        <fog attach="fog" args={['#0a0f1c', 200, 2200]} />
        <hemisphereLight args={['#566b9e', '#0a0605', 0.6]} />
        <directionalLight position={[-40, 30, 50]} intensity={1.3} color="#aebfff" />
        <TargetMark dir={TARGET} o={0.9} dist={1400} />
        <Terrain size={[1200, 900]} at={[0, 0, -250]} seg={180} color="#3a2318" fn={hk} />
        <group position={[6, hk(6, -20), -20]}><Enclosure r={8} az={az} alt={alt} open={1} /></group>
        <group position={[-30, hk(-30, -55), -55]}><Enclosure r={7} az={az} alt={alt} open={1} /></group>
        <group position={[44, hk(44, -70), -70]}><Enclosure r={6} az={az} alt={alt} open={1} /></group>
        {/* Sodium laser: a thin yellow-orange beam up to the patch of sky */}
        <group position={top} rotation={e}>
          <mesh position={[0, L / 2, 0]}><cylinderGeometry args={[0.35, 0.18, L, 12, 1, true]} /><meshBasicMaterial color={[2.6, 1.6, 0.25]} toneMapped={false} transparent opacity={0.55 * laser} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
          <mesh position={[0, L / 2, 0]}><cylinderGeometry args={[1.6, 0.6, L, 12, 1, true]} /><meshBasicMaterial color={[1.0, 0.6, 0.1]} toneMapped={false} transparent opacity={0.09 * laser} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
        </group>
      </Stage>
      <SiteLabel f={g} dur={d} title="CERRO PARANAL · CHILE" sub="LASER GUIDE STAR" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- shared: real houses on a street

type HouseSpec = { file: string; h: number; x: number; z: number; rot: number; seed: number; lit?: number };
const buildHouse = (s: HouseSpec, y = 0) => {
  const g = new THREE.Group(); g.position.set(s.x, y, s.z); g.rotation.y = s.rot;
  g.add(prep(s.file, s.h, s.lit ?? 0.55, s.seed)); g.updateMatrixWorld(true);
  return g;
};
/** Highest roof point along the house's depth at local offset `lx` (the ridge), skipping chimney-like spikes. */
const ridgeAt = (g: THREE.Object3D, lx: number, span = 9) => {
  const rc = new THREE.Raycaster(); const pts: THREE.Vector3[] = [];
  for (let lz = -span; lz <= span; lz += 0.2) {
    const w = new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
    rc.set(new THREE.Vector3(w.x, 80, w.z), new THREE.Vector3(0, -1, 0));
    const hit = rc.intersectObject(g, true)[0]; if (hit) pts.push(hit.point.clone());
  }
  pts.sort((a, b) => b.y - a.y);
  return pts[Math.min(pts.length - 1, Math.floor(pts.length * 0.04))] ?? new THREE.Vector3();
};
/** Faces +z by default (the suburban model faces +x). Turn a house to face direction `dir` (radians, 0 = +z). */
const facing = (file: string, dir: number) => dir - (file === 'house_suburban' ? Math.PI / 2 : 0);

// ---------------------------------------------------------------- 3. Coast: the sea comes past the wall and the porch steps

const LAND = 1.0; // street level, flush with the top of the sea wall
const COAST_HOUSES: HouseSpec[] = [
  { file: 'house_american', h: 7.6, x: 13.5, z: -3, rot: facing('house_american', -Math.PI / 2), seed: 71, lit: 0.6 },
  { file: 'house_raised', h: 7.8, x: 13.5, z: -21, rot: facing('house_raised', -Math.PI / 2), seed: 72 },
  { file: 'house_suburban', h: 8.4, x: 14, z: -39, rot: facing('house_suburban', -Math.PI / 2), seed: 73, lit: 0.6 },
  { file: 'house_victorian', h: 9.4, x: 13.5, z: -58, rot: facing('house_victorian', -Math.PI / 2), seed: 74 },
  { file: 'house_american', h: 7.6, x: 13.5, z: -77, rot: facing('house_american', -Math.PI / 2), seed: 75, lit: 0.4 },
];
const CoastHouses: React.FC = () => {
  const objs = useMemo(() => COAST_HOUSES.map((h) => buildHouse(h, LAND)), []);
  return <group>{objs.map((o, i) => <primitive key={i} object={o} />)}</group>;
};
const Lamp: React.FC<{ z: number }> = ({ z }) => {
  const obj = useMemo(() => fitModel('sketchfab/street_lamp.glb', { height: 5.2, tweak: (m) => {
    const mat = m.material as THREE.Material; if (mat.name === 'light') m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, 1.4), toneMapped: false });
  } }), []);
  return (
    <group position={[-3.2, LAND, z]}>
      <primitive object={obj} />
      <pointLight position={[0.6, 4.9, 0]} intensity={18} distance={15} decay={2} color="#ffc27a" />
    </group>
  );
};

export const SceneCoast: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  // Below the wall, over the wall as the narration says "past the sea walls", then up the porch steps.
  const level = interpolate(f, [0, 125, 230, dur], [-0.7, LAND + 0.02, LAND + 0.85, LAND + 1.0], clamp) + Math.sin(t * 1.7) * 0.05;
  const bh: V3 = [-125, 42, -270];
  return (
    <Stage cam={{ pos: [2.2, LAND + 1.55, keys(f, [0, dur], [13, 9])], target: [-3.5, LAND + 2.4, -30], fov: 56 }} bloom={1.05} bloomThreshold={0.68} background="#000">
      <group scale={4}><TwilightSky glowDir={-0.9} /></group>
      <Starfield time={t} brightness={1.1} radius={3000} count={14000} />
      <fog attach="fog" args={['#0b1422', 25, 260]} />
      <hemisphereLight args={['#5a72b0', '#05070a', 0.55]} />
      <directionalLight position={bh} intensity={2.6} color="#ffbf86" />
      <group position={bh}><BlackHole time={t} scale={7} intensity={1.5} /></group>
      {/* Sea wall: concrete face, coping, railing */}
      <mesh position={[-4.1, LAND - 2, -40]}><boxGeometry args={[0.9, 4, 140]} /><meshStandardMaterial color="#5d5f62" roughness={0.95} /></mesh>
      <mesh position={[-4.1, LAND + 0.06, -40]}><boxGeometry args={[1.1, 0.12, 140]} /><meshStandardMaterial color="#77797c" roughness={0.9} /></mesh>
      {Array.from({ length: 48 }, (_, i) => <mesh key={i} position={[-4.3, LAND + 0.55, 12 - i * 3]}><boxGeometry args={[0.06, 1.0, 0.06]} /><meshStandardMaterial color="#2b2e33" metalness={0.6} roughness={0.4} /></mesh>)}
      <mesh position={[-4.3, LAND + 1.05, -40]}><boxGeometry args={[0.07, 0.07, 140]} /><meshStandardMaterial color="#2b2e33" metalness={0.6} roughness={0.4} /></mesh>
      {/* Promenade, street and pavement */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.8, LAND + 0.01, -40]}><planeGeometry args={[3.6, 140]} /><meshStandardMaterial color="#3b3a38" roughness={0.9} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.5, LAND + 0.005, -40]}><planeGeometry args={[7, 140]} /><meshStandardMaterial color="#17181b" roughness={0.7} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.5, LAND + 0.02, -40]}><planeGeometry args={[0.12, 140]} /><meshStandardMaterial color="#8d8a7a" roughness={0.8} /></mesh>
      <mesh position={[8.2, LAND + 0.07, -40]}><boxGeometry args={[2.4, 0.14, 140]} /><meshStandardMaterial color="#4a4a48" roughness={0.9} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20, LAND, -40]}><planeGeometry args={[22, 140]} /><meshStandardMaterial color="#141b12" roughness={1} /></mesh>
      <CoastHouses />
      {[6, -14, -34, -54, -74].map((z) => <Lamp key={z} z={z} />)}
      <Sea t={t} y={level} w={900} d={700} at={[-300, -80]} size={40} sun={bh} sunColor="#ffb878" color="#020a12" distortion={1.1} res={1536} />
    </Stage>
  );
};

// ---------------------------------------------------------------- 4. Rooftops: on every street, people climb onto their roofs and look up

const ROOF_HOUSES: HouseSpec[] = [
  { file: 'house_american', h: 7.6, x: -12, z: -6, rot: facing('house_american', Math.PI / 2), seed: 81, lit: 0.7 },
  { file: 'house_suburban', h: 8.4, x: 13, z: -8, rot: facing('house_suburban', -Math.PI / 2), seed: 82, lit: 0.7 },
  { file: 'house_victorian', h: 9.4, x: -12.5, z: -25, rot: facing('house_victorian', Math.PI / 2), seed: 83 },
  { file: 'house_raised', h: 7.8, x: 13, z: -27, rot: facing('house_raised', -Math.PI / 2), seed: 84 },
  { file: 'house_raised', h: 7.8, x: -12, z: -45, rot: facing('house_raised', Math.PI / 2), seed: 85, lit: 0.6 },
  { file: 'house_american', h: 7.6, x: 13.5, z: -46, rot: facing('house_american', -Math.PI / 2), seed: 86 },
  { file: 'house_suburban', h: 8.4, x: -12.5, z: -64, rot: facing('house_suburban', Math.PI / 2), seed: 87 },
  { file: 'house_victorian', h: 9.4, x: 13, z: -66, rot: facing('house_victorian', -Math.PI / 2), seed: 88, lit: 0.6 },
];
/** Who is on which roof: house index, offset along the ridge, figure, pose. */
const ROOF_PEOPLE: { house: number; lx: number; file: string; h: number; kneel?: boolean; t: number }[] = [
  { house: 1, lx: 0.6, file: 'sketchfab/man_rigged.glb', h: 1.8, t: 3.0 },           // him, at 50: nearest roof on the right
  { house: 0, lx: -1.2, file: 'sketchfab/toon_girl.glb', h: 1.64, kneel: true, t: 1.0 },
  { house: 0, lx: 1.4, file: 'sketchfab/toon_boy.glb', h: 1.3, t: 2.0 },
  { house: 2, lx: 0.5, file: 'sketchfab/toon_boy.glb', h: 1.76, t: 4.0 },
  { house: 3, lx: -1.0, file: 'sketchfab/toon_girl.glb', h: 1.62, kneel: true, t: 0.5 },
  { house: 3, lx: 1.2, file: 'sketchfab/toon_boy.glb', h: 1.74, t: 1.5 },
  { house: 4, lx: 0, file: 'sketchfab/toon_girl.glb', h: 1.66, t: 2.5 },
  { house: 5, lx: -0.8, file: 'sketchfab/toon_boy.glb', h: 1.78, kneel: true, t: 3.5 },
  { house: 6, lx: 0.8, file: 'sketchfab/toon_girl.glb', h: 1.6, t: 0.8 },
  { house: 7, lx: -0.4, file: 'sketchfab/toon_boy.glb', h: 1.75, t: 2.2 },
];

export const SceneRooftops: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const bh: V3 = [2, 46, -95];
  const { houses, people } = useMemo(() => {
    const hs = ROOF_HOUSES.map((h) => buildHouse(h));
    const ps = ROOF_PEOPLE.map((p) => ({ ...p, at: ridgeAt(hs[p.house], p.lx) }));
    return { houses: hs, people: ps };
  }, []);
  // Over his shoulder: him large in the right foreground, the street of roofs beyond, the visitor overhead.
  const me = people[0].at; const dx = keys(f, [0, dur], [0, 1.6]);
  const cam: Cam = { pos: [me.x - 4.6 + dx, me.y + 1.2, me.z + 7.8], target: [me.x - 10 + dx, me.y + 8.5, me.z - 60], fov: 50 };
  const lensDir = new THREE.Vector3(...bh).sub(new THREE.Vector3(...cam.pos)).normalize().toArray() as V3;
  return (
    <Stage cam={cam} bloom={1.0} bloomThreshold={0.65} background="#000">
      <LensStars lens={lensDir} thetaE={0.26} time={t} count={26000} brightness={1.4} />
      <group position={bh}><BlackHole time={t} scale={5.5} intensity={1.3} /></group>
      <fog attach="fog" args={['#0b1422', 30, 160]} />
      <hemisphereLight args={['#4c5f90', '#05070a', 0.5]} />
      <directionalLight position={bh} intensity={1.5} color="#ffc995" />
      <directionalLight position={[20, 10, 30]} intensity={0.6} color="#9fb8ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -40]}><planeGeometry args={[300, 300]} /><meshStandardMaterial color="#10140f" roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -40]}><planeGeometry args={[8, 300]} /><meshStandardMaterial color="#0c0d10" roughness={0.9} /></mesh>
      {houses.map((o, i) => <primitive key={i} object={o} />)}
      {people.map((p, i) => (
        <MocapCharacter key={i} file={p.file} height={p.h} source={p.kneel ? 'mixamo/Kneeling.fbx' : 'mixamo/Standing_Idle.fbx'} time={p.kneel ? 4.6 : p.t} plaster lockXZ
          position={[p.at.x, p.at.y, p.at.z]} rotationY={Math.atan2(bh[0] - p.at.x, bh[2] - p.at.z)} relaxHands={0.3} audit={`roof${i}`}
          lookAt={{ target: bh, weight: 1 }} />
      ))}
    </Stage>
  );
};
