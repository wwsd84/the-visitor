/**
 * Shot 16 "controlRoom2".
 * Round 23 (cold review, round 22: 6/10 — "the card carries across the cut; the simulated monitor reads as a phone
 * photo of a screen, not data; two dots in the box"): the chapter card now plays out entirely over the control room;
 * on the first frame after it, a hard cut to the data itself, full frame and sharp. Four exposures of a real Rubin
 * star field, as negatives (scripts/r23_blink_plates.py), blink at 5 Hz, each one scanning in as it loads. One faint
 * object steps along a clear lane. After one full cycle a box snaps onto it (nothing else inside the box), its four
 * positions are marked and joined, and the designation and NEO? flag come up.
 */
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import * as TL from './timeline';
import { ShotConsoleNight } from './RealRoom';
import { MONO } from '../ui/DocOverlay';

const SHOT = TL.SHOTS.find((x) => x.id === 'controlRoom2');
const CARD = TL.CARDS.find((c) => c.type === 'chapter' && SHOT && c.from >= SHOT.from && c.from < SHOT.from + SHOT.dur);
const CARD_END = CARD && SHOT ? CARD.to - SHOT.from : 100;
/** the hard cut: the first frames after the chapter card has gone */
export const BLINK_CUT = CARD_END + 4;
const EXPF = 6;                       // frames per exposure: 5 Hz
const SNAP = BLINK_CUT + 4 * EXPF;    // after one full cycle
const MARKS = SNAP + 3, LABEL = SNAP + 6, FLAG = SNAP + 11;
/** the object in each exposure, composition px (scripts/r23_blink_plates.py prints these) */
const DOT: [number, number][] = [[1156, 708], [1186, 696], [1216, 684], [1246, 672]];
const STAMP = ['04:41:12', '04:44:12', '04:47:12', '04:50:12'];
const AMBER = '#ffb21e';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const plate = (k: number) => staticFile(`assets/ph/blink_plates/e_${k}.webp`);

export const ShotConsoleBlink: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  if (f < BLINK_CUT) {
    // the room, lifted a little so the opening frame has a subject: the one lit monitor in the dark
    return <AbsoluteFill style={{ filter: 'brightness(1.3) contrast(1.05)' }}><ShotConsoleNight dur={dur} /></AbsoluteFill>;
  }
  const t = f - BLINK_CUT;
  const k = Math.floor(t / EXPF) % 4;
  const prev = (k + 3) % 4;
  const inExp = t % EXPF;
  // each exposure scans in top to bottom over two frames; the very first one loads onto black
  const scan = t < 4 ? (t + 1) / 4 : Math.min(1, (inExp + 1) / 2);
  const under = t < 4 ? null : plate(prev);
  const flick = inExp === 0 && t >= 4 ? 0.965 : 1;
  // a slow push during the first cycle, then a punch in on the object once the box has snapped onto it
  const ease = (x: number) => x * x * (3 - 2 * x);
  const pin = ease(interpolate(f, [SNAP + 1, SNAP + 13], [0, 1], clamp));
  const zs = interpolate(t, [0, SNAP - BLINK_CUT], [1.0, 1.06], clamp) * (1 + 1.2 * pin);
  const M = [1201, 690];   // the middle of its track
  const tgt = [M[0] + (1010 - M[0]) * pin, M[1] + (600 - M[1]) * pin];
  const tx = tgt[0] - M[0] * zs, ty = tgt[1] - M[1] * zs;
  const [dx, dy] = DOT[k];
  const box = interpolate(f, [SNAP, SNAP + 3], [64, 28], clamp);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  const hud: React.CSSProperties = { position: 'absolute', fontFamily: MONO, fontWeight: 600, color: '#1d1f24', letterSpacing: 2 };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <div style={{ ...full, transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${zs.toFixed(4)})`, transformOrigin: '0 0', filter: `brightness(${flick})` }}>
        {under && <Img src={under} style={full} />}
        <Img src={plate(k)} style={{ ...full, clipPath: `inset(0 0 ${((1 - scan) * 100).toFixed(2)}% 0)` }} />
        {/* the refresh edge of the scan */}
        {scan < 1 && <div style={{ position: 'absolute', left: 0, width: 1920, top: scan * 1080 - 3, height: 6, background: 'rgba(255,255,255,0.7)', filter: 'blur(2px)' }} />}
        {f >= MARKS && (
          <svg style={full} viewBox="0 0 1920 1080">
            {/* its four positions, joined: the track it is making across the fixed stars */}
            <polyline points={DOT.map((p) => p.join(',')).join(' ')} fill="none" stroke={AMBER} strokeWidth={2} strokeDasharray="5 5" opacity={0.9} />
            {DOT.map((p, i) => i !== k && <circle key={i} cx={p[0]} cy={p[1]} r={8} fill="none" stroke={AMBER} strokeWidth={2} opacity={0.8} />)}
          </svg>
        )}
        {f >= SNAP && (
          <div style={{ position: 'absolute', left: dx - box / 2, top: dy - box / 2, width: box, height: box, border: `2.5px solid ${AMBER}`, boxShadow: '0 0 0 1px rgba(0,0,0,0.35)' }} />
        )}
        {f >= LABEL && (
          <div style={{ ...hud, left: DOT[3][0] + 22, top: DOT[3][1] - 30, fontSize: 22, background: 'rgba(240,240,242,0.85)', padding: '0 5px', letterSpacing: 1 }}>
            {'P21kR1x'.slice(0, Math.min(7, Math.floor((f - LABEL) * 1.6) + 1))}
          </div>
        )}
        {f >= FLAG && (Math.floor((f - FLAG) / 4) % 2 === 0 || f >= FLAG + 12) && (
          <div style={{ ...hud, left: DOT[3][0] + 22, top: DOT[3][1] + 2, fontSize: 22, background: AMBER, color: '#140c00', padding: '0 6px', letterSpacing: 1 }}>NEO?</div>
        )}
      </div>
      {/* readouts, fixed to the frame (inside it, clear of the corner clock) */}
      {t >= 3 && <div style={{ ...hud, right: 70, top: 60, fontSize: 30, textAlign: 'right', lineHeight: 1.3, background: 'rgba(236,236,238,0.8)', padding: '6px 12px' }}>
        <div>EXP {k + 1}/4 · {STAMP[k]} UT</div>
        <div style={{ fontSize: 24, color: '#4a4d55' }}>FIELD R-2207 · NEGATIVE</div>
      </div>}
    </AbsoluteFill>
  );
};
