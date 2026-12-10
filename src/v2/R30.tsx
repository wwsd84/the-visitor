import React from 'react';
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Finish, TagC, ShotSurveyorIR } from './Archive';
import { ShotGap3D, ShotBlindSun3D } from './Space3D';
import { cueIn } from './Diagrams';
import { CleanCtx } from './clean';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';

/** Round 30 shots (after the 29g audit). */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const ramp = (f: number, a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));

/**
 * 25 (round 30): the burst on a true-scale altitude chart. The tile wall scored 5.5, then 6 ("30× and ×1,000 at once"); the
 * cold viewer also asked "how far from the city was the burst?" and felt the climax handed back to the 2013 archive. So the
 * fiction keeps the frame: a side view, kilometres up the left, the ground along the bottom. Chelyabinsk's burst (30 km) and
 * Everest (8.8 km) for scale; ours goes off at 8 km, ×1,000 Hiroshima; its shock wave sets off along the ground toward the
 * city, ≈35 km away (the shock reaches it "a couple of minutes later", 33 s per 11 km at the speed of sound).
 */
const G = 930, K = 24;                       // ground line (px), px per km
const alt = (km: number) => G - km * K;
const BX = 780, BY = alt(8);                 // our burst
const CX = 330, CY = alt(30);                // Chelyabinsk's
const CITY = BX + 35 * K;                    // 35 km downrange
export const ShotAltitude: React.FC<{ dur: number; boom?: number; energy?: number }> = ({ dur, boom = 60, energy = 140 }) => {
  const f = useCurrentFrame();
  const up = ramp(f, 0, 16);
  const axis = ramp(f, 6, 30);
  const chel = ramp(f, 16, 36);
  const ev = ramp(f, 24, 44);
  const b = f - boom;
  const flash = b < 0 ? 0 : Math.exp(-b / 10);              // the instant
  const ball = b < 0 ? 0 : 1 - Math.exp(-b / 14);           // the fireball's growth
  const R = 30 + 150 * ball;
  const eight = ramp(f, boom + 8, boom + 24);
  const thou = ramp(f, energy, energy + 14);
  const sw = b < 20 ? 0 : (b - 20) * 3.1;                   // the shock front (px), illustrative speed
  const dist = ramp(f, boom + 100, boom + 120);
  const out = interpolate(f, [dur - 6, dur], [1, 0.9], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', opacity: up * out }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="r30sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#04060c" /><stop offset="0.7" stopColor="#0b1222" /><stop offset="0.86" stopColor="#1d2232" /><stop offset="1" stopColor="#3a2f2c" />
          </linearGradient>
          <radialGradient id="r30ball">
            <stop offset="0" stopColor="#ffffff" /><stop offset="0.35" stopColor="#fff4d8" /><stop offset="0.7" stopColor="#ffb65a" stopOpacity="0.75" /><stop offset="1" stopColor="#ff7a2a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="r30glow">
            <stop offset="0" stopColor="#fff6e2" stopOpacity="0.55" /><stop offset="1" stopColor="#fff6e2" stopOpacity="0" />
          </radialGradient>
          <clipPath id="r30above"><rect x={0} y={0} width={1920} height={G} /></clipPath>
          <clipPath id="r30thumb"><circle cx={CX} cy={CY} r={44} /></clipPath>
        </defs>
        <rect width={1920} height={G} fill="url(#r30sky)" />
        {/* the sky lights up with the burst */}
        <circle cx={BX} cy={BY} r={1500} fill="url(#r30glow)" opacity={Math.min(1, flash * 1.3 + 0.15 * ball)} />
        {/* altitude axis */}
        <g opacity={axis}>
          <line x1={150} y1={G} x2={150} y2={alt(32)} stroke="#4c5566" strokeWidth={2} />
          {[0, 5, 10, 15, 20, 25, 30].map((km) => (
            <g key={km}>
              <line x1={150} y1={alt(km)} x2={km % 10 === 0 ? 1880 : 170} y2={alt(km)} stroke={km % 10 === 0 ? '#3a4356' : '#4c5566'} strokeWidth={2} strokeDasharray={km % 10 === 0 && km > 0 ? '4 10' : undefined} />
              {km % 10 === 0 && <text x={136} y={alt(km) + 10} textAnchor="end" fontFamily={MONO} fontSize={30} fontWeight={700} fill="#aab3c2">{km}</text>}
            </g>
          ))}
          <text x={136} y={alt(32) + 4} textAnchor="end" fontFamily={MONO} fontSize={22} fill="#6f7888" letterSpacing={2}>KM</text>
        </g>
        {/* Everest, true scale, for a sense of 8 km */}
        <g opacity={ev}>
          <path d={`M ${190} ${G} L ${300} ${alt(6.2)} L ${325} ${alt(6.0)} L ${372} ${alt(8.85)} L ${420} ${alt(7.4)} L ${455} ${alt(7.8)} L ${560} ${G} Z`} fill="#141922" stroke="#56627a" strokeWidth={2} />
          <text x={372} y={alt(8.85) - 18} textAnchor="middle" fontFamily={MONO} fontSize={28} fontWeight={700} fill="#b4bdcc" letterSpacing={2}>EVEREST · 8.8 KM</text>
        </g>
        {/* Chelyabinsk, 2013: the real burst, 30 km up */}
        <g opacity={chel}>
          <circle cx={CX} cy={CY} r={48} fill="none" stroke={AMBER} strokeWidth={3} />
          <image href={staticFile('assets/ph/chel/c_090.jpg')} x={CX - 80} y={CY - 45} width={160} height={90} preserveAspectRatio="xMidYMid slice" clipPath="url(#r30thumb)" />
          <text x={CX + 64} y={CY - 8} fontFamily={OSW} fontSize={40} fill="#f1ede4" letterSpacing={2}>CHELYABINSK, 2013 · 30 KM UP</text>
          <text x={CX + 64} y={CY + 30} fontFamily={MONO} fontSize={26} fontWeight={700} fill={AMBER} letterSpacing={2}>REAL · ≈ 30 × HIROSHIMA</text>
        </g>
        {/* the ground */}
        <rect x={0} y={G} width={1920} height={1080 - G} fill="#07080b" />
        <line x1={0} y1={G} x2={1920} y2={G} stroke="#5b6475" strokeWidth={2} />
        {/* the city, 35 km downrange (buildings exaggerated ×10 so they show) */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
          const h = [22, 34, 18, 40, 28, 46, 30, 20, 38, 26, 16, 24][i];
          return <rect key={i} x={CITY - 70 + i * 13} y={G - h} width={11} height={h} fill="#1b2130" stroke="#46516a" strokeWidth={1} />;
        })}
        <text x={CITY + 6} y={G + 52} textAnchor="middle" fontFamily={OSW} fontSize={34} fill="#e9e4da" letterSpacing={3}>THE CITY</text>
        <text x={CITY + 6} y={G + 88} textAnchor="middle" fontFamily={MONO} fontSize={22} fill="#7c8596" letterSpacing={2}>1 MILLION PEOPLE · FICTION</text>
        {/* distance */}
        <g opacity={dist}>
          <line x1={BX} y1={G + 24} x2={CITY - 80} y2={G + 24} stroke={AMBER} strokeWidth={3} />
          <line x1={BX} y1={G + 12} x2={BX} y2={G + 36} stroke={AMBER} strokeWidth={3} />
          <text x={(BX + CITY) / 2 - 40} y={G + 70} textAnchor="middle" fontFamily={MONO} fontSize={34} fontWeight={700} fill={AMBER} letterSpacing={2}>≈ 35 KM</text>
        </g>
        {/* the shock front, setting off for the city */}
        {sw > 0 && (
          <g clipPath="url(#r30above)">
            <circle cx={BX} cy={BY} r={sw} fill="none" stroke="#ffd9a0" strokeWidth={5} opacity={0.85} />
            <circle cx={BX} cy={BY} r={Math.max(0, sw - 14)} fill="none" stroke="#ffd9a0" strokeWidth={2} opacity={0.35} />
          </g>
        )}
        {/* our burst */}
        {b >= 0 && (
          <g>
            <line x1={BX} y1={BY} x2={BX} y2={G} stroke="#ffd9a0" strokeWidth={3} strokeDasharray="10 10" opacity={eight} />
            <circle cx={BX} cy={BY} r={R * (1 + 1.6 * flash)} fill="url(#r30ball)" />
            <circle cx={BX} cy={BY} r={R * 0.32} fill="#ffffff" opacity={0.6 + 0.4 * flash} />
          </g>
        )}
      </svg>
      {/* labels as HTML (crisper at 540p) */}
      <div style={{ position: 'absolute', left: BX + 210, top: BY - 120, opacity: eight }}>
        <div style={{ fontFamily: OSW, fontSize: 84, color: '#fbf8f2', letterSpacing: 3, lineHeight: 1 }}>8 KM UP</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, color: '#c9cfda', letterSpacing: 3, marginTop: 8 }}>THE ROCK (FICTION) · LOWER THAN AN AIRLINER</div>
      </div>
      <div style={{ position: 'absolute', left: BX + 210, top: BY + 10, opacity: thou, background: 'rgba(5,6,9,0.85)', borderLeft: `5px solid ${AMBER}`, padding: '10px 22px' }}>
        <div style={{ fontFamily: OSW, fontSize: 72, color: AMBER, letterSpacing: 2, lineHeight: 1 }}>× 1,000</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, color: '#f1ede4', letterSpacing: 3, marginTop: 6 }}>HIROSHIMA BOMBS</div>
      </div>
      <div style={{ position: 'absolute', right: 70, bottom: 30, fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#a4abb6', opacity: axis }}>HEIGHTS AND DISTANCES TO SCALE · BUILDINGS ×10</div>
    </AbsoluteFill>
  );
};

