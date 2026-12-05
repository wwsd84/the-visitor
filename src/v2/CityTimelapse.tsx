import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { MONO, OSW, countdownAt, vignette } from '../ui/DocOverlay';
import * as TL from './timeline';

/**
 * 26: the city wakes. Round 24 (motion review, round 23: 5/10: the lit windows read as composited; an inpainting smear on
 * the bedroom wall; the phone a flat rectangle; a lamp that lit with nobody there; 17 minutes of clock over real-time action).
 *
 *  1. A real time-lapse, as filmed: the backs of terraced houses in Brussels ("Sunset on Avenue Marie-José,
 *     Woluwe-Saint-Lambert", Wikimedia Commons, CC BY 4.0), the section after the sky has settled to night, in which rooms
 *     keep lighting up. scripts/r24_city_graded.py gives every frame one exposure, one white balance and one tone curve
 *     (no masks, no keys, no replaced sky) and pushes in slowly.
 *  2. One locked macro (scripts/r24_phone_macro.py): a phone face down on a nightstand (Poly Haven wood, CC0) before dawn.
 *     It buzzes; its light leaks out round its edges onto the wood and up the wall; the dawn greys the wall as the clock
 *     runs (a locked frame: time passing). A silhouette hand reaches in and tips it up: the screen turns to the camera.
 *  3. The lock screen full frame, held in that hand: the alert, readable at phone size. Cut to the phone (27).
 */
const CITY_N = 70, MACRO_N = 50, INS_N = 30;
const pad = (n: number) => String(n).padStart(3, '0');
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const FROM = TL.SHOTS.find((s) => s.id === 'cityPhones')?.from ?? 0;

/** The lock screen, close up and filling the frame: drawn UI, no brand or carrier. */
const LockScreen: React.FC<{ k: number; f: number }> = ({ k, f }) => {
  const cd = countdownAt(TL.CLOCK, FROM + f - k) ?? 120;  // the time the alert landed, by the countdown (impact 07:52)
  const m = 7 * 60 + 52 - cd;
  const clock = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const s = 1.0 + 0.04 * sstep(0, INS_N, k);            // a slow push toward the card
  const dx = 3 * Math.sin(k * 0.11), dy = 2 * Math.sin(k * 0.083 + 1.1);  // held in a hand: the slightest drift
  return (
    <AbsoluteFill style={{ background: '#05070b', overflow: 'hidden' }}>
      {/* the dark room behind, lit by the screen */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 1000px 760px at 50% 50%, rgba(110,140,200,0.36), rgba(40,55,90,0.14) 45%, rgba(4,6,10,0) 80%)' }} />
      <AbsoluteFill style={{ transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${s.toFixed(4)}) rotate(-4deg)`, transformOrigin: '52% 50%' }}>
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
          {/* the glass's sheen */}
          <div style={{ position: 'absolute', inset: 18, borderRadius: 62, background: 'linear-gradient(125deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 35%)' }} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.45) }} />
      <div style={{ position: 'absolute', right: 70, bottom: 56, fontFamily: MONO, fontWeight: 700, fontSize: 36, letterSpacing: 4, color: 'rgba(246,242,234,0.95)', textShadow: '0 0 4px rgba(0,0,0,0.95), 0 2px 12px rgba(0,0,0,0.9)' }}>NOT A REAL ALERT</div>
    </AbsoluteFill>
  );
};

export const ShotCityTimelapse: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const cut = Math.max(1, dur - MACRO_N - INS_N);   // 70 frames of city, 50 of the macro, 30 of the lock screen
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover' };
  if (f < cut) {
    const i = Math.min(CITY_N - 1, Math.round((f * (CITY_N - 1)) / Math.max(1, cut - 1)));
    return (
      <AbsoluteFill style={{ background: '#05070c' }}>
        <Img src={staticFile(`assets/ph/city_tl/c_${pad(i)}.webp`)} style={full} />
        <AbsoluteFill style={{ background: vignette(0.38) }} />
      </AbsoluteFill>
    );
  }
  const k = f - cut;
  if (k >= MACRO_N) return <LockScreen k={k - MACRO_N} f={f} />;
  // one locked frame: no camera move at all
  return (
    <AbsoluteFill style={{ background: '#030406' }}>
      <Img src={staticFile(`assets/ph/phone_macro/m_${pad(k)}.webp`)} style={full} />
      <AbsoluteFill style={{ background: vignette(0.3) }} />
    </AbsoluteFill>
  );
};
