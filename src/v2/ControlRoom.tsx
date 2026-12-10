import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage, Cam } from '../scenes/Stage';
import { MocapCharacter, setSilhouetteRim } from '../scenes/Mocap';
import { keys } from '../lib/ease';
import { drawField, Mover } from './Survey';
import { Billboards, softTex, Puff, Env } from './Fx';
import { usePHHdri, usePHTex, usePHModel, tiled, fitBase, PBR, useTexFile } from '../lib/ph';

/** The window's view: the right-hand half of the ESO photo (the Unit Telescopes and the stars), cropped to the window's shape. */
const windowView = (t: THREE.Texture, day = false) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.ClampToEdgeWrapping; if (day) { c.repeat.set(0.78, 0.73); c.offset.set(0.1, 0.16); } else { c.repeat.set(0.7, 0.88); c.offset.set(0.28, 0.06); } c.needsUpdate = true; return c; };

type Kit = { floor: PBR; wall: PBR; sky: THREE.Texture; view: THREE.Texture; desk: THREE.Group; desk2: THREE.Group; desk3: THREE.Group; lamp: THREE.Group; laptop: THREE.Group; books: THREE.Group;
  shelves: THREE.Group; drawers: THREE.Group; clock: THREE.Group; pads: THREE.Group; pads2: THREE.Group; stationery: THREE.Group; clip: THREE.Group; plant: THREE.Group; radio: THREE.Group; chair: THREE.Group; binders: THREE.Group; tubes: THREE.Group; tubes2: THREE.Group; print: THREE.Texture };
const Put: React.FC<{ o: THREE.Group; at: [number, number, number]; ry?: number }> = ({ o, at, ry = 0 }) => <primitive object={o} position={at} rotation={[0, ry, 0]} />;
import { mulberry32 } from '../lib/random';

/**
 * The observatory control room, at night and at dawn. One plaster figure (the observer) at a desk of monitors.
 * Modes: discover (cold open), act3 (back at −6:00), watch (the corridor on the wall, minutes to impact), dawn (an ordinary morning).
 */
export type RoomMode = 'discover' | 'act3' | 'watch' | 'dawn' | 'list';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
type V3 = [number, number, number];

/** A canvas-backed texture redrawn every frame. */
const useCanvasTex = (w: number, h: number) => useMemo(() => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, g: c.getContext('2d')!, t };
}, [w, h]);

const MOVER: Mover = { x: 0.56, y: 0.47, dx: 0.016, dy: -0.006, mag: 0.6 };

/** The laptop: a terminal printing the orbit fit as observations come in (its screen was a blank panel). */
export const drawTerm = (g: CanvasRenderingContext2D, w: number, h: number, f: number, mode: RoomMode) => {
  g.fillStyle = '#050a07'; g.fillRect(0, 0, w, h);
  const lines = mode === 'dawn'
    ? ['$ nightly_summary --date today', 'fields observed ....... 612', 'candidates ............ 4,118', 'new NEOs .............. 2', 'follow-up queued ...... 2', 'status: normal', '$ _']
    : ['$ orbfit P21kR1x --obs 4', 'obs  1  02:12:40  19.21', 'obs  2  02:15:56  19.20', 'obs  3  02:19:12  19.22', 'obs  4  02:22:28  19.19', 'fitting ......... done', 'MOID   0.00002 AU', 'IMPACT PROB  ' + (mode === 'act3' ? '0.11' : mode === 'watch' ? '1.00' : '-- '), 'POSTING TO NEOCP', '$ _'];
  const n = mode === 'dawn' ? lines.length : Math.min(lines.length, 3 + Math.floor(f / 9));
  g.font = '500 26px "IBM Plex Mono", monospace';
  lines.slice(0, n).forEach((l, i) => { g.fillStyle = /IMPACT|MOID|POSTING/.test(l) && mode !== 'dawn' ? '#ffb347' : '#8fd6a2'; g.fillText(i === n - 1 && Math.floor(f / 15) % 2 ? l.replace('_', ' ') : l, 22, 42 + i * 34); });
  // scanlines
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
};

