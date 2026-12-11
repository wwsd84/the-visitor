import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { drawCorridor, drawList } from './ControlRoom';
import { Finish, Tag, TagC } from './Archive';
import { countdownAt, vignette } from '../ui/DocOverlay';
import * as TL from './timeline';
import CONSOLE from './cr_console';
import DESK from './cr_desk';

/**
 * The control room, rebuilt on real photographs of ESO's observatories (CC BY 4.0) instead of a CG set:
 *  02 the control building at Paranal under the Milky Way (a 360° panorama, the camera turning inside it, one window lit),
 *  16 the VLT's Antu console relit as night, our candidate list on one of its monitors,
 *  28 an operator's desk in morning daylight, the corridor and the countdown on its monitors (the camera is the observer),
 *  38 the real VLT control room on an ordinary night (a 360° panorama; labelled as a real photograph).
 * Plates and screen corners come from scripts/r8_exterior.py, r8_console.py, r8_desk.py and r8_room.py.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
type Q = number[][];

/** CSS matrix3d taking a w×h element onto the quad p (TL, TR, BR, BL), in plate pixels. */
const quad = (w: number, h: number, p: Q) => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
};

/** A canvas drawn every frame, mapped onto a real monitor in the plate. */
const Monitor: React.FC<{ p: Q; w: number; h: number; draw: (g: CanvasRenderingContext2D, w: number, h: number) => void; f: number; style?: React.CSSProperties }> = ({ p, w, h, draw, f, style }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const g = ref.current?.getContext('2d'); if (g) { g.clearRect(0, 0, w, h); draw(g, w, h); } }, [f, w, h, draw]);
  return <canvas ref={ref} width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0', transform: quad(w, h, p), ...style }} />;
};

/** The plate space: 3840×2160 plate pixels shown at the composition's 1920×1080, with a camera move (scale about a point). */
const Plate: React.FC<{ s: number; ox: number; oy: number; children: React.ReactNode }> = ({ s, ox, oy, children }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160, transformOrigin: '0 0', transform: `scale(0.5) translate(${ox}px, ${oy}px) scale(${s}) translate(${-ox}px, ${-oy}px)` }}>{children}</div>
);

// ------------------------------------------------------------------ 02: outside, 04:52
export const ShotControlExterior: React.FC<{ dur: number }> = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <OffthreadVideo src={staticFile('assets/archive/use/cr_exterior.mp4')} muted style={{ position: 'absolute', width: '100%', height: '100%' }} />
    <Finish />
  </AbsoluteFill>
);

// ------------------------------------------------------------------ 16: the console at night
/** Monitor B's lit screen (round 21: its four corners measured on the plate at 100%, from the photograph's own white
 * screen, 2 px out: the panel is turned a little from the camera, its right edge 11 px shorter and its bottom edge rising
 * to the right; the list is pinned to exactly that, with no warp of its own). */
const B_SCREEN: Q = [[1274, 1063], [1770, 1061], [1768, 1450], [1275, 1463]];
/** The candidate list as this monitor shows it: an LCD seen across a dark room, not a UI card. */
const LW = 860, LH = 688;
let NOISE: HTMLCanvasElement | null = null;
const noiseTile = () => {
  if (NOISE) return NOISE;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); if (!g) return c;
  const im = g.createImageData(256, 256); let sd = 9;
  for (let i = 0; i < im.data.length; i += 4) { sd = (sd * 1664525 + 1013904223) >>> 0; const v = sd >>> 24; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); NOISE = c; return c;
};
/** Round 21: the list window is on the screen from the first frame (the room's one point of light). Until the
 * candidates come in it is scanning: the field number counting, a progress bar running, a cursor. Then three rows,
 * the NEO? row highlighted. */
