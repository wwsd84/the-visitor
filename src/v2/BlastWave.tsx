import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';

/**
 * 31, round 22: three cuts, all real footage of one haboob (Phoenix, 5 July 2011, TheOkjoe, CC BY 3.0).
 *
 *  - 0-150: the rooftop. The storm is the sky and swallows the city by a depth estimate of the plate, lobe by lobe, far
 *    blocks first, then the tower, then the roofs beside us (scripts/r21_shock_haboob.py).
 *  - 150-196: looking straight up as the wall's edge rolls over the last of the sky (the same storm, from under it).
 *  - 196-212: the hit: brush thrashing in the gust front, the camera knocked about, grit streaming.
 *  - 212-end: inside it, the murk, where only the lights of the street still show.
 */
export const BW_OURS = 196;
const CUT1 = 150, CUT3 = BW_OURS + 16;
const real = (p: string, k: number, n: number) => staticFile(`assets/ph/haboob2/${p}_${String(Math.max(0, Math.min(n, Math.round(k)))).padStart(3, '0')}.jpg`);
const NF = 280, DW = 1725, DH = 1425, SEQ_N = 226; // the keyed sequence: frames, size
const FLANK = 0.86; // where the cloud's billowing flank sits across the (mirrored) frame, from its right edge
const dust = (k: number) => staticFile(`assets/ph/dust/d_${String(Math.max(0, Math.min(NF - 1, Math.round(k)))).padStart(3, '0')}.webp`);
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// the near front: its flank's x on screen (in from off the right, across the whole frame by the time it reaches us)
const B0 = 118;
const flankB = (f: number) => lerp(2150, -900, Math.pow(Math.min(1, Math.max(0, (f - B0) / (BW_OURS + 2 - B0))), 1.35));

