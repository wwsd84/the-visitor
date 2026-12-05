import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { drawCorridor, drawList } from './ControlRoom';
import { Finish, Tag } from './Archive';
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
/** Monitor B's lit screen, inside its bezel (round 13: measured from the plate's own white screen; CONSOLE.B, from the
 * corner detector, took in the bezel and the label strip above the panel, so the list ran over the frame). */
const B_SCREEN: Q = [[1272, 1061], [1771, 1059], [1769, 1453], [1272, 1464]]; // (a few px past the white, so none of it rims the list)
/** The candidate list as this monitor shows it (round 13): an LCD seen across a dark room, not a UI card. Raised blacks,
 * soft desaturated colour, the panel's falloff toward its edges, a fine pixel/scanline texture and sensor noise. */
const LW = 860, LH = 688;
let NOISE: HTMLCanvasElement | null = null;
const noiseTile = () => {
  if (NOISE) return NOISE;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); if (!g) return c;
  const im = g.createImageData(256, 256); let sd = 9;
  for (let i = 0; i < im.data.length; i += 4) { sd = (sd * 1664525 + 1013904223) >>> 0; const v = sd >>> 24; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); NOISE = c; return c;
};
const drawListBig = (g: CanvasRenderingContext2D, w: number, h: number, f: number, rowsOn: number) => {
  // round 20: three rows, type twice the size (the header about 13 px and the rows about 16 px tall at 540p), every row
  // at full brightness, only the NEO? row highlighted; no clock in the header
  g.fillStyle = '#071020'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1a2f52'; g.fillRect(0, 0, w, 150);
  g.font = '700 96px "IBM Plex Mono"'; g.fillStyle = '#eaf2fd'; g.fillText('CANDIDATES', 40, 108);
  const rows: [string, string][] = [['P21kQ9c', 'belt'], ['P21kR1x', 'NEO?'], ['P21kR3b', 'known']];
  rows.forEach(([id, kind], i) => {
    const on = Math.min(1, Math.max(0, rowsOn * 3 - i)); if (on <= 0) return;
    const hot = i === 1; const y = 300 + i * 170;
    g.globalAlpha = on;
    if (hot) { g.fillStyle = `rgba(255,178,66,${0.95 + 0.05 * Math.sin(f * 0.35)})`; g.fillRect(12, y - 122, w - 24, 160); }
    g.font = '700 100px "IBM Plex Mono"'; g.fillStyle = hot ? '#1a0d00' : '#f2f7ff'; g.fillText(id, 40, y);
    g.font = '700 100px "IBM Plex Mono"'; g.fillStyle = hot ? '#1a0d00' : '#d6e2f2'; g.fillText(kind, 500, y);
    g.globalAlpha = 1;
  });
  const n = noiseTile(); g.globalAlpha = 0.06; g.globalCompositeOperation = 'overlay';
  const ox = (f * 97) % 256, oy = (f * 61) % 256;
  for (let y = -oy; y < h; y += 256) for (let x = -ox; x < w; x += 256) g.drawImage(n, x, y);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
};
/** The list as the glass shows it (round 14): the panel's image bowed slightly (rows and columns pulled in toward the
 * corners, in two separable passes), a soft glow off the bright type, and the room's own reflections on the glass: the
 * ceiling lights, a diagonal sheen. */
