/**
 * Shot 16 "controlRoom2", round 22 (concept replaced after the round-21 cold review: "show the evidence").
 * About two seconds of the control room at night, under the chapter card; then a hard cut to a macro of one monitor:
 * a blink comparator cycling four exposures of a real Rubin star field, one faint dot stepping across the fixed
 * stars, a tracking box snapping onto it, P21kR1x and the NEO? flag. The macro is built offline as a filmed screen
 * (scripts/r22_blink_macro.py: subpixels and moire, tilted focal plane, refresh band, glass reflection, handheld drift).
 */
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import * as TL from './timeline';
import { ShotConsoleNight } from './RealRoom';

export const BLINK_CUT = 58;
const LAST = 149;
const SHOT = TL.SHOTS.find((x) => x.id === 'controlRoom2');
const CARD = TL.CARDS.find((c) => c.type === 'chapter' && SHOT && c.from >= SHOT.from && c.from < SHOT.from + SHOT.dur);
const CARD_END = CARD && SHOT ? CARD.to - SHOT.from : 100;

export const ShotConsoleBlink: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  if (f < BLINK_CUT) {
    // the room, lifted a little so the opening frame has a subject: the one lit monitor in the dark
    return <AbsoluteFill style={{ filter: 'brightness(1.3) contrast(1.05)' }}><ShotConsoleNight dur={dur} /></AbsoluteFill>;
  }
  const k = Math.min(LAST, f);
  // the camera's exposure is held down under the chapter card (white type over a grey screen), then opens up
  const ex = interpolate(f, [BLINK_CUT, CARD_END - 10, CARD_END + 4], [0.5, 0.56, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Img src={staticFile(`assets/ph/blink_macro/m_${String(k).padStart(3, '0')}.webp`)} style={{ position: 'absolute', width: '100%', height: '100%', filter: `brightness(${ex.toFixed(3)})` }} />
    </AbsoluteFill>
  );
};
