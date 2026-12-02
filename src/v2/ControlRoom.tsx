import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage, Cam } from '../scenes/Stage';
import { MocapCharacter } from '../scenes/Mocap';
import { keys } from '../lib/ease';
import { drawField, Mover } from './Survey';
import { Billboards, softTex, Puff, Env } from './Fx';
import { usePHHdri, usePHTex, usePHModel, tiled, fitBase, PBR } from '../lib/ph';

type Kit = { floor: PBR; wall: PBR; sky: THREE.Texture; desk: THREE.Group; desk2: THREE.Group; lamp: THREE.Group; laptop: THREE.Group; books: THREE.Group };
const Put: React.FC<{ o: THREE.Group; at: [number, number, number]; ry?: number }> = ({ o, at, ry = 0 }) => <primitive object={o} position={at} rotation={[0, ry, 0]} />;
import { mulberry32 } from '../lib/random';

/**
 * The observatory control room, at night and at dawn. One plaster figure (the observer) at a desk of monitors.
 * Modes: discover (cold open), act3 (back at −6:00), watch (the corridor on the wall, minutes to impact), dawn (an ordinary morning).
 */
export type RoomMode = 'discover' | 'act3' | 'watch' | 'dawn';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
type V3 = [number, number, number];

/** A canvas-backed texture redrawn every frame. */
const useCanvasTex = (w: number, h: number) => useMemo(() => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, g: c.getContext('2d')!, t };
}, [w, h]);

const MOVER: Mover = { x: 0.56, y: 0.47, dx: 0.016, dy: -0.006, mag: 0.6 };

