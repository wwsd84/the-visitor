import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';

/**
 * 26: the city before dawn ("The corridor ends near a city of a million people."). Round 24: the whole shot is one real
 * time-lapse as filmed, no cut and no inserts (the alert is shot 27's).
 *
 * The backs of terraced houses in Brussels ("Sunset on Avenue Marie-José, Woluwe-Saint-Lambert", Trougnouf, Wikimedia
 * Commons, CC BY 4.0), the section after the sky has settled to night, in which real rooms keep lighting up.
 * scripts/r24_city_graded.py gives every frame one exposure, one white balance and one tone curve (no masks, no keys, no
 * replaced sky), crossfades neighbouring source frames, and pushes in slowly toward the block where most rooms light.
 */
const CITY_N = 150;
const pad = (n: number) => String(n).padStart(3, '0');

export const ShotCityTimelapse: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const i = Math.min(CITY_N - 1, Math.round((f * (CITY_N - 1)) / Math.max(1, dur - 1)));
  return (
    <AbsoluteFill style={{ background: '#05070c' }}>
      <Img src={staticFile(`assets/ph/city_tl/c_${pad(i)}.webp`)} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <AbsoluteFill style={{ background: vignette(0.38) }} />
    </AbsoluteFill>
  );
};
