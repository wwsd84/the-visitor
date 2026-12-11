import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { MONO, OSW, vignette } from '../ui/DocOverlay';
import GLINTS from './room_glints.json';
import SHARDS from './room_shards.json';
import { CleanCtx } from './clean';

/**
 * 32, rebuilt (round 12): the same room as 29, seconds after the shock wave. "But the rooms behind them are empty."
 * The door's glass is gone. What is left of it is cut from the plate's own panes (scripts/r12_room_glass.py): teeth
 * still held by the frames, a shade darker than the open holes, each reflecting the room at its own tilt. The rest lies
 * on the floor, the pieces filled from a real photograph of a pane shattered in Chelyabinsk in 2013. The outside air,
 * thick with the dust the wave raised (as at the end of 31), shows through the holes and comes straight in: the
 * curtains whip into the room once and then billow, specks of dust drift through the light, the broken edges and the
 * pieces on the floor glint as the camera moves. A slow push toward the opening, then black.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const P = 'assets/ph/plates/';

// (round 16) shards still hanging in the holes, cracked off but held at one corner (pivots and sizes from
// scripts/r12_room_glass.py): each a sliver of glass that sways on its corner in the draft and turns a little, so it
// catches the light now and then. Returns the outline on screen and how much the face is turned to the light
const SUN2: [number, number] = [0.35, -0.94];
const shardGeo = (sd: number[], f: number, kick: number) => {
  const [px, py, L, w, a0, ph] = sd;
  const r = rng(Math.floor(ph * 1e6) + 7);
  // a broken piece, not an icicle: wide at the top where it tore from the glass, ragged sides of short straight runs
  // (each side split into a few segments with small kinks), a crooked point
  const W2 = Math.max(w, L * 0.45);
  const base: [number, number][] = [[-W2 * 0.5, -6], [W2 * (0.2 + 0.2 * r()), -6 - 3 * r()], [W2 * 0.5, -4], [W2 * (0.34 + 0.12 * r()), L * (0.32 + 0.1 * r())],
    [W2 * (0.06 + 0.12 * r()), L * (0.72 + 0.1 * r())], [W2 * 0.04 * (r() - 0.5), L], [-W2 * (0.1 + 0.1 * r()), L * (0.6 + 0.15 * r())],
    [-W2 * (0.36 + 0.1 * r()), L * (0.28 + 0.1 * r())]];
  const loc: [number, number][] = [];
  base.forEach(([x0, y0], j) => {
    const [x1, y1] = base[(j + 1) % base.length]; loc.push([x0, y0]);
    if (j < 2) return;                                                       // the top, hidden in the glass it hangs from
    const n = 2 + Math.floor(r() * 3), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) + 1e-6;
    for (let q = 1; q < n; q++) { const t = q / n + (r() - 0.5) * 0.15, j_ = (r() - 0.5) * Math.min(4, l * 0.08); loc.push([x0 + dx * t - dy / l * j_, y0 + dy * t + dx / l * j_]); }
  });
  const ang = a0 + 0.035 * Math.sin(f * (0.09 + ph * 0.05) + ph * 20) + 0.16 * kick * Math.sin(f * 0.55 + ph * 9);
  const turn = Math.sin(f * (0.05 + ph * 0.03) + ph * 13);                 // turning about its own hanging line
  const sx = 0.55 + 0.45 * Math.abs(Math.cos(0.9 * turn));
  const c = Math.cos(ang), sn = Math.sin(ang);
  const pts = loc.map(([x, y]) => [px + (x * sx) * c - y * sn, py + (x * sx) * sn + y * c] as [number, number]);
  const ctch = Math.pow(Math.max(0, Math.sin(f * (0.05 + ph * 0.03) + ph * 13 + 0.9)), 14);
  return { pts, ctch, ph };
};

const useImg = (file: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender(file));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = staticFile(file); }, [file, h]);
  return img;
};

// (r21) the light through the door: a beam from each pane, down-left across the room to the floor. Motes are lit
// only inside the beams
const BD: [number, number] = [-0.5, 0.87], BL = 900;
const BPANES: [number, number, number, number, number][] = [[1232, 99, 265, 597, 1], [972, 104, 231, 565, 0.85], [965, 680, 211, 230, 0.7], [1217, 710, 199, 226, 0.75]];
const beamPoly = ([x, y, w, h]: number[]): [number, number][] => [[x, y], [x + w, y], [x + w + BD[0] * BL, y + h + BD[1] * BL], [x + BD[0] * BL, y + h + BD[1] * BL]];
const BPOLYS = BPANES.map(beamPoly);
const inPoly = (poly: [number, number][], x: number, y: number) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const inShaft = (x: number, y: number) => BPOLYS.some((p) => inPoly(p, x, y));
const inBeam = (r: () => number): [number, number] => {   // a random point inside a beam (weighted to the big panes)
  const [x, y, w, h] = BPANES[r() < 0.6 ? Math.floor(r() * 2) : 2 + Math.floor(r() * 2)];
  const u = r(), t = 0.08 + 0.85 * r();
  return [x + u * w + t * BD[0] * BL, y + t * (h + BD[1] * BL) * (0.4 + 0.6 * r())];
};

// round 23: the same room as 29 (it opens on 29's framing exactly), minutes later, and the camera drifts down toward the
// floor. The light is dim and diffuse; through the holes in the bent frame, the dust storm itself (real footage: the
// haboob of shot 31, its wall body, slowed), churning. The left curtain is torn across and caked in plaster dust; the
// draft through the frame moves the torn flap; dust drifts in. On the floor among the glass lies a dropped phone, still
// lit with the alert from 26. Plates: scripts/r22_room_after_plate.py, scripts/r23_room_after_plate.py.
const MOTES32 = (() => { const r = rng(321); return Array.from({ length: 560 }, () => [-0.9 + 2.6 * r(), 0.1 + 2.4 * r(), 0.45 + 1.5 * r(), r(), r()]); })();
const C32 = { PW: 3200, PH: 1800, FOC: 1600 / Math.tan((50 * Math.PI) / 180), PITCH: (-10 * Math.PI) / 180, CAMH: 1.5 };
const PHONE: [number, number] = [1080, 998];   // where the phone lies (plate px)
export const ShotEmptyRoomR23: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const dustRef = useRef<HTMLCanvasElement>(null), trickRef = useRef<HTMLCanvasElement>(null), flrRef = useRef<HTMLCanvasElement>(null);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  const m3 = (n: string): React.CSSProperties => { const u = `url(${staticFile(P + n)})`; return { WebkitMaskImage: u, maskImage: u, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }; };
  const mask = m3('room_panes_3.png');
  const pulse = 0.8 + 0.22 * (0.6 * Math.sin(f * 0.05) + 0.4 * Math.sin(f * 0.13 + 1.3));
  // the camera: 29's framing (scale 1.1 about (1344, 0)), easing down and in toward the phone on the floor
  const u = ease(Math.min(1, f / (dur - 1)));
  const S = 1.1 + 0.24 * u, tx = -134.4 + (-447 + 134.4) * u, ty = -367 * u;   // ty >= -1080(S-1): the plate always covers the frame
  // the outside: the real dust wall (31's haboob footage), its billowing crest against the last light, slowed to a crawl and run back and forth
  const hk = 200 + Math.round(14.5 - 14.5 * Math.cos((f / dur) * Math.PI * 2.2));
  useLayoutEffect(() => {
    const g = dustRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    const { PW, PH, FOC, PITCH, CAMH } = C32; const cp = Math.cos(-PITCH), sp = Math.sin(-PITCH), sc = 1920 / PW;
    for (const m of MOTES32) {
      // the draft comes in through the frame: motes drift in from the window toward the room, and settle
      const x = m[0] - 0.0018 * f * (0.4 + m[4]) + 0.04 * Math.sin(f * 0.013 + m[4] * 9);
      const z = ((((m[2] - 0.45 - 0.0026 * f * (0.3 + m[3])) % 1.5) + 1.5) % 1.5) + 0.45;
      const y = 0.1 + ((((m[1] - 0.1 - f * 0.0011 * (0.4 + m[3])) % 2.4) + 2.4) % 2.4);
      const Y = y - CAMH, yc = Y * cp + z * sp, zc = -Y * sp + z * cp; if (zc < 0.35) continue;
      const sx = (PW / 2 + (FOC * x) / zc) * sc, sy = (PH / 2 - (FOC * yc) / zc) * sc;
      if (sx < -20 || sx > 1940 || sy < -20 || sy > 1100) continue;
      const dx = Math.max(0, Math.abs(x - 0.6) - 0.6), dz = 2.0 - z, dy = Math.max(0, Math.abs(y - 1.2) - 1.0);
      const lit = 1 / (1 + 3.2 * (dx * dx + dy * dy + dz * dz * 0.8));
      const a = 1.1 * lit * (0.35 + 0.65 * m[3]) * pulse;
      if (a < 0.015) continue;
      const r = (1.0 + 1.8 * m[3]) * (1.6 / zc), blur = zc < 0.9 ? 2.2 : 1;
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r * 2 * blur);
      gr.addColorStop(0, `rgba(222,192,150,${a / blur})`); gr.addColorStop(1, 'rgba(210,178,136,0)');
      g.fillStyle = gr; g.fillRect(sx - r * 2 * blur, sy - r * 2 * blur, r * 4 * blur, r * 4 * blur);
    }
  }, [f, pulse]);
  const trickle = useMemo(() => { const r = rng(53); return Array.from({ length: 110 }, (_, i) => ({ sx: [1010, 1240, 1450][i % 3], off: r(), per: 40 + r() * 20, jx: (r() - 0.5) * 12, s: 1 + r() * 1.8, a: 0.25 + r() * 0.3 })); }, []);
  useLayoutEffect(() => {
    const g = trickRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    const amp = 1 - 0.7 * sstep(40, dur, f);
    for (const q of trickle) {
      const t = (f / q.per + q.off) % 1, y = 70 + 0.25 * Math.pow(t * q.per * 1.5, 2);
      if (y > 930) continue;
      const x = q.sx + q.jx * (0.3 + t) + 2 * Math.sin(f * 0.2 + q.off * 9);
      g.fillStyle = `rgba(200,182,156,${q.a * amp})`; g.beginPath(); g.ellipse(x, y, q.s, q.s * 1.8, 0, 0, Math.PI * 2); g.fill();
    }
  }, [f, trickle, dur]);
  // glass on the floor: flat pieces catching the dust glow (and the phone's blue near it), and slivers driven into the
  // boards on end by the blast, their edges lit
  const shards = useMemo(() => { const r = rng(808); return Array.from({ length: 70 }, () => {
    const x = 640 + r() * 820, y = 950 + Math.pow(r(), 0.7) * 125, s = (6 + r() * 26) * (0.6 + (y - 940) / 180);
    const up = r() < 0.28; const n = 3 + Math.floor(r() * 3);
    return { x, y, s, up, rot: r() * 6.28, lean: (r() - 0.5) * 0.8, ph: r() * 6, pts: Array.from({ length: n }, (_, j) => { const a = (j / n) * 6.28 + r() * 0.7; const rr = 0.45 + 0.55 * r(); return [Math.cos(a) * rr, Math.sin(a) * rr]; }) };
  }); }, []);
  useLayoutEffect(() => {
    const g = flrRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const q of shards) {
      const dP = Math.hypot(q.x - PHONE[0], (q.y - PHONE[1]) * 2.5), blue = Math.max(0, 1 - dP / 260);
      const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(f * 0.04 + q.ph), 3);
      const col = blue > 0.05 ? `${Math.round(200 - 40 * blue)},${Math.round(196 - 10 * blue)},${Math.round(186 + 60 * blue)}` : '214,190,156';
      g.save(); g.translate(q.x, q.y);
      if (q.up) {   // a sliver standing in the floor
        g.rotate(q.lean); const h = q.s * 1.6, w = q.s * 0.35;
        g.beginPath(); g.moveTo(-w, 0); g.lineTo(w * 0.6, 0); g.lineTo(w * 0.2, -h); g.closePath();
        g.fillStyle = 'rgba(40,40,38,0.35)'; g.fill();
        g.strokeStyle = `rgba(${col},${0.25 + 0.55 * tw})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(w * 0.6, 0); g.lineTo(w * 0.2, -h); g.stroke();
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(-w * 1.6, 2, w * 2.2, 2.2, 0, 0, 6.28); g.fill();
      } else {      // lying flat
        g.scale(1, 0.3); g.rotate(q.rot);
        g.beginPath(); q.pts.forEach(([px, py], j) => (j ? g.lineTo(px * q.s, py * q.s) : g.moveTo(px * q.s, py * q.s))); g.closePath();
        g.fillStyle = `rgba(${col},${0.08 + 0.22 * tw})`; g.fill();
        g.strokeStyle = `rgba(${col},${0.2 + 0.45 * tw})`; g.lineWidth = 2.2; g.stroke();
      }
      g.restore();
    }
  }, [f, shards]);
  const roll = (v: number, sc: number, op: number, blur: number, i: number, flt: string) => (
    <div style={{ ...full, opacity: op, backgroundImage: `url(${staticFile('assets/archive/use/haboob_tex.jpg')})`, backgroundRepeat: 'repeat', backgroundSize: `${1400 * sc}px ${900 * sc}px`,
      backgroundPosition: `${-f * v + i * 600}px ${f * v * 0.15 + i * 200}px`, filter: `blur(${blur}px) ${flt}` }} />
  );
  // the torn flap of the left curtain, hanging from the tear: the draft swings it a little into the room
  const sway = 1.1 + 0.9 * Math.sin(f * 0.055) + 0.5 * Math.sin(f * 0.13 + 1.1) + 1.2 * sstep(20, 60, f) * Math.exp(-Math.max(0, f - 60) / 50);
  const glowPh = 0.85 + 0.15 * Math.sin(f * 0.09);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${tx}px, ${ty}px) scale(${S})`, transformOrigin: '0 0' }}>
        <Img src={staticFile(P + 'room_after3.jpg')} style={{ ...full, filter: 'brightness(0.34) saturate(0.55) contrast(1.08)' }} />
        {/* the holes in the bent frame: the dust storm itself, churning */}
        <div style={{ ...full, ...mask }}>
          <div style={{ ...full, background: 'rgb(120,92,64)' }} />
          <Img src={staticFile(`assets/ph/haboob/h_${String(hk).padStart(3, '0')}.jpg`)} style={{ position: 'absolute', left: 298, top: -159, width: 2600, height: 1462, filter: `sepia(0.65) saturate(1.25) brightness(${0.85 * pulse}) contrast(1.35) blur(0.8px)` }} />
          {roll(1.0, 1.2, 0.25, 4, 0, 'sepia(0.7) brightness(0.8) contrast(1.3)')}
          <div style={{ ...full, background: `radial-gradient(ellipse 420px 300px at 1330px 230px, rgba(255,210,150,${0.22 * pulse}) 0%, rgba(255,210,150,0) 100%)`, mixBlendMode: 'screen' }} />
        </div>
        {(['A', 'B'] as const).map((id) => <div key={id} style={{ ...full, ...m3(`room_rem${id}_3.png`), background: 'rgb(112,94,74)', opacity: 0.85 }} />)}
        <Img src={staticFile(P + 'room_shade_3.png')} style={{ ...full, mixBlendMode: 'multiply' }} />
        <Img src={staticFile(P + 'room_edge_3.png')} style={{ ...full, opacity: 0.6 }} />
        <Img src={staticFile(P + 'room_cracks_3.png')} style={{ ...full, opacity: 0.45 }} />
        <div style={{ ...full, filter: 'blur(40px)', opacity: 0.5 * pulse, mixBlendMode: 'screen' }}><div style={{ ...full, ...mask, background: 'rgb(190,148,104)' }} /></div>
        <div style={{ ...full, background: `radial-gradient(ellipse 560px 160px at 1180px 990px, rgba(196,156,112,${0.55 * pulse}) 0%, rgba(196,156,112,0) 100%)`, mixBlendMode: 'screen' }} />
        {/* the torn flap */}
        <Img src={staticFile(P + 'room_flap.png')} style={{ ...full, filter: 'brightness(0.34) saturate(0.55) contrast(1.08)', transformOrigin: '575px 655px', transform: `translate(${2 + 3 * Math.sin(f * 0.07)}px, 9px) rotate(${-sway}deg) skewX(${0.6 * Math.sin(f * 0.09 + 0.5)}deg)` }} />
        <Img src={staticFile(P + 'room_floor.png')} style={{ ...full, filter: 'brightness(0.8) sepia(0.4)', opacity: 0.95 }} />
        <canvas ref={flrRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.5px)' }} />
        {/* the dropped phone, face up among the glass, still showing the alert: its cold light on the boards around it */}
        <div style={{ ...full, background: `radial-gradient(ellipse 210px 64px at ${PHONE[0]}px ${PHONE[1] + 4}px, rgba(120,160,255,${0.55 * glowPh}) 0%, rgba(90,130,240,${0.18 * glowPh}) 50%, rgba(90,130,240,0) 100%)`, mixBlendMode: 'screen' }} />
        <div style={{ position: 'absolute', left: PHONE[0] - 60, top: PHONE[1] - 60, width: 120, height: 120, perspective: 380, transform: 'scale(1.5)' }}>
          <div style={{ position: 'absolute', left: 38, top: 10, width: 44, height: 92, borderRadius: 7, background: '#0b0c0f', boxShadow: '0 0 0 1.2px #34363b', transform: 'rotateX(66deg) rotateZ(-24deg)', transformOrigin: '50% 50%' }}>
            <div style={{ position: 'absolute', inset: 2.5, borderRadius: 5, overflow: 'hidden', background: 'linear-gradient(180deg, #24345a 0%, #101a30 70%, #0a0e18 100%)', opacity: glowPh }}>
              <div style={{ position: 'absolute', top: 7, width: '100%', textAlign: 'center', fontSize: 9, color: '#e8edf6', fontWeight: 300 }}>4:12</div>
              <div style={{ position: 'absolute', left: 3, right: 3, top: 28, borderRadius: 3, overflow: 'hidden', background: 'rgba(242,243,247,0.98)' }}>
                <div style={{ background: '#c62218', height: 7 }} />
                <div style={{ height: 13 }} />
              </div>
              {/* a crack across the glass */}
              <div style={{ position: 'absolute', left: 0, top: 50, width: 60, height: 1, background: 'rgba(255,255,255,0.5)', transform: 'rotate(-32deg)', transformOrigin: '0 0' }} />
            </div>
          </div>
        </div>
        {/* the air: dust thickest by the window, wisps drifting in from it */}
        <div style={{ ...full, background: 'radial-gradient(ellipse 900px 760px at 1200px 520px, rgba(170,132,94,0.5) 0%, rgba(150,116,82,0.2) 50%, rgba(120,92,66,0.05) 100%)', mixBlendMode: 'screen' }} />
        <div style={{ ...full, mixBlendMode: 'screen', WebkitMaskImage: 'radial-gradient(ellipse 1000px 800px at 1200px 520px, #000 0%, rgba(0,0,0,0.35) 60%, transparent 100%)', maskImage: 'radial-gradient(ellipse 1000px 800px at 1200px 520px, #000 0%, rgba(0,0,0,0.35) 60%, transparent 100%)' }}>
          {roll(-1.4, 1.6, 0.3, 22, 2, 'sepia(0.8) brightness(0.75) contrast(1.4)')}
          {roll(-2.6, 1.0, 0.24, 10, 3, 'sepia(0.8) brightness(0.85) contrast(1.4)')}
        </div>
        <canvas ref={trickRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.6px)' }} />
        <canvas ref={dustRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};