const drawList = (g: CanvasRenderingContext2D, w: number, h: number, f: number, alert: boolean) => {
  g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h);
  g.font = '500 22px "IBM Plex Mono"'; g.fillStyle = '#7f93ad'; g.fillText('CANDIDATES · TONIGHT', 24, 40);
  const rows = ['P21kQ7a  V=21.4  main belt', 'P21kQ9c  V=20.9  main belt', 'P21kR02  V=22.1  main belt', 'P21kR1x  V=19.2  NEO?', 'P21kR3b  V=21.8  main belt', 'P21kR5m  V=22.3  known'];
  rows.forEach((r, i) => {
    const hot = alert && i === 3; const y = 86 + i * 36;
    if (hot) { g.fillStyle = `rgba(255,170,60,${0.25 + 0.15 * Math.sin(f * 0.3)})`; g.fillRect(14, y - 26, w - 28, 34); }
    g.fillStyle = hot ? '#ffcf8a' : '#5f7186'; g.fillText(r, 24, y);
  });
};
const drawChart = (g: CanvasRenderingContext2D, w: number, h: number, f: number) => {
  g.fillStyle = '#04070b'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1b2a3a'; g.lineWidth = 1;
  for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((w * i) / 8, 0); g.lineTo((w * i) / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, (h * i) / 8); g.lineTo(w, (h * i) / 8); g.stroke(); }
  g.strokeStyle = '#3c6c9c'; g.lineWidth = 2; g.beginPath();
  for (let x = 0; x <= w; x += 8) { const y = h * 0.75 - Math.sin(x / w * Math.PI) * h * 0.5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  g.fillStyle = '#ffb347'; const p = ((f * 0.6) % w); g.beginPath(); g.arc(p, h * 0.75 - Math.sin(p / w * Math.PI) * h * 0.5, 5, 0, Math.PI * 2); g.fill();
};
/** Wall display during the countdown: the impact corridor narrowing on a stylised map. */
const drawCorridor = (g: CanvasRenderingContext2D, w: number, h: number, f: number) => {
  g.fillStyle = '#050a10'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#13212e'; g.lineWidth = 1;
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo((w * i) / 12, 0); g.lineTo((w * i) / 12, h); g.stroke(); }
  for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(0, (h * i) / 7); g.lineTo(w, (h * i) / 7); g.stroke(); }
  g.fillStyle = '#0e1a24'; g.beginPath(); // a coastline
  g.moveTo(0, h * 0.62); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (0.6 + 0.06 * Math.sin(x * 0.011) + 0.03 * Math.sin(x * 0.037)));
  g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
  const narrow = 1 - Math.min(1, f / 200) * 0.6;
  g.save(); g.translate(w * 0.1, h * 0.15); g.rotate(0.32);
  g.fillStyle = 'rgba(255,60,40,0.22)'; g.fillRect(0, -h * 0.09 * narrow, w * 0.78, h * 0.18 * narrow);
  g.strokeStyle = '#ff5a3c'; g.lineWidth = 2; g.strokeRect(0, -h * 0.09 * narrow, w * 0.78, h * 0.18 * narrow);
  g.restore();
  g.fillStyle = '#ffd2c4'; g.beginPath(); g.arc(w * 0.74, h * 0.5, 6, 0, Math.PI * 2); g.fill();
  g.font = '600 26px Oswald'; g.fillText('CITY', w * 0.74 + 14, h * 0.5 + 8);
  g.font = '500 22px "IBM Plex Mono"'; g.fillStyle = '#ff8a70'; g.fillText('IMPACT CORRIDOR · PROBABILITY 100%', 24, 40);
};
/** The window: sky and the silhouettes of two domes on the ridge outside. */
const drawWindow = (g: CanvasRenderingContext2D, w: number, h: number, dawn: number) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  const top = new THREE.Color('#050913').lerp(new THREE.Color('#3b5b8f'), dawn);
  const mid = new THREE.Color('#0c1426').lerp(new THREE.Color('#c9a0a8'), dawn);
  const hor = new THREE.Color('#1b2236').lerp(new THREE.Color('#ffc27a'), dawn);
  sky.addColorStop(0, `#${top.getHexString()}`); sky.addColorStop(0.6, `#${mid.getHexString()}`); sky.addColorStop(0.82, `#${hor.getHexString()}`);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  if (dawn < 0.7) { g.fillStyle = `rgba(255,255,255,${0.8 * (1 - dawn)})`; for (let i = 0; i < 60; i++) { const x = (i * 97.3) % w, y = (i * 53.7) % (h * 0.55); g.fillRect(x, y, 1.6, 1.6); } }
  g.fillStyle = '#04060a';
  g.beginPath(); g.moveTo(0, h * 0.86); g.quadraticCurveTo(w * 0.5, h * 0.78, w, h * 0.84); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  const dome = (cx: number, r: number) => { g.beginPath(); g.arc(cx, h * 0.8, r, Math.PI, 0); g.lineTo(cx + r, h * 0.86); g.lineTo(cx - r, h * 0.86); g.fill(); };
  dome(w * 0.3, h * 0.12); dome(w * 0.72, h * 0.08);
};

const Screen: React.FC<{ tex: THREE.Texture; size: [number, number]; pos: V3; rotY?: number; glow?: number; tint?: string }> = ({ tex, size, pos, rotY = 0, glow = 1.6, tint = '#9cc4ff' }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0, -0.025]}><boxGeometry args={[size[0] + 0.04, size[1] + 0.04, 0.03]} /><meshStandardMaterial color="#0b0c0f" roughness={0.6} /></mesh>
    <mesh><planeGeometry args={size} /><meshBasicMaterial map={tex} toneMapped={false} color={new THREE.Color(glow, glow, glow)} /></mesh>
    <pointLight position={[0, 0, 0.35]} intensity={0.9 * glow} distance={3.2} decay={2} color={tint} />
  </group>
);