export const ShotBlastWave: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const grit = useMemo(() => { const r = rng(77); return Array.from({ length: 900 }, () => ({ x: r(), y: r(), z: r(), t0: r(), w: r() })); }, []);
  const gritRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    // grit, leaves and paper driven ahead of the front, thickening and speeding up as it comes; nearer specks bigger, faster, blurrier
    const g = gritRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    // round 22: only on the rooftop and at the hit (over the look-up and the murk the streaks read as scratches)
    const den = f < CUT1 ? sstep(70, CUT1 - 5, f) : f >= BW_OURS && f < CUT3 ? 0.6 : 0;
    const n = Math.floor(grit.length * den);
    for (let i = 0; i < n; i++) {
      const q = grit[i]; const sp = (14 + 70 * q.z * q.z) * (0.5 + 0.8 * sstep(90, BW_OURS, f));
      const x = ((q.x * 2600 - (f + q.t0 * 400) * sp) % 2600 + 2600) % 2600 - 340, y = 260 + q.y * 900 + 40 * Math.sin(f * 0.07 + q.t0 * 9) - (f * sp * 0.08 * (q.w - 0.3)) % 300;
      // round 20: fewer flapping pieces; the rest are motion-blurred streaks, not confetti
      const big = q.w > 0.988; const sz = (0.8 + 3.2 * q.z) * (big ? 3 : 1);
      g.globalAlpha = (0.25 + 0.6 * q.z) * Math.min(1, den * 1.6);
      g.fillStyle = big ? 'rgba(96,82,66,1)' : 'rgba(58,44,32,1)';
      if (big) { g.save(); g.translate(x, y); g.rotate(f * 0.3 + q.t0 * 6); g.fillRect(-sz, -sz * 0.6 * Math.abs(Math.sin(f * 0.2 + q.t0 * 4)), sz * 2, sz * 1.2 * Math.abs(Math.sin(f * 0.2 + q.t0 * 4)) + 0.5); g.restore(); }
      else { g.globalAlpha *= 0.7; g.fillRect(x, y, sz + sp * 0.9 * q.z, Math.max(0.7, sz * 0.4)); }
    }
    g.globalAlpha = 1;
  }, [f, grit]);
  // the near front, over everything: bottom below the frame, flank sweeping right to left
  const sB = 2.3 + 0.9 * sstep(B0, BW_OURS + 10, f);
  const wB = DW * sB, hB = DH * sB, fl = flankB(f), rB = fl + FLANK * wB;
  // the light: the wall takes the sun, everything goes brown and flat
  const dim = sstep(50, 190, f);
  const dt = f - BW_OURS;
  // the hit: a hard jolt when the front reaches our roof, a ringing shudder after it; a tremor as it comes
  const jolt = dt < 0 ? 0 : Math.exp(-dt / 6) * 42 + Math.exp(-dt / 40) * 5;
  // round 20: the wind buffets the camera as the front comes on, harder and harder, and keeps on inside the dust
  const tremor = 2.5 * sstep(100, BW_OURS - 45, f) + 11 * sstep(BW_OURS - 45, BW_OURS, f) + 7 * sstep(BW_OURS, BW_OURS + 8, f);
  const ox = (jolt + tremor) * Math.sin(f * 2.3) + (dt >= 0 && dt < 3 ? -30 : 0), oy = (jolt + tremor) * 0.7 * Math.sin(f * 3.1 + 1);
  const rot = (jolt * 0.035) * Math.sin(f * 1.7);
  const smear = dt >= 0 && dt < 10 ? 4 * Math.exp(-dt / 3) : 0;
  const inside = sstep(-2, 7, dt);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  // the footage frame is cut off at its top and at its far side (the cloud ran out of the camera's frame there): both feathered away
  const FEATHER = 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 24%), linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 22%)'; // in the frame's own coordinates (before the mirror)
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
        {/* round 21: the city in front of a real dust wall (the Phoenix haboob of 5 July 2011), composited offline
            (scripts/r21_shock_haboob.py): the footage is the sky, and the wall continues into the city by a depth estimate
            of the plate, the far blocks first, then the tower, then the roofs beside us. Opaque */}
        {f < CUT1 && <Img src={staticFile(`assets/ph/shock_seq/s_${String(Math.max(0, Math.min(SEQ_N - 1, f))).padStart(3, '0')}.webp`)} style={full} />}
        {/* round 22: under it, looking up: the wall's edge rolls over the last of the sky, pushing in */}
        {f >= CUT1 && f < BW_OURS && <Img src={real('u', f - CUT1, 46)} style={{ ...full, filter: 'sepia(0.6) saturate(0.75) brightness(0.84) contrast(1.12)', transform: `scale(${1.06 + 0.12 * sstep(CUT1, BW_OURS, f)})` }} />}
        {/* the hit: the gust front, brush thrashing */}
        {f >= BW_OURS && f < CUT3 && <Img src={real('k', f - BW_OURS, 18)} style={{ ...full, filter: 'sepia(0.5) saturate(0.85) brightness(0.8) contrast(1.15)', transform: 'scale(1.1)' }} />}
        {/* inside: the murk, only the street's lights */}
        {f >= CUT3 && <Img src={real('m', f - CUT3, 19)} style={{ ...full, filter: `sepia(0.55) saturate(0.9) brightness(${lerp(0.78, 0.6, sstep(CUT3, dur, f))}) contrast(1.1)`, transform: `scale(${1.08 + 0.03 * sstep(CUT3, dur, f)})` }} />}
        {/* the air thickens in the last moments */}
        <div style={{ ...full, background: 'rgb(90,84,76)', opacity: f < CUT1 ? 0.3 * sstep(CUT1 - 20, CUT1, f) : 0.5 * sstep(BW_OURS - 20, BW_OURS - 1, f) * (f < BW_OURS ? 1 : 0) }} />
        <canvas ref={gritRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.6px)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.45 + 0.1 * dim) }} />
    </AbsoluteFill>
  );
};
