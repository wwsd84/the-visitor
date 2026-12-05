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
const PULL0 = FLAG, PULL1 = DUR - 5;              // one short pull back, then a hold

/** the plate: 4096 x 2512 source px; at full view it is 1920 wide */
const PW = 4096, PH = 2512, S0 = 1920 / PW;
/** the four positions in source px (a lane with no star brighter than a mid-faint one within ~10 px; searched on the plate) */
const STEP: [number, number] = [30, -12];
const P0: [number, number] = [3046, 699];
const DOT = [0, 1, 2, 3].map((e) => [P0[0] + STEP[0] * e, P0[1] + STEP[1] * e] as [number, number]);
const MID: [number, number] = [P0[0] + STEP[0] * 1.5, P0[1] + STEP[1] * 1.5];
const STAMP = ['04:41:12', '04:44:12', '04:47:12', '04:50:12'];
const AMBER = '#ffb21e';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const Z_TIGHT = 3.75, Z_END = 2.4;

export const ShotConsoleBlink: React.FC<{ dur: number }> = () => {
  const f = useCurrentFrame();
  const blinking = f >= BLINK_START;
  const k = blinking ? Math.min(3, Math.floor((f - BLINK_START) / EXPF)) : 0;
  // camera: a slow eased push under the card, frozen through the blink, then one eased log-zoom pull back
  const push = ease(interpolate(f, [0, BLINK_START], [0, 1], clamp));
  const zT = 3.55 + (Z_TIGHT - 3.55) * push;
  const pull = ease(interpolate(f, [PULL0, PULL1], [0, 1], clamp));
  const z = Math.exp(Math.log(zT) + (Math.log(Z_END) - Math.log(zT)) * pull);
  const s = S0 * z;   // comp px per source px
  // tight: the lane's middle at frame centre; end: the flagged point just left of centre (label to its right)
  const ax = MID[0] + (DOT[3][0] - MID[0]) * pull, ay = MID[1] + (DOT[3][1] - MID[1]) * pull;
  const sx = 960 + (880 - 960) * pull, sy = 540 + (530 - 540) * pull;
  const tx = Math.min(0, Math.max(1920 - PW * s, sx - ax * s));
  const ty = Math.min(0, Math.max(1080 - PH * s, sy - ay * s));
  const scr = (p: [number, number]) => [tx + p[0] * s, ty + p[1] * s];
  const open = interpolate(f, [0, 22], [0, 1], clamp);
  const [dx, dy] = scr(DOT[k]);
  const box = interpolate(f, [SNAP, SNAP + 3], [190, 96], clamp);
  const hud: React.CSSProperties = { position: 'absolute', fontFamily: MONO, fontWeight: 600, letterSpacing: 2, color: '#f2f3f5' };
  // the point: a small soft disc about as bright as a mid-faint field star, no halo; it reads because it moves
  const r = 2.2 + 0.6 * (s / (S0 * Z_TIGHT));
  const tr = interpolate(f, [TRACK0, TRACK1], [0, 1], clamp);
  const pts = DOT.map((p) => scr(p));
  // the track line grows from the first position to the last
  const seg = tr * 3, si = Math.min(2, Math.floor(seg)), sf = seg - si;
  const tip = [pts[si][0] + (pts[si + 1][0] - pts[si][0]) * sf, pts[si][1] + (pts[si + 1][1] - pts[si][1]) * sf];
  const line = [...pts.slice(0, si + 1), tip].map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile('assets/ph/blink_plates/sky.webp')} style={{ position: 'absolute', left: tx, top: ty, width: PW * s, height: PH * s, maxWidth: 'none', opacity: open }} />
      {blinking && (
        <div style={{ position: 'absolute', left: dx - r * 1.6, top: dy - r * 1.6, width: r * 3.2, height: r * 3.2, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(232,236,245,0.95) 0%, rgba(232,236,245,0.85) 38%, rgba(220,228,245,0) 62%)' }} />
      )}
      {f >= TRACK0 && (
        <svg style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} viewBox="0 0 1920 1080">
          <polyline points={line} fill="none" stroke={AMBER} strokeWidth={4} strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.9))' }} />
          {pts.slice(0, 3).map(([x, y], i) => (tr * 3 >= i ? <circle key={i} cx={x} cy={y} r={12} fill="none" stroke={AMBER} strokeWidth={3.5} style={{ filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.9))' }} /> : null))}
        </svg>
      )}
      {f >= SNAP && <div style={{ position: 'absolute', left: dx - box / 2, top: dy - box / 2, width: box, height: box, border: `4px solid ${AMBER}`, boxShadow: '0 0 6px rgba(0,0,0,0.7), inset 0 0 6px rgba(0,0,0,0.5)' }} />}
      {f >= LABEL && (
        <div style={{ ...hud, left: dx + box / 2 + 16, top: dy - 58, fontSize: 40, textShadow: '0 0 6px #000, 0 2px 10px #000' }}>
          {'P21kR1x'.slice(0, Math.min(7, Math.floor((f - LABEL) * 1.8) + 1))}
        </div>
      )}
      {f >= FLAG && (Math.floor((f - FLAG) / 3) % 2 === 0 || f >= FLAG + 9) && (
        <div style={{ ...hud, left: dx + box / 2 + 16, top: dy - 6, fontSize: 40, background: AMBER, color: '#140c00', padding: '0 12px' }}>NEO?</div>
      )}
      {/* the readout: the exposure count, once through and then held */}
      {blinking && (
        <div style={{ ...hud, right: 70, bottom: 64, fontSize: 36, background: 'rgba(0,0,0,0.6)', padding: '8px 16px' }}>
          EXP {k + 1}/4 · {STAMP[k]} UT
        </div>
      )}
    </AbsoluteFill>
  );
};
