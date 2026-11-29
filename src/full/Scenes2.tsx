import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Stage } from '../scenes/Stage';
import { BlackHole, Starfield, Sun, OrbitRing, Atmosphere } from '../scenes/parts';
import { PhotoEarth, PhotoMoon } from '../scenes/photoPlanets';
import { RockPlanet, NOISE_GLSL } from '../scenes/planets';
import { MocapCharacter } from '../scenes/Mocap';
import { SpaceDust } from './Extras';
import { Model, ContactShadow } from '../scenes/Stargaze';
import { Yard, stage, sideCam, lerp3, ease } from '../film/BoyShots';
import { LensStars, offsetDir } from './Lens';
import { keys } from '../lib/ease';
import { gltf } from '../lib/assets';
import { mulberry32 } from '../lib/random';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const D2R = Math.PI / 180;
type V3 = [number, number, number];

// ---------------------------------------------------------------- Eyepiece (lensing)
export const EyeFrame: React.FC<{ children: React.ReactNode; blur?: number; cx?: number }> = ({ children, blur = 0, cx = 50 }) => {
  const { width, height } = useVideoConfig();
  const D = Math.min(width, height) * 0.9;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ filter: blur > 0.1 ? `blur(${blur}px)` : undefined, WebkitMaskImage: `radial-gradient(circle ${D / 2}px at ${cx}% 50%, #000 93%, transparent 100%)`, maskImage: `radial-gradient(circle ${D / 2}px at ${cx}% 50%, #000 93%, transparent 100%)` }}>
        {children}
      </AbsoluteFill>
      {/* Eyepiece barrel: visible rim with a cool glint so it reads as a telescope view */}
      <div style={{ position: 'absolute', left: `${cx}%`, top: '50%', width: D, height: D, transform: 'translate(-50%,-50%)', borderRadius: '50%', boxShadow: 'inset 0 0 70px 18px rgba(0,0,0,0.9), 0 0 0 3px rgba(140,160,200,0.35), 0 0 24px 4px rgba(90,120,180,0.25)' }} />
    </AbsoluteFill>
  );
};

export const EYE_DIR: V3 = [0, 0, -1];
/** Through the eyepiece. mode 'moved': lens passes a bright star, which shifts and smears.
 *  'ring': the lens sits in view; a ring of stars shimmers round an empty patch.
 *  'line': the lens crosses a dense field; stars brighten one after another along its path. */
export const EyeLens: React.FC<{ dur: number; mode: 'moved' | 'ring' | 'line' }> = ({ dur, mode }) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const jitter = Math.sin(f * 0.9) * 0.0015 + Math.sin(f * 1.7) * 0.001;
  const bright = mode === 'moved' ? [{ dir: offsetDir(EYE_DIR, 0.15, 0.12), size: 9 }] : [];
  const lens = mode === 'moved' ? offsetDir(EYE_DIR, keys(f, [0, dur], [-1.0, 1.1]), 0.1)
    : mode === 'ring' ? offsetDir(EYE_DIR, keys(f, [0, dur], [-0.12, 0.12]), 0.02)
    : offsetDir(EYE_DIR, keys(f, [0, dur], [-2.2, 2.2]), keys(f, [0, dur], [-0.6, 0.5]));
  const thetaE = (mode === 'ring' ? 0.55 : mode === 'moved' ? 0.32 : 0.22) * D2R;
  const blur = mode === 'moved' ? interpolate(f, [0, 35], [10, 0], clamp) : 0;
  return (
    <EyeFrame blur={blur} cx={mode === 'line' ? 38 : 50}>
      <Stage cam={{ pos: [jitter * 8, jitter * 6, 0], target: [jitter * 8, jitter * 6, -10], fov: 5.2 }} bloom={0.7} bloomThreshold={0.5} background="#000">
        <LensStars lens={lens} thetaE={thetaE} time={t} coneDir={EYE_DIR} coneDeg={4.5} count={mode === 'line' ? 9000 : 6000} brightness={4.5} sizeK={2.2} bright={bright} />
      </Stage>
    </EyeFrame>
  );
};