export const drawList = (g: CanvasRenderingContext2D, w: number, h: number, f: number, alert: boolean) => {
  g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h);
  g.font = '500 22px "IBM Plex Mono"'; g.fillStyle = '#7f93ad'; g.fillText('CANDIDATES · TONIGHT', 24, 40);
  const rows = ['P21kQ7a  V=21.4  main belt', 'P21kQ9c  V=20.9  main belt', 'P21kR02  V=22.1  main belt', 'P21kR1x  V=19.2  NEO?', 'P21kR3b  V=21.8  main belt', 'P21kR5m  V=22.3  known'];
  rows.forEach((r, i) => {
    const hot = alert && i === 3; const y = 86 + i * 36;
    if (hot) { g.fillStyle = `rgba(255,170,60,${0.25 + 0.15 * Math.sin(f * 0.3)})`; g.fillRect(14, y - 26, w - 28, 34); }
    g.fillStyle = hot ? '#ffcf8a' : '#5f7186'; g.fillText(r, 24, y);
  });
};
/** Round 29c: the public confirmation list as a page on the centre monitor (dramatization; not the real site's design). The new
 *  object drops in at the top, then follow-up requests arrive from observatories west of the discovery, where dawn comes later. */
export const drawNeocp = (g: CanvasRenderingContext2D, w: number, h: number, f: number) => {
  const sm = (a: number, b: number) => { const x = Math.min(1, Math.max(0, (f - a) / (b - a))); return x * x * (3 - 2 * x); };
  g.fillStyle = '#0a111d'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#18263c'; g.fillRect(0, 0, w, 96);
  g.font = '600 44px "IBM Plex Mono", monospace'; g.fillStyle = '#ffffff'; g.fillText('NEO CONFIRMATION LIST', 48, 64);
  g.font = '400 30px "IBM Plex Mono", monospace'; g.fillStyle = '#9fb3c8'; g.textAlign = 'right'; g.fillText('PUBLIC · UPDATED 04:5' + (f < 22 ? '1' : '3'), w - 48, 62); g.textAlign = 'left';
  const cols = [48, 420, 700, 930, 1210];
  g.font = '500 30px "IBM Plex Mono", monospace'; g.fillStyle = '#7d8ca1'; ['OBJECT', 'POSTED', 'MAG', 'NEO SCORE', ''].forEach((t, i) => g.fillText(t, cols[i], 160));
  g.fillStyle = '#2c3a50'; g.fillRect(40, 182, w - 80, 2);
  const rows = [['A11bQ3z', '03:10', '21.8', '41'], ['C44kT9a', '02:47', '22.1', '12'], ['ZTF0bF2', '01:58', '20.9', '63'], ['P21kM0c', '00:31', '21.4', '8'], ['K25Wq7e', '23:02', '22.0', '27'], ['P21kJ4r', '22:40', '21.6', '19']];
  const drop = sm(18, 34); const RH = 104, top = 250;
  rows.forEach((r, i) => { const y = top + (i + drop) * RH; if (y > h - 20) return; g.font = '400 50px "IBM Plex Mono", monospace'; g.fillStyle = '#8b99ad'; r.forEach((c, j) => g.fillText(c, cols[j], y)); g.fillStyle = '#1c2738'; g.fillRect(40, y + 34, w - 80, 1); });
  if (drop > 0) {
    const y = top; g.globalAlpha = drop;
    g.fillStyle = `rgba(255,178,74,${0.2 + 0.07 * Math.sin(f * 0.35)})`; g.fillRect(40, y - 64, w - 80, 96);
    g.fillStyle = '#ffb24a'; g.fillRect(40, y - 64, 10, 96);
    g.font = '700 54px "IBM Plex Mono", monospace'; g.fillStyle = '#ffd59e'; ['P21kR1x', '04:52', '19.2', '100'].forEach((c, j) => g.fillText(c, cols[j], y));
    g.fillStyle = '#c0392b'; g.fillRect(cols[4], y - 46, 150, 62); g.font = '700 40px "IBM Plex Mono", monospace'; g.fillStyle = '#fff'; g.fillText('NEW', cols[4] + 30, y);
    g.globalAlpha = 1;
  }
  // follow-up requests: a side panel
  const px = 1440; g.fillStyle = '#111c2e'; g.fillRect(px, 120, w - px - 40, h - 160);
  g.font = '600 28px "IBM Plex Mono", monospace'; g.fillStyle = '#7d8ca1'; g.fillText('FOLLOW-UP', px + 24, 170);
  ['ANTALYA', 'CRETE', 'CALAR ALTO', 'LA SAGRA', 'TENERIFE', 'LA PALMA'].forEach((o, i) => {
    const a = sm(44 + i * 14, 52 + i * 14); if (a <= 0) return; g.globalAlpha = a;
    g.font = '500 38px "IBM Plex Mono", monospace'; g.fillStyle = '#ffb24a'; g.fillText('→', px + 24, 240 + i * 66); g.fillStyle = '#dfe6ef'; g.fillText(o, px + 70, 240 + i * 66); g.globalAlpha = 1;
  });
  // a cursor hovering the new row
  const cx = 300 + 40 * sm(30, 60), cy = top - 10 + 6 * sm(30, 60);
  if (f > 30) { g.fillStyle = '#f4f6f8'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + 44); g.lineTo(cx + 12, cy + 33); g.lineTo(cx + 22, cy + 54); g.lineTo(cx + 30, cy + 50); g.lineTo(cx + 20, cy + 30); g.lineTo(cx + 36, cy + 30); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); }
  // the screen's own texture: faint scanlines
  g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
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
export const drawCorridor = (g: CanvasRenderingContext2D, w: number, h: number, f: number) => {
  g.fillStyle = '#050a10'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#13212e'; g.lineWidth = 1;
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo((w * i) / 12, 0); g.lineTo((w * i) / 12, h); g.stroke(); }
  for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(0, (h * i) / 7); g.lineTo(w, (h * i) / 7); g.stroke(); }
  g.fillStyle = '#0e1a24'; g.beginPath(); // a coastline
  g.moveTo(0, h * 0.62); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (0.6 + 0.06 * Math.sin(x * 0.011) + 0.03 * Math.sin(x * 0.037)));
  g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
  // the corridor as the orbit solutions draw it: a cloud of predicted impact points along the ground track, tightening as
  // the observations pile up, densest along the centre line; the line itself glows faintly
  const narrow = 1 - Math.min(1, f / 200) * 0.6;
  const x0 = w * 0.06, y0 = h * 0.2, x1 = w * 0.74, y1 = h * 0.5; const L = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
  const band = g.createLinearGradient(x0 + nx * h * 0.12, y0 + ny * h * 0.12, x0 - nx * h * 0.12, y0 - ny * h * 0.12);
  band.addColorStop(0, 'rgba(255,70,40,0)'); band.addColorStop(0.5, `rgba(255,70,40,${0.16 + 0.1 * (1 - narrow)})`); band.addColorStop(1, 'rgba(255,70,40,0)');
  g.save(); g.translate(x0, y0); g.rotate(Math.atan2(uy, ux)); g.scale(1, narrow); g.fillStyle = band;
  g.translate(-x0, -y0); g.fillRect(x0 - 40, y0 - h * 0.12, L + 140, h * 0.24); g.restore();
  const r = mulberry32(5);
  for (let i = 0; i < 900; i++) {
    const t = r(), gauss = (r() + r() + r() - 1.5) * 1.15, along = (r() - 0.5) * 0.04;
    const d = gauss * h * 0.085 * narrow * (0.5 + 0.5 * t); // the cloud is wider uprange
    const px = x0 + ux * (t + along) * L * 1.12 + nx * d, py = y0 + uy * (t + along) * L * 1.12 + ny * d;
    const a = 0.35 + 0.5 * Math.exp(-gauss * gauss);
    g.fillStyle = `rgba(255,${120 + Math.round(80 * Math.exp(-gauss * gauss))},${90},${a})`; g.fillRect(px - 1.4, py - 1.4, 2.8, 2.8);
  }
  g.strokeStyle = 'rgba(255,210,190,0.75)'; g.lineWidth = 2; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + ux * 60, y1 + uy * 60); g.stroke(); g.setLineDash([]);
  g.strokeStyle = 'rgba(255,210,190,0.9)'; g.lineWidth = 2; g.beginPath(); g.arc(x1, y1, 26 + 6 * Math.sin(f * 0.3), 0, Math.PI * 2); g.stroke();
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
    const lit = (warm > 0 ? 0.06 : 0.01) + inBeam * 2.5 * warm;
    return { p, size: m.s, c: warm > 0 ? [lit * 1.4, lit * 1.05, lit * 0.7] : [lit * 0.7, lit * 0.85, lit * 1.3], a: 0.8 };
  });
  return <Billboards puffs={puffs} max={220} map={softTex()} additive toneMapped={false} renderOrder={3} />;
};

