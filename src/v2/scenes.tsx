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
import { ShotGap3D, ShotHeadOn3D, ShotBlindSun3D, ShotEarthMoon3D, ShotLineup, ShotSurveyor3D, ShotTargetPlot, ShotTrajectory3D, ShotRockFromSun } from './Space3D';
import * as DS from './DataShots';
import * as R30 from './R30';

/** Shot id → scene. Shots missing here render as a labelled placeholder (see SixHours.tsx). */
export type SceneFC = React.FC<{ dur: number }>;
export const SCENES: Record<string, SceneFC> = {
  coldOpen: ({ dur }) => <ShotColdOpenP dur={dur} />,
  roomReturn: ({ dur }) => <ShotClimax dur={dur} />,  // round 29f: the curtain tag, then the burst over the city (it replayed the cold open)
  dashcam: ({ dur }) => <DashcamReal dur={dur} />,
  blink: ({ dur }) => <R30.ShotRealBlink dur={dur} />,  // round 30: real 2014 AA discovery frames (the synthetic field scored 6)
  blinkOld: ({ dur }) => <ShotBlink dur={dur} />,
  trajectory: ({ dur }) => <ShotIssTrack dur={dur} />,
  headOn: ({ dur }) => <ShotHeadOn3D dur={dur} />,
  staticDot: ({ dur }) => <ShotStaticStrip dur={dur} />,
  blink2: ({ dur }) => <R30.ShotTwilightCatch dur={dur} />,  // round 30: into 14's real twilight sky (the survey field again scored 6)
  blink2Old: ({ dur }) => <ShotBlink dur={dur} twilight />,
  blinkMiss: ({ dur }) => <ShotBlinkMiss dur={dur} />,
  bookend: ({ dur }) => <ShotBookend dur={dur} cue={(t, d) => cueIn('bookend', t, d)} />,
  controlRoom: ({ dur }) => <RR.ShotControlExterior dur={dur} />,
  controlRoom2: ({ dur }) => <ShotConsoleBlink dur={dur} />,
  observerWatch: ({ dur }) => <RR.ShotDeskDay dur={dur} close />,
  dawnNormal: ({ dur }) => <RR.ShotRoomToday dur={dur} />,
  title: ({ dur }) => <ShotTitleFx dur={dur} />,
  impactMap: ({ dur }) => <ShotImpactGlobe dur={dur} />,
  scale: ({ dur }) => <ShotScale2D dur={dur} />,  // round 29c: a true-scale chart (was CG scans on a plate)
  blindSun: ({ dur }) => <R30.ShotBlindSunReal dur={dur} />,
  blindSunOld: ({ dur }) => <ShotBlindSun3D dur={dur} />,
  ok2019: ({ dur }) => <ShotEarthMoon3D dur={dur} />,
  okMiss: ({ dur }) => <ShotEarthMoon3D dur={dur} miss />,
  size60: ({ dur }) => <ShotScale2D dur={dur} big />,
  sunApproach: ({ dur }) => <ShotRockFromSun dur={dur} />,
  neocp: ({ dur }) => <RR.ShotConsoleNight dur={dur} neocp />,  // round 29d: the list on a real control room's monitor (the CG room scored 5)
  probability: ({ dur }) => <ShotTargetPlot dur={dur} />,  // round 29c: target plot (the orbit fan scored 5)
  corridor: ({ dur }) => <ShotCorridorGlobe dur={dur} />,
  dartCompare: ({ dur }) => <ShotDartStill city dur={dur} c3={cueIn('dartCompare', 'With three hours', 261)} tenAt={cueIn('dartCompare', 'The last time', 24) + 150} />,  // round 29c: real DART footage (the bar zoom scored 4)
  // round 30: a flat cross-section with silhouettes (the 3D iso plan with capsule pawns scored 5 twice: "a game look")
  phoneAlert: ({ dur }) => { const l = cueIn('phoneAlert', 'The message', 18); return <R30.ShotSection dur={dur} red={l + 92} go={l + 146} stay={l + 199} />; },
  phoneAlertOld: ({ dur }) => <ShotCutaway dur={dur} before />,  // round 29c: the instruction followed (the phone on the rug scored 5); pays off in 28
  // round 30: chapter III closes the blind spot on the diagram that opened it (the Mollweide map scored 5)
  atlas: ({ dur }) => <ShotGap3D dur={dur} mode="atlas" />,
  atlasOld: ({ dur }) => <ShotAtlasGlobe dur={dur} />,
  percent: ({ dur }) => <R30.ShotPercentReal dur={dur} />,  // round 30: Rubin's real asteroid streaks (the icon grid scored 5)
  percentOld: ({ dur }) => <ShotPercentRocks dur={dur} />,  // round 29c: unit chart (the dot spray scored 5)
  credits: ({ dur }) => <D.ShotCredits dur={dur} />,
  dawnDomes: ({ dur }) => <TwilightDome dur={dur} />,  // round 29b: a real survey telescope (it was Paranal's VLT)
  domesClose: ({ dur }) => <ShotDomes dur={dur} mode="close" />,
  rubin: ({ dur }) => <ShotRubin dur={dur} />,
  cityPhones: ({ dur }) => <ShotCityTimelapse dur={dur} start={50} />,  // round 30: 20 plays its first 50 frames
  tc3: ({ dur }) => <PS.ShotDesertTrailP dur={dur} />,
  chelyabinsk: ({ dur }) => <PS.ShotChelyabinskP dur={dur} />,
  window: ({ dur }) => <PS.ShotWindowP dur={dur} />,
  emptyRoom: ({ dur }) => <R30.ShotSection dur={dur} after />,  // round 30 (the cutaway scored 5)
  emptyRoomOld: ({ dur }) => <ShotCutaway dur={dur} />,  // round 29c: the cutaway (the corridor plate scored 3)
  // emptyRoomOld: ShotShelter (round 29b)  // round 29b: the empty room, then the people, safe in the corridor
  // round 30: the burst on a true-scale altitude chart (the 30× tile wall scored 5.5, then 6)
  airburst: ({ dur }) => { const l = cueIn('airburst', 'It explodes', 60); return <R30.ShotAltitude dur={dur} boom={l + 6} energy={l + 96} />; },
  airburstOld: ({ dur }) => <ShotAirburstCut dur={dur} />,
  shockwave: ({ dur }) => <ShotBlastWave dur={dur} />,
  tunguska: ({ dur }) => <ShotTunguskaMap dur={dur} />,
  nightEarth: ({ dur }) => <ShotRelayGlobe dur={dur} />,
  // round 30: the illustration, then the blind-spot diagram shrinking (the WISE image + gauge scored 6)
  surveyor: ({ dur }) => { const l = cueIn('surveyor', 'NASA is building', 18); return <R30.ShotSurveyorGap dur={dur} heat={l + 200} shrink={l + 300} />; },
  surveyorOld: ({ dur }) => <ShotSurveyorIR dur={dur} heat={cueIn('surveyor', 'NASA is building', 18) + 206} glare={cueIn('surveyor', 'NASA is building', 18) + 272} />,  // round 29c (scored 5): illustration, real WISE infrared, Sun-angle dial
  dart: ({ dur }) => <ShotDartReal dur={dur} hit={cueIn('dart', 'In 2022', 24) + 226} years={cueIn('dart', 'Years of warning', 406)} six={cueIn('dart', 'Years of warning', 406) + 88 /* "Six hours" (words.json) */} />,
};
