import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';
import GLINTS from './room_glints.json';
import SHARDS from './room_shards.json';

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

// the light through the door: a wedge of dusty air from the panes down to the floor on the left
const SHAFT: [number, number][] = [[980, 110], [1490, 110], [1480, 900], [1180, 1080], [330, 1080], [700, 620]];
const inShaft = (x: number, y: number) => {
  let c = false;
  for (let i = 0, j = SHAFT.length - 1; i < SHAFT.length; j = i++) {
    const [xi, yi] = SHAFT[i], [xj, yj] = SHAFT[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

export const ShotEmptyRoom: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const cur = useImg(P + 'room_curtains.png'), curR = useImg(P + 'room_curtainR.png');   // curR: the right one, its hem line cleaned
  const beamRef = useRef<HTMLCanvasElement>(null), beamTex = useImg('assets/archive/use/haboob_tex.jpg');
  const beam2Ref = useRef<HTMLCanvasElement>(null), curRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null), airRef = useRef<HTMLCanvasElement>(null), glintRef = useRef<HTMLCanvasElement>(null);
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
      const sR = kR * (34 * wR + 10 * gust(f - 5 + 30 - y * 0.03) + 5 * Math.sin(f * 0.13 - y * 0.01 + 1));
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
    const g = beamRef.current?.getContext('2d'); if (!g || !beamTex) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 1920, 1080);
    const D: [number, number] = [-0.5, 0.87];
    const PANES: [number, number, number, number, number][] = [[1232, 99, 265, 597, 1], [972, 104, 231, 565, 0.85], [965, 680, 211, 230, 0.7], [1217, 710, 199, 226, 0.75]];
    for (const [x, y, w, h, k] of PANES) {
      const L = 900;
      const poly: [number, number][] = [[x, y], [x + w, y], [x + w + D[0] * L, y + h + D[1] * L], [x + D[0] * L, y + h + D[1] * L]];
      g.save();
      g.beginPath(); poly.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.clip();
      // the dust: the texture twice, at two scales and speeds, drifting down-left with the draft
      for (const [sc, v, al] of [[0.9, 2.2, 0.55], [1.7, 4.5, 0.4]] as const) {
        const pat = g.createPattern(beamTex, 'repeat'); if (!pat) continue;
        const t = (f + 30 * (1 - Math.exp(-f / 12))) * v;
        pat.setTransform(new DOMMatrix().translateSelf(-t * 0.9 + x, t * 0.5 + y * 0.3).scaleSelf(sc, sc * 1.6).rotateSelf(-60));
        g.globalAlpha = al * k; g.fillStyle = pat; g.fillRect(0, 0, 1920, 1080);
      }
      // the beam's own glow
      g.globalAlpha = 1;
      const gl = g.createLinearGradient(x + w / 2, y + h / 2, x + w / 2 + D[0] * L, y + h / 2 + D[1] * L);
      gl.addColorStop(0, `rgba(244,204,150,${0.2 * k})`); gl.addColorStop(1, 'rgba(244,204,150,0)');
      g.fillStyle = gl; g.fillRect(0, 0, 1920, 1080);
      // fade it along its length and toward its sides
      g.globalCompositeOperation = 'destination-in';
      const fd = g.createLinearGradient(x + w / 2, y, x + w / 2 + D[0] * L, y + h + D[1] * L);
      fd.addColorStop(0, 'rgba(0,0,0,0)'); fd.addColorStop(0.22, 'rgba(0,0,0,0.7)'); fd.addColorStop(0.5, 'rgba(0,0,0,0.5)'); fd.addColorStop(1, 'rgba(0,0,0,0)');   // (not over the panes themselves)
      g.fillStyle = fd; g.fillRect(0, 0, 1920, 1080);
      g.restore(); g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
    const g2 = beam2Ref.current?.getContext('2d'); if (g2 && beamRef.current) { g2.clearRect(0, 0, 1920, 1080); g2.drawImage(beamRef.current, 0, 0); }
  }, [f, beamTex]);

  // (round 17) dust in the room, backlit and out of focus: soft warm discs, never points. Three depths: far ones small and
  // soft, mid ones larger and fainter, a few near the lens big, faint and very blurred. They drift slowly with the draft
  // and glow where they cross the light from the opening. Some come in through the opening itself and drift toward the lens
  const motes = useMemo(() => { const r = rng(5); return Array.from({ length: 150 }, () => {
    const d = r(); const depth = d < 0.6 ? 0 : d < 0.9 ? 1 : 2;
    return { x: 600 + r() * 1100, y: 60 + r() * 960, life: 160 + r() * 200, off: r(), depth,
      s: depth === 0 ? 2.5 + r() * 2.5 : depth === 1 ? 7 + r() * 8 : 28 + r() * 40,
      a: depth === 0 ? 0.22 + r() * 0.2 : depth === 1 ? 0.09 + r() * 0.08 : 0.03 + r() * 0.03,
      dx: -(40 + r() * 160) * (1 + depth * 0.8), dy: 10 + r() * 70, wob: r() * 6 };
  }); }, []);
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
      const lit = inShaft(x, y) ? 1.7 : 0.2;   // (r20) caught in the shafts, lost in the shadow
      const a = m.a * Math.sin(Math.PI * ph) * lit;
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
  }, [f, motes, whip, inflow]);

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
  const haze = 0.82 - 0.32 * sstep(0, 90, f) + 0.3 * sstep(108, 160, f);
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
        {dust(0.5, 0.55 * haze, 1.3, 250, 3, 0)}{dust(1.0, 0.5 * haze, 1.9, 540, 4, 2)}
      </div>
      {/* near: the roofs and streets below, half-read through the dust, fading out upward into the far layer */}
      <div style={{ ...par(0.62, 0.04), WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, transparent 58%, black 76%)', maskImage: 'linear-gradient(180deg, transparent 0%, transparent 58%, black 76%)' }}>
        {plate('grayscale(0.4) sepia(0.6) brightness(0.62) contrast(1.25) blur(0.8px)')}
        <div style={{ ...full, background: 'rgb(214,174,128)', opacity: 0.2 + 0.32 * haze }} />
      </div>
      {/* near dust, between the window and the near roofs: big, soft, fast */}
      <div style={par(0.45, 0.03)}>{dust(3.2, 0.38 * haze, 2.8, 480, 6, 1)}{dust(2.2, 0.28 * haze, 3.6, 120, 8, 3)}{darkDust(2.6, 0.3 * sstep(100, 165, f), 3.4, 280, 6, 4)}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: xf, transformOrigin: xo, filter: 'sepia(0.22) saturate(0.95) contrast(1.16)' }}>
        <Img src={staticFile(P + 'room_after.jpg')} style={full} />   {/* (r18) with the aftermath: glass, plaster dust, cracks (scripts/r18_room_aftermath.py) */}
        {/* the holes: no glass between the room and the day, the outside air rolling past, thick with dust */}
        <div style={{ ...full, ...mask }}>{outside(0, 0)}</div>
        {/* what is left of the glass: no outline, no drawn crack. Each piece shows the scene behind it shifted by its
            own refraction (two groups of pieces at two tilts, loose in the frame, trembling in the draft), a shade
            darker and greener, as soft as the photograph; only the break edges facing the light catch it */}
        {([['A', 7, -4, 0.97], ['B', -6, 5, 0.93]] as const).map(([id, dx, dy, b]) => {
          const m = `url(${staticFile(P + `room_rem${id}.png`)})`;
          const jx = dx + 0.8 * Math.sin(f * 0.37 + dy), jy = dy + 0.6 * Math.sin(f * 0.29 + dx);
          return (
            <div key={id} style={{ ...full, WebkitMaskImage: m, maskImage: m, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
              <div style={{ ...full, filter: `brightness(${b}) blur(1.8px)` }}>{outside(jx * 2.2, jy * 2.2)}</div>
              {/* (r18) the glass still in the frame carries the plaster dust the blast threw at it: a pale film. The holes don't, so they read open */}
              <div style={{ ...full, background: 'rgb(222,214,198)', opacity: 0.2 }} />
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
        <Img src={staticFile(P + 'room_edge.png')} style={full} />
        {/* (r19) the radial cracks through the glass that is left, from a photograph of a cracked pane */}
        <Img src={staticFile(P + 'room_cracks.png')} style={full} />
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
                <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
                  {pts.map(([x0, y0], j) => {
                    if (j < 2) return null;                                           // the top: still part of the glass
                    const [x1, y1] = pts[(j + 1) % pts.length]; const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) + 1e-6;
                    const lit = Math.max(0, (dy * SUN2[0] - dx * SUN2[1]) / l);          // edge faces the light
                    const v = 0.5 + 0.5 * Math.sin(j * 2.7 + ph * 30);                  // each run its own weight
                    return (
                      <g key={j}>
                        <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="rgb(124,134,128)" strokeWidth={4} strokeOpacity={0.3 * v * v} strokeDasharray={`${6 + 10 * v} ${3 + 6 * (1 - v)}`} />
                        <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="rgb(244,250,246)" strokeWidth={2.2} strokeOpacity={Math.min(1, 0.03 + 0.95 * Math.pow(lit, 1.6) * v + 0.8 * ctch)} />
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
        <div style={{ ...full, background: 'radial-gradient(ellipse 430px 80px at 780px 1035px, rgba(255,222,170,1) 0%, rgba(255,214,160,0.4) 55%, rgba(255,214,160,0) 100%)', opacity: (0.32 + 0.3 * (1 - haze)) * pulse, mixBlendMode: 'screen' }} />
        {/* (r18) light shafts through the broken panes, full of dust moving with the wind; brighter when the dust outside thins */}
        <canvas ref={beamRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen', filter: 'blur(8px) sepia(0.55)', opacity: (0.5 + 0.55 * (1 - haze)) * pulse }} />
        {/* the room's air is full of the dust, thicker toward the opening, drifting with the draft */}
        <div style={{ ...full, background: 'radial-gradient(ellipse 760px 700px at 1180px 520px, rgba(232,196,150,1) 0%, rgba(232,196,150,0.3) 60%, rgba(232,196,150,0) 100%)', opacity: 0.1 + 0.1 * haze, mixBlendMode: 'screen' }} />
        <div style={{ ...full, backgroundImage: `url(${tex})`, backgroundSize: '2600px 1300px', backgroundPosition: `${-f * 1.4 - 300}px ${f * 0.35 - 100}px`, opacity: 0.08 + 0.08 * haze, mixBlendMode: 'screen', filter: 'blur(14px) sepia(0.8)' }} />
        {/* the glints are on the glass and the floor */}
        <canvas ref={glintRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen' }} />
        <canvas ref={fragRef} width={1920} height={1080} style={{ ...full, filter: 'blur(0.8px)' }} />
        <canvas ref={dustRef} width={1920} height={1080} style={full} />
        {/* the curtains in front of it all: solid cloth */}
        <canvas ref={curRef} width={1920} height={1080} style={full} />
        <canvas ref={beam2Ref} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen', filter: 'blur(14px) sepia(0.55)', opacity: (0.18 + 0.2 * (1 - haze)) * pulse }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
      <AbsoluteFill style={{ background: '#000', opacity: fade }} />
    </AbsoluteFill>
  );
};
