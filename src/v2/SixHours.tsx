import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Audio, staticFile, getStaticFiles } from 'remotion';
import * as TL from './timeline';

import { DocOverlay, MONO, OSW } from '../ui/DocOverlay';
import { useAssetsReady } from '../lib/assets';
import { SCENES } from './scenes';
import { ARCH32 } from './EmptyRoom';
import { ROOM_SPLIT } from './R31';
import { BROLL } from './Broll';
import { ARCHIVE } from './Archive';
import { CleanCtx } from './clean';
import { cueIn } from './Diagrams';
const CUTS = new Set(TL.SHOTS.flatMap((s) => [s.from, s.from + s.dur]));
const INS_STARTS = new Set(TL.INSERTS.map((b) => b.from)), INS_ENDS = new Set(TL.INSERTS.map((b) => b.from + b.dur));
const INSERT_FX: Record<string, React.FC<{ dur: number }>> = { ...BROLL, ...ARCHIVE };

// every fictional shot says so on screen, in the cold open's style: the scenes of the made-up night, and the diagrams of
// the made-up rock (shots that label their fiction themselves, the cold open and the phone alert, are left out)
const DRAMA: Record<string, string> = {
  // observerWatch: round 32, a real room; its own tag carries DRAMATIZATION
  blink: 'DRAMATIZATION', blink2: 'DRAMATIZATION',  // round 32: the story's own discovery frames
  phoneAlert: 'DRAMATIZATION', observerWatch: 'DRAMATIZATION', airburst: 'DRAMATIZATION', shockwave: 'DRAMATIZATION', emptyRoom: 'DRAMATIZATION',
  // round 31: tc3 is all real evidence now (Meteosat-8, the search expedition's photographs): no tag
  chelyabinsk: 'RECONSTRUCTION', // round 32: window is a real photo (its own tag)  // playbook recut: the drawn 2013 fireball and room were untagged next to REAL PHOTOs
  // round 29b: two labels only, DRAMATIZATION (invented) and RECONSTRUCTION (a real event, drawn)
  // round 31: nightEarth is real photographs now; its odds carry their own OUR STORY · FICTION label
  trajectory: 'DRAMATIZATION', probability: 'DRAMATIZATION', corridor: 'DRAMATIZATION',
};
// real footage opening a dramatized shot (29 opens on the Chelyabinsk dashcam, labelled ARCHIVE): no dramatization tag over it
// (round 25) and 32 opens on a real photograph of a window blown in at Chelyabinsk, labelled ARCHIVE
const ARCHIVE_IN_SHOTS = [...TL.SHOTS.filter((s) => s.id === 'airburst').map((s) => ({ from: s.from, dur: s.dur })),
  ...TL.SHOTS.filter((s) => s.id === 'shockwave').map((s) => ({ from: s.from, dur: s.dur })),
  // round 32: the phone alert's second half is a real corridor photo with its own REAL PHOTO tag
  ...TL.SHOTS.filter((s) => s.id === 'phoneAlert').map((s) => { const g = cueIn('phoneAlert', 'The message', 18) + 146; return { from: s.from + g, dur: s.dur - g }; }),
  ...TL.SHOTS.filter((s) => s.id === 'emptyRoom').map((s) => ({ from: s.from, dur: Math.min(ARCH32 + ROOM_SPLIT, s.dur) }))];
