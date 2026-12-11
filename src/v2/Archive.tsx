import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { MONO, OSW, vignette } from '../ui/DocOverlay';
import { ChelWindowArchive } from './EmptyRoom';
import { CleanCtx } from './clean';

/**
 * Real archive material (public domain / CC BY; see story/video2-six-hours/archive_manifest.json):
 * stills get a slow Ken Burns move, videos play as recorded; both carry a small "real" tag and the credit.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
type KB = { x: number; y: number; s: number; s0?: number }; // pan centre (0..1) and zoom (from s0, default 1, to s)

// the real-image tag: a soft dark scrim in the corner under it, so it stays legible over bright, busy plates (gravel,
// snow, sky) without a hard box
export const Tag: React.FC<{ kind: string; credit: string }> = ({ kind, credit }) => (
  <>
    <div style={{ position: 'absolute', left: 0, bottom: 0, width: 1500, height: 260, background: 'radial-gradient(ellipse 100% 100% at 0% 100%, rgba(0,0,0,0.55), rgba(0,0,0,0.3) 45%, rgba(0,0,0,0) 100%)' }} />
    {/* round 30: boxed lower-third (the old two-line caption was unreadable at phone size) */}
    <div style={{ position: 'absolute', left: 70, bottom: 52, fontFamily: MONO, letterSpacing: 2.5, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
      <div style={{ fontSize: 36, fontWeight: 700, color: 'rgba(255,214,150,1)', background: 'rgba(8,9,11,0.82)', borderLeft: '6px solid rgba(255,190,90,1)', padding: '6px 16px 5px 14px' }}>{kind}</div>
      <div style={{ fontSize: 28, fontWeight: 600, color: 'rgba(244,244,240,0.95)', background: 'rgba(8,9,11,0.66)', padding: '4px 16px 4px 20px' }}>{credit}</div>
    </div>
  </>
);
export const Finish: React.FC = () => <AbsoluteFill style={{ background: vignette(0.6) }} />;

export const ArchiveStill: React.FC<{ dur: number; src: string; from: KB; to: KB; credit: string; kind?: string; grade?: string; pos?: string }> = ({ dur, src, from, to, credit, kind = 'REAL IMAGE', grade, pos }) => {
  const f = useCurrentFrame(); const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const s = from.s + (to.s - from.s) * t, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile(`assets/archive/use/${src}`)} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transformOrigin: `${x * 100}% ${y * 100}%`, transform: `scale(${s})`, filter: grade }} />
      <Finish /><TagC kind={kind} credit={credit} />
    </AbsoluteFill>
  );
};

export const ArchiveVideo: React.FC<{ src: string; startSec: number; rate?: number; credit: string; kind?: string; zoom?: KB; dur?: number; grade?: string; square?: boolean }> = ({ src, startSec, rate = 1, credit, kind = 'REAL FOOTAGE', zoom, dur = 1, grade, square = false }) => {
  const f = useCurrentFrame(); const t = interpolate(f, [0, dur], [0, 1], clamp);
  const s = zoom ? (zoom.s0 ?? 1) + (zoom.s - (zoom.s0 ?? 1)) * t : 1;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* square footage letterboxed in a 16:9 file: fill the sides with a blurred, dark copy of itself instead of black bars */}
      {square && <OffthreadVideo src={staticFile(`assets/archive/use/${src}`)} startFrom={Math.round(startSec * 30)} playbackRate={rate} muted
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(2.1)', filter: 'blur(28px) brightness(0.38) saturate(0.8)' }} />}
      {square && <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 78%, rgba(0,0,0,0.55) 100%)' }} />}
      <OffthreadVideo src={staticFile(`assets/archive/use/${src}`)} startFrom={Math.round(startSec * 30)} playbackRate={rate} muted
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: zoom ? `${zoom.x * 100}% ${zoom.y * 100}%` : '50% 50%', transform: `scale(${s})`, filter: grade, clipPath: square ? 'inset(2.3% 23.4% 2.3% 23.4%)' : undefined, boxShadow: undefined }} />
      <Finish /><TagC kind={kind} credit={credit} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the inserts used in the film
