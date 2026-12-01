import React from 'react';
import { ShotBlink, ShotTrajectory, ShotHeadOn } from './Survey';
import { ShotControlRoom } from './ControlRoom';

/** Shot id → scene. Shots missing here render as a labelled placeholder (see SixHours.tsx). */
export type SceneFC = React.FC<{ dur: number }>;
export const SCENES: Record<string, SceneFC> = {
  blink: ({ dur }) => <ShotBlink dur={dur} />,
  trajectory: ({ dur }) => <ShotTrajectory dur={dur} />,
  headOn: ({ dur }) => <ShotHeadOn dur={dur} />,
  staticDot: ({ dur }) => <ShotHeadOn dur={dur} only="static" />,
  blink2: ({ dur }) => <ShotBlink dur={dur} twilight />,
  controlRoom: ({ dur }) => <ShotControlRoom dur={dur} mode="discover" />,
  controlRoom2: ({ dur }) => <ShotControlRoom dur={dur} mode="act3" />,
  observerWatch: ({ dur }) => <ShotControlRoom dur={dur} mode="watch" />,
  dawnNormal: ({ dur }) => <ShotControlRoom dur={dur} mode="dawn" />,
};
