import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { mulberry32 } from '../lib/random';
import { OSW, MONO, AMBER as AMBER_, vignette } from '../ui/DocOverlay';
import { cueIn } from './Diagrams';
import * as TL from './timeline';
import { Meteor, meteorHead, Plume, ShockShell, Billboards, Puff, softTex, smokeTex, shake, Env, V3 } from './Fx';
import { usePHHdri, useTexFile, usePHModel, fitBase } from '../lib/ph';
import { MocapCharacter } from '../scenes/Mocap';
import { PlateStage, PlateName, onPlate, toPx, plateInfo } from './Plates';
import { PhotoTrail } from './PhotoTrail';
import rooms from './city_rooms.json';

/**
 * Round-1 review rebuild: every scene that used procedural stand-ins (cone trees, box buildings, a box room)
 * now stands on a real photograph, with the 3D fireball, plume, dust and glass composited into it.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const plateFile = (n: PlateName) => `assets/ph/plates/${n}.jpg`;
const usePlate = (n: PlateName) => useTexFile(plateFile(n));

/** A bright glow (billboard) at a world point, for fireballs and bursts. */
const Glow: React.FC<{ at: V3 | THREE.Vector3; size: number; power: number; order?: number; tint?: [number, number, number] }> = ({ at, size, power, order = 6, tint = [3, 2.7, 2.2] }) => {
  if (power <= 0) return null;
  const p = Array.isArray(at) ? new THREE.Vector3(...at) : at;
  const puffs: Puff[] = [
    { p, size: size * 2.4 * (1 + power), c: [0.35, 0.28, 0.2], a: 0.5 * Math.min(1, power) },
    { p, size: size * (1 + power), c: [tint[0] * 0.3, tint[1] * 0.3, tint[2] * 0.3], a: Math.min(1, power) },
    { p, size: size * 0.35, c: [8, 7.6, 7], a: Math.min(1, power) },
  ];
  return <Billboards puffs={puffs} max={3} map={softTex()} additive toneMapped={false} renderOrder={order} />;
};
/** Light from a point in the frame spilling across the photograph (screen-blended radial gradient). */
const Spill: React.FC<{ x: number; y: number; r: number; a: number; color?: string }> = ({ x, y, r, a, color = '255,236,205' }) => a <= 0 ? null : (
  <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}px ${y}px, rgba(${color},${Math.min(1, a)}) 0px, rgba(${color},${Math.min(1, a) * 0.35}) ${r * 0.35}px, rgba(${color},0) ${r}px)`, mixBlendMode: 'screen', pointerEvents: 'none' }} />
);

// ---------------------------------------------------------------- Chelyabinsk, filmed on foot (shot id: dashcam)
export const ShotDashcamP: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const P: PlateName = 'dashcam';
  const plate = usePlate(P), env = usePHHdri('stierberg_sunrise');
  const F0 = 6, F1 = 74;
  const FROM = useMemo(() => onPlate(P, -1.08, 0.88, 3400), []), TO = useMemo(() => onPlate(P, -0.12, 0.4, 2700), []); // across the sky, left of the Sun, all of it in frame
  const k = interpolate(f, [F0, F1], [0, 1], clamp);
  const pw = interpolate(f, [F0, F0 + 20, F1 - 16, F1 - 4, F1 + 6], [0.4, 0.8, 2.2, 6, 0], clamp);
  const wash = interpolate(f, [F1 - 14, F1 - 3, F1 + 10, F1 + 24], [0, 0.85, 0.6, 0], clamp);
  const head = toPx(P, meteorHead(FROM, TO, f, F0, F1));
  const trailA = interpolate(f, [F0, F0 + 6, F1 - 2, F1 + 14], [0, 1, 1, 0], clamp);
  // someone walking the ski track, filming: a slow push forward, the vertical bob of each step (about 2 a second), the
  // sway of the stride at half that, and the small tremor of a hand-held camera
  const zoom = 1.02 + f * 0.0009;
  const bx = Math.sin(f * 0.21) * 3.2 + Math.sin(f * 1.7 + 1) * 0.6, by = Math.abs(Math.sin(f * 0.21)) * 4.5 + Math.sin(f * 2.3) * 0.7;
  const sec = 26 + Math.floor(f / 30);
  const caption = interpolate(f, [F1 + 10, F1 + 16], [0, 1], clamp);
  if (!plate || !env) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translate(${bx}px, ${by}px) scale(${zoom})`, transformOrigin: '57% 47%', filter: `contrast(1.12) saturate(0.8) blur(0.5px) brightness(${1.08 + wash * 0.2})` }}>
        <PlateStage name={P} plate={plate} k={0.6} bloom={0.8} bloomThreshold={0.9}>
          <Env tex={env} k={0.6} />
          <Meteor from={FROM} to={TO} f={f} f0={F0} f1={F1} size={70 + k * 110} smoke={50} power={Math.min(pw, 1.5) * 0.75} seed={13} wind={[4, 1, 0]} smokeLit={[0.92, 0.86, 0.8]} smokeDark={[0.42, 0.44, 0.5]} />
        </PlateStage>
        <Spill x={head.x} y={head.y} r={1100 + pw * 200} a={pw * 0.06} />
        {/* the ionised trail and the blinding head, as every Chelyabinsk camera recorded them: a hard point, not a sun-like disc */}
        {trailA > 0 && (() => {
          const N = 30;
          const pts = Array.from({ length: N + 1 }, (_, i) => toPx(P, meteorHead(FROM, TO, Math.max(F0, Math.min(f, F1) - i * 1.0), F0, F1)));
          const seg = (glow: boolean) => pts.slice(0, -1).map((q, i) => {
            const r = pts[i + 1], t = 1 - i / N;
            const w = (glow ? 16 : 6) * (0.25 + 0.75 * t) * (0.8 + Math.min(pw, 3) * 0.35);
            return <line key={i} x1={q.x} y1={q.y} x2={r.x} y2={r.y} stroke={glow ? '#ffc98a' : '#fffaf0'} strokeWidth={w} strokeLinecap="round" opacity={trailA * Math.pow(t, glow ? 1.2 : 1.8) * (glow ? 0.6 : 1)} />;
          });
          const hr = 3.5 + Math.min(pw, 4) * 1.8;
          // no CSS/SVG filters here: the renderer drops filtered layers over the WebGL plate. Soft glow = stacked faint strokes.
          const halo = [[7, 0.08], [4.2, 0.14], [2.6, 0.22], [1.6, 0.34]] as const;
          return (
            <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
              {halo.map(([m, o], j) => <g key={j} opacity={o * trailA}>{pts.slice(0, -1).map((q, i) => { const r = pts[i + 1], t = 1 - i / N; return <line key={i} x1={q.x} y1={q.y} x2={r.x} y2={r.y} stroke="#ffd6a0" strokeWidth={16 * m * (0.2 + 0.8 * t) * (0.8 + Math.min(pw, 3) * 0.3) / 4} strokeLinecap="round" opacity={Math.pow(t, 1.3)} />; })}</g>)}
              {seg(false)}
              {[[9, 0.06], [5, 0.12], [2.8, 0.25], [1.7, 0.5]].map(([m, o], j) => <circle key={j} cx={pts[0].x} cy={pts[0].y} r={hr * m} fill="#fff1d8" opacity={o * trailA} />)}
              <circle cx={pts[0].x} cy={pts[0].y} r={hr} fill="#ffffff" opacity={trailA} />
            </svg>
          );
        })()}
      </AbsoluteFill>
      {/* the flash: an even wash (a brightness boost would clip the glow into a hard edge) */}
      <AbsoluteFill style={{ background: '#fffaf2', opacity: wash * 0.5, mixBlendMode: 'screen' }} />
      {/* 2013 video-camera look: scanlines, compression softness and the on-screen date and time */}
      <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.08) 0px, rgba(0,0,0,0.08) 1px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 3px)' }} />
      <AbsoluteFill style={{ background: vignette(0.55) }} />
      <div style={{ position: 'absolute', left: 44, top: 34, fontFamily: MONO, fontSize: 34, color: '#f2f2f2', textShadow: '0 0 3px #000, 0 0 1px #000', letterSpacing: 2 }}>2013/02/15 09:20:{String(sec).padStart(2, '0')}</div>
      <div style={{ position: 'absolute', right: 48, top: 34, fontFamily: MONO, fontSize: 30, color: '#ff4a3a', textShadow: '0 0 3px #000' }}>● REC</div>
      <div style={{ position: 'absolute', left: 44, bottom: 40, fontFamily: MONO, fontSize: 23, letterSpacing: 4, color: 'rgba(255,255,255,0.75)', textShadow: '0 0 3px #000' }}>CHELYABINSK, RUSSIA · RECONSTRUCTION</div>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: caption }}>
        <div style={{ textAlign: 'center', background: 'rgba(0,0,0,0.55)', padding: '26px 54px' }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 96, letterSpacing: 6, color: '#f4f1ea' }}>THIS ONE WAS REAL.</div>
          <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 8, color: '#ffb24a', marginTop: 8 }}>NOBODY SAW IT COMING</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- Chelyabinsk, from the snowfields
