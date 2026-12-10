/**
 * Shot 16 "controlRoom2".
 * Round 25 (motion review of round 24: 6/10, plate and cards praised, the detection beat built badly). One real star
 * field throughout (the Rubin image of the Trifid field, graded once by scripts/r24_sky_plate.py, never crossfaded).
 * A tight crop holds while the clock and the chapter card play; there is no point at all until the card has cleared.
 * Then a faint point (no halo, about a mid-faint field star) steps across four positions over identical pixels while
 * the readout counts EXP 1/4 .. 4/4 once and holds. The track is drawn through the four positions, the box snaps onto
 * the last one, P21kR1x types out and NEO? flags, and only then the camera makes one short continuous pull back on the
 * same image (3.75x to 2.4x) and holds with the flagged point near the centre.
 */
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import * as TL from './timeline';
import { MONO } from '../ui/DocOverlay';

const SHOT = TL.SHOTS.find((x) => x.id === 'controlRoom2');
const CARD = TL.CARDS.find((c) => c.type === 'chapter' && SHOT && c.from >= SHOT.from && c.from < SHOT.from + SHOT.dur);
const DUR = SHOT ? SHOT.dur : 150;
/** the card's fade ends exactly at its `to`: the point appears on that frame, not before */
export const BLINK_START = CARD && SHOT ? CARD.to - SHOT.from : 100;
const EXPF = 6;                                   // frames per exposure, EXP 1..4 once each, then hold on 4/4
const LAST = BLINK_START + 3 * EXPF;              // EXP 4/4 starts
const TRACK0 = LAST + 2, TRACK1 = LAST + 5;       // the track draws through the four positions
const SNAP = LAST + 4;                            // box snaps onto the last position
const LABEL = SNAP + 2, FLAG = LABEL + 5;         // label fully typed by LABEL+4

/** the plate: 4096 x 2512 source px; at full view it is 1920 wide */
const PW = 4096, PH = 2512, S0 = 1920 / PW;
/** the four positions in source px (a lane with no star brighter than a mid-faint one within ~10 px; searched on the plate) */
const STEP: [number, number] = [30, -12];
const P0: [number, number] = [3046, 699];
const DOT = [0, 1, 2, 3].map((e) => [P0[0] + STEP[0] * e, P0[1] + STEP[1] * e] as [number, number]);
const MID: [number, number] = [P0[0] + STEP[0] * 1.5, P0[1] + STEP[1] * 1.5];
// playbook recut: the same exposures, at the same times, as the cold open's field (04:52 = flagged); local, not UT
const STAMP = ['04:42:12', '04:45:28', '04:48:44', '04:52:00'];
const AMBER = '#ffb21e';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const Z_TIGHT = 3.75;

/** Round 26: the loupe. The colour field holds (no pull back); the moment the card clears, a magnified survey view (the
 * same plate as a monochrome negative, 3x the field's zoom, its real pixels shown square) slides in at the right, and the
 * point steps across it in jumps of ~170 px, impossible to miss; a box on the colour field marks where the loupe looks. */