const Room: React.FC<{ mode: RoomMode; f: number; dur: number; kit: Kit }> = ({ mode, f, dur, kit }) => {
  const print = kit.print;
  const MW = mode === 'list' ? 1920 : 960, MH = mode === 'list' ? 1080 : 540;
  const mon = useCanvasTex(MW, MH), list = useCanvasTex(480, 300), chart = useCanvasTex(480, 300), wall = useCanvasTex(1280, 720), win = useCanvasTex(512, 640);
  const term = useCanvasTex(512, 384);
  // the laptop's screen panel shows the terminal (planar UVs over the panel, an unlit, slightly dimmed glow)
  useMemo(() => {
    kit.laptop.traverse((o) => {
      const m = o as THREE.Mesh; const mat = m.material as THREE.Material | undefined;
      if (!m.isMesh || !mat || mat.name !== 'classic_laptop_screen') return;
      const g = m.geometry; g.computeBoundingBox(); const b = g.boundingBox!; const pos = g.attributes.position;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv[i * 2] = (pos.getX(i) - b.min.x) / (b.max.x - b.min.x); uv[i * 2 + 1] = (pos.getY(i) - b.min.y) / (b.max.y - b.min.y); }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      m.material = new THREE.MeshBasicMaterial({ map: term.t, color: new THREE.Color(0.8, 0.8, 0.8), toneMapped: false, name: 'classic_laptop_screen' });
    });
  }, [kit.laptop, term]);
  const alert = mode !== 'dawn';
  const dawn = mode === 'dawn' ? interpolate(f, [0, dur], [0.75, 1], clamp) : mode === 'watch' ? 0.45 : 0.08;
  // draw this frame's screen contents
  const k = Math.floor(f / 14) % 4;
  if (mode === 'list') drawNeocp(mon.g, MW, MH, f); else drawField(mon.g, 960, 540, { seed: mode === 'act3' ? 19 : 7, k: mode === 'dawn' ? 0 : k, t: f, movers: mode === 'dawn' ? [] : [MOVER], twilight: mode === 'act3' ? 1 : 0, zoom: 1.2 });
  if (alert && mode !== 'watch' && mode !== 'list') { const g = mon.g; g.strokeStyle = '#ffb347'; g.lineWidth = 3; g.beginPath(); g.arc(((MOVER.x + MOVER.dx * k - 0.5) * 1.2 + 0.5) * 960, ((MOVER.y + MOVER.dy * k - 0.5) * 1.2 + 0.5) * 540, 24, 0, Math.PI * 2); g.stroke(); }
  drawList(list.g, 480, 300, f, alert); drawChart(chart.g, 480, 300, f);
  if (mode === 'watch') drawCorridor(wall.g, 1280, 720, f); else drawField(wall.g, 1280, 720, { seed: 11, k: 0, t: 0, zoom: 0.8 });
  drawWindow(win.g, 512, 640, dawn); drawTerm(term.g, 512, 384, f, mode);
  for (const x of [mon, list, chart, wall, win, term]) x.t.needsUpdate = true;
  const wallGlow = mode === 'watch' ? 1.5 : 0.55;
  const sun = mode === 'dawn' ? interpolate(f, [0, dur], [0.6, 1.4], clamp) : 0;
  return (
    <group>
      {/* floor, walls, ceiling */}
      <Env tex={kit.sky} k={mode === 'dawn' ? 0.35 : 0.08} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[12, 12]} /><meshStandardMaterial {...tiled(kit.floor, 8, 8)} color="#6d7178" roughness={1} /></mesh>
      {/* back wall, with the window opening (x 1.02..3.68, y 0.82..2.48) */}
      {[[-2.49, 1.5, 7.02, 3], [6.84, 1.5, 6.32, 3], [2.35, 0.41, 2.66, 0.82], [2.35, 2.74, 2.66, 0.52]].map(([x, y, w, h], i) => (
        <mesh key={`w${i}`} position={[x, y, -2.6]} receiveShadow><planeGeometry args={[w, h]} /><meshStandardMaterial {...tiled(kit.wall, Math.max(1, Math.round(w / 2.5)), 1)} color={mode === 'dawn' ? '#8a8378' : '#4a4642'} roughness={1} /></mesh>
      ))}
      {/* left wall, with a doorway (z -0.55..0.35, up to 2.1 m) onto a lit corridor: a second, warm source that gives the dark
          left of the room a shape (without it the left third of the establishing shot was a black void) */}
      {[[-2.275, 1.5, 3.45, 3], [2.175, 1.5, 3.65, 3], [-0.1, 2.55, 0.9, 0.9]].map(([z, y, w, h], i) => (
        <mesh key={`lw${i}`} position={[-3.2, y, z]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[w, h]} /><meshStandardMaterial {...tiled(kit.wall, Math.max(1, Math.round(w / 2.6)), 1)} color={mode === 'dawn' ? '#837c72' : '#45413d'} roughness={1} /></mesh>
      ))}
      {[[-0.57, 1.05, 0.05, 2.1], [0.37, 1.05, 0.05, 2.1], [-0.1, 2.12, 0.99, 0.05]].map(([z, y, w, h], i) => (
        <mesh key={`df${i}`} position={[-3.2, y, z]}><boxGeometry args={[0.14, h, w]} /><meshStandardMaterial color="#8d8a83" roughness={0.6} /></mesh>
      ))}
      {/* the corridor: its far wall, a fluorescent tube, and the light it throws through the door */}
      <mesh position={[-4.5, 1.5, -0.1]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[6, 3]} /><meshStandardMaterial {...tiled(kit.wall, 2, 1)} color={mode === 'dawn' ? '#9a958c' : '#7d7a72'} roughness={1} /></mesh>
      <mesh position={[-3.85, 2.96, -0.1]}><boxGeometry args={[0.12, 0.04, 1.25]} /><meshBasicMaterial color="#fff6e4" toneMapped={false} /></mesh>
      <pointLight position={[-3.85, 2.6, -0.1]} intensity={mode === 'dawn' ? 2 : 7} distance={1.5} decay={1} color="#ffe9c8" />
      <CorridorSpill k={mode === 'dawn' ? 0.35 : 1} />
      <mesh position={[0, 3, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[12, 12]} /><meshStandardMaterial {...tiled(kit.wall, 4, 4)} color={mode === 'dawn' ? '#5d5852' : '#1c1b1a'} roughness={1} /></mesh>
      <mesh position={[4.4, 1.5, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[8, 3]} /><meshStandardMaterial {...tiled(kit.wall, 3, 1)} color={mode === 'dawn' ? '#837c72' : '#45413d'} roughness={1} /></mesh>
      {/* a framed print on the right wall (round 5: the right third of the room was dead wall): Rubin's first-look image of the
          Trifid and Lagoon nebulae, the kind of picture an observatory hangs */}
      <group position={[4.37, 1.6, -1.45]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0, -0.012]} castShadow receiveShadow><boxGeometry args={[1.62, 1.04, 0.03]} /><meshStandardMaterial color="#141414" roughness={0.6} /></mesh>
        <mesh position={[0, 0, 0.005]}><planeGeometry args={[1.5, 0.92]} /><meshStandardMaterial map={print} roughness={0.35} metalness={0} envMapIntensity={0.4} /></mesh>
      </group>
      {/* window in the right part of the back wall */}
      {/* the real observatory outside: ESO's Very Large Telescope on Paranal under the stars (ESO/M. Claro, CC BY 4.0) */}
      <mesh position={[2.35, 1.65, -2.7]}><planeGeometry args={[2.6, 1.62]} /><meshBasicMaterial map={kit.view} toneMapped={false} color={new THREE.Color(...(mode === 'dawn' ? [0.95 + sun * 0.1, 0.92 + sun * 0.08, 0.88] : mode === 'watch' ? [0.62, 0.66, 0.8] : [0.42, 0.46, 0.62]) as [number, number, number])} /></mesh>
      {/* dawn light falling through the window onto the floor */}
      {[[2.35, 2.48, 2.72, 0.06], [2.35, 0.82, 2.72, 0.06], [1.02, 1.65, 0.06, 1.72], [3.68, 1.65, 0.06, 1.72], [1.8, 1.65, 0.04, 1.62], [2.9, 1.65, 0.04, 1.62]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, -2.56]}><boxGeometry args={[w, h, 0.05]} /><meshStandardMaterial color="#0d0e11" /></mesh>
      ))}
      <Shaft strength={sun * 0.035} />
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
      {/* the clutter of a working night: a third desk, shelves of binders, notepads, a radio, a clock, a plant */}
      <Put o={kit.desk3} at={[-2.45, 0, -1.35]} ry={Math.PI / 2} />
      <Put o={kit.shelves} at={[-2.75, 0, 0.7]} ry={Math.PI / 2} />
      <Put o={kit.binders} at={[-2.72, 1.02, 0.7]} ry={Math.PI / 2} />
      <Put o={kit.radio} at={[-2.4, 0.755, -1.75]} ry={Math.PI / 2} />
      <Put o={kit.drawers} at={[1.75, 0, -2.25]} />
      <Put o={kit.plant} at={[3.9, 0, -2.2]} ry={0.6} />
      <Put o={kit.pads} at={[-0.35, 0.755, -1.0]} ry={0.25} />
      <Put o={kit.pads2} at={[-2.4, 0.755, -1.0]} ry={1.2} />
      <Put o={kit.stationery} at={[0.95, 0.755, -1.05]} ry={-0.4} />
      <Put o={kit.clip} at={[-2.55, 0.755, -1.3]} ry={0.3} />
      <Put o={kit.chair} at={[-1.55, 0, -0.35]} ry={2.2} />
      {/* on open wall left of the display (behind its edge only a chrome sliver of it showed, read as a stray sphere) */}
      <group position={[-2.2, 2.2, -2.57]}><Put o={kit.clock} at={[0, 0, 0]} /></group>
      <Put o={kit.tubes} at={[-0.6, 2.86, -0.9]} />
      <Put o={kit.tubes2} at={[1.8, 2.86, -0.9]} />
      <Screen tex={list.t} size={[0.56, 0.35]} pos={[-0.72, 1.06, -1.38]} rotY={0.32} glow={1.2} />
      <Screen tex={mon.t} size={[0.72, 0.405]} pos={[0, 1.1, -1.5]} glow={(mode === 'dawn' ? 1.0 : mode === 'list' ? 1.05 : 1.5) * (1 + 0.05 * Math.sin(f * 1.7) * Math.sin(f * 0.43))} />
      <Screen tex={chart.t} size={[0.56, 0.35]} pos={[0.72, 1.06, -1.38]} rotY={-0.32} glow={1.2} />
      <mesh position={[0, 0.775, -1.02]}><boxGeometry args={[0.46, 0.02, 0.15]} /><meshStandardMaterial color="#2c2f35" /></mesh>
      <mesh position={[0.4, 0.78, -1.0]}><cylinderGeometry args={[0.04, 0.035, 0.1, 16]} /><meshStandardMaterial color="#d8d2c4" roughness={0.4} /></mesh>
      {/* the observer: plaster, at the desk, eyes on the centre monitor (or the wall display) */}
      {mode !== 'list' && <MocapCharacter file="sketchfab/man_rigged.glb" height={1.78} source={mode === 'watch' ? 'mixamo/Looking_Up_alt.fbx' : 'mixamo/Standing_Idle.fbx'} time={mode === 'watch' ? 3.0 : 1.2} plaster smooth silhouette lockXZ
        position={[0.12, 0, -0.62]} rotationY={Math.PI + (mode === 'watch' ? 0.25 : 0.05)} relaxHands={mode === 'dawn' ? 0.75 : 0.35}
        lookAt={{ target: mode === 'watch' ? [-0.55, 1.95, -2.55] : [0, 1.1, -1.5], weight: 1 }} />}
      {/* light */}
      {(() => { // the rim on the observer's edges: from the window at dawn, from the wall display in the watch, from the monitors otherwise
        if (mode === 'dawn') setSilhouetteRim([2.2, 0.6, -2.1], '#ffb27a', 1.6);
        else if (mode === 'watch') setSilhouetteRim([-0.67, 0.6, -1.9], '#ff6a50', 0.7);
        else if (mode === 'act3') setSilhouetteRim([2.2, 0.6, -2.1], '#9db8ff', 0.6);
        else setSilhouetteRim([0, 0.25, -1], '#86a8ff', 0.3);
        return null;
      })()}
      <ambientLight intensity={0.05 + sun * 0.3} color={sun > 0 ? '#ffd9b0' : '#8fa6c8'} />
      <pointLight position={[0.45, 1.05, -0.9]} intensity={mode === 'dawn' ? 0.4 : 1.1} distance={2.5} decay={2} color="#ffbf80" />
      {sun > 0 && <directionalLight position={[3.2, 2.2, -4.5]} intensity={sun * 4.0} color="#ffc48a" castShadow shadow-mapSize={[2048, 2048]} shadow-radius={5} shadow-bias={-0.0005} />}
      {sun > 0 && <hemisphereLight args={['#ffd9b0', '#3a3028', 0.25 * sun]} />}
      {/* cold spill from the window on the right wall */}
      {mode !== 'dawn' && <pointLight position={[3.9, 1.7, -1.9]} intensity={0.35} distance={3.5} decay={2} color="#6f87b8" />}
      <pointLight position={[2.3, 1.6, -2.0]} intensity={0.5 + dawn * 2.0} distance={4} decay={2} color={dawn > 0.5 ? '#ffc690' : '#6f87b8'} />
    </group>
  );
};