export const ShotChelyabinskP: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const P: PlateName = 'chel';
  const plate = usePlate(P), env = usePHHdri('passendorf_snow');
  const boom = cueIn('chelyabinsk', 'It exploded', Math.round(dur * 0.55));
  // round 29b: mirrored. It flew left to right, toward the Sun's side of the frame, while the film says it came out of the
  // Sun: now it enters from the bright upper right and runs down-left, away from the glare
  const A = useMemo(() => onPlate(P, 1.4, 0.78, 5200), []), B = useMemo(() => onPlate(P, -0.18, 0.3, 4300), []);
  const FL = 230; // the flight: a point high in the east just after the chapter card, swelling to the burst
  const k = Math.pow(interpolate(f, [boom - FL, boom], [0, 1], clamp), 1.6);
  const peak = interpolate(f, [boom - 12, boom, boom + 30], [0, 1, 0], clamp);
  const power = f > boom - FL && f < boom ? 0.35 + k * 1.05 : peak * 2;
  // a straight path (no sag): the smoke behind it is the real trail, photographed that morning (PhotoTrail)
  const headW = meteorHead(A, B, f, boom - FL, boom, 0); const head = toPx(P, headW);
  const T0 = useMemo(() => toPx(P, meteorHead(A, B, 0, 0, 1, 0)), []), T1 = useMemo(() => toPx(P, meteorHead(A, B, 1, 0, 1, 0)), []);
  const reveal = interpolate(f, [boom - FL, boom], [0, 1], clamp);
  const spread = 0.42 + 0.18 * interpolate(f, [boom - FL, dur], [0, 1], clamp); // a young trail is thin, then spreads
  const push = 1 + 0.07 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  const flash = interpolate(f, [boom - 8, boom, boom + 40], [0, 1, 0], clamp);
  if (!plate || !env) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '55% 40%', filter: `brightness(${0.97 + flash * 0.15 + power * 0.04}) saturate(${1 - flash * 0.4})` }}>
        <PlateStage name={P} plate={plate} k={0.95} bloom={1.5} bloomThreshold={0.88}>
          <Env tex={env} k={0.6} />
          <Meteor from={A} to={B} f={f} f0={boom - FL} f1={boom} size={(80 + k * 60) * 1.4} smoke={0.01} puffs={1} sag={0} power={0.6 + k * 2.1} seed={4} wind={[9, 3, 2]} smokeLit={[1.05, 1.0, 0.95]} smokeDark={[0.74, 0.76, 0.8]} sparks={180} />
          <Glow at={B} size={300} power={peak * 2} />
        </PlateStage>
        <PhotoTrail from={T0} to={T1} reveal={reveal} across={spread} day opacity={0.92} />
        <Spill x={head.x} y={head.y} r={1200} a={power * 0.05 + peak * 0.35} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: '#fffaf0', opacity: flash * 0.6, mixBlendMode: 'screen' }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2008 TC3 over the desert, before dawn
/**
 * Round 12: the fireball is the event. Before it: the prediction ("we knew exactly where") as a dashed track and a
 * reticle on the real pre-dawn sky. Then the fireball runs that track for two and a half seconds, a green-white head
 * with an ionised trail glowing behind it, ends in a terminal flash that lights the desert floor and the horizon, and
 * leaves its train hanging high up, caught by the Sun still under the horizon, slowly twisting in the upper winds.
 * Everything that moves is drawn on one canvas over the photograph (screen-blended light, no 3D billboards).
 */
