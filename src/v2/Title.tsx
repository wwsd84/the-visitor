import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { Meteor, meteorHead, V3 } from './Fx';

/**
 * Title: a meteor streaks through the dark behind the words. As it passes, its light catches the letters from behind;
 * they ignite and stay lit, a highlight sweeps across them, and the smoke trail hangs behind the text.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const FROM: V3 = [-46, 9, -40], TO: V3 = [46, -5, -40];
const F0 = 4, F1 = 64;
const HALF_W = 50 * Math.tan((20 * Math.PI) / 180) * (16 / 9); // visible half-width at the meteor's depth

export const ShotTitleFx: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const head = meteorHead(FROM, TO, f, F0, F1);
  const hx = 960 + (head.x / HALF_W) * 960; // the head's position on screen, px
  const near = Math.exp(-(((hx - 960) / 520) ** 2)) * (f >= F0 && f <= F1 ? 1 : 0); // how close it is to the words
  const lit = interpolate(f, [F0 + 18, F0 + 42], [0, 1], clamp); // the letters stay lit once it has passed
  const sweep = interpolate(f, [F0 + 34, F0 + 70], [-30, 130], clamp);
  const out = interpolate(f, [dur - 22, dur - 2], [1, 0], clamp);
  const zoom = 1 + f * 0.00035;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: [0, 0, 10], target: [0, 0, -40], fov: 40 }} bloom={1.6} bloomThreshold={0.5} background="#010204">
        <Starfield radius={400} time={f / 30} />
        <Meteor from={FROM} to={TO} f={f} f0={F0} f1={F1} size={2.6} smoke={1.3} power={1.6} burst={false} seed={21} wind={[0.4, 0.15, 0]} smokeLit={[0.5, 0.42, 0.36]} smokeDark={[0.08, 0.08, 0.1]} sparks={180} puffs={200} />
      </Stage>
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
    </AbsoluteFill>
  );
};
