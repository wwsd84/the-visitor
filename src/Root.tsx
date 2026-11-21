import React from 'react';
import { Composition } from 'remotion';
import '@fontsource/inter/700.css';
import '@fontsource/cinzel/700.css';
import { Pilot } from './Pilot';
import { KidTest } from './KidTest';
import { StargazeTest } from './StargazeTest';
import { DURATION, FPS } from './story';

export const Root: React.FC = () => (
  <>
    <Composition id="Pilot" component={Pilot} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Composition id="StargazeTest" component={StargazeTest} durationInFrames={2} fps={FPS} width={1920} height={1080} />
    <Composition id="KidTest" component={KidTest} durationInFrames={1} fps={FPS} width={1920} height={1080} />
  </>
);
