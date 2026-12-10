import { ShotControlRoom } from './ControlRoom';
import { ShotCutaway } from './Cutaway';
import { ShotScale2D, ShotPercentRocks } from './ScaleChart';
import React from 'react';
import { ShotBlink, ShotHeadOn, ShotStaticStrip, ShotBlinkMiss, ShotBookend } from './Survey';
import { TwilightDome } from './Archive';
import { cueIn } from './Diagrams';
import * as RR from './RealRoom';
import { ShotConsoleBlink } from './BlinkMacro';
import { ShotCityTimelapse } from './CityTimelapse';
import { ShotAirburstCut } from './WindowLight';
import { ShotBlastWave } from './BlastWave';
import { DashcamReal, ShotDartFlight, ShotSurveyorIR, ShotIssTrack, ShotDartStill, ShotDartReal } from './Archive';
import * as D from './Diagrams';
import { ShotDomes, ShotRubin } from './Places';
import * as I from './Impact';
import { ShotTunguskaMap } from './TunguskaMap';
import { ShotDart } from './Dart';
import { ShotColdOpen, ShotColdOpenP } from './ColdOpen';
import * as PS from './PlateShots';
import { ShotTitleFx } from './Title';
import { ShotClimax } from './Climax';
import { ShotRelayGlobe, ShotCorridorGlobe, ShotImpactGlobe, ShotAtlasGlobe } from './Globe';
import { ShotHeadOn3D, ShotBlindSun3D, ShotEarthMoon3D, ShotLineup, ShotSurveyor3D, ShotTargetPlot, ShotTrajectory3D, ShotRockFromSun } from './Space3D';
import * as DS from './DataShots';

/** Shot id → scene. Shots missing here render as a labelled placeholder (see SixHours.tsx). */
export type SceneFC = React.FC<{ dur: number }>;
export const SCENES: Record<string, SceneFC> = {
  coldOpen: ({ dur }) => <ShotColdOpenP dur={dur} />,
  roomReturn: ({ dur }) => <ShotClimax dur={dur} />,  // round 29f: the curtain tag, then the burst over the city (it replayed the cold open)
  dashcam: ({ dur }) => <DashcamReal dur={dur} />,
  blink: ({ dur }) => <ShotBlink dur={dur} />,
  trajectory: ({ dur }) => <ShotIssTrack dur={dur} />,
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
  neocp: ({ dur }) => <RR.ShotConsoleNight dur={dur} neocp />,  // round 29d: the list on a real control room's monitor (the CG room scored 5)
  probability: ({ dur }) => <ShotTargetPlot dur={dur} />,  // round 29c: target plot (the orbit fan scored 5)
  corridor: ({ dur }) => <ShotCorridorGlobe dur={dur} />,
  dartCompare: ({ dur }) => <ShotDartStill dur={dur} c3={cueIn('dartCompare', 'With three hours', 261)} tenAt={cueIn('dartCompare', 'The last time', 24) + 150} />,  // round 29c: real DART footage (the bar zoom scored 4)
  phoneAlert: ({ dur }) => <ShotCutaway dur={dur} before />,  // round 29c: the instruction followed (the phone on the rug scored 5); pays off in 28
  atlas: ({ dur }) => <ShotAtlasGlobe dur={dur} />,
  percent: ({ dur }) => <ShotPercentRocks dur={dur} />,  // round 29c: unit chart (the dot spray scored 5)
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
  surveyor: ({ dur }) => <ShotSurveyorIR dur={dur} heat={cueIn('surveyor', 'NASA is building', 18) + 206} glare={cueIn('surveyor', 'NASA is building', 18) + 272} />,  // round 29c (scored 5): illustration, real WISE infrared, Sun-angle dial
  dart: ({ dur }) => <ShotDartReal dur={dur} hit={cueIn('dart', 'In 2022', 24) + 226} years={cueIn('dart', 'Years of warning', 406)} six={cueIn('dart', 'Years of warning', 406) + 88 /* "Six hours" (words.json) */} />,
};
