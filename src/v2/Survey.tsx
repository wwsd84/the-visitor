import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { mulberry32 } from '../lib/random';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';
const ease = (x: number) => x * x * (3 - 2 * x);

/**
 * Survey frames: the grainy black-and-white exposures a sky survey takes several times a night.
 * Software blinks them; anything that moves between exposures gets flagged.
 */

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export type Mover = { x: number; y: number; dx: number; dy: number; mag: number };
export type FieldOpts = {
  seed?: number; k: number; t: number; movers?: Mover[]; twilight?: number; zoom?: number; cx?: number; cy?: number;
  /** draw only the movers and grain, over a real survey image underneath (PhotoField) */
  photo?: boolean;
};

type Star = { x: number; y: number; m: number };
const fields = new Map<number, Star[]>();
const starsFor = (seed: number) => {
  if (!fields.has(seed)) {
    const r = mulberry32(seed); const s: Star[] = [];
    for (let i = 0; i < 1100; i++) s.push({ x: r(), y: r(), m: Math.pow(r(), 6) });
    fields.set(seed, s);
  }
  return fields.get(seed)!;
};
let grain: HTMLCanvasElement | null = null;
const grainTile = () => {
  if (grain) return grain;
  const N = 256; grain = document.createElement('canvas'); grain.width = grain.height = N;
  const g = grain.getContext('2d')!; const img = g.createImageData(N, N); const r = mulberry32(5);
  for (let i = 0; i < N * N; i++) { const v = 128 + (r() + r() + r() - 1.5) * 70; img.data.set([v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0); return grain;
};

/** Draw one survey exposure. k = exposure index (movers step by dx,dy each exposure); t = time, for grain. */
export const drawField = (g: CanvasRenderingContext2D, w: number, h: number, o: FieldOpts) => {
  const { seed = 7, k, t, movers = [], twilight = 0, zoom = 1, cx = 0.5, cy = 0.5, photo = false } = o;
  g.save();
  if (photo) g.clearRect(0, 0, w, h); else { g.fillStyle = '#121212'; g.fillRect(0, 0, w, h); }
  if (twilight > 0) { // dawn glow along the bottom edge: the telescope is looking low, toward the Sun
    const gr = g.createLinearGradient(0, h, 0, h * 0.25);
    gr.addColorStop(0, `rgba(120,120,120,${0.85 * twilight})`); gr.addColorStop(1, 'rgba(18,18,18,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  const px = (x: number) => ((x - cx) * zoom + 0.5) * w;
  const py = (y: number) => ((y - cy) * zoom + 0.5) * h;
  const blob = (x: number, y: number, m: number) => {
    const rad = (0.7 + m * 3.4) * Math.sqrt(zoom) * (w / 1920);
    const a = 0.22 + m * 0.78;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad * 2.4);
    gr.addColorStop(0, `rgba(240,240,240,${a})`); gr.addColorStop(0.3, `rgba(215,215,215,${a * 0.55})`); gr.addColorStop(1, 'rgba(200,200,200,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 2.4, 0, Math.PI * 2); g.fill();
  };
  // seeing: stars wobble very slightly between exposures
  const jr = mulberry32(seed * 31 + k);
  // the field tiles, so zooming out never shows an edge
  if (!photo) for (let tx = -2; tx <= 2; tx++) for (let ty = -2; ty <= 2; ty++) {
    for (const s of starsFor(seed)) {
      const x = px(s.x + tx) + (jr() - 0.5) * 0.8, y = py(s.y + ty) + (jr() - 0.5) * 0.8;
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
      blob(x, y, s.m * (1 - twilight * 0.5 * (s.y)));
    }
  }
  for (const m of movers) blob(px(m.x + m.dx * k), py(m.y + m.dy * k), m.mag);
  // sensor grain, re-rolled each exposure
  g.globalAlpha = photo ? 0.07 : 0.16; g.globalCompositeOperation = photo ? 'source-over' : 'overlay';
  const tile = grainTile(); const ox = (k * 97 + Math.floor(t / 3) * 31) % 256, oy = (k * 53) % 256;
  g.translate(-ox, -oy); g.fillStyle = g.createPattern(tile, 'repeat')!; g.fillRect(0, 0, w + 256, h + 256);
  g.restore();
};

/** Full-screen canvas that redraws from a draw callback every frame. */
const Canvas: React.FC<{ draw: (g: CanvasRenderingContext2D, w: number, h: number) => void; w?: number; h?: number }> = ({ draw, w = 1920, h = 1080 }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const c = ref.current!; draw(c.getContext('2d')!, w, h); });
  return <canvas ref={ref} width={w} height={h} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
};

/**
 * A real survey field underneath: cut from the Vera C. Rubin Observatory's first-look image of the Virgo cluster
 * (NSF–DOE Vera C. Rubin Observatory, CC BY 4.0), shown in monochrome as the camera records it.
 * Each exposure shifts by a fraction of a pixel and the sky background breathes a little.
 */
export const PhotoField: React.FC<{ src: 'field_a' | 'field_b' | 'field_c' | 'field_d'; k: number; zoom?: number; cx?: number; cy?: number; twilight?: number }> = ({ src, k, zoom = 1, cx = 0.5, cy = 0.5, twilight = 0 }) => {
  const r = mulberry32(k * 13 + 7); const jx = (r() - 0.5) * 1.2, jy = (r() - 0.5) * 1.2; const sky = 0.9 + r() * 0.08;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img src={staticFile(`assets/archive/use/${src}.jpg`)} style={{ position: 'absolute', width: 1920, height: 1080, transform: `translate(${(0.5 - cx) * 1920 + jx}px, ${(0.5 - cy) * 1080 + jy}px) scale(${zoom})`, transformOrigin: `${cx * 100}% ${cy * 100}%`, filter: twilight > 0
        // 12 degrees up in a brightening sky only the brighter stars survive: a steep curve drops the faint galaxies
        // (a deep field full of them is impossible there), and low-altitude seeing softens what is left
        ? `brightness(${0.62 * sky}) contrast(2.7) blur(0.7px)` : `brightness(${sky}) contrast(1.08)` }} />
      {twilight > 0 && <AbsoluteFill style={{ mixBlendMode: 'screen', background: `linear-gradient(0deg, rgba(150,152,156,${0.85 * twilight}) 0%, rgba(96,100,108,${0.6 * twilight}) 40%, rgba(58,62,70,${0.5 * twilight}) 100%)` }} />}
    </AbsoluteFill>
  );
};

const BLINK = 14; // frames per exposure
/** The camera's own artefacts: hot pixels, a faint bad column, and a readout line sweeping down as each exposure comes in. */
const HOT = Array.from({ length: 26 }, (_, i) => [((i * 7919) % 1913) + 3, ((i * 104729) % 1071) + 4, (i % 3) + 1]);
const Ccd: React.FC = () => {
  const f = useCurrentFrame(); const t = f % BLINK; const y = (t / 9) * 1080;
  return (
    <svg style={{ position: 'absolute', inset: 0 }} width={1920} height={1080} viewBox="0 0 1920 1080">
      <rect x={1337} y={0} width={1} height={1080} fill="#fff" opacity={0.05} />
      {HOT.map(([x, yy, s], i) => <rect key={i} x={x} y={yy} width={s} height={s} fill={i % 5 ? '#fff' : '#ff6a5a'} opacity={0.55} />)}
      {t < 9 && <rect x={0} y={y} width={1920} height={2} fill="#bfe0ff" opacity={0.18} />}
      {t < 9 && <rect x={0} y={y} width={1920} height={1080 - y} fill="#000" opacity={0.12} />}
    </svg>
  );
};
/** The pipeline's detection readout, typed out beside a flagged object. */
const Readout: React.FC<{ x: number; y: number; on: number; lines: string[] }> = ({ x, y, on, lines }) => {
  const f = useCurrentFrame(); if (on < 0.8) return null;
  const total = lines.join('').length; const n = Math.floor((on - 0.8) / 0.2 * 18 + (f % 1000) * 0) ; void n;
  const shown = Math.min(total, Math.floor(interpolate(on, [0.8, 1], [0, 1], clamp) * total + 0));
  let left = shown;
  return (
    <div style={{ position: 'absolute', left: x, top: y, fontFamily: MONO, fontSize: 23, lineHeight: 1.55, color: 'rgba(255,200,120,0.9)', textShadow: '0 0 6px #000', whiteSpace: 'pre' }}>
      {lines.map((l, i) => { const v = l.slice(0, Math.max(0, left)); left -= l.length; return <div key={i}>{v}</div>; })}
    </div>
  );
};
const Hud: React.FC<{ k: number; n: number; time: string; label?: string }> = ({ k, n, time, label }) => (
  <>
    <Ccd />
    <div style={{ position: 'absolute', top: 120, right: 70, fontFamily: MONO, fontSize: 23, color: 'rgba(236,236,232,0.88)', textAlign: 'right', lineHeight: 1.6, textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}>
      <div>EXPOSURE {k + 1} / {n}</div><div>{time}</div>
    </div>
    {label && <div style={{ position: 'absolute', bottom: 84, left: 58, padding: '6px 12px', background: 'rgba(5,6,9,0.6)', fontFamily: MONO, fontSize: 23, letterSpacing: 2, color: 'rgba(236,236,232,0.85)', textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}>{label}</div>}
  </>
);
const times = (base: [number, number, number], k: number) => {
  const s = base[0] * 3600 + base[1] * 60 + base[2] + k * 196;
  const p = (v: number) => String(v).padStart(2, '0');
  return `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)} LOCAL`;
};

/** A ring that draws itself around a flagged object, with a label. */
const Flag: React.FC<{ x: number; y: number; on: number; text: string; color?: string; r?: number }> = ({ x, y, on, text, color = AMBER, r = 34 }) => {
  if (on <= 0) return null;
  const c = 2 * Math.PI * r;
  return (
    <svg style={{ position: 'absolute', inset: 0 }} width={1920} height={1080} viewBox="0 0 1920 1080">
      <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={2.5} strokeDasharray={`${c * Math.min(1, on * 1.6)} ${c}`} transform={`rotate(-90 ${x} ${y})`} />
      <line x1={x + r * 0.72} y1={y - r * 0.72} x2={x + r * 0.72 + 46} y2={y - r * 0.72 - 46} stroke={color} strokeWidth={1.5} opacity={on > 0.4 ? 1 : 0} />
      <text x={x + r * 0.72 + 54} y={y - r * 0.72 - 52} fill={color} fontFamily={OSW} fontSize={26} letterSpacing={4} opacity={interpolate(on, [0.4, 0.8], [0, 1], clamp)}>{text}</text>
    </svg>
  );
};

/** Cold open (and its twin at −6:00): exposures blink, one dot jumps, software flags it. */
export const ShotBlink: React.FC<{ dur: number; twilight?: boolean }> = ({ dur, twilight = false }) => {
  const f = useCurrentFrame();
  const k = Math.floor(f / BLINK) % 4;
  const mover: Mover = { x: 0.56, y: 0.47, dx: 0.016, dy: -0.006, mag: 0.85 };
  // the act-3 return to this moment ("At four fifty-two in the morning, one does") is a callback, not a copy of the cold
  // open's wide: it opens tight on the dot itself, blinking at near-pixel scale in the brightening sky, and pulls back to
  // the whole field as it is flagged
  const pull = twilight ? interpolate(f, [0, 70], [0, 1], { ...clamp, easing: (x) => x * x * (3 - 2 * x) }) : 1;
  const zoom = twilight ? 3.4 + (1.04 - 3.4) * pull + interpolate(f, [70, dur], [0, 0.06], clamp) : interpolate(f, [0, dur], [1.0, 1.18]);
  const flagAt = twilight ? 70 : 80;
  const on = interpolate(f, [flagAt, flagAt + 24], [0, 1], clamp);
  const typed = interpolate(f, [flagAt + 20, flagAt + 66], [0.8, 1], clamp);
  const fx = mover.x + mover.dx * 1.5, fy = mover.y + mover.dy * 1.5;
  const cx = twilight ? fx + (0.5 - fx) * pull : 0.5, cy = twilight ? fy + (0.5 - fy) * pull : 0.5;
  const detail = twilight ? 1 - interpolate(f, [30, 56], [0, 1], clamp) : 0;
  const pos = (x: number, y: number) => [((x - cx) * zoom + 0.5) * 1920, ((y - cy) * zoom + 0.5) * 1080];
  const [mx, my] = pos(mover.x + mover.dx * k, mover.y + mover.dy * k);
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      <PhotoField src={twilight ? 'field_c' : 'field_a'} k={k} zoom={zoom} cx={cx} cy={cy} twilight={twilight ? 1 : 0} />
      <Canvas draw={(g, w, h) => drawField(g, w, h, { seed: twilight ? 19 : 7, k, t: f, movers: [mover], twilight: 0, zoom, cx, cy, photo: true })} />
      <Hud k={k} n={4} time={times([4, 41 + (twilight ? 0 : 0), 12], k)} label={twilight ? 'TWILIGHT SWEEP · 12° ABOVE THE HORIZON · DRAMATIZATION' : 'SURVEY FIELD 2207 · 4 EXPOSURES · DRAMATIZATION'} />
      {detail > 0 && (
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: detail }}>
          {/* a reticle on the dot while we are close: it jumps with each exposure, the stars around it stay put */}
          {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => <path key={i} d={`M${mx + sx * 44},${my + sy * 24} L${mx + sx * 44},${my + sy * 44} L${mx + sx * 24},${my + sy * 44}`} fill="none" stroke={AMBER} strokeWidth={3} />)}
        </svg>
      )}
      {detail > 0 && (
        <div style={{ position: 'absolute', right: 70, top: 214, fontFamily: MONO, fontSize: 23, letterSpacing: 3, color: 'rgba(236,238,240,0.9)', background: 'rgba(8,10,12,0.55)', padding: '6px 12px', opacity: detail }}>
          DETAIL ×{zoom.toFixed(1)} · 4 EXPOSURES, 3 MIN APART
        </div>
      )}
      <Flag x={mx} y={my} on={on} text="MOVING OBJECT" />
      <Readout x={mx + 60} y={my + 10} on={f > flagAt + 20 ? typed : 0} lines={['P21kR1x  NEW', 'RA  03h14m22.6s', 'DEC +18°41′07″', 'MAG 19.2', 'MOTION 14.8″/MIN']} />
    </AbsoluteFill>
  );
};