export const C = {
  rubin: 'NSF–DOE VERA C. RUBIN OBSERVATORY · CC BY 4.0',
  esoSacchetti: 'ENRICO SACCHETTI / ESO · CC BY 4.0', esoClaro: 'ESO / M. CLARO · CC BY 4.0', esoLecleire: 'JEAN-MARC LECLEIRE / PNA / ESO · CC BY 4.0', oberhaus: 'DANIEL OBERHAUS · CC BY-SA 4.0',
  uragan: 'URAGAN. TT · CC BY-SA 3.0 (CROPPED)', plekhanov: 'NIKITA PLEKHANOV · CC BY-SA 3.0 (CROPPED)', kulik: 'LEONID KULIK, 1929 · PUBLIC DOMAIN', jenniskens: 'NASA / SETI INSTITUTE / P. JENNISKENS',
  iss: 'NASA JOHNSON SPACE CENTER · EARTH SCIENCE AND REMOTE SENSING UNIT', jpl: 'NASA / JPL-CALTECH', apl: 'NASA / JOHNS HOPKINS APL',
};
export const ARCHIVE: Record<string, React.FC<{ dur: number }>> = {
  // playbook recut: the real school windows, under the injuries they caused (2:09), not under "the rooms are empty"
  chelSchool: ({ dur }) => { const f = useCurrentFrame(); return <ChelWindowArchive f={f} n={dur} />; },
  chelTrail1: ({ dur }) => <ArchiveStill dur={dur} src="chelyabinsk_2013_trail_over_city.jpg" pos="50% 92%" from={{ x: 0.5, y: 0.9, s: 1.0 }} to={{ x: 0.64, y: 0.3, s: 1.24 }} credit={C.uragan} kind="REAL PHOTO · CHELYABINSK, 15 FEBRUARY 2013" />,
  // round 29f: the 17 s still is split: the real dashcam for "hit the atmosphere at nineteen kilometres per second", the
  // flash landing on "exploded" (the cut to Plekhanov's trail is on it)
  // round 34: the dashcam here repeated the film's opening (09 at 7, twice). Now a second, different witness: a fixed
  // security camera in Yekaterinburg, 200 km away; the sky flares and its exposure collapses on "It exploded"
  chelDash: ({ dur }) => <ArchiveVideo dur={dur} src="r34/yek_cctv.mp4" startSec={1.4} rate={1} zoom={{ x: 0.3, y: 0.0, s0: 1.0, s: 1.06 }} credit="AUTOMATIC CAMERA · PUBLIC DOMAIN IN RUSSIA (WIKIMEDIA COMMONS)" kind="REAL FOOTAGE · A SECURITY CAMERA IN YEKATERINBURG, 200 KM AWAY" />,
  chelDashR33: ({ dur }) => <ArchiveVideo dur={dur} src="chelyabinsk_dashcam_magnitogorsk.mp4" startSec={0.6} rate={0.85} zoom={{ x: 0.38, y: 0.3, s0: 1.3, s: 1.42 }} grade="contrast(1.06)" credit="PUBLIC DOMAIN (WIKIMEDIA COMMONS)" kind="REAL FOOTAGE · THE CHELYABINSK FIREBALL, FILMED ABOUT 200 KM AWAY" />,
  // round 32: the photograph carries its warning, as Berlin does (it played untagged: the wall's CX1 tile drew over it)
  cx1Sky: ({ dur }) => { const f = useCurrentFrame(); const clean = React.useContext(CleanCtx); return (<AbsoluteFill>
    <ArchiveStill dur={dur} src="cx1_fireball_france_2023.jpg" from={{ x: 0.5, y: 0.42, s: 1.0 }} to={{ x: 0.52, y: 0.5, s: 1.14 }} credit="WOKEGE / WIKIMEDIA COMMONS · CC BY-SA 4.0" kind="REAL PHOTO · 2023 CX1 OVER NORTHERN FRANCE, 13 FEBRUARY 2023" />
    {!clean && <div style={{ position: 'absolute', right: 80, top: 80, textAlign: 'right', opacity: interpolate(f, [8, 22], [0, 1], clamp), textShadow: '0 2px 14px rgba(0,0,0,0.9)' }}>
      <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 110, color: '#ffc062', lineHeight: 1 }}>7 HOURS</div>
      <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: '#f4f1ea', marginTop: 6 }}>OF WARNING · NORMANDY, 2023</div>
    </div>}
  </AbsoluteFill>); },
  chelTrail2: ({ dur }) => <ArchiveStill dur={dur} src="chelyabinsk_2013_trail_from_drama_theatre.jpg" from={{ x: 0.3, y: 0.45, s: 1.12 }} to={{ x: 0.7, y: 0.5, s: 1.12 }} credit={C.plekhanov} kind="REAL PHOTO · CHELYABINSK, 15 FEBRUARY 2013" />,
  tunguskaKulik: ({ dur }) => <ArchiveStill dur={dur} src="tunguska_kulik_1929_flattened_forest.jpg" from={{ x: 0.5, y: 0.5, s: 1.0 }} to={{ x: 0.4, y: 0.6, s: 1.25 }} credit={C.kulik} kind="REAL PHOTO · TUNGUSKA, 21 YEARS AFTER" grade="contrast(1.08)" />,
  tc3Fragment: ({ dur }) => <ArchiveStill dur={dur} src="almahata_sitta_fragment_in_desert.jpg" from={{ x: 0.5, y: 0.5, s: 1.0 }} to={{ x: 0.5, y: 0.45, s: 1.18 }} credit={C.jenniskens} kind="REAL PHOTO · A PIECE OF 2008 TC3, NUBIAN DESERT" />,
  rubinFirst: ({ dur }) => <ArchiveStill dur={dur} src="rubin_trifid_lagoon_10k.jpg" from={{ x: 0.35, y: 0.45, s: 1.0 }} to={{ x: 0.3, y: 0.42, s: 1.35 }} credit={C.rubin} kind="REAL IMAGE · RUBIN'S FIRST LOOK, 2025" />,
  rubinSwarmOpen: ({ dur }) => <ArchiveVideo dur={dur} src="rubin_swarm_of_new_asteroids_4k.mp4" startSec={3.85} rate={0.45} credit={C.rubin} kind="REAL DATA · NEW ASTEROIDS IN RUBIN'S FIRST IMAGES" />,
  rubinSwarm: ({ dur }) => <ArchiveVideo dur={dur} src="rubin_swarm_of_new_asteroids_4k.mp4" startSec={22} rate={0.55} credit={C.rubin} kind="REAL DATA · NEW ASTEROIDS IN RUBIN'S FIRST IMAGES" />,
  domesTwilight: ({ dur }) => <ArchiveStill dur={dur} src="eso_paranal_auxiliary_telescope_domes_twilight.jpg" from={{ x: 0.5, y: 0.55, s: 1.12 }} to={{ x: 0.55, y: 0.5, s: 1.0 }} credit={C.esoSacchetti} kind="REAL PHOTO · PARANAL, CHILE" />,
  catalina: ({ dur }) => <ArchiveStill dur={dur} src="catalina_sky_survey_dusk.jpg" from={{ x: 0.62, y: 0.55, s: 1.18 }} to={{ x: 0.58, y: 0.5, s: 1.04 }} credit={C.oberhaus} kind="REAL PHOTO · CATALINA SKY SURVEY, MOUNT LEMMON, ARIZONA" />,
  telescopeUT: ({ dur }) => <ArchiveStill dur={dur} src="eso_paranal_unit_telescope_twilight.jpg" from={{ x: 0.55, y: 0.45, s: 1.15 }} to={{ x: 0.5, y: 0.5, s: 1.0 }} credit={C.esoLecleire} kind="REAL PHOTO · A TELESCOPE AT DAWN, PARANAL" />,
  domesWide: ({ dur }) => <ArchiveStill dur={dur} src="eso_paranal_auxiliary_telescope_domes_twilight.jpg" from={{ x: 0.35, y: 0.5, s: 1.3 }} to={{ x: 0.6, y: 0.5, s: 1.3 }} credit={C.esoSacchetti} kind="REAL PHOTO · PARANAL, CHILE" />,
  domesClosing: ({ dur }) => <ArchiveStill dur={dur} src="eso_paranal_vlt_twilight_moon.jpg" from={{ x: 0.5, y: 0.6, s: 1.0 }} to={{ x: 0.5, y: 0.45, s: 1.22 }} credit={C.esoClaro} kind="REAL PHOTO · PARANAL, CHILE" />,
  issSunrise: () => <ArchiveVideo dur={1} zoom={{ x: 0.3, y: 0.3, s: 1.28 }} src="iss_aurora_australis_to_sunrise.mp4" startSec={70} rate={1} credit={C.iss} kind="REAL FOOTAGE · FROM THE INTERNATIONAL SPACE STATION" />,
  surveyorRender: ({ dur }) => <ArchiveStill dur={dur} src="neo_surveyor_artist_concept.jpg" from={{ x: 0.5, y: 0.5, s: 1.0 }} to={{ x: 0.55, y: 0.5, s: 1.15 }} credit={C.jpl} kind="NASA ILLUSTRATION · NEO SURVEYOR" />,
};
export const DracoApproach: React.FC<{ dur: number }> = ({ dur }) => (
  <ArchiveVideo dur={dur} src="dart_draco_final_approach.mp4" startSec={35.1 - (dur / 30) * 1.25} rate={1.25} credit={C.apl} kind="REAL FOOTAGE · DART'S CAMERA, 26 SEPTEMBER 2022" square />
);

