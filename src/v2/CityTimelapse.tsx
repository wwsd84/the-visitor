import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';

/**
 * 26: the city wakes. Round 22: the concept is replaced (cold review, round 21: pasted window cut-outs, identical
 * silhouettes, nothing read as phones).
 *
 *  1. A real time-lapse: the backs of terraced houses in Brussels ("Sunset on Avenue Marie-José, Woluwe-Saint-Lambert",
 *     Wikimedia Commons, CC BY 4.0), in which real rooms light up one by one. scripts/r22_city_timelapse.py takes out the
 *     camera's exposure ramp, grades the houses down to the blue before dawn, keeps each room's own light (its interior,
 *     curtains and colour), leads every room with a cold phone flicker in that same window, replaces the sky with a dawn,
 *     and pushes in slowly. No people are drawn: the rooms say it.
 *  2. One bedroom: the ceiling seen from the bed (the hotel room of the cold open and the alert shot, a real Poly Haven
 *     panorama, CC0), relit in scripts/r22_ceiling_alert.py. A phone below the frame wakes with a stutter and keeps
 *     pulsing, cold light falling off across the ceiling; a second later a warm bedside lamp. Cut to the phone (27).
 */
const CITY_N = 106, CEIL_N = 44;
const pad = (n: number) => String(n).padStart(3, '0');
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const ShotCityTimelapse: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const cut = Math.min(CITY_N, dur - 20);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover' };
  if (f < cut) {
    return (
      <AbsoluteFill style={{ background: '#05070c' }}>
        <Img src={staticFile(`assets/ph/city_tl/c_${pad(Math.min(CITY_N - 1, f))}.webp`)} style={full} />
        <AbsoluteFill style={{ background: vignette(0.38) }} />
      </AbsoluteFill>
    );
  }
  const k = f - cut;
  // lying in bed, looking up: a slow settle, and the slightest breath of a handheld frame
  const s = 1.06 - 0.04 * sstep(0, CEIL_N, k);
  const dx = 4 * Math.sin(k * 0.09), dy = 3 * Math.sin(k * 0.071 + 1.3);
  return (
    <AbsoluteFill style={{ background: '#030406', overflow: 'hidden' }}>
      <Img src={staticFile(`assets/ph/ceil_alert/a_${pad(Math.min(CEIL_N - 1, k))}.webp`)}
        style={{ ...full, transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${s.toFixed(4)})` }} />
      <AbsoluteFill style={{ background: vignette(0.32) }} />
    </AbsoluteFill>
  );
};