const drawListBig = (g: CanvasRenderingContext2D, w: number, h: number, f: number, rowsOn: number, field: HTMLImageElement | null) => {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#13223c'); bg.addColorStop(1, '#0b1528');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // until the candidates come in, the screen is the search itself: a survey frame (the real Rubin field), blinking
  // between two exposures, a marker stepping with the one dot that moves (no type under the chapter title)
  const scan = 1 - Math.min(1, rowsOn * 2);
  if (scan > 0 && field) {
    g.globalAlpha = scan;
    const ep = Math.floor(f / 14) % 2;
    g.filter = 'brightness(1.5) contrast(1.1)'; g.drawImage(field, 2200 + ep * 2, 700, 700, 560, 0, 0, w, h); g.filter = 'none';
    g.fillStyle = 'rgba(40,70,120,0.35)'; g.globalCompositeOperation = 'screen'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    const ax = w * (0.52 + 0.04 * ep), ay = h * (0.47 - 0.02 * ep);
    g.fillStyle = 'rgba(240,244,250,0.95)'; g.beginPath(); g.arc(ax, ay, 9, 0, 7); g.fill();
    g.strokeStyle = 'rgba(120,230,140,0.95)'; g.lineWidth = 8; g.strokeRect(ax - 70, ay - 70, 140, 140);
    g.fillStyle = '#7fb0f0'; g.fillRect(0, h - 22, w * ((f * 0.011) % 1), 22);
    g.globalAlpha = 1;
  }
  g.globalAlpha = 1 - scan;
  g.fillStyle = '#25447a'; g.fillRect(0, 0, w, 150);
  g.font = '700 96px "IBM Plex Mono"'; g.fillStyle = '#eef4fd'; g.fillText('CANDIDATES', 40, 108);
  g.globalAlpha = 1;
  const rows: [string, string][] = [['P21kQ9c', 'belt'], ['P21kR1x', 'NEO?'], ['P21kR3b', 'known']];
  rows.forEach(([id, kind], i) => {
    const on = Math.min(1, Math.max(0, rowsOn * 3 - i)); if (on <= 0) return;
    const hot = i === 1; const y = 300 + i * 170;
    g.globalAlpha = on;
    if (hot) { g.fillStyle = `rgba(255,178,66,${0.95 + 0.05 * Math.sin(f * 0.35)})`; g.fillRect(12, y - 122, w - 24, 160); }
    g.font = '700 100px "IBM Plex Mono"'; g.fillStyle = hot ? '#1a0d00' : '#f2f7ff'; g.fillText(id, 40, y);
    g.fillStyle = hot ? '#1a0d00' : '#d6e2f2'; g.fillText(kind, 500, y);
    g.globalAlpha = 1;
  });
  const n = noiseTile(); g.globalAlpha = 0.06; g.globalCompositeOperation = 'overlay';
  const ox = (f * 97) % 256, oy = (f * 61) % 256;
  for (let y = -oy; y < h; y += 256) for (let x = -ox; x < w; x += 256) g.drawImage(n, x, y);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
};
/** Round 29d: the public confirmation list as this monitor shows it (dramatization; not the real site's design). Big type,
 * three rows: the new object drops in at the top, highlighted, the older rows slide down. */
const drawNeocpBig = (g: CanvasRenderingContext2D, w: number, h: number, f: number) => {
  const sm = (a: number, b: number) => { const x = Math.min(1, Math.max(0, (f - a) / (b - a))); return x * x * (3 - 2 * x); };
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#13223c'); bg.addColorStop(1, '#0b1528');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#25447a'; g.fillRect(0, 0, w, 132);
  g.font = '700 62px "IBM Plex Mono"'; g.fillStyle = '#eef4fd'; g.fillText('NEO CONFIRM', 36, 64);
  g.font = '500 40px "IBM Plex Mono"'; g.fillStyle = '#a9bddb'; g.fillText('PUBLIC LIST · 04:5' + (f < 30 ? '1' : '3'), 36, 114);
  const drop = sm(26, 44); const RH = 168, top = 300;
  const rows: [string, string][] = [['A11bQ3z', '41'], ['ZTF0bF2', '63'], ['C44kT9a', '12']];
  rows.forEach(([id, sc], i) => { const y = top + (i + drop) * RH; if (y > h + 40) return;
    g.font = '700 92px "IBM Plex Mono"'; g.fillStyle = '#c9d6e8'; g.fillText(id, 36, y); g.textAlign = 'right'; g.fillText(sc, w - 36, y); g.textAlign = 'left';
    g.fillStyle = 'rgba(160,185,220,0.25)'; g.fillRect(24, y + 44, w - 48, 3); });
  if (drop > 0) {
    g.globalAlpha = drop; const y = top;
    g.fillStyle = `rgba(255,178,66,${0.95 + 0.05 * Math.sin(f * 0.35)})`; g.fillRect(12, y - 112, w - 24, 150);
    g.font = '700 96px "IBM Plex Mono"'; g.fillStyle = '#1a0d00'; g.fillText('P21kR1x', 36, y); g.textAlign = 'right'; g.fillText('100', w - 36, y); g.textAlign = 'left';
    g.fillStyle = '#c0392b'; g.fillRect(w - 330, y - 158, 150, 58); g.font = '700 42px "IBM Plex Mono"'; g.fillStyle = '#fff'; g.fillText('NEW', w - 302, y - 113);
    g.globalAlpha = 1;
  }
  const n = noiseTile(); g.globalAlpha = 0.06; g.globalCompositeOperation = 'overlay';
  const ox = (f * 97) % 256, oy = (f * 61) % 256;
  for (let y = -oy; y < h; y += 256) for (let x = -ox; x < w; x += 256) g.drawImage(n, x, y);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
};
/** The list as the glass shows it (round 21: no barrel warp, it bent the type): the panel's line structure, its
 * backlight brightest a little above centre and falling off into the corners, the bezel's shadow on its edge, and the
 * room in the glass (the desk below, mirrored and faint, and one broad soft sheen). */