/** Volumetric light through the window: an open frustum swept from the window opening into the room, fading with distance. */
const SHAFT_DIR = new THREE.Vector3(-1.1, -0.75, 1.6).normalize();
const Shaft: React.FC<{ strength: number }> = ({ strength }) => {
  const { geo, mat } = useMemo(() => {
    const c = [[1.7, 0.84], [3.0, 0.84], [3.0, 2.48], [1.7, 2.48]].map(([x, y]) => new THREE.Vector3(x, y, -2.55));
    const L = 3.6; const far = c.map((p) => p.clone().addScaledVector(SHAFT_DIR, L));
    const pos: number[] = []; const fade: number[] = []; const idx: number[] = [];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4], a2 = far[i], b2 = far[(i + 1) % 4]; const o = pos.length / 3;
      [a, b, b2, a2].forEach((p) => pos.push(p.x, p.y, p.z)); fade.push(1, 1, 0, 0);
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('fade', new THREE.Float32BufferAttribute(fade, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      uniforms: { uS: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float fade; varying float vF; void main(){ vF = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uS; varying float vF; void main(){ gl_FragColor = vec4(vec3(1.0,0.72,0.45) * uS * vF * vF, 1.0); }',
    });
    return { geo: g, mat: m };
  }, []);
  mat.uniforms.uS.value = strength;
  return strength > 0 ? <mesh geometry={geo} material={mat} /> : null;
};
/** Dust drifting in the room's air; it only shows where light catches it. */
const Dust: React.FC<{ f: number; warm: number }> = ({ f, warm }) => {
  const motes = useMemo(() => { const r = mulberry32(88); return Array.from({ length: 220 }, () => ({ p: new THREE.Vector3(-1 + r() * 4, 0.3 + r() * 2.4, -2.4 + r() * 3.2), ph: r() * 6.28, s: 0.004 + r() * 0.01 })); }, []);
  const puffs: Puff[] = motes.map((m) => {
    const p = m.p.clone().add(new THREE.Vector3(Math.sin(f * 0.01 + m.ph) * 0.12, Math.sin(f * 0.007 + m.ph * 2) * 0.08 - ((f * 0.0008) % 0.3), Math.cos(f * 0.009 + m.ph) * 0.1));
    // brighter inside the window's beam
    const rel = p.clone().sub(new THREE.Vector3(2.35, 1.65, -2.55)); const along = rel.dot(SHAFT_DIR); const off = rel.clone().addScaledVector(SHAFT_DIR, -along).length();
    const inBeam = along > 0 && along < 3.6 ? Math.max(0, 1 - off / (0.85 + along * 0.05)) * (1 - along / 3.6) : 0;
    const lit = (warm > 0 ? 0.06 : 0.035) + inBeam * 2.5 * warm;
    return { p, size: m.s, c: warm > 0 ? [lit * 1.4, lit * 1.05, lit * 0.7] : [lit * 0.7, lit * 0.85, lit * 1.3], a: 0.8 };
  });
  return <Billboards puffs={puffs} max={220} map={softTex()} additive toneMapped={false} renderOrder={3} />;
};

const Room: React.FC<{ mode: RoomMode; f: number; dur: number; kit: Kit }> = ({ mode, f, dur, kit }) => {
  const mon = useCanvasTex(960, 540), list = useCanvasTex(480, 300), chart = useCanvasTex(480, 300), wall = useCanvasTex(1280, 720), win = useCanvasTex(512, 640);
  const alert = mode !== 'dawn';
  const dawn = mode === 'dawn' ? interpolate(f, [0, dur], [0.75, 1], clamp) : mode === 'watch' ? 0.45 : 0.08;
  // draw this frame's screen contents
  const k = Math.floor(f / 14) % 4;
  drawField(mon.g, 960, 540, { seed: mode === 'act3' ? 19 : 7, k: mode === 'dawn' ? 0 : k, t: f, movers: mode === 'dawn' ? [] : [MOVER], twilight: mode === 'act3' ? 1 : 0, zoom: 1.2 });
  if (alert && mode !== 'watch') { const g = mon.g; g.strokeStyle = '#ffb347'; g.lineWidth = 3; g.beginPath(); g.arc(((MOVER.x + MOVER.dx * k - 0.5) * 1.2 + 0.5) * 960, ((MOVER.y + MOVER.dy * k - 0.5) * 1.2 + 0.5) * 540, 24, 0, Math.PI * 2); g.stroke(); }
  drawList(list.g, 480, 300, f, alert); drawChart(chart.g, 480, 300, f);
  if (mode === 'watch') drawCorridor(wall.g, 1280, 720, f); else drawField(wall.g, 1280, 720, { seed: 11, k: 0, t: 0, zoom: 0.8 });
  drawWindow(win.g, 512, 640, dawn);
  for (const x of [mon, list, chart, wall, win]) x.t.needsUpdate = true;
  const wallGlow = mode === 'watch' ? 1.5 : 0.55;
  const sun = mode === 'dawn' ? interpolate(f, [0, dur], [0.6, 1.4], clamp) : 0;
  return (
    <group>
      {/* floor, walls, ceiling */}
      <Env tex={kit.sky} k={mode === 'dawn' ? 0.35 : 0.08} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[12, 12]} /><meshStandardMaterial {...tiled(kit.floor, 5, 5)} color="#8a8e94" roughness={1} /></mesh>
      <mesh position={[0, 1.5, -2.6]} receiveShadow><planeGeometry args={[12, 3]} /><meshStandardMaterial {...tiled(kit.wall, 4, 1)} color={mode === 'dawn' ? '#6f747c' : '#383b41'} roughness={1} /></mesh>
      <mesh position={[-3.2, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[8, 3]} /><meshStandardMaterial {...tiled(kit.wall, 3, 1)} color={mode === 'dawn' ? '#6a6f77' : '#34373c'} roughness={1} /></mesh>
      <mesh position={[0, 3, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[12, 12]} /><meshStandardMaterial color="#0c0d10" /></mesh>
      {/* window in the right part of the back wall */}
      <mesh position={[2.35, 1.65, -2.58]}><planeGeometry args={[1.3, 1.62]} /><meshBasicMaterial map={win.t} toneMapped={false} color={new THREE.Color(1.3 + sun, 1.3 + sun * 0.8, 1.3 + sun * 0.5)} /></mesh>
      {/* dawn light falling through the window onto the floor */}
      {sun > 0 && <mesh position={[1.7, 0.012, -1.2]} rotation={[-Math.PI / 2, 0, 0.5]}><planeGeometry args={[1.1, 2.6]} /><meshBasicMaterial color="#ffb877" transparent opacity={0.10 * sun} toneMapped={false} /></mesh>}
      {[[2.35, 2.48, 1.42, 0.06], [2.35, 0.82, 1.42, 0.06], [1.67, 1.65, 0.06, 1.72], [3.03, 1.65, 0.06, 1.72], [2.35, 1.65, 0.04, 1.62]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, -2.56]}><boxGeometry args={[w, h, 0.05]} /><meshStandardMaterial color="#0d0e11" /></mesh>
      ))}
      <Shaft strength={sun * 0.1} />
      <Dust f={f} warm={sun} />
      {/* wall display */}
      <Screen tex={wall.t} size={[2.3, 1.29]} pos={[-0.55, 1.95, -2.55]} glow={wallGlow} tint={mode === 'watch' ? '#ff6a50' : '#7fa6ff'} />
      {/* desk and monitors */}
      {/* two real office desks under the monitors, a lamp, a laptop and books */}
      <Put o={kit.desk} at={[-0.72, 0, -1.28]} />
      <Put o={kit.desk2} at={[0.72, 0, -1.28]} />
      <Put o={kit.lamp} at={[1.22, 0.75, -1.45]} ry={-2.4} />
      <Put o={kit.laptop} at={[-1.18, 0.75, -1.12]} ry={0.5} />
      <Put o={kit.books} at={[1.3, 0.75, -1.5]} ry={0.2} />
      <Screen tex={list.t} size={[0.56, 0.35]} pos={[-0.72, 1.06, -1.38]} rotY={0.32} glow={1.2} />
      <Screen tex={mon.t} size={[0.72, 0.405]} pos={[0, 1.1, -1.5]} glow={(mode === 'dawn' ? 1.0 : 1.5) * (1 + 0.05 * Math.sin(f * 1.7) * Math.sin(f * 0.43))} />
      <Screen tex={chart.t} size={[0.56, 0.35]} pos={[0.72, 1.06, -1.38]} rotY={-0.32} glow={1.2} />
      <mesh position={[0, 0.775, -1.02]}><boxGeometry args={[0.46, 0.02, 0.15]} /><meshStandardMaterial color="#2c2f35" /></mesh>
      <mesh position={[0.4, 0.78, -1.0]}><cylinderGeometry args={[0.04, 0.035, 0.1, 16]} /><meshStandardMaterial color="#d8d2c4" roughness={0.4} /></mesh>
      {/* the observer: plaster, at the desk, eyes on the centre monitor (or the wall display) */}
      <MocapCharacter file="sketchfab/man_rigged.glb" height={1.78} source="mixamo/Standing_Idle.fbx" time={1.2} plaster smooth lockXZ
        position={[0.12, 0, -0.62]} rotationY={Math.PI + (mode === 'watch' ? 0.25 : 0.05)} relaxHands={0.35}
        lookAt={{ target: mode === 'watch' ? [-0.55, 1.95, -2.55] : [0, 1.1, -1.5], weight: 1 }} />
      {/* light */}
      <ambientLight intensity={0.05 + sun * 0.3} color={sun > 0 ? '#ffd9b0' : '#8fa6c8'} />
      <pointLight position={[0.45, 1.05, -0.9]} intensity={mode === 'dawn' ? 0.4 : 1.1} distance={2.5} decay={2} color="#ffbf80" />
      {sun > 0 && <directionalLight position={[3.2, 2.2, -4.5]} intensity={sun * 4.0} color="#ffc48a" castShadow shadow-mapSize={[2048, 2048]} />}
      <pointLight position={[2.3, 1.6, -2.0]} intensity={0.5 + dawn * 2.0} distance={4} decay={2} color={dawn > 0.5 ? '#ffc690' : '#6f87b8'} />
    </group>
  );
};

