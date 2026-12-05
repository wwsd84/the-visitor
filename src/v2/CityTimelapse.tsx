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
 *  2. One dark bedroom (the hotel room of the cold open and the alert shot, a real Poly Haven panorama, CC0), seen from
 *     the pillow toward the bedside niche, relit in scripts/r22_bedside_alert.py: a phone face-up on the sheet at the end
 *     of its charging cable wakes with an alert banner; each alert flash throws a hard cold pool over the sheet, pillow and
 *     wall, the room dropping back toward black between; then the warm reading lamp comes on. Cut to the phone (27).
 */
const CITY_N = 106, BED_N = 44;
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
  // from the pillow: a slow settle toward the phone, and the slightest breath of a handheld frame
  const s = 1.03 + 0.04 * sstep(0, BED_N, k);
  const dx = 4 * Math.sin(k * 0.09), dy = 3 * Math.sin(k * 0.071 + 1.3);
  return (
    <AbsoluteFill style={{ background: '#030406', overflow: 'hidden' }}>
      <Img src={staticFile(`assets/ph/bed_alert/b_${pad(Math.min(BED_N - 1, k))}.webp`)}
        style={{ ...full, transformOrigin: '52% 80%', transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${s.toFixed(4)})` }} />
      <AbsoluteFill style={{ background: vignette(0.3) }} />
    </AbsoluteFill>
  );
};