/** The corridor light falling through the doorway into the room: a narrow spot (so it lights a door-shaped strip of floor,
 *  the chair and the side desk, not the whole room) aimed in through the opening. */
const CorridorSpill: React.FC<{ k: number }> = ({ k }) => {
  const tgt = React.useMemo(() => { const o = new THREE.Object3D(); o.position.set(-1.2, 0, -0.1); return o; }, []);
  return (<>
    <primitive object={tgt} />
    <spotLight position={[-3.7, 2.05, -0.1]} target={tgt} angle={0.42} penumbra={0.7} intensity={9 * k} distance={6} decay={1.2} color="#ffe2b8" />
  </>);
};

const CAMS: Record<RoomMode, (f: number, d: number) => Cam> = {
  // establishing, from the back right: the desk of monitors, the observer, the telescopes outside the window
  discover: (f, d) => ({ pos: [keys(f, [0, d], [3.1, 2.75]), 1.65, keys(f, [0, d], [1.7, 1.35])], target: [-0.35, 1.2, -1.7], fov: 46 }),
  // over the shoulder: the observer a black shape against the telescopes in the window, as the six hours start
  // (aimed a little left of the window's centre, so the figure's head sits right of the chapter title at frame centre)
  act3: (f, d) => ({ pos: [keys(f, [0, d], [-1.05, -0.9]), 1.62, keys(f, [0, d], [0.42, 0.3])], target: [0.8, 1.45, -2.4], fov: 44 }),
  // low, behind: the figure dark against the corridor on the wall display
  watch: (f, d) => ({ pos: [keys(f, [0, d], [0.6, 0.48]), 0.95, keys(f, [0, d], [1.75, 1.4])], target: [-0.3, 1.62, -2.5], fov: 50 }),
  // morning: from the far left, across the room to the window and the telescopes in daylight
  // round 29c, 16: the public list on the centre monitor: from behind the empty chair, a slow push until the screen fills the frame
  list: (f, d) => { const u = interpolate(f, [0, d], [0, 1], clamp); const e = u * u * (3 - 2 * u) * 0.75 + u * 0.25;
    return { pos: [interpolate(e, [0, 1], [0.42, 0.0]), interpolate(e, [0, 1], [1.5, 1.1]), interpolate(e, [0, 1], [0.4, -0.7])], target: [interpolate(e, [0, 1], [-0.05, -0.07]), interpolate(e, [0, 1], [1.1, 1.15]), -1.5], fov: interpolate(e, [0, 1], [44, 36]) }; },
  dawn: (f, d) => ({ pos: [keys(f, [0, d], [-2.0, -1.75]), 1.45, keys(f, [0, d], [1.9, 1.6])], target: [1.6, 1.3, -2.3], fov: 48 }),
};

