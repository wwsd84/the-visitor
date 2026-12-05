import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { mulberry32 } from '../lib/random';
import { vignette } from '../ui/DocOverlay';
import PANES from './city_panes';

/**
 * 26: the city wakes. Apartment towers before dawn (Mostafa Meraji, CC0).
 *
 * Round 20 rebuild: light seen through the real glass.
 *  - Every window's panes are found in the photograph (scripts/r20_city_panes.py): the cells between the frame's
 *    bars, with the curtain folds and nets the photograph shows behind them kept as a transmission. A room's light is
 *    drawn only there, so the real frames, mullions and sills stay in front of it, and it comes through the curtain as
 *    a warm glow with the curtain's own texture, shaped by where the light is in the room (a ceiling light, a lamp low
 *    to one side, a hallway door opening). No props, no picture cards.
 *  - Most rooms are plain light: their own colour temperature (2700K to 4000K, a few cold tubes that stutter on, a
 *    television) and their own brightness. About 50 windows wake across the shot, staggered, on both faces of the
 *    near tower and across the block behind it.
 *  - A phone is a small cold pool low in a dark room, flickering, with a faint bounce on the ceiling: never a filled
 *    pane. Three people, only as the absence of light: the one we follow lifting a phone, someone crossing a lit room,
 *    someone standing at the glass.
 *  - The sky goes from deep blue to the first dawn over the shot, and the towers lift a little with it.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const DARK = 'assets/ph/plates/city2_dark.jpg', PANE_IMG = 'assets/ph/plates/city3_panes.png', BLDG = 'assets/ph/plates/city2_bldg2.png';

const useImg = (file: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender(file));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = staticFile(file); }, [file, h]);
  return img;
};

/** Light colours: incandescent and warm LED (2700K .. 4000K), a cold tube, a television. */
const TEMPS: { c: [number, number, number]; w: number; tube?: boolean; tv?: boolean }[] = [
  { c: [255, 158, 74], w: 0.27 }, { c: [255, 176, 100], w: 0.26 }, { c: [255, 194, 136], w: 0.17 }, { c: [255, 210, 168], w: 0.1 },
  { c: [214, 228, 255], w: 0.13, tube: true }, { c: [140, 168, 255], w: 0.07, tv: true },
];
type Src = 'ceil' | 'lamp' | 'hall';
type Who = 'hero' | 'walk' | 'stand' | null;
type Win = { x0: number; y0: number; x1: number; y1: number; cx: number; cy: number; far: boolean;
  room: number; phone: number; phoneEnd: number; T: (typeof TEMPS)[number]; src: Src; side: number; I: number; ph: number; who: Who; px: number };

/** The canvas: the part of the plate the push ever shows (composition px), at plate resolution. */
const CX = 600, CY = 100, CW = 1320, CH = 760, K = 2;
/** The push: from the two towers and the sky above them in to the one window. */
const V0 = { s: 1.5, x: 1270, y: 470 }, V1 = { s: 1.92, x: 1228, y: 452 };
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgba = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;

let SCR: HTMLCanvasElement | null = null;
const scratch = () => { if (!SCR) { SCR = document.createElement('canvas'); SCR.width = 256; SCR.height = 256; } return SCR; };

/** The window's own glass and curtain from the pane map, lit by colour C (RGB = curtain texture x C, A = glass). */
const glassLit = (sg: CanvasRenderingContext2D, panes: HTMLImageElement, w: Win, sw: number, sh: number, C: number[]) => {
  sg.globalCompositeOperation = 'source-over'; sg.globalAlpha = 1; sg.filter = 'none';
  sg.clearRect(0, 0, sw + 2, sh + 2);
  sg.drawImage(panes, w.x0 * K, w.y0 * K, sw, sh, 0, 0, sw, sh);
  sg.globalCompositeOperation = 'multiply'; sg.fillStyle = rgba(C, 1); sg.fillRect(0, 0, sw, sh);
};
const keepGlass = (sg: CanvasRenderingContext2D, panes: HTMLImageElement, w: Win, sw: number, sh: number) => {
  sg.globalCompositeOperation = 'destination-in'; sg.drawImage(panes, w.x0 * K, w.y0 * K, sw, sh, 0, 0, sw, sh);
};