/**
 * 22 + 28 (round 30): the instruction and its payoff as a flat cross-section of an apartment block (Kurzgesagt-style
 * architectural section), people as standing silhouettes. Two concepts failed here (the phone on the rug 5, the 3D iso
 * floor plan with capsule pawns 5: "a game look"); the auditor asked for a line-drawn plan with flat silhouettes. A side
 * section reads both ideas at once: windows on the outer walls, a corridor in the middle with no windows.
 * 22 (before): people at the windows (Chelyabinsk's instinct) → the windows flag red → they walk to the corridor → STAY.
 * 28 (after): the shock front crosses from the left, the windows burst into the outer rooms; the rooms are empty.
 */
const FL = 4, FH = 180, BL = 300, BR = 1620, GND = 980, TOP = GND - FL * FH;
const IL = 790, IR = 1130;                                 // the corridor's walls
const fy = (k: number) => GND - (k + 1) * FH;               // top of floor k (0 = ground)
const PS = 1.55;
const PERSON = 'M10 0 a7.5 7.5 0 1 1 -0.01 0 Z M3.5 18 Q10 15 16.5 18 L19 40 L15.6 40 L14.4 66 L10.9 66 L10 44 L9.1 66 L5.6 66 L4.4 40 L1 40 Z';
const Person: React.FC<{ x: number; y: number; o?: number; c?: string; flip?: boolean }> = ({ x, y, o = 1, c = '#e9e4da', flip }) => (
  <path d={PERSON} transform={`translate(${x - 10 * PS}, ${y - 66 * PS}) scale(${PS})`} fill={c} opacity={o} />
);
// who stands where: [floor, start x (at a window), corridor x]
const PEOPLE: [number, number, number][] = [
  [3, 350, 870], [3, 1570, 1050], [3, 410, 960], [2, 355, 900], [2, 1565, 1000], [2, 1505, 840],
  [1, 360, 860], [1, 420, 950], [1, 1560, 1050], [0, 355, 900], [0, 1570, 1020],
];
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const ShotSection: React.FC<{ dur: number; after?: boolean; red?: number; go?: number; stay?: number }> = ({ dur, after = false, red = 50, go = 120, stay = 210 }) => {
  const f = useCurrentFrame();
  const inn = ramp(f, 0, 14);
  const redA = after ? 0 : ramp(f, red, red + 10) * (0.75 + 0.25 * Math.sin(f / 3));
  const walk = after ? 1 : ramp(f, go, go + 60);
  const stayA = after ? 1 : ramp(f, stay, stay + 12);
  const corr = after ? 1 : ramp(f, go + 10, go + 30);
  const front = after ? interpolate(f, [8, 44], [BL - 260, BR + 300], clamp) : -9999;   // the shock front, left to right
  const hit = (x: number) => (after ? Math.max(0, Math.min(1, (front - x) / 60)) : 0);
  const gone = after ? ramp(f, 54, 70) : 0;               // the label for the empty rooms
  const shake = after && front > BL && front < BR + 60 ? Math.sin(f * 2.7) * 5 : 0;
  const glass = (side: 'L' | 'R', k: number) => {
    const x = side === 'L' ? BL : BR, y0 = fy(k) + 40, y1 = fy(k) + 130, h = hit(side === 'L' ? BL : BR);
    return (
      <g key={side + k}>
        {/* the pane: intact (blue), flagged (red), or gone */}
        <rect x={x - 8} y={y0} width={16} height={y1 - y0} fill={redA > 0 ? `rgba(255,80,60,${0.35 + 0.6 * redA})` : '#7fb4ff'} opacity={1 - h} />
        {/* after: the shards, blown into the room (left wall: rightwards; the right wall goes too, less) */}
        {h > 0 && Array.from({ length: side === 'L' ? 22 : 9 }, (_, j) => {
          const r1 = hash(k * 97 + j * 13 + (side === 'L' ? 0 : 500)), r2 = hash(k * 31 + j * 7 + 3), t = Math.min(1, h * 1.2 + (f - 44) * 0.004);
          const dir = side === 'L' ? 1 : -1, dist = (side === 'L' ? 120 + 340 * r1 : 40 + 160 * r1) * t;
          const sx = x + dir * dist, sy = y0 + (y1 - y0) * r2 + (t * t) * 60 * r1;
          return <polygon key={j} points={`${sx},${sy} ${sx + 7 * dir},${sy + 3} ${sx + 2 * dir},${sy + 9}`} fill="#bcd6ff" opacity={0.9 * (1 - 0.4 * t)} />;
        })}
      </g>
    );
  };
  return (
    <AbsoluteFill style={{ background: '#06080d', opacity: inn }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="r30dangerL" x1="0" x2="1"><stop offset="0" stopColor="#ff4a36" stopOpacity="0.45" /><stop offset="1" stopColor="#ff4a36" stopOpacity="0" /></linearGradient>
          <linearGradient id="r30dangerR" x1="1" x2="0"><stop offset="0" stopColor="#ff4a36" stopOpacity="0.45" /><stop offset="1" stopColor="#ff4a36" stopOpacity="0" /></linearGradient>
          <pattern id="r30grid" width={40} height={40} patternUnits="userSpaceOnUse"><path d="M40 0 L0 0 0 40" fill="none" stroke="#111827" strokeWidth={1} /></pattern>
        </defs>
        <rect width={1920} height={1080} fill="url(#r30grid)" />
        <g transform={`translate(${shake}, 0)`}>
          {/* the corridor, lit once it's where to go */}
          <rect x={IL} y={TOP} width={IR - IL} height={FL * FH} fill={`rgba(255,178,74,${0.05 + 0.13 * corr})`} />
          {/* floors, walls */}
          <rect x={BL} y={TOP} width={BR - BL} height={FL * FH} fill="rgba(160,180,210,0.04)" stroke="#cfd6e2" strokeWidth={6} />
          {Array.from({ length: FL }, (_, k) => (
            <g key={k}>
              {k > 0 && <line x1={BL} y1={GND - k * FH} x2={BR} y2={GND - k * FH} stroke="#cfd6e2" strokeWidth={5} />}
              {/* corridor walls with door gaps */}
              <line x1={IL} y1={fy(k)} x2={IL} y2={fy(k) + FH} stroke="#9aa3b2" strokeWidth={4} />
              <line x1={IR} y1={fy(k)} x2={IR} y2={fy(k) + FH} stroke="#9aa3b2" strokeWidth={4} />
              {/* the danger zone along each outer wall */}
              <rect x={BL} y={fy(k)} width={150} height={FH} fill="url(#r30dangerL)" opacity={redA} />
              <rect x={BR - 150} y={fy(k)} width={150} height={FH} fill="url(#r30dangerR)" opacity={redA} />
              {glass('L', k)}
              {glass('R', k)}
            </g>
          ))}
          {/* the roof and the ground */}
          <line x1={BL - 30} y1={TOP} x2={BR + 30} y2={TOP} stroke="#cfd6e2" strokeWidth={6} />
          <line x1={0} y1={GND} x2={1920} y2={GND} stroke="#5b6475" strokeWidth={3} />
          {/* people */}
          {PEOPLE.map(([k, x0, x1], i) => {
            const d = Math.max(0, Math.min(1, walk * 1.35 - hash(i) * 0.35));
            const x = x0 + (x1 - x0) * ease(d);
            return <Person key={i} x={x} y={GND - k * FH - 2} flip={x1 < x0 ? d > 0 && d < 1 : !(d > 0 && d < 1) && x0 > 960} c={d >= 1 ? '#ffd28a' : '#e9e4da'} />;
          })}
        </g>
        {/* the shock front */}
        {after && front > -200 && front < BR + 290 && (
          <g opacity={0.9 * interpolate(front, [BR, BR + 280], [1, 0], clamp)}>
            <line x1={front} y1={TOP - 120} x2={front} y2={GND} stroke="#ffd9a0" strokeWidth={6} />
            <rect x={front - 120} y={TOP - 120} width={120} height={GND - TOP + 120} fill="url(#r30front)" />
          </g>
        )}
        <defs><linearGradient id="r30front" x1="0" x2="1"><stop offset="0" stopColor="#ffd9a0" stopOpacity="0" /><stop offset="1" stopColor="#ffd9a0" stopOpacity="0.35" /></linearGradient></defs>
      </svg>
      {/* labels */}
      {!after && (
        <>
          <div style={{ position: 'absolute', left: 20, top: TOP + 200, width: 260, textAlign: 'right', opacity: ramp(f, red, red + 10), fontFamily: MONO, fontWeight: 700, fontSize: 36, lineHeight: 1.2, letterSpacing: 2, color: '#ff6a52' }}>✕ NOT THE<br />WINDOW</div>
          <div style={{ position: 'absolute', left: BR + 22, top: TOP + 200, width: 290, opacity: ramp(f, red, red + 10), fontFamily: MONO, fontWeight: 700, fontSize: 36, lineHeight: 1.2, letterSpacing: 2, color: '#ff6a52' }}>✕ NOT THE<br />WINDOW</div>
        </>
      )}
      <div style={{ position: 'absolute', left: (IL + IR) / 2, top: TOP - 108, transform: 'translateX(-50%)', textAlign: 'center', opacity: corr, background: 'rgba(5,6,9,0.85)', padding: '10px 26px', borderBottom: `4px solid ${AMBER}` }}>
        <div style={{ fontFamily: OSW, fontSize: 52, letterSpacing: 4, color: AMBER, lineHeight: 1 }}>{after ? 'EVERYONE IS HERE' : 'THE MIDDLE OF THE BUILDING'}</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: '#f1ede4', marginTop: 6, opacity: after ? 1 : stayA }}>{after ? 'INNER CORRIDOR · NO WINDOWS' : 'NO WINDOWS · STAY THERE'}</div>
      </div>
      {after && (
        <div style={{ position: 'absolute', left: BL + 40, top: TOP + 14, opacity: gone, background: 'rgba(5,6,9,0.85)', padding: '8px 18px', borderLeft: '4px solid #ff6a52' }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 2, color: '#f1ede4' }}>WINDOWS GONE · ROOMS EMPTY</div>
        </div>
      )}
      <div style={{ position: 'absolute', right: 60, bottom: 40, fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#a4abb6' }}>ILLUSTRATION · CROSS-SECTION OF AN APARTMENT BLOCK</div>
    </AbsoluteFill>
  );
};

