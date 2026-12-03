import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { AMBER, MONO, OSW, vignette } from '../ui/DocOverlay';
import { cueIn } from './Diagrams';

/** Round-1 review rebuild of the data screens: real imagery, scale you can feel, type you can read. */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const ramp = (f: number, a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));
const RED = '#ff4a36', WHITE = '#eef1f5', DIM = '#7d8796';

// ---------------------------------------------------------------- ten months vs three hours
/**
 * The real DART target, then the scale of the problem: the ten-month flight as a bar, and a zoom into its last
 * sliver until three hours is big enough to see.
 */
const MONTHS = ['NOV', 'DEC', 'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP'];
export const ShotDartCompareX: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const c3 = cueIn('dartCompare', 'With three hours', Math.round(dur * 0.55));
  const T = 306 * 24; // hours from launch (24 Nov 2021) to impact (26 Sep 2022)
  // act 1: the flight
  const days = Math.round(306 * ease(interpolate(f, [c3 - 110, c3 - 20], [0, 1], clamp)));
  const fill = ease(interpolate(f, [c3 - 110, c3 - 20], [0, 1], clamp));
  // act 2: the zoom, from the whole flight down to the last six hours
  const u = ease(interpolate(f, [c3 + 6, c3 + 120], [0, 1], clamp));
  const W = T * Math.pow(6 / T, u); // visible window, hours
  const x0 = 160, x1 = 1760; const X = (h: number) => x0 + ((h - (T - W)) / W) * (x1 - x0);
  const act2 = ramp(f, c3 - 6, c3 + 10);
  const barY = interpolate(act2, [0, 1], [930, 600]);
  const ticks: { h: number; major: boolean; label?: string }[] = [];
  if (W > 900) MONTHS.forEach((m, i) => { const h = Math.max(0, (i * 30.4 + 6) * 24); ticks.push({ h, major: true, label: m }); });
  else if (W > 60) { for (let d = 0; d <= 306; d++) { const h = d * 24; if (h >= T - W) ticks.push({ h, major: d % 7 === 0, label: W < 400 ? `${(d + 23) % 30 + 1}` : undefined }); } }
  else for (let hh = Math.floor(T - W); hh <= T; hh++) ticks.push({ h: hh, major: true, label: `${String((hh + 3) % 24).padStart(2, '0')}:00` });
  const scale = W > 900 ? '1 MONTH' : W > 60 ? '1 DAY' : '1 HOUR';
  const scaleW = W > 900 ? (30.4 * 24 / W) * 1600 : W > 60 ? (24 / W) * 1600 : (1 / W) * 1600;
  const redOn = ramp(f, c3 + 100, c3 + 130);
  const big = ramp(f, c3 + 120, c3 + 140);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile('assets/archive/use/dart_didymos_northup.jpg')} style={{ position: 'absolute', width: 1920, height: 1280, top: -40, objectFit: 'cover', transform: `scale(${1.05 + f * 0.0004})`, filter: `brightness(${0.95 - act2 * 0.72}) blur(${act2 * 6}px)` }} />
      <AbsoluteFill style={{ background: vignette(0.7, 0.3) }} />
      {/* act 1 */}
      <div style={{ position: 'absolute', left: 120, top: 250, opacity: 1 - act2 }}>
        <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 6, color: AMBER, opacity: ramp(f, 4, 20) }}>DART · THE LAST SPACECRAFT WE FLEW INTO AN ASTEROID</div>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 200, lineHeight: 1.05, color: WHITE, opacity: ramp(f, c3 - 120, c3 - 100), letterSpacing: 2 }}>{days} <span style={{ fontSize: 90, letterSpacing: 8 }}>{days === 1 ? 'DAY' : 'DAYS'}</span></div>
        <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 4, color: DIM, opacity: ramp(f, c3 - 110, c3 - 90) }}>LAUNCH 24 NOV 2021 → IMPACT 26 SEP 2022</div>
      </div>
      <div style={{ position: 'absolute', left: 120, bottom: 70, fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: 'rgba(230,230,230,0.6)', opacity: 1 - act2 }}>● REAL IMAGE · DIDYMOS AND DIMORPHOS FROM DART'S CAMERA · NASA / JOHNS HOPKINS APL</div>
      {/* the bar: the whole flight, then the zoom */}
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {act2 < 0.02 ? (
          <g opacity={ramp(f, c3 - 115, c3 - 100)}>
            <rect x={x0} y={barY} width={(x1 - x0) * fill} height={14} fill={WHITE} opacity={0.9} />
            <rect x={x0} y={barY} width={x1 - x0} height={14} fill="none" stroke={WHITE} strokeOpacity={0.35} />
          </g>
        ) : (
          <g opacity={act2}>
            {/* the label follows the zoom: at the end the bar shows only the flight's final hours, not the 10 months */}
            {([['THE FLIGHT · 10 MONTHS', W > 900], ["THE FLIGHT'S LAST WEEKS", W <= 900 && W > 60], ["THE FLIGHT'S FINAL HOURS", W <= 60]] as const).map(([txt, on]) => (
              <text key={txt} x={x0} y={barY - 120} fill={DIM} fontFamily={MONO} fontSize={24} letterSpacing={5} opacity={on ? 1 : 0}>{txt}</text>
            ))}
            <rect x={x0} y={barY} width={Math.max(0, Math.min(x1, X(T - 3)) - x0)} height={40} fill={WHITE} opacity={0.9} />
            <rect x={X(T - 3)} y={barY} width={Math.max(2, X(T) - X(T - 3))} height={40} fill={RED} opacity={0.3 + redOn * 0.7} />
            {ticks.map((t, i) => { const x = X(t.h); if (x < x0 - 2 || x > x1 + 2) return null; return (
              <g key={i}>
                <line x1={x} y1={barY + 48} x2={x} y2={barY + (t.major ? 72 : 60)} stroke={WHITE} strokeOpacity={t.major ? 0.7 : 0.35} />
                {t.label && <text x={x} y={barY + 102} fill={DIM} fontFamily={MONO} fontSize={24} textAnchor="middle">{t.label}</text>}
              </g>); })}
            <line x1={x1 - scaleW} y1={barY + 170} x2={x1} y2={barY + 170} stroke={WHITE} strokeOpacity={0.8} strokeWidth={2} />
            <text x={x1} y={barY + 205} fill={WHITE} fontFamily={MONO} fontSize={24} textAnchor="end" letterSpacing={3}>{scale}</text>
            <text x={x0} y={barY + 205} fill={DIM} fontFamily={MONO} fontSize={24} letterSpacing={3}>ZOOM ×{Math.round(T / W).toLocaleString('en-US')}</text>
          </g>
        )}
      </svg>
      <div style={{ position: 'absolute', right: 160, top: 250, textAlign: 'right', opacity: big }}>
        <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 8, color: RED }}>WHAT WE HAVE</div>
        <div style={{ fontFamily: OSW, fontWeight: 700, fontSize: 190, lineHeight: 1, color: RED, textShadow: '0 0 40px rgba(255,74,54,0.35)' }}>3 HOURS</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the public confirmation list
