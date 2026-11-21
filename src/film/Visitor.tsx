import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Audio, staticFile, getStaticFiles } from 'remotion';
import * as STORY from './story';
import { SceneEarth, SceneHook, SceneReveal, SceneSystem } from '../scenes/Scenes';
import { Eyepiece } from '../scenes/Tonight';
import { ShotFinal, ShotLookUp } from './BoyShots';
import { Overlay } from '../ui/Overlay';
import { useAssetsReady } from '../lib/assets';

const Eye: React.FC = () => <Eyepiece dur={150} />;
const SCENES: Record<string, React.FC> = {
  eyepiece: Eye, lookup: ShotLookUp, hook: SceneHook, reveal: SceneReveal, system: SceneSystem, earth: SceneEarth, final: ShotFinal,
};

const Fade: React.FC<{ dur: number; children: React.ReactNode; first?: boolean; last?: boolean }> = ({ dur, children, first, last }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, first ? 20 : 8, dur - (last ? 30 : 8), dur], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

const has = (n: string) => getStaticFiles().some((f) => f.name === n);

export const Visitor: React.FC = () => {
  const ready = useAssetsReady();
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {STORY.SHOTS.map((s, i) => {
        const Scene = SCENES[s.id];
        return (
          <Sequence key={s.id} from={s.from} durationInFrames={s.dur} name={s.id}>
            <Fade dur={s.dur} first={i === 0} last={i === STORY.SHOTS.length - 1}><Scene /></Fade>
          </Sequence>
        );
      })}
      <Overlay data={STORY} />
      {has('visitor_mix.m4a') && <Audio src={staticFile('visitor_mix.m4a')} />}
    </AbsoluteFill>
  );
};
