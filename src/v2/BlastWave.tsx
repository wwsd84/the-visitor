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
  const grit = useMemo(() => { const r = rng(77); return Array.from({ length: 900 }, () => ({ x: r(), y: r(), z: r(), t0: r(), w: r() })); }, []);
  const gritRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    // grit, leaves and paper driven ahead of the front, thickening and speeding up as it comes; nearer specks bigger, faster, blurrier
    const g = gritRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    const den = sstep(70, BW_OURS - 5, f) * (1 - sstep(BW_OURS + 4, BW_OURS + 20, f));
    const n = Math.floor(grit.length * den);
    for (let i = 0; i < n; i++) {
      const q = grit[i]; const sp = (14 + 70 * q.z * q.z) * (0.5 + 0.8 * sstep(90, BW_OURS, f));
      const x = ((q.x * 2600 - (f + q.t0 * 400) * sp) % 2600 + 2600) % 2600 - 340, y = 260 + q.y * 900 + 40 * Math.sin(f * 0.07 + q.t0 * 9) - (f * sp * 0.08 * (q.w - 0.3)) % 300;
      const big = q.w > 0.97; const sz = (0.8 + 3.2 * q.z) * (big ? 3 : 1);
      g.globalAlpha = (0.25 + 0.6 * q.z) * Math.min(1, den * 1.6);
      g.fillStyle = big ? 'rgba(150,132,108,1)' : 'rgba(58,44,32,1)';
      if (big) { g.save(); g.translate(x, y); g.rotate(f * 0.3 + q.t0 * 6); g.fillRect(-sz, -sz * 0.6 * Math.abs(Math.sin(f * 0.2 + q.t0 * 4)), sz * 2, sz * 1.2 * Math.abs(Math.sin(f * 0.2 + q.t0 * 4)) + 0.5); g.restore(); }
      else g.fillRect(x, y, sz + sp * 0.35 * q.z, Math.max(0.8, sz * 0.5));
    }
    g.globalAlpha = 1;
  }, [f, grit]);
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
  // it fills the whole horizon and comes at us: it grows, and its base slides down the city toward the lens
  const grow = Math.pow(sstep(-10, 200, f), 1.15);
  const sA = 0.7 + 1.3 * grow, wA = DW * sA, hA = DH * sA, bA = 1470 + 980 * grow; // its cut-off base always below the frame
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
  const FEATHER2 = 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 26%), linear-gradient(90deg, rgba(0,0,0,0) 2%, #000 32%, #000 66%, rgba(0,0,0,0) 94%)';
  const cloud = (k: number, l: number, t: number, w: number, h: number, filter: string, opacity = 1, flip = true, feather: boolean | string = true, shade = 0.75): React.ReactNode => {
    const src = dust(k); const fm = feather === true ? FEATHER : feather === false ? undefined : feather;
    // the cloud is lit from above: its base, in its own shadow, goes near black-brown. Done with a darkened copy of the same
    // frame under a gradient mask, as a sibling (nested or url() masks on layers this size hang the renderer)
    const SHADE = 'linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,0.65) 62%, #000 100%)';
    const base: React.CSSProperties = { position: 'absolute', left: l, top: t, width: w, height: h, transform: flip ? 'scaleX(-1)' : undefined };
    const m = (x?: string): React.CSSProperties => x ? { WebkitMaskImage: x, maskImage: x, WebkitMaskComposite: 'source-in', maskComposite: 'intersect' } : {};
    return (
      <>
        <Img src={src} style={{ ...base, filter, opacity, ...m(fm) }} />
        {shade > 0 && <Img src={src} style={{ ...base, filter: `${filter} brightness(0.32) saturate(1.2)`, opacity: opacity * shade, ...m(fm ? `${fm}, ${SHADE}` : SHADE) }} />}
      </>
    );
  };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${ox}px, ${oy}px) rotate(${rot}deg) scale(${1.06 + 0.1 * sstep(BW_OURS - 15, BW_OURS + 12, f)})`, filter: smear > 0.2 ? `blur(${smear}px)` : undefined }}>
        <Img src={staticFile('assets/ph/plates/shock.jpg')} style={{ ...full, filter: PLATE }} />
        {/* the photograph was taken at dusk: its sky is replaced by a clear winter morning, as on 15 February 2013 */}
        <div style={{ ...full, background: 'linear-gradient(180deg, #6f8fb4 0%, #8eaac8 30%, #b9c8d6 52%, #d3d9de 64%)' }} />
        {/* the asteroid's smoke train, still hanging over the city (the real Chelyabinsk train) */}
        <PhotoTrail from={{ x: 2200 - f * 0.12, y: 40 }} to={{ x: -300 - f * 0.12, y: 300 }} reveal={1} across={0.4} day feather={0.01}
          filter="saturate(0.55) brightness(1.18) contrast(0.78) blur(0.9px)" opacity={0.86 * (1 - 0.9 * dim)} />
        {/* the whole sky goes brown and dark as the wall takes the sun, from the right first */}
        <div style={{ ...full, background: 'linear-gradient(250deg, rgba(70,52,38,1) 0%, rgba(104,82,62,0.96) 50%, rgba(128,104,80,0.9) 100%)', opacity: 0.5 * sstep(70, 190, f) }} />
        {/* a dust haze on the horizon, ahead of the wall */}
        <div style={{ ...full, background: 'linear-gradient(180deg, rgba(0,0,0,0) 34%, rgba(150,124,96,0.8) 56%, rgba(0,0,0,0) 72%)', opacity: 0.12 + 0.45 * grow }} />
        {/* the far wall (real cloud footage) along the whole horizon, nearer and bigger on the right */}
        {[0, 1, 2, 3, 4].map((k) => {
          const sc = 1 + 0.12 * k, w = wA * sc, h = hA * sc, cx = 960 + (k - 2) * wA * 0.36;
          return <React.Fragment key={k}>{cloud(f * 0.9 + k * 63, cx - w / 2, bA + (k % 2 === 1 ? 90 : 0) - h * (0.9 + 0.1 * grow), w, h, `brightness(${lerp(1.2, 1.05, dim)}) contrast(${lerp(1.3, 1.5, dim)}) blur(${lerp(0.9, 0.4, grow)}px)`, 1, k % 2 === 0, FEATHER2, 0.35 * (1 - 0.7 * grow))}</React.Fragment>;
        })}
        {/* a low rolling base of dust running along the streets ahead of it */}
        {f >= 80 && [0, 1].map((k) => { const sg = 1.5 + 0.6 * sstep(80, BW_OURS, f), w = DW * sg, h = DH * sg * 0.42, x = lerp(2100, -700, Math.pow(sstep(80, BW_OURS + 6, f), 1.2)) + k * w * 0.5;
          return <React.Fragment key={k}>{cloud(30 + f * 1.2 + k * 90, x - w * 0.1, 1080 - h * 0.8, w, h, `brightness(${lerp(0.95, 0.75, dim)}) contrast(1.1) blur(1.5px)`, sstep(80, 110, f), k === 1, FEATHER2, 0.6)}</React.Fragment>; })}
        <Img src={staticFile('assets/ph/plates/shock_fg.png')} style={{ ...full, filter: PLATE }} />
        <canvas ref={glassRef} width={1920} height={1080} style={full} />
        {/* the light on the city drops and browns with the sky */}
        <div style={{ ...full, background: 'rgb(132,106,80)', mixBlendMode: 'multiply', opacity: 0.45 * dim }} />
        {/* the wall's shadow running across the city from the right, ahead of the front */}
        {(() => { const e = lerp(2500, -700, sstep(40, 185, f)); const m = `linear-gradient(90deg, rgba(0,0,0,0) ${e - 500}px, #000 ${e + 250}px)`;
          return <div style={{ ...full, background: 'rgb(78,60,44)', mixBlendMode: 'multiply', opacity: 0.75, WebkitMaskImage: m, maskImage: m }} />; })()}
        <div style={{ ...full, background: 'rgb(150,124,96)', opacity: 0.12 * dim }} />
        {/* the air itself thickens as the front arrives: the city goes soft and brown behind it */}
        <div style={{ ...full, background: 'rgb(104,80,58)', opacity: 0.72 * sstep(BW_OURS - 40, BW_OURS - 2, f) }} />
        {/* the near front, rolling over the rooftops from the right */}
        {f >= B0 - 2 && cloud(100 + (f - B0), rB - wB, 560 - 0.4 * hB, wB, hB, `brightness(${lerp(1.0, 0.86, dim)}) contrast(1.22) blur(${1.2 + 1.8 * sstep(150, BW_OURS, f)}px)`, 1, true, true, 0.95)}
        <canvas ref={gritRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.6px)' }} />
        {/* inside it: the cloud's own interior filling the lens, streaming past, the light going */}
        {dt >= -2 && (() => { const sc = 2.6 + 3.6 * sstep(-2, 30, dt), w = DW * sc, h = DH * sc; return cloud(200 + (f - BW_OURS) * 1.5, 960 - 0.66 * w - dt * 14, 520 - 0.37 * h, w, h, `brightness(${lerp(0.78, 0.48, sstep(2, 29, dt))}) contrast(1.35) blur(${2 + 3 * (1 - inside)}px)`, inside, true, false, 1); })()}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5 + 0.2 * dim) }} />
    </AbsoluteFill>
  );
};