/** The people, as shapes cut out of the light (scratch px; s = the window's height). */
const person = (sg: CanvasRenderingContext2D, x: number, headY: number, s: number, bottom: number, lean = 0) => {
  sg.beginPath(); sg.ellipse(x, headY, s * 0.075, s * 0.095, lean, 0, Math.PI * 2); sg.fill();
  sg.beginPath(); sg.moveTo(x - s * 0.035, headY + s * 0.08); sg.lineTo(x + s * 0.035, headY + s * 0.08); sg.lineTo(x + s * 0.04, headY + s * 0.14); sg.lineTo(x - s * 0.04, headY + s * 0.14); sg.fill();
  sg.beginPath(); sg.moveTo(x - s * 0.2, bottom); sg.quadraticCurveTo(x - s * 0.21, headY + s * 0.17, x, headY + s * 0.14); sg.quadraticCurveTo(x + s * 0.21, headY + s * 0.17, x + s * 0.2, bottom); sg.fill();
};

export const ShotCityWake: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const panes = useImg(PANE_IMG);
  const ref = useRef<HTMLCanvasElement>(null);
  const bloomRef = useRef<HTMLCanvasElement>(null), bloom2Ref = useRef<HTMLCanvasElement>(null), spillRef = useRef<HTMLCanvasElement>(null);

  const wins = useMemo(() => {
    const r = mulberry32(2020);
    const all: Win[] = PANES.map(([x0, y0, x1, y1]) => ({ x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, far: (x0 + x1) / 2 > 1490,
      room: 1e9, phone: 1e9, phoneEnd: 1e9, T: TEMPS[0], src: 'ceil' as Src, side: 0.5, I: 1, ph: r() * 6.28, who: null as Who, px: 0.5 }))
      // in shot at the start, clear of the edges, and not the balcony stack (its glass is behind railings)
      .filter((w) => w.x0 > CX + 30 && w.x1 < CX + CW - 8 && w.y0 > CY + 14 && w.y1 < CY + CH - 30 && !(w.cx > 1255 && w.cx < 1405));
    const at = (x: number, y: number) => all.find((w) => x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1);
    const pickT = () => { let u = r(), i = 0; while (i < TEMPS.length - 1 && u > TEMPS[i].w) { u -= TEMPS[i].w; i++; } return TEMPS[i]; };
    const style = (w: Win) => {
      w.T = pickT(); const u = r();
      w.src = w.T.tv ? 'lamp' : u < 0.5 ? 'ceil' : u < 0.8 ? 'lamp' : 'hall';
      w.side = r() < 0.5 ? 0.18 + r() * 0.2 : 0.62 + r() * 0.2;
      w.I = (w.far ? 0.55 : 0.62) + r() * 0.38;
    };
    // the final frame's view: what is still in shot at the end of the push
    const inEnd = (w: Win) => Math.abs(w.cx - V1.x) < 960 / V1.s - 20 && Math.abs(w.cy - V1.y) < 540 / V1.s - 20;
    const hero = at(1225, 452), walk = at(1055, 587), stand = at(834, 460);
    const cast = [hero, walk, stand].filter(Boolean) as Win[];
    const rest = all.filter((w) => !cast.includes(w)).map((w) => ({ w, k: r() + (inEnd(w) ? 0.45 : 0) + (w.far ? 0.08 : 0) })).sort((a, b) => a.k - b.k).map((o) => o.w);
    // ~50 rooms wake across the shot (sooner and sooner), the ones the push leaves behind first
    const N = Math.min(50, rest.length - 8);
    rest.slice(0, N).forEach((w, i) => { style(w); w.room = Math.round(2 + 136 * Math.pow((i + 0.5) / N, 0.9) + (r() - 0.5) * 6); });
    // phones: a cold pool low in a dark room; some of those rooms then put the light on
    rest.slice(N, N + 8).forEach((w, i) => { w.phone = Math.round(1 + i * 9 + r() * 6); w.px = 0.3 + r() * 0.4; w.phoneEnd = 1e9; });
    rest.slice(0, N).filter((w) => w.room > 40 && r() < 0.25).forEach((w) => { w.phone = Math.max(1, w.room - 18 - Math.round(r() * 20)); w.px = 0.3 + r() * 0.4; });
    // a few were already up when the alert came (a night shift, an insomniac, a baby): on from the first frame
    rest.slice(N + 8, N + 12).forEach((w) => { style(w); w.room = -30; w.I *= 0.85; });
    // round 21: nothing lights up under the corner timer (x < 780, y < 250 of the frame) at any point it is lit
    const scr = (w: Win, fr: number) => { const k = ease(Math.min(1, Math.max(0, fr / dur))), vs = V0.s + (V1.s - V0.s) * k;
      return [960 + vs * (w.cx - (V0.x + (V1.x - V0.x) * k)), 540 + vs * (w.cy - (V0.y + (V1.y - V0.y) * k))]; };
    const inZone = (w: Win, fr: number) => { const [x, y] = scr(w, fr); return x < 780 && y < 250; };
    for (const w of all) {
      const t0 = Math.max(0, Math.min(w.room, w.phone));
      if (t0 < 1e8 && (inZone(w, t0) || inZone(w, dur))) { w.room = 1e9; w.phone = 1e9; }
    }
    if (hero) Object.assign(hero, { who: 'hero', phone: 4, room: 98, T: TEMPS[1], src: 'ceil', I: 1, px: 0.6 });
    if (walk) Object.assign(walk, { who: 'walk', room: 9, T: TEMPS[2], src: 'ceil', I: 0.95 });
    if (stand) Object.assign(stand, { who: 'stand', room: 22, T: TEMPS[0], src: 'lamp', side: 0.25, I: 0.9 });
    return all;
  }, [dur]);

  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g || !panes) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW * K, CH * K); g.setTransform(1, 0, 0, 1, -CX * K, -CY * K);
    const sp = spillRef.current?.getContext('2d') ?? null; if (sp) sp.clearRect(0, 0, CW, CH);
    const sc = scratch(); const sg = sc.getContext('2d')!;
    for (const w of wins) {
      if (f < w.room && f < w.phone) continue;
      const sw = Math.ceil((w.x1 - w.x0) * K), sh = Math.ceil((w.y1 - w.y0) * K), s = sh;
      const C = w.T.c;
      // --- the room's light: how it comes on, then a breath of life in it
      let lv = 0;
      if (f >= w.room) {
        const k = f - w.room;
        if (w.T.tube) lv = k < 10 ? [0.3, 0, 0.5, 0, 0, 0.7, 0.2, 1, 0.8, 1][k] : 1;            // a tube stutters on
        else if (w.src === 'hall') lv = ease(Math.min(1, k / 12));                              // a door opens on a lit hall
        else lv = Math.min(1, k / 2);                                                            // a switch
        if (w.T.tv) lv *= 0.55 + 0.45 * hash(Math.floor(f / 3) * 3.1 + w.x0);
        lv *= w.I * (0.97 + 0.03 * Math.sin(f * 0.21 + w.ph));
      }
      if (lv > 0.01) {
        glassLit(sg, panes, w, sw, sh, C);
        // where the light is: a hot spot through the curtain, the rest of the glass falling off from it
        sg.globalCompositeOperation = 'lighter';
        const [hx, hy, hr] = w.src === 'ceil' ? [sw * 0.5, -sh * 0.12, sh * 0.85] : w.src === 'lamp' ? [sw * w.side, sh * 0.82, sh * 0.6] : [sw * (w.side < 0.5 ? -0.1 : 1.1), sh * 0.55, sw * 1.1];
        const hot = sg.createRadialGradient(hx, hy, 0, hx, hy, hr);
        hot.addColorStop(0, rgba([Math.min(255, C[0] + 10), Math.min(255, C[1] + 40), Math.min(255, C[2] + 60)], 0.72)); hot.addColorStop(1, rgba(C, 0));
        sg.fillStyle = hot; sg.fillRect(0, 0, sw, sh);
        keepGlass(sg, panes, w, sw, sh);
        sg.globalCompositeOperation = 'source-atop';
        const fall = sg.createRadialGradient(hx, hy, hr * 0.25, hx, hy, Math.max(sw, sh) * 1.25);
        fall.addColorStop(0, 'rgba(0,0,0,0)'); fall.addColorStop(0.55, 'rgba(0,0,0,0.3)'); fall.addColorStop(1, `rgba(0,0,0,${w.src === 'hall' ? 0.8 : 0.74})`);
        sg.fillStyle = fall; sg.fillRect(0, 0, sw, sh);
        // the people (round 21: drawn as dark shapes on the glass, not cut out of the light: behind light nets a cut-out
        // showed the pale curtain, not a person)
        const drawWho = () => {
          if (w.who === 'walk') {
            // round 21: someone pacing the room, tall in the window: across, turn, back, the head bobbing with the steps
            const ph = (f - 12) * 0.045, xk = 0.5 + 0.44 * Math.sin(ph), dir = Math.cos(ph);
            sg.filter = 'blur(1.6px)';
            person(sg, sw * xk, sh * (0.2 + 0.014 * Math.abs(Math.sin(f * 0.42))), s * 1.45, sh * 1.2, 0.08 * dir);
            // the swinging arm
            sg.lineCap = 'round'; sg.strokeStyle = 'rgba(10,8,9,0.9)'; sg.lineWidth = s * 0.07;
            const sx = sw * xk + s * 0.2 * Math.sign(dir || 1), sy = sh * 0.45;
            sg.beginPath(); sg.moveTo(sx, sy); sg.lineTo(sx + s * 0.12 * Math.sin(f * 0.42), sy + s * 0.32); sg.stroke();
          } else if (w.who === 'stand' && f > 30) {
            // round 21: a shadow on the curtain. Someone between the lamp and the curtain, on the phone, swaying: big,
            // soft and grey, not a figure at the glass
            const k = ease(interpolate(f, [30, 54], [0, 1], clamp)), x = sw * (0.5 + 0.08 * Math.sin(f * 0.035)), hy = sh * 0.16;
            sg.filter = `blur(${(4.5 - 1.5 * k).toFixed(2)}px)`; sg.fillStyle = `rgba(30,18,12,${(0.6 + 0.3 * k).toFixed(3)})`;
            person(sg, x, hy, s * 1.9, sh * 1.3, 0.1 * Math.sin(f * 0.035));
            sg.lineCap = 'round'; sg.strokeStyle = `rgba(30,18,12,${(0.6 + 0.3 * k).toFixed(3)})`; sg.lineWidth = s * 0.12;
            sg.beginPath(); sg.moveTo(x + s * 0.32, hy + s * 0.5); sg.quadraticCurveTo(x + s * 0.42, hy + s * 0.2, x + s * 0.13, hy + s * 0.04); sg.stroke();
          } else if (w.who === 'hero') {
            heroShape(sg, f, sw, sh);
          }
        };
        sg.filter = 'none';
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, lv);
        g.drawImage(sc, 0, 0, sw, sh, w.x0 * K, w.y0 * K, sw, sh); g.globalAlpha = 1;
        // round 21: the room's light on the outside of the building: the glass glow spread onto the frame and the
        // reveals, a bright sill, and a warm falloff down the wall below, all scaled by how bright the room is
        if (sp) {
          const W = w.x1 - w.x0, H = w.y1 - w.y0, L = Math.min(1, lv);
          sp.globalCompositeOperation = 'lighter';
          sp.filter = 'blur(3px)'; sp.globalAlpha = 0.75 * L; sp.drawImage(sc, 0, 0, sw, sh, w.x0 - CX, w.y0 - CY, W, H);
          sp.filter = 'blur(9px)'; sp.globalAlpha = 0.5 * L; sp.drawImage(sc, 0, 0, sw, sh, w.x0 - CX - W * 0.1, w.y0 - CY, W * 1.2, H * 1.15);
          sp.filter = 'none'; sp.globalAlpha = 1;
          sp.save(); sp.beginPath(); sp.rect(w.x0 - CX - W, w.y1 - CY - 1, W * 3, H * 2); sp.clip();
          sp.translate(w.cx - CX, w.y1 - CY); sp.scale(1, 0.75);
          const wl = sp.createRadialGradient(0, 0, 0, 0, 0, W * 0.95);
          wl.addColorStop(0, rgba(C, 0.42 * L)); wl.addColorStop(0.4, rgba(C, 0.16 * L)); wl.addColorStop(1, rgba(C, 0));
          sp.fillStyle = wl; sp.fillRect(-W, 0, W * 2, W * 1.4); sp.restore();
          sp.fillStyle = rgba([Math.min(255, C[0] + 10), Math.min(255, C[1] + 25), Math.min(255, C[2] + 40)], 0.7 * L);
          sp.fillRect(w.x0 - CX - W * 0.04, w.y1 - CY - 0.6, W * 1.08, 1.4);
          sp.globalCompositeOperation = 'source-over';
        }
        if (w.who) {
          sg.globalCompositeOperation = 'source-over'; sg.globalAlpha = 1; sg.filter = 'none'; sg.clearRect(0, 0, sw + 2, sh + 2);
          sg.fillStyle = 'rgba(10,8,9,0.92)'; drawWho(); sg.filter = 'none';
          keepGlass(sg, panes, w, sw, sh);
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, lv * 1.15); g.drawImage(sc, 0, 0, sw, sh, w.x0 * K, w.y0 * K, sw, sh); g.globalAlpha = 1;
        }
      }
      // --- a phone in a dark room: a small cold pool low down, a faint bounce on the ceiling, flickering
      const pOn = f >= w.phone ? Math.min(1, (f - w.phone) / 3) * (1 - Math.min(1, lv * 1.6)) : 0;
      if (pOn > 0.01) {
        const step = Math.floor((f + w.ph * 10) / 4);
        const flick = (0.72 + 0.28 * hash(step + w.x0)) * (0.94 + 0.06 * Math.sin(f * 1.9 + w.ph));
        const hero = w.who === 'hero';
        const [px, py] = hero ? heroPhone(f, sw, sh) : [sw * (w.px + 0.04 * Math.sin(f * 0.04 + w.ph)), sh * 0.8];
        glassLit(sg, panes, w, sw, sh, [150, 180, 245]);
        keepGlass(sg, panes, w, sw, sh);
        sg.globalCompositeOperation = 'destination-in';
        const pr = (hero ? 1.0 : 0.3) * sh;
        const m = sg.createRadialGradient(px, py, 0, px, py, pr);
        m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.35, 'rgba(0,0,0,0.45)'); m.addColorStop(1, 'rgba(0,0,0,0)');
        sg.fillStyle = m; sg.fillRect(0, 0, sw, sh);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, pOn * flick * (hero ? 1 : 0.7));
        g.drawImage(sc, 0, 0, sw, sh, w.x0 * K, w.y0 * K, sw, sh);
        if (hero) {
          // them, dark against the phone's light on the wall behind
          sg.globalCompositeOperation = 'source-over'; sg.globalAlpha = 1; sg.clearRect(0, 0, sw + 2, sh + 2);
          sg.fillStyle = 'rgba(6,7,10,0.94)'; heroShape(sg, f, sw, sh); sg.filter = 'none'; keepGlass(sg, panes, w, sw, sh);
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, pOn * 1.2); g.drawImage(sc, 0, 0, sw, sh, w.x0 * K, w.y0 * K, sw, sh);
          g.globalCompositeOperation = 'lighter';
        }
        // the ceiling's faint bounce
        g.globalAlpha = 1;
        const cb = g.createLinearGradient(0, w.y0 * K, 0, w.y0 * K + sh * 0.3);
        cb.addColorStop(0, `rgba(110,140,220,${(0.1 * pOn * flick).toFixed(3)})`); cb.addColorStop(1, 'rgba(110,140,220,0)');
        glassLit(sg, panes, w, sw, sh, [255, 255, 255]); keepGlass(sg, panes, w, sw, sh);
        sg.globalCompositeOperation = 'source-in'; sg.fillStyle = `rgba(110,140,225,${(0.22 * pOn * flick).toFixed(3)})`; sg.fillRect(0, 0, sw, sh * 0.28);
        g.drawImage(sc, 0, 0, sw, Math.ceil(sh * 0.3), w.x0 * K, w.y0 * K, sw, Math.ceil(sh * 0.3));
        if (hero) {
          // the screen's edge and its light on their face and hand
          const lift = ease(interpolate(f, [34, 58], [0, 1], clamp));
          g.fillStyle = `rgba(225,238,255,${(0.75 * pOn * flick).toFixed(3)})`;
          g.fillRect(w.x0 * K + px - s * 0.016, w.y0 * K + py - s * 0.03, s * 0.032, s * 0.06);
          const fg = g.createRadialGradient(w.x0 * K + px, w.y0 * K + py, 0, w.x0 * K + px, w.y0 * K + py, s * 0.16);
          fg.addColorStop(0, `rgba(170,200,255,${(0.35 * pOn * (0.4 + 0.6 * lift)).toFixed(3)})`); fg.addColorStop(1, 'rgba(120,150,255,0)');
          g.fillStyle = fg; g.fillRect(w.x0 * K + px - s * 0.16, w.y0 * K + py - s * 0.16, s * 0.32, s * 0.32);
        }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
    }
    // the bloom layer: the same light, soft, for the glow it throws on the air, the frames and the wall round it
    const b = bloomRef.current?.getContext('2d');
    if (b && ref.current) { b.clearRect(0, 0, CW, CH); b.drawImage(ref.current, 0, 0, CW, CH); }
    const b2 = bloom2Ref.current?.getContext('2d');
    if (b2 && ref.current) { b2.clearRect(0, 0, CW / 2, CH / 2); b2.drawImage(ref.current, 0, 0, CW / 2, CH / 2); }
  }, [f, panes, wins]);

  const t = interpolate(f, [0, dur], [0, 1], clamp);
  const tv = ease(t);
  const vs = V0.s + (V1.s - V0.s) * tv, vx = V0.x + (V1.x - V0.x) * tv, vy = V0.y + (V1.y - V0.y) * tv;
  const bldg = `url(${staticFile(BLDG)})`;
  const onB: React.CSSProperties = { position: 'absolute', width: 1920, height: 1080, WebkitMaskImage: bldg, maskImage: bldg, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' };
  // the dawn: the sky from deep blue (night still) to the photograph's own first light
  const day = ease(interpolate(f, [0, dur], [0, 1], clamp));
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <defs>
          <filter id="cw-tex" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={14} result="lo" />
            <feComposite in="SourceGraphic" in2="lo" operator="arithmetic" k1={0} k2={1.7} k3={-0.7} k4={0} result="lc" />
            <feGaussianBlur in="lc" stdDeviation={1.1} result="fb" />
            <feComposite in="lc" in2="fb" operator="arithmetic" k1={0} k2={2.0} k3={-1.0} k4={0} />
          </filter>
          <filter id="cw-relief" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" result="gr" />
            <feGaussianBlur in="gr" stdDeviation={5} result="b" />
            <feComposite in="gr" in2="b" operator="arithmetic" k1={0} k2={3.2} k3={-3.2} k4={0.5} />
          </filter>
        </defs>
      </svg>
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${960 - vs * vx}px, ${540 - vs * vy}px) scale(${vs})` }}>
        {/* the sky: the photograph's own, night-dark and blue at first, lifting to its dawn */}
        <Img src={staticFile(DARK)} style={{ position: 'absolute', width: 1920, height: 1080,
          filter: `brightness(${(0.32 + 0.6 * day).toFixed(3)}) saturate(${(0.7 + 0.35 * day).toFixed(3)})` }} />
        <div style={{ position: 'absolute', width: 1920, height: 1080, mixBlendMode: 'multiply', opacity: 1 - 0.75 * day,
          background: 'linear-gradient(180deg, rgb(40,58,120) 0%, rgb(70,90,160) 30%, rgb(90,100,160) 45%)' }} />
        {/* the first warmth low behind the far block, rising */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, mixBlendMode: 'screen', opacity: 0.8 * day,
          background: `radial-gradient(ellipse 900px ${(260 + 140 * day).toFixed(0)}px at 1750px 420px, rgba(255,150,110,0.55), rgba(220,120,120,0.22) 55%, rgba(0,0,0,0) 100%)` }} />
        {/* the towers at blue hour, lit by the sky, lifting a little with it */}
        <Img src={staticFile(DARK)} style={{ ...onB, filter: `url(#cw-tex) brightness(${(0.56 + 0.2 * day).toFixed(3)}) saturate(${(0.42 + 0.12 * day).toFixed(3)}) contrast(1.14)` }} />
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(158,176,222,1) 0%, rgba(136,154,204,1) 55%, rgba(104,118,168,1) 100%)', mixBlendMode: 'multiply' }} />
        <Img src={staticFile(DARK)} style={{ ...onB, filter: 'url(#cw-relief)', mixBlendMode: 'overlay', opacity: 0.75 }} />
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(60,80,128,0.26) 0%, rgba(30,40,66,0.06) 45%, rgba(0,0,0,0) 70%)', mixBlendMode: 'screen' }} />
        {/* round 21: the towers take the dawn. Cool skylight on every face, strongest high up and growing with the sky;
            the near tower's right face (turned to the brightening east) a little more and a little warmer */}
        <div style={{ ...onB, mixBlendMode: 'screen', background: `linear-gradient(180deg, rgba(96,118,170,${(0.34 * day).toFixed(3)}) 0%, rgba(80,98,146,${(0.22 * day).toFixed(3)}) 50%, rgba(60,72,110,${(0.1 * day).toFixed(3)}) 100%)` }} />
        <div style={{ ...onB, mixBlendMode: 'screen', background: `linear-gradient(90deg, rgba(0,0,0,0) 55.5%, rgba(150,120,140,${(0.2 * day).toFixed(3)}) 62%, rgba(120,100,125,${(0.14 * day).toFixed(3)}) 77%, rgba(0,0,0,0) 77.6%)` }} />
        {/* the far block: its top catching the first warm light, falling off down its face */}
        <div style={{ ...onB, mixBlendMode: 'screen', background: `linear-gradient(180deg, rgba(0,0,0,0) 29%, rgba(190,130,120,${(0.26 * day).toFixed(3)}) 32%, rgba(120,100,130,${(0.12 * day).toFixed(3)}) 50%, rgba(0,0,0,0) 85%)`,
          WebkitMaskImage: 'linear-gradient(90deg, rgba(0,0,0,0) 77%, #000 78%)', maskImage: 'linear-gradient(90deg, rgba(0,0,0,0) 77%, #000 78%)' }} />
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(2,3,8,0) 40%, rgba(2,3,8,0.22) 70%, rgba(2,3,8,0.5) 100%)' }} />
        <div style={{ ...onB, opacity: 1 - 0.4 * day, background: 'linear-gradient(90deg, rgba(4,6,14,0) 0%, rgba(4,6,14,0) 54.6%, rgba(4,6,14,0.42) 55.4%, rgba(4,6,14,0.5) 76.5%, rgba(4,6,14,0.3) 77.5%, rgba(4,6,14,0.45) 100%)' }} />
        {/* the rooms' light on the facade (round 21) */}
        <canvas ref={spillRef} width={CW} height={CH} style={{ position: 'absolute', left: CX, top: CY, width: CW, height: CH, mixBlendMode: 'screen' }} />
        {/* the rooms */}
        <canvas ref={ref} width={CW * K} height={CH * K} style={{ position: 'absolute', left: CX, top: CY, width: CW, height: CH }} />
        <canvas ref={bloomRef} width={CW} height={CH} style={{ position: 'absolute', left: CX, top: CY, width: CW, height: CH, filter: 'blur(5px) brightness(1.4)', mixBlendMode: 'screen', opacity: 0.55 }} />
        <canvas ref={bloom2Ref} width={CW / 2} height={CH / 2} style={{ position: 'absolute', left: CX, top: CY, width: CW, height: CH, filter: 'blur(16px) brightness(1.6)', mixBlendMode: 'screen', opacity: 0.4 }} />
      </AbsoluteFill>
      {/* round 21: the corner timer's ground kept quiet (no window lights up under it), and a touch darker */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 760px 260px at 300px 90px, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.16) 55%, rgba(0,0,0,0) 100%)' }} />
      <AbsoluteFill style={{ background: vignette(0.42) }} />
    </AbsoluteFill>
  );
};

