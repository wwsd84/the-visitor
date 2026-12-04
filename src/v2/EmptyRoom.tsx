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
  const curRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null), airRef = useRef<HTMLCanvasElement>(null), glintRef = useRef<HTMLCanvasElement>(null);
  // the draft: one hard gust as the wave's wind arrives (the shot opens on it), then the air keeps coming in
  const whipAt = (t: number) => sstep(0, 6, t) * Math.exp(-Math.max(0, t - 6) / 22) * (1 + 0.25 * Math.sin(Math.max(0, t - 6) * 0.35));
  const whip = whipAt(f);
  const shardsNow = (SHARDS as number[][]).map((sd) => shardGeo(sd, f, whipAt(f - 2 - sd[5] * 4)));
  const gust = (t: number) => 0.6 + 0.4 * Math.sin(t * 0.045) * Math.sin(t * 0.017 + 1) + 0.25 * Math.sin(t * 0.11);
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
    // (r19) the plaster dust the blast blew in has settled in the curtains' lower folds and hems
    for (let y = 740; y < 1080; y += 3) {
      const t = Math.pow((y - 740) / 340, 1.4);
      g.fillStyle = `rgba(200,182,152,${0.32 * t * (0.75 + 0.25 * Math.sin(y * 0.07))})`;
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
      gl.addColorStop(0, `rgba(214,170,122,${0.1 * k})`); gl.addColorStop(1, 'rgba(214,170,122,0)');
      g.fillStyle = gl; g.fillRect(0, 0, 1920, 1080);
      // fade it along its length and toward its sides
      g.globalCompositeOperation = 'destination-in';
      const fd = g.createLinearGradient(x + w / 2, y, x + w / 2 + D[0] * L, y + h + D[1] * L);
      fd.addColorStop(0, 'rgba(0,0,0,0)'); fd.addColorStop(0.22, 'rgba(0,0,0,0.7)'); fd.addColorStop(0.5, 'rgba(0,0,0,0.5)'); fd.addColorStop(1, 'rgba(0,0,0,0)');   // (not over the panes themselves)
      g.fillStyle = fd; g.fillRect(0, 0, 1920, 1080);
      g.restore(); g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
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
      const lit = inShaft(x, y) ? 1 : 0.3;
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
      const tw = Math.pow(Math.max(0, Math.sin(ph * 40 + f * (floor ? 0.09 : 0.06) + x * 0.013)), 8);
      const a = (floor ? 0.7 : 0.8) * tw; if (a < 0.02) continue;
      const r = floor ? 5 : 7;
      // (r17) a soft round bloom, no star, no streak
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 2); gr.addColorStop(0, `rgba(255,248,236,${a * 0.55})`); gr.addColorStop(0.5, `rgba(255,244,226,${a * 0.25})`); gr.addColorStop(1, 'rgba(255,244,226,0)');
      g.fillStyle = gr; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    }
    // a hanging shard turned to the light flashes along its edge
    for (const { pts, ctch } of shardsNow) {
      if (ctch < 0.05) continue;
      const [x, y] = pts[Math.floor(pts.length / 3)], r = 16;
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.5); gr.addColorStop(0, `rgba(255,250,238,${0.75 * ctch})`); gr.addColorStop(0.4, `rgba(255,244,226,${ctch * 0.3})`); gr.addColorStop(1, 'rgba(255,244,226,0)');
      g.fillStyle = gr; g.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5);
    }
  }, [f, shardsNow]);

  const tu = ease(interpolate(f, [0, dur - 10], [0, 1], clamp));
  // the gust also shoves the camera once, a small hand-held recoil
  const sh = 12 * whip;
  // (r17) and drifts a little to the right as it pushes in, so the city moves against the window frame (parallax)
  const camX = -26 * tu, camY = -6 * tu, shX = sh * Math.sin(f * 2.1), shY = sh * 0.6 * Math.sin(f * 2.9 + 1);
  const xf = `translate(${shX + camX}px, ${shY + camY}px) scale(${1.06 + 0.16 * tu})`, xo = '57% 84%';   // (r19) anchored low: more of the floor and its glass stays in frame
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
  const plate = (flt: string) => <Img src={shock} style={{ position: 'absolute', left: 300, top: -30, width: 1780, height: 1001, filter: flt }} />;
  const dust = (v: number, op: number, sc: number, top: number, blur: number, i: number) => (
    <div style={{ position: 'absolute', left: -200, top: top - 300 * sc * 0.3, width: 2320, height: 300 * sc * 1.4, opacity: op * (1 + 0.25 * Math.sin(f * 0.03 + i)),
      backgroundImage: `url(${tex})`, backgroundRepeat: 'repeat-x', backgroundSize: `${2100 * sc}px ${300 * sc * 1.4}px`, backgroundPosition: `${-(f + 40 * (1 - Math.exp(-f / 12))) * v * 3 + i * 700}px 0px`,
      filter: `blur(${blur}px) brightness(1.08) sepia(0.5)` }} />
  );
  const par = (k: number, sc: number) => ({ ...full, transform: `translate(${-(camX + shX * 0.7) * k}px, ${-(camY + shY * 0.7) * k}px) scale(${1 - sc * tu})`, transformOrigin: '1230px 480px' });
  const outside = (dx: number, dy: number) => (
    <div style={{ ...full, transform: `translate(${dx}px, ${dy}px)` }}>
      <div style={{ ...full, background: 'linear-gradient(180deg, rgb(168,134,98) 0%, rgb(158,124,90) 55%, rgb(140,108,78) 100%)' }} />
      {/* far: the city at the horizon and the sky, pale and soft, its blacks lifted far into the haze */}
      <div style={par(0.92, 0.11)}>
        {plate('grayscale(0.7) sepia(0.9) brightness(0.62) contrast(0.32) blur(3px)')}
        <div style={{ ...full, background: 'linear-gradient(180deg, rgba(166,132,96,0.86) 0%, rgba(160,126,90,0.8) 50%, rgba(152,118,84,0.72) 75%, rgba(146,112,80,0.62) 100%)' }} />
        {dust(0.6, 0.6, 1.2, 300, 3, 0)}{dust(1.1, 0.45, 1.8, 620, 4, 2)}
      </div>
      {/* near: the roofs and streets below, with more of their contrast, fading out upward into the far layer */}
      <div style={{ ...par(0.62, 0.09), WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, transparent 46%, black 74%)', maskImage: 'linear-gradient(180deg, transparent 0%, transparent 46%, black 74%)' }}>
        {plate('grayscale(0.65) sepia(0.85) brightness(0.55) contrast(0.5) blur(1.6px)')}
        <div style={{ ...full, background: 'rgb(150,116,82)', opacity: 0.55 + 0.08 * sstep(0, 120, f) }} />
      </div>
      {/* near dust, between the window and the near roofs: big, soft, fast */}
      <div style={par(0.45, 0.07)}>{dust(3.6, 0.5, 2.8, 480, 6, 1)}{dust(2.4, 0.35, 3.6, 120, 8, 3)}</div>
      {/* the whole view through a brown veil: 31 ended in a dust-out a minute ago */}
      <div style={{ ...full, background: 'rgb(150,118,84)', opacity: 0.28 }} />
    </div>
  );
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: xf, transformOrigin: xo, filter: 'sepia(0.2) saturate(0.8) brightness(0.9) contrast(1.08)' }}>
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
        {/* the glints are on the glass and the floor: behind the curtains */}
        <canvas ref={glintRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen' }} />
        <canvas ref={curRef} width={1920} height={1080} style={full} />
        {/* (r18) light shafts through the broken panes, full of dust moving with the wind */}
        <canvas ref={beamRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen', filter: 'blur(12px) sepia(0.9) saturate(1.2)', opacity: 0.6 }} />
        {/* the room fills with a little of the dust */}
        {/* (r19) the light that comes in is dim, brown and diffuse: the day outside is a dust cloud */}
        <div style={{ ...full, background: 'rgb(220,196,164)', mixBlendMode: 'multiply' }} />
        {/* (r19) and the room's air is full of the dust: a warm veil, thicker toward the opening, drifting with the draft */}
        <div style={{ ...full, background: 'radial-gradient(ellipse at 62% 45%, rgba(186,156,120,1) 0%, rgba(170,142,108,0.6) 55%, rgba(150,124,94,0.35) 100%)', opacity: 0.16 + 0.06 * sstep(0, 40, f), mixBlendMode: 'screen' }} />
        <div style={{ ...full, backgroundImage: `url(${tex})`, backgroundSize: '2600px 1300px', backgroundPosition: `${-f * 1.4 - 300}px ${f * 0.35 - 100}px`, opacity: 0.16, mixBlendMode: 'screen', filter: 'blur(16px) sepia(0.8)' }} />
        <canvas ref={dustRef} width={1920} height={1080} style={full} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
      <AbsoluteFill style={{ background: '#000', opacity: fade }} />
    </AbsoluteFill>
  );
};