/**
 * 32, round 24: two shots in one.
 *
 * A (0 .. CUT32): locked off on exactly 29's framing (scale RF about RF_O), wrecked: a match cut from the intact room.
 *   Through the holes in the bent frame, the storm itself: real footage from inside the haboob (31's, tail lights in
 *   the murk; steadied by scripts/r24_storm_stab.py), slowed, the dust streaming past. What glass is left is dirty glass
 *   with the storm seen through it, its edges dark, not lit. The air: haze in the shafts of light from the holes, rolling
 *   in. The torn flap of the left curtain swings in the draft.
 * B (CUT32 .. end): a hard cut to the floor, close: the dropped phone face up among the glass (scripts/r24_phone_macro_plate.py),
 *   still showing 26's alert, its clock at 07:55, dust settling on the screen; a slow push.
 */
const CUT32 = 80;
const RF32 = 1.1, RF32_X = 1344;   // = WindowLight's RF and RF_O ('70% 0%' of 1920): 29's framing
// floor (metres) -> screen, the same homography as scripts/r24_phone_macro_plate.py
const HFS = [[9600, 1745.4545, 960], [0, -4909.0909, 1080], [0, 1.8181818, 1]];
const mul3 = (A: number[][], B: number[][]) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
/** a homography as a CSS matrix3d (for an element at left 0, top 0, transform-origin 0 0) */
const m3d = (M: number[][]) => `matrix3d(${[M[0][0], M[1][0], 0, M[2][0], M[0][1], M[1][1], 0, M[2][1], 0, 0, 1, 0, M[0][2], M[1][2], 0, M[2][2]].map((v) => v.toFixed(6)).join(',')})`;
// the phone: 74 x 155 mm, drawn at 10 px per mm, lying face up at (PX, PZ) on the floor, turned PA
const PHW = 740, PHH = 1550, PX = -0.008, PZ = 0.112, PA = (-9 * Math.PI) / 180;
const phoneM = (() => {
  const c = Math.cos(PA), s = Math.sin(PA), k = 1e-4;
  const A = [[c * k, s * k, PX - c * k * PHW / 2 - s * k * PHH / 2], [s * k, -c * k, PZ - s * k * PHW / 2 + c * k * PHH / 2], [0, 0, 1]];
  return mul3(HFS, A);
})();
const onScreen = (u: number, v: number) => { const M = phoneM, w = M[2][0] * u + M[2][1] * v + M[2][2]; return [(M[0][0] * u + M[0][1] * v + M[0][2]) / w, (M[1][0] * u + M[1][1] * v + M[1][2]) / w]; };
const PH_C = onScreen(PHW / 2, PHH / 2);
// dust landing on the screen: each speck arrives at its own time and stays
const SPECKS = (() => { const r = rng(2424); return Array.from({ length: 420 }, () => ({ u: r(), v: r(), t: Math.pow(r(), 0.8), s: 0.6 + 2.6 * Math.pow(r(), 3), a: 0.25 + 0.5 * r() })); })();
const BOKEH = (() => { const r = rng(77); return Array.from({ length: 16 }, () => ({ x: r() * 1920, y: r() * 1080, r: 30 + 90 * r(), vx: -0.3 + 0.6 * r(), vy: 0.25 + 0.5 * r(), a: 0.04 + 0.07 * r() })); })();
const CRACKS: [number, number][][] = [
  [[560, 1210], [470, 1120], [380, 1090], [240, 980], [120, 940], [0, 880]],
  [[560, 1210], [610, 1060], [640, 900], [700, 760], [740, 700]],
  [[560, 1210], [430, 1290], [300, 1420], [250, 1550]],
  [[560, 1210], [690, 1270], [740, 1300]],
  [[470, 1120], [500, 1000], [470, 860]],
  [[610, 1060], [520, 1020], [430, 1040]],
];

