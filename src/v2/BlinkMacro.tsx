/**
 * Shot 16 "controlRoom2".
 * Round 24 (motion review of round 23: 5/10 — the four exposures were not registered so the whole field flickered,
 * the room and two title beats came first, the card ghosted through the cut, a scan streak read as an artefact, the
 * box came up empty). Rebuilt with no room at all: the whole shot is ONE real star field, positive (the Rubin image of
 * the Trifid and Lagoon field, graded by scripts/r24_sky_plate.py), so the clock slam and the chapter card read over
 * black sky. A tight crop on a dark lane holds while the card plays and fades. Only once it is gone does anything
 * change: the "exposures" are the same pixels, only the bright point steps across four positions and the readout
 * counts EXP n/4. The box snaps onto the point, its track and P21kR1x / NEO? follow, then the camera pulls back to the
 * whole plate: the point is one speck in the Milky Way, still boxed.
 */
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import * as TL from './timeline';
import { MONO } from '../ui/DocOverlay';

const SHOT = TL.SHOTS.find((x) => x.id === 'controlRoom2');
const CARD = TL.CARDS.find((c) => c.type === 'chapter' && SHOT && c.from >= SHOT.from && c.from < SHOT.from + SHOT.dur);
const CARD_END = CARD && SHOT ? CARD.to - SHOT.from : 100;
export const BLINK_START = CARD_END + 2;      // nothing changes until the card has gone
const EXPF = 5;                               // frames per exposure (6 Hz)
const SNAP = BLINK_START + 4 * EXPF;          // after one full cycle
const TRACK = SNAP + 2, LABEL = SNAP + 4, FLAG = SNAP + 8;
const PULL0 = SNAP + 10, PULL1 = SHOT ? SHOT.dur - 1 : 149;

/** the plate: 4096 x 2512 source px; at full view it is 1920 wide */
const PW = 4096, PH = 2512, S0 = 1920 / PW;
/** the point's four positions in source px (no bright star within ~16 px; chosen by a search over the plate) */
const STEP: [number, number] = [20, -8];
const P0: [number, number] = [3045, 595];   // a clear lane in the dark field above the Trifid
const DOT = [0, 1, 2, 3].map((e) => [P0[0] + STEP[0] * e, P0[1] + STEP[1] * e] as [number, number]);
const MID: [number, number] = [P0[0] + STEP[0] * 1.5, P0[1] + STEP[1] * 1.5];
const STAMP = ['04:41:12', '04:44:12', '04:47:12', '04:50:12'];
const AMBER = '#ffb21e';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);

export const ShotConsoleBlink: React.FC<{ dur: number }> = () => {
  const f = useCurrentFrame();
  const blinking = f >= BLINK_START;
  const k = blinking ? Math.floor((f - BLINK_START) / EXPF) % 4 : 0;
  // camera: a tight crop on the lane (3.6x) with a slow push, then a pull back to the whole plate
  const pull = ease(interpolate(f, [PULL0, PULL1], [0, 1], clamp));
  const zTight = interpolate(f, [0, PULL0], [3.6, 3.75], clamp);
  // the pull is eased in log-zoom so it reads as one smooth dolly out
  const z = Math.exp(Math.log(zTight) * (1 - pull));
  const s = S0 * z;   // comp px per source px
  // the lane's middle sits just left of centre (room for the labels); the full plate is centred
  const tightX = 1060 - MID[0] * s, tightY = 520 - MID[1] * s;
  const fullX = 0, fullY = (1080 - PH * S0) / 2;
  // the plate always covers the frame
  const tx = Math.min(0, Math.max(1920 - PW * s, tightX + (fullX - tightX) * pull));
  const ty = Math.min(0, Math.max(1080 - PH * s, tightY + (fullY - tightY) * pull));
  const scr = (p: [number, number]) => [tx + p[0] * s, ty + p[1] * s];
  // the sky opens up from black under the clock slam
  const open = interpolate(f, [0, 22], [0, 1], clamp);
  const [dx, dy] = scr(DOT[k]);
  const box = interpolate(f, [SNAP, SNAP + 3], [70, 34], clamp);
  const hud: React.CSSProperties = { position: 'absolute', fontFamily: MONO, fontWeight: 600, letterSpacing: 2, color: '#f2f3f5' };
  // the point: brighter than anything near it, a touch larger than the field stars, with a little glow
  const core = Math.max(2.4, 3.2 * s), glow = Math.max(6, 9 * s);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* positioned and sized directly (a transformed 4096 px layer gets clipped by the rasteriser) */}
      <Img src={staticFile('assets/ph/blink_plates/sky.webp')} style={{ position: 'absolute', left: tx, top: ty, width: PW * s, height: PH * s, maxWidth: 'none', opacity: open }} />
      {/* the moving point, drawn in screen space at its plate position (identical plate pixels underneath) */}
      <div style={{ position: 'absolute', left: dx - glow, top: dy - glow, width: glow * 2, height: glow * 2, borderRadius: '50%', opacity: open,
        background: `radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(255,255,255,1) ${(100 * core / glow / 2).toFixed(1)}%, rgba(225,235,255,0.45) ${(100 * core / glow).toFixed(1)}%, rgba(200,215,255,0) 100%)` }} />
      {f >= TRACK && (
        <svg style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} viewBox="0 0 1920 1080">
          <polyline points={DOT.map((p) => scr(p).map((v) => v.toFixed(1)).join(',')).join(' ')} fill="none" stroke={AMBER} strokeWidth={2.5} strokeDasharray="6 6" opacity={0.9 * (1 - 0.6 * pull)} />
          {DOT.map((p, i) => { if (i === k) return null; const [x, y] = scr(p); return <circle key={i} cx={x} cy={y} r={9} fill="none" stroke={AMBER} strokeWidth={2.5} opacity={0.8 * (1 - pull)} />; })}
        </svg>
      )}
      {f >= SNAP && <div style={{ position: 'absolute', left: dx - box / 2, top: dy - box / 2, width: box, height: box, border: `3px solid ${AMBER}`, boxShadow: '0 0 6px rgba(0,0,0,0.6)' }} />}
      {f >= LABEL && (
        <div style={{ ...hud, left: dx + 30, top: dy - 52, fontSize: 36, textShadow: '0 0 6px #000, 0 2px 10px #000' }}>
          {'P21kR1x'.slice(0, Math.min(7, Math.floor((f - LABEL) * 1.8) + 1))}
        </div>
      )}
      {f >= FLAG && (Math.floor((f - FLAG) / 3) % 2 === 0 || f >= FLAG + 9) && (
        <div style={{ ...hud, left: dx + 30, top: dy - 6, fontSize: 36, background: AMBER, color: '#140c00', padding: '0 10px' }}>NEO?</div>
      )}
      {/* the readout: the only thing that marks the exposure switch */}
      {blinking && (
        <div style={{ ...hud, right: 70, bottom: 64, textAlign: 'right', lineHeight: 1.25, background: 'rgba(0,0,0,0.55)', padding: '8px 14px' }}>
          <div style={{ fontSize: 36 }}>EXP {k + 1}/4 · {STAMP[k]} UT</div>
          <div style={{ fontSize: 32, color: '#c9ccd3' }}>FIELD R-2207</div>
        </div>
      )}
    </AbsoluteFill>
  );
};