const TC3_F0 = 505, TC3_FB = 580; // entry (end of "...before it hit") and the burst ("exploded")
const TC3_P0 = { x: -160, y: 70 }, TC3_PB = { x: 1300, y: 318 };
export const ShotDesertTrailP: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const P: PlateName = 'tc3';
  const plate = usePlate(P), env = usePHHdri('aarfontein_pan');
  const ref = React.useRef<HTMLCanvasElement>(null);
  const F0 = TC3_F0, FB = TC3_FB, P0 = TC3_P0, PB = TC3_PB;
  const dx = PB.x - P0.x, dy = PB.y - P0.y, Lp = Math.hypot(dx, dy), ux = dx / Lp, uy = dy / Lp, nx = -uy, ny = ux;
  // the head speeds up across the sky as it comes down (perspective), so s(t) eases in
  const sAt = (t: number) => 0.35 * t + 0.65 * t * t;
  const tOf = (s: number) => { const a = 0.65, b = 0.35; return (-b + Math.sqrt(b * b + 4 * a * s)) / (2 * a); };
  const tH = interpolate(f, [F0, FB], [0, 1], clamp), sH = sAt(tH);
  const flash = f < FB - 3 ? 0 : f < FB ? (f - FB + 3) / 3 : Math.exp(-(f - FB) / 5) + 0.3 * Math.exp(-(f - FB) / 26);
  const puffs = useMemo(() => { const r = mulberry32(81); return Array.from({ length: 340 }, (_, i) => ({ s: Math.min(1, (i + r()) / 330), o: (r() - 0.5) * 2, r0: 5 + r() * 12, a: 0.5 + r() * 0.5, ph: r() * 6.28 })); }, []);
  const sparks = useMemo(() => { const r = mulberry32(5); return Array.from({ length: 11 }, () => ({ v: 4 + r() * 9, a: (r() - 0.5) * 0.5, l: 8 + r() * 16 })); }, []);
  React.useLayoutEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    if (f < F0) return;
    g.globalCompositeOperation = 'lighter';
    const at = (s: number, age: number) => {
      // the train twists in the upper winds and drifts, more the longer it has hung there
      // (three incommensurate waves under an uneven envelope: the wind shear bends some stretches and leaves others)
      const A = age <= 0 ? 0 : Math.min(40, 2 + age * 0.14) * (0.35 + 0.65 * Math.pow(Math.sin(s * 4.3 + 1.7), 2));
      const n = A * (Math.sin(s * 9.7 + f * 0.022) + 0.55 * Math.sin(s * 23.3 - f * 0.037 + 1.3) + 0.3 * Math.sin(s * 47.9 + f * 0.05 + 4.1));
      const drift = Math.max(0, age) * 0.06;
      return { x: P0.x + dx * s + nx * n + drift * 1.4, y: P0.y + dy * s + ny * n + drift * 0.5 };
    };
    // 1. the train: dust and smoke left along the path, lit from below the horizon (warm), spreading with age
    g.filter = 'blur(5px)';
    for (const p of puffs) {
      if (p.s > sH) continue;
      const age = f - (F0 + tOf(p.s) * (FB - F0));
      const knots = 0.55 + 0.45 * Math.sin(p.s * 17 + 2.1) * Math.sin(p.s * 7.3 + 0.4); // clumps and thin stretches
      const ageB = f - FB; // the burst cloud: hot and bright at first, then just dust, spreading
      const dense = (0.35 + 0.65 * Math.pow(p.s, 2.2)) * knots + (p.s > 0.9 ? 0.7 * Math.exp(-Math.max(0, ageB) / 14) : 0);
      const grow = Math.min(1, age / 16);
      const q = at(p.s, age); const r = p.r0 * (1 + age / 90) * (p.s > 0.93 ? 1.2 : 1);
      const off = p.o * (6 + age * 0.12) * (p.s > 0.93 ? 1.8 : 1); // the burst's dust is thrown wider, unevenly
      const a = 0.09 * p.a * dense * grow * (1 - 0.25 * Math.min(1, age / 200));
      g.fillStyle = `rgba(255,${Math.round(150 + 40 * p.s)},${Math.round(120 + 30 * p.s)},${a})`;
      g.beginPath(); g.arc(q.x + nx * off, q.y + ny * off, r, 0, Math.PI * 2); g.fill();
    }
    // 2. the ionised trail: a hot green-white line that cools fast behind the head
    const N = 260;
    for (const [w, k, bl] of [[34, 0.1, 12], [12, 0.26, 4], [3.5, 0.6, 1]] as const) {
      g.filter = bl ? `blur(${bl}px)` : 'none'; g.lineWidth = w; g.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const s0 = (i / N) * sH, s1 = ((i + 1) / N) * sH;
        const age = f - (F0 + tOf(s1) * (FB - F0));
        const hot = (Math.exp(-Math.max(0, age) / 9) * (0.25 + 0.75 * s1) + 0.1 * Math.exp(-Math.max(0, age) / 60)) * (0.75 + 0.25 * Math.sin(s1 * 90 + f * 0.9));
        if (hot < 0.01) continue;
        const a = at(s0, age), b = at(s1, age);
        g.strokeStyle = `rgba(${Math.round(170 + 85 * hot)},255,${Math.round(200 + 40 * hot)},${Math.min(1, hot * k)})`;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
    }
    g.filter = 'none';
    // 3. the head, brightening as it comes down, until the burst
    const h = at(sH, 0);
    if (f <= FB + 1) {
      const pw = 0.25 + 0.75 * tH * tH;
      for (const [R, a, c] of [[260 * pw, 0.16, '190,255,215'], [70 * pw + 10, 0.55, '215,255,232'], [14 + 10 * pw, 1, '250,255,250']] as const) {
        const A = a * Math.min(1, tH * 8);
        const gr = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, R); gr.addColorStop(0, `rgba(${c},${A})`); gr.addColorStop(0.2, `rgba(${c},${A * 0.45})`); gr.addColorStop(0.5, `rgba(${c},${A * 0.12})`); gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr; g.fillRect(h.x - R, h.y - R, 2 * R, 2 * R);
      }
    }
    // 4. the terminal flash, and the pieces it throws on along the path
    if (flash > 0.005) {
      for (const [R, a, c] of [[1300, 0.5, '255,244,226'], [520, 0.8, '255,250,240'], [160, 1, '255,255,255']] as const) {
        const A = a * Math.min(1, flash);
        const gr = g.createRadialGradient(PB.x, PB.y, 0, PB.x, PB.y, R * (0.6 + 0.4 * Math.min(1, flash))); gr.addColorStop(0, `rgba(${c},${A})`); gr.addColorStop(0.12, `rgba(${c},${A * 0.55})`); gr.addColorStop(0.4, `rgba(${c},${A * 0.14})`); gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr; g.fillRect(PB.x - R, PB.y - R, 2 * R, 2 * R);
      }
    }
    const ds = f - FB;
    if (ds > 0 && ds < 26) for (const sp of sparks) {
      const L = sp.v * ds, ca = Math.cos(sp.a), sa = Math.sin(sp.a);
      const vx = ux * ca - uy * sa, vy = uy * ca + ux * sa;
      const x = PB.x + vx * L, y = PB.y + vy * L + 0.05 * ds * ds;
      g.strokeStyle = `rgba(255,236,200,${0.8 * (1 - ds / 26)})`; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(x - vx * sp.l, y - vy * sp.l); g.lineTo(x, y); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }, [f, puffs, sparks, plate, env]); // (the canvas mounts only once the plate has loaded)
  const push = 1 + 0.12 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  // the prediction, drawn on the sky while the narration says it: a dashed track to a reticle where it would come in
  // round 29d (the empty dusk held ~8 s, scored 6): the prediction starts as soon as the desert is up and draws slowly,
  // and the 19 hours between discovery and impact run down on a clock in the corner, reaching zero at the burst
  const pred = interpolate(f, [226, 340], [0, 1], clamp), predO = interpolate(f, [206, 222, FB - 30, FB - 6], [0, 1, 1, 0], clamp);
  const lab = interpolate(f, [332, 346], [0, 1], clamp);
  const cdO0 = interpolate(f, [214, 230, FB + 30, FB + 44], [0, 1, 1, 0], clamp);
  // round 30: the counter steps aside while the "19 HOURS OF WARNING" pop is up (two clocks at once read as a contradiction)
  const pop19 = TL.CARDS.find((c) => c.type === 'pop' && (c as { value?: string }).value === '19 HOURS');
  const sh0 = TL.SHOTS.find((x) => x.id === 'tc3')?.from ?? 0;
  const popO = pop19 ? interpolate(f, [pop19.from - sh0 - 8, pop19.from - sh0 + 4, pop19.to - sh0 - 4, pop19.to - sh0 + 10], [0, 1, 1, 0], clamp) : 0;
  const cdO = cdO0 * (1 - popO);
  const left = Math.max(0, 19 * 3600 * (1 - interpolate(f, [236, FB], [0, 1], clamp)));
  const hms = [Math.floor(left / 3600), Math.floor(left / 60) % 60, Math.floor(left) % 60].map((v) => String(v).padStart(2, '0')).join(':');
  const pe = { x: P0.x + dx * pred, y: P0.y + dy * pred };
  const stars = useMemo(() => { const r = mulberry32(17); return Array.from({ length: 150 }, () => ({ x: r() * 1920, y: r() * 470, s: 0.6 + r() * 1.5, a: 0.25 + r() * 0.65, tw: r() * 6 })); }, []);
  const lift = flash > 0 ? Math.min(1, flash) : 0;
  if (!plate || !env) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '60% 45%' }}>
        <AbsoluteFill style={{ filter: `brightness(${0.62 + 0.55 * lift}) saturate(${0.9 - 0.3 * lift})` }}>
          <PlateStage name={P} plate={plate} k={0.9} bloom={1.2} bloomThreshold={0.9}>
            <Env tex={env} k={0.5} />
          </PlateStage>
        </AbsoluteFill>
        {/* nautical twilight: the sky deepens upward, the glow stays low on the horizon */}
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(2,4,14,0.62) 0%, rgba(4,8,22,0.38) 32%, rgba(6,10,24,0.08) 52%, rgba(0,0,0,0) 58%)' }} />
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#eef2ff" opacity={s.a * (0.75 + 0.25 * Math.sin(f * 0.2 + s.tw)) * (1 - lift) * (1 - 0.6 * s.y / 470)} />)}
        </svg>
        {predO > 0 && (
          <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: predO }}>
            <line x1={P0.x} y1={P0.y} x2={pe.x} y2={pe.y} stroke="#ffb24a" strokeWidth={3} strokeDasharray="16 12" strokeLinecap="round" opacity={0.9} />
            <g opacity={lab} transform={`translate(${PB.x} ${PB.y})`}>
              <circle r={36} fill="none" stroke="#ffb24a" strokeWidth={3} />
              {[0, 90, 180, 270].map((a) => <line key={a} x1={0} y1={-46} x2={0} y2={-24} stroke="#ffb24a" strokeWidth={3} transform={`rotate(${a})`} />)}
              <rect x={58} y={-30} width={470} height={88} fill="rgba(6,8,12,0.72)" />
              <text x={76} y={2} fontFamily={MONO} fontSize={30} fontWeight={600} fill="#ffcf8a" letterSpacing={1}>PREDICTED ENTRY</text>
              <text x={76} y={42} fontFamily={MONO} fontSize={26} fill="#e6e8ea" letterSpacing={1}>02:46 UTC · N. SUDAN</text>
            </g>
          </svg>
        )}
        <canvas ref={ref} width={1920} height={1080} style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen' }} />
        {/* the flash lights the desert floor and the horizon under the burst */}
        <AbsoluteFill style={{ opacity: Math.min(1, flash) * 0.85, mixBlendMode: 'screen', background: 'linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(255,232,200,0.55) 58%, rgba(255,226,190,0.42) 75%, rgba(255,220,180,0.25) 100%)',
          WebkitMaskImage: `radial-gradient(ellipse 70% 90% at ${(PB.x / 19.2).toFixed(1)}% 62%, #000, rgba(0,0,0,0.25) 70%, rgba(0,0,0,0.1) 100%)` }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.4) }} />
      {cdO > 0 && <div style={{ position: 'absolute', right: 96, top: 770, textAlign: 'right', opacity: cdO, textShadow: '0 2px 12px #000' }}>
        <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 4, color: '#ffcf8a', fontWeight: 600 }}>2008 TC3 · TIME TO IMPACT</div>
        <div style={{ fontFamily: OSW, fontSize: 104, fontWeight: 600, lineHeight: 1.05, color: '#f4f1ea', fontVariantNumeric: 'tabular-nums', letterSpacing: 2 }}>{hms}</div>
        <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 2, color: '#c3c8cf' }}>PREDICTED: 02:46 UTC, 7 OCTOBER 2008</div>
      </div>}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the window: a real room, the flash, then the glass
