import React from 'react';
import { useAssetsReady } from '../lib/assets';
import { ShotFinal, ShotKneel, ShotLookUp } from './BoyShots';
import { SceneRooftops } from '../full/NewScenes';
import { ShotNewLight } from '../full/Scenes2';
import { Stage } from '../scenes/Stage';
import { MocapCharacter } from '../scenes/Mocap';
const AdultTest: React.FC = () => (
  <Stage cam={{ pos: [2.2, 1.2, 3.2], target: [0, 1.0, 0], fov: 40 }} bloom={0.2} bloomThreshold={1} background="#6b7890">
    <hemisphereLight args={['#ffffff', '#333344', 1.4]} /><directionalLight position={[3, 5, 4]} intensity={2.4} />
    <MocapCharacter file="sketchfab/man_rigged.glb" height={1.8} source="mixamo/Standing_Idle.fbx" time={1} plaster lockXZ rotationY={0.3} relaxHands={0.3} lookAt={{ target: [0.6, 3, 2], weight: 1 }} audit="adult" />
  </Stage>
);
export const ShotTest: React.FC<{ shot: string }> = ({ shot }) => {
  const ok = useAssetsReady();
  if (!ok) return null;
  return (
    <>
      {shot === 'adult' ? <AdultTest /> : shot === 'kneelEye' ? <ShotKneel /> : shot === 'roof' ? <SceneRooftops dur={312} /> : shot === 'newLight' ? <ShotNewLight dur={378} /> : shot === 'kneel' ? <ShotKneel /> : shot === 'final' ? <ShotFinal /> : <ShotLookUp />}
      <div id="audit" style={{ position: 'absolute', left: 16, bottom: 16, right: 16, color: '#7CFC9A', font: '22px monospace', background: 'rgba(0,0,0,0.6)', padding: 8 }} />
    </>
  );
};