const PhoneInsert: React.FC<{ k: number; n: number }> = ({ k, n }) => {
  const t = k / Math.max(1, n - 1);
  const push = 1 + 0.075 * ease(Math.min(1, t));
  const glow = 0.9 + 0.1 * Math.sin(k * 0.21);
  const specRef = useRef<HTMLCanvasElement>(null), airRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = specRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, PHW, PHH);
    const tl = 0.12 + 0.88 * t;                       // most of it already down when we cut in; it keeps coming
    for (const q of SPECKS) {
      if (q.t > tl) continue;
      const fade = Math.min(1, (tl - q.t) * 30);
      g.fillStyle = `rgba(214,196,168,${q.a * fade})`;
      g.beginPath(); g.ellipse(q.u * PHW, q.v * PHH, q.s, q.s * (0.7 + 0.3 * ((q.u * 97) % 1)), q.v * 6, 0, 6.28); g.fill();
    }
  }, [t]);
  useLayoutEffect(() => {
    const g = airRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    // dust in the air between the lens and the floor, out of focus: soft discs drifting down through the phone's light
    for (const b of BOKEH) {
      const x = ((b.x + b.vx * k * 3) % 2100 + 2100) % 2100 - 90, y = ((b.y + b.vy * k * 3) % 1260 + 1260) % 1260 - 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, b.r);
      gr.addColorStop(0, `rgba(200,210,235,${b.a})`); gr.addColorStop(0.7, `rgba(200,210,235,${b.a * 0.8})`); gr.addColorStop(1, 'rgba(200,210,235,0)');
      g.fillStyle = gr; g.fillRect(x - b.r, y - b.r, b.r * 2, b.r * 2);
    }
  }, [k]);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  return (
    <AbsoluteFill style={{ background: '#050505', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: `${PH_C[0]}px ${PH_C[1]}px` }}>
        <Img src={staticFile(P + 'macro_floor.jpg')} style={full} />
        {/* the phone's own light on the boards and the glass round it */}
        <div style={{ ...full, mixBlendMode: 'screen', background: `radial-gradient(ellipse 700px 560px at ${PH_C[0]}px ${PH_C[1]}px, rgba(110,145,230,${0.42 * glow}) 0%, rgba(80,110,200,${0.16 * glow}) 45%, rgba(60,90,180,0) 80%)` }} />
        {/* contact shadow, then the body's edge (it is 8 mm thick), then the face */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: PHW, height: PHH, transformOrigin: '0 0', transform: m3d(phoneM) }}>
          <div style={{ position: 'absolute', left: -30, top: -10, width: PHW + 60, height: PHH + 70, borderRadius: 120, background: 'rgba(0,0,0,0.75)', filter: 'blur(26px)' }} />
          <div style={{ position: 'absolute', left: 0, top: 26, width: PHW, height: PHH, borderRadius: 96, background: '#1c1d21' }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: 96, background: '#0b0c0f', boxShadow: '0 0 0 4px #3a3c42' }}>
            <div style={{ position: 'absolute', inset: 22, borderRadius: 76, overflow: 'hidden', background: 'linear-gradient(180deg, #1d2a48 0%, #0c1222 70%, #070a12 100%)', opacity: glow }}>
              <div style={{ position: 'absolute', top: 120, width: '100%', textAlign: 'center', fontFamily: OSW, fontWeight: 300, fontSize: 210, color: '#e8edf6', letterSpacing: 2 }}>07:55</div>
              <div style={{ position: 'absolute', left: 38, right: 38, top: 470, borderRadius: 40, overflow: 'hidden', background: 'rgba(242,243,247,0.98)', boxShadow: '0 10px 40px rgba(0,0,0,0.45)' }}>
                <div style={{ background: '#c62218', color: '#fff', fontFamily: MONO, fontWeight: 700, fontSize: 50, letterSpacing: 1, padding: '30px 34px', whiteSpace: 'nowrap' }}>⚠ EMERGENCY ALERT</div>
                <div style={{ padding: '30px 38px 40px', fontFamily: "'Inter', sans-serif", color: '#111' }}>
                  <div style={{ fontWeight: 700, fontSize: 70, lineHeight: 1.1 }}>Extreme threat. Stay indoors.</div>
                  <div style={{ fontWeight: 400, fontSize: 56, lineHeight: 1.18, marginTop: 16, color: '#222' }}>Move to an inner room, away from windows.</div>
                </div>
              </div>
            </div>
            {/* the glass is cracked from a corner; dust settles on it */}
            <svg width={PHW} height={PHH} style={{ position: 'absolute', left: 0, top: 0 }}>
              {CRACKS.map((c, i) => <polyline key={i} points={c.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="rgba(235,240,255,0.55)" strokeWidth={i < 3 ? 3 : 2} />)}
              {CRACKS.map((c, i) => <polyline key={`s${i}`} points={c.map(([x, y]) => `${x + 2},${y + 3}`).join(' ')} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={2} />)}
            </svg>
            <div style={{ position: 'absolute', inset: 22, borderRadius: 76, background: `rgba(190,170,140,${0.05 + 0.1 * t})` }} />
            <canvas ref={specRef} width={PHW} height={PHH} style={{ position: 'absolute', left: 0, top: 0, width: PHW, height: PHH }} />
            <div style={{ position: 'absolute', inset: 22, borderRadius: 76, background: 'linear-gradient(160deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 40%)' }} />
          </div>
        </div>
        {/* a piece of the window lying across the phone's corner */}
        <Img src={staticFile(P + 'macro_slab.png')} style={{ position: 'absolute', left: PH_C[0] + 150, top: PH_C[1] + 190, width: 275 * 2.1, height: 110 * 2.1, mixBlendMode: 'screen', transform: 'rotate(-28deg) scaleY(0.8)', transformOrigin: '50% 50%' }} />
      </AbsoluteFill>
      <canvas ref={airRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen' }} />
      <AbsoluteFill style={{ background: vignette(0.55) }} />
    </AbsoluteFill>
  );
};

/**
 * 32, round 25: the phone is gone. "But the rooms behind them are empty."
 *
 * A (0 .. ARCH32): ARCHIVE. A real photograph from Chelyabinsk, 2013: a whole window frame blown into a school building,
 *   the dark room behind it empty ("Broken window in Chelyabinsk", Miass, Wikimedia Commons, CC BY-SA 3.0; softened and
 *   enlarged by scripts/r25_room32_plate.py). One slow, smooth push toward the opening; the first frame already leaves
 *   the photographer's watermark (bottom left) outside. Labelled like 29's archive; the clock and the dramatization tag
 *   step aside over it (SixHours ARCHIVE_IN_SHOTS).
 * B (ARCH32 .. end): a hard cut to our room, a new camera in the real one (Poly Haven small_empty_room_1, CC0, seen from
 *   the side so the bare corner and the empty floor fill the frame), minutes after the wave: the door's glass gone but
 *   for straight-edged pieces held in the frame, the storm outside through the holes (31's real haboob footage over the
 *   loggia, dust sheets streaming past), the curtains streaming into the room in gusts, glass across the floor (a real
 *   photograph's glints), haze rolling in. Nobody. Nearly locked off.
 */
export const ARCH32 = 0;  // playbook recut: 32 is the cold open's room again; the archive photo moved to 'window' (chelSchool insert)
export const ARCH32_OLD = 999;   // round 26: the whole shot is the archive (the CG room is gone); SixHours clamps the range to the shot
export const ShotEmptyRoom: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return <ChelWindowArchive f={f} n={dur} />;
};

/**
 * Round 26: the real photograph only ("Broken window in Chelyabinsk", Miass, Wikimedia Commons, CC BY-SA 3.0), the original
 * 1280 px file with no sharpening (the 3x plate's haloing is gone), never enlarged past ~2.2x. Two framings with a hard cut:
 * a wide of the school wall, held nearly still with a slow drift (the label reads here, top left, clear of the windows);
 * then a medium on the blown-in frame and the empty dark classroom behind it, pushing slowly in as the line lands.
 */
const ACUT = 9999;   // round 26b: one framing only (the medium crop read as a jump-zoom on a soft source)
const FR = [
  [{ cx: 652, cy: 352, w: 1236 }, { cx: 600, cy: 372, w: 1010 }],     // one slow push on the wide toward the blown-in frame; ~1.9x at most
];
export const ChelWindowArchive: React.FC<{ f: number; n: number }> = ({ f, n }) => {
  const B = 0;
  const t = f / Math.max(1, n);
  const e = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t * 0.85 + 0.05));
  const [a, b] = FR[B];
  const w = a.w * Math.pow(b.w / a.w, e);
  const cx = a.cx + (b.cx - a.cx) * e, cy = a.cy + (b.cy - a.cy) * e;
  const s = 1920 / w;
  const lab = React.useContext(CleanCtx) ? 0 : interpolate(f, [6, 14, 80, 90], [0, 1, 1, 0], clamp);
  const fade = interpolate(f, [n - 28, n], [1, 0.0], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile(P + 'chel_window_orig.jpg')} style={{ position: 'absolute', left: 960 - cx * s, top: 540 - cy * s, width: 1280 * s, height: 720 * s, imageRendering: 'auto', filter: `contrast(1.08) saturate(0.62) brightness(${0.86 - 0.08 * t}) hue-rotate(-8deg)`, opacity: fade }} />
      <AbsoluteFill style={{ background: vignette(B ? 0.5 : 0.38) }} />
      <div style={{ position: 'absolute', left: 64, bottom: 64, opacity: lab, background: 'rgba(8,8,10,0.84)', padding: '12px 20px 14px', borderLeft: '4px solid #e8b04a' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 40, letterSpacing: 2, color: '#ffd77a' }}>REAL PHOTO · A WINDOW BLOWN IN, CHELYABINSK, 2013</div>
        <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 28, letterSpacing: 2, color: '#f4f2ec', marginTop: 6 }}>MIASS / WIKIMEDIA COMMONS · CC BY-SA 3.0</div>
      </div>
    </AbsoluteFill>
  );
};

// the draft: gusts, one big one through the middle of the shot
const gust25 = (k: number) => Math.min(1, Math.max(0, 0.42 + 0.36 * Math.sin(k * 0.11 - 0.6) + 0.2 * Math.sin(k * 0.31 + 1.1) + 0.1 * Math.sin(k * 0.67)));
// a curtain streaming: each row of the cloth shifted and stretched sideways, more toward the hem, a ripple running down
// it, the folds' shading moving with it. Draws into a 2560x1440 canvas.
const drawCurtain = (g: CanvasRenderingContext2D, img: HTMLImageElement, k: number, o: { x0: number; x1: number; y1: number; push: number; stretch: number; rip: number; lift: number; ph: number }) => {
  const G = gust25(k - o.ph * 3), Gs = gust25(k - 4 - o.ph * 3);
  g.clearRect(0, 0, 2560, 1440);
  const w = o.x1 - o.x0;
  for (let y = 0; y < o.y1; y += 2) {
    const s = y / o.y1;
    const wave = Math.sin(y * 0.011 - k * 0.42 + o.ph) * (0.35 + 0.65 * Gs);
    const dx = Math.pow(s, 1.5) * o.push * (0.25 + G) + o.rip * s * wave;
    const st = 1 + o.stretch * s * s * (0.3 + G);
    const dy = y - o.lift * Math.pow(s, 3) * G;
    g.drawImage(img, o.x0, y, w, 2, o.x0 + dx, dy, w * st, 2.6);
  }
  // the folds' shading travelling down the cloth
  g.globalCompositeOperation = 'source-atop';
  for (let y = 0; y < o.y1; y += 4) {
    const s = y / o.y1, v = Math.sin(y * 0.011 - k * 0.42 + o.ph + 0.9);
    g.fillStyle = v > 0 ? `rgba(0,0,0,${(0.32 * v * s * (0.4 + Gs)).toFixed(3)})` : `rgba(255,240,220,${(-0.07 * v * s * (0.4 + Gs)).toFixed(3)})`;
    g.fillRect(0, y - o.lift * Math.pow(s, 3) * G, 2560, 4);
  }
  g.globalCompositeOperation = 'source-over';
};

