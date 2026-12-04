import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';
import { PhotoTrail } from './PhotoTrail';
import MAP from './shock_windows.json';

/**
 * 31, rebuilt (round 16): the dust wall is real footage.
 *
 * Five rounds of procedural dust (noise masks, painted fronts, textured cards) read as a flat 2D layer. The wall is now
 * a real billowing cloud: NASA's 4K causeway footage of a launch ground cloud (public domain), keyed off its blue sky,
 * the launch towers painted out, graded to dust and played at 6x so it boils (scripts/r16_dust_key.py;
 * frames in public/assets/ph/dust, gitignored). It rises behind the real city plate's skyline and
 * grows as it comes, the light going brown as it takes the sun; a near front of the same cloud rolls over the rooftops
 * from the right, the windows blowing out just ahead of it; when it reaches our roof the camera takes the hit and we
 * are inside it, then the hard cut to the empty room.
 */
const S = 0.6; // plate px (3200 wide) to composition px
type Win = number[];
const WINS = MAP.windows as Win[];
export const BW_OURS = 196;
const PLATE = 'saturate(0.68) brightness(1.1) contrast(1.08) sepia(0.06)';
const NF = 280, DW = 1725, DH = 1425; // the keyed sequence: frames, size
const FLANK = 0.86; // where the cloud's billowing flank sits across the (mirrored) frame, from its right edge
const dust = (k: number) => staticFile(`assets/ph/dust/d_${String(Math.max(0, Math.min(NF - 1, Math.round(k)))).padStart(3, '0')}.webp`);
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// the near front: its flank's x on screen (in from off the right, across the whole frame by the time it reaches us)
const B0 = 118;
const flankB = (f: number) => lerp(2150, -900, Math.pow(Math.min(1, Math.max(0, (f - B0) / (BW_OURS + 2 - B0))), 1.35));
// a pane goes as the overpressure ahead of the front reaches it: when the flank is ~260 px to its right
const breakAt = (x: number) => { for (let f = B0; f < 240; f++) if (flankB(f) <= x + 260) return f; return 999; };

