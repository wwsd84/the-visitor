/**
 * Round 29c: the two size comparisons as one true-scale chart (they were CG scans on a photo plate: a white mannequin
 * and rocks that floated, cut flat at the horizon; the cold reviewer scored them 5 and 4, "video game").
 * Everything is drawn in metres on one ground line, so the proportions are exact:
 *  - small: a person, the 4 m rock of 2008 TC3, the two sub-metre rocks of 2023 CX1 and 2024 BX1, a car.
 *    On "But the one that hurt people…" a hard cut to the real dashcam, frozen on the fireball.
 *  - big: framed on a person and Chelyabinsk's 18 m rock, then the camera pulls out (one log zoom) until the 60 m rock
 *    of the fiction fills the frame beside a 20-storey building of the same height.
 */
import React, { useMemo } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { mulberry32 } from '../lib/random';
import { OSW, MONO, AMBER } from '../ui/DocOverlay';
import { cueIn } from './Diagrams';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const GROUND = 880; // screen y of the ground line

/** An irregular rock outline in metres: width w, about 0.72 w tall, a flat-ish base sitting on (and a little into) the ground. */
const rockPath = (seed: number, w: number) => {
  const R = mulberry32(seed); const n = 36; const pts: [number, number][] = [];
  const bumps = Array.from({ length: 5 }, () => [R() * 6.28, 0.04 + R() * 0.06, 2 + Math.floor(R() * 4)]);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let r = 1; for (const [ph, amp, k] of bumps) r += amp * Math.sin(k * a + ph);
    r += (R() - 0.5) * 0.035;
    let x = Math.cos(a) * r * 0.5 * w, y = Math.sin(a) * r * 0.36 * w + 0.33 * w;
    if (y < 0.03 * w) y = 0.03 * w * (0.6 + 0.4 * R()); // the base flattens where it rests
    pts.push([x, y]);
  }
  return pts;
};

type Obj = { kind: 'person' | 'car' | 'rock' | 'building'; x: number; w: number; seed?: number; label: string; size: string; tone?: string; on: number };

const toPath = (pts: [number, number][], X: (m: number) => number, Y: (m: number) => number) =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(' ') + 'Z';

// a standing person, 1.8 m (arms at the sides), as a polygon in metres
const PERSON: [number, number][] = [[-0.07, 1.58], [-0.22, 1.5], [-0.26, 1.38], [-0.27, 0.92], [-0.21, 0.9], [-0.19, 1.28], [-0.17, 0.9], [-0.16, 0], [-0.03, 0],
  [0, 0.8], [0.03, 0], [0.16, 0], [0.17, 0.9], [0.19, 1.28], [0.21, 0.9], [0.27, 0.92], [0.26, 1.38], [0.22, 1.5], [0.07, 1.58]];
// a hatchback in side view, 4.2 m long, 1.45 m high (wheels drawn separately)
const CAR: [number, number][] = [[-2.1, 0.3], [-2.1, 0.75], [-1.9, 0.9], [-1.1, 1.0], [-0.6, 1.42], [0.9, 1.45], [1.5, 1.0], [2.0, 0.92], [2.1, 0.7], [2.1, 0.3]];

const Thing: React.FC<{ o: Obj; X: (m: number) => number; Y: (m: number) => number; ppm: number; f: number }> = ({ o, X, Y, ppm, f }) => {
  const a = ease(interpolate(f, [o.on, o.on + 14], [0, 1], clamp));
  if (a <= 0) return null;
  const tone = o.tone ?? '#d9dde3';
  const sh = <ellipse cx={X(o.x)} cy={GROUND + 2} rx={Math.max(4, o.w * 0.62 * ppm)} ry={Math.max(2, o.w * 0.05 * ppm)} fill="#000" opacity={0.55 * a} />;
  let body: React.ReactNode = null;
  if (o.kind === 'person') body = <><path d={toPath(PERSON.map(([x, y]) => [x + o.x, y]), X, Y)} fill="#4a525d" stroke="#aab4c0" strokeWidth={1.5} /><circle cx={X(o.x)} cy={Y(1.69)} r={0.12 * ppm} fill="#4a525d" stroke="#aab4c0" strokeWidth={1.5} /></>;
  if (o.kind === 'car') body = <><path d={toPath(CAR.map(([x, y]) => [x + o.x, y]), X, Y)} fill="#4a525d" stroke="#aab4c0" strokeWidth={1.5} /><path d={toPath([[-0.45, 1.0], [-0.1, 1.34], [0.8, 1.36], [1.25, 1.0]].map(([x, y]) => [x + o.x, y]), X, Y)} fill="#2a3038" />
    {[-1.35, 1.35].map((d) => <circle key={d} cx={X(o.x + d)} cy={Y(0.33)} r={0.33 * ppm} fill="#1b1e23" stroke="#5c636d" strokeWidth={Math.max(1, 0.06 * ppm)} />)}</>;
  if (o.kind === 'building') {
    const w = o.w, h = 60, x0 = o.x - w / 2; const floors = 20;
    body = <>
      <rect x={X(x0)} y={Y(h)} width={w * ppm} height={h * ppm} fill="#1a2029" stroke="#9fb0c4" strokeWidth={2} />
      {Array.from({ length: floors - 1 }, (_, i) => <line key={i} x1={X(x0)} x2={X(x0 + w)} y1={Y((i + 1) * 3)} y2={Y((i + 1) * 3)} stroke="#9fb0c4" strokeWidth={1} opacity={0.35} />)}
      {Array.from({ length: floors }, (_, i) => Array.from({ length: 4 }, (_, j) => (
        <rect key={`${i}-${j}`} x={X(x0 + 1.2 + j * (w - 2.4) / 4)} y={Y(i * 3 + 2.3)} width={((w - 2.4) / 4 - 1.2) * ppm} height={1.4 * ppm} fill={(i * 7 + j * 3) % 5 ? '#2e3845' : '#7d6a45'} />
      )))}
    </>;
  }
  return <g opacity={a}>{sh}{body}</g>;
};