const EmptyRoom25: React.FC<{ k: number; n: number }> = ({ k, n }) => {
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  const m = (file: string): React.CSSProperties => { const u = `url(${staticFile(P + file)})`; return { WebkitMaskImage: u, maskImage: u, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }; };
  const G = gust25(k), pulse = 0.85 + 0.25 * G;
  const curR = useImg(P + 'room32_curR.png'), curL = useImg(P + 'room32_curL.png');
  const rRef = useRef<HTMLCanvasElement>(null), lRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const gr = rRef.current?.getContext('2d'), gl = lRef.current?.getContext('2d');
    if (gr && curR) drawCurtain(gr, curR, k, { x0: 1180, x1: 1520, y1: 1100, push: 120, stretch: 0.22, rip: 22, lift: 70, ph: 0 });
    if (gl && curL) drawCurtain(gl, curL, k, { x0: 0, x1: 790, y1: 1440, push: 30, stretch: 0.06, rip: 14, lift: 0, ph: 2.1 });
  }, [k, curR, curL]);
  const ROOM = `brightness(${0.4 * (0.95 + 0.08 * G)}) saturate(0.55) sepia(0.32) contrast(1.06)`;
  const sheet = (v: number, sc: number, op: number, blur: number, i: number, flt: string, mode: React.CSSProperties['mixBlendMode']) => (
    <div style={{ ...full, opacity: op, mixBlendMode: mode, backgroundImage: `url(${staticFile('assets/archive/use/haboob_tex.jpg')})`, backgroundRepeat: 'repeat', backgroundSize: `${1400 * sc}px ${900 * sc}px`,
      backgroundPosition: `${k * v + i * 600}px ${k * v * 0.1 + i * 200}px`, filter: `blur(${blur}px) ${flt}` }} />
  );
  // the body of the cloud boiling past, carried across the opening by the wind (the same footage's darkest billows)
  const up = 6 + (k / Math.max(1, n - 1)) * 30, u0 = Math.min(46, Math.floor(up)), u1 = Math.min(46, u0 + 1), ufr = up - u0;
  const billow = (i: number, op: number, extra: string) => (
    <Img src={staticFile(`assets/ph/haboob2/u_${String(i).padStart(3, '0')}.jpg`)} style={{ position: 'absolute', left: -320 + 6 * k, top: -330, width: 1900, height: 1068, opacity: op,
      filter: `sepia(0.9) saturate(1.1) brightness(${1.1 * pulse}) contrast(1.6)${extra}` }} />
  );
  // the dust thickens with distance: the loggia two metres away is plain, the trees and towers past it are shapes
  const FAR = 'linear-gradient(180deg, #000 0%, #000 22%, rgba(0,0,0,0.75) 29%, rgba(0,0,0,0.5) 33%, rgba(0,0,0,0.42) 100%)';
  const outside = (extra = '') => (
    <>
      {/* the same view exposed for outside: the loggia beyond the door, the city past it (real, the room's own 360) */}
      <Img src={staticFile(P + 'room32_out.jpg')} style={{ ...full, filter: `sepia(0.8) saturate(1.15) hue-rotate(-8deg) brightness(${0.68 * pulse}) contrast(0.95)${extra}` }} />
      <div style={{ ...full, WebkitMaskImage: FAR, maskImage: FAR, background: `rgba(178,134,90,${0.82 * (0.92 + 0.1 * G)})` }} />
      {/* the dust cloud rolling past in front of the city (real haboob footage, its billows), carried by the wind */}
      <div style={{ ...full, WebkitMaskImage: FAR, maskImage: FAR, mixBlendMode: 'multiply', opacity: 1 }}>
        {billow(u0, 1, extra)}
        {billow(u1, ufr, extra)}
      </div>
      {/* sheets of dust streaming past the door, fast near, slower far */}
      {sheet(18, 0.8, 0.4, 1.5, 0, 'sepia(0.8) brightness(0.95) contrast(2.2)', 'screen')}
      {sheet(30, 1.5, 0.3, 5, 1, 'sepia(0.7) brightness(0.9) contrast(1.8)', 'multiply')}
    </>
  );
  const push = 1 + 0.018 * (k / n);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '760px 470px' }}>
        <Img src={staticFile(P + 'room32_back.jpg')} style={{ ...full, filter: ROOM }} />
        {/* through the holes */}
        <div style={{ ...full, ...m('room32_holes.png') }}>{outside()}</div>
        {/* what glass is left: the storm through it a little bent, darker and greener, a sheen across it */}
        <div style={{ ...full, ...m('room32_rem.png') }}>
          <div style={{ ...full, transform: 'translate(6px, -4px) scale(1.004)' }}>{outside(' blur(1.6px)')}</div>
          <div style={{ ...full, background: 'rgba(34,36,30,0.42)' }} />
          <div style={{ ...full, background: `linear-gradient(118deg, rgba(255,240,220,0) ${30 + 6 * Math.sin(k * 0.05)}%, rgba(255,240,220,0.16) ${40 + 6 * Math.sin(k * 0.05)}%, rgba(255,240,220,0) ${52 + 6 * Math.sin(k * 0.05)}%)` }} />
        </div>
        <div style={{ ...full, ...m('room32_remedge.png'), background: `rgba(255,238,214,${0.8 * pulse})` }} />
        {/* light from the opening, on the floor and in the air */}
        <div style={{ ...full, mixBlendMode: 'screen', background: `radial-gradient(ellipse 700px 260px at 640px 840px, rgba(190,146,100,${0.32 * pulse}) 0%, rgba(190,146,100,0) 100%)` }} />
        <Img src={staticFile(P + 'room32_glass.png')} style={{ ...full, opacity: 0.95, filter: `brightness(${0.95 * pulse}) sepia(0.25)` }} />
        <canvas ref={rRef} width={2560} height={1440} style={{ ...full, filter: ROOM }} />
        <canvas ref={lRef} width={2560} height={1440} style={{ ...full, filter: ROOM }} />
        {/* the dust coming in: sheets rolling off the opening into the room */}
        <div style={{ ...full, WebkitMaskImage: 'radial-gradient(ellipse 900px 700px at 700px 420px, #000 0%, rgba(0,0,0,0.5) 45%, transparent 100%)', maskImage: 'radial-gradient(ellipse 900px 700px at 700px 420px, #000 0%, rgba(0,0,0,0.5) 45%, transparent 100%)' }}>
          {sheet(10, 1.6, 0.22 * pulse, 6, 3, 'sepia(0.9) brightness(0.75) contrast(1.6)', 'screen')}
          {sheet(6, 2.4, 0.14 * pulse, 12, 4, 'sepia(0.9) brightness(0.7) contrast(1.3)', 'screen')}
        </div>
        <div style={{ ...full, mixBlendMode: 'screen', background: 'radial-gradient(ellipse 1100px 800px at 720px 420px, rgba(160,122,86,0.12) 0%, rgba(140,106,74,0.04) 55%, rgba(0,0,0,0) 100%)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};

const WreckedRoom: React.FC<{ f: number }> = ({ f }) => {
  const trickRef = useRef<HTMLCanvasElement>(null), flrRef = useRef<HTMLCanvasElement>(null);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  const m3 = (n: string): React.CSSProperties => { const u = `url(${staticFile(P + n)})`; return { WebkitMaskImage: u, maskImage: u, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }; };
  const mask = m3('room_panes_3.png');
  // gusts: the storm breathes, the light through the holes with it, the flap answers a beat later
  const gust = (x: number) => 0.5 + 0.5 * (0.6 * Math.sin(x * 0.07) + 0.4 * Math.sin(x * 0.19 + 1.3));
  const pulse = 0.82 + 0.22 * gust(f);
  // the storm: 20 real frames, run at a quarter speed with each blended into the next
  const sp = (f / (CUT32 - 1)) * 19, i0 = Math.min(19, Math.floor(sp)), i1 = Math.min(19, i0 + 1), fr = sp - i0;
  const storm = (i: number, op: number, extra = '') => (
    <Img src={staticFile(`assets/ph/haboob2s/m_${String(i).padStart(3, '0')}.jpg`)} style={{ position: 'absolute', left: 300 - 14 * (f / CUT32), top: 20, width: 1640, height: 922, opacity: op,
      filter: `sepia(0.35) saturate(1.2) brightness(${0.62 * pulse}) contrast(2.1)${extra}` }} />
  );
  const roll = (v: number, sc: number, op: number, blur: number, i: number, flt: string) => (
    <div style={{ ...full, opacity: op, backgroundImage: `url(${staticFile('assets/archive/use/haboob_tex.jpg')})`, backgroundRepeat: 'repeat', backgroundSize: `${1400 * sc}px ${900 * sc}px`,
      backgroundPosition: `${-f * v + i * 600}px ${f * v * 0.12 + i * 200}px`, filter: `blur(${blur}px) ${flt}` }} />
  );
  const up = 15 + (f / (CUT32 - 1)) * 31, u0 = Math.min(46, Math.floor(up)), u1 = Math.min(46, u0 + 1), ufr = up - u0;
  const billow = (i: number, op: number) => (
    <Img src={staticFile(`assets/ph/haboob2/u_${String(i).padStart(3, '0')}.jpg`)} style={{ position: 'absolute', left: 560 + 3.2 * f, top: -120, width: 1700, height: 956, opacity: op * 0.8,
      filter: `sepia(1) saturate(1.35) hue-rotate(-6deg) brightness(${0.78 * pulse}) contrast(1.7)`, transform: 'rotate(-14deg)' }} />
  );
  const trickle = useMemo(() => { const r = rng(53); return Array.from({ length: 80 }, (_, i) => ({ sx: [1010, 1240, 1450][i % 3], off: r(), per: 40 + r() * 20, jx: (r() - 0.5) * 12, s: 0.8 + r() * 1.2, a: 0.2 + r() * 0.25 })); }, []);
  useLayoutEffect(() => {
    const g = trickRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const q of trickle) {
      const t = (f / q.per + q.off) % 1, y = 70 + 0.25 * Math.pow(t * q.per * 1.5, 2);
      if (y > 930) continue;
      g.fillStyle = `rgba(190,172,148,${q.a})`; g.beginPath(); g.ellipse(q.sx + q.jx * (0.3 + t), y, q.s, q.s * 1.8, 0, 0, 6.28); g.fill();
    }
  }, [f, trickle]);
  // a few pieces lying flat on the floor, dark, catching the light from the holes only as the gusts brighten it
  const shards = useMemo(() => { const r = rng(909); return Array.from({ length: 16 }, () => {
    const x = 720 + r() * 760, y = 955 + Math.pow(r(), 0.8) * 110, s = (8 + r() * 18) * (0.6 + (y - 940) / 180); const n = 4 + Math.floor(r() * 2);
    return { x, y, s, rot: r() * 6.28, ph: r() * 6, pts: Array.from({ length: n }, (_, j) => { const a = (j / n) * 6.28 + r() * 0.6; const rr = 0.5 + 0.5 * r(); return [Math.cos(a) * rr, Math.sin(a) * rr]; }) };
  }); }, []);
  useLayoutEffect(() => {
    const g = flrRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const q of shards) {
      g.save(); g.translate(q.x, q.y); g.scale(1, 0.28); g.rotate(q.rot);
      g.beginPath(); q.pts.forEach(([px, py], j) => (j ? g.lineTo(px * q.s, py * q.s) : g.moveTo(px * q.s, py * q.s))); g.closePath();
      g.fillStyle = 'rgba(30,30,28,0.28)'; g.fill();
      const tw = Math.pow(0.5 + 0.5 * Math.sin(f * 0.05 + q.ph), 6) * pulse;
      g.strokeStyle = `rgba(190,176,150,${0.08 + 0.3 * tw})`; g.lineWidth = 1.2; g.stroke();
      g.restore();
    }
  }, [f, shards, pulse]);
  // the torn flap: the draft pushes it into the room in gusts, it swings back
  const sway = 1.5 + 3.6 * gust(f - 6) + 1.4 * Math.sin(f * 0.23 + 0.4);
  // haze in the shafts: the light from each hole down across the room, the dust rolling through it
  const shaft = (q: [number, number][], op: number) => (
    <div style={{ ...full, opacity: op * pulse, filter: 'blur(30px)', mixBlendMode: 'screen' }}>
      <div style={{ ...full, clipPath: `polygon(${q.map(([x, y]) => `${x}px ${y}px`).join(',')})` }}>
        <div style={{ ...full, background: `linear-gradient(${180 + 30}deg, rgba(200,160,112,0) ${q[0][1] / 10.8}%, rgba(200,160,112,0.42) ${q[0][1] / 10.8 + 40}%, rgba(170,132,92,0.12) 90%, rgba(150,116,82,0) 100%)` }} />
        {roll(-2.2, 0.9, 0.5, 4, 5, 'sepia(0.8) brightness(0.9) contrast(1.6)')}
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${RF32})`, transformOrigin: `${RF32_X}px 0px` }}>
        <Img src={staticFile(P + 'room_after3.jpg')} style={{ ...full, filter: 'brightness(0.34) saturate(0.55) contrast(1.08)' }} />
        {/* through the holes: the storm itself, streaming past */}
        <div style={{ ...full, ...mask }}>
          <div style={{ ...full, background: 'rgb(118,96,72)' }} />
          {storm(i0, 1)}
          {storm(i1, fr)}
          {/* nearer, the body of the cloud boiling past (the same footage's wall, its darkest billows), carried across by the wind */}
          {billow(u0, 1)}
          {billow(u1, ufr)}
          {/* the dust streaming past the window in sheets, fast near, slower far */}
          <div style={{ ...full, mixBlendMode: 'screen' }}>{roll(4.5, 1.3, 0.5, 2, 0, 'sepia(0.8) brightness(0.8) contrast(2.2)')}</div>
          <div style={{ ...full, mixBlendMode: 'multiply' }}>{roll(8, 0.75, 0.45, 1, 1, 'sepia(0.6) brightness(1.1) contrast(1.8)')}</div>
        </div>
        {/* what glass is left: dirty, the storm seen through it a little bent and darker; its broken edges dark */}
        {(['A', 'B'] as const).map((id) => (
          <div key={id} style={{ ...full, ...m3(`room_rem${id}_3.png`) }}>
            <div style={{ ...full, transform: 'translate(6px, -4px)' }}>{storm(i0, 1, ' blur(2.5px)')}</div>
            <div style={{ ...full, background: 'rgba(70,58,44,0.42)' }} />
            {roll(0.4, 0.7, 0.35, 0.6, 3, 'sepia(0.6) brightness(1.05) contrast(1.2)')}
          </div>
        ))}
        <Img src={staticFile(P + 'room_shade_3.png')} style={{ ...full, mixBlendMode: 'multiply' }} />
        <Img src={staticFile(P + 'room_edge_3.png')} style={{ ...full, opacity: 0.5, filter: 'brightness(0.25) sepia(0.6)' }} />
        <Img src={staticFile(P + 'room_cracks_3.png')} style={{ ...full, opacity: 0.25, filter: 'brightness(0.6)' }} />
        <div style={{ ...full, filter: 'blur(40px)', opacity: 0.22 * pulse, mixBlendMode: 'screen' }}><div style={{ ...full, ...mask, background: 'rgb(190,148,104)' }} /></div>
        {/* the torn flap */}
        <Img src={staticFile(P + 'room_flap.png')} style={{ ...full, filter: 'brightness(0.34) saturate(0.55) contrast(1.08)', transformOrigin: '575px 655px', transform: `translate(${4 + 6 * gust(f - 6)}px, 9px) rotate(${-sway}deg) skewX(${1.6 * Math.sin(f * 0.11 + 0.5)}deg)` }} />
        <Img src={staticFile(P + 'room_floor.png')} style={{ ...full, filter: 'brightness(0.72) sepia(0.4)', opacity: 0.95 }} />
        <canvas ref={flrRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.6px)' }} />
        <div style={{ ...full, background: `radial-gradient(ellipse 560px 160px at 1180px 990px, rgba(196,156,112,${0.4 * pulse}) 0%, rgba(196,156,112,0) 100%)`, mixBlendMode: 'screen' }} />
        {BPOLYS.map((q, i) => <React.Fragment key={i}>{shaft(q, [0.5, 0.42, 0.3, 0.32][i])}</React.Fragment>)}
        {/* the room's air, thickest by the window */}
        <div style={{ ...full, background: 'radial-gradient(ellipse 900px 760px at 1200px 520px, rgba(170,132,94,0.26) 0%, rgba(150,116,82,0.12) 50%, rgba(120,92,66,0.03) 100%)', mixBlendMode: 'screen' }} />
        <canvas ref={trickRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.6px)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};

export const ShotEmptyRoomR21: React.FC<{ dur: number }> = ({ dur }) => {

  const f = useCurrentFrame();
  const cur = useImg(P + 'room_curtains_f.png'), curR = useImg(P + 'room_curtainR_f.png');   // (r21) feathered mattes (scripts/r21_curtain_feather.py)   // curR: the right one, its hem line cleaned
  const beamRef = useRef<HTMLCanvasElement>(null), beamTex = useImg('assets/archive/use/haboob_tex.jpg');
  const sheetImg = useImg(P + 'dust_sheet_l.png'), floorRef = useRef<HTMLCanvasElement>(null), curRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null), airRef = useRef<HTMLCanvasElement>(null), glintRef = useRef<HTMLCanvasElement>(null);
  // the draft: one hard gust as the wave's wind arrives (the shot opens on it), then the air keeps coming in
  // (r20) the movement builds and settles: a small shove as the shot opens, then the big gust peaks mid-shot and dies away
  const whipAt = (t: number) => 0.3 * sstep(0, 6, t) * Math.exp(-Math.max(0, t - 6) / 16)
    + 0.8 * sstep(28, 72, t) * Math.exp(-Math.max(0, t - 72) / 28) * (1 + 0.22 * Math.sin(Math.max(0, t - 28) * 0.31));
  const whip = whipAt(f);
  const shardsNow = (SHARDS as number[][]).map((sd) => shardGeo(sd, f, whipAt(f - 2 - sd[5] * 4)));
  const gust = (t: number) => (0.45 + 0.55 * sstep(10, 70, t) * (1 - 0.5 * sstep(100, 160, t))) * (0.6 + 0.4 * Math.sin(t * 0.045) * Math.sin(t * 0.017 + 1) + 0.25 * Math.sin(t * 0.11));
  useLayoutEffect(() => {
    // the left curtain, row by row (1px rows, so no steps): the edge on the wall is held where it hangs, the cloth is
    // thrown out across the opening and into the room, the hem most; a ripple runs down the folds. They only ever widen
    // over the window, so nothing a curtain covered in the photograph is uncovered.
    const g = curRef.current?.getContext('2d'); if (!g || !cur || !curR) return;
    g.clearRect(0, 0, 1920, 1080);
    for (let y = 60; y < 1080; y++) {
      const k = Math.pow(y / 1080, 1.4);
      const rip = 0.55 * Math.sin(f * 0.16 - y * 0.012) + 0.45 * Math.sin(f * 0.09 - y * 0.005 + 1.3);
      // the wind keeps coming through the open frame: the cloth stays blown out into the room and keeps working
      const throw_ = 0.2 + 0.17 * gust(f - y * 0.04) + 0.06 * (1 + rip) + 1.05 * whip * (0.85 + 0.15 * Math.sin(y * 0.006 - f * 0.3));
      const lift = k * (20 + 14 * gust(f - y * 0.02) + 40 * whip);
      g.drawImage(cur, 560, y, 380, 1, 560, y - lift, 380 * (1 + k * throw_), 2);
      // the right-hand curtain gets the same air a few frames later and more gently: its rows are shifted into the
      // opening (pinned at the frame's right edge, so it only stretches by a few per cent), so its hem keeps its shape and the plate's own curtain stays covered behind it
      const wR = whipAt(f - 5), kR = Math.pow(y / 1080, 1.6);
      const sR = kR * (60 * wR + 26 * gust(f - 8 - y * 0.03) + 16 * (1 + Math.sin(f * 0.12 - y * 0.011 + 1)) + 8 * (1 + Math.sin(f * 0.21 - y * 0.02 + 2.5)));   // (r21) it sways too, offset and smaller
      g.drawImage(curR, 1380, y, 540, 1, 1380 - sR, y - lift * 0.35 * (kR / Math.max(1e-3, k)), 540 + sR, 2);   // (its wall side stays on the frame edge)
    }
    // the cloth turning in the wind: bands of light and shade run down it with the billow
    g.globalCompositeOperation = 'source-atop';
    for (let y = 0; y < 1080; y += 4) {
      const k = Math.pow(y / 1080, 1.2);
      const w = Math.sin(f * 0.19 - y * 0.011) * 0.6 + Math.sin(f * 0.11 - y * 0.006 + 2) * 0.4;
      g.fillStyle = w > 0 ? `rgba(225,228,236,${0.13 * k * w * w})` : `rgba(0,0,0,${0.22 * k * w * w})`;
      g.fillRect(540, y, 700, 4);
    }
    // (r20) the cloth is in the room's shadow now: darker, and solid
    g.fillStyle = 'rgba(16,12,9,0.38)'; g.fillRect(0, 0, 1920, 1080);
    // (r19) the plaster dust the blast blew in has settled in the curtains' lower folds and hems
    for (let y = 760; y < 1080; y += 3) {
      const t = Math.pow((y - 760) / 320, 1.4);
      g.fillStyle = `rgba(176,156,128,${0.3 * t * (0.75 + 0.25 * Math.sin(y * 0.07))})`;
      g.fillRect(480, y, 1440, 3);
    }
    g.globalCompositeOperation = 'source-over';
  }, [f, cur, curR, whip]);

  // (r18) the light comes in through the four panes and down to the floor on the left: a beam from each pane, its far
  // end fading, filled with the dust the wind blows through it (a real dust-storm photograph, scrolled with the wind)
  useLayoutEffect(() => {
    const g = beamRef.current?.getContext('2d'); if (!g || !beamTex || !sheetImg) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 1920, 1080);
    BPANES.forEach(([x, y, w, h, k], i) => {
      const poly = BPOLYS[i];
      g.save();
      g.beginPath(); poly.forEach(([px, py], j) => (j ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.clip();
      // the beam's own light, strongest near the opening: a faint body, and in it rays of different strength (the
      // light comes through ragged holes and past the hanging glass), slowly brightening and dimming as dust drifts past
      const gl = g.createLinearGradient(x + w / 2, y + h / 2, x + w / 2 + BD[0] * BL, y + h / 2 + BD[1] * BL);
      gl.addColorStop(0, `rgba(255,226,180,${0.14 * k})`); gl.addColorStop(1, `rgba(244,204,150,${0.03 * k})`);
      g.fillStyle = gl; g.fillRect(0, 0, 1920, 1080);
      const rr = rng(100 + i);
      for (let n = 0; n < 16; n++) {
        const u = rr() * 0.95, wd = 0.02 + rr() * 0.1, base = 0.25 + 0.75 * rr(), ph = rr() * 6;
        const it = base * (0.55 + 0.45 * Math.sin(f * (0.03 + 0.03 * rr()) + ph)) * k;
        const x0 = x + u * w, x1 = x + (u + wd) * w;
        const rg = g.createLinearGradient(x0, y, x0 + BD[0] * BL, y + h + BD[1] * BL);
        rg.addColorStop(0, `rgba(255,232,190,${0.55 * it})`); rg.addColorStop(0.5, `rgba(252,222,178,${0.34 * it})`); rg.addColorStop(1, `rgba(248,212,164,${0.1 * it})`);
        g.fillStyle = rg; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.lineTo(x1 + BD[0] * BL, y + h + BD[1] * BL); g.lineTo(x0 + BD[0] * BL, y + h + BD[1] * BL); g.closePath(); g.fill();
      }
      // (r21) the dust streaming through it: billowing sheets, two scales and speeds, blown in along the beam
      for (const [sc, v, al] of [[0.5, 3.2, 0.45], [0.9, 6, 0.32]] as const) {
        const pat = g.createPattern(sheetImg, 'repeat'); if (!pat) continue;
        const t = f * v;
        pat.setTransform(new DOMMatrix().translateSelf(x - t * 0.6, y + t * 0.75).rotateSelf(-50).scaleSelf(sc, sc));
        g.globalAlpha = al * k; g.fillStyle = pat; g.fillRect(0, 0, 1920, 1080);
      }
      for (const [sc, v, al] of [[0.8, 2.4, 0.3]] as const) {
        const pat = g.createPattern(beamTex, 'repeat'); if (!pat) continue;
        pat.setTransform(new DOMMatrix().translateSelf(-f * v + x, f * v * 0.6).scaleSelf(sc, sc * 1.6).rotateSelf(-60));
        g.globalAlpha = al * k; g.fillStyle = pat; g.fillRect(0, 0, 1920, 1080);
      }
      g.globalAlpha = 1;
      // fade in just off the pane, out toward the far end
      g.globalCompositeOperation = 'destination-in';
      const fd = g.createLinearGradient(x + w / 2, y, x + w / 2 + BD[0] * BL, y + h + BD[1] * BL);
      fd.addColorStop(0, 'rgba(0,0,0,0)'); fd.addColorStop(0.1, 'rgba(0,0,0,0.95)'); fd.addColorStop(0.5, 'rgba(0,0,0,0.75)'); fd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fd; g.fillRect(0, 0, 1920, 1080);
      g.restore(); g.globalCompositeOperation = 'source-over';
    });
    g.globalAlpha = 1;
  }, [f, beamTex, sheetImg]);

  // (round 17) dust in the room, backlit and out of focus: soft warm discs, never points. Three depths: far ones small and
  // soft, mid ones larger and fainter, a few near the lens big, faint and very blurred. They drift slowly with the draft
  // and glow where they cross the light from the opening. Some come in through the opening itself and drift toward the lens
  const motes = useMemo(() => { const r = rng(5); return Array.from({ length: 300 }, () => {
    const d = r(); const depth = d < 0.55 ? 0 : d < 0.9 ? 1 : 2;
    const [x, y] = r() < 0.72 ? inBeam(r) : [500 + r() * 1300, 60 + r() * 980];
    return { x, y, life: 120 + r() * 160, off: r(), depth,
      s: depth === 0 ? 3.5 + r() * 3.5 : depth === 1 ? 9 + r() * 10 : 50 + r() * 70,
      a: depth === 0 ? 0.4 + r() * 0.3 : depth === 1 ? 0.18 + r() * 0.12 : 0.06 + r() * 0.06,
      dx: -(50 + r() * 140) * (1 + depth * 0.8), dy: 20 + r() * 90, wob: r() * 6 };
  }); }, []);
  const streaks = useMemo(() => { const r = rng(77); return Array.from({ length: 18 }, () => { const [x, y] = inBeam(r); return { x, y, life: 26 + r() * 24, off: r(), v: 9 + r() * 8, w: 1.4 + r() * 1.4, a: 0.35 + r() * 0.35 }; }); }, []);
  const inflow = useMemo(() => { const r = rng(29); return Array.from({ length: 30 }, () => ({ x: 1000 + r() * 470, y: 140 + r() * 720, life: 90 + r() * 90, off: r(), a: 0.1 + r() * 0.12 })); }, []);
  useLayoutEffect(() => {
    const g = dustRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    const disc = (x: number, y: number, rad: number, a: number) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(246,222,186,${a})`); gr.addColorStop(0.55, `rgba(244,218,180,${a * 0.8})`); gr.addColorStop(1, 'rgba(240,212,172,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
    };
    for (const m of motes) {
      const ph = (f / m.life + m.off) % 1;
      const run = ph + 0.1 * (1 - Math.exp(-f / 12));
      const x = m.x + m.dx * run + 10 * Math.sin(f * 0.03 + m.wob), y = m.y + m.dy * run + 8 * Math.sin(f * 0.025 + m.wob * 1.7);
      const lit = m.depth === 2 ? 0.8 : inShaft(x, y) ? 1.5 : 0.18;   // caught in the shafts, lost in the shadow
      const a = Math.min(1, m.a * Math.sin(Math.PI * ph) * lit);
      if (a < 0.004) continue;
      disc(x, y, m.s, a);
    }
    for (const q of inflow) {
      const t = ((f + q.off * q.life) % q.life) / q.life;
      const k = t * t * (1 + 1.5 * whip);
      const x = q.x + (q.x - 1240) * 1.2 * k - 200 * t + 8 * Math.sin(f * 0.05 + q.off * 11);
      const y = q.y + (q.y - 470) * 1.2 * k + 90 * t * t + 6 * Math.sin(f * 0.04 + q.off * 5);
      const a = q.a * sstep(0.1, 0.35, t) * (1 - sstep(0.7, 1, t));
      if (a < 0.004) continue;
      disc(x, y, 3 + 26 * k, a * (1 - 0.6 * k));
    }
    // (r21) a few bits blown fast through the light: short soft streaks
    for (const q of streaks) {
      const t = ((f / q.life + q.off) % 1), d = t * q.v * q.life;
      const x = q.x - 0.72 * d, y = q.y + 0.69 * d;
      const a = q.a * Math.sin(Math.PI * t) * (inShaft(x, y) ? 1 : 0.15); if (a < 0.02) continue;
      const lg = g.createLinearGradient(x + 0.72 * q.v * 5, y - 0.69 * q.v * 5, x, y);
      lg.addColorStop(0, 'rgba(250,230,196,0)'); lg.addColorStop(1, `rgba(252,236,206,${a})`);
      g.strokeStyle = lg; g.lineWidth = q.w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x + 0.72 * q.v * 5, y - 0.69 * q.v * 5); g.lineTo(x, y); g.stroke();
    }
  }, [f, motes, whip, inflow, streaks]);

  // (r21) glass and plaster on the floor, big enough to read: flat shards lying in the pool of light, each reflecting
  // the bright opening (the reflection slides and flares as the camera moves), a glint at a corner; plaster chunks lit
  // from the door, each with its shadow
  const flr = useMemo(() => { const r = rng(91);
    const sh = ([[700, 1000, 70, 0.3], [880, 1032, 92, -0.5], [1015, 988, 58, 1.1], [575, 1040, 62, 2.0], [1150, 1022, 78, -1.2], [960, 1062, 52, 0.7], [760, 1058, 44, 2.6], [1260, 990, 40, 0.2]] as const)
      .map(([x, y, s, rot], i) => ({ x, y, s, rot, ph: i * 1.37, pts: Array.from({ length: 4 + Math.floor(r() * 2) }, (_: unknown, j: number) => { const a = (j / 5) * Math.PI * 2 + r() * 0.6; const rr = s * (0.45 + 0.55 * r()); return [Math.cos(a) * rr, Math.sin(a) * rr] as [number, number]; }) }));
    const ch = ([[640, 1022, 24], [1085, 1046, 19], [815, 978, 14], [1240, 1004, 16], [705, 1050, 10], [1010, 1030, 9]] as const)
      .map(([x, y, s]) => ({ x, y, s, pts: Array.from({ length: 8 }, (_, j) => { const a = (j / 8) * Math.PI * 2 + (r() - 0.5) * 0.5; const rr = s * (0.45 + 0.55 * r()); return [Math.cos(a) * rr * 1.2, Math.sin(a) * rr * 0.62] as [number, number]; }) }));
    return { sh, ch }; }, []);
  useLayoutEffect(() => {
    const g = floorRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    const path = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); };
    for (const c of flr.ch) {
      g.save(); g.translate(c.x, c.y);
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.ellipse(-c.s * 0.5, c.s * 0.25, c.s * 1.25, c.s * 0.4, 0, 0, Math.PI * 2); g.fill();
      path(c.pts);
      const gr = g.createRadialGradient(c.s * 0.35, -c.s * 0.35, 0, 0, 0, c.s * 1.2); gr.addColorStop(0, 'rgb(226,212,190)'); gr.addColorStop(0.5, 'rgb(158,144,126)'); gr.addColorStop(1, 'rgb(70,62,52)');
      g.fillStyle = gr; g.fill();
      g.restore();
    }
    for (const q of flr.sh) {
      g.save(); g.translate(q.x, q.y); g.scale(1, 0.32); g.rotate(q.rot);
      path(q.pts);
      g.fillStyle = 'rgba(26,26,24,0.5)'; g.fill();
      const a = 0.3 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(f * 0.045 + q.ph + f * 0.02), 2);
      const lg = g.createLinearGradient(-q.s, -q.s, q.s, q.s); lg.addColorStop(0, `rgba(255,248,232,${a})`); lg.addColorStop(0.45, `rgba(255,244,222,${a * 0.5})`); lg.addColorStop(0.5, `rgba(255,244,222,0)`);
      g.fillStyle = lg; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = `rgba(255,250,238,${0.35 + 0.5 * a})`; g.stroke();   // the cut edges catch the light
      g.restore();
      const gl = Math.pow(Math.max(0, Math.sin(f * 0.07 + q.ph * 2.3 + f * 0.025)), 10);
      if (gl > 0.03) {
        const [vx, vy] = q.pts[0]; const c = Math.cos(q.rot), s_ = Math.sin(q.rot);
        const gx = q.x + vx * c - vy * s_, gy = q.y + (vx * s_ + vy * c) * 0.32, rr = 14 + q.s * 0.2;
        const gg = g.createRadialGradient(gx, gy, 0, gx, gy, rr); gg.addColorStop(0, `rgba(255,252,240,${gl})`); gg.addColorStop(0.35, `rgba(255,246,226,${gl * 0.4})`); gg.addColorStop(1, 'rgba(255,246,226,0)');
        g.fillStyle = gg; g.fillRect(gx - rr, gy - rr, rr * 2, rr * 2);
      }
    }
  }, [f, flr]);

  // beyond the window: grit and paper in the dust, at three depths (far: fine and slow; near: larger, faster, soft)
  const debris = useMemo(() => { const r = rng(17); return Array.from({ length: 150 }, () => { const d = r(); return { x: r() * 2400, y: 60 + r() * 900, d, s: d < 0.5 ? 0.8 + r() * 1.2 : d < 0.85 ? 1.5 + r() * 2.5 : 4 + r() * 6, v: d < 0.5 ? 2 + r() * 2 : d < 0.85 ? 5 + r() * 5 : 12 + r() * 10, wob: r() * 6, dark: r() < 0.6 }; }); }, []);
  useLayoutEffect(() => {
    const g = airRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const q of debris) {
      const x = ((q.x - q.v * (f + 30 * (1 - Math.exp(-f / 12)))) % 2400 + 2400) % 2400 - 240, y = q.y + 18 * Math.sin(f * 0.05 * (1 + q.d) + q.wob) + q.v * 0.25 * f * 0.3;
      if (x < 900 || x > 1560) continue;
      const a = q.d < 0.5 ? 0.35 : q.d < 0.85 ? 0.45 : 0.3;
      g.fillStyle = q.dark ? `rgba(70,60,50,${a * 0.8})` : `rgba(236,214,180,${a * 0.55})`;
      g.save(); g.filter = `blur(${q.d < 0.5 ? 1 : q.d < 0.85 ? 1.8 : 4}px)`;   // (r17) never a hard point
      g.beginPath(); g.ellipse(x, y, q.s * 1.3, q.s * 0.8, q.wob + f * 0.1, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }, [f, debris]);

  useLayoutEffect(() => {
    // glints: a broken edge or a piece on the floor turns to the light for a moment as the camera moves
    const g = glintRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const [x, y, ph, floor] of GLINTS as number[][]) {
      const tw = Math.min(1, Math.pow(Math.max(0, Math.sin(ph * 40 + f * (floor ? 0.09 : 0.06) + x * 0.013)), 8) + (floor ? 0.42 : 0));
      const a = (floor ? 1 : 0.8) * tw; if (a < 0.02) continue;
      const r = floor ? 6.5 : 7;
      // (r17) a soft round bloom, no star, no streak
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 2); gr.addColorStop(0, `rgba(255,248,236,${a * 0.55})`); gr.addColorStop(0.5, `rgba(255,244,226,${a * 0.25})`); gr.addColorStop(1, 'rgba(255,244,226,0)');
      g.fillStyle = gr; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    }
    // (r20) the big pieces lying in the light on the floor: their faces catch it as the camera moves in
    for (const [x, y, rx, ry, ph] of [[760, 1012, 46, 12, 0], [1010, 978, 34, 9, 1.9], [1162, 1036, 52, 13, 3.3], [880, 1050, 26, 7, 4.4]] as const) {
      const a = 0.22 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(f * 0.05 + ph), 3);
      g.save(); g.translate(x, y); g.scale(1, ry / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(255,246,228,${a})`); gr.addColorStop(0.6, `rgba(255,240,214,${a * 0.35})`); gr.addColorStop(1, 'rgba(255,240,214,0)');
      g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
    }
    // a hanging shard turned to the light flashes along its edge
    for (const { pts, ctch } of shardsNow) {
      if (ctch < 0.05) continue;
      const [x, y] = pts[Math.floor(pts.length / 3)], r = 16;
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.5); gr.addColorStop(0, `rgba(255,250,238,${0.75 * ctch})`); gr.addColorStop(0.4, `rgba(255,244,226,${ctch * 0.3})`); gr.addColorStop(1, 'rgba(255,244,226,0)');
      g.fillStyle = gr; g.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5);
    }
  }, [f, shardsNow]);

  // (r20) early in the shot the last of it comes down: pieces of glass and plaster dropping from the head of the door
  // frame (cracked by the wave), turning and flashing as they fall, landing on the sill and the floor with a puff of
  // plaster dust and staying there; two thin streams of plaster dust trickle from the cracks above the frame and die away
  const fragRef = useRef<HTMLCanvasElement>(null);
  const frags = useMemo(() => { const r = rng(41); return Array.from({ length: 48 }, () => {
    const glass = r() < 0.55;
    const sides = 3 + Math.floor(r() * 3), rad = Array.from({ length: sides }, () => 0.55 + 0.45 * r());
    return { glass, x0: 930 + r() * 600, y0: -60 + r() * 80, t0: 70 * r() * r(), vx: -(0.4 + r() * 2.2), land: 930 + r() * 140,
      s: glass ? 4 + r() * 7 : 2.5 + r() * 3.5, spin: (r() - 0.5) * 0.5, ph: r() * 6, rad, a0: r() * 6 };
  }); }, []);
  const trickle = useMemo(() => { const r = rng(53); return Array.from({ length: 140 }, (_, i) => ({ sx: i % 2 ? 1118 : 1342, off: r(), per: 34 + r() * 16, jx: (r() - 0.5) * 10, s: 1.2 + r() * 2.2, a: 0.35 + r() * 0.4 })); }, []);
  useLayoutEffect(() => {
    const g = fragRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    const G = 0.55;
    for (const q of frags) {
      const age = f - q.t0; if (age < 0) continue;
      const tl = Math.sqrt((2 * (q.land - q.y0)) / G), ta = Math.min(age, tl), landed = age >= tl;
      const x = q.x0 + q.vx * ta - 0.004 * ta * ta * 8, y = landed ? q.land : q.y0 + 0.5 * G * ta * ta;
      const rot = q.a0 + q.spin * ta, flat = landed ? 0.35 : 0.5 + 0.5 * Math.abs(Math.cos(rot * 1.7 + q.ph));
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, flat);
      g.beginPath(); q.rad.forEach((rr, j) => { const a = (j / q.rad.length) * Math.PI * 2; const px = Math.cos(a) * q.s * rr, py = Math.sin(a) * q.s * rr; j ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath();
      if (q.glass) {
        const fl = landed ? Math.pow(Math.max(0, Math.sin(f * 0.08 + q.ph * 7)), 10) : Math.pow(Math.max(0, Math.sin(rot * 2.2 + q.ph)), 5);
        g.fillStyle = `rgba(236,238,230,${0.12 + 0.8 * fl})`; g.fill();   // clear glass: seen only when it turns to the light
      } else {
        g.fillStyle = 'rgba(150,136,116,0.9)'; g.fill();                       // plaster, in the room's shade
      }
      g.restore();
      if (landed && age - tl < 26) {   // the puff where it lands
        const k = (age - tl) / 26, rad = 8 + 46 * Math.sqrt(k);
        const gr = g.createRadialGradient(x, y - rad * 0.3, 0, x, y - rad * 0.3, rad);
        gr.addColorStop(0, `rgba(226,210,184,${0.4 * (1 - k)})`); gr.addColorStop(1, 'rgba(226,210,184,0)');
        g.fillStyle = gr; g.fillRect(x - rad, y - rad * 1.3, rad * 2, rad * 2);
      }
    }
    const amp = 1 - sstep(50, 130, f);
    if (amp > 0.01) for (const q of trickle) {
      const t = ((f / q.per + q.off) % 1), y = 92 + 0.5 * G * Math.pow(t * q.per * 1.6, 2);
      if (y > 1060) continue;
      const x = q.sx + q.jx * (0.3 + t) - 30 * t * t + 2 * Math.sin(f * 0.2 + q.off * 9);
      g.fillStyle = `rgba(232,220,198,${q.a * amp})`; g.beginPath(); g.ellipse(x, y, q.s, q.s * 1.8, 0, 0, Math.PI * 2); g.fill();
    }
  }, [f, frags, trickle]);

  // (r20) the dust outside thins after the opening (the far blocks start to show) and thickens again as a new roll of it
  // comes in from the left; the sun behind it brightens and dims as thicker and thinner dust drifts across it
  const haze = 0.85 - 0.45 * sstep(0, 85, f) + 0.6 * sstep(100, 155, f);   // (r21) a bigger arc: thick, clearing, then a roll of dust
  const pulse = 0.8 + 0.2 * (0.6 * Math.sin(f * 0.075) + 0.4 * Math.sin(f * 0.21 + 1.3));
  // (r20) the push in keeps going to the end (not eased out)
  const tl_ = interpolate(f, [0, dur - 1], [0, 1], clamp), tu = 0.4 * tl_ + 0.6 * ease(tl_);
  // the gust also shoves the camera once, a small hand-held recoil
  const sh = 7 * whip;
  // (r17) and drifts a little to the right as it pushes in, so the city moves against the window frame (parallax)
  const camX = -26 * tu, camY = 0, shX = sh * Math.sin(f * 2.1), shY = sh * 0.5 * Math.sin(f * 2.9 + 1);
  const xf = `translate(${shX + camX}px, ${shY + camY}px) scale(${1.07 + 0.26 * tu})`, xo = '57% 90%';   // (r20) anchored near the floor: the floor and its glass stay in frame all the way in
  const fade = 0;   // (r18) the dip at the end is SixHours' EndFade (now partial), so the shot has picture to its last frame
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  const panes = `url(${staticFile(P + 'room_panes.png')})`;
  const mask: React.CSSProperties = { WebkitMaskImage: panes, maskImage: panes, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' };
  // the outside: the same city as 31 (the shock-wave plate), seconds later, through the dust the wave raised.
  // (r17) In depth: the plate is split by height (its lower part is the near roofs and streets, its middle the far city
  // at the horizon) into a far layer, flat and pale, lost in a warm haze, and a near layer with more of its contrast.
  // Between and in front of them, dust drifts at two depths at two speeds. The far layer barely moves as the camera
  // drifts and pushes in, the near one a little more, the room most: the city moves against the window frame
  const tex = staticFile('assets/archive/use/haboob_tex.jpg');
  const shock = staticFile('assets/ph/plates/shock.jpg');
  const plate = (flt: string) => <Img src={shock} style={{ position: 'absolute', left: 155, top: -30, width: 1780, height: 1001, filter: flt }} />;
  const dust = (v: number, op: number, sc: number, top: number, blur: number, i: number) => (
    <div style={{ position: 'absolute', left: -200, top: top - 300 * sc * 0.3, width: 2320, height: 300 * sc * 1.4, opacity: op * (1 + 0.25 * Math.sin(f * 0.03 + i)),
      backgroundImage: `url(${tex})`, backgroundRepeat: 'repeat-x', backgroundSize: `${2100 * sc}px ${300 * sc * 1.4}px`, backgroundPosition: `${-(f + 40 * (1 - Math.exp(-f / 12))) * v * 3 + i * 700}px 0px`,
      filter: `blur(${blur}px) brightness(1.08) sepia(0.5)` }} />
  );
  const par = (k: number, sc: number) => ({ ...full, transform: `translate(${-(camX + shX * 0.7) * k}px, ${-(camY + shY * 0.7) * k}px) scale(${1 - sc * tu})`, transformOrigin: '1230px 480px' });
  // (r20) rebuilt: the city as silhouettes against the glowing dust. The sky is a bright, warm dust glow with the sun a
  // brighter smudge in it; the plate is multiplied into it, so the buildings read dark against it. Haze over it by depth:
  // the far blocks at the horizon vanish, the tower fades upward, the near roofs below half-read. Dust drifts across at
  // three depths and speeds; at the end a darker roll of it comes in from the left
  const darkDust = (v: number, op: number, sc: number, top: number, blur: number, i: number) => (
    <div style={{ position: 'absolute', left: -200, top: top - 300 * sc * 0.3, width: 2320, height: 300 * sc * 1.4, opacity: op,
      backgroundImage: `url(${tex})`, backgroundRepeat: 'repeat-x', backgroundSize: `${2100 * sc}px ${300 * sc * 1.4}px`, backgroundPosition: `${-f * v * 3 + i * 700}px 0px`,
      filter: `blur(${blur}px) brightness(0.85) sepia(0.9) saturate(1.3)` }} />
  );
  // (r21) sheets of blowing dust (scripts/r21_dust_sheets.py) streaming across at clearly different speeds
  const sheet = (img: 'l' | 'd', v: number, op: number, sc: number, top: number, blur: number, i: number) => (
    <div style={{ position: 'absolute', left: -300, top, width: 2520, height: 700 * sc, opacity: Math.min(1, op),
      backgroundImage: `url(${staticFile(P + `dust_sheet_${img}.png`)})`, backgroundRepeat: 'repeat-x', backgroundSize: `${2400 * sc}px ${700 * sc}px`, backgroundPosition: `${-f * v + i * 900}px 0px`,
      filter: blur ? `blur(${blur}px)` : undefined }} />
  );
  const fires: [number, number, number][] = [[1040, 548, 0], [1296, 578, 1.7], [1452, 540, 3.1]];
  const outside = (dx: number, dy: number) => (
    <div style={{ ...full, transform: `translate(${dx}px, ${dy}px)` }}>
      <div style={par(0.92, 0.06)}>
        <div style={{ position: 'absolute', left: -200, top: -200, width: 2320, height: 1480, background: 'linear-gradient(180deg, rgb(240,214,170) 0%, rgb(236,202,154) 45%, rgb(214,172,124) 68%, rgb(176,136,98) 100%)' }} />
        <div style={{ ...full, background: `radial-gradient(ellipse 560px 420px at 1440px 210px, rgba(255,244,218,${0.75 * pulse}) 0%, rgba(255,234,196,${0.28 * pulse}) 45%, rgba(255,234,196,0) 100%)` }} />
        {/* the buildings, cut from their sky (scripts/r20_city_sil.py), dark against the glow */}
        <Img src={staticFile(P + 'shock_bld.png')} style={{ position: 'absolute', left: 155, top: -30, width: 1780, height: 1001, filter: 'grayscale(0.6) sepia(0.7) brightness(0.34) contrast(1.2) blur(1px)' }} />
        {/* fires burning somewhere in the city, pulsing through the dust */}
        {fires.map(([x, y, p], i) => (
          <div key={i} style={{ position: 'absolute', left: x - 70, top: y - 34, width: 140, height: 68, background: 'radial-gradient(closest-side, rgba(255,150,70,0.95), rgba(255,120,50,0))',
            opacity: 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(f * 0.23 + p) * Math.sin(f * 0.11 + p * 2)), mixBlendMode: 'screen', filter: 'blur(5px)' }} />
        ))}
        {/* the haze by depth: the far blocks at the horizon (y ~ 420-560) vanish, the tower fades upward, the near roofs half-read */}
        <div style={{ ...full, background: `linear-gradient(180deg, rgba(240,212,166,${0.2 + 0.35 * haze}) 0%, rgba(240,210,164,${0.33 + 0.35 * haze}) 30%, rgba(238,206,160,${0.58 + 0.38 * haze}) 45%, rgba(230,194,148,${0.3 + 0.32 * haze}) 58%, rgba(214,174,128,${0.12 + 0.28 * haze}) 76%, rgba(206,166,122,${0.12 + 0.3 * haze}) 100%)` }} />
        {dust(0.5, 0.3 * haze, 1.3, 250, 3, 0)}{sheet('l', 1.6, 0.75 * haze, 0.7, 260, 1.5, 0)}{sheet('d', 2.8, 0.55 * haze, 0.8, 430, 2, 1)}
      </div>
      {/* near: the roofs and streets below, half-read through the dust, fading out upward into the far layer */}
      <div style={{ ...par(0.62, 0.04), WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, transparent 58%, black 76%)', maskImage: 'linear-gradient(180deg, transparent 0%, transparent 58%, black 76%)' }}>
        {plate('grayscale(0.4) sepia(0.6) brightness(0.62) contrast(1.25) blur(0.8px)')}
        <div style={{ ...full, background: 'rgb(214,174,128)', opacity: 0.2 + 0.32 * haze }} />
      </div>
      {/* near dust, between the window and the near roofs: big, soft, fast */}
      <div style={par(0.45, 0.03)}>{sheet('l', 7, 0.7 * haze, 1.2, 150, 3, 2)}{sheet('d', 11, 0.25 + 0.55 * sstep(95, 150, f), 1.5, 300, 4, 3)}{sheet('l', 18, 0.35 * haze, 1.8, 20, 8, 4)}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: xf, transformOrigin: xo, filter: 'sepia(0.22) saturate(0.95) contrast(1.16)' }}>
        <Img src={staticFile(P + 'room_after.jpg')} style={full} />   {/* (r18) with the aftermath: glass, plaster dust, cracks (scripts/r18_room_aftermath.py) */}
        {/* the holes: no glass between the room and the day, the outside air rolling past, thick with dust */}
        <div style={{ ...full, ...mask }}>{outside(0, 0)}</div>
        {/* (r21) the open holes are the brightest thing in the frame: the day comes straight through them */}
        <div style={{ ...full, ...mask, background: 'rgb(255,236,204)', mixBlendMode: 'screen', opacity: 0.1 }} />
        {/* what is left of the glass: no outline, no drawn crack. Each piece shows the scene behind it shifted by its
            own refraction (two groups of pieces at two tilts, loose in the frame, trembling in the draft), a shade
            darker and greener, as soft as the photograph; only the break edges facing the light catch it */}
        {([['A', 7, -4, 0.8], ['B', -6, 5, 0.74]] as const).map(([id, dx, dy, b]) => {
          const m = `url(${staticFile(P + `room_rem${id}.png`)})`;
          const jx = dx + 0.8 * Math.sin(f * 0.37 + dy), jy = dy + 0.6 * Math.sin(f * 0.29 + dx);
          return (
            <div key={id} style={{ ...full, WebkitMaskImage: m, maskImage: m, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
              <div style={{ ...full, filter: `brightness(${b}) blur(1.8px)` }}>{outside(jx * 2.2, jy * 2.2)}</div>
              {/* (r18) the glass still in the frame carries the plaster dust the blast threw at it: a pale film. The holes don't, so they read open */}
              <div style={{ ...full, background: 'rgb(200,190,172)', opacity: 0.3 }} />
              {/* the room reflected in the piece: the dark curtain and the wall, faint and soft, different in each tilt */}
              <Img src={staticFile(P + 'room.jpg')} style={{ ...full, transform: `scaleX(-1) translate(${dx * 14}px, ${dy * 10}px)`, filter: 'blur(3px) brightness(0.9)', opacity: 0.07, mixBlendMode: 'screen' }} />
              <div style={{ ...full, background: 'rgb(200,228,214)', mixBlendMode: 'multiply', opacity: 0.16 }} />
              {/* (r17) the sky's sheen across the glass, at each group's own angle, sliding as the camera moves */}
              <div style={{ ...full, mixBlendMode: 'screen', background: `linear-gradient(${id === 'A' ? 112 : 128}deg, rgba(255,248,232,0) ${22 + 30 * tu + dx}%, rgba(255,248,232,0.16) ${34 + 30 * tu + dx}%, rgba(255,248,232,0.03) ${44 + 30 * tu + dx}%, rgba(255,248,232,0) ${58 + 30 * tu + dx}%)` }} />
            </div>
          );
        })}
        {/* the glass's own shading, multiplied over the pieces (white everywhere else) */}
        <Img src={staticFile(P + 'room_shade.png')} style={{ ...full, mixBlendMode: 'multiply' }} />
        {/* the break edges and the cracks, seen through the glass's thickness: dark, in short broken runs */}
        <Img src={staticFile(P + 'room_edge.png')} style={{ ...full, opacity: 0.6 }} />
        {/* (r19) the radial cracks through the glass that is left, from a photograph of a cracked pane */}
        <Img src={staticFile(P + 'room_cracks.png')} style={{ ...full, opacity: 0.45 }} />
        {/* the shards still hanging in the holes: each refracts the scene behind it by its own tilt, a shade greener,
            with the glass's thickness at its edges (dark green inside, a bright cut face where it meets the light) */}
        <div style={{ ...full, ...mask }}>
          {shardsNow.map(({ pts, ctch, ph }, i) => {
            const poly = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
            const ox = 15 * Math.cos(ph * 23 + 0.3 * Math.sin(f * 0.07)), oy = 9 * Math.sin(ph * 17);
            return (
              <div key={i} style={{ ...full, clipPath: poly }}>
                <div style={{ ...full, filter: 'brightness(0.95) blur(0.6px)' }}>{outside(ox, oy)}</div>
                <div style={{ ...full, background: 'rgb(192,224,206)', mixBlendMode: 'multiply', opacity: 0.18 }} />
                <div style={{ ...full, background: 'rgb(255,250,236)', opacity: 0.02 + 0.7 * ctch }} />
                {/* (r21) a sheen sliding over the face as it turns: the shard catches the light rather than being outlined */}
                <div style={{ ...full, mixBlendMode: 'screen', background: `linear-gradient(${110 + 40 * Math.sin(ph * 9)}deg, rgba(255,248,230,0) ${30 + 40 * ((f * 0.006 + ph) % 1)}%, rgba(255,248,230,0.5) ${36 + 40 * ((f * 0.006 + ph) % 1)}%, rgba(255,248,230,0) ${44 + 40 * ((f * 0.006 + ph) % 1)}%)` }} />
                <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
                  {pts.map(([x0, y0], j) => {
                    if (j < 2) return null;                                           // the top: still part of the glass
                    const [x1, y1] = pts[(j + 1) % pts.length]; const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) + 1e-6;
                    const lit = Math.max(0, (dy * SUN2[0] - dx * SUN2[1]) / l);          // edge faces the light
                    const v = 0.5 + 0.5 * Math.sin(j * 2.7 + ph * 30);                  // each run its own weight
                    return (
                      <g key={j}>
                        <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="rgb(255,250,240)" strokeWidth={1.6} strokeOpacity={Math.min(1, 0.7 * Math.pow(lit, 2.2) * v + 0.8 * ctch)} />
                      </g>
                    );
                  })}
                </svg>
              </div>
            );
          })}
        </div>
        <div style={{ ...full, ...mask }}><canvas ref={airRef} width={1920} height={1080} style={full} /></div>
        <Img src={staticFile(P + 'room_spec.png')} style={{ ...full, mixBlendMode: 'screen', opacity: 0.85 + 0.15 * Math.sin(f * 0.21) }} />
        <Img src={staticFile(P + 'room_floor.png')} style={full} />
        {/* (r20) the only light in the room is the door: everything else falls into deep, warm shadow (scripts/r20_room_light.py) */}
        <Img src={staticFile(P + 'room_light.png')} style={{ ...full, mixBlendMode: 'multiply' }} />
        {/* where the shafts land on the floor, among the glass */}
        <div style={{ ...full, background: 'radial-gradient(ellipse 470px 90px at 800px 1030px, rgba(255,222,170,1) 0%, rgba(255,214,160,0.45) 55%, rgba(255,214,160,0) 100%)', opacity: (0.45 + 0.35 * (1 - haze)) * pulse, mixBlendMode: 'screen' }} />
        {/* the light spilling from the holes onto the frame and the wall around them */}
        <div style={{ ...full, filter: 'blur(28px)', opacity: 0.25 * pulse, mixBlendMode: 'screen' }}><div style={{ ...full, ...mask, background: 'rgb(255,226,182)' }} /></div>
        {/* the room's air is full of the dust, thicker toward the opening, drifting with the draft */}
        <div style={{ ...full, background: 'radial-gradient(ellipse 760px 700px at 1180px 520px, rgba(232,196,150,1) 0%, rgba(232,196,150,0.3) 60%, rgba(232,196,150,0) 100%)', opacity: 0.08 + 0.08 * haze, mixBlendMode: 'screen' }} />
        {/* the glints are on the glass and the floor */}
        <canvas ref={glintRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen' }} />
        <canvas ref={floorRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.6px)' }} />
        <canvas ref={fragRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.8px)' }} />
        {/* the curtains: solid cloth */}
        <canvas ref={curRef} width={1920} height={1080} style={full} />
        {/* (r21) the shafts are in the room's air, between the curtains and the lens: bright, edged beams full of moving dust */}
        <canvas ref={beamRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen', filter: 'blur(5px) sepia(0.35)', opacity: Math.min(1, (0.75 + 0.4 * (1 - haze)) * pulse) }} />
        <canvas ref={dustRef} width={1920} height={1080} style={full} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
      <AbsoluteFill style={{ background: '#000', opacity: fade }} />
    </AbsoluteFill>
  );
};
