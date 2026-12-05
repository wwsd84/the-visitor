import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { MONO, OSW, countdownAt, vignette } from '../ui/DocOverlay';
import * as TL from './timeline';

/**
 * 26: the city wakes. Round 23 (cold review, round 22: windows read as flat painted fills with smeared glow; a near-black
 * frame; a hotel, not a home; warm light with the lamp off; the alert unreadable).
 *
 *  1. A real time-lapse: the backs of terraced houses in Brussels ("Sunset on Avenue Marie-José, Woluwe-Saint-Lambert",
 *     Wikimedia Commons, CC BY 4.0), in which real rooms light up one by one. scripts/r23_city_timelapse.py takes out the
 *     camera's exposure ramp, grades the houses down to the blue before dawn, and lets each lit room through exactly as the
 *     camera saw it (one global gain: no per-room fill, tint, roll-off or glow); the sky is replaced with a dawn; slow push.
 *  2. One bedroom (a real Poly Haven panorama, CC0, the hotel's cards and slips painted out), relit in
 *     scripts/r23_bedside_alert.py: the phone on the sheet is already lit at the cut, then the alert flashes, each flash
 *     throwing a cold pool over the sheet, pillow and wall.
 *  3. The alert, full frame: the lock screen close up, red EMERGENCY ALERT header, readable at phone size.
 *  4. Back to the room: the reading lamp's head lights up and the room goes warm. Cut to the phone (27).
 */
const CITY_SRC = 106, BED_N = 60, INS0 = 20, INS1 = 40;
const pad = (n: number) => String(n).padStart(3, '0');
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const FROM = TL.SHOTS.find((s) => s.id === 'cityPhones')?.from ?? 0;

/** The lock screen, close up and filling the frame: drawn UI, no brand or carrier. */
const LockScreen: React.FC<{ k: number; f: number }> = ({ k, f }) => {
  const cd = countdownAt(TL.CLOCK, FROM + f - k) ?? 120;  // the time the alert landed, by the countdown (impact 07:52)
  const m = 7 * 60 + 52 - cd;
  const clock = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const flash = Math.exp(-k / 2.2);                     // the alert lands: the screen flares, then settles
  const s = 1.0 + 0.05 * sstep(0, INS1 - INS0, k);      // a slow push toward the card
  const buzz = k < 8 ? Math.sin(k * 9.3) * 3 : 0;       // the phone buzzing on the sheet
  return (
    <AbsoluteFill style={{ background: '#05070b', overflow: 'hidden' }}>
      {/* the sheet round the phone, lit by its screen */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 900px 700px at 52% 55%, rgba(120,150,210,0.42), rgba(40,55,90,0.18) 45%, rgba(4,6,10,0) 80%)' }} />
      <AbsoluteFill style={{ transform: `translate(${buzz}px, 0px) scale(${s}) rotate(-7deg)`, transformOrigin: '52% 50%' }}>
        {/* the phone: dark body, thin bezel */}
        <div style={{ position: 'absolute', left: 960 - 330, top: -40, width: 660, height: 1240, borderRadius: 78, background: '#0b0c0f', boxShadow: '0 0 0 3px #2a2c31, 0 40px 120px rgba(0,0,0,0.7), 0 0 160px rgba(120,160,255,0.35)' }}>
          <div style={{ position: 'absolute', inset: 18, borderRadius: 62, overflow: 'hidden', background: 'linear-gradient(180deg, #1d2a48 0%, #0c1222 70%, #070a12 100%)' }}>
            <div style={{ position: 'absolute', top: 120, width: '100%', textAlign: 'center', fontFamily: OSW, fontWeight: 300, fontSize: 170, color: '#e8edf6', letterSpacing: 2 }}>{clock}</div>
            {/* the alert card */}
            <div style={{ position: 'absolute', left: 34, right: 34, top: 430, borderRadius: 34, overflow: 'hidden', background: 'rgba(242,243,247,0.98)', boxShadow: '0 10px 40px rgba(0,0,0,0.45)' }}>
              <div style={{ background: '#c62218', color: '#fff', fontFamily: MONO, fontWeight: 700, fontSize: 40, letterSpacing: 1, padding: '26px 30px', whiteSpace: 'nowrap' }}>⚠ EMERGENCY ALERT</div>
              <div style={{ padding: '26px 34px 34px', fontFamily: "'Inter', sans-serif", color: '#111' }}>
                <div style={{ fontWeight: 700, fontSize: 54, lineHeight: 1.12 }}>Extreme threat. Stay indoors.</div>
                <div style={{ fontWeight: 400, fontSize: 44, lineHeight: 1.2, marginTop: 14, color: '#222' }}>Move to an inner room, away from windows.</div>
              </div>
            </div>
          </div>
          {/* the flash as it lands, and the glass's sheen */}
          <div style={{ position: 'absolute', inset: 18, borderRadius: 62, background: '#eef3ff', opacity: 0.6 * flash }} />
          <div style={{ position: 'absolute', inset: 18, borderRadius: 62, background: 'linear-gradient(125deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 35%)' }} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.45) }} />
      <div style={{ position: 'absolute', right: 70, bottom: 56, fontFamily: MONO, fontSize: 30, letterSpacing: 4, color: 'rgba(244,240,232,0.9)', textShadow: '0 1px 8px rgba(0,0,0,0.85)' }}>NOT A REAL ALERT</div>
    </AbsoluteFill>
  );
};

export const ShotCityTimelapse: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const cut = Math.max(1, dur - BED_N);   // 90 frames of city (the 106 rendered frames, sped up), 60 in the bedroom
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover' };
  if (f < cut) {
    const i = Math.min(CITY_SRC - 1, Math.round((f * (CITY_SRC - 1)) / Math.max(1, cut - 1)));
    return (
      <AbsoluteFill style={{ background: '#05070c' }}>
        <Img src={staticFile(`assets/ph/city_tl/c_${pad(i)}.webp`)} style={full} />
        <AbsoluteFill style={{ background: vignette(0.38) }} />
      </AbsoluteFill>
    );
  }
  const k = f - cut;
  if (k >= INS0 && k < INS1) return <LockScreen k={k - INS0} f={f} />;
  // from the pillow: a slow settle toward the phone, and the slightest breath of a handheld frame
  const s = 1.03 + 0.04 * sstep(0, BED_N, k);
  const dx = 4 * Math.sin(k * 0.09), dy = 3 * Math.sin(k * 0.071 + 1.3);
  return (
    <AbsoluteFill style={{ background: '#030406', overflow: 'hidden' }}>
      <Img src={staticFile(`assets/ph/bed_alert/b_${pad(Math.min(BED_N - 1, k))}.webp`)}
        style={{ ...full, transformOrigin: '52% 80%', transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${s.toFixed(4)})` }} />
      <AbsoluteFill style={{ background: vignette(0.22) }} />
    </AbsoluteFill>
  );
};
