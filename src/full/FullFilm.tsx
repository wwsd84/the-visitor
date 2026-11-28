import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Audio, staticFile, getStaticFiles } from 'remotion';
import * as TL from './timeline';
import * as S from './Scenes2';
import { SceneGalaxy } from '../scenes/Galaxy';
import { SceneReveal, SceneSystem } from '../scenes/Scenes';
import { ShotLookUp, ShotFinal } from '../film/BoyShots';
import { Overlay } from '../ui/Overlay';
import { useAssetsReady } from '../lib/assets';

type SceneFC = React.FC<{ dur: number }>;
const SCENES: Record<string, SceneFC> = {
  eyeMoved: ({ dur }) => <S.EyeLens dur={dur} mode="moved" />,
  lookup: () => <ShotLookUp />,
  eyeRing: ({ dur }) => <S.EyeLens dur={dur} mode="ring" />,
  title: ({ dur }) => <S.TitleCard dur={dur} />,
  galaxy: ({ dur }) => <SceneGalaxy dur={dur} />,
  reveal: () => <SceneReveal />,
  spaghetti: ({ dur }) => <S.SceneSpaghetti dur={dur} />,
  eyeLine: ({ dur }) => <S.EyeLens dur={dur} mode="line" />,
  path: ({ dur }) => <S.ScenePath dur={dur} />,
  comets: ({ dur }) => <S.SceneComets dur={dur} />,
  newLight: ({ dur }) => <S.ShotNewLight dur={dur} />,
  system: () => <SceneSystem />,
  neptune: ({ dur }) => <S.SceneNeptune dur={dur} />,
  saturn: ({ dur }) => <S.SceneSaturn dur={dur} />,
  jupiter: ({ dur }) => <S.SceneJupiter dur={dur} />,
  earthVisitor: ({ dur }) => <S.SceneEarthVisitor dur={dur} />,
  earthNight: ({ dur }) => <S.SceneEarthNight dur={dur} />,
  crust: ({ dur }) => <S.SceneCrust dur={dur} />,
  skyBends: ({ dur }) => <S.ShotSkyBends dur={dur} />,
  moonOrbit: ({ dur }) => <S.SceneMoonOrbit dur={dur} />,
  earthOrbit: ({ dur }) => <S.SceneEarthOrbit dur={dur} />,
  recede: ({ dur }) => <S.SceneRecede dur={dur} />,
  earthOrbitAfter: ({ dur }) => <S.SceneEarthOrbit dur={dur} after />,
  yardComets: ({ dur }) => <S.ShotYardComets dur={dur} />,
  moonrise: ({ dur }) => <S.ShotMoonrise dur={dur} />,
  final: () => <ShotFinal />,
  pullBack: ({ dur }) => <S.ScenePullBack dur={dur} />,
  lookupEnd: () => <ShotLookUp />,
};

const Fade: React.FC<{ dur: number; children: React.ReactNode; inF: number; outF: number }> = ({ dur, children, inF, outF }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, inF, dur - outF, dur], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

const has = (n: string) => getStaticFiles().some((f) => f.name === n);

export const FullFilm: React.FC = () => {
  const ready = useAssetsReady();
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {TL.SHOTS.map((s, i) => {
        const Scene = SCENES[s.id];
        const hard = s.id === 'title' || TL.SHOTS[i - 1]?.id === 'title';
        return (
          <Sequence key={i} from={s.from} durationInFrames={s.dur} name={s.id}>
            <Fade dur={s.dur} inF={i === 0 ? 24 : hard ? 2 : 8} outF={i === TL.SHOTS.length - 1 ? 45 : s.id === 'title' ? 2 : 8}>
              <Scene dur={s.dur} />
            </Fade>
          </Sequence>
        );
      })}
      <Overlay data={TL} />
      {has('full_mix.m4a') && <Audio src={staticFile('full_mix.m4a')} />}
    </AbsoluteFill>
  );
};