const drawScreen = (g: CanvasRenderingContext2D, w: number, h: number, f: number, rowsOn: number, desk: HTMLImageElement | null, field: HTMLImageElement | null, neocp = false) => {
  if (neocp) drawNeocpBig(g, w, h, f); else drawListBig(g, w, h, f, rowsOn, field);
  g.save(); g.globalCompositeOperation = 'multiply';
  for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(214,214,222,1)'; g.fillRect(0, y, w, 1.4); }
  g.globalCompositeOperation = 'source-over';
  for (const [x0, y0, x1, y1, ww, hh] of [[0, 0, 0, 18, w, 18], [0, h, 0, h - 18, w, -18], [0, 0, 18, 0, 18, h], [w, 0, w - 18, 0, -18, h]] as const) {
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(2,3,5,0.8)'); gr.addColorStop(1, 'rgba(2,3,5,0)');
    g.fillStyle = gr; g.fillRect(x0, y0, ww, hh);
  }
  g.restore();
  { const v = g.createRadialGradient(w * 0.5, h * 0.42, h * 0.3, w * 0.5, h * 0.5, w * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h); }
  // seen from a little off-axis: the far (right) side a touch dimmer
  { const va = g.createLinearGradient(0, 0, w, 0); va.addColorStop(0, 'rgba(0,0,0,0)'); va.addColorStop(1, 'rgba(0,0,0,0.16)'); g.fillStyle = va; g.fillRect(0, 0, w, h); }
  if (desk) { g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.15; g.filter = 'blur(4px) brightness(1.5) saturate(0.4)'; g.translate(0, h); g.scale(1, -1); g.drawImage(desk, 900, 1500, 1300, 660, -40, 0, w + 80, h * 0.55); g.restore(); }
  { const gs = g.createLinearGradient(0, 0, w * 0.55, h * 0.6); gs.addColorStop(0, 'rgba(200,210,230,0.08)'); gs.addColorStop(0.45, 'rgba(200,210,230,0.025)'); gs.addColorStop(1, 'rgba(200,210,230,0)'); g.fillStyle = gs; g.fillRect(0, 0, w, h); }
};
/** Round 20: monitor A's two image panels. In the photograph they show a star's guide image and a wavefront sensor,
 * which read as a solar observatory. Here they are the search itself, on a real survey field (Vera C. Rubin
 * Observatory, CC BY 4.0): the left a blink between two exposures, one faint dot stepping across the stars inside its
 * marker; the right the difference image, flat noise but for that dot's pair. */
