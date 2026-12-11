import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { MONO, OSW, vignette } from '../ui/DocOverlay';
import { TagC } from './Archive';
import { CleanCtx } from './clean';

/**
 * 26: the city before dawn ("The corridor ends near a city of a million people."). Round 25: the whole shot is one real
 * time-lapse, no cut and no inserts (the alert is shot 27's), played in reverse.
 *
 * The backs of terraced houses in Brussels ("Sunset on Avenue Marie-José, Woluwe-Saint-Lambert", Trougnouf, Wikimedia
 * Commons, CC BY 4.0) were filmed from dusk into night; played backward over source frames 102 -> 76 the city-lit
 * overcast lifts toward a violet blue hour and rooms come on (39 switch on, 14 off). scripts/r25_city_reversed.py gives
 * every frame one exposure, one white balance and one tone curve (no masks, no keys, no replaced sky), crossfades
 * neighbouring source frames, and pushes in slowly from the full source width onto the block where the rooms come on.
 */
const CITY_N = 150;
const pad = (n: number) => String(n).padStart(3, '0');

export const ShotCityTimelapse: React.FC<{ dur: number; start?: number; tag?: boolean }> = ({ dur, start = 0, tag = false }) => {
  const f = useCurrentFrame();
  const clean = React.useContext(CleanCtx);
  const i = Math.min(CITY_N - 1, start + Math.round((f * (CITY_N - 1 - start)) / Math.max(1, dur - 1)));
  return (
    <AbsoluteFill style={{ background: '#05070c' }}>
      <Img src={staticFile(`assets/ph/city_tl/c_${pad(i)}.webp`)} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <AbsoluteFill style={{ background: vignette(0.38) }} />
      {/* round 33 (anonymous houses, no credit, 5): the city is named for what it is in the story, and the footage says
          where it really is */}
      {tag && !clean && <div style={{ position: 'absolute', right: 70, top: 150, textAlign: 'right', opacity: interpolate(f, [8, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 124, lineHeight: 1, color: '#f4f1ea', letterSpacing: 3, textShadow: '0 4px 26px rgba(0,0,0,0.9)' }}>1,000,000</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 32, letterSpacing: 4, color: '#ffc062', marginTop: 6, textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}>PEOPLE, MOSTLY ASLEEP</div>
      </div>}
      {tag && <TagC kind="DRAMATIZATION · REAL TIME-LAPSE, BRUSSELS, REVERSED · STANDS IN FOR OUR CITY" credit="TROUGNOUF / WIKIMEDIA COMMONS · CC BY 4.0" />}
    </AbsoluteFill>
  );
};
