import { ShotControlRoom } from './ControlRoom';
import { ShotCutaway } from './Cutaway';
import { ShotScale2D, ShotPercentRocks } from './ScaleChart';
import React from 'react';
import { ShotBlink, ShotHeadOn, ShotStaticStrip, ShotBlinkMiss, ShotBookend, BOOKEND_BLACK } from './Survey';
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
import * as R31 from './R31';
import * as R32 from './R32';
import * as TL from './timeline';

/** Shot id → scene. Shots missing here render as a labelled placeholder (see SixHours.tsx). */
export type SceneFC = React.FC<{ dur: number }>;
export const SCENES: Record<string, SceneFC> = {
  coldOpen: ({ dur }) => <ShotColdOpenP dur={dur} />,
  roomReturn: ({ dur }) => <R31.ShotClimaxArchive dur={dur} />,  // round 31: the real 2013 fireball (the city plate missed twice: 4, 5)
  roomReturnOld: ({ dur }) => <ShotClimax dur={dur} />,  // round 29f: the curtain tag, then the burst over the city (it replayed the cold open)
  dashcam: ({ dur }) => <DashcamReal dur={dur} />,
  // round 32: the story's own dot, labelled DRAMATIZATION (round 31 ran the fictional 04:52 line over real 2014 AA frames)
  blink: ({ dur }) => <R32.ShotOurBlink dur={dur} variant="open" flagAt={36 + 79 /* "flags", 2.62 s into line 0 */} />,
  blinkAA: ({ dur }) => <R30.ShotRealBlink dur={dur} />,  // round 30: real 2014 AA discovery frames (the synthetic field scored 6)
  blinkOld: ({ dur }) => <ShotBlink dur={dur} />,
  trajectory: ({ dur }) => <R32.ShotOnCourse dur={dur} />,  // round 33: the story's own frame, run forward (the ISS-Europe track scored 5)
  trajectoryR32: ({ dur }) => <ShotIssTrack dur={dur} />,
  headOn: ({ dur }) => <ShotHeadOn3D dur={dur} />,
  staticDot: ({ dur }) => <ShotStaticStrip dur={dur} />,
  // round 32: the same four exposures as 0:14, called back (a 2 px dot on a still photo scored 6)
  blink2: ({ dur }) => <R32.ShotOurBlink dur={dur} variant="catch" flagAt={18 + 59 /* "one does", 1.96 s into the line */} />,
  blink2R30: ({ dur }) => <R30.ShotTwilightCatch dur={dur} />,  // round 30: into 14's real twilight sky (the survey field again scored 6)
  blink2Old: ({ dur }) => <ShotBlink dur={dur} twilight />,
  blinkMiss: ({ dur }) => <R31.ShotRubinNights dur={dur} />,  // round 31: Rubin's real nights (the synthetic field scored 6)
  blinkMissOld: ({ dur }) => <ShotBlinkMiss dur={dur} />,
  bookend: ({ dur }) => <R32.ShotBookendReal dur={dur} cue={(t, d) => cueIn('bookend', t, d)} black={BOOKEND_BLACK} />,  // round 32: real Paranal night to dawn, then the opening's dot (6.5)
  bookendR31: ({ dur }) => <ShotBookend dur={dur} cue={(t, d) => cueIn('bookend', t, d)} />,
  controlRoom: ({ dur }) => <RR.ShotControlExterior dur={dur} />,
  controlRoom2: ({ dur }) => <ShotConsoleBlink dur={dur} />,
  observerWatch: ({ dur }) => <R32.ShotWatchCountdown dur={dur} corridorDur={TL.SHOTS.find((s) => s.id === 'corridor')?.dur ?? 246} />,  // round 34: the corridor and the countdown (the sunrise contradicted the clock, 5)
  observerWatchR33: ({ dur }) => <R32.ShotSunUp dur={dur} />,  // round 33: the real sunrise, the counter running out (a still room scored 6)
  observerWatchR32: ({ dur }) => <R32.ShotWatchReal dur={dur} credit={R32.ESO32.lasilla} />,  // round 32: a real control room, one operator from behind (the rigged figure scored 6)
  observerWatchR31: ({ dur }) => <R31.ShotWatcher dur={dur} />,  // round 31: the observer in frame (an empty desk scored 6)
  dawnNormal: ({ dur }) => <RR.ShotRoomToday dur={dur} />,
  title: ({ dur }) => <ShotTitleFx dur={dur} />,
  impactMap: ({ dur }) => { const s0 = TL.SHOTS.find((x) => x.id === 'impactMap')!.from; const c = TL.INSERTS.find((b) => b.kind === 'cx1Sky')!;
    return <R31.ShotCaught dur={dur} handoff={c.from - s0} berlin={c.from + c.dur - s0} />; },  // round 31: the real pictures of five of the thirteen (two globe holds scored 6.5)
  impactMapOld: ({ dur }) => <ShotImpactGlobe dur={dur} />,
  scale: ({ dur }) => <ShotScale2D dur={dur} />,  // round 29c: a true-scale chart (was CG scans on a plate)
  blindSun: ({ dur }) => <R30.ShotBlindSunReal dur={dur} />,
  blindSunOld: ({ dur }) => <ShotBlindSun3D dur={dur} />,
  ok2019: ({ dur }) => <ShotEarthMoon3D dur={dur} />,
  okMiss: ({ dur }) => <ShotEarthMoon3D dur={dur} miss />,
  size60: ({ dur }) => { const l = cueIn('size60', 'Sixty metres', 155); return <R32.ShotTowerScale dur={dur} sixty={l} rare={l + 109 /* "Not even rare" */} never={l + 325 /* "never been seen" */} credit={R32.TOWER_CREDIT} />; },  // round 32: a real tower block, the rock behind it to scale (the chart scored 6)
  size60R31: ({ dur }) => <ShotScale2D dur={dur} big />,
  sunApproach: ({ dur }) => <ShotRockFromSun dur={dur} />,
  neocp: ({ dur }) => <RR.ShotConsoleNight dur={dur} neocp />,  // round 29d: the list on a real control room's monitor (the CG room scored 5)
  probability: ({ dur }) => <ShotTargetPlot dur={dur} />,  // round 29c: target plot (the orbit fan scored 5)
  corridor: ({ dur }) => <ShotCorridorGlobe dur={dur} />,
  dartCompare: ({ dur }) => { const c3 = cueIn('dartCompare', 'With three hours', 261); return <R31.ShotDays dur={dur} draw={cueIn('dartCompare', 'The last time', 24) + 6} ours={c3} people={c3 + 66} />; },  // round 31: one to-scale timeline (a DART still scored 6.5)
  dartCompareOld: ({ dur }) => <ShotDartStill city dur={dur} c3={cueIn('dartCompare', 'With three hours', 261)} tenAt={cueIn('dartCompare', 'The last time', 24) + 150} />,  // round 29c: real DART footage (the bar zoom scored 4)
  // round 30: a flat cross-section with silhouettes (the 3D iso plan with capsule pawns scored 5 twice: "a game look")
  phoneAlert: ({ dur }) => { const l = cueIn('phoneAlert', 'The message', 18); return <R32.ShotMessage dur={dur} dont={l + 96} go={l + 146} stay={l + 201} src="corridor_inner.jpg" credit={R32.CORRIDOR_CREDIT} />; },  // round 32: the alert, then a real inner corridor (the cross-section scored 6; it stays in 28)
  phoneAlertR31: ({ dur }) => { const l = cueIn('phoneAlert', 'The message', 18); return <R30.ShotSection dur={dur} red={l + 92} go={l + 146} stay={l + 199} />; },
  phoneAlertOld: ({ dur }) => <ShotCutaway dur={dur} before />,  // round 29c: the instruction followed (the phone on the rug scored 5); pays off in 28
  // round 30: chapter III closes the blind spot on the diagram that opened it (the Mollweide map scored 5)
  atlas: ({ dur }) => <R31.ShotAtlasReal dur={dur} />,  // round 31: ATLAS's own discovery frames (a third wedge scored 6)
  atlasR30: ({ dur }) => <ShotGap3D dur={dur} mode="atlas" />,
  atlasOld: ({ dur }) => <ShotAtlasGlobe dur={dur} />,
  percent: ({ dur }) => <R31.ShotDotField dur={dur} second={cueIn('percent', 'Today', 18) + 130} />,  // round 31: the 40 % as a quantity (a card over a galaxy scored 6.5)
  percentR30: ({ dur }) => <R30.ShotPercentReal dur={dur} />,  // round 30: Rubin's real asteroid streaks (the icon grid scored 5)
  percentOld: ({ dur }) => <ShotPercentRocks dur={dur} />,  // round 29c: unit chart (the dot spray scored 5)
  credits: ({ dur }) => <D.ShotCredits dur={dur} />,
  dawnDomes: ({ dur }) => <R32.ShotDawnReal dur={dur} />,  // round 32: real Paranal time-lapse, night to dawn (6)
  dawnDomesR31: ({ dur }) => <TwilightDome dur={dur} />,  // round 29b: a real survey telescope (it was Paranal's VLT)
  domesClose: ({ dur }) => <ShotDomes dur={dur} mode="close" />,
  rubin: ({ dur }) => <ShotRubin dur={dur} />,
  cityPhones: ({ dur }) => <ShotCityTimelapse dur={dur} start={50} tag />,  // round 33: named and credited (5)  // round 30: 20 plays its first 50 frames
  tc3: ({ dur }) => <R31.ShotTC3Real dur={dur} />,  // round 31: real evidence only (the dome still and drawn desert scored 6)
  tc3Old: ({ dur }) => <PS.ShotDesertTrailP dur={dur} />,
  chelyabinsk: ({ dur }) => <PS.ShotChelyabinskP dur={dur} />,
  window: ({ dur }) => <R32.ShotWindowPOV dur={dur} />,  // round 32: real dawn photo past a backlit window (the mannequin scored 6)
  windowR31: ({ dur }) => <PS.ShotWindowP dur={dur} />,
  emptyRoom: ({ dur }) => <R32.ShotRoomAfter3 dur={dur} />,  // round 34: the real blown-in window, then the cross-section (the drawn window, 6)
  emptyRoomR33: ({ dur }) => <R32.ShotRoomAfter2 dur={dur} />,  // round 32: shot 10's window again, blown in (6.5)
  emptyRoomR31: ({ dur }) => <R31.ShotRoomAfter dur={dur} />,  // round 31: shot 10's room, after (the cross-section alone scored 6.5)
  emptyRoomR30: ({ dur }) => <R30.ShotSection dur={dur} after />,  // round 30 (the cutaway scored 5)
  emptyRoomOld: ({ dur }) => <ShotCutaway dur={dur} />,  // round 29c: the cutaway (the corridor plate scored 3)
  // emptyRoomOld: ShotShelter (round 29b)  // round 29b: the empty room, then the people, safe in the corridor
  // round 30: the burst on a true-scale altitude chart (the 30× tile wall scored 5.5, then 6)
  airburst: ({ dur }) => { const l = cueIn('airburst', 'It explodes', 60); return <R32.ShotAirburstBravo dur={dur} say={l + 4} cut={l + 68 /* "with", 2.34 s */} energy={l + 97 /* "thousand" */} />; },  // round 32: the same energy, filmed (6.5)
  airburstR31: ({ dur }) => { const l = cueIn('airburst', 'It explodes', 60); return <R31.ShotAftermath dur={dur} say={l + 4} energy={l + 98} />; },  // round 31: the numbers on the real aftermath (the chart scored 6)
  airburstR30: ({ dur }) => { const l = cueIn('airburst', 'It explodes', 60); return <R30.ShotAltitude dur={dur} boom={l + 6} energy={l + 96} />; },
  airburstOld: ({ dur }) => <ShotAirburstCut dur={dur} />,
  shockwave: ({ dur }) => <ShotBlastWave dur={dur} />,
  tunguska: ({ dur }) => <ShotTunguskaMap dur={dur} />,
  nightEarth: ({ dur }) => <R31.ShotRelayReal dur={dur} />,  // round 31: real observatories at night (a third globe scored 6.5)
  nightEarthOld: ({ dur }) => <ShotRelayGlobe dur={dur} />,
  // round 30: the illustration, then the blind-spot diagram shrinking (the WISE image + gauge scored 6)
  // round 32: one diagram from the start, WISE as an inset (a held press render scored 6.5); "Near-Earth Object Surveyor" starts 2.64 s into line 43
  surveyor: ({ dur }) => { const l = cueIn('surveyor', 'NASA is building', 18); return <R32.ShotSurveyorDiagram dur={dur} craft={l + 75} heat={l + 207} shrink={l + 336} />; },
  surveyorR31: ({ dur }) => { const l = cueIn('surveyor', 'NASA is building', 18); return <R31.ShotSurveyorHeat dur={dur} heat={l + 207} gap={l + 296} shrink={l + 336} />; },  // round 31: real infrared between the render and the wedge
  surveyorR30: ({ dur }) => { const l = cueIn('surveyor', 'NASA is building', 18); return <R30.ShotSurveyorGap dur={dur} heat={l + 200} shrink={l + 300} />; },
  surveyorOld: ({ dur }) => <ShotSurveyorIR dur={dur} heat={cueIn('surveyor', 'NASA is building', 18) + 206} glare={cueIn('surveyor', 'NASA is building', 18) + 272} />,  // round 29c (scored 5): illustration, real WISE infrared, Sun-angle dial
  dart: ({ dur }) => <ShotDartReal dur={dur} hit={cueIn('dart', 'In 2022', 24) + 226} years={cueIn('dart', 'Years of warning', 406)} six={cueIn('dart', 'Years of warning', 406) + 88 /* "Six hours" (words.json) */} />,
};
