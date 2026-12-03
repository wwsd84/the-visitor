import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { useAssetsReady } from '../lib/assets';
import { ShotControlRoom } from './ControlRoom';
import { ShotChelyabinskP, ShotAirburstP } from './PlateShots';
import { ShotColdOpen } from './ColdOpen';
import { cueIn } from './Diagrams';
import { OSW } from '../ui/DocOverlay';
import { PlateStage, onPlate, toPx } from './Plates';
import { Meteor } from './Fx';
import { useTexFile } from '../lib/ph';

/** Thumbnails for video 2, composed from the film's own sets. A: the observer and the red corridor. B: the Chelyabinsk fireball over the city. */
const Caption: React.FC<{ big: string; small?: string; color: string; x: number; y: number }> = ({ big, small, color, x, y }) => (
  <div style={{ position: 'absolute', left: x, top: y, whiteSpace: 'nowrap' }}>
    <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 230, lineHeight: 0.9, letterSpacing: 4, color, textShadow: '0 6px 30px rgba(0,0,0,0.85), 0 0 2px #000', WebkitTextStroke: '3px rgba(0,0,0,0.55)' }}>{big}</div>
    {small && <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 82, letterSpacing: 6, color: '#f4f1ea', marginTop: 14, textShadow: '0 4px 18px rgba(0,0,0,0.9)' }}>{small}</div>}
  </div>
);
const Arrow: React.FC<{ x1: number; y1: number; x2: number; y2: number; color: string }> = ({ x1, y1, x2, y2, color }) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 46;
  return (
    <svg style={{ position: 'absolute', inset: 0 }} width={1920} height={1080}>
      <line x1={x1} y1={y1} x2={x2 - Math.cos(a) * 30} y2={y2 - Math.sin(a) * 30} stroke={color} strokeWidth={16} strokeLinecap="round" />
      <path d={`M${x2},${y2} L${x2 - Math.cos(a - 0.45) * h},${y2 - Math.sin(a - 0.45) * h} L${x2 - Math.cos(a + 0.45) * h},${y2 - Math.sin(a + 0.45) * h} Z`} fill={color} />
    </svg>
  );
};

const ThumbFireball: React.FC = () => {
  const plate = useTexFile('assets/ph/plates/airburst.jpg'), fg = useTexFile('assets/ph/plates/airburst_fg.png');
  if (!plate || !fg) return null;
  const A = onPlate('airburst', -1.5, 1.2, 9000), B = onPlate('airburst', 0.28, 0.22, 6500);
  const head = toPx('airburst', B);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ filter: 'contrast(1.08) saturate(1.1)' }}>
        <PlateStage name="airburst" plate={plate} fg={fg} k={0.78} bloom={1.8} bloomThreshold={0.8}>
          <Meteor from={A} to={B} f={60} f0={0} f1={60} size={520} smoke={210} power={2.4} seed={9} wind={[12, 4, 0]} smokeLit={[1.0, 0.82, 0.66]} smokeDark={[0.38, 0.36, 0.42]} burst={false} />
        </PlateStage>
        <AbsoluteFill style={{ background: `radial-gradient(circle at ${head.x}px ${head.y}px, rgba(255,190,120,0.55) 0px, rgba(255,140,70,0.22) 420px, rgba(0,0,0,0) 1300px)`, mixBlendMode: 'screen' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.18) 45%, rgba(0,0,0,0) 65%)' }} />
      <Caption big="6 HOURS" small="AND NOTHING TO SEND" color="#ff7a3a" x={80} y={600} />
    </AbsoluteFill>
  );
};

export const SixThumb: React.FC<{ variant: 'A' | 'B' | 'C' | 'D' }> = ({ variant }) => {
  const ready = useAssetsReady();
  if (!ready) return null;
  if (variant === 'C') return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={-158}><ShotColdOpen dur={300} /></Sequence>
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.25) 40%, rgba(0,0,0,0) 60%)' }} />
      <Caption big="6 HOURS" small="AND NOTHING TO SEND" color="#ff7a3a" x={80} y={330} />
    </AbsoluteFill>
  );
  // D: a dedicated frame: the fireball low over the real city skyline, lighting the sky, seconds before it bursts
  if (variant === 'D') return <ThumbFireball />;
  if (variant === 'A') return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={-160}><ShotControlRoom dur={222} mode="watch" /></Sequence>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 30% 45%, rgba(255,40,20,0.18), rgba(0,0,0,0) 60%)' }} />
      <Caption big="6 HOURS" small="OF WARNING" color="#ff4a2e" x={1010} y={34} />
      <Arrow x1={1600} y1={720} x2={1095} y2={448} color="#ff4a2e" />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={-(cueIn('chelyabinsk', 'It exploded', 330) - 28)}><ShotChelyabinskP dur={585} /></Sequence>
      <AbsoluteFill style={{ background: 'linear-gradient(0deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.35) 38%, rgba(0,0,0,0) 60%)' }} />
      <Caption big="6 HOURS" small="WE'D SEE IT TOO LATE" color="#ffb24a" x={90} y={600} />
    </AbsoluteFill>
  );
};