// the room plate's four glazed panes, in frame pixels (inside the curtains)
const PANES: [number, number][][] = [
  [[972, 122], [1202, 100], [1179, 668], [970, 655]],
  [[1266, 114], [1494, 97], [1418, 692], [1234, 684]],
  [[971, 682], [1178, 698], [1166, 910], [970, 896]],
  [[1226, 712], [1412, 702], [1390, 924], [1216, 919]],
];
/** Glass blown out of the panes by the shock wave: jagged pieces left in each frame, cracks, bright broken edges. No filters (dropped over WebGL). */
export const BrokenPanes: React.FC<{ f: number; seed?: number; blown?: boolean }> = ({ f, seed = 3, blown = false }) => {
  const geo = useMemo(() => {
    const r = mulberry32(seed);
    return PANES.map((q, pi) => {
      const cx = q.reduce((a, b) => a + b[0], 0) / 4, cy = q.reduce((a, b) => a + b[1], 0) / 4;
      // what is left in the frame: annealed window glass blown in by a shock wave leaves a ragged rim and dagger shards
      // hanging from the frame toward the middle (one pane barely holds on, the rest are mostly gone). Hole radius as a
      // function of angle: a ragged base rim, cut by a few long, narrow shards.
      // (blown: the aftermath, every pane gone but a jagged fringe and a few daggers)
      const base = blown ? 0.975 + r() * 0.015 : pi === 3 ? 0.62 : 0.9 + r() * 0.06;
      const daggers = Array.from({ length: pi === 3 ? 4 : 5 + Math.floor(r() * 3) }, () => ({ a: r() * Math.PI * 2, w: 0.07 + r() * 0.12, k: 0.3 + r() * 0.4 }));
      const N = 96; const hole: [number, number][] = []; const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
      const hw = Math.abs(q[1][0] - q[0][0]) / 2, hh = Math.abs(q[3][1] - q[0][1]) / 2;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a); const d = Math.min(hw / Math.max(1e-3, Math.abs(ca)), hh / Math.max(1e-3, Math.abs(sa)));
        // the rim: a slow wobble plus small chips. The pane that holds on has a round-ish hole about the impact point
        // (its distance to the frame stops mattering), the others break out close to the frame.
        const wob = 1 - 0.05 * (Math.sin(3 * a + ph[0]) + 0.7 * Math.sin(5 * a + ph[1]) + 0.5 * Math.sin(9 * a + ph[2])) - 0.035 * r();
        const rr = pi === 3 && !blown ? Math.min(d, Math.min(hw, hh) * 1.05) : d;
        let k = base * wob * (rr / d);
        for (const g of daggers) {
          let da = Math.abs(a - g.a); da = Math.min(da, Math.PI * 2 - da);
          if (da < g.w) k = Math.min(k, g.k + (base - g.k) * Math.pow(da / g.w, 0.7)); // straight-sided, sharp tip
        }
        hole.push([cx + ca * d * k, cy + sa * d * k]);
      }
      // cracks run out from the break into the glass that is left, forking once or twice (clipped to the pane)
      const cracks: string[] = [];
      for (let i = 0; i < 16; i++) {
        const j = Math.floor(r() * N); let [x, y] = hole[j]; let a = Math.atan2(y - cy, x - cx) + (r() - 0.5) * 0.6;
        let d = `M${x.toFixed(1)},${y.toFixed(1)}`; const segs = 3 + Math.floor(r() * 4); const L = 10 + r() * 22;
        for (let k = 0; k < segs; k++) {
          a += (r() - 0.5) * 0.7; x += Math.cos(a) * L; y += Math.sin(a) * L; d += `L${x.toFixed(1)},${y.toFixed(1)}`;
          if (r() < 0.25) { const b = a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.6); cracks.push(`M${x.toFixed(1)},${y.toFixed(1)}L${(x + Math.cos(b) * L * 1.2).toFixed(1)},${(y + Math.sin(b) * L * 1.2).toFixed(1)}`); }
        }
        cracks.push(d);
      }
      return { q, hole, cracks };
    });
  }, [seed, blown]);
  const pd = (pts: [number, number][]) => 'M' + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L') + 'Z';
  const tw = (i: number) => 0.8 + 0.2 * Math.sin(f * 0.21 + i);
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        {/* reflections of the room across what glass is left: a soft diagonal streak, not a flat film */}
        <linearGradient id="bpRefl" x1="0" y1="0" x2="1" y2="1">
          {/* strong enough that what is left reads as glass beside the clear hole (at 0.06-0.14 the two looked the same, so
              the breaks read as white outlines drawn on an intact pane) */}
          <stop offset="0" stopColor="rgb(62,84,86)" stopOpacity={0.3} />
          <stop offset="0.38" stopColor="rgb(70,90,94)" stopOpacity={0.2} />
          <stop offset="0.46" stopColor="rgb(255,255,255)" stopOpacity={0.26} />
          <stop offset="0.53" stopColor="rgb(70,90,94)" stopOpacity={0.2} />
          <stop offset="1" stopColor="rgb(48,68,70)" stopOpacity={0.32} />
        </linearGradient>
        {geo.map(({ q }, i) => <clipPath key={i} id={`bpClip${i}`}><path d={pd(q)} /></clipPath>)}
      </defs>
      {geo.map(({ q, hole, cracks }, i) => (
        <g key={i} clipPath={`url(#bpClip${i})`}>
          {/* what is left of the glass: a thin, slightly darker sheet you still see the outside through */}
          <path d={pd(q) + pd([...hole].reverse())} fill="url(#bpRefl)" fillRule="evenodd" opacity={blown ? 0.42 : 1} style={blown ? { filter: 'blur(0.6px)' } : undefined} />
          {/* the hole: open air, a touch brighter than the glass around it */}
          <path d={pd(hole)} fill="#ffffff" fillOpacity={0.07} />
          {/* the broken edge: the glass's thickness shows dark green, with a bright line where it catches the light */}
          {/* (the aftermath, round 5: drawn outlines and cracks on the fringe read as vector cut-outs; it keeps only the
              glass sheet and the glints, so what is left in the frame is felt more than drawn) */}
          {!blown && <path d={pd(hole)} fill="none" stroke="#24352f" strokeWidth={1.8} strokeOpacity={0.26} strokeLinejoin="miter" transform="translate(1.4,1.6)" />}
          {!blown && <path d={pd(hole)} fill="none" stroke="#f4fbff" strokeWidth={2.2} strokeOpacity={0.16 * tw(i)} strokeLinejoin="miter" />}
          {/* the edge catches the light only where it faces it: broken glints, not an outline */}
          <path d={pd(hole)} fill="none" stroke="#ffffff" strokeWidth={blown ? 1.1 : 1.5} strokeOpacity={(blown ? 0.6 : 0.95) * tw(i)} strokeLinejoin="miter" pathLength={1} strokeDasharray="0.05 0.03 0.012 0.05 0.08 0.04 0.02 0.06" strokeDashoffset={i * 0.13} />
          {!blown && cracks.map((d, j) => <path key={j} d={d} fill="none" stroke={j % 3 ? '#f2f8ff' : '#2a3833'} strokeWidth={j % 4 ? 0.8 : 1.3} strokeOpacity={j % 3 ? 0.55 : 0.4} />)}
        </g>
      ))}
    </svg>
  );
};
const WIN = { x0: 0.02, x1: 0.55, y0: -0.66, y1: 0.8, d: 2.7, floor: -1.35 };
// round 31: where the watcher stands, a pace inside the window, and which way they face (away from us, toward the glass)
const WATCH_SX = 0.3, WATCH_D = 2.05;
const WATCH_AT: V3 = (() => { const p = onPlate('room', WATCH_SX, 0, WATCH_D); return [p[0], WIN.floor, p[2]]; })();
const WATCH_YAW = Math.atan2(-WATCH_AT[0], -WATCH_AT[2]) + Math.PI;
export const ShotWindowP: React.FC<{ dur: number; empty?: boolean; same?: boolean }> = ({ dur, empty = false, same = false }) => {
  const f = useCurrentFrame();
  const P: PlateName = 'room';
  const plate = usePlate(P), env = usePHHdri('small_empty_room_1');
  const blast = empty ? -400 : cueIn('window', 'Around fifteen', Math.round(dur * 0.45)) - 18;
  // the flash floods in first; the glass comes minutes later with the shock wave
  const light = empty ? 0 : interpolate(f, [0, 8, 70, 120], [1.0, 0.8, 0.3, 0.06], clamp);
  const t = Math.max(0, (f - blast) / 75); // seconds, in slow motion so the glass can be seen
  const shards = useMemo(() => {
    const r = mulberry32(empty ? 8 : 6);
    return Array.from({ length: empty ? 900 : 320 }, () => {
      const sx = WIN.x0 + r() * (WIN.x1 - WIN.x0), sy = WIN.y0 + r() * (WIN.y1 - WIN.y0);
      const p = new THREE.Vector3(...onPlate(P, sx, sy, WIN.d));
      const inward = p.clone().normalize().multiplyScalar(-(1.8 + r() * 3.6));
      const v = inward.add(new THREE.Vector3((r() - 0.5) * 2.2, (r() - 0.2) * 1.6, (r() - 0.5) * 1.2));
      return { p, v, s: (0.012 + r() * r() * 0.07) * (same ? 1.6 : 1), w: new THREE.Vector3(r() * 14, r() * 14, r() * 14), asp: 0.4 + r() * 0.8 };
    });
  }, [empty, same]);
  const tt = empty ? 30 : t;
  const poses = shards.map((s) => {
    // fall time to the floor; after that the shard lies still
    const h = s.p.y - WIN.floor; const tl = (s.v.y + Math.sqrt(s.v.y * s.v.y + 19.6 * h)) / 9.8; const u = Math.min(tt, tl);
    const p = s.p.clone().addScaledVector(s.v, u); p.y -= 4.9 * u * u; if (p.y < WIN.floor + 0.01) p.y = WIN.floor + 0.01;
    const landed = tt >= tl;
    return { p, r: landed ? [Math.PI / 2, 0, s.w.z * tl] as V3 : [s.w.x * u, s.w.y * u, s.w.z * u] as V3, s: s.s, asp: s.asp };
  }).filter((q) => q.p.length() > 0.35);
  // a handful of irregular slivers (a broken pane makes long, thin, angular pieces, not neat triangles)
  const shardGeos = useMemo(() => { const r = mulberry32(77); return Array.from({ length: 6 }, () => {
    const n = 4 + Math.floor(r() * 2); const pts: number[] = [0, 0, 0];
    const ang = Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2 + (r() - 0.5) * 0.9).sort((a, b) => a - b);
    const rim = ang.map((a, i) => [Math.cos(a) * (i % 2 ? 0.25 + r() * 0.3 : 0.7 + r() * 0.5), Math.sin(a) * (0.3 + r() * 0.8)]);
    for (let i = 0; i < n; i++) { const a = rim[i], b = rim[(i + 1) % n]; pts.push(a[0], a[1], 0, b[0], b[1], 0, 0, 0, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.slice(3), 3)); g.computeVertexNormals(); return g; }); }, []);
  const shardMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9fb4bf', roughness: 0.04, metalness: 0.85, side: THREE.DoubleSide, envMapIntensity: 2.2, transparent: true, opacity: 0.55, depthWrite: false }), []);
  // plaster dust and glass glitter thrown in with the shards
  const dust: Puff[] = useMemo(() => [], []);
  dust.length = 0;
  if (!empty && t > 0) {
    const r = mulberry32(5);
    for (let i = 0; i < 40; i++) {
      const sx = WIN.x0 + r() * (WIN.x1 - WIN.x0), sy = WIN.y0 + r() * (WIN.y1 - WIN.y0) * 0.9;
      const p0 = new THREE.Vector3(...onPlate(P, sx, sy, WIN.d)); const sp = 0.6 + r() * 1.4;
      const p = p0.clone().addScaledVector(p0.clone().normalize(), -sp * Math.min(t, 2.5)).add(new THREE.Vector3((r() - 0.5) * t, -0.15 * t * t, 0));
      dust.push({ p, size: 0.12 + t * 0.25 * r(), c: [0.78, 0.76, 0.72], a: 0.12 * Math.exp(-t / 3) * Math.min(1, t * 4), rot: r() * 6 + t * 0.3 });
    }
  }
  if (empty) {
    // round 6: with no glass left, air moves through the frame: warm dust from outside drifts in through the opening and
    // spreads into the room, each wisp on its own loop (this is what says the window is gone)
    const r = mulberry32(17);
    for (let i = 0; i < 34; i++) {
      const sx = WIN.x0 + r() * (WIN.x1 - WIN.x0), sy = WIN.y0 + 0.15 + r() * (WIN.y1 - WIN.y0) * 0.8;
      const life = 90 + r() * 70, ph = ((f + r() * life) % life) / life; // 0 at the window, 1 well inside the room
      const p0 = new THREE.Vector3(...onPlate(P, sx, sy, WIN.d - 0.1));
      const p = p0.clone().addScaledVector(p0.clone().normalize(), -1.6 * ph).add(new THREE.Vector3((r() - 0.5) * 0.6 * ph, -0.12 * ph + 0.05 * Math.sin(f * 0.03 + i), 0));
      dust.push({ p, size: 0.35 + 0.9 * ph, c: [0.86, 0.76, 0.62], a: 0.24 * Math.sin(Math.PI * ph) ** 1.5, rot: r() * 6 + ph * 0.8 });
    }
  }
  const motes: Puff[] = [];
  { const r = mulberry32(9); for (let i = 0; i < 60; i++) { const sx = (r() - 0.5) * 2.2, sy = (r() - 0.5) * 2; const p = new THREE.Vector3(...onPlate(P, sx + Math.sin(f * 0.01 + i) * 0.03, sy + f * 0.0006, 1.2 + r() * 2.5)); motes.push({ p, size: 0.012 + r() * 0.02, c: [1.6, 1.5, 1.4], a: (empty ? 0.5 : 0.25) * (0.5 + 0.5 * Math.sin(f * 0.07 + i)) }); } }
  const sh = shake(f, interpolate(f, [blast, blast + 3, blast + 30], [0, 1, 0], clamp) * 18, 3);
  const winPx = toPx(P, onPlate(P, (WIN.x0 + WIN.x1) / 2, 0.05, WIN.d));
  const push = 1 + 0.05 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  // the aftermath is its own shot, not shot 10 again: it opens low on the glass across the floor and tilts up to the
  // empty frame, in the dusty, warm light now coming straight in
  const tu = ease(interpolate(f, [0, dur], [0, 1], clamp));
  // round 31 (same): the aftermath from shot 10's own camera, so the room reads as the one the watcher stood in, now empty
  const xf = empty && !same ? `scale(${1.45 - 0.2 * tu})` : empty ? `scale(${1.0 + 0.04 * tu})` : `translate(${sh.o[0]}px, ${sh.o[1]}px) rotate(${sh.roll * 20}deg) scale(${push})`;
  const xo = empty && !same ? `58% ${97 - 50 * tu}%` : '60% 50%';
  if (!plate || !env) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: xf, transformOrigin: xo, filter: empty ? 'sepia(0.22) saturate(0.75) brightness(0.95) contrast(1.06)' : `brightness(${0.92 + light * 0.45}) saturate(${1 - light * 0.25})` }}>
        <PlateStage name={P} plate={plate} k={0.95} bloom={1.2} bloomThreshold={0.9} far={60}>
          <Env tex={env} k={1} />
          {/* round 31: someone at the window, looking at the light (the empty room under "people went to their windows"
              scored 6.5): a silhouette, back to us, against the glow */}
          {!empty && <MocapCharacter file="sketchfab/man_rigged.glb" height={1.76} source="mixamo/Standing_Idle.fbx" time={1.2 + f / 30} plaster silhouette lockXZ
            position={WATCH_AT} rotationY={WATCH_YAW} relaxHands={0.35} />}
          {(empty || t > 0) && poses.map((q, i) => (
            <group key={i} position={q.p} rotation={q.r} scale={[q.s, q.s * q.asp, q.s]}>
              <mesh geometry={shardGeos[i % shardGeos.length]} material={shardMat} />
            </group>
          ))}
          {/* glints: a shard catching the light as it turns */}
          <Billboards puffs={(empty || t > 0 ? poses : []).filter((_, i) => i % 3 === 0).map((q, i) => ({ p: q.p, size: q.s * (empty ? 1.4 : 2.2), c: [2.2, 2.3, 2.5] as [number, number, number],
            // flying shards flash as they turn; the ones lying on the floor in the aftermath catch the light slowly, each at its own rate
            // (all of them on a 7-frame beat strobed)
            a: empty ? 0.7 * Math.max(0, Math.sin(f * (0.05 + 0.04 * ((i * 0.618) % 1)) + i * 1.7)) ** 10 : Math.max(0, Math.sin(f * 0.9 + i * 1.7)) ** 6 }))} max={120} map={softTex()} additive toneMapped={false} renderOrder={4} />
          <Billboards puffs={dust} max={90} map={smokeTex()} renderOrder={2} />
          <Billboards puffs={motes} max={60} map={softTex()} additive toneMapped={false} renderOrder={3} />
        </PlateStage>
        {/* the flash: the window blazes and the light floods across the room */}
        <Spill x={winPx.x} y={winPx.y} r={1400} a={light * 0.4} color="255,246,228" />
        <Spill x={winPx.x} y={winPx.y} r={420} a={light * 0.6} color="255,255,250" />
        {empty && <Spill x={winPx.x} y={winPx.y} r={1500} a={0.2} color="236,212,178" />}
        {/* round 6: in the aftermath the frame is simply empty (every drawn remnant, outlined or filled, read as a cut-out);
            the glass on the floor and its glints say what happened */}
        {!empty && t > 0 && <BrokenPanes f={f} seed={3} />}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: '#fff', opacity: interpolate(f, [blast, blast + 2, blast + 10], [0, 0.35, 0], clamp) }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the airburst over the city
