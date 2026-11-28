import React from 'react';
import { useAssetsReady } from '../lib/assets';
import { SceneGalaxy } from '../scenes/Galaxy';
import * as S from '../full/Scenes2';
const D = 300;
const MAP: Record<string, React.FC> = {
  galaxy: () => <SceneGalaxy dur={D} />,
  eyeMoved: () => <S.EyeLens dur={D} mode="moved" />, eyeRing: () => <S.EyeLens dur={D} mode="ring" />, eyeLine: () => <S.EyeLens dur={D} mode="line" />,
  title: () => <S.TitleCard dur={D} />, saturn: () => <S.SceneSaturn dur={D} />, neptune: () => <S.SceneNeptune dur={D} />,
  path: () => <S.ScenePath dur={D} />, jupiter: () => <S.SceneJupiter dur={D} />, moonOrbit: () => <S.SceneMoonOrbit dur={D} />,
  earthOrbit: () => <S.SceneEarthOrbit dur={D} />, comets: () => <S.SceneComets dur={D} />, spaghetti: () => <S.SceneSpaghetti dur={D} />, astroOnly: () => <S.AstroDebug />,
  earthNight: () => <S.SceneEarthNight dur={D} />, earthVisitor: () => <S.SceneEarthVisitor dur={D} />, pullBack: () => <S.ScenePullBack dur={D} />,
  recede: () => <S.SceneRecede dur={D} />, crust: () => <S.SceneCrust dur={D} />, newLight: () => <S.ShotNewLight dur={D} />,
  yardComets: () => <S.ShotYardComets dur={D} />, moonrise: () => <S.ShotMoonrise dur={D} />, skyBends: () => <S.ShotSkyBends dur={D} />,
};
export const SceneTest: React.FC<{ scene: string }> = ({ scene }) => {
  const ok = useAssetsReady();
  if (!ok) return null;
  const C = MAP[scene];
  return C ? <C /> : null;
};
