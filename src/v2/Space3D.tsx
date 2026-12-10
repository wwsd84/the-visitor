import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage, Cam } from '../scenes/Stage';
import { PhotoEarth, PhotoMoon } from '../scenes/photoPlanets';
import { useAssetsReady } from '../lib/assets';
import { usePHModel, useTexFile, fitModel, usePHTex, usePHHdri, tiled, fitBase } from '../lib/ph';
import { MocapCharacter } from '../scenes/Mocap';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';
import { SkyPhoto, Billboards, softTex, Env } from './Fx';
import { cueIn } from './Diagrams';

/**
 * The space diagrams as real 3D scenes (not to scale): the Sun and its glare, the photoreal Earth and Moon,
 * a photoscanned rock on its path, labels pinned to the 3D positions.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const ramp = (f: number, a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));
type V3 = [number, number, number];
const RED = '#ff5a3c', BLUE = '#7fb0ff', WHITE = '#eef1f4';

/** Project a world point to screen pixels for a camera like Stage's. */
const project = (cam: Cam, p: V3, w = 1920, h = 1080) => {
  const c = new THREE.PerspectiveCamera(cam.fov ?? 40, w / h, 0.1, 100000);
  c.position.set(...cam.pos); c.lookAt(...cam.target); c.updateMatrixWorld(); c.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(c); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, front: v.z < 1 };
};
const Label: React.FC<{ cam: Cam; at: V3; text: string; sub?: string; color?: string; o?: number; dx?: number; dy?: number; align?: 'left' | 'center' | 'right' }> = ({ cam, at, text, sub, color = WHITE, o = 1, dx = 0, dy = 0, align = 'center' }) => {
  const s = project(cam, at); if (!s.front || o <= 0) return null;
  const tx = align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0';
  return (
    <div style={{ position: 'absolute', left: s.x + dx, top: s.y + dy, transform: `translate(${tx}, -50%)`, textAlign: align, opacity: o, whiteSpace: 'nowrap', textShadow: '0 2px 12px rgba(0,0,0,0.95)', background: 'rgba(4,6,10,0.62)', padding: '6px 14px 8px' }}>
      <div style={{ fontFamily: OSW, fontSize: 34, letterSpacing: 5, color }}>{text}</div>
      {sub && <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 2, color: '#aeb6c2', marginTop: 4 }}>{sub}</div>}
    </div>
  );
};

