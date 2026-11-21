import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from './scenes/Stage';
import { RiggedFigure } from './scenes/Rigged';
import { useAssetsReady } from './lib/assets';

// Character look test: each figure front and three-quarter, under moonlight with a warm rim.
export const RigProbe: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  if (!ok) return null;
  const file = 'sketchfab/toon_boy.glb';
  const h = 1.3;
  const cams: [number, number, number][] = [[0, 1.1, 1.1], [0.8, 1.15, 0.8], [0.3, 0.8, 2.2], [-1.4, 0.7, 1.6]];
  const cam = cams[f];
  const tgt = f < 2 ? 1.12 : 0.7;
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: cam, target: [0, tgt, 0], fov: 35 }} bloom={0.2} bloomThreshold={2} background="#0b1224">
        <hemisphereLight args={['#6f86c9', '#10131c', 0.7]} />
        <directionalLight position={[-3, 4, 2]} intensity={1.4} color="#a9c1ff" />
        <directionalLight position={[2.5, 1.5, -2.5]} intensity={2.2} color="#ffb36b" />
        <pointLight position={[0.8, 1.2, 1.5]} intensity={1.2} distance={6} color="#ffd9a8" />
        <RiggedFigure file={file} height={h} pose={{}} silhouette={false} />
      </Stage>
    </AbsoluteFill>
  );
};
