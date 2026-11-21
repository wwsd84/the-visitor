import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from './scenes/Stage';
import { NightLandscape, SilhouetteModel, TwilightSky } from './scenes/Silhouette';
import { RiggedFigure, poseAt } from './scenes/Rigged';
import { P_LOOKUP, P_POINT, P_STAND } from './scenes/directing';
import { BlackHole, Starfield } from './scenes/parts';
import { keys } from './lib/ease';
import { useAssetsReady } from './lib/assets';

// One directed shot: performance keyed to frames, camera moving with it.
export const DirectedClip: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  if (!ok) return null;
  const pose = poseAt(f, [
    { f: 0, pose: P_STAND },
    { f: 40, pose: P_STAND },
    { f: 70, pose: P_LOOKUP },
    { f: 100, pose: P_LOOKUP },
    { f: 125, pose: P_POINT },
  ]);
  // Camera: low, slow push-in on the figure, then tilt up with the arm to the sky.
  const camZ = keys(f, [0, 110], [4.6, 3.4]);
  const camX = keys(f, [0, 180], [-1.9, -1.5]);
  const lookY = keys(f, [0, 105, 165], [1.35, 1.6, 9.5]);
  const lookZ = keys(f, [0, 105, 165], [0, -0.5, -14]);
  const breathe = Math.sin(f * 0.07) * 0.012;
  const glow = interpolate(f, [120, 170], [0.2, 0.75], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [camX, 0.35 + breathe, camZ], target: [0.4, lookY, lookZ], fov: 36 }} bloom={0.8} bloomThreshold={0.9} background="#000">
        <TwilightSky glowDir={0.4} />
        <Starfield time={f / 30} count={12000} radius={700} brightness={1.1} />
        <NightLandscape />
        <RiggedFigure file="sketchfab/man_rigged.glb" height={1.8} pose={pose} rotationY={-0.35} />
        <SilhouetteModel file="sketchfab/telescope.glb" height={1.3} position={[0.85, 0, -0.45]} rotationY={-1.1} />
        <group position={[3, 26, -30]}>
          <BlackHole time={f / 30} scale={0.8} intensity={glow} />
        </group>
      </Stage>
    </AbsoluteFill>
  );
};