let BUF: HTMLCanvasElement[] = [];
const buf = (i: number, w: number, h: number) => {
  if (!BUF[i]) BUF[i] = document.createElement('canvas');
  if (BUF[i].width !== w || BUF[i].height !== h) { BUF[i].width = w; BUF[i].height = h; }
  return BUF[i];
};
const drawScreen = (g: CanvasRenderingContext2D, w: number, h: number, f: number, rowsOn: number, on: number, desk: HTMLImageElement | null) => {
  const a = buf(0, w, h), b = buf(1, w, h), c = buf(2, w, h); const ga = a.getContext('2d'), gb = b.getContext('2d'), gc = c.getContext('2d'); if (!ga || !gb || !gc) return;
  // round 17: the monitor's own desktop, from the photograph (the real software that was on it), turned right down as
  // a screen in a dark room: under the title the screen is this, not a blank slab
  const wp = ga.createLinearGradient(0, 0, w, h); wp.addColorStop(0, '#0f1a2c'); wp.addColorStop(1, '#070b14');
  ga.fillStyle = wp; ga.fillRect(0, 0, w, h);
  if (desk) {
    // the acquisition software that was on this monitor in the photograph, as a window on a dark desktop
    const [x0, y0] = B_SCREEN[0], x1 = B_SCREEN[1][0], y1 = B_SCREEN[3][1];
    ga.fillStyle = 'rgba(0,0,0,0.6)'; ga.fillRect(w * 0.1, h * 0.12, w * 0.56, h * 0.52);
    ga.filter = 'brightness(0.42) saturate(0.6) contrast(1.15)'; ga.drawImage(desk, x0, y0, x1 - x0, y1 - y0, w * 0.08, h * 0.09, w * 0.56, h * 0.52); ga.filter = 'none';
    ga.fillStyle = 'rgba(60,80,120,0.9)'; ga.fillRect(w * 0.08, h * 0.09, w * 0.56, h * 0.035);
  }
  // the taskbar and a few desktop icons
  ga.fillStyle = '#141c2a'; ga.fillRect(0, h * 0.94, w, h * 0.06);
  for (let i = 0; i < 6; i++) { ga.fillStyle = i === 2 ? '#3c4f70' : '#26324a'; ga.fillRect(w * 0.02 + i * w * 0.055, h * 0.952, w * 0.04, h * 0.036); }
  ga.font = '500 22px "IBM Plex Mono"'; ga.fillStyle = '#6b7c96'; ga.fillText('04:52', w * 0.9, h * 0.982);
  for (let i = 0; i < 4; i++) { ga.fillStyle = '#22304a'; ga.fillRect(w * 0.88, h * (0.08 + i * 0.15), w * 0.07, h * 0.09); }
  // the list opens as a window on that desktop (the desktop's edge and its taskbar still round it)
  if (on > 0) {
    gc.clearRect(0, 0, w, h); drawListBig(gc, w, h, f, rowsOn);
    const e = on * on * (3 - 2 * on), ww = w * (0.86 + 0.14 * e), wh = h * (0.8 + 0.2 * e), wx = (w - ww) / 2, wy = (h - wh) / 2 * (1 - 0.3 * (1 - e));
    ga.globalAlpha = 0.6 * on; ga.fillStyle = '#000'; ga.filter = 'blur(10px)'; ga.fillRect(wx + 6, wy + 10, ww, wh); ga.filter = 'none';
    ga.globalAlpha = on; ga.drawImage(c, wx, wy, ww, wh); ga.globalAlpha = 1;
  }
  // the panel seen from off-axis and from below: a little dimmer toward its far edge and its top
  const va = ga.createLinearGradient(0, 0, w, 0); va.addColorStop(0, 'rgba(0,0,0,0)'); va.addColorStop(1, 'rgba(0,0,0,0.22)');
  ga.fillStyle = va; ga.fillRect(0, 0, w, h);
  const vb = ga.createLinearGradient(0, 0, 0, h); vb.addColorStop(0, 'rgba(0,0,0,0.14)'); vb.addColorStop(0.4, 'rgba(0,0,0,0)');
  ga.fillStyle = vb; ga.fillRect(0, 0, w, h);
  const K = 0.07;
  gb.fillStyle = '#05070a'; gb.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) { const v = (2 * y) / h - 1, sx = 1 - K * v * v; gb.drawImage(a, 0, y, w, 1, (w * (1 - sx)) / 2, y, w * sx, 1); }
  g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x++) { const u = (2 * x) / w - 1, sy = 1 - K * u * u; g.drawImage(b, x, 0, 1, h, x, (h * (1 - sy)) / 2, 1, h * sy); }
  // round 16: the panel's line structure on the warped image (it bows with it), modulating the bright type and the bar
  // hardest, and the bezel's shadow on the panel's edge, so the image sits inside the glass, not on it
  g.save(); g.globalCompositeOperation = 'multiply';
  for (let y = 0; y < h; y += 4) { const v = (2 * y) / h - 1; g.fillStyle = `rgba(206,206,214,${0.8 - 0.1 * v * v})`; g.fillRect(0, y, w, 1.5); }
  // the panel's sub-pixel stripes, faint
  for (let x = 0; x < w; x += 3) { g.fillStyle = 'rgba(255,215,215,1)'; g.fillRect(x, 0, 1, h); g.fillStyle = 'rgba(215,255,215,1)'; g.fillRect(x + 1, 0, 1, h); g.fillStyle = 'rgba(215,220,255,1)'; g.fillRect(x + 2, 0, 1, h); }
  g.globalCompositeOperation = 'source-over';
  for (const [x0, y0, x1, y1, ww, hh] of [[0, 0, 0, 22, w, 22], [0, h, 0, h - 22, w, -22], [0, 0, 22, 0, 22, h], [w, 0, w - 22, 0, -22, h]] as const) {
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(2,3,5,0.85)'); gr.addColorStop(1, 'rgba(2,3,5,0)');
    g.fillStyle = gr; g.fillRect(x0, y0, ww, hh);
  }
  g.restore();
  // the glow off the bright type and the amber bar (only what is bright blooms)
  // round 20: no glow laid over the panel (it read as a flat, even halo); the panel's own unevenness instead: brightest a
  // little above centre, falling off into the corners like a real backlight
  // the tube's bulge: darker into the corners
  { const v = g.createRadialGradient(w * 0.5, h * 0.5, h * 0.35, w * 0.5, h * 0.5, w * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.62)'); g.fillStyle = v; g.fillRect(0, 0, w, h); }
  { const bl = g.createLinearGradient(0, 0, w * 0.3, h); bl.addColorStop(0, 'rgba(0,0,0,0.16)'); bl.addColorStop(0.5, 'rgba(0,0,0,0)'); g.fillStyle = bl; g.fillRect(0, 0, w, h); }
  // the room in the glass: the desk and the keyboards below, mirrored, faint and soft
  if (desk) { g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.17; g.filter = 'blur(4px) brightness(1.5) saturate(0.4)'; g.translate(0, h); g.scale(1, -1); g.drawImage(desk, 900, 1500, 1300, 660, -40, 0, w + 80, h * 0.55); g.restore(); }
  // reflections on the glass: two ceiling lights and a soft diagonal sheen, as on the screens round it
  g.save(); g.globalCompositeOperation = 'screen';
  for (const [x, y, r, al] of [[0.22, 0.12, 0.09, 0.16], [0.71, 0.07, 0.06, 0.12]] as const) {
    const gr = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r); gr.addColorStop(0, `rgba(220,226,235,${al})`); gr.addColorStop(1, 'rgba(220,226,235,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  const sh = g.createLinearGradient(0, 0, w, h); sh.addColorStop(0, 'rgba(255,255,255,0.1)'); sh.addColorStop(0.18, 'rgba(255,255,255,0.0)'); sh.addColorStop(0.52, 'rgba(255,255,255,0)'); sh.addColorStop(0.57, 'rgba(255,255,255,0.07)'); sh.addColorStop(0.62, 'rgba(255,255,255,0)');
  // round 20: the glass catches the room: one broad, soft sheen across the top corner (not a streak)
  { const gs = g.createLinearGradient(0, 0, w * 0.55, h * 0.6); gs.addColorStop(0, 'rgba(200,210,230,0.09)'); gs.addColorStop(0.45, 'rgba(200,210,230,0.03)'); gs.addColorStop(1, 'rgba(200,210,230,0)'); g.fillStyle = gs; g.fillRect(0, 0, w, h); }
  void sh; g.restore();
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
/** Where monitor B's light falls in front of it (round 17): its stand and the desk top under it; then (on the nearer
 * desk layer) the keyboard and the desk's front edge. */
const DESK_MASK_BG = 'radial-gradient(ellipse 520px 200px at 1520px 1540px, #000 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%)';
const DESK_MASK_FG = 'radial-gradient(ellipse 720px 260px at 1420px 1720px, #000 0%, rgba(0,0,0,0.5) 50%, rgba(0,0,0,0) 100%)';
const MID_MASK = 'radial-gradient(ellipse 1000px 520px at 2050px 1620px, #000 0%, rgba(0,0,0,0.6) 50%, rgba(0,0,0,0) 100%), radial-gradient(ellipse 420px 460px at 2300px 1120px, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 100%)';
export const ShotConsoleNight: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  // the chapter title sits over the middle of the frame: the list comes up on its monitor once the title has gone
  const chEnd = CH3 && CR2 ? CH3.to - CR2.from : 0;
  // round 15: the screen stays dark until the chapter title has fully gone (they read as one mess on the same monitor)
  const listOn = interpolate(f, [chEnd - 2, chEnd + 9], [0, 1], clamp); // round 19b: a slower switch-on, overlapping the card's fade
  const rowsOn = interpolate(f, [chEnd + 3, chEnd + 12], [0, 1], clamp); // round 19: the NEO? row is up for ~40 frames
  // round 14: one continuous push from the first frame (under the -6:00 and the title) in to the one screen that matters
  // round 16: a deliberate push, not a drift: it starts slowly under the title, then commits to the screen
  const pu = interpolate(f, [0, dur - 2], [0, 1], clamp);
  // round 19: one slow, even push (an S-curve was fastest exactly where the card hands over to the list, and read as a
  // reframe there): a gentle start, then constant speed to the last frame
  const PE = 0.15, s = 1 + (CR2_S - 1) * (pu < PE ? (pu * pu) / (2 * PE) : pu - PE / 2) / (1 - PE / 2);
  // parallax: the desk is nearer the camera than the screens, so it grows a little faster as the camera moves in
  const sFg = s * (1 + 0.04 * (s - 1));
  const flick = 1 + 0.02 * Math.sin(f * 1.3) * Math.sin(f * 0.37);
  const q = B_SCREEN; const cx = (q[2][0] + q[3][0]) / 2, cy = (q[2][1] + q[3][1]) / 2, wq = Math.abs(q[2][0] - q[3][0]);
  const screenLook = `blur(1.1px) contrast(0.92) saturate(0.85) brightness(${(1.06 * flick).toFixed(3)})`; // round 19: the photograph's softness
  // the grade: true blacks (the photograph's lifted, noisy darks pulled down to black), the screens left hot
  const plateGrade = 'url(#cr2-levels) saturate(0.9)';
  const fgMask = `linear-gradient(180deg, rgba(0,0,0,0) ${FG_TOP - 60}px, #000 ${FG_TOP + 40}px)`;
  const plate = staticFile('assets/archive/use/cr_console_night.jpg');
  const cs = CH3 && CR2 ? CH3.from - CR2.from : 1e9;
  const cardBlur = interpolate(f, [cs - 4, cs + 8, chEnd - 14, chEnd + 4], [0, 4, 4, 0], clamp);
  const deskImg = useImgEl(plate);
  const fieldImg = useImgEl(staticFile('assets/archive/use/field_a.jpg'));
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <filter id="cr2-levels" colorInterpolationFilters="sRGB">
          {/* round 15: an unsharp mask at the photograph's own resolution (it is shown downscaled, so it stays crisp
              through the push), then black point and gamma: deep blacks, but the room's mid-tones kept */}
          <feGaussianBlur in="SourceGraphic" stdDeviation={2.6} result="bl" />
          <feComposite in="SourceGraphic" in2="bl" operator="arithmetic" k1={0} k2={2.5} k3={-1.5} k4={0} result="sh" />
          <feComponentTransfer in="sh">
            <feFuncR type="gamma" amplitude={1.1} exponent={0.84} offset={-0.032} />
            <feFuncG type="gamma" amplitude={1.1} exponent={0.84} offset={-0.032} />
            <feFuncB type="gamma" amplitude={1.13} exponent={0.8} offset={-0.028} />
          </feComponentTransfer>
        </filter>
      </svg>
      {/* round 20: the room drops out of focus behind the chapter title (a dip under the type), and back for the list */}
      <div style={{ position: 'absolute', inset: 0, filter: cardBlur > 0.05 ? `blur(${cardBlur.toFixed(2)}px)` : undefined }}>
      <Plate s={s} ox={CR2_O[0]} oy={CR2_O[1]}>
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: plateGrade }} />
        {/* the practicals: the screens left in the room bloom a little into the dark (only what is bright survives) */}
        <BloomPlate src={plate} />
        {/* the screens light the room: a cool wash from the wall of monitors falling across the shelves and the desk, and a
            rim along the desk's edge and the monitor stands (so the room reads as lit by its screens, not underexposed) */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160, mixBlendMode: 'screen', opacity: 0.3,
          background: 'radial-gradient(ellipse 1500px 520px at 1700px 1560px, rgba(96,128,180,0.42), rgba(60,84,130,0.12) 60%, rgba(0,0,0,0) 100%), radial-gradient(ellipse 1300px 700px at 2400px 420px, rgba(80,110,165,0.3), rgba(0,0,0,0) 80%)' }} />
        {/* round 18: B's bezel. In the photograph it is lit silver by a white screen; with our dark list on it, it falls
            back to the dark of the room (it read as an outline-shaped halo round the screen) */}
        <svg width={3840} height={2160} style={{ position: 'absolute', left: 0, top: 0, opacity: 0.55 + 0.45 * listOn }}>
          <defs><filter id="cr2-bez"><feGaussianBlur stdDeviation={7} /></filter></defs>
          <path fillRule="evenodd" filter="url(#cr2-bez)" fill="rgb(3,4,7)"
            d={`M1236,1026 L1806,1024 L1806,1500 L1236,1504 Z M${B_SCREEN.map(([x, y]) => `${x},${y}`).join(' L')} Z`} />
        </svg>
        {/* round 19: the photograph's own lens bloom round B's white screen (on the wall above and to its right) goes too */}
        <svg width={3840} height={2160} style={{ position: 'absolute', left: 0, top: 0, opacity: 0.3 + 0.38 * listOn }}>
          <defs><filter id="cr2-halo" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={70} /></filter></defs>
          <path fillRule="evenodd" filter="url(#cr2-halo)" fill="rgb(3,4,7)" d="M1200,930 L1900,930 L1900,1500 L1200,1500 Z M1262,1050 L1782,1050 L1782,1470 L1262,1470 Z" />
        </svg>
        {/* round 17: no bloom outside the bezel; the screen's glow stays inside its glass */}
        <Monitor p={q} w={LW} h={LH} f={f} draw={(g, w, h) => drawScreen(g, w, h, f, rowsOn, listOn, deskImg)} style={{ filter: screenLook }} />
        <Monitor p={A_LEFT} w={300} h={280} f={f} draw={(g, w, h) => drawSurvey(g, w, h, f, fieldImg, false)} style={{ filter: 'blur(1.2px) brightness(0.95)' }} />
        <Monitor p={A_RIGHT} w={300} h={270} f={f} draw={(g, w, h) => drawSurvey(g, w, h, f, fieldImg, true)} style={{ filter: 'blur(1.2px) brightness(0.95)' }} />
        {/* the neighbouring screen is turned down a little as the list comes up: it stays lit, but B is the brightest */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: 100, height: 100, transformOrigin: '0 0', transform: quad(100, 100, CONSOLE.A), background: '#05070a', opacity: 0.62 * listOn }} />
        {/* its light on the monitor's stand and the desk under it: the photograph's own surfaces, lifted, cool */}
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: 'brightness(3.2) contrast(1.1) saturate(0.4)', mixBlendMode: 'screen', opacity: (0.42 + 0.18 * listOn) * flick,
          WebkitMaskImage: DESK_MASK_BG, maskImage: DESK_MASK_BG }} />
        {/* round 16: the middle of the room given shape. The photograph's own shadows lifted where the screens' light
            falls (the desk's front edge, the phone, the papers, the shelf between the monitor banks), cool, as spill */}
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: 'brightness(2.6) contrast(1.15) saturate(0.45) blur(1px)', mixBlendMode: 'screen', opacity: 0.3,
          WebkitMaskImage: MID_MASK, maskImage: MID_MASK }} />
        {/* the air between the camera and the screens: a faint haze, lit by them, thicker low, drifting */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160, mixBlendMode: 'screen', opacity: 0.5 * flick,
          background: `radial-gradient(ellipse 1100px 520px at ${1600 + 60 * Math.sin(f * 0.02)}px 1500px, rgba(110,135,175,0.16), rgba(0,0,0,0) 100%), radial-gradient(ellipse 900px 420px at ${2650 - 50 * Math.sin(f * 0.017)}px 1450px, rgba(120,130,160,0.12), rgba(0,0,0,0) 100%), linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(70,88,120,0.08) 75%, rgba(0,0,0,0) 100%)` }} />
        {/* subject separation: the room falls away from the one screen as the camera closes in */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160,
          background: `radial-gradient(ellipse 900px 640px at ${CR2_BC[0]}px ${CR2_BC[1]}px, rgba(0,0,0,0) 40%, rgba(0,0,0,${(0.38 * ease(pu)).toFixed(3)}) 100%)` }} />
      </Plate>
      {/* the desk and keyboards, nearer the camera: the same photograph, moving slightly faster */}
      <Plate s={sFg} ox={CR2_O[0]} oy={CR2_O[1]}>
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160,
          filter: `${plateGrade} blur(${(0.3 + 0.5 * (s - 1)).toFixed(2)}px)`, WebkitMaskImage: fgMask, maskImage: fgMask }} />
        <Img src={plate} style={{ position: 'absolute', width: 3840, height: 2160, filter: `brightness(3.2) contrast(1.1) saturate(0.4) blur(${(0.3 + 0.5 * (s - 1)).toFixed(2)}px)`, mixBlendMode: 'screen', opacity: (0.48 + 0.27 * listOn) * flick,
          WebkitMaskImage: DESK_MASK_FG, maskImage: DESK_MASK_FG }} />
      </Plate>
      </div>
      {/* round 16: the room's own shadow over the top-left corner (the shelf and the old monitor up there drop away), so
          the corner countdown reads over dark, not over a lit screen: about -1.5 stops at its centre, feathered wide */}
      {/* round 18: the room drops into shadow behind the −6:00 slam (its UNTIL IMPACT sat over the upper monitors) and
          behind the chapter title (it floats over the middle of the frame, not over a screen) */}
      <AbsoluteFill style={{ opacity: interpolate(f, [0, 3, 34, 46], [0, 1, 1, 0], clamp),
        background: 'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.72) 30%, rgba(0,0,0,0.72) 52%, rgba(0,0,0,0.5) 75%, rgba(0,0,0,0.42) 100%)' }} />
      {CH3 && CR2 && <AbsoluteFill style={{ opacity: interpolate(f, [CH3.from - CR2.from - 4, CH3.from - CR2.from + 8, chEnd - 18, chEnd + 8], [0, 1, 1, 0], clamp),
        background: 'radial-gradient(ellipse 820px 320px at 960px 540px, rgba(0,0,0,0.74) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0.26) 100%)' }} />}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 620px 360px at 320px 130px, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.5) 40%, rgba(0,0,0,0.18) 75%, rgba(0,0,0,0) 100%)' }} />
      <AbsoluteFill style={{ background: vignette(0.4) }} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 28: the desk in the morning, minutes to impact
const WATCH_FROM = TL.SHOTS.find((s) => s.id === 'observerWatch')?.from ?? 0;
export const ShotDeskDay: React.FC<{ dur: number }> = ({ dur }) => {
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
      <Plate s={1 + 0.09 * t} ox={2350} oy={720}>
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
    <OffthreadVideo src={staticFile('assets/archive/use/cr_room.mp4')} muted style={{ position: 'absolute', width: '100%', height: '100%' }} />
    <Finish />
    <Tag kind="REAL PHOTO · THE VLT CONTROL ROOM, PARANAL" credit="ESO · CC BY 4.0" />
  </AbsoluteFill>
);
