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
type KB = { x: number; y: number; s: number }; // pan centre (0..1) and zoom

// the real-image tag: a soft dark scrim in the corner under it, so it stays legible over bright, busy plates (gravel,
// snow, sky) without a hard box
export const Tag: React.FC<{ kind: string; credit: string }> = ({ kind, credit }) => (
  <>
    <div style={{ position: 'absolute', left: 0, bottom: 0, width: 1500, height: 260, background: 'radial-gradient(ellipse 100% 100% at 0% 100%, rgba(0,0,0,0.62), rgba(0,0,0,0.38) 45%, rgba(0,0,0,0) 100%)' }} />
    <div style={{ position: 'absolute', left: 70, bottom: 56, fontFamily: MONO, letterSpacing: 3, textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}>
      <div style={{ fontSize: 28, fontWeight: 600, color: 'rgba(255,214,150,0.97)' }}>● {kind}</div>
      <div style={{ fontSize: 26, color: 'rgba(240,240,236,0.9)', marginTop: 4 }}>{credit}</div>
    </div>
  </>
);
export const Finish: React.FC = () => <AbsoluteFill style={{ background: vignette(0.6) }} />;

export const ArchiveStill: React.FC<{ dur: number; src: string; from: KB; to: KB; credit: string; kind?: string; grade?: string }> = ({ dur, src, from, to, credit, kind = 'REAL IMAGE', grade }) => {
  const f = useCurrentFrame(); const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const s = from.s + (to.s - from.s) * t, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile(`assets/archive/use/${src}`)} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: `${x * 100}% ${y * 100}%`, transform: `scale(${s})`, filter: grade }} />
      <Finish /><TagC kind={kind} credit={credit} />
    </AbsoluteFill>
  );
};

