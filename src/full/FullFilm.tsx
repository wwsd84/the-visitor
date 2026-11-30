import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Audio, staticFile, getStaticFiles } from 'remotion';
import * as TL from './timeline';
import * as S from './Scenes2';
import { SceneGalaxy } from '../scenes/Galaxy';
import { SceneReveal, SceneSystem } from '../scenes/Scenes';
import { ShotLookUp, ShotFinal } from '../film/BoyShots';
import { DocOverlay } from '../ui/DocOverlay';
import { SceneCrustDiagram, Credits } from './Diagrams';
import { FlashForward, GalaxyContinued, HubbleEvidence } from './NewScenes';
import { SceneCityScale, SceneObservatories, SceneCoast, SceneRooftops } from './Remake';
const DUR_OF = (id: string) => TL.SHOTS.find((s) => s.id === id)?.dur ?? 0;
import { useAssetsReady } from '../lib/assets';

type SceneFC = React.FC<{ dur: number }>;
const SCENES: Record<string, SceneFC> = {
  eyeMoved: ({ dur }) => <S.EyeLens dur={dur} mode="moved" />,
  lookup: () => <ShotLookUp meteor={70} />,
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

/** Colour plan per act: cold blue (discovery) → amber (approach) → red-hot (closest) → washed dawn (after). */
const GRADE: Record<string, [string, number, React.CSSProperties['mixBlendMode']]> = {};
const ACTS: [string[], [string, number, React.CSSProperties['mixBlendMode']]][] = [
  [['flash', 'eyeMoved', 'lookup', 'eyeRing', 'galaxy', 'hubble', 'galaxyMany', 'reveal', 'city', 'spaghetti', 'eyeLine', 'path', 'observatory', 'comets', 'newLight'], ['#2f5cff', 0.10, 'soft-light']],
  [['system', 'neptune', 'saturn', 'jupiter', 'earthVisitor', 'earthNight', 'coast', 'crust'], ['#ff9a3c', 0.12, 'soft-light']],
  [['skyBends', 'rooftops', 'moonOrbit', 'earthOrbit', 'recede'], ['#ff3a1e', 0.14, 'soft-light']],
  [['earthOrbitAfter', 'yardComets', 'moonrise'], ['#dfe8ff', 0.06, 'screen']],
];
for (const [ids, g] of ACTS) for (const id of ids) GRADE[id] = g;
/** Handheld shake (px) where gravity hits, and a slow roll drift (deg) as it closes in. */
const SHAKE: Record<string, number> = { skyBends: 5, crust: 3, coast: 1.5, rooftops: 2 };
const ROLL: Record<string, [number, number]> = { reveal: [0, 1.2], earthVisitor: [0, 0.8], recede: [1.5, 0] };
const Camera: React.FC<{ id: string; dur: number; children: React.ReactNode }> = ({ id, dur, children }) => {
  const f = useCurrentFrame();
  const a = SHAKE[id] ?? 0; const r = ROLL[id];
  const n = (k: number) => Math.sin(f * 0.9 + k) * 0.6 + Math.sin(f * 2.3 + k * 1.7) * 0.3 + Math.sin(f * 5.1 + k * 0.4) * 0.1;
  const rot = r ? r[0] + (r[1] - r[0]) * (f / dur) : 0;
  const ramp = id === 'skyBends' ? interpolate(f, [30, 90, dur - 60, dur], [0.3, 1, 1, 0.2], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
  if (!a && !r) return <>{children}</>;
  return <AbsoluteFill style={{ transform: `translate(${n(1) * a * ramp}px, ${n(2) * a * ramp}px) rotate(${rot + n(3) * a * ramp * 0.03}deg) scale(${1 + (a ? 0.012 : 0) + Math.abs(rot) * 0.012})` }}>{children}</AbsoluteFill>;
};
const Grade: React.FC<{ id: string }> = ({ id }) => {
  const g = GRADE[id]; if (!g) return null;
  return <AbsoluteFill style={{ backgroundColor: g[0], opacity: g[1], mixBlendMode: g[2], pointerEvents: 'none' }} />;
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
              <Camera id={s.id} dur={s.dur}><Scene dur={s.dur} /></Camera>
              <Grade id={s.id} />
            </Fade>
          </Sequence>
        );
      })}
      <DocOverlay CLOCK={TL.CLOCK} CARDS={TL.CARDS} />
      {has('full_mix.m4a') && <Audio src={staticFile('full_mix.m4a')} />}
    </AbsoluteFill>
  );
};
