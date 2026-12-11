import React from 'react';
import { AbsoluteFill, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { MONO, OSW } from '../ui/DocOverlay';
import { CleanCtx } from './clean';
import { ShotGap3D } from './Space3D';
import { TagC } from './Archive';
import { ROOM_SPLIT } from './R31';
import { ShotSection } from './R30';
import { ShotAftermath } from './R31';

/** Round 32 shots (after the round-31 audit and cold watch). */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
const AMBER = '#ffb24a';

// ------------------------------------------------------------------------------------------------ our dot
/**
 * 02 / 15 (round 32): the story's own discovery, in the film's own language. Round 31 put the fictional "At four fifty-two
 * … a computer flags a dot that moved" over real 2014 AA frames (fiction over evidence), and 15 was a 2 px dot on a still
 * photo (6). Now both are the same four exposures (scripts/r32_our_blink.py: a CCD field in brightening dawn twilight,
 * DRAMATIZATION), laid out like a real find: at 0:14 the viewer meets the dot; at 2:50, "At four fifty-two … one does",
 * the same frames come back and the viewer knows what it is. The flag carries the designation the NEOCP list shows next.
 */
const OUR_POS = [[58, 176], [104, 160], [150, 144], [196, 128]];
const STAMP = ['04:42:12', '04:45:28', '04:48:44', '04:52:00'];
export const ShotOurBlink: React.FC<{ dur: number; flagAt: number; variant: 'open' | 'catch' }> = ({ dur, flagAt, variant }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const k = Math.floor(f / 14) % 4;
  const VS = 3.6, VW = 269 * VS, VH = 256 * VS, VX = 1840 - VW, VY = (1080 - VH) / 2 + 10;
  const push = 1 + 0.04 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  const [ax, ay] = OUR_POS[k];
  const px = VX + ax * VS, py = VY + ay * VS;
  const on = ramp(f, flagAt, flagAt + 10);
  const txt = (i: number) => ramp(f, 8 + i * 14, 22 + i * 14);
  const open = variant === 'open';
  return (
    <AbsoluteFill style={{ background: '#07080a' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: `${VX + VW / 2}px 540px` }}>
        <div style={{ position: 'absolute', left: VX - 3, top: VY - 3, width: VW + 6, height: VH + 6, border: '3px solid #2a2e35', background: '#000' }} />
        <Img src={staticFile(`assets/archive/use/r32/our_blink/f_${k + 1}.png`)} style={{ position: 'absolute', left: VX, top: VY, width: VW, height: VH, imageRendering: 'pixelated' }} />
        {!clean && <div style={{ position: 'absolute', left: VX, top: VY - 44, width: VW, display: 'flex', justifyContent: 'space-between', whiteSpace: 'nowrap', fontFamily: MONO, fontSize: 24, letterSpacing: 2, color: '#aeb5bf' }}>
          <span>SURVEY CAMERA · E. TURKEY</span><span style={{ color: '#f1ede4' }}>EXPOSURE {k + 1}/4 · {STAMP[k]}</span>
        </div>}
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: on }}>
          {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => <path key={i} d={`M${px + sx * 52},${py + sy * 30} L${px + sx * 52},${py + sy * 52} L${px + sx * 30},${py + sy * 52}`} fill="none" stroke={AMBER} strokeWidth={4} />)}
          <line x1={px + 52} y1={py - 52} x2={px + 110} y2={py - 110} stroke={AMBER} strokeWidth={3} />
        </svg>
        {!clean && <div style={{ position: 'absolute', left: Math.min(px + 116, VX + VW - 400), top: py - 172, opacity: on, background: 'rgba(5,6,9,0.85)', padding: '6px 14px' }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 2, color: AMBER }}>MOVING OBJECT</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: '#f1ede4', marginTop: 2 }}>FLAGGED 04:52 · P21kR1x</div>
        </div>}
      </AbsoluteFill>
      {!clean && <div style={{ position: 'absolute', left: 90, top: 270, width: 640, fontFamily: MONO, color: '#d6dae0' }}>
        <div style={{ opacity: txt(0), fontSize: 28, letterSpacing: 4, color: AMBER, fontWeight: 700 }}>{open ? 'OUR STORY BEGINS HERE' : 'SIX HOURS BEFORE IMPACT'}</div>
        <div style={{ opacity: txt(0), fontFamily: OSW, fontWeight: 600, fontSize: 132, lineHeight: 1.0, color: '#f4f1ea', marginTop: 8 }}>04:52</div>
        <div style={{ opacity: txt(1), fontSize: 26, letterSpacing: 3, color: '#aeb5bf', marginTop: 2 }}>EASTERN TURKEY · LOCAL TIME</div>
        {open
          ? <div style={{ opacity: txt(2), fontSize: 32, lineHeight: 1.4, marginTop: 22 }}>Four exposures, minutes apart.<br />The stars stay put.<br /><span style={{ color: '#fff', fontWeight: 700 }}>One dot moves.</span></div>
          : <div style={{ opacity: txt(2), fontSize: 32, lineHeight: 1.4, marginTop: 22 }}>The same four exposures.<br />Low in the dawn glow,<br /><span style={{ color: '#fff', fontWeight: 700 }}>as close to the Sun as it can look.</span></div>}
      </div>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ the surveyor, one diagram
/**
 * 31 (round 32): one animated diagram, continuing 2:02 (a 7 s hold on NASA's static render, then a ghosted crossfade to
 * WISE, scored 6.5). The Sun–Earth diagram from the start; NEO Surveyor drops into place sunward of Earth on its name;
 * on "It sees heat instead of light" the real WISE frame opens as an inset (the proof: dark in visible light, bright in
 * infrared); it closes before "much closer to the Sun's glare", when the red blind spot shrinks.
 */
export const ShotSurveyorDiagram: React.FC<{ dur: number; craft: number; heat: number; shrink: number }> = ({ dur, craft, heat, shrink }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const inset = ramp(f, heat - 4, heat + 10) * (1 - ramp(f, shrink - 14, shrink - 2));
  const zoom = 1.0 + 0.12 * ramp(f, heat, shrink);
  const IX = 300, IY = 60, IW = 720, IH = 380;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <ShotGap3D dur={dur} mode="surveyor" craft={craft} shrink={shrink} />
      {!clean && <div style={{ position: 'absolute', left: 70, top: 64, opacity: ramp(f, craft + 6, craft + 20) * (1 - inset), background: 'rgba(5,6,9,0.8)', borderLeft: `6px solid ${AMBER}`, padding: '8px 18px' }}>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 52, letterSpacing: 3, color: '#f4f1ea', lineHeight: 1.05 }}>NEO SURVEYOR</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: AMBER, marginTop: 4 }}>NASA · LAUNCH ≈ 2027</div>
      </div>}
      {inset > 0.01 && <div style={{ position: 'absolute', left: IX, top: IY, width: IW, height: IH, opacity: inset, transform: `scale(${0.94 + 0.06 * inset})`, transformOrigin: '50% 100%', overflow: 'hidden', border: '3px solid rgba(255,190,110,0.9)', boxShadow: '0 12px 50px rgba(0,0,0,0.8)', background: '#000' }}>
        <Img src={staticFile('assets/archive/use/wise_euphrosyne_ir.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.35 * zoom})`, transformOrigin: '50% 50%' }} />
        {!clean && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '8px 16px 10px', background: 'linear-gradient(180deg, rgba(5,6,9,0) 0%, rgba(5,6,9,0.85) 40%)' }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 38, letterSpacing: 3, color: '#ffc27a' }}>ONE ASTEROID, FOUR SIGHTINGS</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: '#e3e6ea' }}>DARK IN VISIBLE LIGHT · BRIGHT IN INFRARED</div>
        </div>}
      </div>}
      {inset > 0.01 && <div style={{ opacity: inset }}><TagC kind="REAL IMAGE · INFRARED · NASA'S WISE, 2010" credit="NASA / JPL-CALTECH / UCLA" /></div>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ the window pair
/**
 * 10 / 28 (round 32): the room with a mannequin at the glass scored 6, its empty twin 6.5. Now one framing, from inside,
 * at the glass, twice. 10: "People went to their windows to look at the light": a real dawn photograph of the trail
 * (Alex Alishevskikh, 15 February 2013) seen past a dark, backlit window frame, the light still burning down out of it.
 * 28: "But the rooms behind them are empty": the same window in our story, its glass gone, the sash blown in, glass
 * across the sill, the city outside lost in dust, and nobody there. The frame sits closer than the sky, so it moves more.
 */
const mul = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const OP = { x0: 250, x1: 1670, y0: 70, y1: 880 };  // the opening
const MULL = 960, TRANS = 330;
// the panes (inside the sash frames): [x0, y0, x1, y1]
const PANES: [number, number, number, number][] = [
  [OP.x0 + 40, OP.y0 + 40, MULL - 66, TRANS - 26], [MULL + 66, OP.y0 + 40, OP.x1 - 40, TRANS - 26],
  [OP.x0 + 40, TRANS + 26, MULL - 66, OP.y1 - 40], [MULL + 66, TRANS + 26, OP.x1 - 40, OP.y1 - 40],
];
const jag = (r: () => number, x0: number, y0: number, x1: number, y1: number, corner: number) => {
  // a ragged remnant of glass left in one corner of a pane
  const w = x1 - x0, h = y1 - y0;
  const cx = corner % 2 ? x1 : x0, cy = corner > 1 ? y1 : y0, sx = corner % 2 ? -1 : 1, sy = corner > 1 ? -1 : 1;
  const a = (0.25 + r() * 0.35) * w, b = (0.2 + r() * 0.4) * h;
  const pts: [number, number][] = [[cx, cy], [cx + sx * a, cy]];
  const n = 4 + Math.floor(r() * 3);
  for (let i = 1; i < n; i++) { const t = i / n; pts.push([cx + sx * a * (1 - t) * (0.4 + r() * 0.9), cy + sy * b * t * (0.4 + r() * 0.9)]); }
  pts.push([cx, cy + sy * b]);
  return pts.map((p) => p.join(',')).join(' ');
};
export const ShotWindowPOV: React.FC<{ dur: number; after?: boolean }> = ({ dur, after = false }) => {
  const f = useCurrentFrame();
  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  // handheld: slow, small; the frame (near) moves about three times the sky (far)
  const hx = Math.sin(f * 0.021) * 6 + Math.sin(f * 0.057 + 1) * 2.5, hy = Math.sin(f * 0.017 + 2) * 4 + Math.sin(f * 0.049) * 1.5;
  const nearS = 1.02 + (after ? 0.03 : 0.07) * t, farS = 1.0 + (after ? 0.01 : 0.025) * t;
  // the light: the sky starts burnt out and comes down; the room catches it
  const flash = after ? 0 : interpolate(f, [0, 6, 50], [1, 0.85, 0], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 2) });
  const skyFilter = after
    ? 'blur(10px) sepia(0.6) saturate(0.8) brightness(1.05) contrast(0.85)'
    : `brightness(${1.02 + flash * 1.8}) contrast(${1.05 - flash * 0.25}) saturate(${1.05 - flash * 0.5})`;
  const r = mul(after ? 28 : 10);
  const remnants = after ? PANES.flatMap((p, i) => [0, 1, 2, 3].filter(() => r() < 0.55).map((c) => jag(r, p[0], p[1], p[2], p[3], c)).map((d) => ({ d, i }))) : [];
  const shards = after ? Array.from({ length: 140 }, () => {
    const x = OP.x0 - 40 + r() * (OP.x1 - OP.x0 + 80), y = 905 + r() * r() * 170, s = 3 + r() * r() * 26;
    return { x, y, s, a: r() * 6.28, ph: r() * 6.28, w: 0.03 + r() * 0.05, asp: 0.25 + r() * 0.5 };
  }) : [];
  const dust = after ? Array.from({ length: 16 }, () => ({ y: 80 + r() * 760, s: 220 + r() * 420, sp: 1.2 + r() * 2.2, ph: r() * 2000, a: 0.22 + r() * 0.2 })) : [];
  // after: a net curtain on the left, sucked in and still moving in the air coming through the empty frame
  const bil = after ? 0.5 + 0.5 * Math.sin(f * 0.07) : 0;
  return (
    <AbsoluteFill style={{ background: '#050403', overflow: 'hidden' }}>
      {/* far: the sky through the window */}
      <AbsoluteFill style={{ transform: `translate(${hx * 0.35}px, ${hy * 0.35}px) scale(${farS})` }}>
        <Img src={staticFile('assets/archive/use/r32/chel_trail_dawn_alishevskikh.jpg')} style={{ position: 'absolute', left: 150, top: -40, width: 1640, height: 940, objectFit: 'cover', objectPosition: '42% 38%', filter: skyFilter }} />
        {after && <div style={{ position: 'absolute', left: 150, top: -40, width: 1640, height: 940, background: 'linear-gradient(180deg, rgba(214,186,148,0.5) 0%, rgba(176,140,100,0.55) 60%, rgba(120,92,64,0.6) 100%)' }} />}
        {dust.map((d, i) => { const x = ((f * d.sp + d.ph) % 2000) - 300; return <div key={i} style={{ position: 'absolute', left: x, top: d.y - d.s / 2, width: d.s * 1.6, height: d.s, borderRadius: '50%', background: `radial-gradient(closest-side, rgba(238,220,190,${d.a}), rgba(238,220,190,0))` }} />; })}
      </AbsoluteFill>
      {/* near: the wall, the frame, the sill */}
      <AbsoluteFill style={{ transform: `translate(${hx}px, ${hy}px) scale(${nearS})`, filter: 'blur(0.8px)' }}>
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute' }}>
          <defs>
            <linearGradient id="w32sill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={after ? '#5a5046' : '#4a4038'} /><stop offset="0.16" stopColor="#2a241f" /><stop offset="1" stopColor="#0c0a09" /></linearGradient>
            <linearGradient id="w32glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity={0.07} /><stop offset="0.45" stopColor="#ffffff" stopOpacity={0} /><stop offset="0.6" stopColor="#ffffff" stopOpacity={0.05} /><stop offset="1" stopColor="#ffffff" stopOpacity={0} /></linearGradient>
            <radialGradient id="w32frost" cx="0.5" cy="1" r="0.75"><stop offset="0" stopColor="#e8f0f6" stopOpacity={0.5} /><stop offset="0.5" stopColor="#e8f0f6" stopOpacity={0.12} /><stop offset="1" stopColor="#e8f0f6" stopOpacity={0} /></radialGradient>
            <filter id="w32noise"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves={4} seed={3} /><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -0.55" /></filter>
            <mask id="w32frostM"><rect width={1920} height={1080} fill="url(#w32frost)" /></mask>
            <mask id="w32wall"><rect width={1920} height={1080} fill="#fff" /><rect x={OP.x0} y={OP.y0} width={OP.x1 - OP.x0} height={OP.y1 - OP.y0} fill="#000" /></mask>
          </defs>
          {/* the wall around the window, only just lit from it */}
          <rect width={1920} height={1080} fill="#0a0908" mask="url(#w32wall)" />
          {/* the glass: a faint sheen, and frost creeping up from the bottom of each lower pane (February) */}
          {!after && PANES.map((p, i) => <g key={i}>
            <rect x={p[0]} y={p[1]} width={p[2] - p[0]} height={p[3] - p[1]} fill="url(#w32glass)" />
            {i > 1 && <g mask="url(#w32frostM)"><rect x={p[0]} y={p[3] - 150} width={p[2] - p[0]} height={150} filter="url(#w32noise)" opacity={0.55} /></g>}
          </g>)}
          {/* what is left of the glass in the frames */}
          {/* no outlines (round 5 learned drawn edges read as cut-outs): a faint sheet, and a broken glint along the edge */}
          {remnants.map((q, i) => <g key={i}>
            <polygon points={q.d} fill="rgba(222,230,232,0.1)" />
            <polygon points={q.d} fill="none" stroke="#fffaf0" strokeOpacity={0.35 + 0.5 * Math.max(0, Math.sin(f * 0.06 + i * 1.9)) ** 6} strokeWidth={1.2} pathLength={1} strokeDasharray="0.04 0.06 0.015 0.09" strokeDashoffset={i * 0.17} />
          </g>)}
          {/* the casing, the mullion, the transom, the sash frames: dark, backlit, a thin edge where they catch the light */}
          {(() => {
            const bars: [number, number, number, number][] = [
              [OP.x0 - 30, OP.y0 - 30, OP.x1 + 30, OP.y0 + 40], [OP.x0 - 30, OP.y1 - 40, OP.x1 + 30, OP.y1 + 10],
              [OP.x0 - 30, OP.y0 - 30, OP.x0 + 40, OP.y1 + 10], [OP.x1 - 40, OP.y0 - 30, OP.x1 + 30, OP.y1 + 10],
              [MULL - 66, OP.y0, MULL + 66, OP.y1], [OP.x0, TRANS - 26, OP.x1, TRANS + 26],
            ];
            return bars.map((b, i) => <g key={i}>
              <rect x={b[0]} y={b[1]} width={b[2] - b[0]} height={b[3] - b[1]} fill="#0e0c0b" />
              <rect x={b[0]} y={b[1]} width={b[2] - b[0]} height={b[3] - b[1]} fill="none" stroke="#5c5144" strokeOpacity={0.35 + flash * 0.4} strokeWidth={1.6} />
            </g>);
          })()}
          {/* a gap between the two lower sashes: the mullion's own seam */}
          <line x1={MULL} y1={TRANS + 26} x2={MULL} y2={OP.y1 - 40} stroke="#000" strokeWidth={3} />
          {/* the latch */}
          <rect x={MULL - 18} y={600} width={36} height={86} rx={6} fill="#1c1a18" stroke="#7a6d5c" strokeOpacity={0.4} />
          {/* the sill: its top catches the light coming in */}
          <polygon points={`${OP.x0 - 90},${OP.y1 + 10} ${OP.x1 + 90},${OP.y1 + 10} ${OP.x1 + 190},1080 ${OP.x0 - 190},1080`} fill="url(#w32sill)" />
          <rect x={OP.x0 - 90} y={OP.y1 + 4} width={OP.x1 - OP.x0 + 180} height={10} fill={after ? '#8a7a66' : '#6e6252'} opacity={0.5 + flash * 0.5} />
          {/* after: glass across the sill, each piece catching the light at its own moment */}
          {shards.map((s, i) => { const g = Math.max(0, Math.sin(f * s.w + s.ph)) ** 12; return <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${(s.a * 180) / Math.PI})`}>
            <polygon points={`${-s.s},0 ${s.s * 0.3},${-s.s * s.asp} ${s.s},${s.s * 0.2 * s.asp} ${-s.s * 0.2},${s.s * s.asp}`} fill={`rgba(210,222,226,${0.18 + 0.5 * g})`} stroke={`rgba(255,252,244,${0.3 + 0.7 * g})`} strokeWidth={1} />
          </g>; })}
        </svg>
      </AbsoluteFill>
      {/* after: the curtain, blown in through the empty frame (it hangs in front of the window, so nearest of all) */}
      {after && <AbsoluteFill style={{ transform: `translate(${hx * 1.3}px, ${hy * 1.3}px)` }}>
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute' }}>
          <defs>
            <linearGradient id="w32cur" x1="0" y1="0" x2="1" y2="0">
              {Array.from({ length: 13 }, (_, i) => <stop key={i} offset={i / 12} stopColor="#f3eadc" stopOpacity={0.3 + 0.22 * Math.sin(i * 2.1 + f * 0.04) ** 2} />)}
            </linearGradient>
            <filter id="w32soft"><feGaussianBlur stdDeviation="3" /></filter>
          </defs>
          <path filter="url(#w32soft)" fill="url(#w32cur)" d={`M ${80} -20 L ${420 + 60 * bil} -20 C ${470 + 90 * bil} 260, ${600 + 160 * bil} 520, ${520 + 210 * bil} 760 C ${470 + 180 * bil} 880, ${380 + 120 * bil} 1000, ${300 + 80 * bil} 1100 L ${40} 1100 Z`} />
        </svg>
      </AbsoluteFill>}
      {/* the light spilling into the room */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 60% at 50% 45%, rgba(255,240,215,${0.08 + flash * 0.5}), rgba(255,240,215,0) 70%)`, mixBlendMode: 'screen' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 80% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' }} />
      {!after && <TagC kind="REAL PHOTO · THE TRAIL AT DAWN, 15 FEBRUARY 2013" credit="ALEX ALISHEVSKIKH · CC BY-SA 2.0 · WINDOW FRAME ADDED" />}
    </AbsoluteFill>
  );
};
export const ShotRoomAfter2: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {f < ROOM_SPLIT ? <ShotWindowPOV dur={ROOM_SPLIT} after /> : <Sequence from={ROOM_SPLIT}><ShotSection dur={dur - ROOM_SPLIT} after /></Sequence>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ real dawn at Paranal
/** ESO credits for the round-32 time-lapses (see story/video2-six-hours/upload-package.md). */
export const ESO32 = {
  dawn: 'ESO/J. COLOSIMO · CC BY 4.0',
  night: 'ESO/C. MALIN · CC BY 4.0',
  ut: 'ESO/R. WESSON · CC BY 4.0',
  lasilla: 'ESO/A. SANTERNE · CC BY 4.0',
};
/**
 * 14 (round 32): "the few minutes before sunrise, when a telescope can look low into the twilight". The Catalina dome
 * photograph, graded from night to dusk with a drawn glow, scored 6. Now the real thing: a time-lapse at Paranal from full
 * night to blue dawn, the domes still open as the sky lightens.
 */
export const ShotDawnReal: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <OffthreadVideo src={staticFile('assets/archive/use/r32/eso_paranal_dawn_vlt.mp4')} startFrom={30} playbackRate={(17.4 * 30 - 30) / dur} muted
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: '50% 78%', transform: `scale(${1.02 + 0.08 * t})` }} />
      <TagC kind="REAL FOOTAGE · NIGHT INTO DAWN AT PARANAL OBSERVATORY, CHILE" credit={ESO32.dawn} />
    </AbsoluteFill>
  );
};

