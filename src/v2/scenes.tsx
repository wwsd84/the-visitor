import { ShotControlRoom } from './ControlRoom';
import { ShotCutaway } from './Cutaway';
import { ShotScale2D } from './ScaleChart';
import React from 'react';
import { ShotBlink, ShotHeadOn, ShotStaticStrip, ShotBlinkMiss, ShotBookend } from './Survey';
import { TwilightDome } from './Archive';
import { cueIn } from './Diagrams';
import * as RR from './RealRoom';
import { ShotConsoleBlink } from './BlinkMacro';
import { ShotCityTimelapse } from './CityTimelapse';
import { ShotAirburstCut } from './WindowLight';
import { ShotBlastWave } from './BlastWave';
import { DashcamReal, ShotDartFlight } from './Archive';
import * as D from './Diagrams';
import { ShotDomes, ShotRubin } from './Places';
import * as I from './Impact';
import { ShotTunguskaMap } from './TunguskaMap';
import { ShotDart } from './Dart';
import { ShotColdOpen, ShotColdOpenP } from './ColdOpen';
import * as PS from './PlateShots';
import { ShotTitleFx } from './Title';
import { ShotRelayGlobe, ShotCorridorGlobe, ShotImpactGlobe, ShotAtlasGlobe } from './Globe';
import { ShotHeadOn3D, ShotBlindSun3D, ShotEarthMoon3D, ShotLineup, ShotSurveyor3D, ShotProbability3D, ShotTrajectory3D, ShotPercent3D, ShotRockFromSun } from './Space3D';
import * as DS from './DataShots';

/** Shot id → scene. Shots missing here render as a labelled placeholder (see SixHours.tsx). */
export type SceneFC = React.FC<{ dur: number }>;
export const SCENES: Record<string, SceneFC> = {
  coldOpen: ({ dur }) => <ShotColdOpenP dur={dur} />,
  roomReturn: ({ dur }) => <ShotColdOpenP dur={dur} mode="return" />,
  dashcam: ({ dur }) => <DashcamReal dur={dur} />,
  blink: ({ dur }) => <ShotBlink dur={dur} />,
  trajectory: ({ dur }) => <ShotTrajectory3D dur={dur} />,
  headOn: ({ dur }) => <ShotHeadOn3D dur={dur} />,
  staticDot: ({ dur }) => <ShotStaticStrip dur={dur} />,
  blink2: ({ dur }) => <ShotBlink dur={dur} twilight />,
  blinkMiss: ({ dur }) => <ShotBlinkMiss dur={dur} />,
  bookend: ({ dur }) => <ShotBookend dur={dur} cue={(t, d) => cueIn('bookend', t, d)} />,
  controlRoom: ({ dur }) => <RR.ShotControlExterior dur={dur} />,
  controlRoom2: ({ dur }) => <ShotConsoleBlink dur={dur} />,
  observerWatch: ({ dur }) => <RR.ShotDeskDay dur={dur} />,
  dawnNormal: ({ dur }) => <RR.ShotRoomToday dur={dur} />,
  title: ({ dur }) => <ShotTitleFx dur={dur} />,
  impactMap: ({ dur }) => <ShotImpactGlobe dur={dur} />,
  scale: ({ dur }) => <ShotScale2D dur={dur} />,  // round 29c: a true-scale chart (was CG scans on a plate)
  blindSun: ({ dur }) => <ShotBlindSun3D dur={dur} />,
  ok2019: ({ dur }) => <ShotEarthMoon3D dur={dur} />,
  okMiss: ({ dur }) => <ShotEarthMoon3D dur={dur} miss />,
  size60: ({ dur }) => <ShotScale2D dur={dur} big />,
  sunApproach: ({ dur }) => <ShotRockFromSun dur={dur} />,
  neocp: ({ dur }) => <ShotControlRoom dur={dur} mode="list" />,  // round 29c: the list on the control-room monitor (the flat table scored 4)
  probability: ({ dur }) => <ShotProbability3D dur={dur} />,
  corridor: ({ dur }) => <ShotCorridorGlobe dur={dur} />,
  dartCompare: ({ dur }) => <ShotDartFlight dur={dur} c3={cueIn('dartCompare', 'With three hours', 261)} tenAt={cueIn('dartCompare', 'The last time', 24) + 150} />,  // round 29c: real DART footage (the bar zoom scored 4)
  phoneAlert: ({ dur }) => <ShotColdOpenP dur={dur} alert />,
  atlas: ({ dur }) => <ShotAtlasGlobe dur={dur} />,
  percent: ({ dur }) => <ShotPercent3D dur={dur} />,
  credits: ({ dur }) => <D.ShotCredits dur={dur} />,
  dawnDomes: ({ dur }) => <TwilightDome dur={dur} />,  // round 29b: a real survey telescope (it was Paranal's VLT)
  domesClose: ({ dur }) => <ShotDomes dur={dur} mode="close" />,
  rubin: ({ dur }) => <ShotRubin dur={dur} />,
  cityPhones: ({ dur }) => <ShotCityTimelapse dur={dur} />,
  tc3: ({ dur }) => <PS.ShotDesertTrailP dur={dur} />,
  chelyabinsk: ({ dur }) => <PS.ShotChelyabinskP dur={dur} />,
  window: ({ dur }) => <PS.ShotWindowP dur={dur} />,
  emptyRoom: ({ dur }) => <ShotCutaway dur={dur} />,  // round 29c: the cutaway (the corridor plate scored 3)
  // emptyRoomOld: ShotShelter (round 29b)  // round 29b: the empty room, then the people, safe in the corridor
  airburst: ({ dur }) => <ShotAirburstCut dur={dur} />,
  shockwave: ({ dur }) => <ShotBlastWave dur={dur} />,
  tunguska: ({ dur }) => <ShotTunguskaMap dur={dur} />,
  nightEarth: ({ dur }) => <ShotRelayGlobe dur={dur} />,
  surveyor: ({ dur }) => <ShotSurveyor3D dur={dur} />,
  dart: ({ dur }) => <ShotDart dur={dur} />,
};
