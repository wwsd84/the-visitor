import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { drawCorridor, drawList } from './ControlRoom';
import { Finish, Tag } from './Archive';
import { countdownAt } from '../ui/DocOverlay';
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
/** The candidate list as this monitor shows it (round 12): drawn at twice the monitor's plate size so it stays sharp
 * when the camera closes in; a lit LCD (bright type on a dark-blue field, the selected row in amber), faint scanlines,
 * a blinking cursor under the list. */
const LW = 860, LH = 712;
const drawListBig = (g: CanvasRenderingContext2D, w: number, h: number, f: number, rowsOn: number) => {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0e1a2c'); bg.addColorStop(1, '#0a1322');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1c3150'; g.fillRect(0, 0, w, 92);
  g.font = '600 50px "IBM Plex Mono"'; g.fillStyle = '#d6e4f5'; g.fillText('CANDIDATES', 34, 64);
  g.font = '500 38px "IBM Plex Mono"'; g.fillStyle = '#8fb0d4'; g.fillText('04:52', w - 150, 62);
  const rows: [string, string][] = [['P21kQ9c', 'main belt'], ['P21kR02', 'main belt'], ['P21kR1x', 'NEO?'], ['P21kR3b', 'known']];
  rows.forEach(([id, kind], i) => {
    const on = Math.min(1, Math.max(0, rowsOn * 4 - i)); if (on <= 0) return;
    const hot = i === 2; const y = 192 + i * 112;
    g.globalAlpha = on;
    if (hot) { g.fillStyle = `rgba(255,172,58,${0.88 + 0.12 * Math.sin(f * 0.35)})`; g.fillRect(16, y - 70, w - 32, 96); }
    g.font = '600 60px "IBM Plex Mono"'; g.fillStyle = hot ? '#1a0f02' : '#c3d3e6'; g.fillText(id, 40, y);
    g.font = hot ? '700 60px "IBM Plex Mono"' : '500 56px "IBM Plex Mono"'; g.fillStyle = hot ? '#1a0f02' : '#7f97b3'; g.fillText(kind, 420, y);
    g.globalAlpha = 1;
  });
  // the prompt under the list, its cursor blinking
  if (rowsOn >= 1) { g.font = '500 52px "IBM Plex Mono"'; g.fillStyle = '#9fc2e8'; g.fillText('>', 40, 650); if (Math.floor(f / 12) % 2 === 0) { g.fillStyle = '#cfe2f7'; g.fillRect(84, 610, 30, 52); } }
  g.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
};
const CR2 = TL.SHOTS.find((s) => s.id === 'controlRoom2');
const CH3 = TL.CARDS.find((c) => c.type === 'chapter' && CR2 && c.from >= CR2.from && c.from < CR2.from + CR2.dur);
// the camera closes in on monitor B: scaling about this plate point lands B's centre in the middle of the frame at s = 3
const CR2_S = 3.0, CR2_BC = [(CONSOLE.B[0][0] + CONSOLE.B[2][0]) / 2, (CONSOLE.B[0][1] + CONSOLE.B[2][1]) / 2];
const CR2_O = [(CR2_S * CR2_BC[0] - 1920) / (CR2_S - 1), (CR2_S * CR2_BC[1] - 1080) / (CR2_S - 1)];
export const ShotConsoleNight: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  // the chapter title sits over the middle of the frame: the list comes up on its monitor once the title has gone
  const chEnd = CH3 && CR2 ? CH3.to - CR2.from : 0;
  const listOn = interpolate(f, [chEnd - 8, chEnd + 4], [0, 1], clamp);
  const rowsOn = interpolate(f, [chEnd, chEnd + 18], [0, 1], clamp);
  // a slow drift under the title, then the push in to the one screen that matters
  const s = f < chEnd - 10 ? 1 + 0.5 * ease(interpolate(f, [0, chEnd - 10], [0, 1], clamp)) : 1.5 + (CR2_S - 1.5) * (1 - Math.pow(1 - interpolate(f, [chEnd - 10, dur - 4], [0, 1], clamp), 2.2));
  const flick = 1 + 0.025 * Math.sin(f * 1.3) * Math.sin(f * 0.37);
  const q = CONSOLE.B; const cx = (q[2][0] + q[3][0]) / 2, cy = (q[2][1] + q[3][1]) / 2, wq = Math.abs(q[2][0] - q[3][0]);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Plate s={s} ox={CR2_O[0]} oy={CR2_O[1]}>
        {/* the room stays dark: the photograph's other screens pulled down, the one that matters lifted on top */}
        <Img src={staticFile('assets/archive/use/cr_console_night.jpg')} style={{ position: 'absolute', width: 3840, height: 2160, filter: `brightness(${0.8 - 0.18 * listOn}) contrast(1.05) saturate(0.9)` }} />
        <div style={{ position: 'absolute', left: 0, top: 0, width: 3840, height: 2160,
          background: `radial-gradient(ellipse 900px 760px at ${CR2_BC[0]}px ${CR2_BC[1] + 120}px, rgba(0,0,0,0) 0%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,${0.35 + 0.25 * listOn}) 100%)` }} />
        <Monitor p={q} w={LW} h={LH} f={f} draw={(g, w, h) => { drawListBig(g, w, h, f, rowsOn); if (listOn < 1) { g.fillStyle = `rgba(4,6,10,${1 - listOn})`; g.fillRect(0, 0, w, h); } }}
          style={{ filter: `brightness(${1.05 * flick}) blur(0.6px)` }} />
        {/* bloom: the lit panel bleeds a little light past its own edges */}
        <Monitor p={q} w={LW} h={LH} f={f} draw={(g, w, h) => { drawListBig(g, w, h, f, rowsOn); }}
          style={{ filter: 'blur(16px) brightness(1.3)', mixBlendMode: 'screen', opacity: 0.55 * listOn }} />
        {/* the glass: a faint reflection across the panel, as on the real ones */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: 100, height: 100, transformOrigin: '0 0', transform: quad(100, 100, q),
          background: 'linear-gradient(115deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0) 40%, rgba(255,255,255,0.03) 70%, rgba(255,255,255,0) 100%)' }} />
        {/* its light falls on the desk, the keyboard and the monitor stand in front of it */}
        <div style={{ position: 'absolute', left: cx - wq * 1.4, top: cy - wq * 0.1, width: wq * 2.8, height: wq * 1.3, mixBlendMode: 'screen', opacity: 0.6 * listOn * flick,
          background: 'radial-gradient(ellipse 50% 45% at 50% 18%, rgba(140,165,205,0.6), rgba(110,135,175,0.18) 55%, rgba(0,0,0,0) 100%)' }} />
        <div style={{ position: 'absolute', left: q[0][0] - 260, top: q[0][1] - 220, width: wq + 520, height: Math.abs(q[3][1] - q[0][1]) + 440, mixBlendMode: 'screen', opacity: 0.35 * listOn,
          background: 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(120,150,200,0.35), rgba(0,0,0,0) 70%)' }} />
      </Plate>
      <Finish />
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
