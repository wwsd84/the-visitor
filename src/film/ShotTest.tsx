import React from 'react';
import { useAssetsReady } from '../lib/assets';
import { ShotFinal, ShotKneel, ShotLookUp } from './BoyShots';
export const ShotTest: React.FC<{ shot: string }> = ({ shot }) => {
  const ok = useAssetsReady();
  if (!ok) return null;
  return shot === 'kneel' ? <ShotKneel /> : shot === 'final' ? <ShotFinal /> : <ShotLookUp />;
};
