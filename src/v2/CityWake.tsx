import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { mulberry32 } from '../lib/random';
import { vignette } from '../ui/DocOverlay';
import WINDOWS from './city_windows';

/**
 * 26: the city wakes. Apartment towers before dawn (Mostafa Meraji, CC0); every window in the photograph found
 * (scripts/r8_city.py), with a dark plate (every window put out) and a lit one (every window lit from its own pixels).
 *
 * Round 17 rebuild.
 *  - Framed on the towers alone (no strip of distant hills at the left edge), under a dawn sky: cool overhead, warm
 *    low on the horizon, a thin high cloud catching the first light.
 *  - The facades keep their relief: a high-pass of the photograph itself laid back over the grade (the panel seams, the
 *    window reveals, the balcony shadows), and light falling off down the building.
 *  - Every room is its own: its own colour temperature (2700K to 4000K, a few cold LED rooms, a television), its own
 *    brightness, where its light comes from (a ceiling light, a lamp low down, a lamp to one side), its curtains (none,
 *    one side, both, a sheer), and sometimes the shape of what is inside (a lampshade, a shelf, a ceiling fitting).
 *    Three people, each different, and only three.
 *  - A phone is light inside a window and nowhere else: a cold, flickering glow on the curtain and the glass, bounded
 *    by that window's opening.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const DARK = 'assets/ph/plates/city2_dark.jpg', LIT = 'assets/ph/plates/city2_lit.jpg', BLDG = 'assets/ph/plates/city2_bldg.png';

const useImg = (file: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender(file));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = staticFile(file); }, [file, h]);
  return img;
};

/** Light colours: incandescent and warm LED at 2700K, 3000K, 3500K, 4000K; a cold-white LED panel; a television. */
const TEMPS: { c: [number, number, number]; w: number; cool?: boolean; tv?: boolean }[] = [
  { c: [255, 166, 82], w: 0.27 }, { c: [255, 180, 107], w: 0.24 }, { c: [255, 196, 137], w: 0.16 }, { c: [255, 211, 168], w: 0.13 },
  { c: [222, 234, 255], w: 0.12, cool: true }, { c: [140, 170, 255], w: 0.08, tv: true },
];
type Src = 'top' | 'low' | 'side';
type Curtain = { kind: 'none' } | { kind: 'side'; side: -1 | 1; cov: number } | { kind: 'both'; cov: number } | { kind: 'sheer'; cov: number };
type Prop = 'none' | 'shade' | 'shelf' | 'fitting';
/** The three people: on the phone by the window, sitting up in bed, standing at the edge of the curtain looking out. */
type Who = 'call' | 'sit' | 'edge';

let SCR: HTMLCanvasElement | null = null;
const scratch = () => { if (!SCR) { SCR = document.createElement('canvas'); SCR.width = 256; SCR.height = 256; } return SCR; };
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgba = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;