const LZ = 2.4, LS = 560, LX = 1250, LY = 230;
export const ShotConsoleBlink: React.FC<{ dur: number }> = () => {
  const f = useCurrentFrame();
  const blinking = f >= BLINK_START;
  const k = blinking ? Math.min(3, Math.floor((f - BLINK_START) / EXPF)) : 0;
  const push = ease(interpolate(f, [0, BLINK_START], [0, 1], clamp));
  const z = 3.55 + (Z_TIGHT - 3.55) * push + 0.22 * ease(interpolate(f, [BLINK_START, DUR], [0, 1], clamp));
  const s = S0 * z;
  // the lane sits left of centre so the loupe has the right
  const tx = Math.min(0, Math.max(1920 - PW * s, 640 - MID[0] * s));
  const ty = Math.min(0, Math.max(1080 - PH * s, 560 - MID[1] * s));
  const scr = (p: [number, number]) => [tx + p[0] * s, ty + p[1] * s];
  const open = interpolate(f, [0, 22], [0, 1], clamp);
  const hud: React.CSSProperties = { position: 'absolute', fontFamily: MONO, fontWeight: 600, letterSpacing: 2, color: '#f2f3f5' };
  // the loupe
  const lin = ease(interpolate(f, [BLINK_START, BLINK_START + 6], [0, 1], clamp));
  const cin = ease(interpolate(f, [FLAG, DUR], [0, 1], clamp));
  const zi = s * LZ * (1 + 0.12 * cin);   // a gentle close-in: all four positions stay inside the panel
  const LC: [number, number] = MID;
  const lpos = (p: [number, number]) => [LS / 2 + (p[0] - LC[0]) * zi, LS / 2 + (p[1] - LC[1]) * zi];
  const [ldx, ldy] = lpos(DOT[k]);
  const tr = interpolate(f, [TRACK0, TRACK1], [0, 1], clamp);
  const lp = DOT.map(lpos);
  const seg = tr * 3, si = Math.min(2, Math.floor(seg)), sf = seg - si;
  const tip = [lp[si][0] + (lp[si + 1][0] - lp[si][0]) * sf, lp[si][1] + (lp[si + 1][1] - lp[si][1]) * sf];
  const line = [...lp.slice(0, si + 1), tip].map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');
  // the region the loupe shows, on the colour field
  const [mx, my] = scr(MID);
  const rw = LS / LZ;
  const snap = interpolate(f, [SNAP, SNAP + 3], [1.25, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile('assets/ph/blink_plates/sky.webp')} style={{ position: 'absolute', left: tx, top: ty, width: PW * s, height: PH * s, maxWidth: 'none', opacity: open, filter: `brightness(${1 - 0.25 * lin})` }} />
      {lin > 0 && (
        <svg style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, opacity: lin }} viewBox="0 0 1920 1080">
          <rect x={mx - rw / 2} y={my - rw / 2} width={rw} height={rw} fill="none" stroke={AMBER} strokeWidth={3} />
          <line x1={mx + rw / 2} y1={my - rw / 2} x2={LX} y2={LY} stroke={AMBER} strokeWidth={2} strokeOpacity={0.7} />
          <line x1={mx + rw / 2} y1={my + rw / 2} x2={LX} y2={LY + LS} stroke={AMBER} strokeWidth={2} strokeOpacity={0.7} />
        </svg>
      )}
      {lin > 0 && (
        <div style={{ position: 'absolute', left: LX + (1 - lin) * 120, top: LY, width: LS, height: LS, overflow: 'hidden', opacity: lin, border: `3px solid ${AMBER}`, background: '#ddd', boxShadow: '0 12px 50px rgba(0,0,0,0.8)' }}>
          <Img src={staticFile('assets/ph/blink_plates/sky.webp')} style={{ position: 'absolute', left: LS / 2 - LC[0] * zi, top: LS / 2 - LC[1] * zi, width: PW * zi, height: PH * zi, maxWidth: 'none', imageRendering: 'pixelated', filter: 'grayscale(1) invert(1) contrast(1.35) brightness(0.97)' }} />
          {blinking && <div style={{ position: 'absolute', left: ldx - 8, top: ldy - 7, width: 16, height: 14, borderRadius: '50%', filter: 'blur(0.6px)', background: 'radial-gradient(circle, rgba(8,8,8,1) 0%, rgba(15,15,15,0.9) 50%, rgba(0,0,0,0) 80%)' }} />}
          {blinking && f < TRACK0 && (() => { const ph = (f - BLINK_START) % EXPF; const rr = 14 + ph * 7; return <div style={{ position: 'absolute', left: ldx - rr, top: ldy - rr, width: rr * 2, height: rr * 2, borderRadius: '50%', border: '3px solid #d27a00', opacity: 1 - ph / EXPF }} />; })()}
          {f >= TRACK0 && (
            <svg style={{ position: 'absolute', left: 0, top: 0, width: LS, height: LS }} viewBox={`0 0 ${LS} ${LS}`}>
              <polyline points={line} fill="none" stroke="#d27a00" strokeWidth={4} strokeLinecap="round" />
              {lp.map(([x, y], i) => (tr * 3 >= i - 0.01 ? <circle key={i} cx={x} cy={y} r={i === 3 ? 26 * snap : 16} fill="none" stroke="#d27a00" strokeWidth={i === 3 ? 5 : 3} /> : null))}
            </svg>
          )}
          <div style={{ ...hud, left: 0, top: 0, right: 0, fontSize: 30, background: 'rgba(0,0,0,0.78)', padding: '8px 14px' }}>
            {blinking ? `EXP ${k + 1}/4 · ${STAMP[k]} LOCAL` : 'SURVEY · DIFFERENCE VIEW'}
          </div>
        </div>
      )}
      {f >= LABEL && (
        <div style={{ position: 'absolute', left: LX, top: LY + LS + 18, display: 'flex', flexWrap: 'wrap', width: LS, gap: '6px 16px', alignItems: 'center' }}>
          <div style={{ ...hud, position: 'relative', fontSize: 44, textShadow: '0 0 6px #000, 0 2px 10px #000' }}>{'P21kR1x'.slice(0, Math.min(7, Math.floor((f - LABEL) * 1.8) + 1))}</div>
          {f >= FLAG && (Math.floor((f - FLAG) / 3) % 2 === 0 || f >= FLAG + 9) && <div style={{ ...hud, position: 'relative', fontSize: 44, background: AMBER, color: '#140c00', padding: '0 12px' }}>NEO?</div>}
          {f >= FLAG + 4 && <div style={{ ...hud, position: 'relative', whiteSpace: 'nowrap', flexBasis: '100%', fontSize: 30, color: '#cfd3da', textShadow: '0 0 6px #000' }}>MOVING · NOT IN CATALOGUE</div>}
        </div>
      )}
    </AbsoluteFill>
  );
};