export const ShotControlRoom: React.FC<{ dur: number; mode: RoomMode }> = ({ dur, mode }) => {
  const f = useCurrentFrame();
  const floor = usePHTex('dirty_carpet'), wall = usePHTex('painted_plaster_wall'), sky = usePHHdri('winter_sky');
  const deskG = usePHModel('metal_office_desk'), lampG = usePHModel('desk_lamp_arm_01'), lapG = usePHModel('classic_laptop'), bookG = usePHModel('book_encyclopedia_set_01');
  const shelfG = usePHModel('steel_frame_shelves_01'), drawG = usePHModel('drawer_cabinet'), clockG = usePHModel('wall_clock'), padG = usePHModel('office_notepads'), statG = usePHModel('stationery_supplies');
  const clipG = usePHModel('clipboard'), plantG = usePHModel('potted_plant_02'), radioG = usePHModel('vintage_radio_transceiver'), chairG = usePHModel('modern_arm_chair_01'), binderG = usePHModel('binder_notebook'), tubeG = usePHModel('mounted_fluorescent_lights');
  // night: the telescopes under the stars; morning: a Unit Telescope in the first sunlight (both ESO, CC BY 4.0)
  const view = useTexFile('assets/archive/use/eso_paranal_vlt_twilight_moon.jpg');
  const printT = useTexFile('assets/archive/use/print_trifid.jpg');
  const all = [floor, wall, sky, view, printT, deskG, lampG, lapG, bookG, shelfG, drawG, clockG, padG, statG, clipG, plantG, radioG, chairG, binderG, tubeG];
  const kit = useMemo(() => (all.every(Boolean) ? {
    floor: floor!, wall: wall!, sky: sky!, view: windowView(view!), desk: fitBase(deskG, 0.75)!, desk2: fitBase(deskG, 0.75)!, desk3: fitBase(deskG, 0.75)!, lamp: fitBase(lampG, 0.48)!, laptop: fitBase(lapG, 0.24)!, books: fitBase(bookG, 0.2)!,
    shelves: fitBase(shelfG, 1.85)!, drawers: fitBase(drawG, 0.72)!, clock: fitBase(clockG, 0.32, 'max')!, pads: fitBase(padG, 0.24, 'max')!, pads2: fitBase(padG, 0.24, 'max')!, stationery: fitBase(statG, 0.16, 'max')!,
    clip: fitBase(clipG, 0.33, 'max')!, plant: fitBase(plantG, 0.9)!, radio: fitBase(radioG, 0.42, 'max')!, chair: fitBase(chairG, 0.85)!, binders: fitBase(binderG, 0.3, 'max')!, tubes: fitBase(tubeG, 1.25, 'max')!, tubes2: fitBase(tubeG, 1.25, 'max')!, print: printT!,
  } : null), all); // eslint-disable-line react-hooks/exhaustive-deps
  if (!kit) return null;
  return (
    <AbsoluteFill>
      <Stage cam={CAMS[mode](f, dur)} bloom={0.9} bloomThreshold={0.6} background="#030406">
        <Room mode={mode} f={f} dur={dur} kit={kit} />
      </Stage>
    </AbsoluteFill>
  );
};
