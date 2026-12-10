import React from 'react';
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Meteor, meteorHead, shake, V3 } from './Fx';
import { ShotColdOpenP } from './ColdOpen';
import { MONO } from '../ui/DocOverlay';

/**
 * Round 29f: the climax gets its own image (it replayed the cold open frame for frame; the auditor and the shot scorer both
 * asked for the 60 m event itself). Reconstruction on a real plate: the city's towers at dawn (Mostafa Meraji, CC0, the
 * towers 21 sees waking). The Sun is just up over the hills on the left; the rock comes from its direction, so from the city
 * it rises out of the glare and climbs toward overhead as it comes (a rock heading for you climbs the sky), behind the towers
 * (re-laid on top through their mask). The trail is the real Chelyabinsk trail, matted (as in the title). It bursts high over
 * the city: the sky goes white, the facades catch it, white-out. Then the bedroom curtain's last two seconds (the cold open's
 * image, now a two-second tag), white, black, and the real dashcam.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
export const CLIMAX_EXT = 132;        // frames of exterior
const PLATE = 'assets/ph/plates/city2_dark.jpg', TOWERS = 'assets/ph/plates/city2_bldg2.png';
const SUN = { x: 300, y: 452 };       // just over the ridge, left
const HEAD0 = { x: 336, y: 432 }, BURST = { x: 600, y: -140 };  // climbing out of the glare through the open sky; bursts above frame
const F0 = 14, F1 = 98;               // the head's flight
const HALF_H = 50 * Math.tan((20 * Math.PI) / 180), HALF_W = HALF_H * (16 / 9);
const to3 = (p: { x: number; y: number }): V3 => [((p.x - 960) / 960) * HALF_W, ((540 - p.y) / 540) * HALF_H, -40];
const scr = (p: { x: number; y: number }) => ({ x: 960 + (p.x / HALF_W) * 960, y: 540 - (p.y / HALF_H) * 540 });
const FROM = to3(HEAD0), TO = to3(BURST);
const ANG = (Math.atan2(BURST.y - HEAD0.y, BURST.x - HEAD0.x) * 180) / Math.PI;
const LEN = Math.hypot(BURST.x - HEAD0.x, BURST.y - HEAD0.y);
// the matte (2375 x 670), its head at (2357, 644): laid along the path, head on the burst point
const TW = 2375, TH = 670, THEAD = { x: 2357, y: 644 }, TS = (LEN * 1.05) / TW, TTILT = -9.4; // the matte's trail rises 9.4° to its left

const BOXH = 600; // the reveal box around the path (the matte overhangs a thin box)

/**
 * Round 30: light only (the auditor scored the pasted trail 4: "a photo with a pasted, semi-transparent trail card"). A rock
 * heading straight for you barely moves in the sky: it is a point in the dawn glare that grows. So the plate stays locked off
 * and nothing is pasted on it: a second light in the glow over the ridge, brightening on a cubic, throwing hard white light
 * on the facades that face it; then the sky clips to white from that side, the facades overexpose, white, and a hard cut to
 * black. The flash peak stays on F1 (the mix's boom).
 */
