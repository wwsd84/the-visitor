import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from './scenes/Stage';
import { PhotoWorld } from './scenes/Stargaze';
import { BlackHole } from './scenes/parts';
import { useAssetsReady } from './lib/assets';

// Real night photo, camera looking up toward the Milky Way; the visitor is a smudge.
export const StargazeTest: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  if (!ok) return null;
  const rot = [0.6, 2.2][f] ?? 0.6;
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [0, 1.6, 0], target: [0, 4.2, -10], fov: 50 }} bloom={0.25} bloomThreshold={6}>
        <PhotoWorld name="satara_night_4k.hdr" exposure={0.5} rotation={rot} />
        <group position={[-9, 22, -45]}>
          <BlackHole time={1} scale={0.4} intensity={0.45} />
        </group>
      </Stage>
    </AbsoluteFill>
  );
};