/**
 * 04: the real-event jolt, real this time. A dashcam on the road in Magnitogorsk, 15 February 2013 (public domain, via
 * Wikimedia Commons): the fireball low over the street, swelling to the flash. The camera's own date stamp (its clock
 * was ten minutes off) stays in; our tag goes top-left so it doesn't cover it. Clip = source 14-24 s; we play 19.1 s
 * on at 1.2x, so the brightest flash (source 21.2 s) lands on frame 52 and the caption has the last 1.5 s to itself.
 */
export const DASH_FLASH = 52;
export const DashcamReal: React.FC<{ dur: number }> = () => {
  const f = useCurrentFrame();
  // round 32: framed above the camera's burned-in clock (it reads 09:10 for a fireball at about 09:20: the camera was off)
  const push = 1.26 + 0.08 * ease(interpolate(f, [0, DASH_FLASH], [0, 1], clamp)); // a slow lean in towards the fireball
  const caption = interpolate(f, [DASH_FLASH + 4, DASH_FLASH + 10], [0, 1], clamp);
  const scrim = interpolate(f, [DASH_FLASH + 2, DASH_FLASH + 16, 105], [0, 0.4, 0.5], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <OffthreadVideo src={staticFile('assets/archive/use/chelyabinsk_dashcam_magnitogorsk.mp4')} startFrom={154} playbackRate={1.2} muted
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: '38% 30%', transform: `scale(${push})`, filter: 'contrast(1.06)' }} />
      <Finish />
      <AbsoluteFill style={{ background: '#000', opacity: scrim }} />
      {/* round 32: the film's standard boxed tag (the faint top-left line was about 8 px at phone size) */}
      <TagC kind="REAL FOOTAGE · THE CHELYABINSK FIREBALL, 15 FEBRUARY 2013" credit="DASHCAM, MAGNITOGORSK, ABOUT 200 KM AWAY · NOO4891 / WIKIMEDIA COMMONS · PUBLIC DOMAIN" />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: React.useContext(CleanCtx) ? 0 : caption }}>
        {/* no box: a soft dark pool under the words, as if the frame itself dimmed round them */}
        <div style={{ textAlign: 'center', padding: '60px 140px', background: 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(0,0,0,0.6), rgba(0,0,0,0.35) 55%, rgba(0,0,0,0) 100%)' }}>
          {/* round 29b: the film's first words. The premise (the Sun) up front, on the real thing */}
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 104, letterSpacing: 6, color: '#f4f1ea', textShadow: '0 2px 18px rgba(0,0,0,0.8)' }}>NOBODY SAW IT COMING.</div>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 72, letterSpacing: 6, color: '#ffb24a', marginTop: 6, textShadow: '0 1px 14px rgba(0,0,0,0.9)', opacity: interpolate(f, [DASH_FLASH + 22, DASH_FLASH + 28], [0, 1], clamp) }}>IT CAME OUT OF THE SUN.</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** The archive tag, left out of the clean picture the Shorts are cut from (they set their own). */
export const TagC: React.FC<{ kind: string; credit: string }> = (p) => React.useContext(CleanCtx) ? null : <Tag {...p} />;

/** Round 29b, "the few minutes before sunrise": a real survey telescope (Catalina Sky Survey, Mount Lemmon) as the sky
 *  goes from night to twilight. The photograph is graded from deep blue night up to its own dusk colour while the glow
 *  climbs on the horizon behind it, and a slow push in toward the dome. */
export const TwilightDome: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const night = 1 - t;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* round 29d: Paranal's four Auxiliary Telescope domes at twilight (the Catalina dome was a reuse of shot 06; scored 6) */}
      <Img src={staticFile('assets/archive/use/eso_paranal_auxiliary_telescope_domes_twilight.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%', transformOrigin: '72% 58%', transform: `scale(${1.04 + 0.14 * t})`,
        filter: `brightness(${0.4 + 0.6 * t}) saturate(${0.55 + 0.45 * t}) hue-rotate(${-14 * night}deg)` }} />
      {/* the dawn glow rising along the horizon behind the domes */}
      <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: 0.2 + 0.6 * t, background: `radial-gradient(ellipse 80% ${22 + 18 * t}% at 40% 66%, rgba(255,186,130,0.6) 0%, rgba(240,150,110,0.25) 45%, rgba(0,0,0,0) 100%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(4,8,26,${0.55 * night}) 0%, rgba(4,8,26,${0.2 * night}) 60%, rgba(0,0,0,0) 100%)` }} />
      <Finish /><TagC kind="REAL PHOTO · TELESCOPES AT TWILIGHT (PARANAL, CHILE) · ILLUSTRATIVE" credit={C.esoSacchetti} />
      {!React.useContext(CleanCtx) && <div style={{ position: 'absolute', right: 70, top: 64, textAlign: 'right', opacity: interpolate(f, [10, 22], [0, 1], clamp), textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 64, letterSpacing: 8, color: '#ffb24a' }}>DAWN TWILIGHT</div>
        <div style={{ fontFamily: MONO, fontSize: 30, letterSpacing: 3, color: '#f4f1ea', marginTop: 4 }}>THE ONLY TIME A TELESCOPE<br />CAN LOOK NEAR THE SUN</div>
      </div>}
    </AbsoluteFill>
  );
};

