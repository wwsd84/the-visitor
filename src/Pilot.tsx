import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Audio, staticFile, getStaticFiles } from 'remotion';
import { SHOTS } from './story';
import { SceneBackyard, SceneEarth, SceneHook, SceneReveal, SceneSystem } from './scenes/Scenes';
import { Overlay } from './ui/Overlay';
import { useTexturesReady } from './scenes/photoPlanets';

const SCENES: Record<string, React.FC> = {
  hook: SceneHook, reveal: SceneReveal, system: SceneSystem, earth: SceneEarth, backyard: SceneBackyard,
};

const Fade: React.FC<{ dur: number; children: React.ReactNode }> = ({ dur, children }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 12, dur - 12, dur], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

const has = (name: string) => getStaticFiles().some((f) => f.name === name);

export const Pilot: React.FC = () => {
  const ready = useTexturesReady();
  if (!ready) return null;
  return (
  <AbsoluteFill style={{ backgroundColor: '#000' }}>
    {SHOTS.map((s) => {
      const Scene = SCENES[s.id];
      return (
        <Sequence key={s.id} from={s.from} durationInFrames={s.dur} name={s.id}>
          <Fade dur={s.dur}>
            <Scene />
          </Fade>
        </Sequence>
      );
    })}
    <Overlay />
    {has('voiceover.mp3') && <Audio src={staticFile('voiceover.mp3')} />}
    {has('music.mp3') && <Audio src={staticFile('music.mp3')} volume={0.28} />}
  </AbsoluteFill>
  );
};
