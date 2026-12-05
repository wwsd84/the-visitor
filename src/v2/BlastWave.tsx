import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';

/**
 * 31, round 23: no compositing. Five straight cuts of one real haboob (Phoenix, 5 July 2011, TheOkjoe, CC BY 3.0),
 * graded only, so it reads as the camera saw it:
 *
 *  - 0-75: the wall rolling over the desert, the low sun still under it (src 286 s, real time).
 *  - 75-150: under its face: the wall towers over the scrub, the last bright sky going (src 364.3-366.3 s, at two-thirds speed).
 *  - 150-196: looking straight up as the wall's edge rolls over the last of the sky.
 *  - 196-212: the hit: brush thrashing in the gust front, the camera knocked about.
 *  - 212-end: inside it, the murk, where only the lights of the street still show.
 */
export const BW_OURS = 196;
const CUT_A = 75, CUT1 = 150, CUT3 = BW_OURS + 16;
const real = (p: string, k: number, n: number) => staticFile(`assets/ph/haboob2/${p}_${String(Math.max(0, Math.min(n, Math.round(k)))).padStart(3, '0')}.jpg`);
const rt = (f: number) => Math.floor(f * 25 / 30); // real time: 25 fps source in a 30 fps comp
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const ShotBlastWave: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const dt = f - BW_OURS;
  // the hit: one hard jolt when the front reaches us (the footage carries its own shake after that)
  const jolt = dt < 0 ? 0 : Math.exp(-dt / 5) * 30;
  const ox = jolt * Math.sin(f * 2.3) + (dt >= 0 && dt < 2 ? -24 : 0), oy = jolt * 0.7 * Math.sin(f * 3.1 + 1);
  const smear = dt >= 0 && dt < 6 ? 3 * Math.exp(-dt / 2) : 0;
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  // the light goes as the wall takes the sun: each cut a little darker and browner than the last
  const grade = (sep: number, br: number, ct = 1.08) => `sepia(${sep}) saturate(0.85) brightness(${br}) contrast(${ct})`;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${ox}px, ${oy}px)`, filter: smear > 0.2 ? `blur(${smear}px)` : undefined }}>
        {f < CUT_A && <Img src={real('a', rt(f), 64)} style={{ ...full, filter: grade(0.25, 0.95, 1.1), transform: `scale(${1.04 + 0.05 * f / CUT_A})` }} />}
        {f >= CUT_A && f < CUT1 && <Img src={real('b', 8 + (f - CUT_A) * 50 / (CUT1 - CUT_A), 64)} style={{ ...full, filter: grade(0.35, lerp(0.92, 0.82, (f - CUT_A) / (CUT1 - CUT_A))), transform: `scale(${1.04 + 0.04 * (f - CUT_A) / (CUT1 - CUT_A)})` }} />}
        {f >= CUT1 && f < BW_OURS && <Img src={real('u', 6 + (f - CUT1) * 40 / (BW_OURS - CUT1), 46)} style={{ ...full, filter: grade(0.5, 0.84, 1.12), transform: `scale(${1.06 + 0.12 * sstep(CUT1, BW_OURS, f)})` }} />}
        {f >= BW_OURS && f < CUT3 && <Img src={real('k', f - BW_OURS, 18)} style={{ ...full, filter: grade(0.5, 0.8, 1.15), transform: 'scale(1.1)' }} />}
        {f >= CUT3 && <Img src={real('m', f - CUT3, 19)} style={{ ...full, filter: grade(0.55, lerp(0.78, 0.6, sstep(CUT3, dur, f)), 1.1), transform: `scale(${1.08 + 0.03 * sstep(CUT3, dur, f)})` }} />}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.42 + 0.12 * sstep(0, dur, f)) }} />
    </AbsoluteFill>
  );
};