const A_LEFT: Q = [[730, 1212], [951, 1216], [955, 1421], [735, 1425]];
const A_RIGHT: Q = [[995, 1250], [1205, 1248], [1207, 1438], [998, 1438]];
const drawSurvey = (g: CanvasRenderingContext2D, w: number, h: number, f: number, img: HTMLImageElement | null, diff: boolean) => {
  g.fillStyle = '#0b0d10'; g.fillRect(0, 0, w, h); if (!img) return;
  const ep = Math.floor(f / 14) % 2; // the blink: 14 frames per exposure
  const ax = w * (0.56 + 0.05 * ep), ay = h * (0.44 - 0.025 * ep);
  if (!diff) {
    g.filter = 'contrast(1.25) brightness(1.05)'; g.drawImage(img, 1410 + ep, 820, 520, 520, 0, 0, w, h); g.filter = 'none';
    g.fillStyle = 'rgba(235,238,242,0.95)'; g.beginPath(); g.arc(ax, ay, w * 0.012, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(120,230,140,0.95)'; g.lineWidth = w * 0.012; g.strokeRect(ax - w * 0.07, ay - w * 0.07, w * 0.14, w * 0.14);
    g.font = `600 ${Math.round(h * 0.07)}px "IBM Plex Mono"`; g.fillStyle = 'rgba(200,210,220,0.9)'; g.fillText(ep ? 'EXP 2' : 'EXP 1', w * 0.04, h * 0.1);
  } else {
    g.fillStyle = '#5a5d62'; g.fillRect(0, 0, w, h);
    const n = noiseTile(); g.globalAlpha = 0.35; g.globalCompositeOperation = 'overlay'; g.drawImage(n, (f * 37) % 64, 0, 128, 128, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // the residuals of bright stars that did not quite subtract
    for (const [x, y] of [[0.2, 0.3], [0.72, 0.18], [0.35, 0.77], [0.84, 0.66]]) { g.fillStyle = 'rgba(40,42,46,0.6)'; g.beginPath(); g.arc(w * x, h * y, w * 0.018, 0, 7); g.fill(); g.fillStyle = 'rgba(150,152,158,0.6)'; g.beginPath(); g.arc(w * x + 2, h * y + 1, w * 0.012, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(245,245,248,0.95)'; g.beginPath(); g.arc(w * 0.61, h * 0.42, w * 0.016, 0, 7); g.fill();
    g.fillStyle = 'rgba(8,8,10,0.95)'; g.beginPath(); g.arc(w * 0.56, h * 0.445, w * 0.016, 0, 7); g.fill();
    g.strokeStyle = 'rgba(120,230,140,0.95)'; g.lineWidth = w * 0.012; g.strokeRect(w * 0.5, h * 0.36, w * 0.17, w * 0.15);
  }
};
const CR2 = TL.SHOTS.find((s) => s.id === 'controlRoom2');
const CH3 = TL.CARDS.find((c) => c.type === 'chapter' && CR2 && c.from >= CR2.from && c.from < CR2.from + CR2.dur);
// the camera closes in on monitor B, 2x at most (the photograph is soft beyond that): scaling about this plate point
// lands the screen's centre in the middle of the frame at s = 2
const CR2_S = 1.72, CR2_BC = [B_SCREEN.reduce((a, p) => a + p[0], 0) / 4, B_SCREEN.reduce((a, p) => a + p[1], 0) / 4];
const CR2_O = [(CR2_S * CR2_BC[0] - 1920) / (CR2_S - 1), (CR2_S * CR2_BC[1] - 1080) / (CR2_S - 1)];
/** The desk and keyboards in front of the monitors, cut from the same plate with a feathered top edge. */
const FG_TOP = 1630;
/** Where the screens' spill falls in the dark middle of the room (round 16): the desk's front edge and what is on it,
 * the shelf and papers between the two monitor banks. */
const useImgEl = (src: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender('img ' + src));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = src; }, [src, h]);
  return img;
};
/** The practicals' bloom (round 16), from a quarter-size copy of the plate with monitor B's own white screen blacked
 * out: B's light now comes only from what our list puts on it, so there is no even halo round its frame. */
const BloomPlate: React.FC<{ src: string }> = ({ src }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender('cr2 bloom'));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = src; }, [src, h]);
  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g || !img) return;
    g.drawImage(img, 0, 0, 960, 540);
    // round 18: the whole of B, bezel and all (its silver bezel, lit by the white screen in the photograph, bloomed into
    // an outline-shaped halo)
    g.fillStyle = '#000'; g.fillRect(1190 / 4, 1000 / 4, (1830 - 1190) / 4, (1530 - 1000) / 4);
  }, [img]);
  return <canvas ref={ref} width={960} height={540} style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160, filter: 'brightness(0.55) contrast(4) saturate(0.8) blur(26px)', mixBlendMode: 'screen', opacity: 0.36 }} />;
};
/** Where monitor B's light falls in front of it: the desk top and the keyboard below its bezel (not the bezel). */
const DESK_MASK_BG = 'radial-gradient(ellipse 560px 150px at 1520px 1665px, #000 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%)';
const DESK_MASK_FG = 'radial-gradient(ellipse 720px 240px at 1440px 1760px, #000 0%, rgba(0,0,0,0.5) 50%, rgba(0,0,0,0) 100%)';
/** Round 21: one plate, one push, one light. The candidate monitor is the brightest thing in the room from the first
 * frame; the other screens are turned down and the room is low-key round it. The camera pushes in on it in one smooth
 * eased move from the full frame, under the -6:00 and the chapter title (which play over the moving room and the
 * scanning screen, with only a short dip in the light), to the list. */
