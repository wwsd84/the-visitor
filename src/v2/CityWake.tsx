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
const DARK = 'assets/ph/plates/city2_dark.jpg', LIT = 'assets/ph/plates/city2_lit.jpg', BLDG = 'assets/ph/plates/city2_bldg2.png';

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
type Who = 'call' | 'sit' | 'edge' | 'lift' | 'walk' | 'curtain' | 'lamp';

let SCR: HTMLCanvasElement | null = null;
const scratch = () => { if (!SCR) { SCR = document.createElement('canvas'); SCR.width = 320; SCR.height = 320; } return SCR; };
/** The canvas: the region the push shows (composition px) and its resolution. */
const CX = 560, CY = 190, CW = 1060, CH = 620, CK = 4;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgba = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;

/** The one we follow (round 18): asleep in a dark room; the phone on the bedside table lights up; they sit up, reach for
 * it and lift it to their face. Its cold light falls on the wall behind them and rims the side of their head; later the
 * ceiling light comes on and they are a dark shape against the warm room. Silhouette only. */
const drawLift = (g: CanvasRenderingContext2D, w: { T: { c: number[] } }, f: number, gx: number, gy: number, gw: number, gh: number, room: number, lit: HTMLImageElement, PK: number) => {
  const up = ease(interpolate(f, [12, 36], [0, 1], clamp));
  const lift = ease(interpolate(f, [34, 58], [0, 1], clamp));
  const hx0 = gx + gw * 0.42 + gw * 0.04 * Math.sin(f * 0.04), hy0 = gy + gh * (0.4 + 0.5 * (1 - up)); // head
  const px = interpolate(lift, [0, 1], [gx + gw * 0.82, hx0 + gw * 0.17]) + gw * 0.008 * Math.sin(f * 0.9);
  const py = interpolate(lift, [0, 1], [gy + gh * 0.9, hy0 + gh * 0.06]) + gh * 0.006 * Math.sin(f * 0.7);
  const step = Math.floor(f / 4); const flick = 0.78 + 0.22 * hash(step * 7.1) ;
  const on = interpolate(f, [4, 7], [0, 1], clamp) * flick;
  // its light on the room behind them (cold, falling off from the phone), before and after the room light
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.min(1, on * (0.9 - 0.5 * room));
  g.filter = 'saturate(0) brightness(1.1)'; g.drawImage(lit, gx * PK, gy * PK, gw * PK, gh * PK, gx, gy, gw, gh); g.filter = 'none'; g.globalAlpha = 1;
  g.globalCompositeOperation = 'multiply';
  const m = g.createRadialGradient(px, py, 0, px, py, gh * 0.9); m.addColorStop(0, 'rgb(150,190,255)'); m.addColorStop(0.5, 'rgb(60,85,150)'); m.addColorStop(1, `rgb(${Math.round(255 * room)},${Math.round(255 * room)},${Math.round(255 * room)})`);
  if (room < 0.99) { g.fillStyle = m; g.fillRect(gx, gy, gw, gh); }
  g.globalCompositeOperation = 'source-over';
  // them: head, neck, shoulders, the arm reaching to the phone
  g.filter = 'blur(1.1px)'; g.fillStyle = 'rgba(6,6,10,0.92)';
  const s = gh;
  g.beginPath(); g.ellipse(hx0, hy0, s * 0.1, s * 0.125, -0.12 * lift, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(hx0 - s * 0.05, hy0 + s * 0.1); g.lineTo(hx0 + s * 0.05, hy0 + s * 0.1); g.lineTo(hx0 + s * 0.06, hy0 + s * 0.18); g.lineTo(hx0 - s * 0.06, hy0 + s * 0.18); g.fill();
  g.beginPath(); g.moveTo(hx0 - s * 0.3, gy + gh * 1.2); g.quadraticCurveTo(hx0 - s * 0.3, hy0 + s * 0.2, hx0, hy0 + s * 0.17); g.quadraticCurveTo(hx0 + s * 0.3, hy0 + s * 0.2, hx0 + s * 0.3, gy + gh * 1.2); g.fill();
  // the arm: shoulder to hand
  g.lineCap = 'round'; g.strokeStyle = 'rgba(6,6,10,0.94)'; g.lineWidth = s * 0.075;
  const sx = hx0 + s * 0.2, sy = hy0 + s * 0.3, ex = (sx + px) / 2 + s * 0.08 * (1 - lift), ey = Math.max(sy, py) + s * 0.08;
  g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(ex, ey, px - s * 0.01, py + s * 0.02); g.stroke();
  g.filter = 'none';
  // the phone: its screen faces them; we see its glow on their face and hand, and the edge of the screen
  g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(px, py, 0, px, py, s * 0.32);
  gl.addColorStop(0, `rgba(190,215,255,${0.7 * on})`); gl.addColorStop(0.25, `rgba(130,170,250,${0.32 * on})`); gl.addColorStop(1, 'rgba(90,120,220,0)');
  g.fillStyle = gl; g.fillRect(gx, gy, gw, gh);
  g.fillStyle = `rgba(225,238,255,${0.85 * on})`; g.fillRect(px - s * 0.018, py - s * 0.035, s * 0.036, s * 0.07);
  g.globalCompositeOperation = 'source-over';
};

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
      const phone = r() < pPhone ? 2 + r() * 70 + (r() < 0.25 ? r() * 40 : 0) : 1e9;
      // rooms wake across the whole shot: a phone's room a little after its phone, the others spread from first to last
      const room = r() < pRoom ? (phone < 1e9 ? phone + 10 + r() * 55 : 4 + r() * 136) : 1e9;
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
    // round 18: three people, placed where the camera goes. The one it pushes in on wakes in the dark, sits up and lifts
    // the phone that woke them; two neighbours already up (one on a call, one at the curtain's edge)
    const at = (x: number, y: number) => out.find((w) => Math.abs(w.x0 - x) < 6 && Math.abs(w.y0 - y) < 6);
    // round 19: three different events, not three cut-outs: someone walks across their room, a curtain is pulled open,
    // a lamp flicks on in an empty room
    const hero = at(1203, 426), call = at(1028, 556), edge = at(814, 434), lamp = at(909, 429);
    if (hero) Object.assign(hero, { who: 'lift', phone: 4, room: 96, bloom: 10, T: TEMPS[1], src: 'top', curtain: { kind: 'side', side: -1, cov: 0.22 }, prop: 'none', bright: 0.95, dim: 1, gain: 1 });
    if (call) Object.assign(call, { who: 'walk', room: 10, phone: 1e9, T: TEMPS[2], src: 'top', curtain: { kind: 'side', side: 1, cov: 0.18 }, prop: 'shelf', bright: 0.9, dim: 1 });
    if (edge) Object.assign(edge, { who: 'curtain', room: 18, phone: 1e9, T: TEMPS[0], src: 'low', curtain: { kind: 'side', side: 1, cov: 0.9 }, prop: 'none', bright: 0.9, dim: 1 });
    if (lamp) Object.assign(lamp, { who: 'lamp', room: 46, bloom: 1, phone: 1e9, T: TEMPS[1], src: 'low', curtain: { kind: 'none' }, prop: 'shade', side: 0.3, bright: 0.95, dim: 1 });
    // and something happening from the first frames: a few phones near the hero light at once
    out.filter((w) => !w.far && w !== hero && Math.abs(w.x0 - 1100) < 420 && Math.abs(w.y0 - 480) < 260 && w.phone < 1e9).slice(0, 4).forEach((w, i) => { w.phone = 1 + i * 3; });
    return out;
  }, []);

  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g || !lit) return;
    // round 18: the canvas covers only what the push shows, at four pixels per composition pixel (the camera ends at 2.6x)
    const K = CK, PK = 2; // PK: plate pixels per composition pixel
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW * K, CH * K); g.setTransform(K, 0, 0, K, -CX * K, -CY * K);
    for (const w of list) {
      if (f < w.phone && f < w.room) continue;
      if (w.x1 < CX || w.x0 > CX + CW || w.y1 < CY || w.y0 > CY + CH) continue;
      // round 19: no rooms in the balcony stack (behind its railings and air-conditioners the glow smeared across them)
      if ((w.x0 + w.x1) / 2 > 1255 && (w.x0 + w.x1) / 2 < 1405) continue;
      const W = w.x1 - w.x0, H = w.y1 - w.y0, ix = W * 0.1, iy = H * 0.08;
      const gx = w.x0 + ix, gy = w.y0 + iy, gw = W - 2 * ix, gh = H - 2 * iy;
      const C = w.T.c;
      // the light comes on: a bulb blooms over a few frames, an LED tube catches with a stutter, a television flickers
      const q = interpolate(f, [w.room, w.room + w.bloom], [0, 1], clamp);
      const stutter = w.T.cool && q > 0 && q < 1 ? (Math.sin(f * 2.3 + w.ph) > 0 ? 1 : 0.25) : 1;
      const tv = w.T.tv ? 0.6 + 0.4 * hash(Math.floor(f / 3) + w.x0) : 1;
      const flickOn = w.who === 'lamp' && f >= w.room && f < w.room + 9 ? ([1, 0, 0, 1, 0.3, 1, 0, 1, 1][Math.floor(f - w.room)] ?? 1) : 1;
      const room = ease(q) * w.dim * stutter * tv * flickOn;
      const p = interpolate(f, [w.phone, w.phone + 3], [0, 1], clamp) * (w.far ? 0.6 : 1) * w.gain;
      const ph = p * (1 - 0.85 * Math.min(1, ease(q)));
      // round 19: every lit room spills: a soft glow on the wall round the window (stronger below, where the light falls
      // out and down), the frame and reveal lit from inside, and a bright sill edge with a little light under it
      if (room > 0.01) {
        const L0 = room * w.bright;
        g.globalCompositeOperation = 'lighter';
        const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2 + H * 0.15, R = Math.max(W, H) * 1.15;
        const halo = g.createRadialGradient(cx, cy, Math.min(W, H) * 0.4, cx, cy, R);
        halo.addColorStop(0, rgba(C, 0.16 * L0)); halo.addColorStop(0.5, rgba(C, 0.06 * L0)); halo.addColorStop(1, rgba(C, 0));
        g.fillStyle = halo; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        g.fillStyle = rgba(C, 0.3 * L0); g.beginPath(); g.rect(w.x0, w.y0, W, H); g.rect(gx + gw, gy, -gw, gh); g.fill('evenodd');
        g.fillStyle = rgba([Math.min(255, C[0] + 20), Math.min(255, C[1] + 25), Math.min(255, C[2] + 30)], 0.55 * L0); g.fillRect(w.x0 - W * 0.04, w.y1 - H * 0.02, W * 1.08, Math.max(1, H * 0.035));
        const sill = g.createLinearGradient(0, w.y1, 0, w.y1 + H * 0.3);
        sill.addColorStop(0, rgba(C, 0.2 * L0)); sill.addColorStop(1, rgba(C, 0));
        g.fillStyle = sill; g.fillRect(w.x0 - W * 0.1, w.y1, W * 1.2, H * 0.3);
        g.globalCompositeOperation = 'source-over';
      }
      g.save();
      g.beginPath(); g.rect(gx, gy, gw, gh); g.clip();
      if (room > 0.01) {
        const L = room * w.bright;
        // the room: the real interior from the lit plate, under this room's light
        g.globalAlpha = Math.min(1, L * 0.95);
        g.drawImage(lit, gx * PK, gy * PK, gw * PK, gh * PK, gx, gy, gw, gh);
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
        // depth (round 18): the opening's own thickness, a shadowed head and one lit jamb; the ceiling line of the room
        // behind; the back wall's corner
        g.globalCompositeOperation = 'source-atop';
        { const rv = g.createLinearGradient(0, gy, 0, gy + gh * 0.16); rv.addColorStop(0, 'rgba(0,0,0,0.55)'); rv.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rv; g.fillRect(gx, gy, gw, gh * 0.16); }
        { const js = w.side < 0.5 ? 1 : 0, jx = gx + gw * js; const jr = g.createLinearGradient(jx, 0, jx + (js ? -1 : 1) * gw * 0.14, 0); jr.addColorStop(0, 'rgba(0,0,0,0.45)'); jr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = jr; g.fillRect(js ? gx + gw * 0.86 : gx, gy, gw * 0.14, gh); }
        g.fillStyle = w.src === 'top' ? rgba(C, 0.1 * L) : 'rgba(0,0,0,0.22)'; g.fillRect(gx, gy, gw, gh * (0.2 + 0.08 * hash(w.y0)));
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(gx + gw * (0.3 + 0.4 * hash(w.x0 + 3)), gy + gh * 0.2, gw, gh);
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
        if ((w.who === 'call' || w.who === 'sit' || w.who === 'edge') && L > 0.35) {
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
        const cu: Curtain = w.who === 'curtain' && w.curtain.kind === 'side' ? { ...w.curtain, cov: interpolate(f, [52, 80], [0.9, 0.28], { ...clamp, easing: ease }) } : w.curtain;
        const fab = [C[0] * 0.55, C[1] * 0.38, C[2] * 0.26];
        const folds = (x0: number, cw: number, a: number) => { const n = Math.max(3, Math.round(cw / 4)); for (let i = 0; i < n; i++) { g.fillStyle = rgba(fab, a * (0.75 + 0.25 * Math.sin(i * 2.1 + w.ph))); g.fillRect(x0 + (cw / n) * i, gy, cw / n + 0.4, gh); } };
        const edgeLit = (x: number) => { g.fillStyle = rgba([Math.min(255, C[0] + 30), Math.min(255, C[1] + 20), C[2]], 0.35 * L); g.fillRect(x - 0.4, gy, 0.8, gh); };
        if (cu.kind === 'side') { const cw = gw * cu.cov; folds(cu.side < 0 ? gx : gx + gw - cw, cw, 0.72); edgeLit(cu.side < 0 ? gx + cw : gx + gw - cw); }
        else if (cu.kind === 'both') { const cw = gw * cu.cov; folds(gx, cw, 0.7); folds(gx + gw - cw, cw, 0.7); edgeLit(gx + cw); edgeLit(gx + gw - cw); }
        else if (cu.kind === 'sheer') { g.fillStyle = rgba([C[0] * 0.8, C[1] * 0.68, C[2] * 0.55], 0.32 * cu.cov); g.fillRect(gx, gy, gw, gh); folds(gx, gw, 0.12 * cu.cov); }
        // the events: soft dark shapes that move
        if (w.who === 'walk' && L > 0.3) {
          // someone crossing the room, there and back, a little bob in the step
          const pass = (a: number, b: number, dir: number) => { const k = interpolate(f, [a, b], [0, 1], clamp); return k > 0 && k < 1 ? (dir > 0 ? -0.3 + 1.6 * k : 1.3 - 1.6 * k) : null; };
          const xk = pass(26, 70, 1) ?? pass(104, 146, -1);
          if (xk !== null) {
            const bx = gx + gw * xk, by = gy + gh * (0.27 + 0.012 * Math.abs(Math.sin(f * 0.5))), s = gh;
            g.globalCompositeOperation = 'source-atop'; g.filter = 'blur(1.6px)'; g.fillStyle = 'rgba(16,10,7,0.82)';
            g.beginPath(); g.ellipse(bx, by, s * 0.075, s * 0.095, 0, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.moveTo(bx - s * 0.15, gy + gh); g.lineTo(bx - s * 0.13, by + s * 0.15); g.quadraticCurveTo(bx, by + s * 0.09, bx + s * 0.13, by + s * 0.15); g.lineTo(bx + s * 0.15, gy + gh); g.fill();
            g.filter = 'none';
          }
        } else if (w.who === 'curtain' && L > 0.3) {
          // the hand and forearm at the curtain's edge while it is being pulled
          const k = interpolate(f, [48, 84], [0, 1], clamp);
          if (k > 0 && k < 1 && cu.kind === 'side') {
            const ex = gx + gw - gw * cu.cov, s = gh;
            g.globalCompositeOperation = 'source-atop'; g.filter = 'blur(1.4px)'; g.fillStyle = 'rgba(16,10,7,0.78)';
            g.beginPath(); g.ellipse(ex - s * 0.02, gy + gh * 0.36, s * 0.045, s * 0.06, 0, 0, Math.PI * 2); g.fill();
            g.fillRect(ex - s * 0.04, gy + gh * 0.38, s * 0.07, gh * 0.3);
            g.filter = 'none';
          }
        }
        g.globalCompositeOperation = 'source-over';
      }
      // the phone: cold light inside the room, on the curtain and the glass, bounded by the opening. No point, no disc
      if (ph > 0.01 && w.who !== 'lift') {
        const step = Math.floor((f + w.ph * 10) / 5);
        const flick = (0.7 + 0.3 * hash(step + w.x0)) * (0.93 + 0.07 * Math.sin(f * 1.7 + w.ph));
        const hx = gx + gw * (w.px + 0.05 * Math.sin(f * 0.05 * w.pm + w.ph)), hy = gy + gh * (w.py + 0.03 * Math.sin(f * 0.037 * w.pm + w.ph * 2));
        const a = Math.min(1, ph * flick);
        const sc = scratch(); const sg = sc.getContext('2d')!;
        const sw = Math.ceil(gw * K), sh = Math.ceil(gh * K);
        sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, sc.width, sc.height);
        sg.filter = 'saturate(0) brightness(1.2)'; sg.drawImage(lit, gx * PK, gy * PK, gw * PK, gh * PK, 0, 0, sw, sh); sg.filter = 'none';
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
      if (w.who === 'lift') drawLift(g, w, f, gx, gy, gw, gh, room, lit, PK);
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
      <AbsoluteFill style={{ transform: `scale(${2.0 + 0.6 * t})`, transformOrigin: `${(1225 / 1920) * 100}% ${(452 / 1080) * 100}%` }}>
        {/* the dawn sky: deep blue overhead, paling, then warm along the horizon behind the far block */}
        <div style={{ position: 'absolute', width: 1920, height: 1080,
          background: 'linear-gradient(180deg, #0e1530 0%, #1c2748 11%, #33406a 20%, #5d5f86 26%, #a77e84 30.5%, #dc9c78 34%, #eab07c 37%, #a87a68 46%, #3a2e34 62%)' }} />
        {/* the first light on the underside of a thin high cloud */}
        <div style={{ position: 'absolute', left: 0, top: 40, width: 1920, height: 260, filter: 'url(#cw-cloud)', opacity: 0.42, mixBlendMode: 'screen',
          WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 30%, #000 70%, rgba(0,0,0,0) 100%)', maskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 30%, #000 70%, rgba(0,0,0,0) 100%)' }}>
          <div style={{ width: '100%', height: '100%', background: 'linear-gradient(180deg, rgba(120,120,170,1), rgba(250,175,150,1) 75%, rgba(255,196,150,1))' }} />
        </div>
        {/* the towers at blue hour: lit by the sky, cool and dim */}
        <Img src={staticFile(DARK)} style={{ ...onB, filter: 'url(#cw-tex) brightness(0.6) saturate(0.45) contrast(1.14)' }} />
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(158,176,222,1) 0%, rgba(136,154,204,1) 55%, rgba(104,118,168,1) 100%)', mixBlendMode: 'multiply' }} />
        {/* relief */}
        <Img src={staticFile(DARK)} style={{ ...onB, filter: 'url(#cw-relief)', mixBlendMode: 'overlay', opacity: 0.75 }} />
        {/* the sky's bounce on the top floors; the face turned to the dawn a little warmer */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(60,80,128,0.26) 0%, rgba(30,40,66,0.06) 45%, rgba(0,0,0,0) 70%)', mixBlendMode: 'screen' }} />
        <div style={{ ...onB, background: 'linear-gradient(90deg, rgba(120,90,110,0.14) 30%, rgba(0,0,0,0) 54%)', mixBlendMode: 'screen' }} />
        {/* falloff: the light dies toward the street; the balcony face a stop under the face that looks at the dawn; the
            far block deeper still */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(2,3,8,0) 40%, rgba(2,3,8,0.22) 70%, rgba(2,3,8,0.5) 100%)' }} />
        <div style={{ ...onB, background: 'linear-gradient(90deg, rgba(4,6,14,0) 0%, rgba(4,6,14,0) 54.6%, rgba(4,6,14,0.42) 55.4%, rgba(4,6,14,0.5) 76.5%, rgba(4,6,14,0.3) 77.5%, rgba(4,6,14,0.45) 100%)' }} />
        <canvas ref={ref} width={CW * CK} height={CH * CK} style={{ position: 'absolute', left: CX, top: CY, width: CW, height: CH }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.4) }} />
    </AbsoluteFill>
  );
};