export const ShotBlastWave: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const glassRef = useRef<HTMLCanvasElement>(null);
  const wins = useMemo(() => WINS.map((w) => ({ w, t: breakAt(w[0] * S + w[2] * S * 0.5) + (w[1] * S) / 400 })), []);
  const glitter = useMemo(() => { const r = rng(31); return wins.flatMap(({ w, t }) => Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({ x: w[0] + r() * w[2], y: w[1] + r() * w[3], t: t + r() * 2, vx: -(60 + r() * 200), vy: -40 - r() * 120, ph: r() * 6.28, sp: 0.4 + r() * 0.8 }))); }, [wins]);

  useLayoutEffect(() => {
    // glass: each pane catches the sky as it swings out (a brief glint), then the frame is a dark hole; glitter falls
    const g = glassRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const { w, t } of wins) {
      const dt = f - t; if (dt < 0) continue;
      const x = w[0] * S, y = w[1] * S, ww = w[2] * S, hh = w[3] * S;
      const lit = sstep(60, 130, w[5] ?? 120);
      g.fillStyle = `rgba(12,11,10,${0.6 * lit * sstep(1, 5, dt)})`; g.fillRect(x + 1, y + 1, ww - 2, hh - 2);
      if (dt < 5) {
        const a = (0.35 + 0.55 * lit) * (1 - dt / 5); const off = hh * 0.25 * dt;
        const gr = g.createLinearGradient(x, y + off, x + ww, y + off + hh);
        gr.addColorStop(0, `rgba(236,242,250,${a * 0.4})`); gr.addColorStop(0.5, `rgba(250,252,255,${a})`); gr.addColorStop(1, `rgba(236,242,250,${a * 0.3})`);
        g.fillStyle = gr; g.fillRect(x, y + off, ww, Math.max(2, hh * (1 - dt / 6)));
      }
    }
    for (const q of glitter) {
      const t = (f - q.t) / 30; if (t < 0 || t > 2.2) continue;
      const x = (q.x + q.vx * t) * S, y = (q.y + q.vy * t + 0.5 * 360 * t * t) * S;
      const tw = Math.max(0, Math.sin(q.ph + f * q.sp)) ** 6;
      const a = (0.25 + 0.7 * tw) * (1 - t / 2.2); const d = 1 + 1.6 * tw;
      g.fillStyle = `rgba(245,248,255,${a})`; g.fillRect(x, y, d, d);
    }
  }, [f, wins, glitter]);

  // the far wall: low on the right horizon at first, towering over the city by the time the near front arrives
  const sA = 0.27 + 1.05 * sstep(10, 150, f) + 0.3 * sstep(150, 205, f);
  // the cloud's lobes (about 37% down the frame) are kept in the sky band as it grows; its base is behind the skyline
  const wA = DW * sA, hA = DH * sA, rA = 1920 + 0.18 * wA - 260 * sstep(40, 200, f), bA = 300 + 0.63 * hA;
  // the near front, over everything: bottom below the frame, flank sweeping right to left
  const sB = 2.3 + 0.9 * sstep(B0, BW_OURS + 10, f);
  const wB = DW * sB, hB = DH * sB, fl = flankB(f), rB = fl + FLANK * wB;
  // the light: the wall takes the sun, everything goes brown and flat
  const dim = sstep(50, 190, f);
  const dt = f - BW_OURS;
  // the hit: a hard jolt when the front reaches our roof, a ringing shudder after it; a tremor as it comes
  const jolt = dt < 0 ? 0 : Math.exp(-dt / 6) * 42 + Math.exp(-dt / 40) * 5;
  const tremor = 6 * sstep(BW_OURS - 45, BW_OURS, f);
  const ox = (jolt + tremor) * Math.sin(f * 2.3) + (dt >= 0 && dt < 3 ? -30 : 0), oy = (jolt + tremor) * 0.7 * Math.sin(f * 3.1 + 1);
  const rot = (jolt * 0.035) * Math.sin(f * 1.7);
  const smear = dt >= 0 && dt < 10 ? 4 * Math.exp(-dt / 3) : 0;
  const inside = sstep(-2, 7, dt);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  // the footage frame is cut off at its top and at its far side (the cloud ran out of the camera's frame there): both feathered away
  const FEATHER = 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 24%), linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 22%)'; // in the frame's own coordinates (before the mirror)
  const cloud = (k: number, l: number, t: number, w: number, h: number, filter: string, opacity = 1, flip = true, feather = true): React.ReactNode =>
    <Img src={dust(k)} style={{ position: 'absolute', left: l, top: t, width: w, height: h, transform: flip ? 'scaleX(-1)' : undefined, filter, opacity,
      ...(feather ? { WebkitMaskImage: FEATHER, maskImage: FEATHER, WebkitMaskComposite: 'source-in', maskComposite: 'intersect' } : {}) }} />;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${ox}px, ${oy}px) rotate(${rot}deg) scale(${1.06 + 0.1 * sstep(BW_OURS - 15, BW_OURS + 12, f)})`, filter: smear > 0.2 ? `blur(${smear}px)` : undefined }}>
        <Img src={staticFile('assets/ph/plates/shock.jpg')} style={{ ...full, filter: PLATE }} />
        {/* the photograph was taken at dusk: its sky is replaced by a clear winter morning, as on 15 February 2013 */}
        <div style={{ ...full, background: 'linear-gradient(180deg, #6f8fb4 0%, #8eaac8 30%, #b9c8d6 52%, #d3d9de 64%)' }} />
        {/* the asteroid's smoke train, still hanging over the city (the real Chelyabinsk train) */}
        <PhotoTrail from={{ x: 2200 - f * 0.12, y: 40 }} to={{ x: -300 - f * 0.12, y: 300 }} reveal={1} across={0.4} day feather={0.01}
          filter="saturate(0.55) brightness(1.18) contrast(0.78) blur(0.9px)" opacity={0.86 * (1 - 0.5 * dim)} />
        {/* the sky browns as the wall comes */}
        <div style={{ ...full, background: 'linear-gradient(250deg, rgba(120,98,76,0.95) 0%, rgba(150,126,100,0.7) 45%, rgba(168,142,112,0.25) 100%)', opacity: 0.6 * dim }} />
        {/* a haze band on the horizon, ahead of the wall */}
        <div style={{ ...full, background: 'linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(176,154,128,0.7) 55%, rgba(0,0,0,0) 70%)', opacity: 0.35 + 0.4 * dim }} />
        {/* the far wall (real cloud footage), behind the skyline */}
        {cloud(f * 0.9, rA - wA, bA - hA, wA, hA, `brightness(${lerp(1.08, 0.82, dim)}) contrast(1.1) blur(${lerp(1.4, 0.4, sstep(0, 150, f))}px)`)}
        {/* a second, darker mass behind its flank, so the wall has depth, not a single edge */}
        {cloud(50 + f * 0.8, rA - wA * 0.62 - 380 * sstep(20, 190, f), bA - hA * 0.82, wA * 0.82, hA * 0.82, `brightness(${lerp(0.9, 0.66, dim)}) contrast(1.05) blur(1.5px)`, 0.9, false)}
        <Img src={staticFile('assets/ph/plates/shock_fg.png')} style={{ ...full, filter: PLATE }} />
        <canvas ref={glassRef} width={1920} height={1080} style={full} />
        {/* the light on the city drops and browns with the sky */}
        <div style={{ ...full, background: 'rgb(120,96,72)', mixBlendMode: 'multiply', opacity: 0.5 * dim }} />
        <div style={{ ...full, background: 'rgb(150,124,96)', opacity: 0.16 * dim }} />
        {/* the near front, rolling over the rooftops from the right */}
        {f >= B0 - 2 && cloud(100 + (f - B0), rB - wB, 560 - 0.4 * hB, wB, hB, `brightness(${lerp(1.0, 0.86, dim)}) contrast(1.22) blur(${1.2 + 1.8 * sstep(150, BW_OURS, f)}px)`)}
        {/* inside it: the cloud's own interior filling the lens, streaming past, the light going */}
        {dt >= -2 && (() => { const sc = 2.6 + 3.6 * sstep(-2, 30, dt), w = DW * sc, h = DH * sc; return cloud(200 + (f - BW_OURS) * 1.5, 960 - 0.66 * w - dt * 14, 520 - 0.37 * h, w, h, `brightness(${lerp(0.95, 0.58, sstep(2, 29, dt))}) contrast(1.45) blur(${2 + 3 * (1 - inside)}px)`, inside, true, false); })()}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5 + 0.2 * dim) }} />
    </AbsoluteFill>
  );
};
