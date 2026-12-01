import React from 'react';
import { ShotBlink, ShotTrajectory, ShotHeadOn } from './Survey';
import { ShotControlRoom } from './ControlRoom';
import * as D from './Diagrams';
import { ShotDomes, ShotRubin, ShotCityPhones } from './Places';
import * as I from './Impact';
import { ShotDart } from './Dart';
import { ShotColdOpen } from './ColdOpen';
import { ShotDashcam } from './Dashcam';
import { ShotTitleFx } from './Title';
import { ShotRelayGlobe, ShotCorridorGlobe, ShotImpactGlobe, ShotAtlasGlobe } from './Globe';
import { ShotBlindSun3D, ShotEarthMoon3D, ShotLineup, ShotSurveyor3D, ShotProbability3D } from './Space3D';

/** Shot id → scene. Shots missing here render as a labelled placeholder (see SixHours.tsx). */
export type SceneFC = React.FC<{ dur: number }>;
export const SCENES: Record<string, SceneFC> = {
  coldOpen: ({ dur }) => <ShotColdOpen dur={dur} />,
  dashcam: ({ dur }) => <ShotDashcam dur={dur} />,
  blink: ({ dur }) => <ShotBlink dur={dur} />,
  trajectory: ({ dur }) => <ShotTrajectory dur={dur} />,
  headOn: ({ dur }) => <ShotHeadOn dur={dur} />,
  staticDot: ({ dur }) => <ShotHeadOn dur={dur} only="static" />,
  blink2: ({ dur }) => <ShotBlink dur={dur} twilight />,
  controlRoom: ({ dur }) => <ShotControlRoom dur={dur} mode="discover" />,
  controlRoom2: ({ dur }) => <ShotControlRoom dur={dur} mode="act3" />,
  observerWatch: ({ dur }) => <ShotControlRoom dur={dur} mode="watch" />,
  dawnNormal: ({ dur }) => <ShotControlRoom dur={dur} mode="dawn" />,
  title: ({ dur }) => <ShotTitleFx dur={dur} />,
  impactMap: ({ dur }) => <ShotImpactGlobe dur={dur} />,
  scale: ({ dur }) => <ShotLineup dur={dur} />,
  blindSun: ({ dur }) => <ShotBlindSun3D dur={dur} />,
  ok2019: ({ dur }) => <ShotEarthMoon3D dur={dur} />,
  okMiss: ({ dur }) => <ShotEarthMoon3D dur={dur} miss />,
  size60: ({ dur }) => <ShotLineup dur={dur} big />,
  sunApproach: ({ dur }) => <ShotBlindSun3D dur={dur} fiction />,
  neocp: ({ dur }) => <D.ShotNeocp dur={dur} />,
  probability: ({ dur }) => <ShotProbability3D dur={dur} />,
  corridor: ({ dur }) => <ShotCorridorGlobe dur={dur} />,
  dartCompare: ({ dur }) => <D.ShotDartCompare dur={dur} />,
  phoneAlert: ({ dur }) => <ShotColdOpen dur={dur} alert />,
  atlas: ({ dur }) => <ShotAtlasGlobe dur={dur} />,
  percent: ({ dur }) => <D.ShotPercent dur={dur} />,
  credits: ({ dur }) => <D.ShotCredits dur={dur} />,
  dawnDomes: ({ dur }) => <ShotDomes dur={dur} mode="open" />,
  domesClose: ({ dur }) => <ShotDomes dur={dur} mode="close" />,
  rubin: ({ dur }) => <ShotRubin dur={dur} />,
  cityPhones: ({ dur }) => <ShotCityPhones dur={dur} />,
  tc3: ({ dur }) => <I.ShotDesertTrail dur={dur} />,
  chelyabinsk: ({ dur }) => <I.ShotChelyabinsk dur={dur} />,
  window: ({ dur }) => <I.ShotWindow dur={dur} />,
  emptyRoom: ({ dur }) => <I.ShotWindow dur={dur} empty />,
  airburst: ({ dur }) => <I.ShotAirburst dur={dur} />,
  shockwave: ({ dur }) => <I.ShotShockwave dur={dur} />,
  tunguska: ({ dur }) => <I.ShotTunguska dur={dur} />,
  nightEarth: ({ dur }) => <ShotRelayGlobe dur={dur} />,
  surveyor: ({ dur }) => <ShotSurveyor3D dur={dur} />,
  dart: ({ dur }) => <ShotDart dur={dur} />,
};
