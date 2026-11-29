import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../scenes/Stage';
import { MocapCharacter } from '../scenes/Mocap';
import { Model, ContactShadow } from '../scenes/Stargaze';
import { Yard, stage, sideCam } from './BoyShots';
import { useAssetsReady } from '../lib/assets';
import { OSW } from '../ui/DocOverlay';

/**
 * YouTube thumbnail in the Storified idiom: a dark render, the plaster boy small at his telescope,
 * the visitor huge over the rooftops, one bold word with a glow, a red arrow, a red tag.
 */
const ST = stage(Math.PI - 0.55);
const BH: [number, number, number] = [7, 14, -26];
export const Thumbnail: React.FC = () => {
  const ready = useAssetsReady();
  if (!ready) return null;
  const cam = sideCam(ST, -1, 3.2, 3.4, 0.55);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Stage cam={{ pos: cam, target: [2.2, 3.4, -4], fov: 52 }} bloom={1.2} bloomThreshold={0.6} background="#000">
        <Yard f={40} starBright={1.6} bh={{ scale: 2.6, intensity: 1.6, pos: BH }}>
          <MocapCharacter file="sketchfab/toon_boy.glb" height={1.45} source="mixamo/Standing_Idle.fbx" time={1} plaster lockXZ rotationY={ST.yaw} relaxHands={0} lookAt={{ target: BH, weight: 1 }} />
          <ContactShadow size={0.9} opacity={0.6} />
          <Model file="sketchfab/telescope.glb" height={1.3} position={ST.telePos} rotationY={ST.teleYaw} />
        </Yard>
      </Stage>
      <div style={{ position: 'absolute', right: 80, top: 330, fontFamily: OSW, fontWeight: 600, fontSize: 150, lineHeight: 0.95, color: '#fff', letterSpacing: 2, textShadow: '0 0 30px rgba(255,255,255,0.55), 0 6px 30px rgba(0,0,0,0.9)' }}>
        INVISIBLE
      </div>
      <div style={{ position: 'absolute', right: 86, top: 236, background: '#e0241b', color: '#fff', fontFamily: OSW, fontWeight: 600, fontSize: 58, padding: '2px 22px 6px', letterSpacing: 2, boxShadow: '0 6px 24px rgba(0,0,0,0.6)' }}>
        7 SUNS
      </div>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <defs><marker id="ah" markerWidth="8" markerHeight="8" refX="4.5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#e0241b" /></marker></defs>
        <path d="M 1240 520 C 1130 560, 990 520, 900 430" stroke="#e0241b" strokeWidth={16} fill="none" strokeLinecap="round" markerEnd="url(#ah)" style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.7))' }} />
      </svg>
    </AbsoluteFill>
  );
};