/**
 * Round 29c, 20 (the bar-chart zoom scored 4): the comparison carried by real footage. DART's own camera on the approach to
 * Didymos (the part of the file the later DART shot doesn't use), with the flight's length counting up beside it; on "With
 * three hours" the footage stops and goes cold, and the only number left is ours.
 */
// the file is square footage pillarboxed in 16:9: fade its edges so the pillarbox seam can't show once zoomed
const SQMASK = { WebkitMaskImage: 'linear-gradient(90deg, transparent 23.6%, #000 27%, #000 73%, transparent 76.4%)', maskImage: 'linear-gradient(90deg, transparent 23.6%, #000 27%, #000 73%, transparent 76.4%)' };
export const ShotDartFlight: React.FC<{ dur: number; c3: number; tenAt: number }> = ({ dur, c3, tenAt }) => {
  const f = useCurrentFrame();
  const sm = (a: number, b: number) => { const x = interpolate(f, [a, b], [0, 1], clamp); return x * x * (3 - 2 * x); };
  const days = Math.max(1, Math.round(306 * sm(tenAt - 30, tenAt + 70)));
  const cold = sm(c3 - 4, c3 + 10), slam = sm(c3 + 4, c3 + 12);
  const SRC = 'dart_draco_final_approach.mp4', RATE = 1.6; // stop before Didymos leaves the bottom of the raw frame
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* tracked zoom: Didymos drifts down-left through the raw frame; keep it large, left of centre */}
      {(() => {
        const tSrc = 0.4 + (Math.min(f, c3) / 30) * RATE + Math.max(0, f - c3) / 30 * 0.03;
        const ax = interpolate(tSrc, [0.4, 9, 17.8], [0.41, 0.36, 0.31], clamp), ay = interpolate(tSrc, [0.4, 9, 17.8], [0.63, 0.72, 0.84], clamp);
        const Z = interpolate(tSrc, [0.4, 17.8], [2.3, 1.75], clamp);
        const tx = (0.36 - 0.5 - Z * (ax - 0.5)) * 1920, ty = (0.52 - 0.5 - Z * (ay - 0.5)) * 1080;
        return (
          <AbsoluteFill style={{ filter: `grayscale(${cold}) brightness(${1 - cold * 0.55})`, transform: `translate(${tx}px, ${ty}px) scale(${Z})` }}>
            <OffthreadVideo src={staticFile(`assets/archive/use/${SRC}`)} startFrom={Math.round(0.4 * 30)} playbackRate={RATE} muted style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', display: f < c3 ? 'block' : 'none', ...SQMASK }} />
            {f >= c3 && <Sequence from={c3}><OffthreadVideo src={staticFile(`assets/archive/use/${SRC}`)} startFrom={Math.round((0.4 + (c3 / 30) * RATE) * 30)} playbackRate={0.03} muted style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', ...SQMASK }} /></Sequence>}
          </AbsoluteFill>
        );
      })()}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, #000 0px, #000 40px, rgba(0,0,0,0) 110px)' }} />{/* the raw frame's top edge */}
      <Finish /><TagC kind="REAL FOOTAGE · DART'S CAMERA, 26 SEPTEMBER 2022" credit={C.apl} />
      {/* right of the square frame: the flight, then ours */}
      <div style={{ position: 'absolute', right: 70, top: 300, width: 400, textAlign: 'left' }}>
        <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 4, color: '#c9ced6', opacity: sm(10, 24) }}>DART'S FLIGHT</div>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 150, lineHeight: 1, color: '#f2f2f0', opacity: sm(tenAt - 34, tenAt - 22) * (1 - 0.45 * cold) }}>{days}<span style={{ fontSize: 62, marginLeft: 14, letterSpacing: 4 }}>{days === 1 ? 'DAY' : 'DAYS'}</span></div>
        <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: 2, color: '#9aa3af', marginTop: 6, opacity: sm(tenAt, tenAt + 14) * (1 - 0.45 * cold) }}>NOV 2021 → SEP 2022</div>
        <div style={{ marginTop: 70, opacity: slam, transform: `scale(${1.25 - 0.25 * slam})`, transformOrigin: 'left center' }}>
          <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 4, color: '#ff6a50' }}>OURS</div>
          <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 150, lineHeight: 1, color: '#ff4a36', textShadow: '0 0 40px rgba(255,74,54,0.4)' }}>3<span style={{ fontSize: 62, marginLeft: 14, letterSpacing: 4 }}>HOURS</span></div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Round 29d, 20 (the tracked footage scored 5: a jump at 4.4 s, soft and small in a black frame). One sharp real image
 * instead: DART's view of Didymos with Dimorphos, its target, beside it (DRACO, north up), filling the frame and pushing
 * in slowly. Under it the two numbers side by side: DART's 306 days, then ours, 3 hours, as the image goes cold. */