export const ArchiveVideo: React.FC<{ src: string; startSec: number; rate?: number; credit: string; kind?: string; zoom?: KB; dur?: number; grade?: string; square?: boolean }> = ({ src, startSec, rate = 1, credit, kind = 'REAL FOOTAGE', zoom, dur = 1, grade, square = false }) => {
  const f = useCurrentFrame(); const t = interpolate(f, [0, dur], [0, 1], clamp);
  const s = zoom ? 1 + (zoom.s - 1) * t : 1;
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
const C = {
  rubin: 'NSF–DOE VERA C. RUBIN OBSERVATORY · CC BY 4.0',
  esoSacchetti: 'ENRICO SACCHETTI / ESO · CC BY 4.0', esoClaro: 'ESO / M. CLARO · CC BY 4.0', esoLecleire: 'JEAN-MARC LECLEIRE / PNA / ESO · CC BY 4.0', oberhaus: 'DANIEL OBERHAUS · CC BY-SA 4.0',
  uragan: 'URAGAN. TT · CC BY-SA 3.0 (CROPPED)', plekhanov: 'NIKITA PLEKHANOV · CC BY-SA 3.0 (CROPPED)', kulik: 'LEONID KULIK, 1929 · PUBLIC DOMAIN', jenniskens: 'NASA / SETI INSTITUTE / P. JENNISKENS',
  iss: 'NASA JOHNSON SPACE CENTER · EARTH SCIENCE AND REMOTE SENSING UNIT', jpl: 'NASA / JPL-CALTECH', apl: 'NASA / JOHNS HOPKINS APL',
};
export const ARCHIVE: Record<string, React.FC<{ dur: number }>> = {
  // playbook recut: the real school windows, under the injuries they caused (2:09), not under "the rooms are empty"
  chelSchool: ({ dur }) => { const f = useCurrentFrame(); return <ChelWindowArchive f={f} n={dur} />; },
  chelTrail1: ({ dur }) => <ArchiveStill dur={dur} src="chelyabinsk_2013_trail_over_city.jpg" from={{ x: 0.45, y: 0.45, s: 1.05 }} to={{ x: 0.55, y: 0.4, s: 1.22 }} credit={C.uragan} kind="REAL PHOTO · CHELYABINSK, 15 FEBRUARY 2013" />,
  chelTrail2: ({ dur }) => <ArchiveStill dur={dur} src="chelyabinsk_2013_trail_from_drama_theatre.jpg" from={{ x: 0.3, y: 0.45, s: 1.12 }} to={{ x: 0.7, y: 0.5, s: 1.12 }} credit={C.plekhanov} kind="REAL PHOTO · CHELYABINSK, 15 FEBRUARY 2013" />,
  tunguskaKulik: ({ dur }) => <ArchiveStill dur={dur} src="tunguska_kulik_1929_flattened_forest.jpg" from={{ x: 0.5, y: 0.5, s: 1.0 }} to={{ x: 0.4, y: 0.6, s: 1.25 }} credit={C.kulik} kind="REAL PHOTO · TUNGUSKA, 21 YEARS AFTER" grade="contrast(1.08)" />,
  tc3Fragment: ({ dur }) => <ArchiveStill dur={dur} src="almahata_sitta_fragment_in_desert.jpg" from={{ x: 0.5, y: 0.5, s: 1.0 }} to={{ x: 0.5, y: 0.45, s: 1.18 }} credit={C.jenniskens} kind="REAL PHOTO · A PIECE OF 2008 TC3, NUBIAN DESERT" />,
  rubinFirst: ({ dur }) => <ArchiveStill dur={dur} src="rubin_trifid_lagoon_10k.jpg" from={{ x: 0.35, y: 0.45, s: 1.0 }} to={{ x: 0.3, y: 0.42, s: 1.35 }} credit={C.rubin} kind="REAL IMAGE · RUBIN'S FIRST LOOK, 2025" />,
  rubinSwarmOpen: ({ dur }) => <ArchiveVideo dur={dur} src="rubin_swarm_of_new_asteroids_4k.mp4" startSec={1} credit={C.rubin} kind="REAL DATA · NEW ASTEROIDS IN RUBIN'S FIRST IMAGES" />,
  rubinSwarm: ({ dur }) => <ArchiveVideo dur={dur} src="rubin_swarm_of_new_asteroids_4k.mp4" startSec={8} credit={C.rubin} kind="REAL DATA · NEW ASTEROIDS IN RUBIN'S FIRST IMAGES" />,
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
  const push = 1.03 + 0.09 * ease(interpolate(f, [0, DASH_FLASH], [0, 1], clamp)); // a slow lean in towards the fireball
  const caption = interpolate(f, [DASH_FLASH + 4, DASH_FLASH + 10], [0, 1], clamp);
  const scrim = interpolate(f, [DASH_FLASH + 2, DASH_FLASH + 16, 105], [0, 0.4, 0.5], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <OffthreadVideo src={staticFile('assets/archive/use/chelyabinsk_dashcam_magnitogorsk.mp4')} startFrom={154} playbackRate={1.2} muted
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: '38% 68%', transform: `scale(${push})`, filter: 'contrast(1.06)' }} />
      <Finish />
      <AbsoluteFill style={{ background: '#000', opacity: scrim }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1400, height: 220, background: 'radial-gradient(ellipse 100% 100% at 0% 0%, rgba(0,0,0,0.6), rgba(0,0,0,0.3) 45%, rgba(0,0,0,0) 100%)' }} />
      <div style={{ position: 'absolute', left: 70, top: 50, fontFamily: MONO, letterSpacing: 3, textShadow: '0 1px 6px rgba(0,0,0,0.95)', opacity: React.useContext(CleanCtx) ? 0 : 1 }}>
        <div style={{ fontSize: 23, color: 'rgba(255,214,150,0.95)' }}>● REAL FOOTAGE · DASHCAM, MAGNITOGORSK, RUSSIA</div>
        <div style={{ fontSize: 22, color: 'rgba(235,235,230,0.85)', marginTop: 4 }}>15 FEBRUARY 2013 · PUBLIC DOMAIN (WIKIMEDIA COMMONS)</div>
      </div>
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
const TagC: React.FC<{ kind: string; credit: string }> = (p) => React.useContext(CleanCtx) ? null : <Tag {...p} />;

/** Round 29b, "the few minutes before sunrise": a real survey telescope (Catalina Sky Survey, Mount Lemmon) as the sky
 *  goes from night to twilight. The photograph is graded from deep blue night up to its own dusk colour while the glow
 *  climbs on the horizon behind it, and a slow push in toward the dome. */
export const TwilightDome: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const night = 1 - t;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile('assets/archive/use/catalina_sky_survey_dusk.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transformOrigin: '62% 58%', transform: `scale(${1.02 + 0.12 * t})`,
        filter: `brightness(${0.42 + 0.58 * t}) saturate(${0.55 + 0.45 * t}) hue-rotate(${-14 * night}deg)` }} />
      {/* the dawn glow rising along the horizon, behind the trees and the dome */}
      <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: 0.25 + 0.75 * t, background: `radial-gradient(ellipse 70% ${30 + 25 * t}% at 28% 82%, rgba(255,196,140,0.75) 0%, rgba(240,150,110,0.35) 45%, rgba(0,0,0,0) 100%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(4,8,26,${0.55 * night}) 0%, rgba(4,8,26,${0.2 * night}) 60%, rgba(0,0,0,0) 100%)` }} />
      <Finish /><TagC kind="REAL PHOTO · CATALINA SKY SURVEY, ARIZONA" credit={C.oberhaus} />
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