/**
 * 32 (round 30): "only about forty percent": the icon grid (5) is gone. Rubin's real image of the Virgo Cluster, where every
 * tri-coloured dash is an asteroid caught moving between the filter exposures; the found ones ringed one by one while the
 * ≈40% card says what share of the city-killers we have. Real, and it shows what "finding" one looks like.
 */
const STREAKS = [[1560, 354], [1490, 630], [1540, 946], [1790, 970], [1200, 1004], [780, 910], [600, 380]];
export const ShotPercentReal: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, dur], [0, 1], clamp);
  const sc = 1.0 + 0.12 * ease(t);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${sc})`, transformOrigin: '72% 55%' }}>
        <Img src={staticFile('assets/archive/use/rubin_virgo_cluster_portion_with_asteroids.jpg')} style={{ position: 'absolute', left: 0, top: -190, width: 1920, height: 1460 }} />
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
          {STREAKS.map(([x, y], i) => {
            const a = ramp(f, 24 + i * 14, 34 + i * 14);
            return a > 0 ? <circle key={i} cx={x} cy={y} r={38 + 10 * (1 - a)} fill="none" stroke={AMBER} strokeWidth={4} opacity={a} /> : null;
          })}
        </svg>
      </AbsoluteFill>
      <Finish />
      <div style={{ position: 'absolute', right: 70, top: 60, textAlign: 'right', opacity: ramp(f, 20, 34), background: 'rgba(5,6,9,0.78)', padding: '8px 16px' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 2, color: '#f1ede4' }}>EACH COLOURED DASH: AN ASTEROID</div>
      </div>
      <TagC kind="REAL IMAGE · RUBIN OBSERVATORY, 2025 · VIRGO CLUSTER" credit="NSF–DOE VERA C. RUBIN OBSERVATORY · CC BY 4.0" />
    </AbsoluteFill>
  );
};

/** 31 (round 30): the NASA illustration (and its ≈2027), then the blind-spot diagram: the craft, and the red cone shrinking. */
export const ShotSurveyorGap: React.FC<{ dur: number; heat: number; shrink: number }> = ({ dur, heat, shrink }) => {
  const f = useCurrentFrame();
  const x = ramp(f, heat, heat + 14);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {x < 1 && <ShotSurveyorIR dur={dur} heat={99999} glare={99999} />}
      {f >= heat && <AbsoluteFill style={{ opacity: x }}><Sequence from={heat}><ShotGap3D dur={dur - heat} mode="surveyor" craft={6} shrink={shrink - heat} /></Sequence></AbsoluteFill>}
    </AbsoluteFill>
  );
};

/**
 * 15 (round 30): "At four fifty-two in the morning, one does." The synthetic survey field again (6: "repeats the 0:14 layout")
 * is replaced by the real twilight photograph of 14, pushed up into its dawn sky as if through the eyepiece: a faint point
 * low in the glow steps between exposures, and is ringed.
 */
export const ShotTwilightCatch: React.FC<{ dur: number; ring?: number }> = ({ dur, ring = 70 }) => {
  const f = useCurrentFrame();
  const push = ramp(f, 0, 46);
  const sc = 1.18 + 0.55 * push;
  const step = Math.min(3, Math.floor(Math.max(0, f - 30) / 9));   // the blink: four exposures
  const dot = { x: 812 + step * 9, y: 352 - step * 4 };
  const r = ramp(f, ring, ring + 10);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${sc})`, transformOrigin: `${72 - 30 * push}% ${58 - 40 * push}%` }}>
        <Img src={staticFile('assets/archive/use/eso_paranal_auxiliary_telescope_domes_twilight.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%', filter: `brightness(${1.0 - 0.3 * push}) saturate(${1 - 0.2 * push}) contrast(${1 + 0.15 * push})` }} />
      </AbsoluteFill>
      <Finish />
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        {f >= 30 && <circle cx={dot.x} cy={dot.y} r={4.5} fill="#fffaf0" opacity={1} />}
        {f >= 30 && f % 9 < 3 && <circle cx={dot.x} cy={dot.y} r={7} fill="none" stroke="#fffaf0" strokeWidth={1} opacity={0.4} />}
        {r > 0 && <circle cx={dot.x} cy={dot.y} r={46 + 16 * (1 - r)} fill="none" stroke={AMBER} strokeWidth={4} opacity={r} />}
        {r > 0 && <line x1={dot.x + 34} y1={dot.y - 34} x2={dot.x + 110} y2={dot.y - 110} stroke={AMBER} strokeWidth={3} opacity={r} />}
      </svg>
      <div style={{ position: 'absolute', left: dot.x + 118, top: dot.y - 160, opacity: r, background: 'rgba(5,6,9,0.8)', padding: '8px 16px' }}>
        <div style={{ fontFamily: OSW, fontSize: 48, letterSpacing: 4, color: AMBER, lineHeight: 1 }}>MOVING OBJECT</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 2, color: '#f1ede4', marginTop: 6 }}>04:52 HERE · 01:52 IN THE CITY</div>
      </div>
      <div style={{ position: 'absolute', left: 58, bottom: 40, fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: '#f1ede4', background: 'rgba(5,6,9,0.85)', padding: '6px 12px' }}>DRAMATIZATION · ON A REAL TWILIGHT PHOTO (ESO)</div>
    </AbsoluteFill>
  );
};