// contiguous runs with the same text, so the tag holds across a cut instead of blinking
const DRAMA_RUNS = TL.SHOTS.reduce<{ from: number; to: number; text: string }[]>((acc, s) => {
  const t = DRAMA[s.id]; if (!t) return acc;
  const last = acc[acc.length - 1];
  if (last && last.text === t && last.to === s.from) last.to = s.from + s.dur; else acc.push({ from: s.from, to: s.from + s.dur, text: t });
  return acc;
}, []).flatMap((r) => {
  // a real photo cut into a dramatized shot carries its own REAL tag: the dramatization tag steps aside for it
  let parts = [r];
  for (const b of [...TL.INSERTS, ...ARCHIVE_IN_SHOTS]) parts = parts.flatMap((q) => b.from >= q.to || b.from + b.dur <= q.from ? [q]
    : [{ ...q, to: b.from }, { ...q, from: b.from + b.dur }].filter((x) => x.to - x.from > 20));
  return parts;
});
const DramaTag: React.FC<{ dur: number; text: string; solid?: boolean }> = ({ dur, text, solid }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 2, dur - 6, dur], [0, 1, 1, 0], clamp);
  return <div style={{ position: 'absolute', left: 58, bottom: 48, padding: '8px 12px 8px 16px', background: solid ? 'rgba(5,6,9,0.94)' : 'rgba(5,6,9,0.88)', fontFamily: MONO, fontWeight: 700, fontSize: 46, letterSpacing: 4, color: '#fbf8f2', textShadow: '0 1px 8px rgba(0,0,0,0.85)', opacity: o }}>{text}</div>;
};

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Stand-in for a shot that isn't built yet: shot name and what it will show. */
const Placeholder: React.FC<{ id: string; dur: number }> = ({ id, dur }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #141a26 0%, #05070b 75%)', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontFamily: OSW, fontSize: 64, letterSpacing: 8, color: '#5d6a80' }}>{id.toUpperCase()}</div>
      <div style={{ fontFamily: MONO, fontSize: 22, color: '#3d4656', marginTop: 16 }}>{PLAN[id] ?? ''}</div>
      <div style={{ position: 'absolute', bottom: 40, left: 60, right: 60, height: 2, background: '#1c2230' }}>
        <div style={{ width: `${(f / dur) * 100}%`, height: 2, background: '#3d4656' }} />
      </div>
    </AbsoluteFill>
  );
};
const PLAN: Record<string, string> = {
  blink: 'survey frames blink; one dot jumps', controlRoom: 'observer leans to the monitors', trajectory: 'line through the dot runs to Earth',
  title: 'SIX HOURS', tc3: 'desert at dawn, smoke trail · 2008 TC3 card', impactMap: 'world map: 13 dots with warning times',
  scale: 'all of them beside a person and a car', chelyabinsk: 'snowy city, light crosses the sky', window: 'window bows, glass blows in',
  blindSun: 'Sun glare cone: CAN\'T SEE HERE', headOn: 'two dots: one slides, one stays', ok2019: '2019 OK path inside the Moon\'s orbit',
  staticDot: 'the dot that looks like a star', okMiss: 'missed by 70,000 km', controlRoom2: 'back in the control room',
  size60: '60 m vs 18 m vs football pitch', sunApproach: 'path out of the Sun', dawnDomes: 'domes at dawn, slit toward the glow',
  blink2: 'twilight frames; the dot is flagged', neocp: 'NEO confirmation list', probability: 'impact probability climbs',
  nightEarth: 'domes open across the night side', corridor: 'impact corridor narrows on a map', dartCompare: '10 months vs 3 hours',
  cityPhones: 'phones light up across the city', phoneAlert: 'EMERGENCY ALERT on a phone', observerWatch: 'observer watches the corridor',
  airburst: 'sky turns white over farmland', tunguska: 'Tunguska card, flattened forest', shockwave: 'shock wave crosses the fields',
  emptyRoom: 'window shatters into an empty room', rubin: 'Rubin Observatory, sky full of streaks', atlas: 'ATLAS sites around the world',
  surveyor: 'NEO Surveyor looking near the Sun', percent: '≈ 40 % found', dart: 'DART and Dimorphos, orbit 33 min shorter',
  dawnNormal: 'a normal dawn; nothing moves', domesClose: 'domes close; pull back to Earth', credits: 'REAL / FICTION · credits',
};

const Fade: React.FC<{ dur: number; children: React.ReactNode; inF: number; outF: number }> = ({ dur, children, inF, outF }) => {
  const f = useCurrentFrame();
  const o = (inF > 0 ? interpolate(f, [0, inF], [0, 1], clamp) : 1) * (outF > 0 ? interpolate(f, [dur - outF, dur], [1, 0], clamp) : 1);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

/** Light-based transitions laid over chosen cuts. */
const Transitions: React.FC = () => {
  const f = useCurrentFrame();
  const t = TL.TRANS.find((x) => f >= x.at - 8 && f < x.at + 16);
  if (!t) return null;
  const d = f - t.at;
  if (t.kind === 'white') return <AbsoluteFill style={{ background: '#fff8ec', opacity: interpolate(d, [-4, 0, 14], [0, 0.95, 0], clamp) }} />;
  if (t.kind === 'dust') return <AbsoluteFill style={{ background: '#6e5f50', opacity: interpolate(d, [-8, -1, 0, 10], [0, 0.9, 1, 0], clamp) }} />;
  if (t.kind === 'glow') return <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(140,180,255,0.55), rgba(20,30,60,0.0) 70%)', opacity: interpolate(d, [-6, 0, 12], [0, 1, 0], clamp), mixBlendMode: 'screen' }} />;
  if (t.kind === 'dipIn') return d < 0 ? null : <AbsoluteFill style={{ background: '#000', opacity: interpolate(d, [0, 2, 9], [1, 1, 0], clamp) }} />;   // cut to black, fade up
  return <AbsoluteFill style={{ background: '#000', opacity: interpolate(d, [-7, -1, 1, 7], [0, 1, 1, 0], clamp) }} />;
};

