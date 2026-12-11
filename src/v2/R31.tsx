import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Finish, TagC, ShotSurveyorIR } from './Archive';
import { ShotGap3D } from './Space3D';
import { ShotColdOpenP } from './ColdOpen';
import { ShotDeskDay } from './RealRoom';
import { ShotWindowP } from './PlateShots';
import { ShotSection } from './R30';
import { CleanCtx } from './clean';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';
import { mulberry32 } from '../lib/random';

/** Round 31 shots (after the round-30 audit and cold watch). */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const ramp = (f: number, a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));

// ------------------------------------------------------------------------------------------------ the real fireball
/** Aleksandr Ivanov's dashcam, Chelyabinsk, 15 February 2013 (CC BY 3.0; date overlay cleaned by scripts/r23_chel_frames.py):
 *  181 frames, c_k = clip frame 660 + k; the flash peaks on k = 77. Fractional k cross-dissolves the two neighbours, so the
 *  footage can run a little slower than life without stepping. */
const CHEL_N = 181, CHEL_PEAK = 77;
const chel = (k: number) => `assets/ph/chel/c_${String(Math.max(0, Math.min(CHEL_N - 1, k))).padStart(3, '0')}.jpg`;
const ChelFrame: React.FC<{ k: number; filter?: string; transform?: string; origin?: string }> = ({ k, filter, transform, origin = '50% 50%' }) => {
  const k0 = Math.floor(k), a = k - k0;
  const st = (o: number): React.CSSProperties => ({ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, opacity: o });
  return (
    <AbsoluteFill style={{ transform, transformOrigin: origin, filter }}>
      <Img src={staticFile(chel(k0))} style={st(1)} />
      {a > 0.02 && k0 + 1 < CHEL_N && <Img src={staticFile(chel(k0 + 1))} style={st(a)} />}
    </AbsoluteFill>
  );
};
const IVANOV = 'ALEKSANDR IVANOV / WIKIMEDIA COMMONS · CC BY 3.0';

/**
 * 24 (round 31): the climax on the real thing. The city plate scored 4, then 5 (a pasted trail; then Mount Fuji on the
 * horizon and a glow that read as the sunrise): two strikes, so the concept goes. The curtain's glow builds (the cold
 * open's room, the callback), then a hard cut to the real 2013 fireball crossing the sky over a street (Ivanov's dashcam;
 * every shadow on the road swings as it passes), labelled for what it is: real, and about 1/30 of ours. Its flash peaks
 * on CB (the mix's boom), blooms to white, black on CK, then silence.
 */
export const CLIMAX_TAG = 60, CLIMAX_CB = 158, CLIMAX_CK = 192;
export const ShotClimaxArchive: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const rate = CHEL_PEAK / (CLIMAX_CB - CLIMAX_TAG);
  const k = (f - CLIMAX_TAG) * rate;
  const flash = interpolate(f, [CLIMAX_CB - 5, CLIMAX_CB + 1], [0, 1], clamp);
  const white = interpolate(f, [CLIMAX_CB + 1, CLIMAX_CB + 14], [0, 1], { ...clamp, easing: ease });
  const shk = f > CLIMAX_CB ? 7 * Math.exp(-(f - CLIMAX_CB) / 14) : 0;
  const r = mulberry32(f);
  const push = 1.02 + 0.05 * ramp(f, CLIMAX_TAG, CLIMAX_CB);
  const lab = interpolate(f, [CLIMAX_TAG + 8, CLIMAX_TAG + 18, CLIMAX_CB - 14, CLIMAX_CB - 4], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {f < CLIMAX_TAG && <Sequence from={-100}><ShotColdOpenP dur={dur + 100} mode="return" /></Sequence>}
      {f >= CLIMAX_TAG && f < CLIMAX_CK && <>
        <ChelFrame k={k} transform={`translate(${(r() - 0.5) * shk}px, ${(r() - 0.5) * shk}px) scale(${push})`} origin="62% 40%"
          filter={`brightness(${1 + 1.1 * flash}) contrast(${1.04 - 0.1 * flash}) saturate(${1 - 0.4 * flash})`} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.42) 100%)', opacity: 1 - flash }} />
        <AbsoluteFill style={{ background: '#fffdf8', opacity: white }} />
        {!clean && <div style={{ position: 'absolute', left: 70, top: 64, opacity: lab, background: 'rgba(6,7,10,0.8)', borderLeft: `6px solid ${AMBER}`, padding: '10px 22px 12px 18px' }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 3, color: '#f4f2ec' }}>THE REAL ONE, 2013. OURS:</div>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 62, letterSpacing: 4, color: '#ffd27a', marginTop: 2 }}>ABOUT 30× THE ENERGY</div>
        </div>}
        <div style={{ opacity: lab }}><TagC kind="STAND-IN · REAL DASHCAM FOOTAGE, CHELYABINSK, 15 FEB 2013" credit={IVANOV} /></div>
      </>}
    </AbsoluteFill>
  );
};

/**
 * 25 (round 31): the burst's numbers on the real aftermath, not on a chart (the Everest diagram scored 6: "the climax
 * resolved as an infographic"). Out of the black, the same dashcam seconds after the flash: the fireball breaking up,
 * its trail hanging across the sky, slowed. Ours, against it: 8 km up (theirs 30), ×1,000 Hiroshima (theirs ×30).
 */