/**
 * 11 (round 30): the blind spot, then the real thing. The diagram scored 5 ("PowerPoint diagram, 14 s, carrying the central
 * idea") while the cold viewer called its "too bright, can't see here" the film's clearest aha. So the diagram keeps the
 * first two sentences, and on "Anything coming at us out of the daytime sky is invisible until it's here" the film cuts to
 * real footage of that sky: SOHO's LASCO C3 coronagraph, the Sun hidden behind a disc, as Comet Lovejoy dives in
 * (15–16 Dec 2011, 71 frames). Only a comet's glowing tail shows up there; a dark rock would not.
 */
const SOHO_N = 71;
export const ShotBlindSunReal: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const cut = cueIn('blindSun', "can't look", 183) + 103 - 6; // the word "Anything" is 3.42 s into line 15
  const g = f - cut;
  const xf = ramp(g, 0, 8);
  const n = Math.max(0, dur - cut);
  const i = Math.min(SOHO_N - 1, Math.max(0, Math.round((g * (SOHO_N - 1)) / Math.max(1, n - 8))));
  // the 1024² frame at 1.875× (full width); the occulting disc (source 506, 529) sits high in frame, the comet below it
  const p = ease(interpolate(g, [0, n], [0, 1], clamp));
  const s = 2.0 * (1 + 0.1 * p), SX = 506, SY = 529, sunX = 960, sunY = 372 + 40 * p;
  const clean = React.useContext(CleanCtx);
  const lab = clean ? 0 : ramp(g, 40, 56), lab2 = clean ? 0 : ramp(g, 70, 86);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {g < 8 && <Sequence from={0} layout="none"><AbsoluteFill style={{ opacity: 1 - xf }}><ShotBlindSun3D dur={dur} /></AbsoluteFill></Sequence>}
      {g >= 0 && (
        <AbsoluteFill style={{ opacity: xf, overflow: 'hidden' }}>
          <Img src={staticFile(`assets/archive/use/soho_lovejoy/l_${String(i).padStart(3, '0')}.webp`)}
            style={{ position: 'absolute', width: 1024 * s, height: 1024 * s, left: sunX - SX * s, top: sunY - SY * s, filter: 'saturate(0.85) brightness(0.95)' }} />
          <Finish />
          <div style={{ position: 'absolute', left: sunX + 70, top: sunY - 64, opacity: lab, fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 2, color: '#fff', textShadow: '0 0 12px #000, 0 0 4px #000' }}>
            ← THE SUN, BLOCKED BY A DISC
          </div>
          <div style={{ position: 'absolute', left: 70, bottom: 200, opacity: lab2, maxWidth: 1180 }}>
            <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 58, lineHeight: 1.05, color: '#fff', textShadow: '0 0 18px #000, 0 0 6px #000' }}>
              A COMET'S BLAZING TAIL SHOWS UP.
            </div>
            <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 58, lineHeight: 1.05, color: AMBER, textShadow: '0 0 18px #000, 0 0 6px #000' }}>
              A DARK ROCK WOULD NOT.
            </div>
          </div>
          <TagC kind="REAL FOOTAGE · SOHO SPACE TELESCOPE · COMET LOVEJOY, DEC 2011" credit="SOHO (ESA & NASA) · LASCO C3" />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/**
 * 02 (round 30): "a computer flags a dot that moved" on real discovery frames. The synthetic field scored 6 ("static
 * synthetic field"), so the moment is shown as it really looks: the Catalina Sky Survey's four exposures of asteroid 2014 AA
 * (1 January 2014, NASA/JPL-Caltech/CSS-Univ. of Arizona, public domain), the only animated set that is free to use. The
 * frames are 269 px, so they are shown pixel-true in a large viewer, not stretched to the screen; the stars stay put, one
 * dot steps across (the magenta rings are the survey's own). 2014 AA hit Earth about 21 hours later, over the Atlantic.
 */