// ---------------------------------------------------------------- Title
export const TitleCard: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [10, 40, dur - 30, dur - 5], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
      <AbsoluteFill style={{ opacity: interpolate(f, [0, 25, dur - 20, dur], [0, 0.9, 0.9, 0], clamp) }}>
        <Stage cam={{ pos: [0, 0, 0], target: [0, 0, -10], fov: 14 }} bloom={0.6} bloomThreshold={0.5} background="#000">
          <LensStars lens={offsetDir(EYE_DIR, interpolate(f, [0, dur], [-0.5, 0.5]), -1.2)} thetaE={interpolate(f, [0, dur], [0.4, 0.75]) * D2R} time={f / 30} coneDir={EYE_DIR} coneDeg={16} count={22000} brightness={2.2} sizeK={1.4} />
        </Stage>
      </AbsoluteFill>
      <div style={{ opacity: o, fontFamily: "'Cinzel', serif", fontWeight: 700, color: '#f0e6d2', fontSize: 120, letterSpacing: 28, textShadow: '0 0 40px rgba(255,190,110,0.35)', transform: `scale(${1 + f * 0.0004})` }}>THE VISITOR</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- Gas giants and rings
const GAS_FRAG = `
uniform vec3 uSun; uniform float uSpin; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform float uBands; uniform float uStorm;
varying vec3 vObj; varying vec3 vNw; varying vec3 vView;
${NOISE_GLSL}
void main(){
  float c = cos(uSpin), s = sin(uSpin); vec3 p = vec3(c*vObj.x + s*vObj.z, vObj.y, -s*vObj.x + c*vObj.z);
  float turb = fbm(p * 3.0, 5) * 0.35;
  float b = sin(p.y * uBands + turb * 6.0 + fbm(vec3(p.y * 8.0, 1.0, 2.0), 3) * 2.0);
  vec3 col = mix(uC1, uC2, smoothstep(-0.6, 0.6, b));
  col = mix(col, uC3, smoothstep(0.55, 0.95, fbm(p * vec3(1.5, 12.0, 1.5) + 3.0, 4) * 0.5 + 0.5) * 0.5);
  // storm
  vec2 sp = vec2(atan(p.z, p.x) - 0.6, p.y + 0.35);
  float storm = smoothstep(0.18, 0.0, length(sp * vec2(1.0, 2.2))) * uStorm;
  col = mix(col, vec3(0.75, 0.35, 0.22), storm);
  vec3 N = normalize(vNw); float ndl = max(dot(N, uSun), 0.0);
  float limb = pow(max(dot(N, normalize(vView)), 0.0), 0.35);
  gl_FragColor = vec4(col * (0.02 + 1.15 * ndl) * limb, 1.0);
  #include <colorspace_fragment>
}`;
const BASIC_VERT = `varying vec3 vObj; varying vec3 vNw; varying vec3 vView;
void main(){ vObj = normalize(position); vNw = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0); vView = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const PALETTES = {
  jupiter: { c1: '#c9a27a', c2: '#efe2c8', c3: '#8a5a3a', bands: 22, storm: 1 },
  saturn: { c1: '#cdb07c', c2: '#efdcb0', c3: '#a88a5c', bands: 30, storm: 0 },
  neptune: { c1: '#3a64d6', c2: '#4a78e4', c3: '#26429e', bands: 9, storm: 0 },
};
export const GasGiant: React.FC<{ radius: number; spin: number; sunDir: V3; kind: keyof typeof PALETTES }> = ({ radius, spin, sunDir, kind }) => {
  const P = PALETTES[kind];
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3() }, uSpin: { value: 0 }, uC1: { value: new THREE.Color(P.c1) }, uC2: { value: new THREE.Color(P.c2) }, uC3: { value: new THREE.Color(P.c3) }, uBands: { value: P.bands }, uStorm: { value: P.storm } },
    vertexShader: BASIC_VERT, fragmentShader: GAS_FRAG,
  }), [kind]);
  mat.uniforms.uSun.value.set(...sunDir).normalize();
  mat.uniforms.uSpin.value = spin;
  return (
    <group>
      <mesh material={mat}><sphereGeometry args={[radius, 160, 112]} /></mesh>
      <Atmosphere radius={radius * 1.03} color={kind === 'neptune' ? '#7fb2ff' : '#ffe0b0'} power={3.5} strength={0.7} />
    </group>
  );
};

/** Particle ring system; `ripple` 0..1 adds travelling vertical waves. */
export const Rings: React.FC<{ inner: number; outer: number; time: number; ripple: number; sunDir: V3 }> = ({ inner, outer, time, ripple, sunDir }) => {
  const { geo, mat } = useMemo(() => {
    const r = mulberry32(3); const N = 140000;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      let rr = inner + Math.pow(r(), 0.9) * (outer - inner);
      const gap = (rr - inner) / (outer - inner); if (gap > 0.62 && gap < 0.67) rr += 0.06 * (outer - inner); // Cassini-like gap
      const a = r() * Math.PI * 2;
      pos.set([Math.cos(a) * rr, (r() - 0.5) * 0.01 * outer, Math.sin(a) * rr], i * 3);
      const k = 0.75 + 0.25 * Math.sin(rr * 9.0) * Math.sin(rr * 2.3);
      col.set([1.0 * k, 0.86 * k, 0.62 * k], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uRip: { value: 0 }, uIn: { value: inner }, uOut: { value: outer } },
      vertexShader: `uniform float uT; uniform float uRip; uniform float uIn; uniform float uOut; varying vec3 vC;
        void main(){ vC = color; vec3 p = position; float rr = length(p.xz); float a = atan(p.z, p.x);
          float w = sin(rr * 2.2 - uT * 2.5 + a) * 0.5 + sin(rr * 5.0 - uT * 4.0) * 0.3;
          p.y += w * uRip * 0.04 * uOut * smoothstep(uIn, uOut, rr);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = 2.2; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vC * 0.9, 0.8); }`,
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    return { geo: g, mat: m };
  }, [inner, outer]);
  mat.uniforms.uT.value = time; mat.uniforms.uRip.value = ripple;
  return <points geometry={geo} material={mat} rotation={[0.47, 0, 0.1]} frustumCulled={false} />;
};

/** Saturn: rings ripple like a pond. */
export const SceneSaturn: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const rip = interpolate(f, [dur * 0.15, dur * 0.7], [0, 1], clamp);
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [-28, -20]), keys(f, [0, dur], [6, 9]), keys(f, [0, dur], [34, 26])], target: [0, 0, 0], fov: 38 }} bloom={0.6} bloomThreshold={0.8}>
      <Starfield time={t} brightness={0.7} />
      <group rotation={[0.47, 0, 0.1]}><GasGiant radius={7} spin={t * 0.2} sunDir={[1, 0.15, 0.4]} kind="saturn" /></group>
      <Rings inner={9} outer={17} time={t} ripple={rip} sunDir={[1, 0.15, 0.4]} />
    </Stage>
  );
};

/** Neptune: its orbit, steady for billions of years, starts to stretch. */
export const SceneNeptune: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const flex = interpolate(f, [dur * 0.25, dur], [0, 1], clamp);
  const R = 60;
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [18, 12]), 5, keys(f, [0, dur], [16, 12])], target: [0, 0, -2], fov: 40 }} bloom={0.6} bloomThreshold={0.8}>
      <Starfield time={t} brightness={0.8} />
      <GasGiant radius={4} spin={t * 0.25} sunDir={[0, 0, 1]} kind="neptune" />
      {/* its orbit line, curving away; flexes as the visitor pulls */}
      <group position={[-R, 0, 0]} scale={[1 + flex * 0.18, 1, 1 - flex * 0.12]} rotation={[0, flex * 0.06 * Math.sin(t), 0]}>
        <OrbitRing radius={R} opacity={0.6} thickness={0.06} />
      </group>
    </Stage>
  );
};

// ---------------------------------------------------------------- Orbit diagrams (top-down)
const Ellipse: React.FC<{ a: number; e: number; rot: number; opacity?: number; color?: string; thickness?: number }> = ({ a, e, rot, opacity = 0.55, color = '#7fd8ff', thickness = 0.08 }) => {
  const b = a * Math.sqrt(1 - e * e), c = a * e;
  return (
    <group rotation={[0, rot, 0]}>
      <group position={[-c, 0, 0]} scale={[a, 1, b]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1, thickness / a, 6, 256]} />
          <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(2.2)} toneMapped={false} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};
const onEllipse = (a: number, e: number, rot: number, ang: number): V3 => {
  const b = a * Math.sqrt(1 - e * e), c = a * e;
  const x = Math.cos(ang) * a - c, z = Math.sin(ang) * b;
  return [x * Math.cos(rot) + z * Math.sin(rot), 0, -x * Math.sin(rot) + z * Math.cos(rot)];
};

/** A line of points draws itself in from the dark and keeps going, through the orbits. */
export const ScenePath: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const p = interpolate(f, [10, dur * 0.8], [0, 1], clamp);
  const orbits = [10, 15, 21, 30, 50, 70];
  return (
    <Stage cam={{ pos: [0, keys(f, [0, dur], [150, 125]), keys(f, [0, dur], [60, 40])], target: [0, 0, 0], fov: 40 }} bloom={0.9} bloomThreshold={0.6}>
      <Starfield time={t} brightness={0.5} />
      <Sun time={t} radius={4} />
      {orbits.map((r) => <Ellipse key={r} a={r} e={0} rot={0} opacity={0.35} />)}
      {Array.from({ length: 80 }).map((_, i) => {
        const q = i / 79; if (q > p) return null;
        const x = -130 + q * 260, z = -90 + q * 120;
        return (<mesh key={i} position={[x, 0, z]}><sphereGeometry args={[0.5, 8, 6]} /><meshBasicMaterial color={[3, 1.3, 0.6]} toneMapped={false} /></mesh>);
      })}
    </Stage>
  );
};

/** Jupiter dragged off course; the asteroid belt comes apart. */
export const SceneJupiter: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const k = interpolate(f, [dur * 0.15, dur * 0.9], [0, 1], clamp);
  const belt = useMemo(() => {
    const r = mulberry32(8); const N = 7000; const a = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) a.set([27 + r() * 8, r() * Math.PI * 2, (r() - 0.5) * 2, r()], i * 4);
    return a;
  }, []);
  const geo = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(belt.length / 4 * 3), 3)), [belt]);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < belt.length / 4; i++) {
    const r0 = belt[i * 4], a0 = belt[i * 4 + 1] + t * 0.08, s = belt[i * 4 + 2], q = belt[i * 4 + 3];
    const rr = r0 + s * k * 22 * q, a = a0 + s * k * 0.6;
    pos.setXYZ(i, Math.cos(a) * rr, s * k * 3 * q, Math.sin(a) * rr);
  }
  pos.needsUpdate = true;
  const jA = 48, jE = k * 0.22, jRot = k * 0.5;
  const jp = onEllipse(jA, jE, jRot, t * 0.12 + 1.0);
  const bh: V3 = [keys(f, [0, dur], [-120, 10]), 0, keys(f, [0, dur], [-40, -20])];
  return (
    <Stage cam={{ pos: [0, 130, 70], target: [0, 0, 0], fov: 42 }} bloom={0.8} bloomThreshold={0.6}>
      <Starfield time={t} brightness={0.5} />
      <Sun time={t} radius={3.5} />
      {[10, 15, 21].map((r) => <Ellipse key={r} a={r} e={0} rot={0} opacity={0.25} />)}
      <points geometry={geo} frustumCulled={false}><pointsMaterial size={0.45} color="#b8a48a" /></points>
      <Ellipse a={jA} e={jE} rot={jRot} />
      <group position={jp}><GasGiant radius={2.6} spin={t * 0.5} sunDir={[-jp[0], 0, -jp[2]]} kind="jupiter" /></group>
      <group position={bh}><BlackHole time={t} scale={2.2} intensity={0.9} /></group>
    </Stage>
  );
};

/** The Moon is yanked one way, then the other, and hangs on. */
export const SceneMoonOrbit: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const w = interpolate(f, [0, dur * 0.4, dur * 0.75, dur], [0, 1, 0.6, 0.3], clamp);
  const e = 0.25 * w * (0.6 + 0.4 * Math.sin(t * 1.6)), rot = 0.5 * w * Math.sin(t * 0.9);
  const mp = onEllipse(26, e, rot, t * 0.5);
  return (
    <Stage cam={{ pos: [0, 70, 34], target: [0, 0, 0], fov: 40 }} bloom={0.7} bloomThreshold={0.7}>
      <Starfield time={t} brightness={0.6} />
      <PhotoEarth radius={5} spin={t * 0.3} sunDir={[1, 0.3, 0.2]} />
      <Ellipse a={26} e={e} rot={rot} />
      <group position={mp}><PhotoMoon radius={1.6} spin={0} sunDir={[1, 0.3, 0.2]} /></group>
      <group position={[-70, 10, -60]}><BlackHole time={t} scale={4} intensity={1} /></group>
    </Stage>
  );
};

/** Earth's near-circular orbit is pulled into an oval (and stays one). */
export const SceneEarthOrbit: React.FC<{ dur: number; after?: boolean }> = ({ dur, after }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const e = after ? 0.3 : interpolate(f, [dur * 0.2, dur * 0.9], [0.017, 0.3], clamp);
  const ang = t * (after ? 0.9 : 0.35) + 2.0;
  const ep = onEllipse(40, e, 0.4, ang);
  return (
    <Stage cam={{ pos: [0, 95, 55], target: [0, 0, 0], fov: 40 }} bloom={0.8} bloomThreshold={0.6}>
      <Starfield time={t} brightness={0.5} />
      <Sun time={t} radius={5} />
      {!after && <Ellipse a={40} e={0.017} rot={0.4} opacity={0.18} color="#ffffff" thickness={0.05} />}
      <Ellipse a={40} e={e} rot={0.4} />
      <group position={ep}><PhotoEarth radius={2.2} spin={t * 2} sunDir={[-ep[0], 0, -ep[2]]} /></group>
    </Stage>
  );
};

// ---------------------------------------------------------------- Comet cloud
let dotTex: THREE.Texture | null = null;
const dot = () => {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32); dotTex = new THREE.CanvasTexture(c); return dotTex;
};
/** Far beyond Neptune: the visitor ploughs through the comet cloud; comets fall in and light a disk. */
const COMET_VERT = `attribute float aSize; attribute float aB; varying float vB;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * 320.0 / max(-mv.z, 1.0); vB = aB; }`;
const COMET_FRAG = `varying float vB; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a *= a;
  gl_FragColor = vec4(vec3(0.80, 0.91, 1.0) * a * vB, a); }`;
export const SceneComets: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const A = new THREE.Vector3(-70, 0, 10), B = new THREE.Vector3(50, 0, -10);
  const s = f / dur;
  const bh = A.clone().lerp(B, s);
  const sim = useMemo(() => {
    const r = mulberry32(13); const N = 9000;
    const p0 = new Float32Array(N * 3), info = new Float32Array(N * 4);
    const size = new Float32Array(N), bright = new Float32Array(N);
    const AB = B.clone().sub(A); const L2 = AB.lengthSq();
    for (let i = 0; i < N; i++) {
      const g = () => (r() + r() + r() - 1.5) / 1.5; // soft gaussian
      const p = new THREE.Vector3(-115 + r() * 215, g() * 14, g() * 40);
      p0.set(p.toArray(), i * 3);
      const sc = THREE.MathUtils.clamp(p.clone().sub(A).dot(AB) / L2, 0, 1);
      const dmin = p.distanceTo(A.clone().addScaledVector(AB, sc));
      info.set([sc, dmin, r(), r() * Math.PI * 2], i * 4);
      size[i] = 0.5 + Math.pow(r(), 3) * 1.3; bright[i] = 0.55 + r() * 0.75;
    }
    const pts = new THREE.BufferGeometry();
    pts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    pts.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    pts.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(N), 1));
    const trails = new THREE.BufferGeometry();
    trails.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    trails.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    const mat = new THREE.ShaderMaterial({ vertexShader: COMET_VERT, fragmentShader: COMET_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    return { N, p0, info, bright, pts, trails, mat };
  }, []);
  const { N, p0, info, bright, pts, trails } = sim;
  const P = pts.getAttribute('position') as THREE.BufferAttribute, Bv = pts.getAttribute('aB') as THREE.BufferAttribute;
  const TP = trails.getAttribute('position') as THREE.BufferAttribute, TC = trails.getAttribute('color') as THREE.BufferAttribute;
  const p = new THREE.Vector3(), c = new THREE.Vector3(), off = new THREE.Vector3(), q = new THREE.Vector3();
  const sm = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // Position of comet i at path parameter u (the visitor at A + u(B-A)).
  const at = (i: number, u: number, out: THREE.Vector3) => {
    out.set(p0[i * 3], p0[i * 3 + 1], p0[i * 3 + 2]);
    const sc = info[i * 4], dmin = info[i * 4 + 1], cap = 7 + info[i * 4 + 2] * 9;
    if (dmin < cap) {
      const e = sm((u - (sc - 0.1)) / 0.22);
      if (e <= 0) return 0;
      const hole = A.clone().lerp(B, u);
      off.copy(out).sub(A.clone().lerp(B, sc)).multiplyScalar(1 - e).applyAxisAngle(new THREE.Vector3(0, 1, 0), e * 3.2 + info[i * 4 + 3] * 0.0);
      out.copy(hole).add(off);
      return e;
    }
    if (dmin < 40) {
      const e = sm((u - (sc - 0.05)) / 0.2) * (40 - dmin) / 40 * 0.45;
      c.copy(A).lerp(B, sc).sub(out); out.addScaledVector(c, e);
    }
    return 0;
  };
  for (let i = 0; i < N; i++) {
    const e = at(i, s, p);
    const gone = e > 0.96;
    P.setXYZ(i, p.x, p.y, p.z);
    Bv.setX(i, gone ? 0 : bright[i] * (1 + e * 0.8));
    if (e > 0.02 && !gone) {
      at(i, Math.max(0, s - 0.012), q);
      TP.setXYZ(i * 2, p.x, p.y, p.z); TP.setXYZ(i * 2 + 1, q.x, q.y, q.z);
      const k = 0.45 * Math.min(1, e * 3);
      TC.setXYZ(i * 2, 0.85 * k, 0.93 * k, 1.0 * k); TC.setXYZ(i * 2 + 1, 0, 0, 0);
    } else { TP.setXYZ(i * 2, 0, 0, 0); TP.setXYZ(i * 2 + 1, 0, 0, 0); TC.setXYZ(i * 2, 0, 0, 0); TC.setXYZ(i * 2 + 1, 0, 0, 0); }
  }
  P.needsUpdate = true; Bv.needsUpdate = true; TP.needsUpdate = true; TC.needsUpdate = true;
  const glow = interpolate(f, [dur * 0.3, dur * 0.85], [0.15, 1.1], clamp);
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [-40, 20]), 18, 95], target: [bh.x * 0.6, 0, 0], fov: 44 }} bloom={1.0} bloomThreshold={0.5}>
      <Starfield time={t} brightness={0.35} />
      <points geometry={pts} material={sim.mat} frustumCulled={false} />
      <lineSegments geometry={trails} frustumCulled={false}><lineBasicMaterial vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></lineSegments>
      <group position={bh.toArray() as V3}><BlackHole time={t} scale={2.4} intensity={glow} /></group>
    </Stage>
  );
};

// ---------------------------------------------------------------- Spaghettification
const Astronaut: React.FC<{ time: number }> = ({ time }) => {
  const src = gltf('sketchfab/astronaut.glb');
  const { obj, mixer } = useMemo(() => {
    const o = SkeletonUtils.clone(src.scene);
    o.traverse((m) => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).frustumCulled = false; });
    // Precise box accounts for skinning (raw geometry reads 100x too big on this rig).
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o, true);
    if (box.isEmpty() || !isFinite(box.max.y)) box.set(new THREE.Vector3(-1.7, 0, -0.5), new THREE.Vector3(1.7, 3.1, 0.4));
    const s = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group(); o.position.sub(c); const inner = new THREE.Group(); inner.add(o); inner.scale.setScalar(1.8 / s.y); wrap.add(inner);
    const mx = new THREE.AnimationMixer(o); if (src.animations[0] && !(globalThis as any).__noAnim) mx.clipAction(src.animations[0]).play();
    return { obj: wrap, mixer: mx };
  }, [src]);
  if (!(globalThis as any).__noAnim) mixer.setTime(time % (src.animations[0]?.duration || 1));
  return <primitive object={obj} />;
};
export const SceneSpaghetti: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const k = interpolate(f, [dur * 0.25, dur * 0.95], [0, 1], clamp);
  const stretch = 1 + k * k * 6, squeeze = 1 / Math.sqrt(stretch);
  const x = keys(f, [0, dur], [6, 2.6]);
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [9, 6]), 1.5, 9], target: [2.5, 0, 0], fov: 40 }} bloom={1.1} bloomThreshold={0.6}>
      <Starfield time={t} brightness={0.8} />
      <SpaceDust t={t} spread={10} />
      <hemisphereLight args={['#ffd2a0', '#202030', 0.6]} />
      <directionalLight position={[-6, 2, 2]} intensity={2.5} color="#ffb070" />
      <group position={[-4, 0, -2]}><BlackHole time={t} scale={1.2} intensity={1.2} /></group>
      {/* stretched along the line toward the hole (x axis), squeezed across it */}
      <group position={[x, 0, 0]} scale={[stretch, squeeze, squeeze]} rotation={[0, 0, 0]}>
        {/* feet toward the hole (at -x): the pull on the feet is the strongest */}
        <group rotation={[0, 0, -Math.PI / 2]}><Astronaut time={t} /></group>
      </group>
    </Stage>
  );
};

// ---------------------------------------------------------------- Earth from orbit at night / pull-back / with the visitor
export const SceneEarthNight: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [-10, -6]), 7, keys(f, [0, dur], [34, 30])], target: [2, 2, 0], fov: 32 }} bloom={0.7} bloomThreshold={0.6}>
      <Starfield time={t} brightness={0.7} />
      <PhotoEarth radius={16} spin={t * 0.02 + 4.3} sunDir={[0.2, 0.1, -1]} />
    </Stage>
  );
};
export const SceneEarthVisitor: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [-30, -18]), 10, keys(f, [0, dur], [80, 70])], target: [10, 4, 0], fov: 34 }} bloom={0.9} bloomThreshold={0.6}>
      <Starfield time={t} brightness={0.6} />
      <PhotoEarth radius={16} spin={t * 0.02 + 3.6} sunDir={[1, 0.15, 0.3]} />
      <group position={[52, 14, -18]}><PhotoMoon radius={4.3} spin={4.2} sunDir={[1, 0.15, 0.3]} /></group>
      <group position={[160, 50, -260]}><BlackHole time={t} scale={9} intensity={1.3} /></group>
    </Stage>
  );
};
export const ScenePullBack: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const d = Math.exp(keys(f, [0, dur], [Math.log(30), Math.log(2600)]));
  return (
    <Stage cam={{ pos: [0, d * 0.15, d], target: [0, 0, 0], fov: 32 }} bloom={0.6} bloomThreshold={0.7}>
      <Starfield time={t} brightness={0.8} />
      <PhotoEarth radius={10} spin={t * 0.02 + 4.6} sunDir={[1, 0.1, 0.2]} />
    </Stage>
  );
};
export const SceneRecede: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const z = Math.exp(keys(f, [0, dur], [Math.log(14), Math.log(300)]));
  return (
    <Stage cam={{ pos: [0, 0.6, 0], target: [0, 0, -10], fov: 30 }} bloom={1.2} bloomThreshold={0.5}>
      <Starfield time={t} brightness={0.8} />
      <group position={[0, 0, -z]}><BlackHole time={t} scale={1.6} intensity={1.2} /></group>
    </Stage>
  );
};

// ---------------------------------------------------------------- Crust cutaway
export const SceneCrust: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const slip = interpolate(f, [dur * 0.25, dur * 0.4], [0, 0.6], clamp) + Math.sin(t * 14) * interpolate(f, [dur * 0.25, dur * 0.4, dur * 0.5], [0, 0.04, 0], clamp);
  const lava = interpolate(f, [dur * 0.45, dur * 0.85], [0.2, 2.2], clamp);
  const layers = [['#3c4a2a', 0.6], ['#7a6045', 1.4], ['#9b7b55', 1.8], ['#6f5a48', 2.2], ['#4e4038', 2.6], ['#3a302b', 3.0]] as const;
  let y = 0;
  const strata = layers.map(([c, h]) => { const top = y; y -= h; return { c, h, cy: top - h / 2 }; });
  return (
    <Stage cam={{ pos: [keys(f, [0, dur], [16, 13]), 2.5, keys(f, [0, dur], [26, 20])], target: [0, -3, 0], fov: 40 }} bloom={1.0} bloomThreshold={0.7} background="#05060b">
      <hemisphereLight args={['#8090c0', '#201810', 0.6]} />
      <directionalLight position={[10, 12, 14]} intensity={1.6} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 6.05, side > 0 ? -slip : 0, 0]}>
          {strata.map((s, i) => (
            <mesh key={i} position={[0, s.cy, 0]}>
              <boxGeometry args={[12, s.h, 8]} />
              <meshStandardMaterial color={s.c} roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
      {/* magma chamber and conduit */}
      <mesh position={[-4, -9.5, 0]} scale={[3, 1.4, 2.5]}><sphereGeometry args={[1, 32, 20]} /><meshBasicMaterial color={[2.2 * lava, 0.6 * lava, 0.1]} toneMapped={false} /></mesh>
      <mesh position={[-4, -4, 4.05]}><planeGeometry args={[0.5, 10]} /><meshBasicMaterial color={[1.8 * lava, 0.5 * lava, 0.1]} toneMapped={false} /></mesh>
      {/* volcano cone with glowing crater */}
      <mesh position={[-4, 1.5, 0]}><coneGeometry args={[3.2, 3, 48, 1, true]} /><meshStandardMaterial color="#5a4a40" roughness={1} side={THREE.DoubleSide} /></mesh>
      <mesh position={[-4, 3.05, 0]} scale={[1, 0.25, 1]}><sphereGeometry args={[0.55 + 0.25 * lava, 24, 16]} /><meshBasicMaterial color={[2.4, 0.7, 0.15]} transparent opacity={Math.min(1, lava * 0.4)} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
      <mesh position={[-4, 2.95, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.45, 32]} /><meshBasicMaterial color={[2.5 * lava, 0.8 * lava, 0.2]} toneMapped={false} /></mesh>
      <pointLight position={[-4, 4, 0]} intensity={30 * lava} distance={14} color="#ff7a30" />
      <Starfield time={t} brightness={0.4} />
    </Stage>
  );
};

// ---------------------------------------------------------------- Back yard variants
/** A new point of light that doesn't twinkle; the boy looks right at it. */
const NEW = stage(Math.PI - 0.75, 0.5, 1.55); // he's an adult now: taller, and a larger telescope
export const ShotNewLight: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const pt = NEW.sky;
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: sideCam(NEW, 1, 4.2, 3.2, 0.7), target: [pt[0] * 0.09, 3.2, pt[2] * 0.09], fov: 46 }} bloom={0.8} bloomThreshold={0.9} background="#000">
        <Yard f={f}>
          <MocapCharacter file="sketchfab/man_rigged.glb" height={1.8} source="mixamo/Standing_Idle.fbx" time={1} anchor={1} plaster lockXZ rotationY={NEW.yaw} relaxHands={0.3} lookAt={{ target: pt, weight: 1 }} audit="newLight" />
          <ContactShadow size={0.9} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={NEW.teleH} position={NEW.telePos} rotationY={NEW.teleYaw} />
          <mesh position={pt}><sphereGeometry args={[0.18, 16, 12]} /><meshBasicMaterial color={[4, 3.6, 3.0]} toneMapped={false} /></mesh>
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};

/** Comets streaking over the yard, night after night. */
export const ShotYardComets: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 256, 0); grd.addColorStop(0, 'rgba(160,210,255,0)'); grd.addColorStop(0.85, 'rgba(200,230,255,0.7)'); grd.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = grd; g.fillRect(0, 6, 256, 4); return new THREE.CanvasTexture(c);
  }, []);
  const comets = useMemo(() => { const r = mulberry32(21); return Array.from({ length: 9 }, (_, i) => ({ start: i * (dur / 10) + r() * 10, x: -30 + r() * 40, y: 14 + r() * 14, ang: -0.25 - r() * 0.35, len: 6 + r() * 6 })); }, [dur]);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [0, 0.8, 6], target: [0, 6, -20], fov: 50 }} bloom={0.9} bloomThreshold={0.7} background="#000">
        <Yard f={f}>
          {comets.map((c, i) => {
            const p = (f - c.start) / 40; if (p < 0 || p > 1) return null;
            return (
              <mesh key={i} position={[c.x + p * 26, c.y + p * 26 * Math.tan(c.ang), -40]} rotation={[0, 0, c.ang]}>
                <planeGeometry args={[c.len, 0.18]} />
                <meshBasicMaterial map={tex} transparent opacity={Math.sin(p * Math.PI)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} color={[2, 2, 2]} />
              </mesh>
            );
          })}
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};

/** The Moon rising over the houses. */
export const ShotMoonrise: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const y = keys(f, [0, dur], [16, 34]);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [6, 1.4, 10], target: [9, 6.5, -40], fov: 32 }} bloom={0.9} bloomThreshold={0.8} background="#000">
        <Yard f={f}>
          {/* Rises over the purple house's roof, right of the big tree */}
          <group position={[66, y, -150]}><PhotoMoon radius={5.2} spin={4.2} sunDir={[0.3, 0.2, 1]} /></group>
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};

/** From the yard, looking up: the whole sky bends around the visitor. */
export const ShotSkyBends: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = f / 30;
  const thE = interpolate(f, [0, dur * 0.8], [6, 26], clamp) * D2R;
  const lens: V3 = [0.15, 1, -0.35];
  const roll = keys(f, [0, dur], [0, 0.35]);
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [0, 1.5, 0], target: [0.3, 12, -6], fov: 70, roll }} bloom={1.0} bloomThreshold={0.6} background="#000">
        <Yard f={f} noStars>
          <LensStars lens={lens} thetaE={thE} time={t} coneDir={lens} coneDeg={70} count={50000} brightness={3.2} sizeK={1.6} />
          <group position={new THREE.Vector3(...lens).normalize().multiplyScalar(300).toArray() as V3}>
            <BlackHole time={t} scale={interpolate(f, [0, dur], [6, 14])} intensity={0.5} lens={false} />
          </group>
        </Yard>
      </Stage>
    </AbsoluteFill>
  );
};

export const AstroDebug: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Stage cam={{ pos: [0, 0.5, 5], target: [0, 0, 0], fov: 40 }} bloom={0} background="#556">
      <hemisphereLight args={['#fff', '#444', 1.5]} />
      <directionalLight position={[2, 3, 4]} intensity={2} />
      <Astronaut time={f / 30} />
      <mesh position={[1.2, 0, 0]}><boxGeometry args={[0.2, 1.8, 0.2]} /><meshStandardMaterial color="red" /></mesh>
    </Stage>
  );
};
