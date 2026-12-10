import React from 'react';
import { AbsoluteFill, Img, Sequence, staticFile } from 'remotion';
import { useAssetsReady } from '../lib/assets';
import { ShotControlRoom } from './ControlRoom';
import { ShotChelyabinskP, ShotAirburstP } from './PlateShots';
import { cueIn } from './Diagrams';
import { OSW } from '../ui/DocOverlay';

/** Thumbnails for video 2, composed from the film's own sets. A: the observer and the red corridor. B: the Chelyabinsk fireball. C: Kulik's photograph of the flattened forest. D: the airburst flash over the city. */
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

export const SixThumb: React.FC<{ variant: 'A' | 'B' | 'C' | 'D' }> = ({ variant }) => {
  const ready = useAssetsReady();
  if (!ready) return null;
  // C: the real thing: Kulik's 1929 photograph of the forest Tunguska flattened (public domain)
  if (variant === 'C') return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Img src={staticFile('assets/archive/use/tunguska_kulik_1929_flattened_forest.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.12)', transformOrigin: '40% 60%', filter: 'contrast(1.18) brightness(0.95)' }} />
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.4) 42%, rgba(0,0,0,0) 62%)' }} />
      <Caption big="6 HOURS" small="IT'S HAPPENED BEFORE" color="#ff7a3a" x={80} y={330} />
    </AbsoluteFill>
  );
  // D: the rock an instant before it bursts over the real city skyline, its trail (the real Chelyabinsk trail) behind it
  if (variant === 'D') return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={-62}><ShotAirburstP dur={267} /></Sequence>
      <AbsoluteFill style={{ background: 'linear-gradient(0deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.35) 34%, rgba(0,0,0,0) 55%)' }} />
      <Caption big="6 HOURS" small="WOULD WE SEE IT COMING?" color="#ff7a3a" x={80} y={640} />
    </AbsoluteFill>
  );
  if (variant === 'A') return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={-160}><ShotControlRoom dur={222} mode="watch" /></Sequence>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 30% 45%, rgba(255,40,20,0.18), rgba(0,0,0,0) 60%)' }} />
      <Caption big="6 HOURS" small="OF WARNING" color="#ff4a2e" x={1010} y={34} />
      <Arrow x1={300} y1={930} x2={700} y2={500} color="#ff4a2e" />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={-(cueIn('chelyabinsk', 'It exploded', 330) - 28)}><ShotChelyabinskP dur={585} /></Sequence>
      <AbsoluteFill style={{ background: 'linear-gradient(0deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.35) 38%, rgba(0,0,0,0) 60%)' }} />
      {/* round 29b: the fireball now comes out of the Sun's side (upper right); "too late" undercut the film's own answer */}
      <Caption big="6 HOURS" small="IT CAME OUT OF THE SUN" color="#ffb24a" x={90} y={640} />
    </AbsoluteFill>
  );
};
