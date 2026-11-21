import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from './scenes/Stage';
import { RiggedFigure } from './scenes/Rigged';
import { P_POINT } from './scenes/directing';
import { useAssetsReady } from './lib/assets';

const CAMS: [number, number, number][] = [[1.0, 1.4, 3.4], [3.2, 1.4, 0.4], [-2.6, 1.4, 2.2], [0.3, 2.3, 1.2]];
export const RigProbe: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  if (!ok) return null;
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: CAMS[f % 4], target: [0, f % 4 === 3 ? 1.9 : 1.3, 0], fov: f % 4 === 3 ? 30 : 40 }} bloom={0} background="#9aa4b8">
        <hemisphereLight args={['#fff', '#444', 1.5]} />
        <directionalLight position={[2, 3, 4]} intensity={1.5} />
        <RiggedFigure file="sketchfab/man_rigged.glb" height={1.82} pose={P_POINT} silhouette={false} />
      </Stage>
    </AbsoluteFill>
  );
};