// round 9: rebuilt around a moving point source (src/v2/Airburst.tsx)
export { ShotAirburstP } from './Airburst';

// ---------------------------------------------------------------- the shock front reaches the city
/**
 * The front itself, from a real photograph: the billowing top band of the Redoubt eruption column (R. Clucas, USGS,
 * public domain; matted by scripts/plume_matte.py), laid edge to edge (alternate cards mirrored) into a wall of dust and
 * debris facing the camera, tinted to dust, churning slowly. Perspective does the rest as it rolls in. Round 4: the
 * particle billboards alone read as a soft haze, not a front.
 */
const DustFront: React.FC<{ name: PlateName; dist: number; ground: number; tex: THREE.Texture; f: number; a: number; grow: number }> = ({ name, dist, ground, tex, f, a, grow }) => {
  const I = plateInfo(name);
  const q = useMemo(() => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(I.r, I.u, I.f.clone().negate())), [I]);
  // round 5: the Redoubt band, stretched 1.7x and tiled four times, smeared vertically and stepped along its top. Now a
  // real haboob (Taji, 2006): one wall of dust photographed side-on, used at its own proportions, the second card mirrored
  const N = 2, AR = 2550 / 502;
  const texs = useMemo(() => Array.from({ length: N }, (_, i) => { const t = tex.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(i % 2 ? -1 : 1, 1); t.offset.set(i % 2 ? 1 : 0, 0); return t; }), [tex]);
  const mats = useMemo(() => texs.map(() => {
    const m = new THREE.MeshBasicMaterial({ map: texs[0], transparent: true, depthWrite: false, toneMapped: false, fog: false, color: new THREE.Color('#e2d4c4') });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        // the foot of the wall is darker and denser: unlit dust, and the street-level haze it pushes ahead of it
        float fy = vMapUv.y;
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 0.7, fy));`);
    };
    return m;
  }), [texs]);
  texs.forEach((t, i) => { mats[i].map = t; t.offset.x = (i % 2 ? 1 : 0) + Math.sin(f * 0.008 + i) * 0.01; });
  mats.forEach((m) => { m.opacity = a; });
  const W = 2 * dist * I.tx * 1.25 + 300; const cw = W / N * 1.12; const ch = cw / AR * grow;
  const C = I.f.clone().setY(0).normalize().multiplyScalar(dist); C.y = ground + ch / 2 - ch * 0.06;
  if (a <= 0) return null;
  // the two halves overlap; the mirrored one is set back a little and lower so the join is not a mirror line
  return (<group position={C} quaternion={q}>
    {mats.map((m, i) => <mesh key={i} position={[(i - 0.5) * (W / N) * 0.9, i * -ch * 0.07, -i * 2]} scale={[1, i ? 0.86 : 1, 1]} material={m} renderOrder={1}><planeGeometry args={[cw, ch]} /></mesh>)}
  </group>);
};

export const ShotShockwaveP: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const P: PlateName = 'shock';
  const plate = usePlate(P), fg = useTexFile('assets/ph/plates/shock_fg.png'), env = usePHHdri('sunset_jhbcentral');
  const plumeTex = useTexFile('assets/archive/use/haboob_wall.png');
  const fPass = Math.round(dur * 0.74);
  const R = interpolate(f, [0, fPass], [4600, 0], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 1.4) });
  const G = -42; // street level below the rooftop
  const I = plateInfo(P);
  const wall = useMemo(() => { const r = mulberry32(61); return Array.from({ length: 340 }, () => ({ x: (r() - 0.5) * 3.4, back: r() * r() * 320, h: Math.pow(r(), 1.5), s: 0.6 + r() * 0.8, rot: r() * 6.28, sh: 0.75 + r() * 0.25 })); }, []);
  const debris = useMemo(() => { const r = mulberry32(62); return Array.from({ length: 180 }, () => ({ x: (r() - 0.5) * 3, ahead: r() * 120, h: 5 + r() * 120, s: 0.5 + r() * 2.4, ph: r() * 6.28 })); }, []);
  const dirH = (x: number) => { const d = I.f.clone().addScaledVector(I.r, x * I.tx); d.y = 0; return d.normalize(); };
  // after it reaches us the front keeps going, past and behind the camera: the view clears to a haze
  const Rm = f <= fPass ? R : -(f - fPass) * 32;
  const puffs: Puff[] = wall.map((q) => {
    const along = Rm + q.back; const rr = Math.max(8, along); const p = dirH(q.x).multiplyScalar(rr);
    p.y = G + 20 + q.h * (300 - q.back * 0.4) + Math.sin(f * 0.05 + q.rot) * 6;
    const c = (0.34 + 0.22 * q.h) * q.sh;
    // dust right at the lens thins out, so the frame becomes a brown haze with the city still in it, never a blank card
    const nearFade = Math.pow(Math.min(1, Math.max(0, (rr - 50) / 650)), 1.4);
    return { p, size: (110 + q.h * 190) * q.s, c: [c * 1.22, c * 1.03, c * 0.88], a: along < 8 ? 0 : (0.94 - q.back / 700) * nearFade * 0.45 * Math.min(1, Math.max(0, (1500 - rr) / 900)), rot: q.rot + f * 0.01 };
  });
  const bits: Puff[] = debris.map((q) => {
    const rr = Math.max(4, R - q.ahead); const p = dirH(q.x).multiplyScalar(rr); p.y = G + q.h + Math.sin(f * 0.3 + q.ph) * 3;
    return { p, size: q.s, c: [0.12, 0.1, 0.08], a: R - q.ahead > 4 ? 0.9 : 0, rot: q.ph + f * 0.3 };
  });
  const near = interpolate(f, [fPass - 50, fPass], [0, 1], clamp);
  // the hit peaks as the front arrives, then settles to a rumble (round 6: held at full strength after the pass it rolled
  // the frame +-10 degrees at 6 Hz, which read as a fault)
  const hit = interpolate(f, [fPass - 50, fPass, fPass + 20, dur], [0, 1, 0.3, 0.18], clamp);
  const sh = shake(f, hit * hit * 22, 5);
  // the dust swallows the view but never to a blank frame: the buildings stay faintly visible through it
  const engulf = interpolate(f, [fPass - 14, fPass + 4, dur], [0, 0.38, 0.3], clamp);
  // the dust rises behind the skyline until the front reaches the nearest blocks, then it is in front of everything
  const fgOpacity = interpolate(R, [180, 420], [0, 1], clamp);
  const dim = interpolate(f, [0, fPass], [0, 0.35], clamp);
  // the photographed front: solid while it is out over the city, thinning as it reaches the lens
  const frontA = Rm > 0 ? Math.pow(Math.min(1, Math.max(0, (Rm - 40) / 500)), 1.2) : 0;
  if (!plate || !fg || !env || !plumeTex) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translate(${sh.o[0]}px, ${sh.o[1]}px) rotate(${sh.roll * 6}deg) scale(${1.04 + near * 0.12})`, filter: `brightness(${1 - dim}) sepia(${dim * 0.6})` }}>
        <PlateStage name={P} plate={plate} fg={fg} fgOpacity={fgOpacity} k={0.95} bloom={0.9} bloomThreshold={0.9}>
          <Env tex={env} k={0.6} />
          <DustFront name={P} dist={Math.max(30, Rm + 60)} ground={G} tex={plumeTex} f={f} a={frontA} grow={interpolate(f, [0, fPass], [1.7, 2.8], clamp)} />
          <Billboards puffs={puffs} max={340} map={smokeTex()} renderOrder={1} />
          <Billboards puffs={bits} max={180} map={smokeTex()} renderOrder={2} />
        </PlateStage>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 60%, rgba(120,104,88,0.88), rgba(70,60,50,1))', opacity: engulf }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the alert reaches every phone in the city
