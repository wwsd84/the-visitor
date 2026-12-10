import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';
import { mulberry32 } from '../lib/random';

/**
 * Round 29c, "But the rooms behind them are empty." (replaces the corridor plate, scored 3: torn panorama, sticker
 * silhouettes). A different technique altogether: an architectural cutaway of one floor of an apartment block, drawn in
 * code with a real perspective projection. The shock wave sweeps in from the blast side; every window on that facade bursts
 * and the glass sprays deep into the rooms, which are empty. Then the camera pushes in on the inner corridor, where the
 * people are: small warm figures against the walls, away from every window. Illustration; no faces.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const ramp = (f: number, a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));

export const CUTAWAY_HIT = 26; // frame the wave front reaches the facade (the glass goes)

// plan units: the floor is 1600 x 900; y = 0 is the facade facing the blast (top of the plan, far from the camera)
const W = 1600, Hh = 900, WALL_H = 92, T_EXT = 16, T_INT = 9;
const C_Y0 = 360, C_Y1 = 520; // the inner corridor
type Rect = { x0: number; y0: number; x1: number; y1: number; h?: number; ext?: boolean };

/** walls as axis-aligned boxes; openings are made by splitting the runs */
const walls: Rect[] = (() => {
  const r: Rect[] = [];
  const hRun = (y: number, xs: number[][], t: number, ext = false) => xs.forEach(([a, b]) => r.push({ x0: a, x1: b, y0: y - t / 2, y1: y + t / 2, ext }));
  const vRun = (x: number, ys: number[][], t: number, ext = false) => ys.forEach(([a, b]) => r.push({ x0: x - t / 2, x1: x + t / 2, y0: a, y1: b, ext }));
  // blast facade: wall piers between the window openings (2 windows per flat, 5 flats)
  const piers: number[][] = []; let x = 0;
  for (let k = 0; k < 5; k++) { const a = k * 320; piers.push([x, a + 50]); piers.push([a + 140, a + 180]); x = a + 270; }
  piers.push([x, W]); hRun(0, piers, T_EXT, true);
  // far facade (towards the camera), windows too
  const piers2: number[][] = []; x = 0;
  for (let k = 0; k < 5; k++) { const a = k * 320; piers2.push([x, a + 70]); x = a + 250; }
  piers2.push([x, W]); hRun(Hh, piers2, T_EXT, true);
  vRun(0, [[0, Hh]], T_EXT, true); vRun(W, [[0, Hh]], T_EXT, true);
  // corridor walls with a door to every flat
  const doors = (y: number) => { const o: number[][] = []; let p = 0; for (let k = 0; k < 5; k++) { const d = k * 320 + 240; o.push([p, d]); p = d + 52; } o.push([p, W]); return o; };
  hRun(C_Y0, doors(C_Y0), T_INT); hRun(C_Y1, doors(C_Y1), T_INT);
  // party walls between flats
  for (let k = 1; k < 5; k++) { vRun(k * 320, [[0, C_Y0]], T_INT); vRun(k * 320, [[C_Y1, Hh]], T_INT); }
  return r;
})();

/** windows on the blast facade (the openings between piers) */
const windows = (() => { const o: { x0: number; x1: number }[] = []; for (let k = 0; k < 5; k++) { const a = k * 320; o.push({ x0: a + 50, x1: a + 140 }, { x0: a + 180, x1: a + 270 }); } return o; })();
const windowsFar = (() => { const o: { x0: number; x1: number }[] = []; for (let k = 0; k < 5; k++) { const a = k * 320; o.push({ x0: a + 70, x1: a + 250 }); } return o; })();

