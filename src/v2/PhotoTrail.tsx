import React from 'react';
import { Img, staticFile } from 'remotion';

/**
 * The real Chelyabinsk smoke trail (Nikita Plekhanov's photograph, CC BY-SA 3.0, matted out of its sky by
 * scripts/trail_matte.py) laid along a meteor's path on screen, in place of particle smoke (which read as a chain of soft
 * beads). The photo's trail axis runs from its tail (TAIL) to its head (HEAD) in matte pixels; it is rotated level,
 * scaled to the on-screen path, squashed across the path (a young trail is thin, then spreads), and rotated onto the
 * path. A mask along the axis reveals it up to the meteor's head.
 */
const TAIL = { x: 0, y: 240 }, HEAD = { x: 2357, y: 644 }; // in the 2375 x 670 matte
const TW = 2375, TH = 670;
const L0 = Math.hypot(HEAD.x - TAIL.x, HEAD.y - TAIL.y);
const A0 = (Math.atan2(HEAD.y - TAIL.y, HEAD.x - TAIL.x) * 180) / Math.PI;
const BOX_H = 1400; // container height (the trail's axis runs along its middle)

export const PhotoTrail: React.FC<{
  /** screen points (1920 x 1080 frame) where the path starts (the trail's tail) and ends (its head) */
  from: { x: number; y: number }; to: { x: number; y: number };
  /** how far along the path the head is, 0..1 */
  reveal: number;
  /** thickness across the path, relative to the photo's proportions */
  across: number;
  opacity?: number; day?: boolean;
}> = ({ from, to, reveal, across, opacity = 1, day = false }) => {
  if (reveal <= 0) return null;
  const Ls = Math.hypot(to.x - from.x, to.y - from.y), As = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const s = Ls / L0;
  const X = reveal * L0, F = 0.06 * L0; // reveal edge and its feather, in the container's own units
  const mask = `linear-gradient(90deg, #000 0px, #000 ${X - F}px, rgba(0,0,0,0) ${X + 10}px)`;
  return (
    <div style={{
      position: 'absolute', left: from.x, top: from.y - BOX_H / 2, width: L0 * 1.05, height: BOX_H, opacity,
      transformOrigin: `0px ${BOX_H / 2}px`, transform: `rotate(${As}deg) scale(${s}, ${s * across})`,
      WebkitMaskImage: mask, maskImage: mask, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
    }}>
      <Img src={staticFile(`assets/archive/use/chelyabinsk_trail_${day ? 'day' : 'matte'}.png`)} style={{
        position: 'absolute', left: -TAIL.x, top: BOX_H / 2 - TAIL.y, width: TW, height: TH,
        transformOrigin: `${TAIL.x}px ${TAIL.y}px`, transform: `rotate(${-A0}deg)`,
      }} />
    </div>
  );
};