/**
 * The night plate, with windows switching on one after another as the alert spreads. Each lit window is a crop of
 * cityLit.jpg (scripts/plates.py --city): the real window, its glass glowing and its frames dark, so it reads as a room.
 */
/** Far buildings: tower and block faces where single windows light up (plate px, 3200x1800), with their window grid. */
const FAR: { z: [number, number, number, number]; gx: number; gy: number }[] = [
  // only real facades: the glass tower (full width above the white wall, its right strip below it) and the arched block.
  // (A wider zone once put lights on the blank wall, a chimney and the rooftop railing.)
  { z: [1860, 20, 2200, 170], gx: 46, gy: 38 }, { z: [2062, 170, 2196, 530], gx: 44, gy: 38 }, { z: [70, 380, 520, 600], gx: 40, gy: 34 },
];
export const ShotCityPhonesP: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const S = 0.6; // plate px → frame px
  const list = useMemo(() => { const r = mulberry32(23); return (rooms as number[][]).map((q) => ({ q, d: Math.hypot((q[0] + q[2]) / 2 - 1700, (q[1] + q[3]) / 2 - 900) + r() * 500, ph: r() * 6, px: 0.2 + r() * 0.6, py: 0.55 + r() * 0.25 })); }, []);
  const far = useMemo(() => { const r = mulberry32(29); const out: { x: number; y: number; w: number; h: number; d: number; ph: number; warm: boolean }[] = [];
    for (const { z, gx, gy } of FAR) for (let x = z[0]; x < z[2] - gx * 0.6; x += gx) for (let y = z[1]; y < z[3] - gy * 0.6; y += gy) {
      if (r() < 0.72) continue;
      out.push({ x: x + gx * 0.12, y: y + gy * 0.34, w: gx * 0.76, h: gy * 0.3, d: Math.hypot(x - 1700, y - 900) + r() * 700, ph: r() * 6, warm: r() < 0.4 });
    }
    return out; }, []);
  const wave = interpolate(f, [6, dur - 24], [0, 3000], clamp);
  const push = 1 + 0.06 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  const on = (d: number) => interpolate(wave - d, [0, 24], [0, 1], clamp);
  const lit = staticFile('assets/ph/plates/cityLit.jpg');
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '53% 50%' }}>
        <Img src={staticFile(plateFile('cityNight'))} style={{ position: 'absolute', width: 1920, height: 1080 }} />
        {list.map(({ q, d, ph, px, py }, i) => {
          const pa = on(d), a = on(d + 330); if (pa <= 0) return null;
          // a phone screen in a dark room: it flickers on, then the room light follows
          const flick = a < 1 ? (Math.sin(f * 1.7 + ph) > 0 ? 1 : 0.55) : 0.9 + 0.1 * Math.sin(f * 0.3 + ph);
          const [x0, y0, x1, y1] = q.map((v) => v * S);
          const crop: React.CSSProperties = { position: 'absolute', left: x0, top: y0, width: x1 - x0, height: y1 - y0, backgroundImage: `url(${lit})`, backgroundSize: '1920px 1080px', backgroundPosition: `${-x0}px ${-y0}px` };
          const phone = pa * (a < 1 ? 1 : 0.7) * (0.85 + 0.15 * Math.sin(f * 0.9 + ph));
          const pxl = x0 + (x1 - x0) * px, pyl = y0 + (y1 - y0) * py;
          return (
            <React.Fragment key={i}>
              {a > 0 && <>
              {/* graded down from the relit plate (flat, uniform panels read as pasted light): a ceiling light, the room falling
                  off toward the floor, the frames dark */}
              <div style={{ ...crop, opacity: a * flick, filter: 'brightness(0.74) contrast(1.22) saturate(1.08)' }} />
              <div style={{ ...crop, backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.08) 35%, rgba(0,0,0,0.5) 100%)', opacity: a }} />
              {/* the light spilling out onto the facade */}
              <div style={{ ...crop, opacity: a * flick * 0.28, filter: 'blur(16px)', mixBlendMode: 'screen', transform: 'scale(1.2)' }} />
              </>}
              {/* the phone first: a cold point of light in a dark room, held up to a face; the room light follows */}
              <div style={{ position: 'absolute', left: pxl - 2.5, top: pyl - 4, width: 5, height: 8, borderRadius: 1.5, background: '#eaf2ff', opacity: phone, boxShadow: '0 0 6px 2px rgba(170,200,255,0.9), 0 0 22px 8px rgba(120,160,255,0.35)' }} />
            </React.Fragment>
          );
        })}
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          <defs><filter id="soft"><feGaussianBlur stdDeviation="1.2" /></filter></defs>
          {far.map((p, i) => { const a = on(p.d); return a <= 0 ? null : <rect key={i} x={p.x * S} y={p.y * S} width={p.w * S} height={p.h * S} fill={p.warm ? '#ffc98a' : '#bcd4ff'} opacity={a * (0.38 + 0.14 * Math.sin(f * 0.3 + p.ph))} filter="url(#soft)" />; })}
        </svg>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- size lineups, standing in a real field
