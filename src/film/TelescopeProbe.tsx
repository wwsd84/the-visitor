import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Model } from '../scenes/Stargaze';
import { useAssetsReady } from '../lib/assets';

const Arrow: React.FC<{ to: [number, number, number]; color: string }> = ({ to, color }) => (
  <mesh position={[to[0] / 2, to[1] / 2 + 0.01, to[2] / 2]} rotation={[to[2] ? Math.PI / 2 : 0, 0, to[0] ? -Math.PI / 2 : 0]}>
    <cylinderGeometry args={[0.02, 0.02, Math.hypot(...to), 8]} />
    <meshBasicMaterial color={color} />
  </mesh>
);

export const TelescopeProbe: React.FC = () => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  if (!ok) return null;
  const cams: { pos: [number, number, number]; target: [number, number, number] }[] = [
    { pos: [0, 4, 0.001], target: [0, 0, 0] }, { pos: [2.2, 0.9, 0], target: [0, 0.85, 0] },
  ];
  return (
    <AbsoluteFill>
      <Stage cam={{ ...cams[f % 2], fov: 40 }} bloom={0} background="#9aa4b8">
        <hemisphereLight args={['#fff', '#444', 1.6]} />
        <Model file="sketchfab/telescope.glb" height={1.3} />
        <Arrow to={[1, 0, 0]} color="red" />
        <Arrow to={[0, 0, 1]} color="blue" />
        {[[0, 0.86, 0.36, 'red'], [0, 0.95, 0.2, 'yellow'], [0, 1.2, -0.25, 'lime']].map(([x, y, z, c]) => (
          <mesh key={String(c)} position={[x as number, y as number, z as number]}>
            <sphereGeometry args={[0.03, 12, 8]} />
            <meshBasicMaterial color={c as string} />
          </mesh>
        ))}
      </Stage>
    </AbsoluteFill>
  );
};