const AA_POS = [[25, 116], [96, 123], [170, 131], [243, 138]]; // the asteroid in each 269×256 frame
export const ShotRealBlink: React.FC<{ dur: number; flagAt?: number }> = ({ dur, flagAt = 84 }) => {
  const f = useCurrentFrame();
  const k = Math.floor(f / 14) % 4;
  const VS = 3.6, VW = 269 * VS, VH = 256 * VS, VX = 1840 - VW, VY = (1080 - VH) / 2 + 10;
  const push = 1 + 0.035 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  const [ax, ay] = AA_POS[k];
  const px = VX + ax * VS, py = VY + ay * VS;
  const on = ramp(f, flagAt, flagAt + 12), txt = (i: number) => ramp(f, 38 + i * 14, 52 + i * 14); // after the countdown's slam
  return (
    <AbsoluteFill style={{ background: '#07080a' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: `${VX + VW / 2}px 540px` }}>
        <div style={{ position: 'absolute', left: VX - 3, top: VY - 3, width: VW + 6, height: VH + 6, border: '3px solid #2a2e35', background: '#000' }} />
        <Img src={staticFile(`assets/archive/use/disc_2014aa/f_${k + 1}.webp`)} style={{ position: 'absolute', left: VX, top: VY, width: VW, height: VH, imageRendering: 'pixelated', filter: 'contrast(1.05)' }} />
        <div style={{ position: 'absolute', left: VX, top: VY - 44, width: VW, display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: '#aeb5bf' }}>
          <span>CATALINA SKY SURVEY · MT LEMMON</span><span style={{ color: '#f1ede4' }}>EXPOSURE {k + 1} / 4</span>
        </div>
        {/* the flag: a bracket that follows the moving dot, from the moment the software marks it */}
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: on }}>
          {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => <path key={i} d={`M${px + sx * 52},${py + sy * 30} L${px + sx * 52},${py + sy * 52} L${px + sx * 30},${py + sy * 52}`} fill="none" stroke={AMBER} strokeWidth={4} />)}
          <line x1={px + 52} y1={py - 52} x2={px + 110} y2={py - 110} stroke={AMBER} strokeWidth={3} />
        </svg>
        <div style={{ position: 'absolute', left: Math.min(px + 116, VX + VW - 330), top: py - 160, opacity: on, fontFamily: MONO, fontWeight: 700, fontSize: 32, letterSpacing: 2, color: AMBER, background: 'rgba(5,6,9,0.85)', padding: '6px 14px' }}>MOVING OBJECT</div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 90, top: 300, width: 640, fontFamily: MONO, color: '#d6dae0' }}>
        <div style={{ opacity: txt(0), fontSize: 26, letterSpacing: 4, color: AMBER, fontWeight: 700 }}>WHAT A REAL FIND LOOKS LIKE</div>
        <div style={{ opacity: txt(1), fontFamily: OSW, fontWeight: 600, fontSize: 92, lineHeight: 1.05, color: '#f4f1ea', marginTop: 10 }}>2014 AA</div>
        <div style={{ opacity: txt(1), fontSize: 24, letterSpacing: 3, color: '#aeb5bf', marginTop: 4 }}>1 JANUARY 2014</div>
        <div style={{ opacity: txt(2), fontSize: 30, lineHeight: 1.4, marginTop: 18 }}>Four exposures, minutes apart.<br />The stars stay put.<br /><span style={{ color: '#fff', fontWeight: 700 }}>One dot moves.</span></div>
        <div style={{ opacity: ramp(f, flagAt + 20, flagAt + 36), fontSize: 26, lineHeight: 1.4, marginTop: 26, color: '#ffb2a0' }}>It hit Earth 21 hours later,<br />over the Atlantic.</div>
      </div>
      <TagC kind="REAL DISCOVERY IMAGES · 2014 AA" credit="NASA / JPL-CALTECH / CSS-UNIV. OF ARIZONA" />
    </AbsoluteFill>
  );
};