export const ShotCityWake: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const lit = useImg(LIT);
  const ref = useRef<HTMLCanvasElement>(null);
  const list = useMemo(() => {
    const r = mulberry32(31);
    // only real window openings: no slivers, no tall balcony gaps, and one rect per window where the finder found two
    const kept: number[][] = [];
    for (const w of WINDOWS) {
      const [x0, y0, x1, y1] = w; const W = x1 - x0, H = y1 - y0;
      if (W < 12 || H / W > 2.2 || H / W < 0.6) continue;
      if (kept.some(([a0, b0, a1, b1]) => Math.max(0, Math.min(x1, a1) - Math.max(x0, a0)) * Math.max(0, Math.min(y1, b1) - Math.max(y0, b0)) > 0.15 * W * H)) continue;
      kept.push(w);
    }
    const out = kept.map(([x0, y0, x1, y1]) => {
      const far = (x0 + x1) / 2 > 1490;
      const cl = 0.5 + 0.5 * Math.sin(x0 * 0.013 + 1.1) * Math.sin(y0 * 0.021 + 2.3) + 0.25 * Math.sin(y0 * 0.05 + x0 * 0.004);
      const pPhone = far ? 0.22 : 0.42, pRoom = far ? 0.24 + 0.3 * Math.min(1, Math.max(0, cl)) : 0.16 + 0.58 * Math.min(1, Math.max(0, cl));
      const phone = r() < pPhone ? 8 + r() * 85 + (r() < 0.25 ? r() * 40 : 0) : 1e9;
      // rooms wake across the whole shot: a phone's room a little after its phone, the others spread from first to last
      const room = r() < pRoom ? (phone < 1e9 ? phone + 10 + r() * 55 : 6 + r() * 136) : 1e9;
      let u = r(), ti = 0; while (ti < TEMPS.length - 1 && u > TEMPS[ti].w) { u -= TEMPS[ti].w; ti++; }
      const T = TEMPS[ti];
      const src: Src = T.tv ? 'low' : r() < 0.5 ? 'top' : r() < 0.6 ? 'low' : 'side';
      const cu = r();
      const curtain: Curtain = cu < 0.22 ? { kind: 'none' } : cu < 0.55 ? { kind: 'side', side: r() < 0.5 ? -1 : 1, cov: 0.2 + r() * 0.6 }
        : cu < 0.78 ? { kind: 'both', cov: 0.15 + r() * 0.3 } : { kind: 'sheer', cov: 0.3 + r() * 0.5 };
      const pr = r();
      const prop: Prop = T.tv ? 'none' : src === 'low' && pr < 0.45 ? 'shade' : pr < 0.25 ? 'shelf' : src === 'top' && pr < 0.45 ? 'fitting' : 'none';
      return { x0, y0, x1, y1, far, phone, room, T, src, curtain, prop, ph: r() * 6.28,
        side: r() < 0.5 ? 0.2 + r() * 0.15 : 0.65 + r() * 0.15, bright: 0.5 + r() * 0.6, bloom: 5 + r() * 9,
        px: 0.25 + r() * 0.5, py: 0.6 + r() * 0.25, pm: 0.6 + r() * 0.8, gain: 0.55 + r() * 0.45,
        dim: far ? 0.45 + r() * 0.4 : 0.8 + r() * 0.2, who: null as Who | null };
    });
    // three people, each in a different kind of room, on the near tower, in windows big enough to read them
    const cands = out.filter((w) => !w.far && w.room < 110 && !w.T.tv && w.x1 - w.x0 > 34 && w.curtain.kind !== 'both');
    const whos: Who[] = ['call', 'sit', 'edge'];
    [3, 9, 15].forEach((k, i) => { const w = cands[k % Math.max(1, cands.length)]; if (w && !w.who) { w.who = whos[i]; w.bright = Math.max(w.bright, 0.85); if (whos[i] === 'edge' && w.curtain.kind === 'none') w.curtain = { kind: 'side', side: 1, cov: 0.4 }; } });
    return out;
  }, []);

  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g || !lit) return;
    const K = 2; // the canvas is 3840 x 2160, the plates' own resolution
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 3840, 2160); g.setTransform(K, 0, 0, K, 0, 0);
    for (const w of list) {
      if (f < w.phone && f < w.room) continue;
      const W = w.x1 - w.x0, H = w.y1 - w.y0, ix = W * 0.1, iy = H * 0.08;
      const gx = w.x0 + ix, gy = w.y0 + iy, gw = W - 2 * ix, gh = H - 2 * iy;
      const C = w.T.c;
      // the light comes on: a bulb blooms over a few frames, an LED tube catches with a stutter, a television flickers
      const q = interpolate(f, [w.room, w.room + w.bloom], [0, 1], clamp);
      const stutter = w.T.cool && q > 0 && q < 1 ? (Math.sin(f * 2.3 + w.ph) > 0 ? 1 : 0.25) : 1;
      const tv = w.T.tv ? 0.6 + 0.4 * hash(Math.floor(f / 3) + w.x0) : 1;
      const room = ease(q) * w.dim * stutter * tv;
      const p = interpolate(f, [w.phone, w.phone + 3], [0, 1], clamp) * (w.far ? 0.6 : 1) * w.gain;
      const ph = p * (1 - 0.85 * Math.min(1, ease(q)));
      // a lit room puts a little light on the wall round its window (more for a bright room, none for a dim one)
      if (room > 0.01 && w.bright > 0.7) {
        g.globalCompositeOperation = 'lighter';
        const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, R = Math.max(W, H) * 1.05;
        const halo = g.createRadialGradient(cx, cy, Math.min(W, H) * 0.45, cx, cy, R);
        halo.addColorStop(0, rgba(C, 0.07 * room * w.bright)); halo.addColorStop(1, rgba(C, 0));
        g.fillStyle = halo; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        // the sill only where a lamp stands low and nothing covers the glass
        if (w.src === 'low' && w.curtain.kind === 'none') {
          const sill = g.createLinearGradient(0, w.y1 - H * 0.03, 0, w.y1 + H * 0.16);
          sill.addColorStop(0, rgba(C, 0.22 * room)); sill.addColorStop(1, rgba(C, 0));
          g.fillStyle = sill; g.fillRect(w.x0, w.y1 - H * 0.03, W, H * 0.19);
        }
        g.globalCompositeOperation = 'source-over';
      }
      g.save();
      g.beginPath(); g.rect(gx, gy, gw, gh); g.clip();
      if (room > 0.01) {
        const L = room * w.bright;
        // the room: the real interior from the lit plate, under this room's light
        g.globalAlpha = Math.min(1, L * 0.95);
        g.drawImage(lit, gx * K, gy * K, gw * K, gh * K, gx, gy, gw, gh);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
        g.fillStyle = rgba(C, w.T.cool || w.T.tv ? 0.55 : 0.4); g.fillRect(gx, gy, gw, gh);
        // where the light comes from: the brightest part of the room, falling off away from it
        let gr: CanvasGradient;
        if (w.src === 'top') gr = g.createLinearGradient(0, gy, 0, gy + gh);
        else if (w.src === 'low') gr = g.createLinearGradient(0, gy + gh, 0, gy);
        else gr = w.side < 0.5 ? g.createLinearGradient(gx, 0, gx + gw, 0) : g.createLinearGradient(gx + gw, 0, gx, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.62)');
        g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
        g.globalCompositeOperation = 'lighter';
        const hot = w.src === 'top' ? g.createRadialGradient(gx + gw * 0.5, gy - gh * 0.1, 0, gx + gw * 0.5, gy - gh * 0.1, gh * 0.75)
          : w.src === 'low' ? g.createRadialGradient(gx + gw * w.side, gy + gh * 0.85, 0, gx + gw * w.side, gy + gh * 0.85, gh * 0.6)
          : g.createRadialGradient(gx + gw * (w.side < 0.5 ? 0 : 1), gy + gh * 0.5, 0, gx + gw * (w.side < 0.5 ? 0 : 1), gy + gh * 0.5, gw * 0.9);
        hot.addColorStop(0, rgba([Math.min(255, C[0] + 20), Math.min(255, C[1] + 30), Math.min(255, C[2] + 30)], 0.38 * L)); hot.addColorStop(1, rgba(C, 0));
        g.fillStyle = hot; g.fillRect(gx, gy, gw, gh);
        g.globalCompositeOperation = 'source-atop';
        // what is in the room, where we can see it
        const dk = rgba([C[0] * 0.12, C[1] * 0.09, C[2] * 0.08], 0.85);
        if (w.prop === 'shade') {
          // a lampshade low by the window: the shade glows, light spills up and down from it
          const sx = gx + gw * w.side, sy = gy + gh * 0.56, sw = gw * 0.36, sh = gh * 0.2;
          g.globalCompositeOperation = 'lighter';
          for (const [cy0, dir] of [[sy, -1], [sy + sh, 1]] as const) {
            const cone = g.createRadialGradient(sx, cy0, 0, sx, cy0, gh * 0.45); cone.addColorStop(0, rgba(C, 0.3 * L)); cone.addColorStop(1, rgba(C, 0));
            g.fillStyle = cone; g.fillRect(sx - gw, dir < 0 ? gy : cy0, gw * 2, dir < 0 ? cy0 - gy : gy + gh - cy0);
          }
          // the shade itself seen from outside: a dark shape against its own light, glowing a little at its rim
          g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba([C[0] * 0.35, C[1] * 0.24, C[2] * 0.15], 0.8);
          g.beginPath(); g.moveTo(sx - sw * 0.33, sy); g.lineTo(sx + sw * 0.33, sy); g.lineTo(sx + sw * 0.5, sy + sh); g.lineTo(sx - sw * 0.5, sy + sh); g.closePath(); g.fill();
          g.globalCompositeOperation = 'source-atop'; g.fillStyle = dk; g.fillRect(sx - sw * 0.03, sy + sh, sw * 0.06, gh * 0.2); g.fillRect(sx - sw * 0.7, gy + gh * 0.9, sw * 1.4, gh * 0.1);
        } else if (w.prop === 'shelf') {
          // a shelf against the back wall, books on it
          const sy = gy + gh * (0.38 + 0.15 * hash(w.x0)); g.fillStyle = dk; g.fillRect(gx, sy, gw, gh * 0.035);
          let bx = gx + gw * 0.08; for (let i = 0; i < 7 && bx < gx + gw * 0.9; i++) { const bw = gw * (0.04 + 0.04 * hash(w.x0 + i)), bh = gh * (0.09 + 0.06 * hash(w.y0 + i)); g.fillRect(bx, sy - bh, bw, bh); bx += bw + gw * 0.012; }
        } else if (w.prop === 'fitting') {
          g.globalCompositeOperation = 'lighter'; g.fillStyle = rgba([255, 240, 220], 0.6 * L);
          g.beginPath(); g.ellipse(gx + gw * 0.5, gy + gh * 0.05, gw * 0.14, gh * 0.04, 0, 0, Math.PI * 2); g.fill();
          g.globalCompositeOperation = 'source-atop';
        }
        // the people: three, each doing something different, each a soft dark shape and nothing more
        if (w.who && L > 0.35) {
          g.filter = 'blur(1.4px)'; g.fillStyle = 'rgba(14,9,6,0.8)';
          const s = gh;
          if (w.who === 'call') {
            // standing, side on, a phone to the ear: head, the raised elbow, the shoulders
            const bx = gx + gw * (0.42 + 0.03 * Math.sin(f * 0.03)), by = gy + gh * 0.33;
            g.beginPath(); g.ellipse(bx, by, s * 0.075, s * 0.095, 0, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.moveTo(bx - s * 0.17, gy + gh); g.lineTo(bx - s * 0.14, by + s * 0.16); g.quadraticCurveTo(bx, by + s * 0.1, bx + s * 0.13, by + s * 0.17); g.lineTo(bx + s * 0.15, gy + gh); g.fill();
            g.beginPath(); g.moveTo(bx + s * 0.08, by + s * 0.16); g.lineTo(bx + s * 0.2, by + s * 0.02); g.lineTo(bx + s * 0.13, by - s * 0.04); g.lineTo(bx + s * 0.05, by + s * 0.08); g.fill();
          } else if (w.who === 'sit') {
            // sitting up, low in the window: head and shoulders over the sill, still
            const bx = gx + gw * 0.36, by = gy + gh * 0.7;
            g.beginPath(); g.ellipse(bx, by, s * 0.07, s * 0.085, 0, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.ellipse(bx, by + s * 0.26, s * 0.2, s * 0.17, 0, Math.PI, 0); g.lineTo(bx + s * 0.2, gy + gh); g.lineTo(bx - s * 0.2, gy + gh); g.fill();
          } else {
            // standing at the curtain's edge, half hidden by it, looking out
            const bx = gx + gw * 0.66, by = gy + gh * 0.24;
            g.beginPath(); g.ellipse(bx, by, s * 0.07, s * 0.09, 0, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.moveTo(bx - s * 0.15, gy + gh); g.lineTo(bx - s * 0.13, by + s * 0.18); g.quadraticCurveTo(bx, by + s * 0.11, bx + s * 0.14, by + s * 0.18); g.lineTo(bx + s * 0.16, gy + gh); g.fill();
          }
          g.filter = 'none';
        }
        // the curtains: none, one side pulled, both sides, or a sheer over the whole glass (the light through it deeper)
        const cu = w.curtain;
        const fab = [C[0] * 0.55, C[1] * 0.38, C[2] * 0.26];
        const folds = (x0: number, cw: number, a: number) => { const n = Math.max(3, Math.round(cw / 4)); for (let i = 0; i < n; i++) { g.fillStyle = rgba(fab, a * (0.75 + 0.25 * Math.sin(i * 2.1 + w.ph))); g.fillRect(x0 + (cw / n) * i, gy, cw / n + 0.4, gh); } };
        if (cu.kind === 'side') { const cw = gw * cu.cov; folds(cu.side < 0 ? gx : gx + gw - cw, cw, 0.72); }
        else if (cu.kind === 'both') { const cw = gw * cu.cov; folds(gx, cw, 0.7); folds(gx + gw - cw, cw, 0.7); }
        else if (cu.kind === 'sheer') { g.fillStyle = rgba([C[0] * 0.8, C[1] * 0.68, C[2] * 0.55], 0.32 * cu.cov); g.fillRect(gx, gy, gw, gh); folds(gx, gw, 0.12 * cu.cov); }
        g.globalCompositeOperation = 'source-over';
      }
      // the phone: cold light inside the room, on the curtain and the glass, bounded by the opening. No point, no disc
      if (ph > 0.01) {
        const step = Math.floor((f + w.ph * 10) / 5);
        const flick = (0.7 + 0.3 * hash(step + w.x0)) * (0.93 + 0.07 * Math.sin(f * 1.7 + w.ph));
        const hx = gx + gw * (w.px + 0.05 * Math.sin(f * 0.05 * w.pm + w.ph)), hy = gy + gh * (w.py + 0.03 * Math.sin(f * 0.037 * w.pm + w.ph * 2));
        const a = Math.min(1, ph * flick);
        const sc = scratch(); const sg = sc.getContext('2d')!;
        const sw = Math.ceil(gw * K), sh = Math.ceil(gh * K);
        sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, sc.width, sc.height);
        sg.filter = 'saturate(0) brightness(1.2)'; sg.drawImage(lit, gx * K, gy * K, gw * K, gh * K, 0, 0, sw, sh); sg.filter = 'none';
        sg.globalCompositeOperation = 'multiply'; sg.fillStyle = 'rgb(120,165,255)'; sg.fillRect(0, 0, sw, sh);
        sg.globalCompositeOperation = 'destination-in';
        const lx = (hx - gx) * K, ly = (hy - gy) * K, R = Math.max(gw, gh) * 0.75 * K;
        const m = sg.createRadialGradient(lx, ly, 0, lx, ly, R);
        m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.3, 'rgba(0,0,0,0.5)'); m.addColorStop(1, 'rgba(0,0,0,0)');
        sg.fillStyle = m; sg.fillRect(0, 0, sw, sh);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, 1.5 * a);
        g.drawImage(sc, 0, 0, sw, sh, gx, gy, gw, gh); g.globalAlpha = Math.min(1, 0.7 * a); g.drawImage(sc, 0, 0, sw, sh, gx, gy, gw, gh); g.globalAlpha = 1;
        // the glass itself, lit from below and inside: an even cold wash, stronger toward the phone
        const wash = g.createLinearGradient(0, gy + gh, 0, gy);
        wash.addColorStop(0, `rgba(110,150,230,${0.24 * a})`); wash.addColorStop(0.6, `rgba(90,120,200,0)`);
        g.fillStyle = wash; g.fillRect(gx, gy, gw, gh);
        // and the inside of the frame round the glass
        g.strokeStyle = `rgba(150,185,255,${0.22 * a})`; g.lineWidth = Math.max(1, gw * 0.05); g.strokeRect(gx, gy, gw, gh);
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();
    }
  }, [f, lit, list]);

  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const bldg = `url(${staticFile(BLDG)})`;
  const onB: React.CSSProperties = { position: 'absolute', width: 1920, height: 1080, WebkitMaskImage: bldg, maskImage: bldg, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <defs>
          {/* the facade's own texture: local contrast and a fine sharpen on the grade */}
          <filter id="cw-tex" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={14} result="lo" />
            <feComposite in="SourceGraphic" in2="lo" operator="arithmetic" k1={0} k2={1.7} k3={-0.7} k4={0} result="lc" />
            <feGaussianBlur in="lc" stdDeviation={1.1} result="fb" />
            <feComposite in="lc" in2="fb" operator="arithmetic" k1={0} k2={2.0} k3={-1.0} k4={0} />
          </filter>
          {/* relief: a high-pass of the photograph (mid-grey where flat), laid over the dark grade so the seams, reveals and
              balcony shadows survive it */}
          <filter id="cw-relief" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" result="gr" />
            <feGaussianBlur in="gr" stdDeviation={5} result="b" />
            <feComposite in="gr" in2="b" operator="arithmetic" k1={0} k2={3.2} k3={-3.2} k4={0.5} />
          </filter>
          {/* thin high cloud: stretched noise, only its densest wisps kept */}
          <filter id="cw-cloud" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.0016 0.012" numOctaves={4} seed={7} />
            <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.6 -1.35" />
          </filter>
        </defs>
      </svg>
      {/* framed on the towers: the near tower's lit face fills the left edge, the block behind it the right */}
      <AbsoluteFill style={{ transform: `scale(${1.47 + 0.11 * t})`, transformOrigin: '100% 16%' }}>
        {/* the dawn sky: deep blue overhead, paling, then warm along the horizon behind the far block */}
        <div style={{ position: 'absolute', width: 1920, height: 1080,
          background: 'linear-gradient(180deg, #0e1530 0%, #1c2748 11%, #33406a 20%, #5d5f86 26%, #a77e84 30.5%, #dc9c78 34%, #eab07c 37%, #a87a68 46%, #3a2e34 62%)' }} />
        {/* the first light on the underside of a thin high cloud */}
        <div style={{ position: 'absolute', left: 0, top: 40, width: 1920, height: 260, filter: 'url(#cw-cloud)', opacity: 0.42, mixBlendMode: 'screen',
          WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 30%, #000 70%, rgba(0,0,0,0) 100%)', maskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 30%, #000 70%, rgba(0,0,0,0) 100%)' }}>
          <div style={{ width: '100%', height: '100%', background: 'linear-gradient(180deg, rgba(120,120,170,1), rgba(250,175,150,1) 75%, rgba(255,196,150,1))' }} />
        </div>
        {/* the towers at blue hour: lit by the sky, cool and dim */}
        <Img src={staticFile(DARK)} style={{ ...onB, filter: 'url(#cw-tex) brightness(0.46) saturate(0.42) contrast(1.12)' }} />
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(158,176,222,1) 0%, rgba(136,154,204,1) 55%, rgba(104,118,168,1) 100%)', mixBlendMode: 'multiply' }} />
        {/* relief */}
        <Img src={staticFile(DARK)} style={{ ...onB, filter: 'url(#cw-relief)', mixBlendMode: 'overlay', opacity: 0.75 }} />
        {/* the sky's bounce on the top floors; the face turned to the dawn a little warmer */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(60,80,128,0.26) 0%, rgba(30,40,66,0.06) 45%, rgba(0,0,0,0) 70%)', mixBlendMode: 'screen' }} />
        <div style={{ ...onB, background: 'linear-gradient(90deg, rgba(120,90,110,0.14) 30%, rgba(0,0,0,0) 54%)', mixBlendMode: 'screen' }} />
        {/* falloff: the light dies toward the street; the balcony face a stop under the face that looks at the dawn; the
            far block deeper still */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(2,3,8,0) 30%, rgba(2,3,8,0.3) 68%, rgba(2,3,8,0.66) 100%)' }} />
        <div style={{ ...onB, background: 'linear-gradient(90deg, rgba(4,6,14,0) 0%, rgba(4,6,14,0) 54.6%, rgba(4,6,14,0.42) 55.4%, rgba(4,6,14,0.5) 76.5%, rgba(4,6,14,0.3) 77.5%, rgba(4,6,14,0.45) 100%)' }} />
        <canvas ref={ref} width={3840} height={2160} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.4) }} />
    </AbsoluteFill>
  );
};
