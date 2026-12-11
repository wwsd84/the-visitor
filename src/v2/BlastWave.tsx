import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { MONO, vignette } from '../ui/DocOverlay';

/**
 * 31 "shockwave", round 27: real archive only. "The shock wave reaches the city a couple of minutes later. Windows break
 * for tens of kilometres."
 *
 * Христофор Балько, "Взрыв метеорита в челябинске" (Kalachevo, Chelyabinsk, 15 February 2013), Wikimedia Commons,
 * CC BY 3.0; 640x352 source, frames extracted at 30 fps, lightly denoised and enlarged (public/assets/ph/kal):
 *  A (0 .. CUT): the camera tilts down from the trail, still hanging in the sky, past a pole onto the village roofs
 *    (source 114.0 s on).
 *  B (CUT .. end): the quiet street, minutes after the flash; the boom arrives (source 165.67 s, the first loud sample)
 *    exactly on BW_OURS, where the film's mix puts its boom; the camera jolts. Held on the frame before anyone walks
 *    into view (people appear from ~166.5 s).
 * Labelled ARCHIVE; the clock and the dramatization tag step aside (SixHours ARCHIVE_IN_SHOTS).
 */
export const BW_OURS = 196;
const CUT = 110;
const B0 = Math.round((165.67 - 162.8) * 30);     // b_ index of the boom: 86 -> local 196
const B_LAST = 106;                                // ~166.33 s: hold here
const pad3 = (n: number) => String(n).padStart(3, '0');
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const ShotBlastWave: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const A = f < CUT;
  const k = A ? Math.min(110, f) : Math.max(0, Math.min(B_LAST, B0 + (f - BW_OURS)));
  const src = staticFile(`assets/ph/kal/${A ? 'a' : 'b'}_${pad3(k)}.jpg`);
  // a slow push on the street while it waits; frozen at the hold
  const push = A ? 1.02 : 1.02 + 0.05 * interpolate(f, [CUT, dur], [0, 1], clamp);
  const lab = interpolate(f, [6, 14], [0, 1], clamp);
  const line2 = A ? 'STAND-IN · REAL FOOTAGE, 2013: THE TRAIL, MINUTES AFTER' : f < BW_OURS ? 'STAND-IN · REAL FOOTAGE, 2013: THE STREET, MINUTES LATER' : 'STAND-IN · REAL FOOTAGE, 2013: THE SHOCK WAVE ARRIVES';
  const hit = f >= BW_OURS && f < BW_OURS + 8 ? 1 - (f - BW_OURS) / 8 : 0;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={src} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${push})`, transformOrigin: '50% 45%', filter: `contrast(1.06) saturate(0.92) brightness(${1 + 0.25 * hit})` }} />
      <AbsoluteFill style={{ background: vignette(0.36) }} />
      <div style={{ position: 'absolute', right: 56, bottom: 52, opacity: lab, background: 'rgba(8,8,10,0.82)', padding: '12px 20px 14px', borderLeft: '4px solid #e8b04a' }}>
        {/* round 32: one tag vocabulary (REAL FOOTAGE + a credit line), not ARCHIVE stacked over REAL FOOTAGE */}
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 40, letterSpacing: 2, color: '#ffd77a' }}>{line2}</div>
        <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 28, letterSpacing: 2, color: '#f4f2ec', marginTop: 6 }}>KALACHEVO, NEAR CHELYABINSK, 2013 · KH. BALKO / WIKIMEDIA COMMONS · CC BY 3.0</div>
      </div>
    </AbsoluteFill>
  );
};