const has = (n: string) => getStaticFiles().some((x) => x.name === n);

// (round 18) a dip, not a cut to black: 32 keeps picture to its last frame (the reviewers' last tile was empty)
const EndFade: React.FC<{ dur: number }> = ({ dur }) => { const f = useCurrentFrame(); return <AbsoluteFill style={{ background: '#000', opacity: interpolate(f, [0, dur - 1], [0, 0.5]) }} />; };

/** The corner clock steps aside while a chapter card is up in 16 (the slam has just put −6:00 on screen; the card and
 *  the clock together were redundant and crowded). */
// round 25: and while 29's real Chelyabinsk footage is on screen (our countdown over it would claim it as ours)
// round 31: and over the watcher's monitor, which shows the same minutes (the two read as a doubled number)
const HIDE_CLOCK: [number, number][] = [...ARCHIVE_IN_SHOTS.map((b) => [b.from, b.from + b.dur] as [number, number]), ...TL.SHOTS.filter((s) => s.id === 'observerWatch').map((s) => [s.from, s.from + s.dur] as [number, number]), ...TL.CARDS.filter((c) => c.type === 'chapter' && TL.SHOTS.some((s) => s.id === 'controlRoom2' && c.from >= s.from && c.from < s.from + s.dur)).map((c) => [c.from - 4, c.to + 2] as [number, number])];

export const SixHours: React.FC<{ clean?: boolean }> = ({ clean = false }) => {
  const ready = useAssetsReady();
  if (!ready) return null;
  return (
    <CleanCtx.Provider value={clean}>
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {TL.SHOTS.map((s, i) => {
        const Scene = SCENES[s.id];
        const prev = TL.SHOTS[i - 1]?.id, next = TL.SHOTS[i + 1]?.id;
        const inF = i === 0 ? 0 : s.id === 'title' || s.id === 'credits' ? 0 : prev === 'title' ? 12 : 0;
        const outF = s.id === 'credits' ? 0 : next === 'credits' ? 45 : next === 'title' ? 10 : 0;
        return (
          <Sequence key={i} from={s.from} durationInFrames={s.dur} name={s.id}>
            <Fade dur={s.dur} inF={inF} outF={outF}>
              {Scene ? <Scene dur={s.dur} /> : <Placeholder id={s.id} dur={s.dur} />}
            </Fade>
          </Sequence>
        );
      })}
      {TL.INSERTS.map((b, i) => { const B = INSERT_FX[b.kind]; if (!B) return null;
        // a short dissolve inside a shot; a hard cut where the insert meets a cut or another insert (a dissolve there
        // showed the shot underneath: two inserts fading out and in back to back dipped to the 3D shot for a few frames)
        const inF = CUTS.has(b.from) || INS_ENDS.has(b.from) ? 0 : 5, outF = CUTS.has(b.from + b.dur) || INS_STARTS.has(b.from + b.dur) ? 0 : 5;
        return (
        <Sequence key={`b${i}`} from={b.from} durationInFrames={b.dur} name={`broll:${b.kind}`}><Fade dur={b.dur} inF={inF} outF={outF}><B dur={b.dur} /></Fade></Sequence>
      ); })}
      {!clean && DRAMA_RUNS.map((r, i) => <Sequence key={`d${i}`} from={r.from} durationInFrames={r.to - r.from} name={`tag:${r.text}`}><DramaTag dur={r.to - r.from} text={r.text} solid={TL.SHOTS.some((s) => s.id === 'controlRoom2' && r.from < s.from + s.dur && r.to > s.from)} /></Sequence>)}
      <Transitions />
      {!clean && <DocOverlay CLOCK={TL.CLOCK} CARDS={TL.CARDS} vignetteOff={[[166, 180]]} hideClock={HIDE_CLOCK} clockScrim={TL.SHOTS.filter((x) => ['observerWatch', 'controlRoom2', 'airburst', 'shockwave', 'emptyRoom'].includes(x.id)).map((x) => [x.from, x.from + x.dur] as [number, number])} />}
      {/* 32 dips toward black before the last chapter: the clock and the tag go with the picture, not after it */}
      {TL.SHOTS.filter((x) => x.id === 'emptyRoom').map((x) => (
        <Sequence key="erFade" from={x.from + x.dur - 16} durationInFrames={16} name="fade:emptyRoom"><EndFade dur={16} /></Sequence>
      ))}
      {has('six_hours_mix.m4a') && <Audio src={staticFile('six_hours_mix.m4a')} />}
    </AbsoluteFill>
    </CleanCtx.Provider>
  );
};