export const ShotConsoleNight: React.FC<{ dur: number; neocp?: boolean }> = ({ dur, neocp = false }) => {
  const f = useCurrentFrame();
  const chEnd = CH3 && CR2 && !neocp ? CH3.to - CR2.from : 0;
  const cs = CH3 && CR2 && !neocp ? CH3.from - CR2.from : 1e9;
  const rowsOn = interpolate(f, [chEnd + 2, chEnd + 10], [0, 1], clamp);
  const pu = interpolate(f, [0, dur - 1], [0, 1], clamp);
  const e = 0.7 * (0.5 - 0.5 * Math.cos(Math.PI * pu)) + 0.3 * pu; // eased at both ends, never stopping
  const s = 1 + (CR2_S - 1) * e;
  // the screen's own life: a slow shimmer, and two brief refresh dips while the title is up
  const dip = [cs + 14, cs + 15, cs + 37].includes(f) ? 0.88 : 1;
  const flick = (1 + 0.025 * Math.sin(f * 1.3) * Math.sin(f * 0.37)) * dip;
  const screenLook = `blur(1px) contrast(0.95) saturate(0.9) brightness(${(1.12 * flick).toFixed(3)})`;
  const plateGrade = 'url(#cr2-levels) saturate(0.85)';
  const fgMask = `linear-gradient(180deg, rgba(0,0,0,0) ${FG_TOP - 60}px, #000 ${FG_TOP + 40}px)`;
  const plate = staticFile('assets/archive/use/cr_console_night.jpg');
  const deskImg = useImgEl(plate);
  const fieldImg = useImgEl(staticFile('assets/archive/use/field_a.jpg'));
  // the room (not the monitor) drops under the -6:00 and, briefly, under the title
  const roomDip = neocp ? 0 : Math.max(interpolate(f, [0, 3, 28, 42], [0, 0.42, 0.42, 0], clamp), interpolate(f, [cs - 2, cs + 6, chEnd - 12, chEnd], [0, 0.14, 0.14, 0], clamp));
  const dim = (p: Q, a: number, k: string) => <div key={k} style={{ position: 'absolute', left: 0, top: 0, width: 100, height: 100, transformOrigin: '0 0', transform: quad(100, 100, p), background: '#04060a', opacity: a }} />;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <filter id="cr2-levels" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation={2.6} result="bl" />
          <feComposite in="SourceGraphic" in2="bl" operator="arithmetic" k1={0} k2={2.2} k3={-1.2} k4={0} result="sh" />
          {/* low-key: the darks to black, the mid-tones held down, so the one lit screen carries the frame */}
          <feComponentTransfer in="sh">
            <feFuncR type="gamma" amplitude={1.02} exponent={1.08} offset={-0.03} />
            <feFuncG type="gamma" amplitude={1.02} exponent={1.08} offset={-0.03} />
            <feFuncB type="gamma" amplitude={1.06} exponent={1.02} offset={-0.026} />
          </feComponentTransfer>
        </filter>
      </svg>
      <Plate s={s} ox={CR2_O[0]} oy={CR2_O[1]}>
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: plateGrade }} />
        <BloomPlate src={plate} />
        {/* the other screens turned down: lit, but none as bright as the candidate monitor */}
        {dim(CONSOLE.A, 0.5, 'a')}{dim(CONSOLE.C, 0.62, 'c')}{dim(CONSOLE.D, 0.62, 'd')}{dim(CONSOLE.TL, 0.55, 'tl')}{dim(CONSOLE.TR, 0.55, 'tr')}{dim(CONSOLE.CRT, 0.45, 'crt')}{dim(CONSOLE.LAP, 0.55, 'lap')}
        <Monitor p={A_LEFT} w={300} h={280} f={f} draw={(g, w, h) => drawSurvey(g, w, h, f, fieldImg, false)} style={{ filter: 'blur(1.2px) brightness(0.55)' }} />
        <Monitor p={A_RIGHT} w={300} h={270} f={f} draw={(g, w, h) => drawSurvey(g, w, h, f, fieldImg, true)} style={{ filter: 'blur(1.2px) brightness(0.55)' }} />
        {/* B's top bezel label strip, lit white by the photograph's screen: back to the bezel's black */}
        <div style={{ position: 'absolute', left: 1480, top: 1036, width: 200, height: 26, background: '#07080b', filter: 'blur(4px)', opacity: 0.75 }} />
        {/* the room drops round the monitor under the overlays' type (the monitor itself stays lit) */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160, background: '#000', opacity: roomDip }} />
        {/* subject separation: the room falls away from the one screen */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160,
          background: `radial-gradient(ellipse 1300px 900px at ${CR2_BC[0]}px ${CR2_BC[1]}px, rgba(0,0,0,0) 35%, rgba(0,0,0,0.45) 100%)` }} />
        <Monitor p={B_SCREEN} w={LW} h={LH} f={f} draw={(g, w, h) => drawScreen(g, w, h, f, rowsOn, deskImg, fieldImg, neocp)} style={{ filter: screenLook }} />
        {/* its light on the desk top below it */}
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: 'brightness(3) contrast(1.1) saturate(0.4)', mixBlendMode: 'screen', opacity: 0.5 * flick,
          WebkitMaskImage: DESK_MASK_BG, maskImage: DESK_MASK_BG }} />
      </Plate>
      {/* the desk and keyboards in front, and B's light on them */}
      <Plate s={s} ox={CR2_O[0]} oy={CR2_O[1]}>
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: `${plateGrade} brightness(${(1 - roomDip).toFixed(3)})`, WebkitMaskImage: fgMask, maskImage: fgMask }} />
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: 'brightness(3) contrast(1.1) saturate(0.4)', mixBlendMode: 'screen', opacity: (0.6 - 0.3 * roomDip) * flick,
          WebkitMaskImage: DESK_MASK_FG, maskImage: DESK_MASK_FG }} />
      </Plate>
      {/* a soft dip under the chapter title's type only while it is up */}
      {CH3 && CR2 && <AbsoluteFill style={{ opacity: interpolate(f, [cs - 2, cs + 6, chEnd - 12, chEnd], [0, 1, 1, 0], clamp),
        background: 'radial-gradient(ellipse 640px 220px at 960px 540px, rgba(0,0,0,0.26) 0%, rgba(0,0,0,0.12) 60%, rgba(0,0,0,0) 100%)' }} />}
      <AbsoluteFill style={{ background: vignette(0.4) }} />
      {neocp && <FollowUps f={f} />}
      {/* round 33: the real room says so (it ran as an uncredited DRAMATIZATION) */}
      {neocp && <TagC kind="DRAMATIZATION · A REAL CONTROL ROOM (ESO, PARANAL) STANDS IN · SCREENS REPLACED" credit="E. FACON / ESO · CC BY 4.0" />}
    </AbsoluteFill>
  );
};
/** Round 29d: the follow-up requests, as type beside the monitor: observatories west of the discovery, still in darkness. */
const FollowUps: React.FC<{ f: number }> = ({ f }) => {
  const sites = ['ANTALYA', 'CRETE', 'CALAR ALTO', 'LA PALMA'];
  const head = interpolate(f, [52, 62], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', left: 1260, top: 330, fontFamily: '"IBM Plex Mono", monospace', color: '#eef2f7', textShadow: '0 2px 10px #000' }}>
      <div style={{ opacity: head, fontSize: 30, fontWeight: 600, letterSpacing: 3, color: '#ffb24a' }}>FOLLOW-UP REQUESTED</div>
      <div style={{ opacity: head, fontSize: 22, letterSpacing: 2, color: '#b9c4d2', marginBottom: 16 }}>TELESCOPES STILL IN THE DARK</div>
      {sites.map((o, i) => { const a = interpolate(f, [64 + i * 12, 72 + i * 12], [0, 1], clamp);
        return <div key={o} style={{ opacity: a, transform: `translateX(${(1 - a) * 18}px)`, fontSize: 38, fontWeight: 600, lineHeight: '56px' }}><span style={{ color: '#ffb24a' }}>→ </span>{o}</div>; })}
    </div>
  );
};