export const ShotNeocpX: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const rows = [['P21kR1x', '04:52', '19.2', '100', 'NEW'], ['A11bQ3z', '03:10', '21.8', '41', ''], ['C44kT9a', '02:47', '22.1', '12', ''], ['ZTF0bF2', '01:58', '20.9', '63', ''], ['P21kM0c', '00:31', '21.4', '8', ''], ['K25Wq7e', '23:02', '22.0', '27', '']];
  const drop = ramp(f, 10, 26);
  const z = 1 + 0.06 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  const scan = (f * 9) % 1300;
  const obs = ['MAUNA KEA', 'CERRO PACHÓN', 'LA SILLA', 'HALEAKALĀ', 'MT LEMMON', 'SUTHERLAND', 'TENERIFE', 'CATALINA'];
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 40% 40%, #0c1220 0%, #020306 75%)', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: '42% 50%' }}>
        <div style={{ position: 'absolute', left: 110, top: 210, width: 1240, padding: '40px 48px', background: 'rgba(14,20,32,0.92)', border: '1px solid #2a3446', boxShadow: '0 0 0 1px rgba(255,178,74,0.05), 0 40px 120px rgba(0,0,0,0.7)' }}>
          <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 6, color: '#b5bfcd', marginBottom: 30 }}>NEAR-EARTH OBJECT CONFIRMATION LIST · PUBLIC</div>
          <div style={{ fontFamily: MONO, fontSize: 44, display: 'grid', gridTemplateColumns: '300px 220px 170px 250px 1fr', rowGap: 26 }}>
            {['OBJECT', 'POSTED', 'MAG', 'NEO SCORE', ''].map((h) => <div key={h} style={{ color: '#7d8796', fontSize: 24, letterSpacing: 4 }}>{h}</div>)}
            {rows.map((r, i) => r.map((c, j) => (
              <div key={`${i}${j}`} style={{ color: i === 0 ? (j === 4 ? '#111' : AMBER) : '#9aa4b4', opacity: i === 0 ? drop : 0.85, transform: i === 0 ? `translateY(${(1 - drop) * -26}px)` : `translateY(${drop * 0}px)`, background: i === 0 && j === 4 ? AMBER : 'none', padding: i === 0 && j === 4 ? '0 14px' : 0, justifySelf: 'start', textShadow: i === 0 ? '0 0 18px rgba(255,178,74,0.45)' : 'none' }}>{c}</div>
            )))}
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 172, height: 72, background: `rgba(255,178,74,${0.08 * drop})`, borderTop: `1px solid rgba(255,178,74,${0.4 * drop})`, borderBottom: `1px solid rgba(255,178,74,${0.4 * drop})` }} />
        </div>
        {/* observatories pulling the new object, one after another */}
        <div style={{ position: 'absolute', left: 1420, top: 230, width: 440, fontFamily: MONO, fontSize: 29, lineHeight: 1.95, color: '#aab4c2' }}>
          <div style={{ color: DIM, fontSize: 24, letterSpacing: 4, marginBottom: 12 }}>FOLLOW-UP REQUESTS</div>
          {obs.map((o, i) => { const a = ramp(f, 30 + i * 11, 38 + i * 11); return <div key={o} style={{ opacity: a, transform: `translateX(${(1 - a) * 30}px)` }}><span style={{ color: AMBER }}>→</span> {o}</div>; })}
        </div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: scan - 100, height: 2, background: 'rgba(160,200,255,0.10)' }} />
      <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 1px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 4px)' }} />
    </AbsoluteFill>
  );
};