export const ShotAftermath: React.FC<{ dur: number; say?: number; energy?: number }> = ({ dur, say = 60, energy = 150 }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const IN = 18;
  const up = interpolate(f, [IN, IN + 26], [0, 1], { ...clamp, easing: ease });
  const k = 100 + Math.min(80, Math.max(0, f - IN) * 0.4);
  const push = 1.0 + 0.07 * ease(interpolate(f, [IN, dur], [0, 1], clamp));
  const a8 = ramp(f, say, say + 12), aE = ramp(f, energy, energy + 12);
  const tag = interpolate(f, [IN + 10, IN + 24], [0, 1], clamp);
  const num = (v: string, c: string): React.CSSProperties => ({ fontFamily: OSW, fontWeight: 600, fontSize: 132, lineHeight: 1, letterSpacing: 3, color: c, textShadow: '0 4px 26px rgba(0,0,0,0.85)' });
  const sub: React.CSSProperties = { fontFamily: MONO, fontWeight: 700, fontSize: 32, letterSpacing: 3, color: '#f4f1ea', marginTop: 8, textShadow: '0 2px 10px rgba(0,0,0,0.95)' };
  const was: React.CSSProperties = { fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#b9c0ca', marginTop: 6, textShadow: '0 2px 10px rgba(0,0,0,0.95)' };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ opacity: up }}>
        <ChelFrame k={k} transform={`scale(${push})`} origin="60% 35%" filter="brightness(1.08) contrast(1.06)" />
        <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%)' }} />
      </AbsoluteFill>
      {!clean && <div style={{ position: 'absolute', right: 80, top: 150, textAlign: 'right' }}>
        <div style={{ opacity: a8, transform: `translateY(${(1 - a8) * 16}px)` }}>
          <div style={{ ...num('', '#fbf8f2') }}>8 KM UP</div>
          <div style={sub}>OURS · DRAMATIZATION</div>
          <div style={was}>CHELYABINSK: 30 KM</div>
        </div>
        <div style={{ opacity: aE, transform: `translateY(${(1 - aE) * 16}px)`, marginTop: 54 }}>
          <div style={{ ...num('', '#ffc062') }}>×1,000</div>
          <div style={sub}>HIROSHIMA BOMBS</div>
          <div style={was}>CHELYABINSK: ×30</div>
        </div>
      </div>}
      <div style={{ opacity: tag * up }}><TagC kind="STAND-IN · REAL FOOTAGE OF THE 2013 FIREBALL, ≈30× LESS ENERGY THAN OURS" credit={IVANOV} /></div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ the observer
/** 23 (round 31): the line is about "the person who found it", and the shot had no person (5, then 6). Now they are in it:
 *  head and shoulders in the foreground, out of focus, black against the screens; only the countdown moves. The corner
 *  clock steps aside (it doubled the monitor's own number). */
export const ShotWatcher: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const breathe = 1 + 0.006 * Math.sin(f * 0.11);
  const sway = 4 * Math.sin(f * 0.031);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <ShotDeskDay dur={dur} close />
      {/* the screens' light spilling toward the lens */}
      <AbsoluteFill style={{ mixBlendMode: 'screen', background: 'radial-gradient(ellipse 50% 60% at 62% 45%, rgba(255,150,120,0.10), rgba(0,0,0,0) 70%)' }} />
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${-30 + sway - 20 * t}px, ${18 - 10 * t}px) scale(${1.0 + 0.04 * t}, ${(1.0 + 0.04 * t) * breathe})`, transformOrigin: '20% 100%', filter: 'blur(7px)' }}>
        <defs>
          <linearGradient id="rim" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0.78" stopColor="#030304" /><stop offset="0.93" stopColor="#1d1412" /><stop offset="1" stopColor="#4a2a22" />
          </linearGradient>
        </defs>
        {/* back of the head, turned a little toward the screens, neck, shoulders: off the bottom-left of frame */}
        <path fill="url(#rim)" d="M -40 1100 L -40 905 C 30 860, 150 828, 262 812 C 318 804, 346 784, 350 748 L 348 712 C 300 680, 274 612, 276 548 C 280 438, 352 368, 448 366 C 544 366, 612 430, 616 538 C 618 612, 596 672, 554 708 L 552 750 C 556 786, 584 806, 636 816 C 752 838, 850 884, 900 972 L 930 1100 Z" />
      </svg>
      <Finish />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ the room, after
/** 28 (round 31): "But the rooms behind them are empty." The payoff was a schematic (6.5). Now it is the room from shot 10,
 *  the same camera: the window gone, glass across the floor, dust drifting in, nobody there. Then the cross-section, for a
 *  beat: everyone is in the middle of the building. */
export const ROOM_SPLIT = 108;
export const ShotRoomAfter: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {f < ROOM_SPLIT ? <ShotWindowP dur={ROOM_SPLIT} empty same /> : <Sequence from={ROOM_SPLIT}><ShotSection dur={dur - ROOM_SPLIT} after /></Sequence>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ 306 days, 3 hours
/**
 * 20 (round 31): one to-scale timeline (a DART still held 8 s scored 6.5). DART's flight, 306 days, draws across the full
 * width, month by month; then ours at the same scale: 3 hours is 0.04 % of it, a sliver under a pixel wide, so a
 * magnifier finds it. Then the line: you can't move a rock, only people.
 */
const BAR = { x0: 150, x1: 1770, y: 470, h: 54 };
export const ShotDays: React.FC<{ dur: number; draw?: number; ours?: number; people?: number }> = ({ dur, draw = 40, ours = 250, people = 300 }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const W = BAR.x1 - BAR.x0;
  const grow = ease(interpolate(f, [draw, draw + 110], [0, 1], clamp));
  const lab = ramp(f, draw + 10, draw + 30);
  const n = Math.round(306 * grow);
  const o = ramp(f, ours, ours + 16);
  const loupe = ramp(f, ours + 20, ours + 44);
  const pp = ramp(f, people, people + 18);
  const months = ['NOV 2021', 'DEC', 'JAN 2022', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP 2022'];
  const dimBar = 1 - 0.45 * pp;
  const LX = BAR.x1 - 2, LY = BAR.y + 210;   // the loupe sits under the bar's right end, where ours is
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #101622 0%, #05070b 80%)', overflow: 'hidden' }}>
      {/* the real spacecraft's last image, faint behind: what took 306 days */}
      <Img src={staticFile('assets/archive/use/dart_didymos_northup.jpg')} style={{ position: 'absolute', right: -120, top: -80, width: 900, opacity: (0.16 + 0.4 * (1 - ramp(f, draw, draw + 50))) * (1 - pp), filter: 'grayscale(1) blur(1px)' }} />
      {!clean && <div style={{ position: 'absolute', left: BAR.x0, top: BAR.y - 150, opacity: lab * dimBar }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 32, letterSpacing: 4, color: '#b9c3d2' }}>DART, THE LAST TIME WE HIT AN ASTEROID</div>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 92, letterSpacing: 3, color: '#f4f1ea', lineHeight: 1.05 }}>{n} DAYS <span style={{ fontSize: 40, color: '#8f9aab', letterSpacing: 4 }}>LAUNCH TO IMPACT</span></div>
        </div>}
      <>
        {/* the bar */}
        <div style={{ position: 'absolute', left: BAR.x0, top: BAR.y, width: W, height: BAR.h, background: 'rgba(255,255,255,0.06)', border: '2px solid rgba(255,255,255,0.18)', opacity: lab * dimBar }} />
        <div style={{ position: 'absolute', left: BAR.x0, top: BAR.y, width: W * grow, height: BAR.h, background: 'linear-gradient(90deg, #6f86a8, #a9bcd8)', opacity: dimBar }} />
        {months.map((m, i) => {
          const x = BAR.x0 + (W * i) / (months.length - 1);
          const a = ramp(f, draw + 8 + i * 9, draw + 16 + i * 9) * dimBar;
          return <div key={i} style={{ position: 'absolute', left: x, top: BAR.y + BAR.h + 4, opacity: a }}>
            <div style={{ width: 2, height: 14, background: 'rgba(255,255,255,0.4)' }} />
            {i % 2 === 0 && !clean && <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: '#97a3b5', marginTop: 4, transform: 'translateX(-50%)' }}>{m}</div>}
          </div>;
        })}
        {/* ours: 3 h of 7,344 h, 0.66 px at this scale: drawn as one hot pixel-wide line at the end, then magnified */}
        <div style={{ position: 'absolute', left: BAR.x1 - 1, top: BAR.y - 16, width: 2, height: BAR.h + 32, background: '#ff5a3c', opacity: o, boxShadow: '0 0 10px rgba(255,90,60,0.9)' }} />
        <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, opacity: loupe }}>
          <line x1={BAR.x1} y1={BAR.y + BAR.h + 18} x2={LX - 70} y2={LY - 96} stroke="#ff7a5c" strokeWidth={3} />
          <circle cx={LX - 150} cy={LY} r={96} fill="rgba(10,12,18,0.92)" stroke="#ff7a5c" strokeWidth={4} />
        </svg>
        <div style={{ position: 'absolute', left: LX - 246, top: LY - 96, width: 192, height: 192, borderRadius: '50%', overflow: 'hidden', opacity: loupe }}>
          {/* inside the loupe: the bar's end magnified 300 times; ours is the red sliver */}
          <div style={{ position: 'absolute', left: 0, top: 70, width: 120, height: 52, background: '#a9bcd8' }} />
          <div style={{ position: 'absolute', left: 120, top: 70, width: 14, height: 52, background: '#ff5a3c', boxShadow: '0 0 14px rgba(255,90,60,0.9)' }} />
        </div>
        {!clean && <div style={{ position: 'absolute', right: 1920 - (LX - 270), top: LY - 70, textAlign: 'right', opacity: loupe }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 92, letterSpacing: 3, color: '#ff6a4c', lineHeight: 1 }}>3 HOURS</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: '#f4f1ea', marginTop: 8 }}>OURS · SAME SCALE · 0.04%</div>
        </div>}
        {!clean && <div style={{ position: 'absolute', left: BAR.x0, top: 800, opacity: pp, transform: `translateY(${(1 - pp) * 14}px)` }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 70, letterSpacing: 4, color: '#f4f1ea' }}>YOU CAN'T MOVE A ROCK.</div>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 70, letterSpacing: 4, color: AMBER }}>YOU CAN ONLY MOVE PEOPLE.</div>
        </div>}
      </>
      <Finish />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ 40 percent, as quantity
/**
 * 32 (round 31): the percentage as a quantity (a card typed over a galaxy scored 6.5). Left: the asteroids big enough to
 * destroy a city (140 m and up, ≈25,000 estimated), one dot per 25, ≈40 % lit as found. Right: rocks like ours (60 m and
 * up, several times more), same dot size, a few percent lit. The number is the only text.
 */
export const ShotDotField: React.FC<{ dur: number; second?: number }> = ({ dur, second = 120 }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const A = 1000, B = 2600;       // dots per field (each one 25 asteroids)
  const fa = 0.4, fb = 0.07;     // fractions found (≈40 % of 140 m+; ours: a small share; illustrative)
  const lightA = ramp(f, 14, 70), lightB = ramp(f, second + 12, second + 60);
  const inB = ramp(f, second, second + 16);
  const pts = React.useMemo(() => {
    const r = mulberry32(31);
    const mk = (n: number, cx: number, cy: number, R: number, frac: number) => Array.from({ length: n }, (_, i) => {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
      return { x: cx + Math.cos(a) * d * 1.25, y: cy + Math.sin(a) * d * 0.82, found: r() < frac, i };
    });
    return { a: mk(A, 520, 470, 300, fa), b: mk(B, 1380, 470, 360, fb) };
  }, []);
  const dot = (p: { x: number; y: number; found: boolean; i: number }, light: number, n: number, k: string) => {
    const on = p.found && light > p.i / n;
    return <div key={k + p.i} style={{ position: 'absolute', left: p.x - 3.5, top: p.y - 3.5, width: 7, height: 7, borderRadius: '50%', background: on ? '#ffc062' : 'rgba(140,152,170,0.22)', boxShadow: on ? '0 0 6px rgba(255,190,100,0.7)' : 'none' }} />;
  };
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #0e131c 0%, #040508 85%)', overflow: 'hidden' }}>
      {pts.a.map((p) => dot(p, lightA, A, 'a'))}
      <div style={{ opacity: inB }}>{pts.b.map((p) => dot(p, lightB, B, 'b'))}</div>
      {!clean && <>
        <div style={{ position: 'absolute', left: 520, top: 820, transform: 'translateX(-50%)', textAlign: 'center', whiteSpace: 'nowrap', opacity: ramp(f, 10, 26) }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 96, color: '#ffc062', lineHeight: 1 }}>≈ 40% FOUND</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#e9ecf1', marginTop: 8 }}>BIG ENOUGH TO DESTROY A CITY · 140 M+</div>
        </div>
        <div style={{ position: 'absolute', left: 1380, top: 820, transform: 'translateX(-50%)', textAlign: 'center', whiteSpace: 'nowrap', opacity: inB }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 96, color: '#e9ecf1', lineHeight: 1 }}>MOSTLY UNSEEN</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#e9ecf1', marginTop: 8 }}>ROCKS LIKE OURS · 60 M+</div>
        </div>
        <div style={{ position: 'absolute', right: 70, top: 64, fontFamily: MONO, fontWeight: 700, fontSize: 36, letterSpacing: 3, color: '#d4d9e0', textAlign: 'right', opacity: ramp(f, 20, 36) }}>
          EACH DOT: 25 ASTEROIDS · LIT: FOUND<br />60 M+ FIELD: ILLUSTRATIVE
        </div>
      </>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ dots like this
/**
 * 03 (round 31): "Every night, telescopes find dots like this. Almost all of them miss us by millions of kilometres." The
 * synthetic galaxy field with MISS tags scored 6 (a fake field next to a real one). Now Rubin's own data: its first nights
 * over the Virgo cluster, each new asteroid a dot, night after night; then the pull-out to where they all are: the
 * asteroid belt, far from Earth.
 */
const SWARM = 'assets/archive/use/rubin_swarm_of_new_asteroids_4k.mp4';
export const SWARM_SPLIT = 120;
export const ShotRubinNights: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const g = f - SWARM_SPLIT;
  const cap = ramp(f, SWARM_SPLIT + 30, SWARM_SPLIT + 46) * interpolate(f, [dur - 8, dur], [1, 0], clamp);
  const vid: React.CSSProperties = { position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {f < SWARM_SPLIT
        ? <OffthreadVideo src={staticFile(SWARM)} startFrom={Math.round(28.4 * 30)} playbackRate={2.6} muted style={{ ...vid, transform: `translateY(-52px) scale(${1.05 + 0.03 * f / SWARM_SPLIT})` /* round 32: Rubin's night counter clear of the frame's bottom bar */ }} />
        : <Sequence from={SWARM_SPLIT}><OffthreadVideo src={staticFile(SWARM)} startFrom={Math.round(45.0 * 30)} playbackRate={1.9} muted style={vid} /></Sequence>}
      <Finish />
      {!clean && g > 0 && <div style={{ position: 'absolute', right: 80, top: 70, textAlign: 'right', opacity: cap, textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 64, letterSpacing: 5, color: '#f4f1ea' }}>WHERE THEY ARE</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: '#ffd27a', marginTop: 4 }}>NOWHERE NEAR EARTH</div>
      </div>}
      {/* part 1: the tag goes top left, so Rubin's own night counter (bottom centre) stays readable */}
      {f < SWARM_SPLIT
        ? <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 200 }}><TagC kind="REAL DATA · RUBIN OBSERVATORY, 2025 · EACH DOT: A NEW ASTEROID" credit="NSF–DOE VERA C. RUBIN OBSERVATORY · CC BY 4.0" /></div>
        : <TagC kind="REAL DATA · RUBIN OBSERVATORY, 2025 · WHERE ITS FINDS ARE" credit="NSF–DOE VERA C. RUBIN OBSERVATORY · CC BY 4.0" />}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ heat, then the gap
/** 31 (round 31): the NASA illustration (≈2027), then real infrared evidence on "It sees heat instead of light" (WISE:
 *  an asteroid as four warm dots among blue stars), then the one remaining blind-spot diagram, the wedge shrinking (an 8 s
 *  static render before it scored 6.5). */
export const ShotSurveyorHeat: React.FC<{ dur: number; heat: number; gap: number; shrink: number }> = ({ dur, heat, gap, shrink }) => {
  const f = useCurrentFrame();
  const x = ramp(f, gap, gap + 14);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {x < 1 && <ShotSurveyorIR dur={dur} heat={heat} glare={99999} />}
      {f >= gap && <AbsoluteFill style={{ opacity: x }}><Sequence from={gap}><ShotGap3D dur={dur - gap} mode="surveyor" craft={6} shrink={shrink - gap} /></Sequence></AbsoluteFill>}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ thirteen, caught
/**
 * 07 (round 31): "the count of asteroids caught before they hit has reached thirteen" as evidence, not a globe (two globe
 * holds scored 6.5): the real pictures of five of them, each with where it fell and its warning. The 2023 CX1 tile then
 * grows to fill the frame and hands over to the full photograph (the cx1Sky insert). After it, Berlin: the real fireball
 * of 2024 BX1 over the rooftops.
 */
export type Tile = { src: string; name: string; where: string; warn: string; pos?: string; fit?: 'cover' | 'contain'; px?: boolean };
export const TILES: Tile[] = [
  { src: 'almahata_sitta_fragment_in_desert.jpg', name: '2008 TC3', where: 'SUDAN', warn: '19 H', pos: '50% 50%' },
  { src: 'disc_2014aa/f_2.webp', name: '2014 AA', where: 'ATLANTIC', warn: '21 H', px: true },
  { src: 'r31/la2018.jpg', name: '2018 LA', where: 'BOTSWANA', warn: '8 H', px: true, pos: '25% 25%' },
  { src: 'cx1_fireball_france_2023.jpg', name: '2023 CX1', where: 'FRANCE', warn: '7 H', pos: '52% 42%' },
  { src: 'r31/bx1_t5.jpg', name: '2024 BX1', where: 'NEAR BERLIN', warn: '3 H', pos: '72% 40%' },
];
const TW = 318, TG = 26, TY = 360;
export const ShotCaught: React.FC<{ dur: number; handoff: number; berlin: number }> = ({ dur, handoff, berlin }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const X0 = (1920 - (TILES.length * TW + (TILES.length - 1) * TG)) / 2;
  const grow = ease(interpolate(f, [handoff - 34, handoff], [0, 1], clamp));
  const head = ramp(f, 4, 20) * (1 - grow);
  if (f >= berlin) {
    const g = f - berlin, n = dur - berlin;
    return (
      <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
        <Img src={staticFile('assets/archive/use/r31/bx1_t5.jpg')} style={{ position: 'absolute', width: 1920, height: 1080, objectFit: 'cover', transformOrigin: '72% 30%', transform: `scale(${1.04 + 0.12 * ease(Math.min(1, g / n))})`, filter: 'brightness(1.15) contrast(1.05)' }} />
        <Finish />
        {!clean && <div style={{ position: 'absolute', right: 80, top: 80, textAlign: 'right', opacity: ramp(g, 8, 22), textShadow: '0 2px 14px rgba(0,0,0,0.9)' }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 110, color: '#ffc062', lineHeight: 1 }}>3 HOURS</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: '#f4f1ea', marginTop: 6 }}>OF WARNING · BERLIN, 2024</div>
        </div>}
        <TagC kind="REAL FOOTAGE · 2024 BX1 OVER BERLIN, 21 JANUARY 2024" credit={BX1_CREDIT} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #111722 0%, #05070a 80%)', overflow: 'hidden', isolation: 'isolate' /* round 32: the CX1 tile's zIndex sat over the cx1Sky insert and hid its tag */ }}>
      {!clean && <div style={{ position: 'absolute', left: X0, top: 96, opacity: head, display: 'flex', alignItems: 'flex-end', gap: 26 }}>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 168, lineHeight: 0.86, color: '#ffc062' }}>13</div>
        <div style={{ paddingBottom: 6 }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 54, letterSpacing: 4, color: '#f4f1ea', lineHeight: 1.05 }}>ASTEROIDS SPOTTED BEFORE THEY HIT</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#a9b2bf', marginTop: 6 }}>2008 TO TODAY · FIVE OF THEM, AND THEIR WARNING:</div>
        </div>
      </div>}
      {TILES.map((t, i) => {
        const a = ramp(f, 22 + i * 14, 36 + i * 14);
        const isCX1 = t.name === '2023 CX1';
        const x = X0 + i * (TW + TG), y = TY;
        const g = isCX1 ? grow : 0;
        const L = x + (0 - x) * g, T = y + (0 - y) * g, Wd = TW + (1920 - TW) * g, Ht = TW + (1080 - TW) * g;
        const fade = isCX1 ? 1 : 1 - grow;
        return (
          <div key={i} style={{ position: 'absolute', left: L, top: T, width: Wd, opacity: a * fade, transform: `translateY(${(1 - a) * 24}px)`, zIndex: isCX1 ? 2 : 1 }}>
            <div style={{ width: Wd, height: Ht, overflow: 'hidden', background: '#000', boxShadow: `0 10px 40px rgba(0,0,0,${0.6 * (1 - g)})`, outline: `${2 * (1 - g)}px solid rgba(255,255,255,0.16)` }}>
              <Img src={staticFile(`assets/archive/use/${t.src}`)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: t.pos ?? '50% 50%', imageRendering: t.px ? 'pixelated' : undefined, transform: `scale(${1.02 + 0.06 * ramp(f, 22 + i * 14, handoff)})` }} />
            </div>
            {!clean && <div style={{ marginTop: 14, opacity: 1 - g }}>
              <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 44, letterSpacing: 2, color: '#f4f1ea', lineHeight: 1 }}>{t.name}</div>
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 25, letterSpacing: 2, color: '#b9c0ca', marginTop: 6 }}>{t.where}</div>
              <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 2, color: '#ffc062', marginTop: 4 }}>{t.warn} <span style={{ fontFamily: MONO, fontSize: 24, color: '#d9b98a', letterSpacing: 2 }}>WARNING</span></div>
            </div>}
          </div>
        );
      })}
      {!clean && <div style={{ position: 'absolute', left: 70, bottom: 52, opacity: ramp(f, 40, 60) * (1 - grow), fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: 2, color: '#9aa3b0', background: 'rgba(8,9,11,0.66)', padding: '5px 14px' }}>
        REAL IMAGES · NASA/SETI INST./P. JENNISKENS · NASA/JPL-CALTECH/CSS (PD) · WOKEGE CC BY-SA 4.0 · {BX1_CREDIT}
      </div>}
    </AbsoluteFill>
  );
};
export const BX1_CREDIT = 'MICHAEL AYE, FRANCK MARCHIS / WIKIMEDIA COMMONS · CC0';

// ------------------------------------------------------------------------------------------------ 2008 TC3, real
/**
 * 06 (round 31): "This isn't made up", on evidence only. A daytime dome still and a near-black reconstructed desert where
 * only a counter changed scored 6 and were the first skip point. Now: the search expedition's truck on the Nubian desert
 * track (NASA/SETI/Jenniskens), then the real Meteosat-8 infrared view of north-east Africa on the night (EUMETSAT). The
 * predicted point is ringed on "we knew exactly where", the 19 hours run out in a small super, and on "exploded" the real
 * hot spot appears inside the ring (the same frame, with the spot first retouched out and then restored). Then the flash
 * in Meteosat's visible channel, a few pixels wide, and the students' search line behind a fresh meteorite; the existing
 * tc3Fragment insert closes the shot.
 */
const TC3 = { truckEnd: 122, card: 173, ring: 330, hit: 556, hrv: 600, line: 655 };
const IRW = 1120, IRH = 630, SPOT = { x: 587, y: 401 };   // the hot spot in tc3_ir.jpg (crop of EUMETSAT's 1227×890 rendering)
const EUMETSAT = 'EUMETSAT · METEOSAT-8, 7 OCTOBER 2008';
export const ShotTC3Real: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const T = TC3;
  // the infrared view: fitted (×1.714), then a slow push that brings the spot up toward the centre
  const k = 1920 / IRW;
  const z = interpolate(f, [T.truckEnd - 10, T.ring, T.hrv + 10], [1.0, 1.28, 2.1], clamp);
  const sx0 = SPOT.x * k, sy0 = SPOT.y * k;                 // spot on screen at fit
  const pull = ramp(f, T.truckEnd, T.hrv);
  const sx = sx0 + (960 - sx0) * pull, sy = sy0 + (560 - sy0) * pull;   // where the spot sits on screen
  const imgStyle = (src: string, o: number): React.CSSProperties => ({ position: 'absolute', left: 0, top: 0, width: IRW * k, height: IRH * k, opacity: o, imageRendering: 'pixelated' });
  const irT = `translate(${sx - sx0 * z}px, ${sy - sy0 * z}px) scale(${z})`;
  const reveal = ramp(f, T.hit - 2, T.hit + 3);
  const bloom = f >= T.hit - 2 ? Math.exp(-(f - T.hit) / 12) * ramp(f, T.hit - 2, T.hit + 1) : 0;
  const ring = ramp(f, T.ring, T.ring + 14);
  const R = 76 + 30 * (1 - ring);
  // the counter: 19:00:00 on "we knew exactly where", 00:00:00 on "exploded"
  const left = Math.max(0, 19 * 3600 * (1 - interpolate(f, [T.ring + 10, T.hit], [0, 1], clamp)));
  const hh = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60), ss = Math.floor(left % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  const cnt = ramp(f, T.ring + 4, T.ring + 16) * (1 - ramp(f, T.hit + 40, T.hit + 52));
  const truckO = 1 - ramp(f, T.truckEnd - 10, T.truckEnd + 2);
  const hrvO = ramp(f, T.hrv - 6, T.hrv + 6);
  const lineO = ramp(f, T.line - 6, T.line + 4);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* 1: the infrared view of the night */}
      {f >= T.truckEnd - 12 && hrvO < 1 && <AbsoluteFill>
        <AbsoluteFill style={{ transform: irT, transformOrigin: '0 0' }}>
          <Img src={staticFile('assets/archive/use/r31/tc3_ir_clean.jpg')} style={imgStyle('', 1)} />
          <Img src={staticFile('assets/archive/use/r31/tc3_ir.jpg')} style={imgStyle('', reveal)} />
        </AbsoluteFill>
        {/* where we are: the border (22° N) and the Red Sea coast are in EUMETSAT's own rendering */}
        {!clean && ([['EGYPT', 190, 150], ['SUDAN', 330, 470], ['RED SEA', 1004, 150]] as const).map(([t, X, Y]) => {
          // round 32: SUDAN below the 2008 TC3 card (it sat under it), and no name pushed off the frame edge by the zoom
          const px = Math.min(1720, Math.max(170, sx - sx0 * z + X * k * z)), py = sy - sy0 * z + Y * k * z;
          return <div key={t} style={{ position: 'absolute', left: px, top: py, transform: 'translate(-50%, -50%)', fontFamily: OSW, fontSize: 40, letterSpacing: 10, color: 'rgba(241,237,228,0.88)', textShadow: '0 2px 10px rgba(0,0,0,0.9)', opacity: ramp(f, T.truckEnd, T.truckEnd + 16) * (1 - ramp(f, T.hit + 20, T.hit + 34)), whiteSpace: 'nowrap' }}>{t}</div>;
        })}
        {bloom > 0.01 && <div style={{ position: 'absolute', left: sx - 260, top: sy - 260, width: 520, height: 520, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,250,235,0.95) 0%, rgba(255,190,90,0.55) 18%, rgba(255,140,40,0.0) 60%)', opacity: bloom, mixBlendMode: 'screen' }} />}
        <Finish />
        {ring > 0 && <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
          <g opacity={ring} stroke={f >= T.hit ? '#ffb15a' : '#f1ede4'} strokeWidth={4} fill="none">
            <circle cx={sx} cy={sy} r={R} />
            {[[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy], i) => <line key={i} x1={sx + dx * (R - 18)} y1={sy + dy * (R - 18)} x2={sx + dx * (R + 26)} y2={sy + dy * (R + 26)} />)}
          </g>
        </svg>}
        {ring > 0 && !clean && <div style={{ position: 'absolute', left: sx + R + 34, top: sy - 52, opacity: ring, background: 'rgba(5,6,9,0.82)', padding: '8px 16px', whiteSpace: 'nowrap' }}>
          <div style={{ fontFamily: OSW, fontSize: 44, letterSpacing: 4, color: f >= T.hit ? AMBER : '#f1ede4', lineHeight: 1.05 }}>{f >= T.hit ? 'IT HIT. RIGHT THERE.' : 'PREDICTED: HERE'}</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: '#d5dae1', marginTop: 4 }}>{f >= T.hit ? '7 OCT 2008 · 02:46 UTC · NORTHERN SUDAN' : 'WORKED OUT 19 HOURS AHEAD'}</div>
        </div>}
        {cnt > 0.01 && <div style={{ position: 'absolute', right: 70, bottom: 150, opacity: cnt, background: 'rgba(5,6,9,0.85)', padding: '10px 20px', textAlign: 'right' }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 3, color: '#ffc27a' }}>THE WARNING</div>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 56, letterSpacing: 2, color: '#f1ede4', fontVariantNumeric: 'tabular-nums' }}>{pad(hh)}:{pad(mm)}:{pad(ss)}</div>
        </div>}
        <TagC kind="REAL IMAGE · INFRARED · THE NIGHT OF 6–7 OCTOBER 2008" credit={EUMETSAT} />
      </AbsoluteFill>}
      {/* 0: the expedition, on the desert track */}
      {truckO > 0 && <AbsoluteFill style={{ opacity: truckO }}>
        <Img src={staticFile('assets/archive/use/r31/tc3_truck.jpg')} style={{ position: 'absolute', width: 1920, height: 1080, objectFit: 'cover', objectPosition: '50% 60%', transform: `scale(${1.02 + 0.08 * (f / T.truckEnd)})`, transformOrigin: '45% 65%' }} />
        <Finish /><TagC kind="REAL PHOTO · NUBIAN DESERT, SUDAN, 2008" credit={C_JEN} />
      </AbsoluteFill>}
      {/* 2: the flash in the visible channel */}
      {hrvO > 0 && lineO < 1 && <AbsoluteFill style={{ opacity: hrvO * (1 - lineO), background: '#0b0b0b' }}>
        <Img src={staticFile('assets/archive/use/r31/tc3_hrv.jpg')} style={{ position: 'absolute', width: 1920, height: 1080, objectFit: 'cover', imageRendering: 'pixelated', transform: `scale(${1.25 + 0.35 * ramp(f, T.hrv - 6, T.line)})`, transformOrigin: '49% 43%' }} />
        <Finish /><TagC kind="REAL IMAGE · THE FLASH, SEEN FROM SPACE · METEOSAT-8" credit={EUMETSAT} />
      </AbsoluteFill>}
      {/* 3: the students' search line, behind a fresh meteorite */}
      {lineO > 0 && <AbsoluteFill style={{ opacity: lineO }}>
        <Img src={staticFile('assets/archive/use/r31/tc3_meteorite.jpg')} style={{ position: 'absolute', width: 1920, height: 1080, objectFit: 'cover', objectPosition: '50% 0%', transform: `scale(${1.0 + 0.05 * ramp(f, T.line, dur)})`, transformOrigin: '60% 0%' }} />
        <Finish /><TagC kind="REAL PHOTO · THE SEARCH LINE, DECEMBER 2008" credit={C_JEN} />
      </AbsoluteFill>}
    </AbsoluteFill>
  );
};
const C_JEN = 'NASA / SETI INSTITUTE / P. JENNISKENS';

// ------------------------------------------------------------------------------------------------ ATLAS, real
/**
 * 30 (round 31): "A system called Atlas sweeps the whole dark sky every night" on ATLAS's own discovery frames of 2024 YR4
 * (Río Hurtado, Chile, 27 December 2024; NASA, credit ATLAS), not a third Sun–Earth wedge (scored 6). The four exposures
 * arrive as a 2×2 contact sheet, the first grows to fill the frame and the four then blink in turn, the asteroid jumping
 * inside ATLAS's own green circle. On "days, or weeks, of warning": what that means for a rock like ours, and the catch.
 */
const ATL = { tile: [8, 26, 44, 62], grow: 112, grown: 140, say: 160 };
const ATLAS_CREDIT = 'ATLAS · UNIVERSITY OF HAWAIʻI / NASA';
export const ShotAtlasReal: React.FC<{ dur: number; say?: number }> = ({ dur, say = ATL.say }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const TW2 = 470, TH2 = 362, G = 20, L0 = (1920 - 2 * TW2 - G) / 2, T0 = 150;
  const g = ramp(f, ATL.grow, ATL.grown);
  // full frame: 650×500 at ×2, so the whole path (corner to corner) stays in view
  const FH = 1000, FW = (650 * 1000) / 500, FT = 12, FL = (1920 - FW) / 2;   // ×2: the first sighting clears the tag, the last the top edge
  const lerp = (a: number, b: number) => a + (b - a) * g;
  const blinkI = f < ATL.grown ? 0 : Math.floor((f - ATL.grown) / 9) % 4;
  const tileSrc = (i: number) => staticFile(`assets/archive/use/r31/atlas_yr4_${i}.png`);
  const push = 1 + 0.03 * ramp(f, ATL.grown, dur);
  return (
    <AbsoluteFill style={{ background: '#050608', overflow: 'hidden' }}>
      {[0, 1, 2, 3].map((i) => {
        const a = ramp(f, ATL.tile[i], ATL.tile[i] + 10);
        if (a <= 0) return null;
        const gx = L0 + (i % 2) * (TW2 + G), gy = T0 + Math.floor(i / 2) * (TH2 + G);
        if (i === 0) {
          const x = lerp(gx, FL), y = lerp(gy, FT), w = lerp(TW2, FW), h = lerp(TH2, FH);
          return (
            <div key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: h, opacity: a, overflow: 'hidden', boxShadow: `0 0 0 ${2 * (1 - g)}px rgba(231,211,176,0.6)`, transform: `scale(${push})`, transformOrigin: '50% 50%' }}>
              <Img src={tileSrc(blinkI)} style={{ width: '100%', height: '100%', imageRendering: g > 0.5 ? 'pixelated' : 'auto' }} />
            </div>
          );
        }
        return (
          <div key={i} style={{ position: 'absolute', left: gx, top: gy, width: TW2, height: TH2, opacity: a * (1 - g), boxShadow: '0 0 0 2px rgba(231,211,176,0.6)', overflow: 'hidden' }}>
            <Img src={tileSrc(i)} style={{ width: '100%', height: '100%' }} />
          </div>
        );
      })}
      {/* round 33: the asteroid inside ATLAS's small green circle was invisible at 540p (6): a big ring follows it, and its
          path so far is drawn through the earlier sightings */}
      {!clean && f >= ATL.grown && (() => {
        const P = [[53, 434], [84, 410], [472, 131], [576, 60]].map(([x, y]) => [960 + (FL + x * 2 - 960) * push, 540 + (FT + y * 2 - 540) * push]);
        const [rx, ry] = P[blinkI]; const o = ramp(f, ATL.grown, ATL.grown + 8);
        return <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: o }}>
          <polyline points={P.slice(0, blinkI + 1).map((p) => p.join(',')).join(' ')} fill="none" stroke="rgba(255,178,74,0.7)" strokeWidth={3} strokeDasharray="10 8" />
          {P.slice(0, blinkI).map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={10} fill="none" stroke="rgba(255,178,74,0.7)" strokeWidth={3} />)}
          <circle cx={rx} cy={ry} r={62} fill="none" stroke={AMBER} strokeWidth={6} style={{ filter: 'drop-shadow(0 0 6px rgba(0,0,0,0.9))' }} />
          <text x={rx + (rx > 1300 ? -80 : 80)} y={ry + (ry < 200 ? 90 : -40)} textAnchor={rx > 1300 ? 'end' : 'start'} fill="#fff" fontFamily={MONO} fontWeight={700} fontSize={34} letterSpacing={2} style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,0.85)', strokeWidth: 8 }}>2024 YR4</text>
        </svg>;
      })()}
      {/* the exposure numbers on the sheet, and the one blinking */}
      {!clean && g < 1 && [0, 1, 2, 3].map((i) => <div key={i} style={{ position: 'absolute', left: L0 + (i % 2) * (TW2 + G) + 12, top: T0 + Math.floor(i / 2) * (TH2 + G) + 10, fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2, color: '#f1ede4', background: 'rgba(5,6,9,0.8)', padding: '2px 8px', opacity: ramp(f, ATL.tile[i] + 4, ATL.tile[i] + 14) * (1 - g) }}>EXPOSURE {i + 1}</div>)}
      {!clean && f >= ATL.grown && <div style={{ position: 'absolute', right: 64, top: 60, fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: '#f1ede4', background: 'rgba(5,6,9,0.85)', padding: '6px 14px', opacity: ramp(f, ATL.grown, ATL.grown + 8) }}>EXPOSURE {blinkI + 1} / 4</div>}
      {/* header on the sheet */}
      {!clean && <div style={{ position: 'absolute', left: 0, right: 0, top: 52, textAlign: 'center', opacity: ramp(f, 4, 18) * (1 - g) }}>
        <div style={{ fontFamily: OSW, fontSize: 56, letterSpacing: 8, color: '#f1ede4', lineHeight: 1 }}>ATLAS</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: AMBER, marginTop: 8 }}>TELESCOPES IN HAWAIʻI, CHILE AND SOUTH AFRICA · THE WHOLE DARK SKY, EVERY NIGHT</div>
      </div>}
      {/* what "days, or weeks" means for a rock like ours, and the catch */}
      {!clean && f >= say && <div style={{ position: 'absolute', left: 70, top: 300, opacity: ramp(f, say, say + 10), background: 'rgba(5,6,9,0.86)', padding: '18px 26px' }}>
        <div style={{ fontFamily: OSW, fontSize: 92, letterSpacing: 3, color: '#f1ede4', lineHeight: 1 }}>≈ 1 WEEK</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 2, color: AMBER, marginTop: 10 }}>ATLAS'S WARNING FOR A ROCK LIKE OURS</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 2, color: '#d5dae1', marginTop: 8, opacity: ramp(f, say + 26, say + 36) }}>IF IT COMES OUT OF THE DARK, NOT THE SUN</div>
      </div>}
      <Finish />
      <TagC kind={f < ATL.grown ? 'REAL DATA · ATLAS DISCOVERS 2024 YR4 · CHILE, 27 DECEMBER 2024' : 'REAL DATA · 2024 YR4 MOVING BETWEEN EXPOSURES · ATLAS, CHILE'} credit={ATLAS_CREDIT} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------------------------------------ the relay, real places
/**
 * 18 (round 31): "All the scopes further west, still in darkness, take their turn" on three real night photographs of the
 * observatories that would take the next look (the third globe in 20 s scored 6.5): TÜBİTAK's 1.5 m telescope at Antalya
 * under the pole's star trails, then on La Palma the GOTO array and the TNG under the Milky Way. The odds (our story, so
 * labelled) step 39 → 81 → 96 → 99 % in one fixed corner, each step on a new site; a longitude ribbon shows the hand-off
 * running west, ahead of the dawn.
 */
type Obs = { src: string; place: string; scope: string; lon: number; credit: string; pos: string; from: number; odds: number; z: [number, number]; origin: string };
const OBS: Obs[] = [
  // round 33: Antalya (11° west of the discovery) was already in daylight 1½ hours after a dawn discovery; the hand-off
  // goes to La Palma, 59° west, still in full night
  { src: 'obs_goto.jpg', place: 'LA PALMA, CANARY ISLANDS', scope: 'GOTO TELESCOPE ARRAY', lon: -17.9, credit: 'BENJAMIN GODSON / WIKIMEDIA COMMONS · CC BY-SA 4.0', pos: '50% 60%', from: 0, odds: 81, z: [1.12, 1.02], origin: '50% 40%' },
  { src: 'obs_tng.jpg', place: 'LA PALMA, CANARY ISLANDS', scope: 'TELESCOPIO NAZIONALE GALILEO', lon: -17.9, credit: 'GIANNI0088 / WIKIMEDIA COMMONS · CC BY-SA 4.0', pos: '62% 50%', from: 120, odds: 96, z: [1.0, 1.08], origin: '80% 60%' },
];
export const ShotRelayReal: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const cur = OBS.reduce((a, o, i) => (f >= o.from ? i : a), 0);
  const stepAt = (i: number) => OBS[i].from + (i === 0 ? 30 : 14);
  const odds = f >= stepAt(1) + 70 ? 99 : f >= stepAt(1) ? 96 : f >= stepAt(0) ? 81 : 39;
  const pop = [stepAt(0), stepAt(1), stepAt(1) + 70].reduce((a, s) => Math.max(a, interpolate(f, [s, s + 5, s + 22], [0, 1, 0], clamp)), 0);
  // the longitude ribbon: discovery (41° E) to the city's longitude (8° W) and La Palma (18° W)
  const RX0 = 1240, RX1 = 1820, RY = 820, LON0 = 45, LON1 = -22; // round 32: up, clear of the photo tag
  const rx = (lon: number) => RX0 + ((LON0 - lon) / (LON0 - LON1)) * (RX1 - RX0);
  const marks = [{ lon: 41.2, t: 'FOUND', c: AMBER, at: -1 }, { lon: -17.9, t: 'LA PALMA', c: '#9fc0ff', at: 0 }];
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {OBS.map((o, i) => {
        const end = i < OBS.length - 1 ? OBS[i + 1].from : dur;
        if (f < o.from - 8 || f > end + 1) return null;
        const a = i === 0 ? 1 : ramp(f, o.from - 6, o.from + 2);
        const t = ramp(f, o.from, end);
        return (
          <AbsoluteFill key={o.src} style={{ opacity: a }}>
            <Img src={staticFile(`assets/archive/use/r31/${o.src}`)} style={{ position: 'absolute', width: 1920, height: 1080, objectFit: 'cover', objectPosition: o.pos, transform: `scale(${o.z[0] + (o.z[1] - o.z[0]) * t})`, transformOrigin: o.origin }} />
          </AbsoluteFill>
        );
      })}
      <Finish />
      {/* where: the site, top right (the corner clock has the top left) */}
      {!clean && <div key={cur} style={{ position: 'absolute', right: 70, top: 64, textAlign: 'right', opacity: ramp(f, OBS[cur].from + 2, OBS[cur].from + 10), background: 'rgba(5,6,9,0.8)', padding: '10px 18px' }}>
        <div style={{ fontFamily: OSW, fontSize: 52, letterSpacing: 5, color: '#f1ede4', lineHeight: 1 }}>{OBS[cur].place}</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 2, color: '#9fc0ff', marginTop: 6 }}>{OBS[cur].scope} · STILL DARK</div>
      </div>}
      {/* the odds: one corner, every step on a new site */}
      {!clean && <div style={{ position: 'absolute', right: 70, top: 236, textAlign: 'right', background: 'rgba(5,6,9,0.78)', padding: '12px 22px 14px' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: '#f1ede4' }}>CHANCE IT HITS</div>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 150, lineHeight: 1, color: '#ff6a52', transform: `scale(${1 + 0.08 * pop})`, transformOrigin: 'right center', fontVariantNumeric: 'tabular-nums' }}>{odds}%</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: '#c9ced6' }}>OUR STORY · FICTION</div>
      </div>}
      {/* the hand-off running west */}
      {!clean && <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={RX0 - 30} y={RY - 62} width={RX1 - RX0 + 60} height={112} fill="rgba(5,6,9,0.78)" />
        <line x1={RX0} y1={RY} x2={RX1} y2={RY} stroke="rgba(241,237,228,0.6)" strokeWidth={3} />
        <line x1={rx(41.2)} y1={RY} x2={rx(marks.reduce((a, m) => (f >= m.at ? m.lon : a), 41.2))} y2={RY} stroke={AMBER} strokeWidth={5} />
        {marks.map((m) => <g key={m.t} opacity={f >= m.at ? 1 : 0.35}>
          <circle cx={rx(m.lon)} cy={RY} r={9} fill={m.c} />
          <text x={rx(m.lon)} y={m.at < 0 ? RY + 36 : RY - 22} fill="#f1ede4" fontFamily={MONO} fontWeight={700} fontSize={22} letterSpacing={2} textAnchor="middle">{m.t}</text>
        </g>)}
        <text x={RX1 + 10} y={RY + 38} fill="#c9ced6" fontFamily={MONO} fontWeight={700} fontSize={20} letterSpacing={2} textAnchor="end">← WEST · AHEAD OF THE DAWN</text>
      </svg>}
      <TagC kind={`REAL PHOTO · ${OBS[cur].place.split(',')[0]}`} credit={OBS[cur].credit} />
    </AbsoluteFill>
  );
};