const CAMS: Record<RoomMode, (f: number, d: number) => Cam> = {
  // over the shoulder, slow push toward the monitor
  discover: (f, d) => ({ pos: [keys(f, [0, d], [1.55, 1.2]), 1.62, keys(f, [0, d], [1.6, 1.1])], target: [-0.1, 1.15, -1.45], fov: 38 }),
  // from the screens, low: the face lit by the monitors as the six hours start
  act3: (f, d) => ({ pos: [keys(f, [0, d], [0.08, 0.02]), keys(f, [0, d], [0.92, 0.96]), keys(f, [0, d], [-1.3, -1.22])], target: [0.1, 1.5, -0.6], fov: 46 }),
  // behind her, wide: the corridor on the wall, the figure dark against it
  watch: (f, d) => ({ pos: [keys(f, [0, d], [0.9, 0.75]), 1.45, keys(f, [0, d], [2.6, 2.2])], target: [-0.3, 1.55, -2.4], fov: 42 }),
  // side view, the window glowing, slow drift
  dawn: (f, d) => ({ pos: [keys(f, [0, d], [-2.2, -2.0]), 1.4, keys(f, [0, d], [0.3, 0.1])], target: [0.8, 1.25, -1.6], fov: 44 }),
};

export const ShotControlRoom: React.FC<{ dur: number; mode: RoomMode }> = ({ dur, mode }) => {
  const f = useCurrentFrame();
  const floor = usePHTex('concrete_floor_02'), wall = usePHTex('brushed_concrete'), sky = usePHHdri('winter_sky');
  const deskG = usePHModel('metal_office_desk'), lampG = usePHModel('desk_lamp_arm_01'), lapG = usePHModel('classic_laptop'), bookG = usePHModel('book_encyclopedia_set_01');
  const kit = useMemo(() => (floor && wall && sky && deskG && lampG && lapG && bookG ? {
    floor, wall, sky, desk: fitBase(deskG, 0.75)!, desk2: fitBase(deskG, 0.75)!, lamp: fitBase(lampG, 0.48)!, laptop: fitBase(lapG, 0.24)!, books: fitBase(bookG, 0.2)!,
  } : null), [floor, wall, sky, deskG, lampG, lapG, bookG]);
  if (!kit) return null;
  return (
    <AbsoluteFill>
      <Stage cam={CAMS[mode](f, dur)} bloom={0.9} bloomThreshold={0.6} background="#030406">
        <Room mode={mode} f={f} dur={dur} kit={kit} />
      </Stage>
    </AbsoluteFill>
  );
};