/**
 * The scanned rocks, a covered car and a person (a dark scale silhouette) standing in a real dry field (Poly Haven
 * dry_field, CC0), lit by the same panorama, with their shadows cast onto the photograph.
 * small: person, 2008 TC3, 2023 CX1, 2024 BX1, a car. big: the 60 m fiction rock towering over the treeline, Chelyabinsk's 18 m, a car, a person.
 */
const H_CAM = 1.7; // the panorama was shot from about eye height
const SUN_DIR = new THREE.Vector3(0.65, 0.59, 0.47).normalize();
export const ShotLineupP: React.FC<{ dur: number; big?: boolean }> = ({ dur, big = false }) => {
  const f = useCurrentFrame();
  const P: PlateName = big ? 'fieldWide' : 'field';
  const plate = usePlate(P), env = usePHHdri('dry_field');
  const r1 = usePHModel('moon_rock_03'), r4 = usePHModel('moon_rock_04'), r7 = usePHModel('moon_rock_07'), r2 = usePHModel('moon_rock_02'), r5 = usePHModel('moon_rock_05'), car = usePHModel('covered_car');
  const objs = useMemo(() => {
    if (!(r1 && r4 && r7 && r2 && r5 && car)) return null;
    const o = { tc3: fitBase(r1, 4, 'max')!, cx1: fitBase(r4, 1, 'max')!, bx1: fitBase(r7, 1, 'max')!, car: fitBase(car, 1.5)!, rock60: fitBase(r2, 60, 'max')!, chel: fitBase(r5, 18, 'max')! };
    // the lunar-rock scans are near-white; a stony meteoroid is dark grey-brown: darken and warm their albedo so they sit
    // in the dusk plate instead of glowing on it
    for (const k of ['tc3', 'cx1', 'bx1', 'rock60', 'chel'] as const) o[k].traverse((m) => {
      const mesh = m as THREE.Mesh; if (!mesh.isMesh) return;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone(); mat.color = new THREE.Color('#8c8070');
      // blown up to 18-60 m, the 1 m scan's fine normal detail turned into bright aliased streaks: soften it, and no glints
      if (k === 'rock60' || k === 'chel') { mat.normalScale = new THREE.Vector2(0.35, 0.35); mat.roughness = 1; mat.metalness = 0; }
      mesh.material = mat;
    });
    return o;
  }, [r1, r4, r7, r2, r5, car]);
  // a soft contact shadow under each object (the low, diffuse dusk light casts almost none, so they floated)
  const contact = (p: V3, w: number, d: number, o = 0.75) => (
    <mesh position={[p[0], p[1] + 0.02, p[2]]} rotation={[-Math.PI / 2, 0, -yaw]} renderOrder={1}>
      <planeGeometry args={[w, d]} /><meshBasicMaterial map={softTex()} color="#000" transparent opacity={o} depthWrite={false} toneMapped={false} />
    </mesh>
  );
  const I = plateInfo(P);
  // a point on the ground: `lat` metres to the side of the view line, `d` metres out
  const fwd = new THREE.Vector3(I.f.x, 0, I.f.z).normalize(), side = new THREE.Vector3(I.r.x, 0, I.r.z).normalize();
  const G = (lat: number, d: number, y = 0): V3 => { const v = fwd.clone().multiplyScalar(d).addScaledVector(side, lat); return [v.x, -H_CAM + y, v.z]; };
  const yaw = Math.atan2(-fwd.x, -fwd.z); // rotation that turns a model to face the camera
  const pop = (a: number) => ease(interpolate(f, [a, a + 18], [0, 1], clamp));
  const a = { tc3: pop(20), cx1: pop(50), bx1: pop(70), rock60: pop(10), chel: pop(30) };
  const L: Record<'rock60' | 'chel' | 'car' | 'person' | 'tc3' | 'cx1' | 'bx1', V3> = big
    ? { rock60: G(8, 98), chel: G(48, 98), car: G(11, 65), person: G(-1, 66),  // round 29b: chel on the same ground line as the 60 m rock (it stood nearer and read ~half its height)
       tc3: G(0, 0), cx1: G(0, 0), bx1: G(0, 0) }
    : { person: G(-4.6, 15), tc3: G(-1.4, 15), cx1: G(2.0, 15.4), bx1: G(3.5, 15.2), car: G(6.6, 16.5), rock60: G(0, 0), chel: G(0, 0) };
  const label = (p: V3, h: number) => toPx(P, [p[0], p[1] + h, p[2]]);
  const push = 1 + 0.05 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  if (!plate || !env || !objs) return null;
  const sun = SUN_DIR.clone().multiplyScalar(big ? 400 : 40);
  const tag = (p: { x: number; y: number }, title: string, sub: string, color: string, o: number) => (
    <div style={{ position: 'absolute', left: p.x, top: p.y - 78, transform: 'translateX(-50%)', textAlign: 'center', opacity: o, textShadow: '0 2px 10px rgba(0,0,0,0.85)', background: 'rgba(4,6,10,0.55)', padding: '4px 14px 6px', whiteSpace: 'nowrap' }}>
      <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 30, letterSpacing: 4, color }}>{title}</div>
      <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: '#f2efe8' }}>{sub}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '50% 60%' }}>
        <PlateStage name={P} plate={plate} k={0.96} bloom={0.5} bloomThreshold={0.95} far={3000}>
          <Env tex={env} k={0.9} />
          {/* catches the objects' shadows on the photographed ground */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -H_CAM + 0.01, 0]} receiveShadow><planeGeometry args={[2000, 2000]} /><shadowMaterial opacity={0.5} /></mesh>
          {big ? (<>
            {contact(L.rock60, 84 * a.rock60, 70 * a.rock60)}{contact(L.chel, 26 * a.chel, 22 * a.chel)}{contact(L.car, 6, 3.5, 0.6)}{contact(L.person, 1.4, 1.4, 0.6)}
            <primitive object={objs.rock60} position={L.rock60} rotation={[0, yaw + 0.6, 0]} scale={a.rock60} />
            <primitive object={objs.chel} position={L.chel} rotation={[0, yaw, 0]} scale={a.chel} />
            <primitive object={objs.car} position={L.car} rotation={[0, yaw - 1.2, 0]} />
            <MocapCharacter file="sketchfab/man_rigged.glb" height={1.8} source="mixamo/Standing_Idle.fbx" time={1.2} plaster smooth lockXZ position={L.person} rotationY={yaw} relaxHands={0.35} />
          </>) : (<>
            {contact(L.person, 1.3, 1.3, 0.6)}{contact(L.tc3, 5.6 * a.tc3, 4.6 * a.tc3)}{contact(L.cx1, 1.5 * a.cx1, 1.3 * a.cx1)}{contact(L.bx1, 1.5 * a.bx1, 1.3 * a.bx1)}{contact(L.car, 6, 3.4, 0.6)}
            <MocapCharacter file="sketchfab/man_rigged.glb" height={1.8} source="mixamo/Standing_Idle.fbx" time={1.2} plaster smooth lockXZ position={L.person} rotationY={yaw + 0.3} relaxHands={0.35} />
            <primitive object={objs.tc3} position={L.tc3} rotation={[0, yaw, 0]} scale={a.tc3} />
            <primitive object={objs.cx1} position={L.cx1} scale={a.cx1} />
            <primitive object={objs.bx1} position={L.bx1} scale={a.bx1} />
            <primitive object={objs.car} position={L.car} rotation={[0, yaw - 1.35, 0]} />
          </>)}
          <hemisphereLight args={['#c9d6e6', '#6b5a3c', big ? 0.6 : 0.25]} />
          <directionalLight position={[sun.x, sun.y, sun.z]} intensity={1.3} color="#ffe6c8" castShadow shadow-mapSize={big ? [4096, 4096] : [2048, 2048]}
            shadow-camera-left={big ? -160 : -20} shadow-camera-right={big ? 160 : 20} shadow-camera-top={big ? 160 : 20} shadow-camera-bottom={big ? -160 : -20} shadow-camera-far={big ? 1000 : 100} shadow-bias={big ? -0.006 : -0.0004} shadow-normalBias={big ? 1.6 : 0.02} />
        </PlateStage>
        {big ? (<>
          {tag(label(L.chel, 20), 'CHELYABINSK', '≈ 18 M · 2013', '#f2efe8', a.chel)}
          {/* at the rock's foot, to scale: specks. A leader line and a ring find them */}
          {([[L.person, 1.8, 13, 'PERSON', '1.8 M', pop(50)], [L.car, 1.5, 8, 'CAR', '4.5 M', pop(40)]] as const).map(([p, h, lh, t1, t2, o], i) => {
            const top = label(p as V3, h + 0.6), mid = label(p as V3, h * 0.5), lab = label(p as V3, lh);
            return (<React.Fragment key={i}>
              <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: o }}>
                <line x1={lab.x} y1={lab.y + 6} x2={top.x} y2={top.y} stroke="#f2efe8" strokeWidth={2} strokeOpacity={0.85} />
                <circle cx={mid.x + (i === 1 ? 22 : 0)} cy={mid.y} r={i === 1 ? 22 : 16} fill="none" stroke="#f2efe8" strokeWidth={2} strokeOpacity={0.9} />
              </svg>
              {tag(lab, t1, t2, '#f2efe8', o)}
            </React.Fragment>);
          })}
        </>) : (<>
          {/* each label tied to its object by a short leader line */}
          {([[L.person, 1.85, 3.0, 'PERSON', '1.8 M', '#d9dde3', pop(4)], [L.tc3, 1.2, 2.9, '2008 TC3', '≈ 4 M', AMBER_, a.tc3],
            [L.cx1, 0.45, 1.75, '2023 CX1', '≈ 1 M', AMBER_, a.cx1], [L.bx1, 0.6, 1.75, '2024 BX1', '≈ 1 M', AMBER_, a.bx1],
            [L.car, 1.25, 2.9, 'CAR', '4.5 M', '#d9dde3', pop(4)]] as const).map(([p, h, lh, t1, t2, c, o], i) => {
            const top = label(p as V3, h + 0.12), lab = label(p as V3, lh);
            return (<React.Fragment key={i}>
              <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: o }}>
                <line x1={lab.x} y1={lab.y + 2} x2={top.x} y2={top.y} stroke={c} strokeWidth={2} strokeOpacity={0.8} />
              </svg>
              {tag(lab, t1, t2, c, o)}
            </React.Fragment>);
          })}
        </>)}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