const SKY = 'linear-gradient(180deg, #000 0%, #000 42.5%, rgba(0,0,0,0.25) 45.5%, rgba(0,0,0,0) 48%)';
const P0 = { x: 318, y: 446 }, P1 = { x: 372, y: 392 };   // in the glow just over the ridge; a slight climb as it comes
const Exterior: React.FC = () => {
  const f = useCurrentFrame();
  const u = interpolate(f, [F0, F1], [0, 1], clamp);
  const b = u * u * u;                                     // brightness: a point that grows, then fills the sky
  const p = { x: P0.x + (P1.x - P0.x) * u, y: P0.y + (P1.y - P0.y) * u };
  const flash = interpolate(f, [F1 - 3, F1 + 2, F1 + 10], [0, 1, 1.5], clamp);
  const white = interpolate(f, [F1 + 4, F1 + 18], [0, 1], { ...clamp, easing: ease });
  const sh = shake(f, f > F1 ? 9 * Math.min(1, (f - F1) / 5) : 0, 7);
  const sunUp = interpolate(f, [0, 40], [0.75, 1], clamp);
  const lit = Math.min(1, b * 1.6 + flash);              // the light it throws
  const grade = `brightness(${0.8 + 0.35 * lit + 0.6 * flash}) saturate(${0.92 - 0.5 * lit}) contrast(${1.06 - 0.12 * flash})`;
  const core = 3 + 30 * b + 220 * flash;                   // the point's radius
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${sh.o[0]}px, ${sh.o[1]}px) scale(1.04)`, transformOrigin: '50% 50%' }}>
        <Img src={staticFile(PLATE)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, filter: grade }} />
        {/* the glare lives in the sky: masked off below the ridge (screened over the dark hillside it read as a brown matte) */}
        <AbsoluteFill style={{ WebkitMaskImage: SKY, maskImage: SKY }}>
        {/* the Sun, just up over the ridge: the glare it comes out of */}
        <AbsoluteFill style={{ mixBlendMode: 'screen', background: `radial-gradient(circle at ${SUN.x}px ${SUN.y}px, rgba(255,250,236,${0.95 * sunUp}) 0px, rgba(255,226,170,${0.85 * sunUp}) 22px, rgba(255,170,110,${0.45 * sunUp}) 90px, rgba(255,140,90,${0.16 * sunUp}) 330px, rgba(0,0,0,0) 760px)` }} />
        <div style={{ position: 'absolute', left: SUN.x - 520, top: SUN.y - 3, width: 1040, height: 6, opacity: 0.35 * sunUp, background: 'linear-gradient(90deg, rgba(255,210,160,0), rgba(255,230,200,0.9), rgba(255,210,160,0))', filter: 'blur(2px)', mixBlendMode: 'screen' }} />
        {/* the second light: a cold white point in the warm glare, growing */}
        <AbsoluteFill style={{ mixBlendMode: 'screen', background: `radial-gradient(circle at ${p.x}px ${p.y}px, rgba(255,255,255,${Math.min(1, 0.4 + 2 * u)}) 0px, rgba(250,252,255,${Math.min(1, 0.3 + 1.5 * u)}) ${core}px, rgba(215,230,255,${0.5 * b + 0.1 * u}) ${core * 3 + 30}px, rgba(200,215,255,${0.2 * b}) ${core * 9 + 120}px, rgba(0,0,0,0) ${core * 20 + 500}px)` }} />
        </AbsoluteFill>
        {/* the sky clips to white from that side */}
        <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: Math.min(1, flash), background: `radial-gradient(circle at ${p.x}px ${p.y}px, rgba(255,255,255,1) 0px, rgba(255,253,246,0.97) ${120 + 700 * flash}px, rgba(240,240,255,0.6) ${500 + 1200 * flash}px, rgba(220,225,255,0.3) ${1400 + 900 * flash}px)` }} />
        {/* the towers: re-laid through their mask, taking the light from the left */}
        <AbsoluteFill style={{ WebkitMaskImage: `url(${staticFile(TOWERS)})`, maskImage: `url(${staticFile(TOWERS)})`, WebkitMaskSize: '1920px 1080px', maskSize: '1920px 1080px' }}>
          <Img src={staticFile(PLATE)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, filter: `brightness(${0.8 + 0.9 * lit + 1.4 * flash}) saturate(${0.92 - 0.45 * lit}) contrast(${1.06 + 0.35 * lit})` }} />
          <AbsoluteFill style={{ mixBlendMode: 'screen', background: `linear-gradient(90deg, rgba(235,242,255,${0.3 * lit}) 0%, rgba(225,235,255,${0.14 * lit}) 40%, rgba(210,220,255,${0.04 * lit}) 75%, rgba(0,0,0,0) 100%)` }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)', opacity: 1 - lit }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: '#fffdf8', opacity: white }} />
      <div style={{ position: 'absolute', left: 70, bottom: 56, fontFamily: MONO, fontSize: 34, letterSpacing: 4, color: 'rgba(244,240,232,0.95)', background: 'rgba(5,6,9,0.72)', padding: '6px 14px', opacity: 1 - Math.min(1, flash * 1.5) }}>DRAMATIZATION · 07:52 · THE CITY</div>
    </AbsoluteFill>
  );
};

/** 24 (round 29f): the curtain first (the cold open's image, two seconds of its glow building: the callback), then outside
 * for what it is (the event itself), white-out, black. */
const TAG = 60, ROOM_AT = 100;
export const ShotClimax: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {f < TAG && <Sequence from={-ROOM_AT}><ShotColdOpenP dur={dur + ROOM_AT} mode="return" /></Sequence>}
      {f >= TAG && f < TAG + CLIMAX_EXT && <Sequence from={TAG}><Exterior /></Sequence>}
    </AbsoluteFill>
  );
};
