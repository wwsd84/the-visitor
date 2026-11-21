import React from 'react';
import { useAssetsReady } from '../lib/assets';
import { ShotFinal, ShotKneel, ShotLookUp } from './BoyShots';
export const ShotTest: React.FC<{ shot: string }> = ({ shot }) => {
  const ok = useAssetsReady();
  if (!ok) return null;
  return (
    <>
      {shot === 'kneel' ? <ShotKneel /> : shot === 'final' ? <ShotFinal /> : <ShotLookUp />}
      <div id="audit" style={{ position: 'absolute', left: 16, bottom: 16, right: 16, color: '#7CFC9A', font: '22px monospace', background: 'rgba(0,0,0,0.6)', padding: 8 }} />
    </>
  );
};