export const ShotDartStill: React.FC<{ dur: number; c3: number; tenAt: number; city?: boolean }> = ({ dur, c3, tenAt, city = false }) => {
  const f = useCurrentFrame();
  const sm = (a: number, b: number) => { const x = interpolate(f, [a, b], [0, 1], clamp); return x * x * (3 - 2 * x); };
  const days = Math.max(1, Math.round(306 * sm(tenAt - 30, tenAt + 70)));
  const cold = sm(c3 - 4, c3 + 10), slam = sm(c3 + 4, c3 + 12);
  const clean = React.useContext(CleanCtx); // the Shorts set these numbers as their own cards (they collided with the captions)
  const on = sm(tenAt - 34, tenAt - 22), lab = sm(8, 26);
  const W = 1700, H = W * 1629 / 2438, ox = 60, oy = -140;
  const k = 1 + 0.06 * (f / Math.max(1, dur - 1));
  const dX = ox + 0.11 * W, dY = oy + 0.52 * H; // Dimorphos
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${k})`, transformOrigin: `${ox + 0.4 * W}px ${oy + 0.5 * H}px`, filter: `brightness(${1 - cold * 0.5}) contrast(1.05)` }}>
        <Img src={staticFile('assets/archive/use/dart_didymos_northup.jpg')} style={{ position: 'absolute', left: ox, top: oy, width: W, height: H }} />
        <div style={{ position: 'absolute', left: dX - 70, top: dY - 70, width: 140, height: 140, borderRadius: '50%', border: '3px solid rgba(255,178,74,0.9)', opacity: lab * (1 - cold) }} />
        <div style={{ position: 'absolute', left: dX - 64, top: dY - 150, fontFamily: MONO, color: '#f2f2f0', opacity: lab * (1 - cold), textShadow: '0 2px 8px #000' }}>
          <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: 3, color: '#ffb24a' }}>DIMORPHOS</div>
          <div style={{ fontSize: 22, letterSpacing: 2, color: '#c9ced6' }}>160 M · DART'S TARGET</div>
        </div>
      </AbsoluteFill>
      {/* round 30: "you can only move people": the real city time-lapse that 21 continues (its first 50 frames) */}
      {city && cold > 0 && <AbsoluteFill style={{ opacity: cold }}>
        <Img src={staticFile(`assets/ph/city_tl/c_${String(Math.min(49, Math.max(0, Math.round(((f - c3) * 49) / Math.max(1, dur - c3 - 1))))).padStart(3, '0')}.webp`)} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      </AbsoluteFill>}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 58%, rgba(0,0,0,0.8) 74%)' }} />
      <Finish />{(!city || cold < 0.5) && <TagC kind="REAL IMAGE · DART'S CAMERA, 26 SEPTEMBER 2022 · DIDYMOS AND DIMORPHOS" credit={C.apl} />}
      <div style={{ position: 'absolute', left: 120, top: 700, opacity: clean ? 0 : on * (1 - 0.45 * cold) }}>
        <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 4, color: '#c9ced6' }}>DART'S FLIGHT</div>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 150, lineHeight: 1, color: '#f2f2f0' }}>{days}<span style={{ fontSize: 62, marginLeft: 14, letterSpacing: 4 }}>{days === 1 ? 'DAY' : 'DAYS'}</span></div>
        <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: 2, color: '#9aa3af', marginTop: 6, opacity: sm(tenAt, tenAt + 14) }}>NOV 2021 → SEP 2022</div>
      </div>
      <div style={{ position: 'absolute', left: 1180, top: 700, opacity: clean ? 0 : slam, transform: `scale(${1.25 - 0.25 * slam})`, transformOrigin: 'left center' }}>
        <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 4, color: '#ff6a50' }}>{city ? 'OURS · FROM CERTAIN TO IMPACT' : 'OURS'}</div>
        <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 150, lineHeight: 1, color: '#ff4a36', textShadow: '0 0 40px rgba(255,74,54,0.4)' }}>3<span style={{ fontSize: 62, marginLeft: 14, letterSpacing: 4 }}>HOURS</span></div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Round 29c, 31 (scored 5: it repeated shot 11's Sun-Earth layout, an ambiguous gold wedge, the telescope a speck).
 * Three beats on the line: NASA's illustration of NEO Surveyor; "it sees heat": WISE's real infrared view of asteroid
 * Euphrosyne (dark in visible light, a string of bright dots in heat); "much closer to the Sun's glare": a dial of angle
 * from the Sun with the real Sun (SDO) at its end, Surveyor's reach (45°, NASA) against the night-time sky of the ground.
 */
export const ShotSurveyorIR: React.FC<{ dur: number; heat: number; glare: number }> = ({ dur, heat, glare }) => {
  const f = useCurrentFrame();
  const sm = (a: number, b: number) => { const x = interpolate(f, [a, b], [0, 1], clamp); return x * x * (3 - 2 * x); };
  const toIR = sm(heat - 14, heat + 4), toDial = sm(glare - 10, glare + 8);
  const ring = sm(heat + 12, heat + 26);
  const P = (deg: number, r: number) => [960 + Math.cos(Math.PI - (deg * Math.PI) / 180) * r, 840 - Math.sin(Math.PI - (deg * Math.PI) / 180) * r] as const;
  const arc = (a0: number, a1: number, r: number) => { const [x0, y0] = P(a0, r), [x1, y1] = P(a1, r); return `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}`; };
  const wedge = (a0: number, a1: number, r0: number, r1: number) => { const [x0, y0] = P(a0, r1), [x1, y1] = P(a1, r1), [x2, y2] = P(a1, r0), [x3, y3] = P(a0, r0); return `M${x0},${y0} A${r1},${r1} 0 0 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 0 0 ${x3},${y3} Z`; };
  const grow = sm(glare + 10, glare + 60), grow2 = sm(glare + 50, glare + 100);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* 1: the illustration */}
      {toIR < 1 && <AbsoluteFill style={{ opacity: 1 - toIR }}>
        <Img src={staticFile('assets/archive/use/neo_surveyor_artist_concept.jpg')} style={{ position: 'absolute', width: 1920, height: 1080, objectFit: 'cover', transform: `scale(${1.04 + 0.2 * (f / Math.max(1, heat))})`, transformOrigin: '55% 50%' }} />
        <Finish /><TagC kind="NASA ILLUSTRATION · NEO SURVEYOR, LAUNCH ≈ 2027" credit={C.jpl} />
      </AbsoluteFill>}
      {/* 2: heat */}
      {toIR > 0 && toDial < 1 && <AbsoluteFill style={{ opacity: toIR * (1 - toDial) }}>
        <Img src={staticFile('assets/archive/use/wise_euphrosyne_ir.jpg')} style={{ position: 'absolute', width: 1920, height: 1080, objectFit: 'cover', transform: `scale(${1.0 + 0.16 * sm(heat - 14, glare + 8)})`, transformOrigin: '50.5% 50%' }} />
        <Finish />
        <div style={{ position: 'absolute', left: 960 - 260, top: 540 - 120, width: 520, height: 200, border: `3px solid rgba(255,190,110,${0.9 * ring})`, borderRadius: 100 }} />
        <div style={{ position: 'absolute', left: 960, top: 540 + 120, transform: 'translateX(-50%)', textAlign: 'center', opacity: ring, background: 'rgba(5,6,9,0.7)', padding: '8px 18px', whiteSpace: 'nowrap' }}>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 3, color: '#ffc27a' }}>ONE ASTEROID, FOUR SIGHTINGS</div>
          <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#d5dae1' }}>DARK IN VISIBLE LIGHT · BRIGHT IN INFRARED</div>
        </div>
        <TagC kind="REAL IMAGE · INFRARED · NASA'S WISE, 2010" credit={C.jpl + ' / UCLA'} />
      </AbsoluteFill>}
      {/* 3: how close to the Sun each can look */}
      {toDial > 0 && <AbsoluteFill style={{ opacity: toDial, background: 'radial-gradient(ellipse at 18% 78%, #2a1a08 0%, #0a0b0e 45%, #050608 100%)' }}>
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
          <defs><radialGradient id="svGlare" cx="0.13" cy="0.78" r="0.5"><stop offset="0" stopColor="#ffcf7a" stopOpacity="0.55" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient></defs>
          <rect width={1920} height={1080} fill="url(#svGlare)" />
          <path d={arc(0, 180, 700)} fill="none" stroke="#3a414d" strokeWidth={3} />
          {[0, 30, 60, 90, 120, 150, 180].map((d) => { const [x0, y0] = P(d, 690), [x1, y1] = P(d, 720); return <line key={d} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#5a6270" strokeWidth={3} />; })}
          {/* ground: only the dark sky, far from the Sun */}
          {grow > 0.01 && <path d={wedge(180 - (180 - 75) * grow, 180, 470, 600)} fill="#5d9cff" opacity={0.55} />}
          <line x1={1420} y1={352} x2={P(118, 600)[0]} y2={P(118, 600)[1]} stroke="#8fbaff" strokeWidth={2} opacity={grow} />
          {/* Surveyor: from space, 45° from the Sun */}
          {grow2 > 0.01 && <path d={wedge(45, 45 + (125 - 45) * grow2, 330, 450)} fill="#ffb24a" opacity={0.75} />}
          <line x1={960} y1={840} x2={P(45, 700)[0]} y2={P(45, 700)[1]} stroke="#ffb24a" strokeWidth={3} strokeDasharray="10 8" opacity={grow2} />
          <line x1={0} x2={1920} y1={840} y2={840} stroke="#2a2f38" strokeWidth={2} />
        </svg>
        <Img src={staticFile('assets/archive/use/sdo_aia171.jpg')} style={{ position: 'absolute', left: 260 - 95, top: 840 - 95, width: 190, height: 190, borderRadius: '50%', objectFit: 'cover', filter: 'saturate(1.2)', boxShadow: '0 0 80px 30px rgba(255,190,90,0.35)' }} />
        <div style={{ position: 'absolute', left: 170, top: 950, fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#ffd59a' }}>THE SUN</div>
        <div style={{ position: 'absolute', right: 150, top: 870, fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#8b939e' }}>MIDNIGHT SKY</div>
        <div style={{ position: 'absolute', left: 960, top: 70, transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontFamily: OSW, fontSize: 40, letterSpacing: 6, color: '#c9ced6' }}>HOW CLOSE TO THE SUN A TELESCOPE CAN LOOK</div>
        <div style={{ position: 'absolute', left: 1430, top: 260, opacity: grow, fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 3, color: '#8fbaff', textAlign: 'left' }}>GROUND TELESCOPES<div style={{ fontFamily: MONO, fontWeight: 400, fontSize: 26, color: '#b8c6da' }}>THE DARK SKY ONLY</div></div>
        <div style={{ position: 'absolute', left: P(62, 470)[0] - 70, top: P(62, 470)[1] - 150, opacity: grow2, fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 3, color: '#ffc27a', transform: 'translateX(-100%)', textAlign: 'right' }}>NEO SURVEYOR<div style={{ fontFamily: MONO, fontWeight: 400, fontSize: 26, color: '#ffe0b0' }}>FROM SPACE, TO 45°</div></div>
        <div style={{ position: 'absolute', right: 70, bottom: 40, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: '#8b939e' }}>ANGLE FROM THE SUN · SURVEYOR: NASA/JPL · GROUND: TYPICAL</div>
      </AbsoluteFill>}
    </AbsoluteFill>
  );
};

/**
 * Round 29c, 04 "This one doesn't." (scored 5: a stock CG globe with a plastic hotspot and a laser-straight line, "looks
 * like a video game"). Rebuilt on real footage: the ISS crossing Europe at night (NASA, 2020), graded up from its dim
 * original and pre-cut to iss_track_clip.mp4 (source 17.0–20.75 s, 2160×1440). A bright city is tracked through the
 * clip (template matching, smoothed; TI/TX/TY below, in clip pixels), the camera pushes in on it while the ground slides
 * under, and the predicted path comes down out of the black above the horizon and ends on it.
 */
const ISS_TI = [0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66, 72, 78, 84, 90, 96, 102, 108, 111];
const ISS_TX = [1180, 1164, 1147, 1128, 1109, 1088, 1066, 1043, 1020, 997, 971, 946, 915, 885, 854, 820, 786, 749, 710, 689];
const ISS_TY = [598, 615, 633, 653, 675, 697, 721, 745, 770, 798, 828, 859, 892, 925, 963, 1002, 1044, 1089, 1138, 1163];
export const ShotIssTrack: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const sm = (a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));
  const RATE = 111 / Math.max(1, dur - 1) / 0.999; // the whole clip across the shot
  const idx = Math.min(111, f * RATE * 0.999);
  const sx = interpolate(idx, ISS_TI, ISS_TX), sy = interpolate(idx, ISS_TI, ISS_TY);
  const k = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const s = 1 + 0.32 * k; // clip pixels → frame pixels
  const Tx = 1060 - 230 * k, Ty = 520 + 220 * k; // where the city sits on screen
  const ox = Tx - s * sx, oy = Ty - s * sy;
  // the predicted path, fixed to the ground: in from the black above the horizon, curving down onto the city
  const P0 = [Tx + 1150, Ty - 860], P1 = [Tx + 330, Ty - 640], P2 = [Tx, Ty];
  const p = sm(10, 86);
  const bz = (t: number) => [(1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0], (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
  const d = `M${P0[0]},${P0[1]} Q${P1[0]},${P1[1]} ${P2[0]},${P2[1]}`;
  const [hx, hy] = bz(Math.max(0.001, p));
  const hit = sm(84, 96), pulse = interpolate((f - 86) % 36, [0, 36], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 2160, height: 1440, transformOrigin: '0 0', transform: `translate(${ox}px, ${oy}px) scale(${s})` }}>
        <OffthreadVideo src={staticFile('assets/archive/use/iss_track_clip.mp4')} playbackRate={RATE} muted style={{ width: 2160, height: 1440, filter: 'brightness(1.08) contrast(1.06)' }} />
      </div>
      <Finish />
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <defs><filter id="issGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" /></filter></defs>
        {/* the spread of possible paths, then the path itself */}
        <path d={d} fill="none" stroke="#ff3b2a" strokeOpacity={0.16} strokeWidth={46} strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 2`} />
        <path d={d} fill="none" stroke="#ff4a36" strokeWidth={12} filter="url(#issGlow)" pathLength={1} strokeDasharray={`${p} 2`} />
        <path d={d} fill="none" stroke="#ffb08a" strokeWidth={4.5} strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 2`} />
        {p < 0.995 && p > 0.01 && <><circle cx={hx} cy={hy} r={16} fill="#ffcf9a" filter="url(#issGlow)" /><circle cx={hx} cy={hy} r={7} fill="#fff4e6" /></>}
        {hit > 0 && <g opacity={hit}>
          <circle cx={Tx} cy={Ty} r={62} fill="none" stroke="#ff4a36" strokeWidth={4} />
          <circle cx={Tx} cy={Ty} r={62 + 70 * pulse} fill="none" stroke="#ff4a36" strokeWidth={3} opacity={(1 - pulse) * 0.8} />
          {[0, 90, 180, 270].map((a) => { const c = Math.cos((a * Math.PI) / 180), si = Math.sin((a * Math.PI) / 180); return <line key={a} x1={Tx + c * 74} y1={Ty + si * 74} x2={Tx + c * 100} y2={Ty + si * 100} stroke="#ff4a36" strokeWidth={4} />; })}
        </g>}
      </svg>
      {p > 0.02 && p < 0.97 && <div style={{ position: 'absolute', left: hx + 30, top: hy - 58, fontFamily: MONO, fontSize: 30, letterSpacing: 3, color: '#ffc68a', textShadow: '0 2px 10px #000', whiteSpace: 'nowrap', opacity: sm(10, 22) * (1 - sm(76, 86)) }}>P21kR1x</div>}
      <div style={{ position: 'absolute', left: Tx + 120, top: Ty - 58, opacity: hit, whiteSpace: 'nowrap', textShadow: '0 2px 14px #000, 0 0 4px #000' }}>
        <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 4, color: '#e4e7ec' }}>ORBIT RUN FORWARD</div>
        <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 64, lineHeight: 1.05, letterSpacing: 3, color: '#ff5a44' }}>ENDS HERE</div>
      </div>
      {/* the footage tag sits bottom right: bottom left carries the DRAMATIZATION tag for the path */}
      {!React.useContext(CleanCtx) && <>
        <div style={{ position: 'absolute', right: 0, bottom: 0, width: 1300, height: 240, background: 'radial-gradient(ellipse 100% 100% at 100% 100%, rgba(0,0,0,0.62), rgba(0,0,0,0.38) 45%, rgba(0,0,0,0) 100%)' }} />
        <div style={{ position: 'absolute', right: 70, bottom: 56, textAlign: 'right', fontFamily: MONO, letterSpacing: 3, textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}>
          <div style={{ fontSize: 28, fontWeight: 600, color: 'rgba(255,214,150,0.97)' }}>● REAL FOOTAGE · EUROPE AT NIGHT FROM THE ISS, 2020</div>
          <div style={{ fontSize: 26, color: 'rgba(240,240,236,0.9)', marginTop: 4 }}>NASA JOHNSON SPACE CENTER</div>
        </div>
      </>}
    </AbsoluteFill>
  );
};

/**
 * Round 29c, 33 DART (scored 6: the CG Didymos was a blocky heightmap with pixel shadows, the square footage sat in a
 * hard-edged pillarbox). All real now: DART's own last minute (soft-edged, pushed in, right of the file card), a white
 * cut on the impact, then Hubble's image of the debris tail two weeks later with the orbit change drawn around that
 * single point of light, then Hubble's boulders knocked off Dimorphos on "you can move a rock".
 * Images: ESA/Hubble opo22056a (NASA, ESA, J.-Y. Li (PSI), J. DePasquale (STScI)); heic2307a (NASA, ESA, D. Jewitt (UCLA)).
 */
export const ShotDartReal: React.FC<{ dur: number; hit: number; years: number; six: number }> = ({ dur, hit, years, six }) => {
  const f = useCurrentFrame();
  const sm = (a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));
  const flash = interpolate(f, [hit - 2, hit, hit + 14], [0, 1, 0], clamp);
  const toB = sm(years - 12, years + 6);
  // tail image: the system's point of light sits at (0.325, 0.60) of the 1860x1257 frame; held at screen (980, 560)
  const sA = 1.65 + 0.15 * sm(hit, years);
  const SPA = [980, 560];
  // orbit, drawn around the point: before (dashed) and after (amber, 33 min shorter: a slightly tighter orbit)
  const orb = sm(hit + 70, hit + 100), after = sm(hit + 110, hit + 150), lab = sm(hit + 100, hit + 130);
  const ang = f * 0.05; const R0 = 170, k = 1 - 0.07 * after;
  const mx = SPA[0] + Math.cos(ang) * R0 * k, my = SPA[1] + Math.sin(ang) * R0 * 0.36 * k;
  // boulders image: Dimorphos at (0.262, 0.607) of 1505x1338, held at screen (560, 620)
  const sB = 1.33 + 0.22 * sm(years, dur);
  const dim = sm(six, dur - 10) * 0.45;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {f < hit && <>
        <AbsoluteFill style={{ transform: `translateX(170px) scale(${1.22 + 0.12 * sm(0, hit)})` }}>
          <OffthreadVideo src={staticFile('assets/archive/use/dart_draco_final_approach.mp4')} startFrom={Math.round((35.1 - (hit / 30) * 1.25) * 30)} playbackRate={1.25} muted
            style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', ...SQMASK }} />
        </AbsoluteFill>
        {/* round 32: the tag steps aside for SIGNAL LOST (the red no-data frame is not footage of anything) */}
        <div style={{ opacity: interpolate(f, [hit - 18, hit - 15], [1, 0], clamp) }}><TagC kind="REAL FOOTAGE · DART'S CAMERA, 26 SEPTEMBER 2022" credit={C.apl} /></div>
        {/* the real last frame: the image stops arriving part-way down (red = no data) */}
        <div style={{ position: 'absolute', left: 1130, top: 520, transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontFamily: OSW, fontWeight: 700, fontSize: 64, letterSpacing: 6, color: '#fff', textShadow: '0 2px 18px rgba(0,0,0,0.8)', opacity: interpolate(f, [hit - 15, hit - 12], [0, 1], clamp) }}>SIGNAL LOST<div style={{ fontFamily: MONO, fontWeight: 400, fontSize: 28, letterSpacing: 3, textAlign: 'center' }}>THE LAST IMAGE · IMPACT</div></div>
      </>}
      {f >= hit && toB < 1 && <AbsoluteFill style={{ opacity: 1 - toB }}>
        <Img src={staticFile('assets/archive/use/hubble_dart_twin_tail.jpg')} style={{ position: 'absolute', left: SPA[0] - 0.325 * 1860 * sA, top: SPA[1] - 0.6 * 1257 * sA, width: 1860 * sA, height: 1257 * sA }} />
        <Finish />
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
          <ellipse cx={SPA[0]} cy={SPA[1]} rx={R0} ry={R0 * 0.36} fill="none" stroke="#dfe4ea" strokeWidth={3} strokeDasharray="14 12" opacity={orb * (1 - 0.4 * after)} />
          <ellipse cx={SPA[0]} cy={SPA[1]} rx={R0 * 0.93} ry={R0 * 0.36 * 0.93} fill="none" stroke={'#ffb347'} strokeWidth={4} opacity={after} />
          <circle cx={mx} cy={my} r={9} fill="#fff1dc" opacity={orb} />
        </svg>
        <div style={{ position: 'absolute', left: SPA[0] - 170, top: SPA[1] + 90, whiteSpace: 'nowrap', textAlign: 'left', fontFamily: MONO, fontSize: 24, letterSpacing: 2, color: '#d6dde6', textShadow: '0 2px 8px #000', opacity: orb }}>TO HUBBLE, BOTH ROCKS ARE ONE DOT<br />ORBIT DRAWN, NOT TO SCALE</div>
        <div style={{ position: 'absolute', right: 120, bottom: 170, textAlign: 'right', opacity: lab, textShadow: '0 2px 10px #000' }}>
          <div style={{ fontFamily: OSW, fontSize: 40, letterSpacing: 6, color: '#f2f2f0' }}>DIMORPHOS'S ORBIT</div>
          <div style={{ fontFamily: MONO, fontSize: 36, color: '#c3c9d2', marginTop: 12 }}>BEFORE · 11 H 55 MIN</div>
          <div style={{ fontFamily: MONO, fontSize: 36, color: '#ffb347', marginTop: 6 }}>AFTER · 11 H 22 MIN</div>
          <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 64, color: '#ffb347', marginTop: 6 }}>−33 MIN</div>
        </div>
        <TagC kind="REAL IMAGE · HUBBLE, 8 OCTOBER 2022 · THE DEBRIS TAIL" credit="NASA, ESA, J.-Y. LI (PSI), J. DEPASQUALE (STSCI)" />
      </AbsoluteFill>}
      {toB > 0 && <AbsoluteFill style={{ opacity: toB }}>
        <Img src={staticFile('assets/archive/use/hubble_dimorphos_boulders.jpg')} style={{ position: 'absolute', left: 560 - 0.262 * 1505 * sB, top: 620 - 0.607 * 1338 * sB, width: 1505 * sB, height: 1338 * sB }} />
        <Finish />
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}><circle cx={560} cy={620} r={58} fill="none" stroke="#ffd59a" strokeWidth={3} opacity={sm(years + 38, years + 52) * 0.9} /></svg>
        <div style={{ position: 'absolute', left: 640, top: 660, fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 3, color: '#ffd59a', textShadow: '0 2px 10px #000', opacity: sm(years + 42, years + 58), whiteSpace: 'nowrap' }}>DIMORPHOS, THREE MONTHS LATER<div style={{ fontFamily: MONO, fontWeight: 400, fontSize: 26, color: '#dfe4ea' }}>THE DOTS: BOULDERS KNOCKED OFF IT</div></div>
        <AbsoluteFill style={{ background: '#000', opacity: dim }} />
        <TagC kind="REAL IMAGE · HUBBLE, 19 DECEMBER 2022" credit="NASA, ESA, D. JEWITT (UCLA)" />
      </AbsoluteFill>}
      <AbsoluteFill style={{ background: '#fff', opacity: flash }} />
    </AbsoluteFill>
  );
};