/** "This one doesn't." The dot's track is extended forward until it meets Earth. */
export const ShotTrajectory: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const zoom = interpolate(f, [0, 40], [1.18, 0.55], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const mover: Mover = { x: 0.56, y: 0.47, dx: 0.016, dy: -0.006, mag: 0.55 };
  const k = 3;
  const P = (x: number, y: number) => [((x - 0.5) * zoom + 0.5) * 1920, ((y - 0.5) * zoom + 0.5) * 1080];
  const pts = [0, 1, 2, 3].map((i) => P(mover.x + mover.dx * i, mover.y + mover.dy * i));
  const [ex, ey] = [1560, 700]; // Earth marker, off the field to the lower right
  const [ax, ay] = pts[0];
  const grow = interpolate(f, [34, 80], [0, 1], { ...clamp, easing: (x) => x * x * (3 - 2 * x) });
  const lx = ax + (ex - ax) * grow, ly = ay + (ey - ay) * grow;
  const earthOn = interpolate(f, [70, 90], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      <Canvas draw={(g, w, h) => drawField(g, w, h, { seed: 7, k, t: f, movers: [mover], zoom })} />
      <svg style={{ position: 'absolute', inset: 0 }} width={1920} height={1080} viewBox="0 0 1920 1080">
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6} fill="none" stroke={AMBER} strokeWidth={1.5} opacity={0.4 + i * 0.2} />)}
        <line x1={ax} y1={ay} x2={lx} y2={ly} stroke={AMBER} strokeWidth={2} strokeDasharray="10 8" />
        <circle cx={ex} cy={ey} r={26 * earthOn} fill="#2a6fd6" opacity={0.9} />
        <circle cx={ex} cy={ey} r={40 * earthOn} fill="none" stroke="#7fb2ff" strokeWidth={1.5} opacity={0.6 * earthOn} />
        <text x={ex} y={ey + 78} textAnchor="middle" fill="#cfe0ff" fontFamily={OSW} fontSize={28} letterSpacing={6} opacity={earthOn}>EARTH</text>
      </svg>
    </AbsoluteFill>
  );
};