export const ShotCutaway: React.FC<{ dur: number; before?: boolean }> = ({ dur, before = false }) => {
  const f = useCurrentFrame();
  // before: the alert (shot 22): no wave, the windows still in; the people walk from their rooms into the corridor.
  // The same floor is hit in shot 28, seen from the other side.
  const HIT = before ? 1e9 : CUTAWAY_HIT;
  // camera: starts on the whole floor, pushes in on the corridor after the glass settles
  const push = before ? ramp(f, 0, dur) * 0.45 : ramp(f, 70, dur);
  const camX = before ? 820 : interpolate(push, [0, 1], [800, 760]), camY = interpolate(push, [0, 1], [470, 450]);
  const tilt = before ? 0.7 : interpolate(push, [0, 1], [0.62, 0.78]); // radians from straight down
  const D = interpolate(push, [0, 1], [2300, 1350]), F = 1500;
  const rot = before ? interpolate(f, [0, dur], [0.13, 0.09]) : interpolate(f, [0, dur], [-0.09, -0.04]);
  const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
  const P = (x: number, y: number, z = 0): [number, number] => {
    const X0 = x - camX, Y0 = y - camY; const X = X0 * cr - Y0 * sr, Y = X0 * sr + Y0 * cr;
    const d = D - Y * st - z * ct; const s = F / d;
    return [960 + X * s, 560 + (Y * ct - z * st) * s];
  };
  const poly = (pts: [number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  // the wave front, in plan y: it comes in over the street from beyond the blast facade
  const waveY = interpolate(f, [0, CUTAWAY_HIT, 70], [-520, 0, Hh + 500], clamp);
  const waveA = before ? 0 : 1 - ramp(f, 60, 80);

  // glass: shards from each blast-side window, thrown deep into the room (decelerating), then lying on the floor
  const shards = useMemo(() => {
    const R = mulberry32(29); const o: { x: number; vx: number; dist: number; z0: number; len: number; ang: number; tw: number; sp: number }[] = [];
    windows.forEach((w) => { for (let i = 0; i < 70; i++) { const a = (R() - 0.5) * 1.3; const dist = 30 + Math.pow(R(), 0.6) * 300; o.push({ x: w.x0 + R() * (w.x1 - w.x0), vx: Math.sin(a), dist, z0: 20 + R() * 50, len: 8 + R() * 16, ang: R() * 6.28, tw: R() * 6.28, sp: 0.7 + R() * 0.6 }); } });
    return o;
  }, []);
  const gt = Math.max(0, f - HIT);
  const gU = 1 - Math.pow(1 - Math.min(1, gt / 16), 3); // ease-out: glass flies, then lands

  // furniture outlines (flat on the floor) so the rooms read as homes
  const furn = useMemo(() => {
    const o: { kind: string; x: number; y: number; w: number; h: number }[] = [];
    for (let k = 0; k < 5; k++) {
      const a = k * 320;
      o.push(k % 2 ? { kind: 'bed', x: a + 60, y: 150, w: 120, h: 160 } : { kind: 'sofa', x: a + 40, y: 220, w: 170, h: 60 });
      o.push({ kind: 'table', x: a + 245, y: 180, w: 46, h: 46 });
      o.push(k % 2 ? { kind: 'sofa', x: a + 50, y: 780, w: 160, h: 56 } : { kind: 'bed', x: a + 140, y: 640, w: 120, h: 160 });
    }
    return o;
  }, []);

  // the people: sitting and kneeling against the corridor walls, in families
  const people = useMemo(() => {
    const R = mulberry32(7); const o: { x: number; y: number; h: number }[] = [];
    [[150, 3], [470, 4], [700, 2], [1010, 4], [1330, 3], [1480, 2]].forEach(([cx, n]) => {
      for (let i = 0; i < n; i++) o.push({ x: cx + (i - n / 2) * 30 + R() * 10, y: (i + cx) % 2 ? C_Y0 + 22 + R() * 8 : C_Y1 - 22 - R() * 8, h: 22 + R() * 12 });
    });
    return o;
  }, []);
  // before: where each one starts (in their own flat, near the windows) and the route out through the flat's door
  const routes = useMemo(() => { const R = mulberry32(31); return people.map((p, i) => {
    const k = Math.max(0, Math.min(4, Math.floor(p.x / 320))); const top = p.y < (C_Y0 + C_Y1) / 2; const dx = k * 320 + 266;
    const sx = k * 320 + 50 + R() * 170, sy = top ? 70 + R() * 200 : 600 + R() * 230;
    const pts: [number, number][] = [[sx, sy], [dx, top ? C_Y0 - 40 : C_Y1 + 40], [dx, top ? C_Y0 + 30 : C_Y1 - 30], [p.x, p.y]];
    const segs = pts.slice(1).map((q, j) => Math.hypot(q[0] - pts[j][0], q[1] - pts[j][1])); const L = segs.reduce((a, b) => a + b, 0);
    return { pts, segs, L, t0: 30 + i * 6 + R() * 8 };
  }); }, [people]);
  const placed = people.map((p, i) => {
    if (!before) return { ...p, h: p.h, walk: 0, dx: 1, dy: 0 };
    const r = routes[i]; const u = ease(interpolate(f, [r.t0, r.t0 + 26 + r.L / 7], [0, 1], clamp)); let d = u * r.L, j = 0;
    while (j < r.segs.length - 1 && d > r.segs[j]) { d -= r.segs[j]; j++; }
    const a = r.pts[j], b = r.pts[j + 1], q = r.segs[j] ? Math.min(1, d / r.segs[j]) : 1;
    const sit = ramp(f, r.t0 + 26 + r.L / 7, r.t0 + 40 + r.L / 7);
    const sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: a[0] + (b[0] - a[0]) * q, y: a[1] + (b[1] - a[1]) * q, h: 52 + (p.h - 52) * sit, walk: u > 0 && u < 1 ? 1 : 0, dx: (b[0] - a[0]) / sl, dy: (b[1] - a[1]) / sl };
  });

  // painter's order: things further from the camera (smaller plan y) first
  const wallsSorted = [...walls].sort((a, b) => a.y1 - b.y1);
  const flash = before ? 0 : Math.max(0, 1 - Math.abs(f - CUTAWAY_HIT - 1) / 5);
  const afterHit = before ? 0 : ramp(f, CUTAWAY_HIT, CUTAWAY_HIT + 20);
  const labEmpty = ramp(f, 46, 60), labCorr = ramp(f, 96, 112);

  const wallBox = (w: Rect, i: number) => {
    const h = WALL_H;
    const top = poly([P(w.x0, w.y0, h), P(w.x1, w.y0, h), P(w.x1, w.y1, h), P(w.x0, w.y1, h)]);
    const south = poly([P(w.x0, w.y1, 0), P(w.x1, w.y1, 0), P(w.x1, w.y1, h), P(w.x0, w.y1, h)]);
    // the side that faces the camera's x (camera is near the middle: show the face pointing toward the centre)
    const sideX = (w.x0 + w.x1) / 2 < camX ? w.x1 : w.x0;
    const side = poly([P(sideX, w.y0, 0), P(sideX, w.y1, 0), P(sideX, w.y1, h), P(sideX, w.y0, h)]);
    return (
      <g key={i}>
        <polygon points={side} fill={w.ext ? '#2a2f37' : '#252a31'} />
        <polygon points={south} fill={w.ext ? '#343a44' : '#2d323a'} />
        <polygon points={top} fill={w.ext ? '#c9ced6' : '#9aa1ab'} />
      </g>
    );
  };

  const [gx0, gy0] = P(-400, -700), [gx1, gy1] = P(W + 400, -700), [gx2, gy2] = P(W + 400, Hh + 300), [gx3, gy3] = P(-400, Hh + 300);
  const wv = (y: number, z: number) => [P(-400, y, z), P(W + 400, y, z)];
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #141920 0%, #07090c 75%)', overflow: 'hidden' }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="cwWave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dfe8ff" stopOpacity="0" /><stop offset="1" stopColor="#dfe8ff" stopOpacity="0.5" /></linearGradient>
          <radialGradient id="cwWarm"><stop offset="0" stopColor="#ffb766" stopOpacity="0.55" /><stop offset="1" stopColor="#ffb766" stopOpacity="0" /></radialGradient>
          <linearGradient id="cwLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b9cbe6" stopOpacity="0.42" /><stop offset="1" stopColor="#b9cbe6" stopOpacity="0" /></linearGradient>
          <radialGradient id="cwDay"><stop offset="0" stopColor="#9fb6d6" stopOpacity="0.32" /><stop offset="1" stopColor="#9fb6d6" stopOpacity="0" /></radialGradient>
        </defs>
        {/* the street around the block: a faint grid */}
        <polygon points={poly([[gx0, gy0], [gx1, gy1], [gx2, gy2], [gx3, gy3]])} fill="#0d1015" />
        {Array.from({ length: 13 }, (_, i) => { const x = -400 + i * 200; const a = P(x, -700), b = P(x, Hh + 300); return <line key={'gx' + i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#1b212a" strokeWidth={1.5} />; })}
        {Array.from({ length: 10 }, (_, i) => { const y = -700 + i * 200; const a = P(-400, y), b = P(W + 400, y); return <line key={'gy' + i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#1b212a" strokeWidth={1.5} />; })}
        {/* floors: flats (dark, warm wood) and the corridor (lighter concrete) */}
        <polygon points={poly([P(0, 0), P(W, 0), P(W, Hh), P(0, Hh)])} fill="#1d1a17" />
        <polygon points={poly([P(0, C_Y0), P(W, C_Y0), P(W, C_Y1), P(0, C_Y1)])} fill="#2a2824" />
        {/* daylight through the broken blast-side windows, after the hit */}
        {windows.map((w, i) => <polygon key={'d' + i} points={poly([P(w.x0, 8), P(w.x1, 8), P(w.x1 + 40, 300), P(w.x0 - 40, 300)])} fill="url(#cwLight)" opacity={afterHit} />)}
        {/* furniture */}
        {furn.map((o, i) => {
          const pts = poly([P(o.x, o.y, 1), P(o.x + o.w, o.y, 1), P(o.x + o.w, o.y + o.h, 1), P(o.x, o.y + o.h, 1)]);
          return <g key={'f' + i}>
            <polygon points={pts} fill="none" stroke="#5d6672" strokeWidth={2} />
            {o.kind === 'bed' && <polygon points={poly([P(o.x + 10, o.y + 8, 1), P(o.x + o.w - 10, o.y + 8, 1), P(o.x + o.w - 10, o.y + 38, 1), P(o.x + 10, o.y + 38, 1)])} fill="none" stroke="#5d6672" strokeWidth={1.5} />}
            {o.kind === 'sofa' && <polygon points={poly([P(o.x, o.y, 1), P(o.x + o.w, o.y, 1), P(o.x + o.w, o.y + 16, 1), P(o.x, o.y + 16, 1)])} fill="none" stroke="#5d6672" strokeWidth={1.5} />}
          </g>;
        })}
        {/* the glass: shards travel from the window into the room and land; a few keep glinting */}
        {f >= HIT && shards.map((s, i) => {
          const d = Math.min(s.dist * s.sp, C_Y0 - 30) * gU; const y = 4 + d; const x = s.x + s.vx * d; // the glass stops short of the corridor wall
          const z = s.z0 * (1 - gU) * (1 - gU);
          const a = P(x, y, z), b = P(x + Math.cos(s.ang + gt * 0.3 * (1 - gU)) * s.len, y + Math.sin(s.ang) * s.len * 0.5, z);
          const glint = 0.45 + 0.55 * Math.max(0, Math.sin(f * 0.25 + s.tw)) ** 6;
          return <line key={'s' + i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#e6f2ff" strokeWidth={2.6} opacity={glint} />;
        })}
        {/* the people: low figures (sitting, kneeling) with a warm pool of light round each group */}
        {placed.map((p, i) => { const c = P(p.x, p.y, 0); return <ellipse key={'pg' + i} cx={c[0]} cy={c[1]} rx={70 * F / D} ry={44 * F / D} fill="url(#cwWarm)" />; })}
        {/* the walls (far to near) with the window glass still in until the hit */}
        {wallsSorted.filter((w) => w.y1 <= C_Y1 + 10).map(wallBox)}
        {f < HIT && windows.map((w, i) => <polygon key={'g' + i} points={poly([P(w.x0, 0, 18), P(w.x1, 0, 18), P(w.x1, 0, 80), P(w.x0, 0, 80)])} fill="#7fa8d8" opacity={0.35} stroke="#bcd6f5" strokeWidth={1.5} />)}
        {before && placed.map((p, i) => { const t = f - 6 - (i % 5) * 3; if (t < 0 || t > 40) return null; const c = P(p.x, p.y, 0); const r = (14 + t * 3.2) * F / D;
          return <ellipse key={'ping' + i} cx={c[0]} cy={c[1]} rx={r} ry={r * Math.cos(tilt)} fill="none" stroke="#bcd6ff" strokeWidth={2.5} opacity={1 - t / 40} />; })}
        {placed.map((p, i) => {
          const out = p.y < (C_Y0 + C_Y1) / 2 ? 1 : -1; // towards the middle of the corridor
          const b = P(p.x, p.y, 2), k = P(p.x, p.y + out * 30, 14), t = P(p.x, p.y - out * 6, p.h), hd = P(p.x, p.y - out * 8, p.h + 18); const s = F / D;
          // standing / walking (round 29c: upright figures read as pegs): two legs and two arms that swing while walking
          if (p.h > 40) {
            const sw = p.walk ? Math.sin(f * 0.55 + i * 1.7) * 11 : 0;
            const hip = P(p.x, p.y, 26), sh = P(p.x, p.y, p.h - 6), top = P(p.x, p.y, p.h), hdS = P(p.x, p.y, p.h + 15);
            const ft1 = P(p.x + p.dx * sw - p.dy * 5, p.y + p.dy * sw + p.dx * 5, 0), ft2 = P(p.x - p.dx * sw + p.dy * 5, p.y - p.dy * sw - p.dx * 5, 0);
            const hn1 = P(p.x - p.dx * sw * 0.8 - p.dy * 11, p.y - p.dy * sw * 0.8 + p.dx * 11, p.h - 26), hn2 = P(p.x + p.dx * sw * 0.8 + p.dy * 11, p.y + p.dy * sw * 0.8 - p.dx * 11, p.h - 26);
            return <g key={'p' + i}>
              {[ft1, ft2].map((ft, j) => <line key={j} x1={hip[0]} y1={hip[1]} x2={ft[0]} y2={ft[1]} stroke="#1a1410" strokeWidth={11 * s} strokeLinecap="round" />)}
              {[ft1, ft2].map((ft, j) => <line key={'l' + j} x1={hip[0]} y1={hip[1]} x2={ft[0]} y2={ft[1]} stroke="#8a5a30" strokeWidth={8 * s} strokeLinecap="round" />)}
              {[hn1, hn2].map((hn, j) => <line key={'a' + j} x1={sh[0]} y1={sh[1]} x2={hn[0]} y2={hn[1]} stroke="#c98a4c" strokeWidth={8 * s} strokeLinecap="round" />)}
              <line x1={hip[0]} y1={hip[1]} x2={top[0]} y2={top[1]} stroke="#1a1410" strokeWidth={27 * s} strokeLinecap="round" />
              <line x1={hip[0]} y1={hip[1]} x2={top[0]} y2={top[1]} stroke="#eaa760" strokeWidth={22 * s} strokeLinecap="round" />
              <circle cx={hdS[0]} cy={hdS[1]} r={12 * s} fill="#ffd6a6" stroke="#1a1410" strokeWidth={2.5 * s} />
              {i % 3 === 1 && <circle cx={hn1[0]} cy={hn1[1]} r={5 * s} fill="#dfeaff" style={{ filter: 'drop-shadow(0 0 6px #9fc0ff)' }} />}
            </g>;
          }
          return <g key={'p' + i}>
            <line x1={b[0]} y1={b[1]} x2={k[0]} y2={k[1]} stroke="#b87a40" strokeWidth={14 * s} strokeLinecap="round" />
            <line x1={b[0]} y1={b[1]} x2={t[0]} y2={t[1]} stroke="#1a1410" strokeWidth={33 * s} strokeLinecap="round" />
            <line x1={b[0]} y1={b[1]} x2={t[0]} y2={t[1]} stroke="#eaa760" strokeWidth={28 * s} strokeLinecap="round" />
            <circle cx={hd[0]} cy={hd[1]} r={13 * s} fill="#ffd6a6" stroke="#1a1410" strokeWidth={2.5 * s} />
            {i % 3 === 1 && (() => { const ph = P(p.x + 4, p.y + out * 22, p.h * 0.55); return <circle cx={ph[0]} cy={ph[1]} r={5 * s} fill="#dfeaff" style={{ filter: 'drop-shadow(0 0 6px #9fc0ff)' }} />; })()}
          </g>;
        })}
        {wallsSorted.filter((w) => w.y1 > C_Y1 + 10).map((w, i) => wallBox(w, 1000 + i))}
        {windowsFar.map((w, i) => <polygon key={'gf' + i} points={poly([P(w.x0, Hh, 18), P(w.x1, Hh, 18), P(w.x1, Hh, 80), P(w.x0, Hh, 80)])} fill="#7fa8d8" opacity={0.16} stroke="#bcd6f5" strokeWidth={1.2} strokeOpacity={0.5} />)}
        {/* the wave: a pale wall of pressure moving across the block, gone once it has passed */}
        {waveA > 0 && (() => {
          const [a0, a1] = wv(waveY, 0), [b0, b1] = wv(waveY - 140, 170);
          return <g opacity={waveA}>
            <polygon points={poly([a0, a1, b1, b0])} fill="url(#cwWave)" />
            <line x1={a0[0]} y1={a0[1]} x2={a1[0]} y2={a1[1]} stroke="#f2f6ff" strokeWidth={3} />
          </g>;
        })()}
      </svg>
      {/* the moment the glass goes: a short pale flash */}
      <AbsoluteFill style={{ background: '#e8eefc', opacity: flash * 0.35, mixBlendMode: 'screen' }} />
      {/* labels: flat on screen, positioned on the projection */}
      {(() => { const a = P(800, waveY - 40, 180); const o = waveA * (1 - ramp(f, CUTAWAY_HIT + 10, CUTAWAY_HIT + 24)); return o > 0 && a[1] > 140 ? <Tag x={a[0]} y={a[1]} a={o} big="SHOCK WAVE" small="FROM THE BLAST" tone="#e8eefc" /> : null; })()}
      {!before && (() => { const a = P(1120, 40, WALL_H + 40); return <Tag x={a[0]} y={a[1]} a={labEmpty} big="ROOMS FACING THE BLAST" small="WINDOWS GONE · NOBODY INSIDE" tone="#e8eefc" />; })()}
      {!before && (() => { const a = P(1060, C_Y1 + 40, 0); return <Tag down x={a[0]} y={a[1]} a={labCorr} big="INNER CORRIDOR · NO WINDOWS" small="EVERYONE IS HERE" tone={AMBER} />; })()}
      {before && (() => { const a = P(640, 30, WALL_H + 40); return <Tag x={a[0]} y={a[1]} a={ramp(f, 10, 24) * (1 - ramp(f, 150, 166))} big="THE ALERT" small="EVERY PHONE IN THE CITY" tone="#bcd6ff" />; })()}
      {before && (() => { const a = P(820, C_Y1 + 40, 0); return <Tag down x={a[0]} y={a[1]} a={ramp(f, 160, 176)} big="THE MIDDLE OF THE BUILDING" small="NO WINDOWS · STAY THERE" tone={AMBER} />; })()}
      <div style={{ position: 'absolute', right: 70, bottom: 64, fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: '#8b939e', background: 'rgba(5,6,9,0.6)', padding: '6px 12px' }}>ILLUSTRATION · ONE FLOOR OF AN APARTMENT BLOCK</div>
    </AbsoluteFill>
  );
};

const Tag: React.FC<{ x: number; y: number; a: number; big: string; small: string; tone: string; down?: boolean }> = ({ x, y, a, big, small, tone, down }) => (
  <div style={{ position: 'absolute', left: x, top: y, transform: down ? 'translate(-50%, 0)' : 'translate(-50%, -100%)', opacity: a, textAlign: 'center', whiteSpace: 'nowrap', background: 'rgba(5,6,9,0.78)', padding: '8px 18px 10px', borderTop: `3px solid ${tone}` }}>
    {down && <div style={{ position: 'absolute', left: '50%', top: -17, marginLeft: -12, width: 0, height: 0, borderLeft: '12px solid transparent', borderRight: '12px solid transparent', borderBottom: `14px solid ${tone}` }} />}
    <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 3, color: tone }}>{big}</div>
    <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#c9ced6', marginTop: 2 }}>{small}</div>
  </div>
);
