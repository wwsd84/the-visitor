import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from './scenes/Stage';
import { ContactShadow, Model, PhotoWorld } from './scenes/Stargaze';
import { BlackHole } from './scenes/parts';
import { useAssetsReady } from './lib/assets';

export const StargazeTest: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  if (!ok) return null;
  const views = [
    // Low, behind and to the side, looking past them up into the sky
    { pos: [-1.9, 0.55, 2.3], target: [0.4, 1.7, -2], rot: 2.6 },
    // Wider: the pair and telescope under the stars
    { pos: [2.6, 1.0, 2.6], target: [0.2, 1.3, 0], rot: 3.6 },
  ];
  const v = views[f] ?? views[0];
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: v.pos as [number, number, number], target: v.target as [number, number, number], fov: 40 }} bloom={0.2} bloomThreshold={8}>
        <PhotoWorld name="satara_night_4k.hdr" exposure={0.5} rotation={v.rot} />
        <Model file="sketchfab/mother_child.glb" height={1.68} position={[0, 0, 0]} rotationY={2.4} />
        <ContactShadow position={[0, 0, 0]} size={1.3} />
        <Model file="sketchfab/telescope.glb" height={1.35} position={[0.95, 0, -0.35]} rotationY={-0.9} />
        <ContactShadow position={[0.95, 0, -0.35]} size={1.1} opacity={0.55} />
        <group position={[6, 16, -28]}>
          <BlackHole time={1} scale={0.4} intensity={0.45} />
        </group>
      </Stage>
    </AbsoluteFill>
  );
};
