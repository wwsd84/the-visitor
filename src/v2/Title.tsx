import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { Meteor, meteorHead, V3 } from './Fx';
import { Tag } from './Archive';

/**
 * Title: a meteor streaks through the dark behind the words. As it passes, its light catches the letters from behind;
 * they ignite and stay lit, a highlight sweeps across them, and the smoke trail hangs behind the text.
 * The trail is the real one: the Chelyabinsk trail of 15 February 2013 (Nikita Plekhanov, CC BY-SA 3.0), matted out of its
 * sky by scripts/trail_matte.py and graded for night; it is revealed behind the head as it passes. (The particle smoke it
 * replaces read as a string of soft beads.)
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const FROM: V3 = [-46, 9, -40], TO: V3 = [46, -5, -40];
const F0 = 4, F1 = 64;
const HALF_H = 50 * Math.tan((20 * Math.PI) / 180), HALF_W = HALF_H * (16 / 9); // visible half-size at the meteor's depth
const scr = (p: { x: number; y: number }) => ({ x: 960 + (p.x / HALF_W) * 960, y: 540 - (p.y / HALF_H) * 540 });
// the matte (2375 x 670) and where its head is; the head is pinned to the meteor's path at 84 % of the way across
const TW = 2375, TH = 670, THEAD = { x: 2357, y: 644 }, TS = 0.86;
// a straight path (no sag), so the head runs along the photographed trail
const PIN = scr(meteorHead(FROM, TO, F0 + 0.84 * (F1 - F0), F0, F1, 0));
const TROT = -0.73; // degrees: the photo's trail is 0.7° steeper than the path
const TPOS = { x: PIN.x - THEAD.x * TS, y: PIN.y - THEAD.y * TS };

export const ShotTitleFx: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const head = meteorHead(FROM, TO, f, F0, F1, 0);
  const hx = scr(head).x; // the head's position on screen, px
  const near = Math.exp(-(((hx - 960) / 520) ** 2)) * (f >= F0 && f <= F1 ? 1 : 0); // how close it is to the words
  const lit = interpolate(f, [F0 + 18, F0 + 42], [0, 1], clamp); // the letters stay lit once it has passed
  const sweep = interpolate(f, [F0 + 34, F0 + 70], [-30, 130], clamp);
  const out = interpolate(f, [dur - 22, dur - 2], [1, 0], clamp);
  const zoom = 1 + f * 0.00035;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: [0, 0, 10], target: [0, 0, -40], fov: 40 }} bloom={1.6} bloomThreshold={0.5} background="#010204">
        <Starfield radius={400} time={f / 30} />
        <Meteor from={FROM} to={TO} f={f} f0={F0} f1={F1} size={2.6} smoke={0.01} power={1.6} burst={false} seed={21} wind={[0.4, 0.15, 0]} smokeLit={[0.5, 0.42, 0.36]} smokeDark={[0.08, 0.08, 0.1]} sparks={180} puffs={1} sag={0} />
      </Stage>
      {/* the real trail, revealed up to the head (soft edge), slowly spreading once laid */}
      {f >= F0 && (
        <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: `linear-gradient(90deg, #000 ${hx - 140}px, rgba(0,0,0,0) ${hx + 10}px)`, maskImage: `linear-gradient(90deg, #000 ${hx - 140}px, rgba(0,0,0,0) ${hx + 10}px)`, opacity: 0.62 + near * 0.25 }}>
          <Img src={staticFile('assets/archive/use/chelyabinsk_trail_matte.png')} style={{ position: 'absolute', left: TPOS.x, top: TPOS.y, width: TW * TS, height: TH * TS, transformOrigin: `${THEAD.x * TS}px ${THEAD.y * TS}px`, transform: `rotate(${TROT}deg) scale(${1 + Math.max(0, f - F0) * 0.0005})` }} />
        </div>
      )}
      {/* warm wash from the passing fireball */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${hx}px 50%, rgba(255,170,90,${0.22 * near}) 0%, rgba(0,0,0,0) 45%)` }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: out }}>
        <div style={{ position: 'relative', transform: `scale(${zoom})` }}>
          {/* back glow: the fireball behind the letters */}
          <div style={{
            position: 'absolute', inset: 0, fontFamily: "'Cinzel', serif", fontWeight: 700, fontSize: 150, letterSpacing: 34, color: 'transparent',
            textShadow: `0 0 26px rgba(0,0,0,0.85), 0 0 60px rgba(0,0,0,0.6), ${(960 - hx) * 0.02}px 0 ${30 + near * 40}px rgba(255,160,70,${0.25 + near * 0.6}), 0 0 90px rgba(255,140,60,${0.12 + lit * 0.12})`,
          }}>SIX HOURS</div>
          <div style={{
            position: 'relative', fontFamily: "'Cinzel', serif", fontWeight: 700, fontSize: 150, letterSpacing: 34,
            backgroundImage: `linear-gradient(100deg, rgba(240,230,210,${0.12 + lit * 0.88}) ${sweep - 20}%, #fff6e2 ${sweep}%, rgba(240,230,210,${0.12 + lit * 0.88}) ${sweep + 20}%)`,
            WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
          }}>SIX HOURS</div>
        </div>
      </AbsoluteFill>
      <div style={{ opacity: interpolate(f, [F0 + 8, F0 + 16], [0, 1], clamp) * out }}>{/* round 33: up with the trail (it came in for the last half second) */}
        <Tag kind="THE TRAIL: REAL PHOTO · CHELYABINSK, 2013 (MATTED)" credit="NIKITA PLEKHANOV · CC BY-SA 3.0" />
      </div>
    </AbsoluteFill>
  );
};