/** The Sun: a limb-darkened, granulated disc with layered glow. */
// an alpha mask for the SDO photo: opaque inside the disc (radius 0.475 of the frame), a 1 % feathered edge
let _disc: THREE.Texture | null = null;
const discMask = () => {
  if (_disc) return _disc;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256); gr.addColorStop(0, '#fff'); gr.addColorStop(0.94, '#fff'); gr.addColorStop(0.962, '#000'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512); _disc = new THREE.CanvasTexture(c); return _disc;
};
let _corona: THREE.CanvasTexture | null = null;
const coronaMask = () => {
  if (_corona) return _corona;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256); gr.addColorStop(0, '#fff'); gr.addColorStop(0.8, '#fff'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512); _corona = new THREE.CanvasTexture(c); return _corona;
};
const SunBody: React.FC<{ at: V3; r: number; f: number; photo?: THREE.Texture }> = ({ at, r, f, photo }) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uT; varying vec3 vN; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float mu = clamp(dot(normalize(vN), vec3(0.0,0.0,1.0)), 0.0, 1.0);
        float limb = 0.35 + 0.65 * pow(mu, 0.45);
        float g = n(vP * 9.0 + uT * 0.15) * 0.6 + n(vP * 23.0 - uT * 0.2) * 0.4;
        vec3 c = mix(vec3(1.0, 0.55, 0.18), vec3(1.0, 0.92, 0.72), limb) * (0.85 + 0.3 * g);
        gl_FragColor = vec4(c * 1.15 * limb, 1.0);
      }`,
  }), []);
  mat.uniforms.uT.value = f / 30;
  // over a photographed disc the innermost glow stays faint: at full strength it washed the real surface out to a ball
  const glow = [{ s: 3.2, a: photo ? 0.2 : 0.55, c: [1.6, 1.1, 0.6] }, { s: 7, a: 0.28, c: [1.2, 0.7, 0.35] }, { s: 14, a: 0.12, c: [1.0, 0.55, 0.25] }];
  return (
    <group>
      {photo ? (
        // round 5: the real Sun in extreme ultraviolet (SDO/AIA 171 Å, the disc is 0.8 of the photo, its corona around it);
        // the visible-light HMI disc read as a flat orange placeholder. Before that: the real SDO/HMI disc, masked to its round edge (the square photo's black surround and caption hid the stars
        // behind it), at a gain where its limb darkening and sunspots survive instead of clipping to a flat disc
        <sprite position={at} scale={[r * 2.5, r * 2.5, 1]}><spriteMaterial map={photo} alphaMap={coronaMask()} transparent color={new THREE.Color(1.25, 1.15, 1.05)} toneMapped={false} depthWrite={false} /></sprite>
      ) : <mesh position={at} material={mat}><sphereGeometry args={[r, 64, 48]} /></mesh>}
      <Billboards puffs={glow.map((g) => ({ p: new THREE.Vector3(...at), size: r * g.s, c: g.c as [number, number, number], a: g.a }))} max={3} map={softTex()} additive toneMapped={false} />
    </group>
  );
};

/** A soft volumetric cone from `apex` along `dir` (fades with distance, to nothing at its far end: an open rim at 10 % showed as a hard ellipse). */
const Cone: React.FC<{ apex: V3; dir: V3; len: number; angle: number; color: string; o: number }> = ({ apex, dir, len, angle, color, o }) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uO: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uO; varying vec2 vUv; void main(){ float along = vUv.y; gl_FragColor = vec4(uC * uO * (0.1 + 0.9 * along * along) * smoothstep(0.0, 0.45, along) * 0.11, 1.0); }',
  }), [color]);
  mat.uniforms.uO.value = o;
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...dir).normalize()), [dir]);
  const mid = new THREE.Vector3(...apex).addScaledVector(new THREE.Vector3(...dir).normalize(), len / 2);
  if (o <= 0) return null;
  return <mesh position={mid} quaternion={q} material={mat}><coneGeometry args={[Math.tan(angle) * len, len, 64, 1, true]} /></mesh>;
};

const PathLine: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; color: string; o: number }> = ({ a, b, color, o }) => {
  const line = useMemo(() => new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color, dashSize: 0.18, gapSize: 0.12, transparent: true, toneMapped: false })), [color]);
  line.geometry.setFromPoints([a, b]); line.computeLineDistances(); (line.material as THREE.LineDashedMaterial).opacity = o;
  return <primitive object={line} />;
};

// ---------------------------------------------------------------- the blind spot: Sun, glare, Earth, the rock out of the glare
export const ShotBlindSun3D: React.FC<{ dur: number; fiction?: boolean }> = ({ dur, fiction = false }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const rockG = usePHModel('moon_rock_02'); const mw = useTexFile('assets/milky_way.jpg'); const sdo = useTexFile('assets/archive/use/sdo_aia171.jpg');
  const rock = useMemo(() => fitModel(rockG, 0.16), [rockG]);
  const SUN: V3 = [-14, 0, 0], EARTH: V3 = [3.8, 0, 0];
  const coneO = fiction ? ramp(f, 0, 20) : ramp(f, cueIn('blindSun', "can't look", 120) - 10, cueIn('blindSun', "can't look", 120) + 20);
  const path = ramp(f, fiction ? 10 : 20, fiction ? 100 : 120);
  const A = new THREE.Vector3(-7.5, 1.1, 0.6), B = new THREE.Vector3(3.05, 0.1, 0.05); const P = A.clone().lerp(B, path);
  const cam: Cam = { pos: [interpolate(f, [0, dur], [-1.5, -0.5]), 4.2, interpolate(f, [0, dur], [15.5, 14.2])], target: [-3.2, -0.3, 0], fov: 42 };
  if (!ready || !rock || !mw || !sdo) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={1.3} bloomThreshold={0.7} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={0.18} rotation={[0.3, 0.8, 0]} />
        <SunBody at={SUN} r={2.2} f={f} photo={sdo} />
        <group position={EARTH}><PhotoEarth radius={0.7} spin={f * 0.002} tilt={0.41} sunDir={[-1, 0, 0]} /></group>
        {/* where telescopes can look (night side) and where they can't (toward the Sun) */}
        <Cone apex={EARTH} dir={[1, 0, 0]} len={6} angle={0.75} color="#5d8cff" o={ramp(f, 0, 30) * 0.75} />
        <Cone apex={EARTH} dir={[-1, 0, 0]} len={17} angle={0.26} color="#ff5a3c" o={coneO} />
        {path > 0 && <PathLine a={A} b={P} color="#ffb24a" o={1} />}
        {path > 0 && <primitive object={rock} position={P} rotation={[f * 0.02, f * 0.013, 0]} />}
        <ambientLight intensity={0.02} />
        <directionalLight position={[-20, 0, 0]} intensity={3.2} color="#fff1dc" />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <Label cam={cam} at={[SUN[0], SUN[1] - 3.2, 0]} text="THE SUN" color="#ffe2a8" />
        <Label cam={cam} at={[EARTH[0] + 0.0, EARTH[1] - 1.3, 0]} text="EARTH" />
        <Label cam={cam} at={[-4, -1.6, 0]} text="TOO BRIGHT · CAN'T SEE HERE" color={RED} o={coneO} />
        <Label cam={cam} at={[EARTH[0], 1.75, 0]} text="NIGHT SKY · WHERE WE LOOK" color={BLUE} o={ramp(f, 0, 30)} />
        <Label cam={cam} at={[A.x, A.y + 0.7, A.z]} text={fiction ? 'THE ROCK (FICTION)' : 'CHELYABINSK, 2013'} color={AMBER} o={ramp(f, 30, 50)} align="left" />
        <div style={{ position: 'absolute', right: 110, bottom: 90, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: '#6f7784' }}>NOT TO SCALE</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2019 OK: inside the Moon's orbit
const planeTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
    const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    r.addColorStop(0, 'rgba(120,150,200,0.06)'); r.addColorStop(0.6, 'rgba(90,120,170,0.025)'); r.addColorStop(0.97, 'rgba(110,140,190,0.05)'); r.addColorStop(1, 'rgba(110,140,190,0)');
    g.fillStyle = r; g.fillRect(0, 0, 512, 512);
    // range rings every 100,000 km (the orbit is 384,000)
    g.strokeStyle = 'rgba(150,170,210,0.07)'; g.lineWidth = 1.5;
    for (const k of [100, 200, 300]) { g.beginPath(); g.arc(256, 256, 256 * k / 384, 0, Math.PI * 2); g.stroke(); }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();
export const ShotEarthMoon3D: React.FC<{ dur: number; miss?: boolean }> = ({ dur, miss = false }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const rockG = usePHModel('moon_rock_06'); const mw = useTexFile('assets/milky_way.jpg');
  const rock = useMemo(() => fitModel(rockG, 0.09), [rockG]);
  // the geometry is laid out as it was: the pass in the Moon's orbital plane, a fifth of the way out (R / 5), the Moon on the
  // far side of Earth from it, and the camera looking steeply down so distances on screen read true. (Seen from a low angle,
  // the path appeared to graze the Moon, and the close-up's miss appeared to touch Earth.) Sizes are not to scale.
  const R = 8, ER = 0.95, d = R / 5; // round 5: Earth and Moon drawn larger (a tiny Earth left the frame 80% black)
  const p = miss ? interpolate(f, [0, dur], [0.44, 0.56]) : ramp(f, 20, dur - 20);
  const A = new THREE.Vector3(-13, 0.12, d + 13 * 0.09), B = new THREE.Vector3(13, 0.12, d - 13 * 0.09); const P = A.clone().lerp(B, p);
  const moonA = (miss ? -1.75 : -2.25) + f * 0.0012; const M: V3 = [Math.cos(moonA) * R, 0, Math.sin(moonA) * R];
  const z = miss ? ease(interpolate(f, [0, dur], [0, 1], clamp)) : 0;
  // 13: the whole system from high above; 15: down onto Earth and the gap
  const cam: Cam = miss
    ? { pos: [0.4 - z * 0.2, 15 - z * 9.4, 10.5 - z * 7.2], target: [0, 0, 0.4 + z * 0.5], fov: 44 - z * 4 }
    : { pos: [interpolate(f, [0, dur], [-1.2, 0.4]), 13.6 - 1.2 * ease(interpolate(f, [0, dur], [0, 1], clamp)), 6.8], target: [-0.4, 0, -0.9], fov: 50 };
  const ring = useMemo(() => { const pts = Array.from({ length: 241 }, (_, i) => { const a = i / 240 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R); });
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#8a93a3', dashSize: 0.25, gapSize: 0.2, transparent: true, opacity: 0.6 })); l.computeLineDistances(); return l; }, []);
  // closest approach, and the point on Earth's surface under it (the gap's measuring line runs between them)
  const dir = B.clone().sub(A).normalize(); const C = A.clone().addScaledVector(dir, -A.dot(dir));
  const S = C.clone().setY(0).normalize().multiplyScalar(ER * 1.04);
  const rockAt: V3 = miss ? [P.x - 0.9, P.y + 0.5, P.z + 0.75] : [P.x, P.y + 0.5, P.z + 0.35];
  const sR = project(cam, rockAt);
  const edgeO = Math.min(1, Math.max(0, (1720 - sR.x) / 120), Math.max(0, (sR.x - 200) / 120));
  const gapO = ramp(f, 20, 45);
  // the orbit's label fades as the push-in carries it off the frame, rather than being cut by the edge
  const orbAt: V3 = [Math.cos(-0.5) * R, 0, Math.sin(-0.5) * R + 0.5]; const sO = project(cam, orbAt);
  const orbO = Math.min(1, Math.max(0, (1500 - sO.x) / 200), Math.max(0, (sO.y - 60) / 80), Math.max(0, (1020 - sO.y) / 80));
  if (!ready || !rock || !mw) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={1.0} bloomThreshold={0.75} background="#000" far={100000}>
        {/* the Milky Way's band laid across the view (looking down on the orbit plane we were looking at the galactic pole: black) */}
        <SkyPhoto tex={mw} radius={500} k={1.1} rotation={[1.57, 0.9, 0.0]} />
        {/* the orbit plane itself, a faint lit disc, so the system sits on something rather than in a void */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}><circleGeometry args={[R, 96]} /><meshBasicMaterial map={planeTex()} transparent depthWrite={false} toneMapped={false} /></mesh>
        <PhotoEarth radius={ER} spin={f * 0.003} tilt={0.41} sunDir={[-0.6, 0.5, 0.6]} />
        <group position={M}><PhotoMoon radius={0.38} spin={moonA} sunDir={[-0.6, 0.5, 0.6]} /></group>
        <primitive object={ring} />
        <PathLine a={A} b={miss ? B : P} color="#ffb24a" o={1} />
        <primitive object={rock} position={P} rotation={[f * 0.03, f * 0.02, 0]} />
        {miss && <PathLine a={S} b={C} color="#eef1f4" o={gapO} />}
        <ambientLight intensity={0.02} />
        <directionalLight position={[-6, 5, 6]} intensity={3.0} color="#fff1dc" />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <Label cam={cam} at={[0, 0, -ER - 0.6]} text="EARTH" />
        <Label cam={cam} at={[M[0], M[1], M[2] - 0.75]} text="MOON" />
        {!miss && <Label cam={cam} at={[Math.cos(-0.3) * R + 0.2, 0, Math.sin(-0.3) * R + 0.6]} text="MOON'S ORBIT" color="#8a93a3" o={ramp(f, 30, 60)} />}
        <Label cam={cam} at={rockAt} text="2019 OK · ≈ 100 M" color={AMBER} o={ramp(f, 10, 30) * edgeO} />
        {/* round 6: the rock itself was a 3 px smudge; a ring marks where it is as it passes */}
        {miss && (() => { const sP = project(cam, [P.x, P.y, P.z]); const o = ramp(f, 10, 30) * Math.min(1, Math.max(0, (1800 - sP.x) / 100), Math.max(0, (sP.x - 120) / 100));
          return <div style={{ position: 'absolute', left: sP.x - 22, top: sP.y - 22, width: 44, height: 44, borderRadius: 22, border: `2px solid ${AMBER}`, boxShadow: `0 0 14px ${AMBER}88`, opacity: o }} />; })()}
        {miss && <Label cam={cam} at={[S.x * 0.5 + C.x * 0.5 + 0.18, 0, S.z * 0.5 + C.z * 0.5]} text="≈ 70,000 KM" o={gapO} align="left" />}
        {miss && <Label cam={cam} at={orbAt} text="MOON'S ORBIT ≈ 384,000 KM" color="#8a93a3" o={gapO * orbO} />}
        <div style={{ position: 'absolute', right: 110, bottom: 90, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: '#6f7784' }}>NOT TO SCALE</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- size lineups: real scanned rocks next to a person, a car, a pitch

const pitchTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 1050; c.height = 680; const g = c.getContext('2d')!;
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#2f5a2a' : '#356630'; g.fillRect(i * 75, 0, 75, 680); }
    g.strokeStyle = 'rgba(240,240,240,0.9)'; g.lineWidth = 6; g.strokeRect(10, 10, 1030, 660); g.beginPath(); g.moveTo(525, 10); g.lineTo(525, 670); g.stroke();
    g.beginPath(); g.arc(525, 340, 92, 0, Math.PI * 2); g.stroke(); g.strokeRect(10, 140, 165, 400); g.strokeRect(875, 140, 165, 400);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
})();

export const ShotLineup: React.FC<{ dur: number; big?: boolean }> = ({ dur, big = false }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const floor = usePHTex('aerial_asphalt_01'), env = usePHHdri('kloofendal_48d_partly_cloudy_puresky'), sky = useTexFile('assets/ph/sky/kloofendal.jpg');
  const r1 = usePHModel('moon_rock_01'), r4 = usePHModel('moon_rock_04'), r7 = usePHModel('moon_rock_07'), r2 = usePHModel('moon_rock_02'), r5 = usePHModel('moon_rock_05'), car = usePHModel('covered_car');
  const objs = useMemo(() => (r1 && r4 && r7 && r2 && r5 && car ? {
    tc3: fitBase(r1, 4, 'max')!, cx1: fitBase(r4, 1, 'max')!, bx1: fitBase(r7, 1, 'max')!, car: fitBase(car, 1.5)!, rock60: fitBase(r2, 60, 'max')!, chel: fitBase(r5, 18, 'max')!,
  } : null), [r1, r4, r7, r2, r5, car]);
  if (!ready || !floor || !env || !objs || !sky) return null;
  const pop = (a: number) => ease(interpolate(f, [a, a + 18], [0, 1], clamp));
  // small lineup: person, three caught asteroids, a car. Big lineup: the fiction rock, Chelyabinsk, a football pitch, a person.
  const cam: Cam = big
    ? { pos: [interpolate(f, [0, dur], [-10, 4]), 30, interpolate(f, [0, dur], [175, 158])], target: [22, 16, 10], fov: 40 }
    : { pos: [interpolate(f, [0, dur], [1.5, 2.4]), 1.9, interpolate(f, [0, dur], [13.5, 12.4])], target: [2.2, 1.3, 0], fov: 40 };
  const a = { tc3: pop(20), cx1: pop(50), bx1: pop(70), rock60: pop(10), chel: pop(30) };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* outdoors on an airfield apron under a real sky (Poly Haven CC0), instead of objects floating in a void */}
      <Stage cam={cam} bloom={0.5} bloomThreshold={0.92} background="#9fb3c8" far={40000}>
        <SkyPhoto tex={sky} radius={big ? 30000 : 15000} k={0.95} />
        <Env tex={env} k={0.9} />
        <fog attach="fog" args={['#b7c3cf', big ? 300 : 30, big ? 9000 : 2500]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[big ? 24000 : 6000, big ? 24000 : 6000]} /><meshStandardMaterial {...tiled(floor, big ? 2400 : 1200, big ? 2400 : 1200)} color="#9a9a96" roughness={1} /></mesh>
        {!big && (<>
          <MocapCharacter file="sketchfab/man_rigged.glb" height={1.8} source="mixamo/Standing_Idle.fbx" time={1.2} plaster smooth lockXZ position={[-3.2, 0, 0]} rotationY={0.35} relaxHands={0.35} />
          <primitive object={objs.tc3} position={[0, 0, 0]} scale={a.tc3} />
          <primitive object={objs.cx1} position={[3.6, 0, 0.4]} scale={a.cx1} />
          <primitive object={objs.bx1} position={[5.2, 0, 0.2]} scale={a.bx1} />
          <primitive object={objs.car} position={[8.6, 0, -0.4]} rotation={[0, -1.35, 0]} />
        </>)}
        {big && (<>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[52, 0.03, 30]}><planeGeometry args={[105, 68]} /><meshStandardMaterial map={pitchTex()} roughness={1} /></mesh>
          <primitive object={objs.rock60} position={[-6, 0, 0]} scale={a.rock60} />
          <primitive object={objs.chel} position={[40, 0, -4]} scale={a.chel} />
          <MocapCharacter file="sketchfab/man_rigged.glb" height={1.8} source="mixamo/Standing_Idle.fbx" time={1.2} plaster smooth lockXZ position={[56, 0, 4]} rotationY={0.2} relaxHands={0.35} />
        </>)}
        <hemisphereLight args={['#9fb2cc', '#4a4640', 0.3]} />
        <directionalLight position={big ? [110, 146, 80] : [11, 14.6, 8]} intensity={2.4} color="#fff2e0" castShadow shadow-mapSize={[2048, 2048]}
          shadow-camera-left={big ? -150 : -15} shadow-camera-right={big ? 150 : 15} shadow-camera-top={big ? 150 : 15} shadow-camera-bottom={big ? -150 : -15} shadow-camera-far={big ? 600 : 60} />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        {!big && (<>
          <Label cam={cam} at={[-3.2, 2.25, 0]} text="PERSON" sub="1.8 M" o={ramp(f, 4, 24)} />
          <Label cam={cam} at={[0, 2.5, 0]} text="2008 TC3" sub="≈ 4 M" color={AMBER} o={a.tc3} />
          <Label cam={cam} at={[3.6, 1.3, 0.4]} text="2023 CX1" sub="≈ 1 M" color={AMBER} o={a.cx1} />
          <Label cam={cam} at={[5.2, 1.3, 0.2]} text="2024 BX1" sub="≈ 1 M" color={AMBER} o={a.bx1} />
          <Label cam={cam} at={[8.6, 2.1, -0.4]} text="CAR" sub="4.5 M" o={ramp(f, 4, 24)} />
        </>)}
        {big && (<>
          <Label cam={cam} at={[-6, 50, 0]} text="THE ROCK · 60 M" sub="FICTION" color={AMBER} o={a.rock60} />
          <Label cam={cam} at={[40, 17, -4]} text="CHELYABINSK" sub="≈ 18 M · 2013" o={a.chel} />
          <Label cam={cam} at={[52, -1, 70]} text="FOOTBALL PITCH · 105 M" color="#9aa4b2" o={ramp(f, 4, 24)} />
          <Label cam={cam} at={[56, 6, 4]} text="PERSON" sub="1.8 M" color="#9aa4b2" o={ramp(f, 40, 60)} />
        </>)}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- NEO Surveyor: an infrared telescope sunward of Earth sees close to the Sun's glare
export const ShotSurveyor3D: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady(); const mw = useTexFile('assets/milky_way.jpg'); const sdo = useTexFile('assets/archive/use/sdo_aia171.jpg');
  const SUN: V3 = [-14, 0, 0], EARTH: V3 = [3.8, 0, 0], L1: V3 = [1.2, 0, 0];
  const g1 = ramp(f, 10, 40), g2 = ramp(f, 70, 110);
  const cam: Cam = { pos: [interpolate(f, [0, dur], [-1.2, 0.4]), 5.2, interpolate(f, [0, dur], [15.5, 14])], target: [-3, -0.4, 0], fov: 42 };
  if (!ready || !mw || !sdo) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={1.3} bloomThreshold={0.7} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={0.18} rotation={[0.3, 0.8, 0]} />
        <SunBody at={SUN} r={2.2} f={f} photo={sdo} />
        <group position={EARTH}><PhotoEarth radius={0.7} spin={f * 0.002} tilt={0.41} sunDir={[-1, 0, 0]} /></group>
        {/* ground telescopes: the night side only */}
        <Cone apex={EARTH} dir={[1, 0, 0]} len={6} angle={0.75} color="#5d8cff" o={g1 * 0.75} />
        {/* NEO Surveyor: two wide infrared fields swept around the Sun line, far closer to the glare */}
        <Cone apex={L1} dir={[-0.35, 0.94, 0]} len={7} angle={0.5} color="#ffb24a" o={g2 * 0.9} />
        <Cone apex={L1} dir={[-0.35, -0.94, 0]} len={7} angle={0.5} color="#ffb24a" o={g2 * 0.9} />
        {/* the spacecraft: a telescope tube behind a sunshade */}
        <group position={L1} rotation={[0, 0, 0]}>
          <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 0.22, 16]} /><meshStandardMaterial color="#c9ccd2" metalness={0.6} roughness={0.35} /></mesh>
          <mesh position={[-0.1, 0, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.34, 0.3]} /><meshStandardMaterial color="#d8c07a" metalness={0.8} roughness={0.25} side={THREE.DoubleSide} /></mesh>
        </group>
        <ambientLight intensity={0.03} />
        <directionalLight position={[-20, 0, 0]} intensity={3.2} color="#fff1dc" />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <Label cam={cam} at={[SUN[0], SUN[1] - 3.2, 0]} text="THE SUN" color="#ffe2a8" />
        <Label cam={cam} at={[EARTH[0], -1.3, 0]} text="EARTH" />
        <Label cam={cam} at={[EARTH[0], 1.75, 0]} text="TELESCOPES ON THE GROUND" color={BLUE} o={g1} />
        <Label cam={cam} at={[L1[0], -0.45, 0]} text="SPACE TELESCOPE" color={WHITE} o={g2} />
        <Label cam={cam} at={[-1.8, 4.3, 0]} text="NEO SURVEYOR · INFRARED" sub="LOOKS MUCH CLOSER TO THE SUN" color={AMBER} o={g2} />
        <div style={{ position: 'absolute', right: 110, bottom: 90, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: '#6f7784' }}>NOT TO SCALE</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- impact probability: a fan of possible orbits closing on a photoreal Earth
export const ShotProbability3D: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady(); const mw = useTexFile('assets/milky_way.jpg');
  const hit = cueIn('probability', 'might hit', dur - 60);
  const steps: [number, number][] = [[0, 0], [30, 2], [90, 11], [hit - 20, 38]];
  let v = 0; for (const [t, val] of steps) if (f >= t) v = val;
  const spread = interpolate(f, [0, dur], [1, 0.4]);
  const N = 31;
  const lines = useMemo(() => Array.from({ length: N }, () => new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, toneMapped: false }))), []);
  lines.forEach((l, i) => {
    const k = (i - (N - 1) / 2) / ((N - 1) / 2); const off = k * 3.2 * spread; // where this solution crosses Earth's distance
    // misses sweep on past Earth; hits end at the planet
    const tEnd = 1.25;
    let pts = Array.from({ length: 140 }, (_, j) => { const t = (j / 139) * tEnd; return new THREE.Vector3(-16 + t * 17.5, off * t * t + (1 - t) * 0.4 * k, -off * 0.3 * t); });
    // a hit stops where it meets the planet's surface (running on, it pierced the globe)
    const E = new THREE.Vector3(1.5, 0, 0); const cut = pts.findIndex((q) => q.distanceTo(E) < 0.6);
    const through = cut > 0; // red only if it really reaches the surface
    if (cut > 0) { const a = pts[cut - 1], b = pts[cut]; let lo = 0, hi = 1; for (let it = 0; it < 12; it++) { const m = (lo + hi) / 2; if (a.clone().lerp(b, m).distanceTo(E) < 0.6) hi = m; else lo = m; } pts = [...pts.slice(0, cut), a.clone().lerp(b, lo)]; }
    // setFromPoints reuses the first buffer it made: keep the count fixed (pad with the end point), or a shorter line keeps its old tail
    while (pts.length < 140) pts.push(pts[pts.length - 1].clone());
    l.geometry.setFromPoints(pts);
    const m = l.material as THREE.LineBasicMaterial;
    m.color.set(through ? '#ff5a3c' : '#dfe6f2'); m.opacity = through ? 0.95 : 0.22;
  });
  // aimed nearer Earth and narrower: framed at the edge of a wide lens the globe came out as an oval
  const cam: Cam = { pos: [interpolate(f, [0, dur], [-4.2, -2.4]), 2.4, interpolate(f, [0, dur], [12.5, 11])], target: [-1.6, 0, 0], fov: 36 };
  if (!ready || !mw) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={1.1} bloomThreshold={0.75} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={0.18} rotation={[0.1, 2.6, 0]} />
        <group position={[1.5, 0, 0]}><PhotoEarth radius={0.6} spin={f * 0.003} tilt={0.41} sunDir={[0.3, 0.2, 1]} /></group>
        {lines.map((l, i) => <primitive key={i} object={l} />)}
        <ambientLight intensity={0.02} />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <Label cam={cam} at={[1.5, -1.05, 0]} text="EARTH" />
        <div style={{ position: 'absolute', left: 130, top: 230, textShadow: '0 2px 16px rgba(0,0,0,0.9)' }}>
          <div style={{ fontFamily: OSW, fontSize: 30, letterSpacing: 6, color: '#8a93a3' }}>IMPACT PROBABILITY</div>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 150, letterSpacing: 2, color: v >= 38 ? RED : WHITE, lineHeight: 1.1 }}>{v}%</div>
        </div>
        <div style={{ position: 'absolute', left: 130, bottom: 120, fontFamily: MONO, fontSize: 40, letterSpacing: 2, color: '#c9ced5', background: 'rgba(5,6,9,0.6)', padding: '6px 14px' }}>EACH LINE: ONE POSSIBLE ORBIT · <span style={{ color: '#ff5a3c' }}>RED: IT HITS</span></div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- "this one doesn't": the flagged dot's orbit, run forward, ends on Earth
export const ShotTrajectory3D: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const rockG = usePHModel('moon_rock_03'); const mw = useTexFile('assets/milky_way.jpg');
  const rock = useMemo(() => fitModel(rockG, 0.07), [rockG]);
  // the path comes in from deep space and ends on the day side's edge
  const A = new THREE.Vector3(-16, 4.5, -10);
  const H = new THREE.Vector3(-0.62, 0.42, -0.66).normalize();
  const C = new THREE.Vector3(-6, 2.2, -3.4); // a gentle bend, so it reads as an orbit and not a ruler line
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(A, C, H), []); // eslint-disable-line react-hooks/exhaustive-deps
  const grow = ease(interpolate(f, [8, dur - 40], [0, 1], clamp));
  const pts = useMemo(() => curve.getPoints(200), [curve]);
  const n = Math.max(2, Math.floor(grow * 200));
  // playbook review: a 1-px GL line vanished at phone size; the path is a tube a few pixels wide, grown with the line
  const tube = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, n)), Math.max(2, n), 0.016, 8, false), [pts, n]);
  const rockP = curve.getPoint(0.04 + 0.02 * (f / dur));
  const hitOn = ramp(f, dur - 46, dur - 26);
  const pulse = 0.5 + 0.5 * Math.sin(f * 0.25);
  const z = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const cam: Cam = { pos: [2.8 - z * 0.6, 1.4 - z * 0.2, 4.6 - z * 1.2], target: [-1.6 + z * 0.9, 0.5, -1.4 + z * 0.6], fov: 42 };
  if (!ready || !rock || !mw) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={1.1} bloomThreshold={0.7} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={2.2} rotation={[0, 1.57, 0.45]} />
        {/* round 29c: the globe turns so the orbit's end lands on the same fictional city as the impact corridor (39.7 N, 8.1 W) */}
        <PhotoEarth radius={1} spin={2.258 + (f - dur) * 0.002} tilt={0.41} sunDir={[-0.7, 0.3, 0.6]} />
        <mesh geometry={tube}><meshBasicMaterial color="#ffb24a" toneMapped={false} /></mesh>
        <primitive object={rock} position={rockP} rotation={[f * 0.03, f * 0.02, 0]} />
        <Billboards puffs={[{ p: H.clone().multiplyScalar(1.01), size: 0.25 + 0.15 * pulse, c: [3, 0.6, 0.3], a: hitOn }]} max={1} map={softTex()} additive toneMapped={false} />
        <ambientLight intensity={0.03} />
        <directionalLight position={[-7, 3, 6]} intensity={3.0} color="#fff1dc" />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <Label cam={cam} at={[rockP.x, rockP.y + 0.45, rockP.z]} text="P21kR1x" sub="FLAGGED 04:52" color={AMBER} o={ramp(f, 4, 20)} />
        <Label cam={cam} at={[0.2, -1.35, 0.2]} text="EARTH" o={ramp(f, 10, 30)} />
        <Label cam={cam} at={[H.x * 1.05, H.y * 1.05 + 0.32, H.z * 1.05]} text="ORBIT RUN FORWARD · ENDS HERE" color="#ff5a4a" o={hitOn} />
        <div style={{ position: 'absolute', right: 110, bottom: 90, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: '#6f7784' }}>NOT TO SCALE</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- "only about forty percent": the inner solar system, crowded with rocks we have and haven't found
const PCT_N = 2400;
export const ShotPercent3D: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const mw = useTexFile('assets/milky_way.jpg'); const sdo = useTexFile('assets/archive/use/sdo_aia171.jpg');
  const R = 4; // 1 AU in scene units
  // near-Earth orbits: perihelion inside 1.3 AU, modest eccentricity and tilt
  const orb = useMemo(() => { const r = (() => { let a = 77; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
    return Array.from({ length: PCT_N }, (_, i) => { const a = 0.75 + r() * 1.5, e = 0.05 + r() * 0.55, inc = (r() - 0.5) * 0.5, node = r() * 6.283, peri = r() * 6.283, m0 = r() * 6.283;
      return { a, e, inc, node, peri, m0, found: (i * 0.618034) % 1 < 0.4, n: 0.004 / Math.pow(a, 1.5) }; }); }, []);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PCT_N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PCT_N * 3), 3)); return g; }, []);
  const mat = useMemo(() => new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, map: softTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), []);
  const showFound = ramp(f, 6, 40), showLost = ramp(f, Math.round(dur * 0.42), Math.round(dur * 0.62));
  const P = geo.getAttribute('position') as THREE.BufferAttribute, C = geo.getAttribute('color') as THREE.BufferAttribute;
  orb.forEach((o, i) => {
    const M = o.m0 + f * o.n * 6; let E = M; for (let k = 0; k < 4; k++) E = M + o.e * Math.sin(E);
    const x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
    const cw = Math.cos(o.peri), sw = Math.sin(o.peri), xp = x * cw - y * sw, yp = x * sw + y * cw;
    const cn = Math.cos(o.node), sn = Math.sin(o.node);
    P.setXYZ(i, (xp * cn - yp * sn * Math.cos(o.inc)) * R, yp * Math.sin(o.inc) * R, (xp * sn + yp * cn * Math.cos(o.inc)) * R);
    if (o.found) C.setXYZ(i, 1.9 * showFound, 1.15 * showFound, 0.35 * showFound);
    else { const k = showLost * (0.55 + 0.45 * Math.sin(f * 0.15 + i)); C.setXYZ(i, 0.55 * k, 0.62 * k, 0.75 * k); }
  });
  P.needsUpdate = C.needsUpdate = true;
  const ring = useMemo(() => { const pts = Array.from({ length: 241 }, (_, i) => { const a = i / 240 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R); });
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#5d9cff', transparent: true, opacity: 0.55, toneMapped: false })); }, []);
  const ea = 0.6 + f * 0.0045; const E: V3 = [Math.cos(ea) * R, 0, Math.sin(ea) * R];
  const az = 0.5 + f * 0.0016;
  const cam: Cam = { pos: [Math.cos(az) * 15, 7.5 - f * 0.006, Math.sin(az) * 15], target: [0, -0.6, 0], fov: 42 };
  if (!ready || !mw || !sdo) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* the system sits right of centre: the 40 % card holds the left of the frame (centred, it covered Earth) */}
      <AbsoluteFill style={{ transform: 'translateX(250px)' }}>
      <Stage cam={cam} bloom={1.0} bloomThreshold={0.7} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={0.16} rotation={[0.4, 0.8, 0.1]} />
        <SunBody at={[0, 0, 0]} r={0.55} f={f} photo={sdo} />
        <primitive object={ring} />
        <points geometry={geo} material={mat} frustumCulled={false} />
        <group position={E}><PhotoEarth radius={0.16} spin={f * 0.01} tilt={0.41} sunDir={[-E[0], 0, -E[2]]} /></group>
        <ambientLight intensity={0.05} />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}><Label cam={cam} at={[E[0], -0.42, E[2]]} text="EARTH" color="#9cc2ff" /></AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', right: 130, bottom: 110, fontFamily: MONO, fontSize: 26, letterSpacing: 3, lineHeight: 1.8, textAlign: 'right', textShadow: '0 2px 10px #000' }}>
          <div style={{ color: AMBER, opacity: showFound }}>● FOUND</div>
          <div style={{ color: '#d3dae6', opacity: showLost }}>● STILL OUT THERE</div>
          <div style={{ color: '#8f99a8', fontSize: 21, opacity: showFound }}>NEAR-EARTH ASTEROIDS LARGER THAN 140 M · ILLUSTRATIVE ORBITS</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the fiction rock, coming out of the Sun: dark side toward us, lost in the glare
export const ShotRockFromSun: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const rockG = usePHModel('moon_rock_02'); const mw = useTexFile('assets/milky_way.jpg'); const sdo = useTexFile('assets/archive/use/sdo_aia171.jpg');
  const rock = useMemo(() => fitModel(rockG, 1), [rockG]);
  // round 5: the visible-light disc read as a flat orange placeholder. The real Sun in extreme ultraviolet (SDO/AIA 171 Å):
  // coronal loops, active regions, the corona off the limb. Big in frame and off to the right, so its limb arcs through the
  // shot and the rock crosses from the corona onto the disc.
  const SUN: V3 = [11, -2.4, -220]; const SUNW = 60; // sprite width; the disc is ~0.8 of it
  const z = interpolate(f, [0, dur], [0, 1], clamp);
  // a long lens on the Sun itself (the real disc, SDO/HMI): the rock crosses it as a small black notch, visible only
  // while it is against the disc; off the disc it is lost in the glare, which is the point
  const cam: Cam = { pos: [0, 0.6, 9], target: [0, 0.6, -220], fov: 10.5 - z * 0.8 };
  // round 29c: the ring stays just off the limb, in the glare (a rock seen against the disc itself could never be caught at dawn)
  const rx = interpolate(z, [0, 1], [-3.6, -2.25]), ry = 0.6 + interpolate(z, [0, 1], [0.35, -0.1]);
  const label = ramp(f, 20, 40);
  if (!ready || !rock || !mw || !sdo) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={1.2} bloomThreshold={0.82} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={800} k={0.04} rotation={[0.2, 2.0, 0]} />
        <sprite position={SUN} scale={[SUNW, SUNW, 1]}><spriteMaterial map={sdo} alphaMap={coronaMask()} transparent color={new THREE.Color(1.25, 1.15, 1.05)} toneMapped={false} depthWrite={false} rotation={f * 0.0004} /></sprite>
        <Billboards puffs={[{ p: new THREE.Vector3(...SUN), size: SUNW * 1.9, c: [0.9, 0.6, 0.25], a: 0.16 }]} max={1} map={softTex()} additive toneMapped={false} />
        {/* playbook recut: no rock is drawn. A black disc on the Sun read as a sunspot or a transit; the point is that it can't
            be seen there. An empty ring marks where it is, lost in the glare */}
        {/* lit from behind: the face toward us is dark; a hair of sunlight catches the upper limb */}
        <directionalLight position={[-2, 30, -220]} intensity={6} color="#ffe6c4" />
        <ambientLight intensity={0.03} color="#8aa0c8" />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        {(() => {
          const hh = 33 * Math.tan(THREE.MathUtils.degToRad((10.5 - z * 0.8) / 2));
          const x = 960 + (rx / hh) * 540, y = 540 - ((ry - 0.6) / hh) * 540, ring = ramp(f, 8, 26), r = 46 + 6 * Math.sin(f * 0.12);
          return <>
            <div style={{ position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', border: '6px solid #ffffff', opacity: ring, boxShadow: '0 0 0 5px rgba(0,0,0,0.85), inset 0 0 0 4px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.6)' }} />
            {/* white on a dark box: amber on the amber disc did not read at phone size */}
            <div style={{ position: 'absolute', left: x + r + 22, top: y - 34, opacity: ring, fontFamily: OSW, fontWeight: 600, fontSize: 42, letterSpacing: 4, color: '#ffffff', background: 'rgba(6,6,8,0.8)', padding: '6px 18px 8px', borderLeft: `5px solid ${AMBER}`, whiteSpace: 'nowrap' }}>IT'S HERE · YOU CAN'T SEE IT</div>
          </>;
        })()}
        {/* a scrim under the caption: it sits over the bright disc */}
        <div style={{ position: 'absolute', left: 0, bottom: 0, width: 1300, height: 420, opacity: label, background: 'radial-gradient(ellipse at 0% 100%, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.5) 40%, rgba(0,0,0,0) 72%)' }} />
        {/* round 29d: on a dark box and twice the size; the grey 23 px FICTION line over the Sun did not read at 540p */}
        <div style={{ position: 'absolute', left: 110, bottom: 130, opacity: label, background: 'rgba(5,6,9,0.78)', padding: '16px 24px 18px', borderLeft: `6px solid ${AMBER}` }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 48, letterSpacing: 6, color: AMBER }}>THE ROCK · 60 M</div>
          <div style={{ fontFamily: MONO, fontSize: 32, letterSpacing: 3, color: '#ffffff', marginTop: 6 }}>FICTION · COMING FROM THE SUN</div>
          <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: 2, color: 'rgba(230,230,230,0.8)', marginTop: 16 }}>● REAL IMAGE · THE SUN IN ULTRAVIOLET · NASA / SDO</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the second blind spot, from the side: why a rock coming straight at us doesn't move
/**
 * Round 3 rebuild of "headOn": it was the third full-frame survey starfield in the film. Now the geometry from outside:
 * Earth, and the sight line from it to two rocks. One crosses the line of sight: its sight line sweeps, so it moves
 * across the sky and is flagged. One comes straight at us: its sight line never turns, so in the images it stays put.
 * An inset shows what the telescope records. Not to scale.
 */
export const ShotHeadOn3D: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const rA = usePHModel('moon_rock_05'), rB = usePHModel('moon_rock_06'); const mw = useTexFile('assets/milky_way.jpg');
  const rockA = useMemo(() => fitModel(rA, 0.32), [rA]), rockB = useMemo(() => fitModel(rB, 0.32), [rB]);
  const EARTH = new THREE.Vector3(-3.4, 0, 0);
  const u = interpolate(f, [10, dur - 6], [0, 1], clamp);
  const A = new THREE.Vector3(1.6, 0.25, interpolate(u, [0, 1], [-2.6, 2.4]));
  const B = new THREE.Vector3(interpolate(u, [0, 1], [6.2, 3.0]), 0.25, 0.0).add(new THREE.Vector3(0, 0, 0.0));
  // where each sight line pointed at the four exposures: A's fan out, B's lie on top of each other
  const stamps = [0, 1, 2, 3].map((i) => ({ i, at: 16 + i * 28 })).filter((s) => f >= s.at);
  const posA = (t: number) => new THREE.Vector3(1.6, 0.25, interpolate(interpolate(t, [10, dur - 6], [0, 1], clamp), [0, 1], [-2.6, 2.4]));
  const posB = (t: number) => new THREE.Vector3(interpolate(interpolate(t, [10, dur - 6], [0, 1], clamp), [0, 1], [6.2, 3.0]), 0.25, 0);
  const z = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const cam: Cam = { pos: [0.1 + z * 0.4, 7.6 - z * 0.4, 9.8 - z * 0.6], target: [0.6, -0.3, 0], fov: 34 };
  const labA = ramp(f, 30, 48), labB = ramp(f, 60, 78), inset = ramp(f, 20, 36);
  if (!ready || !rockA || !rockB || !mw) return null;
  // the inset: what the telescope sees, the two dots against the stars (A steps across, B stays)
  const k = Math.min(3, Math.floor(Math.max(0, f - 16) / 28));
  const dotA = { x: 60 + k * 62, y: 150 - k * 6 }, dotB = { x: 250, y: 92 };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={0.9} bloomThreshold={0.8} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={2.2} rotation={[0, 1.57, -0.35]} />
        <group position={EARTH.toArray() as V3}><PhotoEarth radius={0.75} spin={f * 0.002} tilt={0.41} sunDir={[0.4, 0.5, 0.8]} /></group>
        {/* the rocks' paths */}
        <PathLine a={posA(0)} b={posA(dur)} color="#8a93a3" o={0.5} />
        <PathLine a={posB(0)} b={EARTH} color="#8a93a3" o={0.5} />
        {/* sight lines at each exposure: A's sweep, B's stack */}
        {stamps.map((s) => <PathLine key={`a${s.i}`} a={EARTH} b={posA(s.at)} color={AMBER} o={0.85 - 0.15 * (stamps.length - 1 - s.i)} />)}
        {/* B's sight lines all lie along its own path: drawn as one (four stacked dashed lines aliased into a ragged double line) */}
        {stamps.length > 0 && <PathLine a={EARTH} b={posB(stamps[stamps.length - 1].at)} color="#9aa4b2" o={0.85} />}
        <primitive object={rockA} position={A} rotation={[f * 0.02, f * 0.015, 0]} />
        <primitive object={rockB} position={B} rotation={[f * 0.015, f * 0.02, 0.3]} />
        <ambientLight intensity={0.04} />
        <directionalLight position={[3, 5, 6]} intensity={3.0} color="#fff1dc" />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <Label cam={cam} at={[EARTH.x, -1.25, EARTH.z]} text="EARTH" />
        {/* pinned near the near end of A's path (riding under the rock, early on it sat across both paths) */}
        <Label cam={cam} at={[0.9, -0.7, 2.9]} text="CROSSES OUR VIEW" sub="MOVES ACROSS THE SKY · FLAGGED" color={AMBER} o={labA} />
        <Label cam={cam} at={[B.x + 0.4, B.y + 0.85, B.z]} text="HEADS STRAIGHT AT US" sub="STAYS PUT · IGNORED" color={WHITE} o={labB} />
        <div style={{ position: 'absolute', right: 110, bottom: 150, width: 340, opacity: inset, transform: 'scale(1.3)', transformOrigin: 'right bottom' }}>
          <div style={{ fontFamily: MONO, fontSize: 20, letterSpacing: 2, color: '#c9ced6', marginBottom: 10, whiteSpace: 'nowrap' }}>WHAT THE TELESCOPE SEES</div>
          <svg width={340} height={220} style={{ display: 'block', background: '#0b0c0e', border: '1px solid rgba(230,230,230,0.25)' }}>
            {Array.from({ length: 70 }, (_, i) => { const r = Math.sin(i * 91.7) * 43758.5; const x = (r - Math.floor(r)) * 340; const r2 = Math.sin(i * 17.3) * 9631.3; const y = (r2 - Math.floor(r2)) * 220; return <circle key={i} cx={x} cy={y} r={i % 9 ? 1 : 1.8} fill="#e6e6e6" opacity={i % 9 ? 0.45 : 0.8} />; })}
            {[0, 1, 2, 3].filter((i) => i < k).map((i) => <circle key={i} cx={60 + i * 62} cy={150 - i * 6} r={3} fill={AMBER} opacity={0.3} />)}
            <circle cx={dotA.x} cy={dotA.y} r={3.6} fill="#f2f2f2" />
            <circle cx={dotA.x} cy={dotA.y} r={14} fill="none" stroke={AMBER} strokeWidth={2} opacity={labA} />
            <circle cx={dotB.x} cy={dotB.y} r={3.6} fill="#f2f2f2" />
            <circle cx={dotB.x} cy={dotB.y} r={14} fill="none" stroke="#9aa4b2" strokeWidth={2} strokeDasharray="4 4" opacity={labB} />
          </svg>
          <div style={{ fontFamily: MONO, fontSize: 20, letterSpacing: 2, color: '#8a93a3', marginTop: 8 }}>EXPOSURE {k + 1} / 4</div>
        </div>
        <div style={{ position: 'absolute', right: 110, bottom: 90, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: '#6f7784' }}>NOT TO SCALE</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- round 29c, 17: the target plot (the orbit fan scored 5)
/**
 * What the impact monitors actually compute: thousands of "virtual asteroids", each one orbit that fits the observations,
 * placed where they would cross Earth's distance, seen down the line of approach. The impact probability is the share of
 * them that land on the planet. Each new run (more observations) shrinks the cloud along its long axis, and more of it falls
 * on Earth. The percentage shown is counted from the dots on screen.
 */
export const ShotTargetPlot: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady(); const mw = useTexFile('assets/milky_way.jpg');
  const hit = cueIn('probability', 'might hit', dur - 60);
  // round 29f: Earth larger (27% of the frame read as dead black) and on its night side, dawn on the eastern limb (the scorer
  // and the auditor: the same flat day globe as 07, at about 02:00 UTC). The cloud scales with the disc, so the percentages hold
  const R = 252 * (Math.tan((18 * Math.PI) / 180) / Math.tan((12.5 * Math.PI) / 180)), CX = 960, CY = 540, K = R / 252; // radius 0.9 at 6 units, fov 25
  const ang = 0.34; const ux = Math.cos(ang), uy = Math.sin(ang); // the cloud's long axis (the line of variations)
  const pts = useMemo(() => { const r = mulb32(17); const g = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) / Math.sqrt(0.5); }; return Array.from({ length: 900 }, () => ({ a: g(), b: g(), tw: r() * 6.28 })); }, []);
  // three runs: [frame, centre offset along the axis (px), half-length (px), width (px)]
  const runs: [number, number, number, number][] = [[0, 900, 1250, 16], [70, 560, 760, 13], [hit - 26, 300, 430, 11]];
  // each run eases from the previous cloud to the new one over 16 frames
  const ri = runs.filter((r) => f >= r[0]).length - 1;
  const mix = (k: number) => { const a = runs[Math.max(0, ri - 1)], b = runs[ri]; const s = ri === 0 ? 1 : ease(interpolate(f, [b[0], b[0] + 16], [0, 1], clamp)); return a[k] + (b[k] - a[k]) * s; };
  const off = mix(1) * K, half = mix(2) * K, wid = mix(3) * K;
  const run = ri + 1;
  const pos = pts.map((p) => { const along = off + (p.a / 2.6) * half; const x = CX + ux * along - uy * p.b * wid, y = CY + uy * along + ux * p.b * wid; return { x, y, on: (x - CX) ** 2 + (y - CY) ** 2 < R * R, tw: p.tw }; });
  const pct = Math.round((100 * pos.filter((p) => p.on).length) / pos.length);
  const flash = run > 1 ? Math.max(0, 1 - (f - runs[run - 1][0]) / 10) : 0;
  const cam: Cam = { pos: [0, 0, 6], target: [0, 0, 0], fov: 25 };
  const red = pct >= 30;
  if (!ready || !mw) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={0.8} bloomThreshold={0.8} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={0.12} rotation={[0.1, 2.6, 0]} />
        <PhotoEarth radius={0.9} spin={-1.5 + f * 0.0004} tilt={0.41} sunDir={[1, 0.2, -0.55]} />
        <ambientLight intensity={0.02} />
      </Stage>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <circle cx={CX} cy={CY} r={R + 3} fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={2} strokeDasharray="6 8" />
        {pos.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.on ? 4.2 : 3.2} fill={p.on ? RED : '#e8edf5'} opacity={p.on ? 0.95 : 0.55 + 0.2 * Math.sin(f * 0.2 + p.tw)} />)}
      </svg>
      <AbsoluteFill style={{ background: '#cfe0ff', opacity: flash * 0.05, mixBlendMode: 'screen' }} />
      <div style={{ position: 'absolute', right: 110, top: 150, textAlign: 'right', textShadow: '0 2px 16px rgba(0,0,0,0.9)' }}>
        <div style={{ fontFamily: OSW, fontSize: 34, letterSpacing: 6, color: '#aab3c2' }}>IMPACT PROBABILITY</div>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 170, letterSpacing: 2, color: red ? RED : WHITE, lineHeight: 1.05 }}>{pct}%</div>
        <div style={{ fontFamily: MONO, fontSize: 30, letterSpacing: 3, color: '#c9ced5' }}>RUN {run} · {[4, 9, 17][run - 1]} OBSERVATIONS</div>
      </div>
      <div style={{ position: 'absolute', left: 60, bottom: 130, fontFamily: MONO, fontSize: 34, lineHeight: 1.45, letterSpacing: 2, color: '#d5dae1', background: 'rgba(5,6,9,0.66)', padding: '8px 16px' }}>
        EACH DOT: ONE ORBIT THAT FITS<br />THE SIGHTINGS · <span style={{ color: RED }}>RED: IT HITS EARTH</span>
      </div>
    </AbsoluteFill>
  );
};
const mulb32 = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/**
 * Round 30 (30 atlas, 31 surveyor): chapter III closes the blind spot ON the diagram that opened it (11). The auditor: the
 * thesis was drawn once and the payoff switched to unrelated dashboards (the Mollweide map 5, the gauge 6). Same Sun, same
 * Earth, same two cones. 'atlas': the night cone is swept, every night (a beam rocking through it); the red cone stays,
 * labelled STILL BLIND. 'surveyor': a craft appears sunward of Earth, and the red cone shrinks on "closer to the Sun's glare".
 */
export const ShotGap3D: React.FC<{ dur: number; mode: 'atlas' | 'surveyor'; shrink?: number; craft?: number }> = ({ dur, mode, shrink = 9999, craft = 0 }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const mw = useTexFile('assets/milky_way.jpg'); const sdo = useTexFile('assets/archive/use/sdo_aia171.jpg');
  const SUN: V3 = [-14, 0, 0], EARTH: V3 = [3.8, 0, 0];
  const cam: Cam = { pos: [interpolate(f, [0, dur], [0.4, 1.2]), 3.8, interpolate(f, [0, dur], [14.6, 13.6])], target: [-1.6, -0.3, 0], fov: 42 };
  const sh = ramp(f, shrink, shrink + 40);
  const redAng = 0.26 - 0.14 * sh;
  const sweepA = mode === 'atlas' ? Math.sin(f / 16) * 0.55 : 0;
  const sweepO = mode === 'atlas' ? ramp(f, 20, 40) : 0;
  const cr = mode === 'surveyor' ? ramp(f, craft, craft + 20) : 0;
  const CRAFT: V3 = [1.5, 0.0, 0];
  if (!ready || !mw || !sdo) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={cam} bloom={1.3} bloomThreshold={0.7} background="#000" far={100000}>
        <SkyPhoto tex={mw} radius={500} k={0.18} rotation={[0.3, 0.8, 0]} />
        <SunBody at={SUN} r={2.2} f={f} photo={sdo} />
        <group position={EARTH}><PhotoEarth radius={0.7} spin={f * 0.002} tilt={0.41} sunDir={[-1, 0, 0]} /></group>
        <Cone apex={EARTH} dir={[1, 0, 0]} len={6} angle={0.75} color="#5d8cff" o={0.75 + (mode === 'atlas' ? 0.35 * ramp(f, 10, 40) : 0)} />
        {sweepO > 0 && <Cone apex={EARTH} dir={[Math.cos(sweepA), Math.sin(sweepA), 0]} len={6.4} angle={0.12} color="#dbe8ff" o={4 * sweepO} />}
        <Cone apex={EARTH} dir={[-1, 0, 0]} len={17} angle={redAng} color="#ff5a3c" o={1} />
        {cr > 0 && (
          <group position={CRAFT} scale={2.6 * cr} rotation={[0.3, f * 0.01, 0.2]}>
            <mesh><boxGeometry args={[0.16, 0.1, 0.1]} /><meshStandardMaterial color="#d8dde6" emissive="#ffb24a" emissiveIntensity={0.6} /></mesh>
            <mesh position={[0, 0.13, 0]}><boxGeometry args={[0.3, 0.02, 0.12]} /><meshStandardMaterial color="#3a4a7a" emissive="#22305a" emissiveIntensity={0.5} /></mesh>
          </group>
        )}
        <ambientLight intensity={0.05} />
        <directionalLight position={[-20, 0, 0]} intensity={3.2} color="#fff1dc" />
      </Stage>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <Label cam={cam} at={[SUN[0] + 4.2, SUN[1] - 2.9, 0]} text="THE SUN" color="#ffe2a8" />
        <Label cam={cam} at={[EARTH[0] + 0.2, EARTH[1] - 1.3, 0]} text="EARTH" />
        {mode === 'atlas' && <Label cam={cam} at={[EARTH[0] + 0.4, 2.15, 0]} text="ATLAS · THE WHOLE DARK SKY" sub="EVERY NIGHT" color={BLUE} o={ramp(f, 14, 34)} />}
        <Label cam={cam} at={[-4, -1.7 + 0.5 * sh, 0]} text={mode === 'surveyor' && sh > 0.5 ? 'THE BLIND SPOT, SMALLER' : "STILL BLIND · TOWARD THE SUN"} color={RED} o={mode === 'atlas' ? ramp(f, 40, 60) : 1} />
        {mode === 'surveyor' && <Label cam={cam} at={[CRAFT[0], 1.05, 0]} text="NEO SURVEYOR" sub="FROM SPACE · IN INFRARED" color={AMBER} o={cr} />}
        <div style={{ position: 'absolute', right: 110, bottom: 90, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: '#6f7784' }}>NOT TO SCALE</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
