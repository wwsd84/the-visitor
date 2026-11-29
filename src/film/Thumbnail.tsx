import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../scenes/Stage';
import { MocapCharacter } from '../scenes/Mocap';
import { Model, ContactShadow } from '../scenes/Stargaze';
import { Yard, stage, sideCam } from './BoyShots';
import { useAssetsReady } from '../lib/assets';
import { OSW } from '../ui/DocOverlay';
import { LensStars, offsetDir } from '../full/Lens';
import { EyeFrame, EYE_DIR } from '../full/Scenes2';

/**
 * Three thumbnails for YouTube's Test & Compare, built on what the winners in this topic do:
 *  A  scale: the visitor huge over a lit town, no text (Stargaze formula)
 *  B  mystery: the eyepiece, stars bent into a ring round nothing, "THIS STAR MOVED" (our own hook)
 *  C  human: the small plaster boy at his telescope under it (Storified formula), two words
 */
export type ThumbProps = { variant: 'A' | 'B' | 'B2' | 'C' };

const Big: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ position: 'absolute', fontFamily: OSW, fontWeight: 600, fontSize: 150, lineHeight: 0.95, color: '#fff', letterSpacing: 2,
    textShadow: '0 0 28px rgba(255,255,255,0.45), 0 6px 30px rgba(0,0,0,0.95)', ...style }}>{children}</div>
);

const ScaleTown: React.FC = () => (
  <Stage cam={{ pos: [0, 0.6, -14], target: [-2, 21, -70], fov: 62 }} bloom={1.25} bloomThreshold={0.55} background="#000">
    <Yard f={40} starBright={1.8} bh={{ scale: 11, intensity: 1.6, pos: [-3, 30, -110] }}>
      <group />
    </Yard>
  </Stage>
);

const D2R = Math.PI / 180;
const MOVED = offsetDir(EYE_DIR, 0.62, 0.42);
const SHIFT = 360; // eyepiece moved right so the words sit on clean black
const Eyepiece: React.FC = () => (
  <AbsoluteFill style={{ transform: `translateX(${SHIFT}px)` }}>
    <EyeFrame>
      <Stage cam={{ pos: [0, 0, 0], target: [0, 0, -10], fov: 5.2 }} bloom={0.9} bloomThreshold={0.45} background="#000">
        <LensStars lens={offsetDir(EYE_DIR, -0.05, 0.02)} thetaE={1.15 * D2R} time={1} coneDir={EYE_DIR} coneDeg={4.5} count={2300} brightness={5.0} sizeK={3.4}
          secondaryK={0} bright={[{ dir: MOVED, size: 24 }]} />
      </Stage>
    </EyeFrame>
  </AbsoluteFill>
);
/** Fern-style hand-drawn red circle. */
const RedRing: React.FC<{ cx: number; cy: number; r: number; w?: number }> = ({ cx, cy, r, w = 10 }) => {
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 36) * Math.PI * 2 - 0.6; const rr = r * (1 + 0.06 * Math.sin(a * 2.3) + i * 0.0025);
    pts.push(`${cx + Math.cos(a) * rr * 1.08},${cy + Math.sin(a) * rr}`);
  }
  return <polyline points={pts.join(' ')} fill="none" stroke="#e0241b" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 3px 8px rgba(0,0,0,0.8))' }} />;
};
// Screen positions (1920x1080, fov 5.2°): true (unlensed) position and lensed image of the star, and the lens centre.
const STAR = { x: 1236 + SHIFT, y: 364 }, LENS = { x: 954 + SHIFT, y: 536 };
// True position sits on the line from the lens to the image (lensing pushes the image straight outward).
const GHOST = { x: LENS.x + (STAR.x - LENS.x) * 0.36, y: LENS.y + (STAR.y - LENS.y) * 0.36 };
const RING_R = 62;
const UX = (STAR.x - GHOST.x) / Math.hypot(STAR.x - GHOST.x, STAR.y - GHOST.y), UY = (STAR.y - GHOST.y) / Math.hypot(STAR.x - GHOST.x, STAR.y - GHOST.y);
const A0 = { x: GHOST.x + UX * 36, y: GHOST.y + UY * 36 }, A1 = { x: STAR.x - UX * (RING_R + 40), y: STAR.y - UY * (RING_R + 40) };

const ST = stage(Math.PI - 0.55);
const BH: [number, number, number] = [7, 14, -26];
const BoyUnder: React.FC = () => (
  <Stage cam={{ pos: sideCam(ST, -1, 3.2, 3.4, 0.55), target: [2.2, 3.4, -4], fov: 52 }} bloom={1.2} bloomThreshold={0.6} background="#000">
    <Yard f={40} starBright={1.6} bh={{ scale: 2.6, intensity: 1.6, pos: BH }}>
      <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Standing_Idle.fbx" time={1} plaster lockXZ rotationY={ST.yaw} relaxHands={0} lookAt={{ target: BH, weight: 1 }} />
      <ContactShadow size={0.9} opacity={0.6} />
      <Model file="sketchfab/telescope.glb" height={1.3} position={ST.telePos} rotationY={ST.teleYaw} />
    </Yard>
  </Stage>
);

export const Thumbnail: React.FC<ThumbProps> = ({ variant }) => {
  const ready = useAssetsReady();
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {variant === 'A' && <ScaleTown />}
      {variant === 'B' && (
        <>
          <Eyepiece />
          <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
            <defs><marker id="ah" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#e0241b" /></marker></defs>
            <circle cx={GHOST.x} cy={GHOST.y} r={24} fill="none" stroke="#ffffff" strokeOpacity={0.95} strokeWidth={6} strokeDasharray="10 8" />
            <line x1={A0.x} y1={A0.y} x2={A1.x} y2={A1.y} stroke="#e0241b" strokeWidth={13} strokeLinecap="round" markerEnd="url(#ah)" style={{ filter: 'drop-shadow(0 3px 8px rgba(0,0,0,0.8))' }} />
            <RedRing cx={STAR.x} cy={STAR.y} r={RING_R} w={12} />
          </svg>
          <Big style={{ left: 60, top: 320, fontSize: 150 }}>THIS STAR<br /><span style={{ color: '#ff2d20', textShadow: '0 0 30px rgba(255,40,30,0.55), 0 6px 30px rgba(0,0,0,0.95)' }}>MOVED</span></Big>
        </>
      )}
      {variant === 'B2' && (
        <>
          <Eyepiece />
          <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
            <RedRing cx={LENS.x} cy={LENS.y} r={92} w={11} />
          </svg>
          <Big style={{ left: 60, top: 320, fontSize: 150 }}>SOMETHING<br /><span style={{ color: '#ff2d20', textShadow: '0 0 30px rgba(255,40,30,0.55), 0 6px 30px rgba(0,0,0,0.95)' }}>IS HERE</span></Big>
        </>
      )}
      {variant === 'C' && (
        <>
          <BoyUnder />
          <Big style={{ right: 80, top: 300 }}>IT'S COMING</Big>
        </>
      )}
    </AbsoluteFill>
  );
};
