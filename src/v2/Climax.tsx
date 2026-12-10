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

const Exterior: React.FC = () => {
  const f = useCurrentFrame();
  const head = scr(meteorHead(FROM, TO, f, F0, F1, 0));
  const u = interpolate(f, [F0, F1], [0, 1], clamp); // how far along
  const along = Math.hypot(head.x - HEAD0.x, head.y - HEAD0.y);
  const flash = interpolate(f, [F1 - 4, F1 + 2, F1 + 12], [0, 1, 1.4], clamp);
  const white = interpolate(f, [F1 + 6, F1 + 24], [0, 1], { ...clamp, easing: ease });
  const near = Math.max(0, u) * (f <= F1 ? 1 : 0);
  const sh = shake(f, f > F1 ? 10 * Math.min(1, (f - F1) / 6) : near * 1.5, 7);
  const push = 1.04 + 0.05 * ease(interpolate(f, [0, CLIMAX_EXT], [0, 1], clamp)) + (Math.abs(sh.o[0]) + Math.abs(sh.o[1])) / 520;
  const sunUp = interpolate(f, [0, 40], [0.75, 1], clamp);
  const grade = `brightness(${0.78 + 0.5 * flash}) saturate(${0.9 - 0.4 * flash}) contrast(${1.05 - 0.15 * flash})`;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${sh.o[0]}px, ${sh.o[1]}px) scale(${push})`, transformOrigin: '55% 45%' }}>
        {/* the plate */}
        <Img src={staticFile(PLATE)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, filter: grade }} />
        {/* the Sun, just up over the ridge: the glare the rock comes out of */}
        <AbsoluteFill style={{ mixBlendMode: 'screen', background: `radial-gradient(circle at ${SUN.x}px ${SUN.y}px, rgba(255,250,236,${0.95 * sunUp}) 0px, rgba(255,226,170,${0.85 * sunUp}) 22px, rgba(255,170,110,${0.45 * sunUp}) 90px, rgba(255,140,90,${0.16 * sunUp}) 330px, rgba(0,0,0,0) 760px)` }} />
        <div style={{ position: 'absolute', left: SUN.x - 520, top: SUN.y - 3, width: 1040, height: 6, opacity: 0.35 * sunUp, background: 'linear-gradient(90deg, rgba(255,210,160,0), rgba(255,230,200,0.9), rgba(255,210,160,0))', filter: 'blur(2px)', mixBlendMode: 'screen' }} />
        {/* the real trail, revealed behind the head along the path */}
        {f >= F0 && (
          <div style={{ position: 'absolute', left: BURST.x, top: BURST.y, width: 0, height: 0, transform: `rotate(${ANG}deg)` }}>
            <div style={{ position: 'absolute', left: -LEN * 1.05, top: -BOXH / 2, width: LEN * 1.05, height: BOXH,
              WebkitMaskImage: `linear-gradient(90deg, rgba(0,0,0,0) ${Math.max(0, LEN * 1.05 - LEN - 40)}px, #000 ${LEN * 1.05 - LEN + 60}px, #000 ${LEN * 1.05 - LEN + along - 60}px, rgba(0,0,0,0) ${LEN * 1.05 - LEN + along + 10}px)`,
              maskImage: `linear-gradient(90deg, rgba(0,0,0,0) ${Math.max(0, LEN * 1.05 - LEN - 40)}px, #000 ${LEN * 1.05 - LEN + 60}px, #000 ${LEN * 1.05 - LEN + along - 60}px, rgba(0,0,0,0) ${LEN * 1.05 - LEN + along + 10}px)`,
              opacity: 0.9 * (1 - white) }}>
              <Img src={staticFile('assets/archive/use/chelyabinsk_trail_matte.png')} style={{ position: 'absolute', left: LEN * 1.05 - THEAD.x * TS, top: BOXH / 2 - THEAD.y * TS, width: TW * TS, height: TH * TS, transformOrigin: `${THEAD.x * TS}px ${THEAD.y * TS}px`, transform: `rotate(${TTILT}deg) scaleY(0.42) scale(${1 + Math.max(0, f - F0) * 0.0012})`, filter: 'brightness(1.1) sepia(0.3)' }} />
            </div>
          </div>
        )}
        {/* the fireball itself (rendered on black, screened onto the sky) */}
        <AbsoluteFill style={{ mixBlendMode: 'screen' }}>
          <Stage cam={{ pos: [0, 0, 10], target: [0, 0, -40], fov: 40 }} bloom={1.8} bloomThreshold={0.45} background="#000000">
            <Meteor from={FROM} to={TO} f={f} f0={F0} f1={F1} size={1.2 + 4.2 * u * u} smoke={0.01} power={1.4 + 3.5 * u} burst={false} seed={29} wind={[0.3, 0.1, 0]} smokeLit={[0.5, 0.42, 0.36]} smokeDark={[0.05, 0.05, 0.06]} sparks={160} puffs={1} sag={0} />
          </Stage>
        </AbsoluteFill>
        {/* the warm light it throws as it comes */}
        <AbsoluteFill style={{ mixBlendMode: 'screen', background: `radial-gradient(circle at ${head.x}px ${head.y}px, rgba(255,214,160,${0.5 * near * near}) 0px, rgba(255,170,100,${0.18 * near * near}) 260px, rgba(0,0,0,0) 900px)` }} />
        {/* the burst: a white point that blooms over the whole sky */}
        <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: Math.min(1, flash), background: `radial-gradient(circle at ${BURST.x}px ${BURST.y}px, rgba(255,255,255,1) 0px, rgba(255,250,235,0.95) ${60 + 400 * flash}px, rgba(255,220,170,0.6) ${300 + 900 * flash}px, rgba(255,200,150,0.25) ${900 + 900 * flash}px)` }} />
        {/* the towers in front of it all (their mask), lit from the burst once it goes */}
        <AbsoluteFill style={{ WebkitMaskImage: `url(${staticFile(TOWERS)})`, maskImage: `url(${staticFile(TOWERS)})`, WebkitMaskSize: '1920px 1080px', maskSize: '1920px 1080px' }}>
          <Img src={staticFile(PLATE)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, filter: `brightness(${0.78 + 1.2 * flash}) saturate(${0.9 - 0.5 * flash}) contrast(${1.05 + 0.1 * flash})` }} />
          {/* the facades take the burst from above right: hard light, the lit side blooming */}
          <AbsoluteFill style={{ opacity: Math.min(1, flash), mixBlendMode: 'screen', background: 'linear-gradient(225deg, rgba(255,246,228,0.95) 0%, rgba(255,226,190,0.5) 35%, rgba(255,200,150,0.08) 70%)' }} />
          {/* before the burst, the fireball's moving light on the walls facing it */}
          <AbsoluteFill style={{ mixBlendMode: 'screen', background: `linear-gradient(${90 + ANG}deg, rgba(255,190,130,${0.22 * near * near}) 0%, rgba(0,0,0,0) 60%)` }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)', opacity: 1 - flash }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: '#fffaf0', opacity: white }} />
      <div style={{ position: 'absolute', left: 70, bottom: 56, fontFamily: MONO, fontSize: 34, letterSpacing: 4, color: 'rgba(244,240,232,0.95)', background: 'rgba(5,6,9,0.72)', padding: '6px 14px', opacity: 1 - Math.min(1, flash * 1.5) }}>RECONSTRUCTION · 07:52 · THE CITY</div>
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
