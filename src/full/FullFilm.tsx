import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Audio, staticFile, getStaticFiles } from 'remotion';
import * as TL from './timeline';
import * as S from './Scenes2';
import { SceneGalaxy } from '../scenes/Galaxy';
import { SceneReveal, SceneSystem } from '../scenes/Scenes';
import { ShotLookUp, ShotFinal } from '../film/BoyShots';
import { DocOverlay } from '../ui/DocOverlay';
import { SceneCrustDiagram, Credits } from './Diagrams';
import { FlashForward, GalaxyContinued, HubbleEvidence, SceneCityScale, SceneObservatories, SceneCoast, SceneRooftops } from './NewScenes';
const DUR_OF = (id: string) => TL.SHOTS.find((s) => s.id === id)?.dur ?? 0;
import { useAssetsReady } from '../lib/assets';

type SceneFC = React.FC<{ dur: number }>;
const SCENES: Record<string, SceneFC> = {
  eyeMoved: ({ dur }) => <S.EyeLens dur={dur} mode="moved" />,
  lookup: () => <ShotLookUp />,
  eyeRing: ({ dur }) => <S.EyeLens dur={dur} mode="ring" />,
  title: ({ dur }) => <S.TitleCard dur={dur} />,
  flash: ({ dur }) => <FlashForward dur={dur} />,
  galaxy: () => <GalaxyContinued offset={0} total={DUR_OF('galaxy') + DUR_OF('galaxyMany')} />,
  hubble: ({ dur }) => <HubbleEvidence dur={dur} />,
  galaxyMany: () => <GalaxyContinued offset={DUR_OF('galaxy')} total={DUR_OF('galaxy') + DUR_OF('galaxyMany')} />,
  city: ({ dur }) => <SceneCityScale dur={dur} />,
  observatory: ({ dur }) => <SceneObservatories dur={dur} />,
  coast: ({ dur }) => <SceneCoast dur={dur} />,
  rooftops: ({ dur }) => <SceneRooftops dur={dur} />,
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
  crust: ({ dur }) => <SceneCrustDiagram dur={dur} />,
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
  credits: ({ dur }) => <Credits dur={dur} />,
};

const Fade: React.FC<{ dur: number; children: React.ReactNode; inF: number; outF: number }> = ({ dur, children, inF, outF }) => {
  const f = useCurrentFrame();
  const c = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
  const o = (inF > 0 ? interpolate(f, [0, inF], [0, 1], c) : 1) * (outF > 0 ? interpolate(f, [dur - outF, dur], [1, 0], c) : 1);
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
        const next = TL.SHOTS[i + 1]?.id;
        const inF = i === 0 ? 24 : s.id === 'title' || s.id === 'credits' ? 0 : TL.SHOTS[i - 1]?.id === 'title' ? 12 : 0;
        const outF = s.id === 'credits' ? 0 : next === 'credits' ? 45 : next === 'title' ? 10 : 0;
        return (
          <Sequence key={i} from={s.from} durationInFrames={s.dur} name={s.id}>
            <Fade dur={s.dur} inF={inF} outF={outF}>
              <Scene dur={s.dur} />
            </Fade>
          </Sequence>
        );
      })}
      <DocOverlay CLOCK={TL.CLOCK} CARDS={TL.CARDS} />
      {has('full_mix.m4a') && <Audio src={staticFile('full_mix.m4a')} />}
    </AbsoluteFill>
  );
};
