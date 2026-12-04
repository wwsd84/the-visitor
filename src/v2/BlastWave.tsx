import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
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
// the wave's own clock: the arrival maps were made for a wave reaching us at frame 122; it now crosses the whole shot
// and reaches our roof near its end, so the shot ends on the hit
const WAVE_AT = 122;
export const BW_OURS = 196;
const TS = WAVE_AT / BW_OURS;
// the arrival map eroded (5x5 minimum) for the dust: where a near block meets a far one, the dust from behind reaches
// right up to the near block's edge instead of leaving a clear halo round it
const ARRD = ARR.map((row, j) => row.map((_, i) => { let m = Infinity; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const r = ARR[Math.min(44, Math.max(0, j + b))]; m = Math.min(m, r[Math.min(79, Math.max(0, i + a))]); } return m; })); // the frame the wave reaches our roof
// grade: the dusk photograph pulled to a hazy late morning (neutral, a little brighter and crisper)
const PLATE = 'saturate(0.68) brightness(1.1) contrast(1.08) sepia(0.06)';

const useImg = (file: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender(file));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = staticFile(file); }, [file, h]);
  return img;
};
// smooth value noise on a 160x90 grid (fixed), used to break the dust front into billows
const NOISE = (() => { const r = (() => { let sd = 99; return () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; })();
  const W = 41, H = 24, g = Array.from({ length: W * H }, () => r());
  const at = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = (t: number) => t * t * (3 - 2 * t);
    const q = (a: number, b: number) => g[((b % H + H) % H) * W + ((a % W + W) % W)];
    return (q(i, j) * (1 - s(u)) + q(i + 1, j) * s(u)) * (1 - s(v)) + (q(i, j + 1) * (1 - s(u)) + q(i + 1, j + 1) * s(u)) * s(v); };
  return (x: number, y: number) => 0.6 * at(x / 9, y / 9) + 0.4 * at(x / 3.5 + 7, y / 3.5 + 3); })();
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const ShotBlastWave: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const wt = f * TS; // wave time
  const wall = useImg('assets/archive/use/haboob_tex.jpg');
  const fgImg = useImg('assets/ph/plates/shock_fg.png');
  // where the buildings are (the plate's own matte) at the dust grid's resolution: over a building the dust follows the
  // front; in open sky it rises as a wall with a billowed crest
  const bld = useMemo(() => { if (!fgImg) return null; const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d')!; x.drawImage(fgImg, 0, 0, 320, 180);
    const d = x.getImageData(0, 0, 320, 180).data; const out = new Float32Array(320 * 180); for (let k = 0; k < out.length; k++) out[k] = d[k * 4 + 3] / 255; return out; }, [fgImg]);
  const glassRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null), maskRef = useRef<HTMLCanvasElement>(null);
  const coreRef = useRef<HTMLCanvasElement>(null), coreMaskRef = useRef<HTMLCanvasElement>(null), debrisRef = useRef<HTMLCanvasElement>(null);
  // glitter: a few pieces per window, falling and tumbling (catching the light as they turn)
  const glitter = useMemo(() => { const r = rng(31); return WINS.flatMap((w) => Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({ x: w[0] + r() * w[2], y: w[1] + r() * w[3], t: w[4] + r() * 2, vx: (r() - 0.3) * 160, vy: -40 - r() * 120, ph: r() * 6.28, sp: 0.4 + r() * 0.8 }))); }, []);
  const puffs = useMemo(() => { const r = rng(7); return ROOFS.flatMap((q) => Array.from({ length: 26 }, () => { const u = r(); return { x: q[0] + (q[2] - q[0]) * u, y: q[1] + (q[3] - q[1]) * u, t: q[4] + (1 - u) * 6 + r() * 3, vx: -(160 + r() * 260), vy: -(40 + r() * 140), s: 40 + r() * 90, a: 0.25 + r() * 0.3, near: q[1] > 1500 }; })); }, []);

  useLayoutEffect(() => {
    // glass: each pane catches the sky as it swings out (a brief bright glint), then the frame is a dark hole; glitter falls
    const g = glassRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const w of WINS) {
      const dt = wt - w[4]; if (dt < 0) continue;
      const x = w[0] * S, y = w[1] * S, ww = w[2] * S, hh = w[3] * S;
      const lit = sstep(60, 130, w[5] ?? 120); // panes that were already dark in the photograph barely change
      g.fillStyle = `rgba(12,11,10,${0.6 * lit * sstep(1, 5, dt)})`; g.fillRect(x + 1, y + 1, ww - 2, hh - 2);
      if (dt < 5) {
        // the glint: the falling pane tilts and reflects the bright sky, sliding down the frame
        const a = (0.35 + 0.55 * lit) * (1 - dt / 5); const off = hh * 0.25 * dt;
        const gr = g.createLinearGradient(x, y + off, x + ww, y + off + hh);
        gr.addColorStop(0, `rgba(236,242,250,${a * 0.4})`); gr.addColorStop(0.5, `rgba(250,252,255,${a})`); gr.addColorStop(1, `rgba(236,242,250,${a * 0.3})`);
        g.fillStyle = gr; g.fillRect(x, y + off, ww, Math.max(2, hh * (1 - dt / 6)));
      }
    }
    for (const q of glitter) {
      const t = (wt - q.t) / 30 / TS; if (t < 0 || t > 2.2) continue;
      const x = (q.x + q.vx * t) * S, y = (q.y + q.vy * t + 0.5 * 360 * t * t) * S;
      const tw = Math.max(0, Math.sin(q.ph + f * q.sp)) ** 6;
      const a = (0.25 + 0.7 * tw) * (1 - t / 2.2); const d = 1 + 1.6 * tw;
      g.fillStyle = `rgba(245,248,255,${a})`; g.fillRect(x, y, d, d);
    }
  }, [f, glitter]);

  useLayoutEffect(() => {
    // dust torn off the roofs, blown away from the blast (to the left and up), spreading and thinning
    const g = dustRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 960, 540);
    for (const p of puffs) {
      const t = (wt - p.t) / 30 / TS; if (t < 0) continue;
      const k = 1 - Math.exp(-t * 1.6);
      const x = (p.x + p.vx * k * 1.4) * S / 2, y = (p.y + p.vy * k * 1.2 + 30 * t * t) * S / 2;
      const r = (p.s * (0.4 + 2.2 * k)) * S / 2 * (p.near ? 2.4 : 1);
      const a = p.a * Math.min(1, t * 6) * Math.exp(-t / 3.5) * (p.near ? 1.4 : 1);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(196,186,172,${a})`); gr.addColorStop(0.6, `rgba(186,176,162,${a * 0.5})`); gr.addColorStop(1, 'rgba(180,170,156,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }, [f, puffs]);

  useLayoutEffect(() => {
    // the dust front over the city: block by block, far first, its edge broken into billows; it climbs from the
    // streets to the roofs behind the front. Its texture is the photographed dust wall, drifting with the wind.
    const m = maskRef.current?.getContext('2d'), o = frontRef.current?.getContext('2d'); if (!m || !o || !wall || !bld) return;
    const img = m.createImageData(480, 270), cm = coreMaskRef.current!.getContext('2d')!, cI = cm.createImageData(480, 270);
    // a 480 x 270 mask (the edges stair-stepped at 320 x 180); i, j stay in the 320 x 180 units the maps use
    for (let jj = 0; jj < 270; jj++) for (let ii = 0; ii < 480; ii++) { const i = ii / 1.5, j = jj / 1.5;
      // the arrival map is looked up through a drifting noise warp, so the boundaries between blocks (its 24 px cells) billow
      // instead of drawing straight edges across the frame
      const wx = (NOISE(i / 7 + f * 0.04, j / 7) - 0.5) * 9, wy = (NOISE(i / 7 + 31, j / 7 - f * 0.05) - 0.5) * 7;
      const fx = Math.min(79, Math.max(0, i / 4 + wx)), fy = Math.min(44, Math.max(0, j / 4 + wy)), i0 = Math.min(79, Math.floor(fx)), j0 = Math.min(44, Math.floor(fy)), i1 = Math.min(79, i0 + 1), j1 = Math.min(44, j0 + 1), u = fx - i0, v = fy - j0;
      let arr = (ARRD[j0][i0] * (1 - u) + ARRD[j0][i1] * u) * (1 - v) + (ARRD[j1][i0] * (1 - u) + ARRD[j1][i1] * u) * v;
      arr = arr + (1 - i / 320) * 10; // the sky fills behind the wall; inside a block the front still runs right to left
      const n = NOISE(i / 2 + f * 0.35, j / 2 - f * 0.08);
      const nf = NOISE(i * 1.3 + f * 0.6, j * 1.3 - f * 0.2); // a fine octave: the billows at the very edge
      const a0 = arr + (n - 0.5) * 26 + (nf - 0.5) * 10; // the billowed edge
      const far = arr < 70 ? 0.97 : arr < 100 ? 0.9 : 0.78; // a solid wall: what it has swallowed is gone
      // no rising top edge (it drew a horizontal seam across the tower): the front sweeps across, billowed at its edge
      const b = bld ? bld[Math.floor(j) * 320 + Math.floor(i)] : 1;
      // the dust boils up from the street: a billowed crest that climbs each block (fast up a building's face, slower in the
      // open sky), so a tower is swallowed from its foot, never veiled all at once
      const n2 = NOISE(i / 5 - f * 0.12, j / 5 + 7);
      const top = 1180 - 1250 * sstep(a0 - 4, a0 + (b > 0.5 ? 40 : 70), wt) + (n2 - 0.5) * 300, y = j * 6 + 3;
      const a = far * sstep(a0 - 1.5, a0 + 4, wt) * sstep(top - 30, top + 30, y) * (0.85 + 0.25 * n);
      const k = (jj * 480 + ii) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = 255 * Math.min(0.98, a);
      // behind the edge the cloud thickens and darkens: its core is the dirt it has picked up
      cI.data[k] = cI.data[k + 1] = cI.data[k + 2] = 255; cI.data[k + 3] = 255 * Math.min(0.55, a * 0.6 * sstep(a0 + 8, a0 + 45, wt) * (0.4 + 0.9 * n2));
    }
    m.putImageData(img, 0, 0); cm.putImageData(cI, 0, 0);
    const co = coreRef.current!.getContext('2d')!; co.globalCompositeOperation = 'source-over'; co.clearRect(0, 0, 960, 540);
    co.drawImage(wall, 400 + f * 3.1, 60, 1100, 260, -40, -20, 1040, 580); co.globalCompositeOperation = 'multiply'; co.fillStyle = 'rgb(120,98,78)'; co.fillRect(0, 0, 960, 540);
    co.globalCompositeOperation = 'destination-in'; co.filter = 'blur(3px)'; co.drawImage(coreMaskRef.current!, -10, -10, 980, 560); co.filter = 'none'; co.globalCompositeOperation = 'source-over';
    o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, 960, 540);
    // the texture: the body of the photographed wall, stretched over the frame and drifting left
    o.drawImage(wall, 120 + f * 2.2, 0, 1300, 300, -40, -20, 1040, 580);
    o.globalCompositeOperation = 'overlay'; o.drawImage(wall, 300 + f * 1.4, 40, 700, 200, -60, -40, 1080, 620); o.drawImage(wall, 900 + f * 2.6, 120, 420, 120, -60, -40, 1080, 620);
    { const sg = o.createLinearGradient(0, 0, 0, 540); sg.addColorStop(0, 'rgba(255,236,205,0.55)'); sg.addColorStop(0.45, 'rgba(160,140,118,0.2)'); sg.addColorStop(1, 'rgba(40,32,26,0.5)');
      o.globalCompositeOperation = 'soft-light'; o.fillStyle = sg; o.fillRect(0, 0, 960, 540); } // sunlit tops, shadowed bellies
    o.globalCompositeOperation = 'destination-in'; o.imageSmoothingEnabled = true; o.filter = 'blur(2px)'; o.drawImage(maskRef.current!, -10, -10, 980, 560); o.filter = 'none';
    o.globalCompositeOperation = 'source-over';
  }, [f, wall, bld]);

  // debris: grit, paper, bits of roof and glass, picked up at the front and thrown ahead of it and toward the lens. Each is
  // born where the front is when it passes and flies out from the wave's vanishing point, growing as it nears the camera
  useLayoutEffect(() => {
    const g = debrisRef.current?.getContext('2d'); if (!g) return; g.clearRect(0, 0, 1920, 1080);
    const r = rng(7); g.lineCap = 'round';
    for (let q = 0; q < 180; q++) {
      const x0 = 200 + r() * 1700, y0 = 250 + r() * 650, born = 40 + r() * 140, sz = 1 + r() * r() * 7, sp = 0.6 + r() * 1.2, dark = r();
      const i = Math.min(79, Math.floor(x0 / 24)), j = Math.min(44, Math.floor(y0 / 24)), at = Math.max(born, ARRD[j][i]);
      const age = (wt - at) / 30; if (age < 0 || age > 3) continue;
      const k = Math.pow(age, 1.6) * sp, vx = (x0 - 1500) * 0.9 - 600, vy = (y0 - 420) * 1.1 - 200 + 260 * age; // out from the far right, falling
      const x = x0 + vx * k * 0.5, y = y0 + vy * k * 0.5, s = Math.min(22, (2 + sz * 1.4) * (1 + 1.8 * k));
      if (x < -50 || x > 1970 || y > 1130) continue;
      const tx = vx * 0.045 * (1 + k), ty = vy * 0.045 * (1 + k); // motion blur along the path
      const rot = r() * 6.28 + f * (0.2 + r() * 0.5), w = s * (1 + r() * 1.5), h = s * (0.3 + r() * 0.5);
      const col = dark < 0.9 ? `${30 + dark * 40},${26 + dark * 32},${22 + dark * 24}` : '225,228,232';
      // a faint streak for the motion, and the tumbling fragment itself at its head
      g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = `rgba(${col},${Math.min(0.9, 0.55 + 0.25 * k)})`;
      g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h * 0.2); g.lineTo(w * 0.3, h / 2); g.lineTo(-w * 0.4, h * 0.3); g.closePath(); g.fill(); g.restore();
    }
  }, [f]);

  // the wall seen coming, behind the skyline: it rolls in from the right, rising as it comes
  const wk = sstep(0, 105, wt);
  const wallX = 1380 - 1800 * wk, wallH = 330 + 570 * sstep(0, 130, wt); // on the horizon from the first frame

  // the hit: a hard jolt when the wave reaches our roof, a ringing shudder after it; a small tremor as it comes
  const dt = f - BW_OURS;
  const jolt = dt < 0 ? 0 : Math.exp(-dt / 6) * 42 + Math.exp(-dt / 40) * 5;
  const tremor = 7 * sstep(BW_OURS - 40, BW_OURS, f);
  const ox = (jolt + tremor) * Math.sin(f * 2.3) + (dt >= 0 && dt < 3 ? -30 : 0), oy = (jolt + tremor) * 0.7 * Math.sin(f * 3.1 + 1);
  const rot = (jolt * 0.035) * Math.sin(f * 1.7);
  const smear = dt >= 0 && dt < 10 ? 4 * Math.exp(-dt / 3) : 0;
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${ox}px, ${oy}px) rotate(${rot}deg) scale(${1.08 + 0.14 * sstep(BW_OURS - 15, BW_OURS + 12, f)})`, filter: smear > 0.2 ? `blur(${smear}px)` : undefined }}>
        <Img src={staticFile('assets/ph/plates/shock.jpg')} style={{ ...full, filter: PLATE }} />
        {/* the photograph was taken at dusk: its sky is replaced by a clear winter morning, as on 15 February 2013 */}
        <div style={{ ...full, background: 'linear-gradient(180deg, #6f8fb4 0%, #8eaac8 30%, #b9c8d6 52%, #d3d9de 64%)' }} />
        {/* the asteroid's smoke train, still hanging over the city when the wave arrives (the real Chelyabinsk train) */}
        <PhotoTrail from={{ x: 2200 - f * 0.12, y: 40 }} to={{ x: -300 - f * 0.12, y: 300 }} reveal={1} across={0.4} day feather={0.01}
          filter="saturate(0.55) brightness(1.18) contrast(0.78) blur(0.9px)" opacity={0.86} />
        <div style={{ ...full, background: 'linear-gradient(180deg, rgba(170,188,206,0.18) 0%, rgba(190,202,214,0.3) 45%, rgba(210,216,222,0.4) 62%)' }} />
        {/* the dust wall (a photographed haboob, Taji 2006) coming across the far city behind the skyline */}
        <Img src={staticFile('assets/archive/use/haboob_wall.png')} style={{ position: 'absolute', left: wallX, top: 660 - wallH, width: 3200, height: wallH * 1.08,
          filter: 'saturate(0.6) brightness(0.86) contrast(1.15) sepia(0.25)', opacity: 0.97 }} />
        <canvas ref={dustRef} width={960} height={540} style={{ ...full, filter: 'blur(4px)' }} />
        <Img src={staticFile('assets/ph/plates/shock_fg.png')} style={{ ...full, filter: PLATE }} />
        <canvas ref={glassRef} width={1920} height={1080} style={full} />
        <canvas ref={maskRef} width={480} height={270} style={{ display: 'none' }} />
        <canvas ref={frontRef} width={960} height={540} style={{ ...full, filter: 'saturate(0.65) brightness(0.92) contrast(1.75) sepia(0.22) blur(1.2px)' }} />
        <canvas ref={coreMaskRef} width={480} height={270} style={{ display: 'none' }} />
        <canvas ref={coreRef} width={960} height={540} style={{ ...full, filter: 'blur(2px) contrast(1.2)' }} />
        <canvas ref={debrisRef} width={1920} height={1080} style={{ ...full, filter: 'blur(1.3px)' }} />
        {/* the hit: the front reaches our roof and the air in front of the lens fills with dust, rolling in from the right */}
        {dt >= 0 && [0, 1].map((k) => <div key={k} style={{ ...full, left: -120, width: 2160, transform: `translateX(${(1 - sstep(0, 6 + 4 * k, dt)) * 1500}px)`,
          opacity: (k ? 0.3 : 0.38) * sstep(0, 6 + 4 * k, dt) * (1 - 0.5 * sstep(8, 24, dt)),
          backgroundImage: `url(${staticFile('assets/archive/use/haboob_tex.jpg')})`, backgroundSize: k ? '2600px 900px' : '3400px 1300px', backgroundPosition: `${-300 - dt * (k ? 34 : 16)}px ${k ? -40 : -120}px`,
          filter: `blur(${k ? 9 : 4}px) saturate(0.6) brightness(1.1) contrast(1.3) sepia(0.12)`, WebkitMaskImage: k ? 'radial-gradient(70% 60% at 85% 70%, #000 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%)' : 'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 30%, #000 75%)' }} />)}
      </AbsoluteFill>
      {/* buried: the last frames are the inside of the cloud */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 70% at 55% 50%, rgb(96,80,64) 0%, rgb(52,42,34) 100%)', opacity: 0.92 * sstep(BW_OURS + 8, BW_OURS + 26, f) }} />
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};
