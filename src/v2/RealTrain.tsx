import React from 'react';
import { Img, staticFile } from 'remotion';

/**
 * A meteor's smoke train made of real smoke: the exhaust column of a rocket launch filmed from the Kennedy Space Center
 * causeway in 4K (NASA, public domain), keyed off its sky and graded as sunlit white smoke by scripts/r16_dust_key.py
 * (public/assets/ph/train/t_###.webp, gitignored). The column stands upright in the footage, newest smoke at the top;
 * here three time-offset copies are laid end to end along the meteor's path (the middle one reversed, so narrow meets
 * narrow and wide meets wide) and rotated onto it, newest at the head. The footage keeps playing, so the smoke boils
 * and spreads as a real train does. A mask along the path reveals it up to the head.
 */
const NT = 300;
const train = (k: number) => staticFile(`assets/ph/train/t_${String(Math.max(0, Math.min(NT - 1, Math.round(k)))).padStart(3, '0')}.webp`);

export const RealTrain: React.FC<{
  from: { x: number; y: number }; to: { x: number; y: number };
  /** how far along the path the head is, 0..1 */
  reveal: number;
  /** the image's width across the path in px (the smoke itself is about 60% of it) */
  thick: number;
  /** the footage frame to show */
  frame: number;
  feather?: number; filter?: string; opacity?: number;
}> = ({ from, to, reveal, thick, frame, feather = 0.04, filter, opacity = 1 }) => {
  if (reveal <= 0) return null;
  const L = Math.hypot(to.x - from.x, to.y - from.y), ang = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const N = 3, seg = L * 0.42, step = (L - seg) / (N - 1);
  const BOX = thick * 1.2;
  const X = reveal * L, F = feather * L;
  const mask = `linear-gradient(90deg, #000 0px, #000 ${Math.max(0, X - F)}px, rgba(0,0,0,0) ${X + 6}px)`;
  return (
    <div style={{ position: 'absolute', left: from.x, top: from.y - BOX / 2, width: L, height: BOX, transformOrigin: `0px ${BOX / 2}px`, transform: `rotate(${ang}deg)`,
      WebkitMaskImage: mask, maskImage: mask, filter, opacity }}>
      {Array.from({ length: N }, (_, k) => {
        const rev = k % 2 === 1; // the middle copy runs the other way
        const fade = `linear-gradient(90deg, ${k > 0 ? 'rgba(0,0,0,0) 0%, #000 30%' : '#000 0%'}, ${k < N - 1 ? '#000 70%, rgba(0,0,0,0) 100%' : '#000 100%'})`;
        return (
          <div key={k} style={{ position: 'absolute', left: k * step, top: 0, width: seg, height: BOX, WebkitMaskImage: fade, maskImage: fade }}>
            {/* the upright frame turned onto the path: its top (newest smoke) toward the head */}
            <Img src={train(frame + k * 30)} style={{ position: 'absolute', left: seg / 2 - thick / 2, top: BOX / 2 - seg / 2, width: thick, height: seg,
              transform: `rotate(${rev ? -90 : 90}deg) scaleX(${k === 1 ? -1 : 1})` }} />
          </div>
        );
      })}
    </div>
  );
};