/** The second blind spot: one dot slides across and gets flagged; the one heading straight at us barely moves. */
export const ShotHeadOn: React.FC<{ dur: number; only?: 'static' }> = ({ dur, only }) => {
  const f = useCurrentFrame();
  const k = Math.floor(f / BLINK) % 4;
  const side: Mover = { x: 0.34, y: 0.42, dx: 0.02, dy: 0.004, mag: 0.5 };
  const head: Mover = { x: 0.66, y: 0.55, dx: 0.0006, dy: -0.0002, mag: 0.5 };
  const movers = only ? [head] : [side, head];
  const P = (m: Mover) => [m.x * 1920 + m.dx * k * 1920, m.y * 1080 + m.dy * k * 1080];
  const [sx, sy] = P(side), [hx, hy] = P(head);
  const on1 = interpolate(f, [40, 64], [0, 1], clamp), on2 = interpolate(f, [only ? 70 : 80, (only ? 70 : 80) + 24], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      <PhotoField src={only ? 'field_d' : 'field_b'} k={k} />
      <Canvas draw={(g, w, h) => drawField(g, w, h, { seed: 23, k, t: f, movers, photo: true })} />
      <Hud k={k} n={4} time={times([2, 12, 40], k)} label={only ? 'JULY 2019 · SURVEY ARCHIVE' : undefined} />
      {!only && <Flag x={sx} y={sy} on={on1} text="MOVING · FLAGGED" />}
      <Flag x={hx} y={hy} on={on2} text={only ? 'LOOKS LIKE A STAR' : 'NOT MOVING · IGNORED'} color="#9aa4b2" />
    </AbsoluteFill>
  );
};