// ------------------------------------------------------------------ 28: the desk in the morning, minutes to impact
const WATCH_FROM = TL.SHOTS.find((s) => s.id === 'observerWatch')?.from ?? 0;
export const ShotDeskDay: React.FC<{ dur: number; close?: boolean }> = ({ dur, close = false }) => {
  const f = useCurrentFrame(); const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const m = countdownAt(TL.CLOCK, WATCH_FROM + f) ?? 10;
  const pulse = 0.5 + 0.5 * Math.sin(f * 0.25);
  const countdown = (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = '#070b10'; g.fillRect(0, 0, w, h);
    g.font = '500 34px "IBM Plex Mono"'; g.fillStyle = '#ff8a70'; g.fillText('IMPACT · CITY', 40, 64);
    g.font = '600 300px Oswald'; g.fillStyle = '#ffd9cc'; g.fillText(String(m).padStart(2, '0'), 36, 380);
    g.font = '500 40px "IBM Plex Mono"'; g.fillStyle = '#c9b7b0'; g.fillText('MIN', 330, 380);
    g.font = '500 32px "IBM Plex Mono"'; g.fillStyle = '#7f93ad'; g.fillText('PROB  1.00', 600, 200); g.fillText('ALT   8 KM', 600, 250); g.fillText('SIZE  60 M', 600, 300);
    g.fillStyle = '#2a1512'; g.fillRect(40, 470, w - 80, 26); g.fillStyle = `rgba(255,90,60,${0.75 + 0.25 * pulse})`; g.fillRect(40, 470, (w - 80) * (1 - m / 10), 26);
  };
  const alert = (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = '#1a0605'; g.fillRect(0, 0, w, h);
    g.fillStyle = `rgba(200,30,20,${0.55 + 0.25 * pulse})`; g.fillRect(0, 0, w, h * 0.22);
    g.font = '600 64px Oswald'; g.fillStyle = '#fff1ea'; g.fillText('IMPACT WARNING', 40, h * 0.15);
    g.fillStyle = '#5a1a14'; for (let i = 0; i < 7; i++) g.fillRect(40, h * 0.3 + i * 70, w * (0.4 + 0.5 * ((i * 37) % 10) / 10), 30);
  };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* round 30 (close): on the countdown screen itself (the wide's empty chair read as "nobody there" under "the person who found it": 5) */}
      <Plate s={close ? 2.15 + 0.4 * t : 1 + 0.09 * t} ox={close ? 2849 : 2350} oy={close ? 505 : 720}>
        <Img src={staticFile('assets/archive/use/cr_desk_day.jpg')} style={{ position: 'absolute', width: 3840, height: 2160 }} />
        <Monitor p={DESK.L} w={1000} h={620} f={f} draw={(g, w, h) => drawCorridor(g, w, h, f + 200)}
          style={{ filter: 'brightness(1.05) contrast(0.92)' }} />
        <Monitor p={DESK.R} w={1000} h={620} f={f} draw={countdown} style={{ filter: 'contrast(0.94)' }} />
        {/* the big monitor right by the lens is out of focus: so is what it shows */}
        <Monitor p={DESK.BIG} w={1300} h={820} f={f} draw={alert} style={{ filter: 'blur(14px) brightness(1.1)', opacity: 0.94 }} />
        {/* daylight on the glass: the window's sheen over every screen */}
        {[DESK.L, DESK.R].map((p, i) => (
          <div key={i} style={{ position: 'absolute', left: 0, top: 0, width: 100, height: 100, transformOrigin: '0 0', transform: quad(100, 100, p),
            background: 'linear-gradient(160deg, rgba(220,230,255,0.16) 0%, rgba(220,230,255,0.04) 45%, rgba(220,230,255,0.1) 100%)' }} />
        ))}
      </Plate>
      <Finish />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 38: today, the real room
export const ShotRoomToday: React.FC<{ dur: number }> = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    {/* playbook review: the pan's last third reached two operators whose faces read in profile; it now plays at half speed
        (the shot ends mid-room) and is cropped in from the left, so nobody's face comes into the frame */}
    <OffthreadVideo src={staticFile('assets/archive/use/cr_room.mp4')} muted playbackRate={0.5}
      style={{ position: 'absolute', width: '100%', height: '100%', transform: 'scale(1.2)', transformOrigin: '0% 52%' }} />
    <Finish />
    <Tag kind="REAL PHOTO · THE VLT CONTROL ROOM, PARANAL" credit="ESO · CC BY 4.0" />
  </AbsoluteFill>
);
