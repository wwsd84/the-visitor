import React from 'react';
import { useAssetsReady } from '../lib/assets';
import { SceneGalaxy } from '../scenes/Galaxy';
export const SceneTest: React.FC<{ scene: string }> = ({ scene }) => {
  const ok = useAssetsReady();
  if (!ok) return null;
  return scene === 'galaxy' ? <SceneGalaxy /> : null;
};