/**
 * 34 (round 32): the bookend. The drawn survey field with MISS tags scored 6.5. Now: real night over Paranal ("None of
 * this has happened", with the one line of fiction labelling the film carries); the real sky going from night to dawn
 * ("every night, before sunrise"); the real telescope at dawn (insert); and last, the film's opening frames come back,
 * the dot moving, and the ring starts to close around it. Cut to black before it does.
 */
export const ShotBookendReal: React.FC<{ dur: number; cue: (t: string, d: number) => number; black: number }> = ({ dur, cue, black }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const cNext = cue('The next one', Math.round(dur * 0.32)), cLooks = cue('and looks for', Math.round(dur * 0.8));
  const cStart = cLooks - 10, blackAt = Math.min(dur - 20, cLooks + black);
  const A = f < cNext - 4, C = f >= cStart;
  const sup = ramp(f, 26, 44) * (1 - ramp(f, cNext - 24, cNext - 8));
  // the callback: the CCD frames, nearer now, and the ring around the dot
  const k = Math.floor(f / 14) % 4;
  const VS = 3.4, VW = 269 * VS, VH = 256 * VS, VX = 960 - VW / 2, VY = 540 - VH / 2 + 24;
  const [ax, ay] = OUR_POS[k];
  const px = VX + ax * VS, py = VY + ay * VS;
  const cx = VX + ((OUR_POS[0][0] + OUR_POS[3][0]) / 2) * VS, cy = VY + ((OUR_POS[0][1] + OUR_POS[3][1]) / 2) * VS;
  const ring = interpolate(f, [cStart + 20, blackAt], [0, 0.9], { ...clamp, easing: ease });
  const push = 1 + 0.12 * ease(interpolate(f, [cStart, blackAt], [0, 1], clamp));
  if (f >= blackAt) return <AbsoluteFill style={{ background: '#000' }} />;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {A && <AbsoluteFill>
        <OffthreadVideo src={staticFile('assets/archive/use/r32/eso_vlt_ut_milkyway.mp4')} playbackRate={1.5} muted
          style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.12 + 0.05 * ramp(f, 0, cNext)})` }} />
        {!clean && <div style={{ position: 'absolute', left: 96, top: 200, opacity: sup, background: 'rgba(5,6,9,0.78)', padding: '18px 26px', borderLeft: `6px solid ${AMBER}` }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 62, lineHeight: 1.05, color: AMBER, letterSpacing: 2 }}>OUR SIX HOURS: FICTION</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 32, letterSpacing: 2, color: '#f1ede4', marginTop: 10 }}>THE 13 REAL CATCHES: ALL HARMLESS</div>
        </div>}
        <TagC kind="REAL FOOTAGE · A TELESCOPE AT WORK, PARANAL, CHILE" credit={ESO32.ut} />
      </AbsoluteFill>}
      {!A && !C && <AbsoluteFill>
        <OffthreadVideo src={staticFile('assets/archive/use/r32/eso_paranal_night_to_dawn.mp4')} startFrom={60} playbackRate={2.0} muted
          style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: '50% 90%', transform: `scale(${1.02 + 0.06 * ramp(f, cNext, cStart)})` }} />
        <TagC kind="REAL FOOTAGE · NIGHT TO DAWN OVER THE ATACAMA" credit={ESO32.night} />
      </AbsoluteFill>}
      {C && <AbsoluteFill style={{ background: '#050608', transform: `scale(${push})`, transformOrigin: `${cx}px ${cy}px` }}>
        <div style={{ position: 'absolute', left: VX - 3, top: VY - 3, width: VW + 6, height: VH + 6, border: '3px solid #2a2e35', background: '#000' }} />
        <Img src={staticFile(`assets/archive/use/r32/our_blink/f_${k + 1}.png`)} style={{ position: 'absolute', left: VX, top: VY, width: VW, height: VH, imageRendering: 'pixelated' }} />
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          <circle cx={px} cy={py} r={64} fill="none" stroke="#ff7a2e" strokeWidth={6} strokeDasharray={`${2 * Math.PI * 64 * ring} ${2 * Math.PI * 64}`} transform={`rotate(-90 ${px} ${py})`} style={{ filter: 'drop-shadow(0 0 6px rgba(0,0,0,0.9))' }} />
        </svg>
        {!clean && <div style={{ position: 'absolute', left: VX, top: VY - 40, width: VW, display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: '#aeb5bf', whiteSpace: 'nowrap' }}><span>SURVEY CAMERA · TONIGHT · DRAMATIZATION</span><span style={{ color: '#f1ede4' }}>EXPOSURE {k + 1}/4</span></div>}
      </AbsoluteFill>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ the one who found it
/**
 * 23 (round 32): "For the person who found it, there's nothing left to do but watch." A rigged figure at a drawn desk
 * scored 6. Now a real observatory control room (ESO, La Silla), one operator seen from behind at the screens, and a
 * slow push in until they fill the frame. The room is real; who they stand for is our story's, and the tag says so.
 */
export const ShotWatchReal: React.FC<{ dur: number; credit: string }> = ({ dur, credit }) => {
  const f = useCurrentFrame();
  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const s = 1.18 + 0.5 * t;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile('assets/archive/use/r32/eso_lasilla_control_room.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: '63% 46%', transform: `scale(${s})`, filter: 'saturate(0.72) contrast(1.06) brightness(0.86) sepia(0.08)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 75% 70% at 60% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)' }} />
      <TagC kind="DRAMATIZATION · A REAL CONTROL ROOM (ESO, LA SILLA) STANDS IN" credit={credit} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ a thousand Hiroshimas
/**
 * 25 (round 32): the numbers over Chelyabinsk's aftermath scored 6.5 (2013 footage under our 2030s numbers, the energy as
 * text). Now the energy is shown: the dashcam carries "eight kilometres up"; on "with the energy" it cuts to the one real
 * film of that much energy going off at once, Castle Bravo (1954, 15 megatons, about a thousand Hiroshimas), and the
 * supers say what it is: a bomb, not a rock; the same energy.
 */
export const ShotAirburstBravo: React.FC<{ dur: number; say: number; cut: number; energy: number }> = ({ dur, say, cut, energy }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  if (f < cut) return <ShotAftermath dur={dur} say={say} energy={dur + 100} />;
  const g = f - cut;
  const aE = ramp(f, energy, energy + 12), aS = ramp(f, energy + 22, energy + 36);
  const push = 1.0 + 0.05 * ease(interpolate(g, [0, dur - cut], [0, 1], clamp));
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* 4:3 film: the whole frame, the sides filled with a dark, blurred copy of itself */}
      <OffthreadVideo src={staticFile('assets/archive/use/r32/castle_bravo_1954.mp4')} startFrom={15 * 30} playbackRate={1.6} muted
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.3)', filter: 'blur(30px) brightness(0.4) saturate(0.8)' }} />
      <AbsoluteFill style={{ transformOrigin: '50% 55%', transform: `scale(${push})` }}>
        <OffthreadVideo src={staticFile('assets/archive/use/r32/castle_bravo_1954.mp4')} startFrom={15 * 30} playbackRate={1.6} muted
          style={{ position: 'absolute', left: 240, top: 0, width: 1440, height: 1080, objectFit: 'fill', filter: 'contrast(1.05)', maskImage: 'linear-gradient(90deg, transparent 0, #000 40px, #000 1400px, transparent 1440px)', WebkitMaskImage: 'linear-gradient(90deg, transparent 0, #000 40px, #000 1400px, transparent 1440px)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.5) 100%)' }} />
      {/* the white flash of the cut */}
      <AbsoluteFill style={{ background: '#fff', opacity: interpolate(g, [0, 2, 10], [0.9, 0.6, 0], clamp) }} />
      {!clean && <div style={{ position: 'absolute', right: 80, top: 150, textAlign: 'right', textShadow: '0 4px 26px rgba(0,0,0,0.9)' }}>
        <div style={{ opacity: aE, transform: `translateY(${(1 - aE) * 16}px)` }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 150, lineHeight: 1, letterSpacing: 3, color: '#ffc062' }}>×1,000</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 36, letterSpacing: 3, color: '#fbf8f2', marginTop: 8 }}>HIROSHIMA BOMBS · ≈ 15 MEGATONS</div>
        </div>
        <div style={{ opacity: aS, marginTop: 30, display: 'inline-block', background: 'rgba(5,6,9,0.8)', padding: '12px 20px' }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 3, color: '#fbf8f2' }}>THE SAME ENERGY: CASTLE BRAVO, 1954</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#b9c0ca', marginTop: 6 }}>A BOMB, NOT A ROCK · CHELYABINSK: ×30</div>
        </div>
      </div>}
      <TagC kind="REAL FOOTAGE · CASTLE BRAVO NUCLEAR TEST, BIKINI ATOLL, 1 MARCH 1954" credit="U.S. DEPARTMENT OF ENERGY (FILM TF 0800013) · PUBLIC DOMAIN" />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ the message
/**
 * 22 (round 32): "The message is the lesson of Chelyabinsk: don't go to the window. Go to the middle of the building, and
 * stay there." The building cross-section with pictogram people scored 6 (and returns in 28). Now: the alert itself, the
 * same words every phone in the film shows, close enough to read; "away from windows" is struck on "Don't go to the
 * window"; on "Go to the middle of the building" a real windowless corridor in a block of flats, and on "stay there" the
 * instruction, plainly.
 */
export const ShotMessage: React.FC<{ dur: number; dont: number; go: number; stay: number; src: string; credit: string }> = ({ dur, dont, go, stay, src, credit }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  if (f >= go) {
    const g = f - go;
    const t = ease(interpolate(g, [0, dur - go], [0, 1], clamp));
    const a1 = ramp(g, 4, 18), a2 = ramp(f, stay, stay + 12);
    return (
      <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
        <Img src={staticFile(`assets/archive/use/r32/${src}`)} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: '50% 52%', transform: `scale(${1.04 + 0.12 * t})`, filter: 'saturate(0.8) brightness(0.9) contrast(1.05)' }} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 75% at 50% 50%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.55) 100%)' }} />
        {!clean && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 190, textAlign: 'center', textShadow: '0 4px 24px rgba(0,0,0,0.95)' }}>
          <div style={{ opacity: a1, display: 'inline-block', background: 'rgba(5,6,9,0.78)', padding: '14px 30px' }}>
            <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 76, letterSpacing: 4, color: '#ffc062', lineHeight: 1.05 }}>THE MIDDLE OF THE BUILDING</div>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 4, color: '#f4f1ea', marginTop: 8 }}>NO WINDOWS · WALLS BETWEEN YOU AND THE GLASS<span style={{ opacity: a2 }}> · STAY THERE</span></div>
          </div>
        </div>}
        <TagC kind="REAL PHOTO · AN INNER CORRIDOR IN A BLOCK OF FLATS" credit={credit} />
      </AbsoluteFill>
    );
  }
  // the phone, close: the alert fills the screen
  const t = ease(interpolate(f, [0, go], [0, 1], clamp));
  const strike = ease(interpolate(f, [dont + 8, dont + 22], [0, 1], clamp));
  const lesson = ramp(f, 28, 44), no = ramp(f, dont, dont + 12);
  const PW = 560, PH = 1080, PX = 330, PY = 120;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 80% at 30% 55%, #1a1e26 0%, #07080b 70%)', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transformOrigin: '30% 50%', transform: `scale(${1 + 0.06 * t}) rotate(${-2 + 1.5 * t}deg)` }}>
        <div style={{ position: 'absolute', left: PX, top: PY, width: PW, height: PH, borderRadius: 64, background: '#0b0c0f', boxShadow: '0 40px 90px rgba(0,0,0,0.8), inset 0 0 0 3px #2c2f36' }} />
        <div style={{ position: 'absolute', left: PX + 18, top: PY + 18, width: PW - 36, height: PH - 36, borderRadius: 50, overflow: 'hidden', background: 'linear-gradient(180deg, #1b2333, #07090e)' }}>
          <div style={{ position: 'absolute', left: 26, right: 26, top: 120, borderRadius: 30, background: 'rgba(214,217,224,0.97)', padding: '30px 30px 34px', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, color: '#a3140c', letterSpacing: 1 }}>⚠ EMERGENCY ALERT</div>
            <div style={{ fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: 46, lineHeight: 1.15, color: '#111', marginTop: 22 }}>Asteroid impact<br />at 08:52.</div>
            <div style={{ fontFamily: 'Inter, sans-serif', fontWeight: 600, fontSize: 38, lineHeight: 1.3, color: '#0a0a0a', marginTop: 20 }}>
              Extreme threat.<br />Stay inside,{' '}
              <span style={{ position: 'relative', whiteSpace: 'nowrap', background: `rgba(255,90,60,${0.25 * no})` }}>away<br />from windows.
                <span style={{ position: 'absolute', left: 0, top: '72%', height: 5, width: `${strike * 100}%`, background: '#d81e10' }} />
              </span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
      {!clean && <div style={{ position: 'absolute', left: 1060, top: 300, width: 780, textShadow: '0 2px 16px rgba(0,0,0,0.9)' }}>
        <div style={{ opacity: lesson, fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 4, color: '#b9c0ca' }}>THE LESSON OF CHELYABINSK</div>
        <div style={{ opacity: lesson, fontFamily: OSW, fontWeight: 600, fontSize: 64, lineHeight: 1.1, color: '#f4f1ea', marginTop: 10 }}>1,500 HURT,<br />ALMOST ALL BY GLASS</div>
        <div style={{ opacity: no, fontFamily: OSW, fontWeight: 600, fontSize: 96, color: '#ff5a3c', marginTop: 40, letterSpacing: 3 }}>✕ NOT THE WINDOW</div>
      </div>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ sixty metres
/**
 * 12 (round 32): "So imagine one that's bigger. Sixty metres across." The true-scale chart (scanned rocks on a drawn dusk
 * horizon, a drawn tower) scored 6. Now a real tower block (Arlington House, Margate: 18 storeys) in a real street: the
 * camera tilts up it on "imagine one that's bigger", pulls back on "Sixty metres across", and the rock is standing behind
 * it at the same scale (the photograph's overcast sky cut away by scripts/r32_tower_matte.py so the rock sits between the
 * sky and the block). Then the proof it is no invention: 2024 YR4, a real one this size, found in December 2024.
 */
export const TOWER_CREDIT = 'MUTNEY · CC BY-SA 4.0 · CUT OUT, SKY REPLACED';
export const CORRIDOR_CREDIT = 'PIOTRUS · CC BY-SA 3.0';
const TOWER = { H: 950, IL: 1150, IT: 130, ROOF: 0.06, BASE: 0.79, M: 55 };
export const ShotTowerScale: React.FC<{ dur: number; sixty: number; rare: number; never: number; credit: string }> = ({ dur, sixty, rare, never, credit }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const { H, IL, IT, ROOF, BASE, M } = TOWER;
  const W = (H * 1920) / 2834;
  const yg = IT + BASE * H, ppm = ((BASE - ROOF) * H) / M;
  const RW = 60 * ppm, RH = (RW * 769) / 886, RX = 905 - RW / 2;  // its right edge passes behind the block
  // camera: close on the block's foot, tilt up to its roof, then pull back to show the rock
  const up = ease(interpolate(f, [8, sixty - 14], [0, 1], clamp));
  const back = ease(interpolate(f, [sixty - 10, sixty + 50], [0, 1], clamp));
  const s = 2.3 + (1 - 2.3) * back;
  const ox = IL + W * 0.47, oy = yg - (yg - (IT + ROOF * H)) * up;
  const oX = ox + (960 - ox) * back, oY = oy + (540 - oy) * back;
  const rock = ramp(f, sixty - 4, sixty + 26);
  const lab = ramp(f, sixty + 30, sixty + 46), yr4 = ramp(f, rare + 10, rare + 26), nev = ramp(f, never - 6, never + 8);
  const strip = (dx: number, flip: boolean, key: string) => (
    <Img key={key} src={staticFile('assets/archive/use/r32/arlington_house_cut.png')} style={{ position: 'absolute', left: IL + dx, top: IT, width: W, height: H, transform: flip ? 'scaleX(-1)' : undefined, clipPath: `inset(${BASE * 100 - 1.5}% 0 0 0)`, filter: 'brightness(0.92)' }} />
  );
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transformOrigin: `${oX}px ${oY}px`, transform: `scale(${s})` }}>
        {/* the overcast sky, continued past the photograph's edges */}
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgb(238,240,245) 0%, rgb(226,229,236) 55%, rgb(214,218,226) 100%)' }} />
        {/* the rock, standing behind the block on the same ground, at the same scale; flat grey light to match the sky */}
        <Img src={staticFile('assets/v2/sprites/rock60.png')} style={{ position: 'absolute', left: RX, top: yg - RH * 0.97, width: RW, height: RH, opacity: rock, transform: `translateY(${(1 - rock) * 30}px)`, filter: 'saturate(0.7) contrast(0.95) brightness(0.8)' }} />
        <div style={{ position: 'absolute', left: RX, top: yg - RH, width: RW, height: RH, opacity: rock * 0.22, background: 'rgb(226,229,236)', WebkitMaskImage: `url(${staticFile('assets/v2/sprites/rock60.png')})`, maskImage: `url(${staticFile('assets/v2/sprites/rock60.png')})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }} />
        {/* the street in front, continued to the left (mirrored copies of the photograph's own foreground) */}
        {strip(-W, true, 'a')}{strip(-2 * W, false, 'b')}{strip(-3 * W, true, 'c')}{strip(W, true, 'd')}
        <Img src={staticFile('assets/archive/use/r32/arlington_house_cut.png')} style={{ position: 'absolute', left: IL, top: IT, width: W, height: H }} />
        {!clean && <>
          <div style={{ position: 'absolute', left: RX + RW / 2, top: yg - RH - 30, transform: 'translate(-50%, -100%)', textAlign: 'center', opacity: lab, whiteSpace: 'nowrap', textShadow: '0 2px 12px rgba(255,255,255,0.6)' }}>
            <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 92, lineHeight: 1, color: '#1a1d22' }}>60 M</div>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#2a2e35', marginTop: 4 }}>THE ROCK IN OUR STORY</div>
          </div>
          <div style={{ position: 'absolute', left: IL + W * 0.5, top: IT + ROOF * H - 26, transform: 'translate(-50%, -100%)', textAlign: 'center', opacity: lab, whiteSpace: 'nowrap' }}>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#2a2e35' }}>18 STOREYS · ≈ 55 M</div>
          </div>
        </>}
      </AbsoluteFill>
      {!clean && <div style={{ position: 'absolute', right: 56, bottom: 170, opacity: yr4, background: 'rgba(8,9,12,0.86)', padding: '14px 22px', borderLeft: `6px solid ${AMBER}`, whiteSpace: 'nowrap' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: '#b9c0ca' }}>A REAL ONE THIS SIZE</div>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 56, lineHeight: 1.05, color: '#f4f1ea', marginTop: 4 }}>2024 YR4 · ≈ 60 M</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 2, color: '#e4e0d8', marginTop: 8 }}>FOUND 27 DEC 2024 · CHANCE OF HITTING<br />EARTH ROSE TO ≈ 3 %, THEN TO ZERO</div>
        <div style={{ opacity: nev, fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 2, color: AMBER, marginTop: 10 }}>MOST ROCKS THIS SIZE: NEVER SEEN</div>
      </div>}
      <TagC kind="REAL PHOTO · ARLINGTON HOUSE, MARGATE · ROCK ADDED TO SCALE (ILLUSTRATION)" credit={credit} />
    </AbsoluteFill>
  );
};