/** Round 29d (the flat tan rocks scored 5 and 6): each rock is a real asteroid's surface, DART's image of Didymos (NASA/
 * Johns Hopkins APL), cut to the outline: lit from the upper left like the photograph, its base falling into shadow. A
 * different crop and turn per rock so no two match. */
const RockReal: React.FC<{ o: Obj; X: (m: number) => number; Y: (m: number) => number; f: number }> = ({ o, X, Y, f }) => {
  const a = ease(interpolate(f, [o.on, o.on + 14], [0, 1], clamp));
  if (a <= 0) return null;
  const pts = rockPath(o.seed ?? 1, o.w).map(([x, y]) => [X(x + o.x), Y(y)] as [number, number]);
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
  if (x1 < -50 || x0 > 1970) return null;
  const w = x1 - x0, h = y1 - y0;
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(x - x0).toFixed(1)} ${(y - y0).toFixed(1)}`).join(' ') + 'Z';
  const sd = o.seed ?? 1; const flip = sd % 2 ? 1 : -1; const k = 1.25 + 0.15 * (sd % 3);
  // keep the light from the upper left whichever way the surface is turned: flipped crops are mirrored back by the shading
  return (
    <div style={{ position: 'absolute', left: x0, top: y0, width: w, height: h, opacity: a, clipPath: `path('${d}')`, overflow: 'hidden', background: '#2a2622' }}>
      <Img src={staticFile('assets/v2/rock_surface.jpg')} style={{ position: 'absolute', left: -w * (k - 1) * (0.3 + 0.1 * (sd % 4)), top: -h * (k - 1) * 0.4, width: w * k, height: Math.max(w, h) * k,
        objectFit: 'cover', transform: `scaleX(${flip})`, filter: 'sepia(0.3) saturate(0.85) contrast(1.45) brightness(0.68)' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 120% 110% at 28% 18%, rgba(255,226,180,0.22) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.7) 100%)' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(0,0,0,0.75) 100%)' }} />
    </div>
  );
};

const Label: React.FC<{ x: number; y: number; t: string; s: string; tone: string; a: number }> = ({ x, y, t, s, tone, a }) => (
  <div style={{ position: 'absolute', left: x, top: y, transform: 'translate(-50%, -100%)', textAlign: 'center', opacity: a, whiteSpace: 'nowrap' }}>
    <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 36, letterSpacing: 3, color: tone, textShadow: '0 2px 10px #000' }}>{t}</div>
    <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 2, color: '#c9ced5', textShadow: '0 2px 10px #000' }}>{s}</div>
    <div style={{ width: 2, height: 22, background: tone, opacity: 0.7, margin: '6px auto 0' }} />
  </div>
);

export const ShotScale2D: React.FC<{ dur: number; big?: boolean }> = ({ dur, big = false }) => {
  const f = useCurrentFrame();
  const cut = big ? Infinity : cueIn('scale', 'But the one', Math.round(dur * 0.72));
  const zoomAt = big ? cueIn('size60', 'Sixty', Math.round(dur * 0.3)) : 0;
  // camera: pixels per metre and the metre at screen centre
  const z = big ? ease(interpolate(f, [zoomAt - 20, zoomAt + 70], [0, 1], clamp)) : interpolate(f, [0, dur], [0, 1], clamp);
  const ppm = big ? Math.exp(interpolate(z, [0, 1], [Math.log(52), Math.log(9.6)])) : 112 + 8 * z;
  const cx = big ? interpolate(z, [0, 1], [79, 26.75]) : 0.6; // big: the measure card holds the left third at the end
  const X = (m: number) => 960 + (m - cx) * ppm, Y = (m: number) => GROUND - m * ppm;
  const objs: Obj[] = useMemo(() => big ? [
    // left to right: the 60 m rock, then the car, the person and Chelyabinsk's 18 m rock, then the block; the shot starts framed on
    // Chelyabinsk and pulls out until everything sits right of the measure card (x > 780)
    { kind: 'rock', x: 38, w: 60, seed: 2, label: 'THE ROCK (FICTION)', size: '60 M', tone: AMBER, on: 0 },
    { kind: 'car', x: 71.3, w: 4.2, label: 'CAR', size: '4.2 M', on: 0 },
    { kind: 'person', x: 74.4, w: 0.55, label: 'PERSON', size: '1.8 M', on: 0 },
    { kind: 'rock', x: 85, w: 18, seed: 5, label: 'CHELYABINSK', size: '18 M · 2013', tone: '#e8e2d6', on: 0 },
    { kind: 'building', x: 107, w: 18, label: '20-STOREY BLOCK', size: '≈ 60 M', tone: '#9fb0c4', on: 0 },
  ] : [
    { kind: 'person', x: -6.4, w: 0.55, label: 'PERSON', size: '1.8 M', on: 6 },
    { kind: 'rock', x: -3.0, w: 4, seed: 1, label: '2008 TC3', size: '≈ 4 M', tone: AMBER, on: 18 },
    { kind: 'rock', x: 0.5, w: 0.7, seed: 4, label: '2023 CX1', size: '< 1 M', tone: AMBER, on: 30 },
    { kind: 'rock', x: 2.0, w: 0.45, seed: 7, label: '2024 BX1', size: '< 1 M', tone: AMBER, on: 40 },
    { kind: 'car', x: 5.6, w: 4.2, label: 'CAR', size: '4.2 M', on: 12 },
  ], [big]);
  if (f >= cut) {
    // "But the one that hurt people, we never saw at all": the real one, frozen at the flash
    const g = f - cut;
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Img src={staticFile('assets/archive/use/dashcam_freeze.jpg')} style={{ width: 1920, height: 1080, objectFit: 'cover', transform: `scale(${1.04 + g * 0.0009})`, filter: `saturate(${0.35}) contrast(1.08) brightness(0.92)` }} />
        <div style={{ position: 'absolute', right: 60, top: 56, fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#e9e4da', background: 'rgba(5,6,9,0.66)', padding: '6px 14px' }}>ARCHIVE · THE 2013 FIREBALL FROM MAGNITOGORSK · FROZEN</div>
      </AbsoluteFill>
    );
  }
  // a metre ruler at the left edge, in the chart's own scale (ticks every 1 m small, every 10 m big)
  const step = ppm > 40 ? 1 : 10; const ticks: number[] = []; for (let m = 0; m * ppm < 700; m += step) ticks.push(m);
  const labA = (o: Obj) => ease(interpolate(f, [o.on + 8, o.on + 22], [0, 1], clamp));
  const fadeSmall = big ? 1 - ease(interpolate(z, [0.25, 0.55], [0, 1], clamp)) : 1;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #1a1f27 0%, #0b0d11 70%)' }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <filter id="grainF"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0.6 0" /></filter>
          <pattern id="grain" width={256} height={256} patternUnits="userSpaceOnUse"><rect width={256} height={256} filter="url(#grainF)" /></pattern>
        </defs>
        {/* ground */}
        <rect x={0} y={GROUND} width={1920} height={1080 - GROUND} fill="#07080b" />
        <line x1={0} x2={1920} y1={GROUND} y2={GROUND} stroke="#59616d" strokeWidth={2} />
        {/* ruler */}
        <g opacity={fadeSmall}>{ticks.map((m) => <g key={m}><line x1={70} x2={m % (step * 5) === 0 ? 100 : 86} y1={Y(m)} y2={Y(m)} stroke="#6f7884" strokeWidth={2} />
          {m % (step * 5) === 0 && m > 0 && <text x={108} y={Y(m) + 9} fontFamily={MONO} fontSize={26} fill="#8b939e">{m} M</text>}</g>)}
        <line x1={70} x2={70} y1={GROUND} y2={Y(ticks[ticks.length - 1] ?? 0)} stroke="#6f7884" strokeWidth={2} /></g>
        {objs.map((o, i) => <Thing key={i} o={o} X={X} Y={Y} ppm={ppm} f={o.kind === 'person' || o.kind === 'car' ? f : f} />)}
      </svg>
      {objs.filter((o) => o.kind === 'rock').map((o, i) => <RockReal key={`r${i}`} o={o} X={X} Y={Y} f={f} />)}
      {objs.map((o, i) => {
        const top = o.kind === 'building' ? 60 : o.kind === 'person' ? 1.9 : o.kind === 'car' ? 1.5 : o.w * 0.72;
        const small = (o.kind === 'person' || o.kind === 'car') ? fadeSmall : 1;
        const x = X(o.x); const y = Y(top) - 12;
        // only show a label once it fits wholly inside the frame (no half-cut labels at the edges mid-zoom)
        const edge = Math.min(interpolate(x, [80, 200], [0, 1], clamp), interpolate(x, [1720, 1840], [1, 0], clamp), interpolate(y, [140, 190], [0, 1], clamp));
        if (edge <= 0) return null;
        return <Label key={i} x={x} y={y} t={o.label} s={o.size} tone={o.tone ?? '#e7e9ec'} a={labA(o) * small * edge} />;
      })}
      <div style={{ position: 'absolute', right: 70, bottom: 70, fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: '#8b939e' }}>TRUE SCALE · SHAPES ILLUSTRATIVE · SURFACE: DIDYMOS (NASA / JHU APL)</div>
    </AbsoluteFill>
  );
};

/**
 * Round 29c, 32 (the dot spray scored 5, "screensaver"): a unit chart. A hundred rocks, one per cent each, of the
 * near-Earth asteroids big enough to destroy a city. Forty light up: the ones found. Sixty stay dark outlines.
 */
export const ShotPercentRocks: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const sm = (a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));
  const cells = useMemo(() => {
    const R = mulberry32(40); const order = Array.from({ length: 100 }, (_, i) => i).sort(() => R() - 0.5);
    const found = new Set(order.slice(0, 40)); const rank = new Map(order.slice(0, 40).map((v, k) => [v, k]));
    return Array.from({ length: 100 }, (_, i) => ({ i, r: Math.floor(i / 10), c: i % 10, seed: 100 + i, found: found.has(i), k: rank.get(i) ?? 0, s: 0.8 + R() * 0.35 }));
  }, []);
  const X0 = 880, Y0 = 120, STEP = 86; const W = 54;
  const lit = Math.round(40 * sm(50, 130));
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 65% 50%, #161b23 0%, #07090c 75%)' }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <radialGradient id="pcLit" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stopColor="#efe3cc" /><stop offset="0.55" stopColor="#9c8b73" /><stop offset="1" stopColor="#3b342c" /></radialGradient>
        </defs>
        {cells.map((c) => {
          const cx = X0 + c.c * STEP + STEP / 2, cy = Y0 + c.r * STEP + STEP / 2;
          const appear = sm(c.r * 2 + c.c * 1.2, c.r * 2 + c.c * 1.2 + 10);
          const on = c.found && c.k < lit;
          const glow = on ? sm(50 + (c.k / 40) * 80, 58 + (c.k / 40) * 80) : 0;
          const w = W * c.s; const pts = rockPath(c.seed, 1).map(([x, y]) => [cx + x * w, cy - (y - 0.36) * w] as [number, number]);
          const d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join('L') + 'Z';
          return <g key={c.i} opacity={appear}>
            <path d={d} fill="#0e1116" stroke="#4a5260" strokeWidth={2} strokeDasharray="5 5" opacity={1 - glow} />
            <path d={d} fill="url(#pcLit)" stroke="#f3d9a8" strokeWidth={1.5} opacity={glow} style={{ filter: glow > 0 ? `drop-shadow(0 0 ${8 * glow}px rgba(255,190,110,0.45))` : undefined }} />
          </g>;
        })}
      </svg>
      {/* the timeline's stat card (≈40%, sourced) sits on the left; under it, the legend */}
      <div style={{ position: 'absolute', left: 110, top: 760, fontFamily: MONO, fontSize: 30, letterSpacing: 3, lineHeight: 1.7, color: '#c9ced6', opacity: sm(60, 76) }}>
        <div><span style={{ display: 'inline-block', width: 26, height: 18, borderRadius: 9, background: 'radial-gradient(circle at 40% 35%, #efe3cc, #9c8b73)', marginRight: 16, boxShadow: '0 0 10px rgba(255,190,110,0.5)' }} />FOUND</div>
        <div style={{ color: '#8b939e' }}><span style={{ display: 'inline-block', width: 26, height: 18, borderRadius: 9, border: '2px dashed #6a7280', marginRight: 16, verticalAlign: 'middle' }} />NOT FOUND YET</div>
      </div>
      <div style={{ position: 'absolute', right: 100, bottom: 52, fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: '#8b939e' }}>EACH ROCK = 1% OF THEM · ESTIMATE: NASA</div>
    </AbsoluteFill>
  );
};
