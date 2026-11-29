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
const Eyepiece: React.FC = () => (
  <EyeFrame>
    <Stage cam={{ pos: [0, 0, 0], target: [0, 0, -10], fov: 5.2 }} bloom={0.9} bloomThreshold={0.45} background="#000">
      <LensStars lens={offsetDir(EYE_DIR, -0.05, 0.02)} thetaE={1.15 * D2R} time={1} coneDir={EYE_DIR} coneDeg={4.5} count={3800} brightness={6.0} sizeK={3.6}
        bright={[{ dir: MOVED, size: 22 }]} />
    </Stage>
  </EyeFrame>
);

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
          <Big style={{ left: 60, top: 70, fontSize: 132 }}>THIS STAR<br />MOVED</Big>
          <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
            <defs><marker id="ah" markerWidth="8" markerHeight="8" refX="4.5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#e0241b" /></marker></defs>
            <path d="M 620 290 C 820 230, 1030 250, 1140 335" stroke="#e0241b" strokeWidth={15} fill="none" strokeLinecap="round" markerEnd="url(#ah)" style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.8))' }} />
          </svg>
        </>
      )}
      {variant === 'B2' && (
        <>
          <Eyepiece />
          <Big style={{ left: 60, top: 70, fontSize: 132 }}>SOMETHING<br />IS HERE</Big>
          <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
            <defs><marker id="ah2" markerWidth="8" markerHeight="8" refX="4.5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#e0241b" /></marker></defs>
            <path d="M 520 360 C 640 470, 760 520, 830 528" stroke="#e0241b" strokeWidth={15} fill="none" strokeLinecap="round" markerEnd="url(#ah2)" style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.8))' }} />
          </svg>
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
