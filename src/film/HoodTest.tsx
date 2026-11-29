import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Model } from '../scenes/Stargaze';
import { useAssetsReady } from '../lib/assets';

/** Line-up of the neighbourhood models, each seen from +z, to read their default facing. */
export const HoodTest: React.FC = () => {
  const ok = useAssetsReady();
  if (!ok) return null;
  const files = ['house_american', 'house_suburban', 'house_raised', 'house_victorian', 'trees', 'street_lamp'];
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: [0, 8, 46], target: [0, 4, 0], fov: 50 }} bloom={0.2} bloomThreshold={1} background="#8090a0">
        <hemisphereLight args={['#ffffff', '#444444', 1.6]} />
        <directionalLight position={[10, 20, 30]} intensity={2.5} />
        {files.map((f, i) => <Model key={f} file={`sketchfab/${f}.glb`} height={f === 'street_lamp' ? 5 : f === 'trees' ? 8 : 7} position={[-30 + i * 12, 0, 0]} />)}
      </Stage>
    </AbsoluteFill>
  );
};
