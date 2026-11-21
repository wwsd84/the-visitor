import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from './scenes/Stage';
import { NightLandscape, SilhouetteModel, TwilightSky } from './scenes/Silhouette';
import { BlackHole, Starfield } from './scenes/parts';
import { useAssetsReady } from './lib/assets';

export const StargazeTest: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  if (!ok) return null;
  const views = [
    { pos: [-1.6, 0.45, 3.2], target: [0.3, 1.9, -3] },
    { pos: [3.2, 0.3, 1.2], target: [0, 1.6, -2] },
  ];
  const v = views[f] ?? views[0];
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: v.pos as [number, number, number], target: v.target as [number, number, number], fov: 42 }} bloom={0.7} bloomThreshold={0.9} background="#000">
        <TwilightSky glowDir={0.5} />
        <Starfield time={1} count={12000} radius={700} brightness={1.1} />
        <NightLandscape />
        <SilhouetteModel file="sketchfab/mother_child.glb" height={1.68} rotationY={2.4} />
        <SilhouetteModel file="sketchfab/telescope.glb" height={1.35} position={[0.95, 0, -0.35]} rotationY={-0.9} />
        <group position={[8, 22, -40]}>
          <BlackHole time={1} scale={0.6} intensity={0.6} />
        </group>
      </Stage>
    </AbsoluteFill>
  );
};
