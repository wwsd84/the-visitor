import React from 'react';
import { Composition } from 'remotion';
import { DevClimax, DevSprites, DevScale, DevSize60, DevGrid, DevGlobes, DevMisc } from './v2/Dev29f';
import '@fontsource/inter/700.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/oswald/500.css';
import '@fontsource/oswald/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/special-elite/400.css';
import '@fontsource/inter/400.css';
import { Pilot } from './Pilot';
import { Thumbnail } from './film/Thumbnail';
import { HoodTest } from './film/HoodTest';
import { KidTest } from './KidTest';
import { StargazeTest } from './StargazeTest';
import { RigProbe } from './RigProbe';
import { DirectedClip } from './DirectedClip';
import { MocapTest } from './MocapTest';
import { Shot01 } from './Shot01';
import { ShotTest } from './film/ShotTest';
import { SceneTest } from './film/SceneTest';
import { FullFilm } from './full/FullFilm';
import * as FULL from './full/timeline';
import { SixHours } from './v2/SixHours';
import { SixThumb } from './v2/Thumb';
import * as V2 from './v2/timeline';
import { TelescopeProbe } from './film/TelescopeProbe';
import { Visitor } from './film/Visitor';
import * as VSTORY from './film/story';
import { DURATION, FPS } from './story';

export const Root: React.FC = () => (
  <>
    <Composition id="HoodTest" component={HoodTest} durationInFrames={1} fps={FPS} width={1920} height={1080} />
    <Composition id="Thumbnail" component={Thumbnail} durationInFrames={1} fps={FPS} width={1920} height={1080} defaultProps={{ variant: "A" as const }} />
    <Composition id="Pilot" component={Pilot} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Composition id="StargazeTest" component={StargazeTest} durationInFrames={2} fps={FPS} width={1920} height={1080} />
    <Composition id="Visitor" component={Visitor} durationInFrames={VSTORY.DURATION} fps={VSTORY.FPS} width={1920} height={1080} />
    <Composition id="TelescopeProbe" component={TelescopeProbe} durationInFrames={2} fps={FPS} width={960} height={540} />
    <Composition id="FullFilm" component={FullFilm} durationInFrames={FULL.DURATION} fps={FULL.FPS} width={1920} height={1080} />
    <Composition id="SixThumb" component={SixThumb} durationInFrames={1} fps={30} width={1920} height={1080} defaultProps={{ variant: "A" as const }} />
    <Composition id="SixHours" component={SixHours} durationInFrames={V2.DURATION} fps={V2.FPS} width={1920} height={1080} />
    <Composition id="DevClimax" component={DevClimax} durationInFrames={228} fps={30} width={1920} height={1080} />
      <Composition id="DevSprites" component={DevSprites} durationInFrames={6} fps={30} width={1600} height={1600} />
      <Composition id="DevScale" component={DevScale} durationInFrames={150} fps={30} width={1920} height={1080} />
      <Composition id="DevSize60" component={DevSize60} durationInFrames={450} fps={30} width={1920} height={1080} />
      <Composition id="DevGrid" component={DevGrid} durationInFrames={400} fps={30} width={1920} height={1080} />
      <Composition id="DevGlobes" component={DevGlobes} durationInFrames={700} fps={30} width={1920} height={1080} />
      <Composition id="DevMisc" component={DevMisc} durationInFrames={1020} fps={30} width={1920} height={1080} />
    <Composition id="SixHoursClean" component={SixHours} durationInFrames={V2.DURATION} fps={V2.FPS} width={1920} height={1080} defaultProps={{ clean: true }} />
    <Composition id="SceneTest" component={SceneTest} durationInFrames={600} fps={FPS} width={1920} height={1080} defaultProps={{ scene: 'galaxy' }} />
    <Composition id="ShotTest" component={ShotTest} durationInFrames={240} fps={FPS} width={1920} height={1080} defaultProps={{ shot: 'lookup' }} />
    <Composition id="Shot01" component={Shot01} durationInFrames={180} fps={FPS} width={1920} height={1080} />
    <Composition id="MocapTest" component={MocapTest} durationInFrames={600} fps={FPS} width={1280} height={720} defaultProps={{ clip: 'idle' }} />
    <Composition id="DirectedClip" component={DirectedClip} durationInFrames={180} fps={FPS} width={1920} height={1080} />
    <Composition id="RigProbe" component={RigProbe} durationInFrames={4} fps={FPS} width={960} height={540} />
    <Composition id="KidTest" component={KidTest} durationInFrames={1} fps={FPS} width={1920} height={1080} />
  </>
);