/** The one we follow: asleep, the phone on the bedside table lights; they sit up, reach for it, lift it to their face. */
const heroPhone = (f: number, sw: number, sh: number): [number, number] => {
  const up = ease(interpolate(f, [12, 36], [0, 1], clamp)), lift = ease(interpolate(f, [34, 58], [0, 1], clamp));
  const hx = sw * 0.42 + sw * 0.04 * Math.sin(f * 0.04), hy = sh * (0.33 + 0.45 * (1 - up));
  return [interpolate(lift, [0, 1], [sw * 0.8, hx + sw * 0.17]) + sw * 0.008 * Math.sin(f * 0.9), interpolate(lift, [0, 1], [sh * 0.88, hy + sh * 0.06]) + sh * 0.006 * Math.sin(f * 0.7)];
};
const heroShape = (sg: CanvasRenderingContext2D, f: number, sw: number, sh: number) => {
  const up = ease(interpolate(f, [12, 36], [0, 1], clamp)), lift = ease(interpolate(f, [34, 58], [0, 1], clamp));
  const hx = sw * 0.42 + sw * 0.04 * Math.sin(f * 0.04), hy = sh * (0.33 + 0.45 * (1 - up));
  const [px, py] = heroPhone(f, sw, sh), s = sh;
  sg.filter = 'blur(1.4px)';
  person(sg, hx, hy, s * 1.7, sh * 1.2, -0.12 * lift);
  sg.lineCap = 'round'; sg.strokeStyle = 'rgba(0,0,0,0.92)'; sg.lineWidth = s * 0.11;
  const sx = hx + s * 0.3, sy = hy + s * 0.4, ex = (sx + px) / 2 + s * 0.08 * (1 - lift), ey = Math.max(sy, py) + s * 0.08;
  sg.beginPath(); sg.moveTo(sx, sy); sg.quadraticCurveTo(ex, ey, px - s * 0.01, py + s * 0.02); sg.stroke();
};
