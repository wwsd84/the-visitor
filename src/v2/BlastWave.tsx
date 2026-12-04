import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';
import { PhotoTrail } from './PhotoTrail';
import MAP from './shock_windows.json';

/**
 * 31, rebuilt (round 10): the blast wave as what it does, not as a wall of dust.
 *
 * A shock wave from an airburst eight kilometres up is invisible. In Chelyabinsk it was seen in its effects: windows
 * blowing out street by street, dust jumping off roofs, a hard jolt. Here it crosses the real city plate from the far
 * right, behind the skyline, to our roof: every detected window (scripts/r10_shock_maps.py, 580 of them) flashes as its
 * glass goes and stays dark, glitter falls from the frames, dust is torn off each roofline in turn and the air fills
 * with it, far blocks first, so the city behind is lost and never comes back. The camera takes the hit when the wave
 * reaches our roof; then paper and shards streak past.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const S = 0.6; // plate px (3200 wide) to composition px
type Win = number[];
const WINS = MAP.windows as Win[], ROOFS = MAP.roofs as number[][], ARR = MAP.arrival as number[][];
export const BW_OURS = 122; // the frame the wave reaches our roof
// grade: the dusk photograph pulled to a hazy late morning (neutral, a little brighter and crisper)
const PLATE = 'saturate(0.68) brightness(1.1) contrast(1.08) sepia(0.06)';

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const ShotBlastWave: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const glassRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null), veilRef = useRef<HTMLCanvasElement>(null);
  // glitter: a few pieces per window, falling and tumbling (catching the light as they turn)
  const glitter = useMemo(() => { const r = rng(31); return WINS.flatMap((w) => Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({ x: w[0] + r() * w[2], y: w[1] + r() * w[3], t: w[4] + r() * 2, vx: (r() - 0.3) * 120, vy: -30 - r() * 90, ph: r() * 6.28, sp: 0.4 + r() * 0.8, s: 2 + r() * 3 }))); }, []);
  const puffs = useMemo(() => { const r = rng(7); return ROOFS.flatMap((q) => Array.from({ length: 26 }, () => { const u = r(); return { x: q[0] + (q[2] - q[0]) * u, y: q[1] + (q[3] - q[1]) * u, t: q[4] + (1 - u) * 6 + r() * 3, vx: -(160 + r() * 260), vy: -(40 + r() * 140), s: 40 + r() * 90, a: 0.25 + r() * 0.3, near: q[1] > 1500 }; })); }, []);

  useLayoutEffect(() => {
    // glass: the flash as each pane goes, then a dark hole; glitter falling
    const g = glassRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const w of WINS) {
      const dt = f - w[4]; if (dt < 0) continue;
      const x = w[0] * S, y = w[1] * S, ww = w[2] * S, hh = w[3] * S;
      g.fillStyle = `rgba(14,13,12,${0.38 * sstep(0, 5, dt)})`; g.fillRect(x + 1, y + 1, ww - 2, hh - 2);
    }
    for (const q of glitter) {
      const t = (f - q.t) / 30; if (t < 0 || t > 2.2) continue;
      const x = (q.x + q.vx * t) * S, y = (q.y + q.vy * t + 0.5 * 360 * t * t) * S;
      const tw = Math.max(0, Math.sin(q.ph + f * q.sp)) ** 6;
      const a = (0.15 + 0.6 * tw) * (1 - t / 2.2); const d = 0.8 + 0.9 * tw;
      g.fillStyle = `rgba(245,248,255,${a})`; g.fillRect(x, y, d, d);
    }
  }, [f, glitter]);

  useLayoutEffect(() => {
    // dust torn off the roofs, blown away from the blast (to the left and up), spreading and thinning
    const g = dustRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 960, 540);
    for (const p of puffs) {
      const t = (f - p.t) / 30; if (t < 0) continue;
      const k = 1 - Math.exp(-t * 1.6); // decelerating
      const x = (p.x + p.vx * k * 1.4) * S / 2, y = (p.y + p.vy * k * 1.2 + 30 * t * t) * S / 2;
      const r = (p.s * (0.4 + 2.2 * k)) * S / 2 * (p.near ? 2.4 : 1);
      const a = p.a * Math.min(1, t * 6) * Math.exp(-t / 3.5) * (p.near ? 1.4 : 1);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(196,186,172,${a})`); gr.addColorStop(0.6, `rgba(186,176,162,${a * 0.5})`); gr.addColorStop(1, 'rgba(180,170,156,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // the haze the wave leaves behind it: it builds over each block after the wave passes, the farthest blocks most
    const v = veilRef.current?.getContext('2d'); if (!v) return;
    const img = v.createImageData(80, 45);
    for (let j = 0; j < 45; j++) for (let i = 0; i < 80; i++) {
      // dust rises from the streets behind the wave: its top climbs from street level to above the skyline
      const arr = Math.max(ARR[j][i], j < 21 ? 40 : 0); const far = arr < 70 ? 0.95 : arr < 100 ? 0.7 : 0.38;
      const top = 1800 - 1080 * sstep(arr + 4, arr + 80, f), y = j * 40 + 20;
      const a = far * sstep(top - 160, top + 160, y) * sstep(arr, arr + 30, f) + 0.1 * sstep(BW_OURS, BW_OURS + 60, f);
      const m = (j * 80 + i) * 4; img.data[m] = 176; img.data[m + 1] = 167; img.data[m + 2] = 154; img.data[m + 3] = 255 * Math.min(0.78, a);
    }
    v.putImageData(img, 0, 0);
  }, [f, puffs]);


  // the hit: a hard jolt when the wave reaches our roof, a ringing shudder after it; a small tremor as it comes
  const dt = f - BW_OURS;
  const jolt = dt < 0 ? 0 : Math.exp(-dt / 6) * 42 + Math.exp(-dt / 40) * 5;
  const tremor = 1.5 * sstep(BW_OURS - 40, BW_OURS, f);
  const ox = (jolt + tremor) * Math.sin(f * 2.3) + (dt >= 0 && dt < 3 ? -30 : 0), oy = (jolt + tremor) * 0.7 * Math.sin(f * 3.1 + 1);
  const rot = (jolt * 0.035) * Math.sin(f * 1.7);
  const smear = dt >= 0 && dt < 10 ? 4 * Math.exp(-dt / 3) : 0;
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${ox}px, ${oy}px) rotate(${rot}deg) scale(1.08)`, filter: smear > 0.2 ? `blur(${smear}px)` : undefined }}>
        <Img src={staticFile('assets/ph/plates/shock.jpg')} style={{ ...full, filter: PLATE }} />
        {/* the photograph was taken at dusk: its sky is replaced by a clear winter morning, as on 15 February 2013 */}
        <div style={{ ...full, background: 'linear-gradient(180deg, #6f8fb4 0%, #8eaac8 30%, #b9c8d6 52%, #d3d9de 64%)' }} />
        {/* the asteroid's smoke train, still hanging over the city when the wave arrives (the real Chelyabinsk train) */}
        <PhotoTrail from={{ x: 2200 - f * 0.12, y: 40 }} to={{ x: -300 - f * 0.12, y: 300 }} reveal={1} across={0.4} day feather={0.01}
          filter="saturate(0.55) brightness(1.18) contrast(0.78) blur(0.9px)" opacity={0.86} />
        {/* the air between: the train is kilometres away */}
        <div style={{ ...full, background: 'linear-gradient(180deg, rgba(170,188,206,0.18) 0%, rgba(190,202,214,0.3) 45%, rgba(210,216,222,0.4) 62%)' }} />
        <canvas ref={dustRef} width={960} height={540} style={{ ...full, filter: 'blur(4px)' }} />
        {/* the buildings in front of the sky, the trail and the dust lofted off the far roofs */}
        <Img src={staticFile('assets/ph/plates/shock_fg.png')} style={{ ...full, filter: PLATE }} />
        <canvas ref={glassRef} width={1920} height={1080} style={full} />
        <canvas ref={veilRef} width={80} height={45} style={{ ...full, filter: 'blur(40px)' }} />
      </AbsoluteFill>
      {vignette(0.5)}
    </AbsoluteFill>
  );
};