/**
 * 2019 OK in the archive (round 3 rebuild: the fourth full-frame starfield in the film read as a repeat). A filmstrip
 * instead: the four exposures side by side, each a close crop of the same patch of a real survey image, the dot in the
 * same place in every one. A reticle pins it; a line runs through all four. It never moves, so the software calls it a star.
 */
export const ShotStaticStrip: React.FC<{ dur: number }> = ({ dur }) => {
  // the four exposures as a stack of plates in depth, seen from the side; the camera swings round behind the stack until the
  // plates line up, and the dot lines up with itself through all four, exactly like the stars: to the software, a star
  const f = useCurrentFrame();
  const T = 620, SP = 300; // plate size, spacing in depth
  const Z = 3.4; // magnification of the 1920-wide field
  const C = { x: 0.418, y: 0.352 }; // the patch, in field coordinates
  const D = { x: 0.56, y: 0.47 }; // where the dot sits inside each plate (fraction of the plate)
  const sw = ease(interpolate(f, [20, dur - 40], [0, 1], clamp));
  const rotY = 46 - 40 * sw, rotX = 12 - 8 * sw;
  const merge = ease(interpolate(f, [dur * 0.5, dur - 36], [0, 1], clamp)); // the plates slide together: one image
  const sp = SP * (1 - merge);
  const ret = interpolate(f, [74, 96], [0, 1], clamp);
  const cap1 = interpolate(f, [120, 136], [0, 1], clamp), cap2 = interpolate(f, [160, 176], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #15171b 0%, #0a0b0d 70%)' }}>
      <AbsoluteFill style={{ perspective: 2200, perspectiveOrigin: '50% 42%' }}>
        <div style={{ position: 'absolute', left: 960, top: 420, width: 0, height: 0, transformStyle: 'preserve-3d', transform: `translateZ(-260px) rotateX(${-rotX}deg) rotateY(${rotY}deg) translateZ(${sp * 1.5}px)` }}>
          {[0, 1, 2, 3].map((k) => {
            const on = interpolate(f, [6 + k * 12, 16 + k * 12], [0, 1], clamp);
            const read = interpolate(f, [6 + k * 12, 18 + k * 12], [0, 1], clamp); // the exposure reads out top to bottom
            const r = mulberry32(k * 13 + 7); const jx = (r() - 0.5) * 1.6, jy = (r() - 0.5) * 1.6; const sky = 0.9 + r() * 0.08;
            const dx = D.x * T, dy = D.y * T;
            return (
              <div key={k} style={{ position: 'absolute', left: -T / 2, top: -T / 2, width: T, height: T, transform: `translateZ(${-k * sp}px)`, opacity: interpolate(f, [0, 8], [0, 1], clamp) }}>
                <div style={{ position: 'absolute', left: 0, top: -50, fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: 'rgba(230,230,230,0.85)', opacity: (0.35 + 0.65 * on) * (k > 0 ? Math.max(0, 1 - 2.5 * sw) : 1), whiteSpace: 'nowrap' }}>EXPOSURE {k + 1} · {times([2, 12, 40], k).replace(' LOCAL', '')}</div>
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', clipPath: `inset(0 0 ${(1 - read) * 100}% 0)`, background: '#0d0d0d', opacity: on * (k === 0 ? 1 - 0.45 * sw : 0.86 - 0.3 * sw) }}>
                  <Img src={staticFile('assets/archive/use/field_d.jpg')} style={{ position: 'absolute', width: 1920 * Z, height: 1080 * Z, left: T * D.x - C.x * 1920 * Z + jx, top: T * D.y - C.y * 1080 * Z + jy, filter: `brightness(${sky}) contrast(1.1)` }} />
                  <svg width={T} height={T} style={{ position: 'absolute', inset: 0 }}>
                    <defs><radialGradient id={`sdDot${k}`}><stop offset="0" stopColor="#f2f2f2" stopOpacity={0.95} /><stop offset="0.35" stopColor="#dadada" stopOpacity={0.5} /><stop offset="1" stopColor="#ccc" stopOpacity={0} /></radialGradient></defs>
                    <circle cx={dx} cy={dy} r={16} fill={`url(#sdDot${k})`} />
                    <g stroke={AMBER} strokeWidth={2.5} opacity={ret} fill="none"><circle cx={dx} cy={dy} r={34} /></g>
                  </svg>
                  {read < 1 && <div style={{ position: 'absolute', left: 0, right: 0, top: `${read * 100}%`, height: 3, background: '#bfe0ff', opacity: 0.35 }} />}
                </div>
                {/* glass plate edge: catches a little light */}
                <div style={{ position: 'absolute', inset: 0, border: '1.5px solid rgba(220,228,240,0.38)', boxShadow: '0 0 40px rgba(0,0,0,0.6)' }} />
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 850, textAlign: 'center' }}>
        <div style={{ fontFamily: OSW, fontSize: 40, letterSpacing: 8, color: '#e9e6df', opacity: cap1, textShadow: '0 2px 14px #000' }}>SAME PLACE IN EVERY EXPOSURE</div>
        <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 4, color: AMBER, marginTop: 14, opacity: cap2, textShadow: '0 2px 14px #000' }}>NOT FLAGGED · TO THE SOFTWARE, A STAR</div>
      </div>
      <Canvas draw={(g, w, h) => drawField(g, w, h, { k: Math.floor(f / BLINK) % 4, t: f, photo: true })} />
      <div style={{ position: 'absolute', bottom: 54, left: 70, fontFamily: MONO, fontSize: 23, letterSpacing: 2, color: 'rgba(236,236,232,0.85)' }}>JULY 2019 · SURVEY ARCHIVE · 2019 OK, BEFORE ITS DISCOVERY (ILLUSTRATIVE)</div>
    </AbsoluteFill>
  );
};
