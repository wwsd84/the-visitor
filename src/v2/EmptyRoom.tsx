import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';
import GLINTS from './room_glints.json';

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
  const curRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null), airRef = useRef<HTMLCanvasElement>(null), glintRef = useRef<HTMLCanvasElement>(null);
  // the draft: one hard gust as the wave's wind arrives (the shot opens on it), then the air keeps coming in
  const whipAt = (t: number) => sstep(0, 6, t) * Math.exp(-Math.max(0, t - 6) / 22) * (1 + 0.25 * Math.sin(Math.max(0, t - 6) * 0.35));
  const whip = whipAt(f);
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
    g.globalCompositeOperation = 'source-over';
  }, [f, cur, curR, whip]);

  // dust in the room: fine specks drifting in on the draft, bright where they cross the light, a few soft ones near the lens
  const motes = useMemo(() => { const r = rng(5); return Array.from({ length: 260 }, () => { const near = r() < 0.12; return { x: 700 + r() * 900, y: 80 + r() * 900, life: 90 + r() * 140, off: r(), s: near ? 6 + r() * 10 : 0.8 + r() * 1.8, a: near ? 0.08 + r() * 0.1 : 0.35 + r() * 0.5, dx: -(120 + r() * 520), dy: 30 + r() * 220, near }; }); }, []);
  useLayoutEffect(() => {
    const g = dustRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const m of motes) {
      const ph = (f / m.life + m.off) % 1;
      const run = ph + 0.25 * (1 - Math.exp(-f / 10)); // the gust carries them fast at first
      const x = m.x + m.dx * run + 6 * Math.sin(f * 0.05 + m.off * 9), y = m.y + m.dy * run + 4 * Math.sin(f * 0.07 + m.off * 7);
      const lit = inShaft(x, y) ? 1 : 0.18;
      const a = m.a * Math.sin(Math.PI * ph) * lit;
      if (a < 0.01) continue;
      if (m.near) {
        const gr = g.createRadialGradient(x, y, 0, x, y, m.s); gr.addColorStop(0, `rgba(240,226,204,${a})`); gr.addColorStop(1, 'rgba(240,226,204,0)');
        g.fillStyle = gr; g.fillRect(x - m.s, y - m.s, 2 * m.s, 2 * m.s);
      } else { g.fillStyle = `rgba(246,236,218,${a})`; g.beginPath(); g.arc(x, y, m.s, 0, Math.PI * 2); g.fill(); }
    }
  }, [f, motes, whip]);

  // beyond the window: grit and paper in the dust, at three depths (far: fine and slow; near: larger, faster, soft)
  const debris = useMemo(() => { const r = rng(17); return Array.from({ length: 150 }, () => { const d = r(); return { x: r() * 2400, y: 60 + r() * 900, d, s: d < 0.5 ? 0.8 + r() * 1.2 : d < 0.85 ? 1.5 + r() * 2.5 : 4 + r() * 6, v: d < 0.5 ? 2 + r() * 2 : d < 0.85 ? 5 + r() * 5 : 12 + r() * 10, wob: r() * 6, dark: r() < 0.6 }; }); }, []);
  useLayoutEffect(() => {
    const g = airRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const q of debris) {
      const x = ((q.x - q.v * (f + 30 * (1 - Math.exp(-f / 12)))) % 2400 + 2400) % 2400 - 240, y = q.y + 18 * Math.sin(f * 0.05 * (1 + q.d) + q.wob) + q.v * 0.25 * f * 0.3;
      if (x < 900 || x > 1560) continue;
      const a = q.d < 0.5 ? 0.35 : q.d < 0.85 ? 0.45 : 0.3;
      g.fillStyle = q.dark ? `rgba(70,62,54,${a})` : `rgba(240,232,216,${a})`;
      if (q.d > 0.85) { g.save(); g.filter = 'blur(2px)'; }
      g.beginPath(); g.ellipse(x, y, q.s * 1.3, q.s * 0.8, q.wob + f * 0.1, 0, Math.PI * 2); g.fill();
      if (q.d > 0.85) g.restore();
    }
  }, [f, debris]);

  useLayoutEffect(() => {
    // glints: a broken edge or a piece on the floor turns to the light for a moment as the camera moves
    const g = glintRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const [x, y, ph, floor] of GLINTS as number[][]) {
      const tw = Math.pow(Math.max(0, Math.sin(ph * 40 + f * (floor ? 0.09 : 0.06) + x * 0.013)), 8);
      const a = (floor ? 1 : 0.9) * tw; if (a < 0.02) continue;
      const r = floor ? 6 : 8;
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.4); gr.addColorStop(0, `rgba(255,252,244,${a})`); gr.addColorStop(0.25, `rgba(255,246,230,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,246,230,0)');
      g.fillStyle = gr; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
      g.fillStyle = `rgba(255,255,250,${a * 0.25})`; g.fillRect(x - r * 1.1, y - 0.5, r * 2.2, 1);
    }
  }, [f]);

  const tu = ease(interpolate(f, [0, dur - 10], [0, 1], clamp));
  // the gust also shoves the camera once, a small hand-held recoil
  const sh = 12 * whip;
  const xf = `translate(${sh * Math.sin(f * 2.1)}px, ${sh * 0.6 * Math.sin(f * 2.9 + 1)}px) scale(${1.06 + 0.16 * tu})`, xo = '57% 46%';
  const fade = interpolate(f, [dur - 16, dur - 1], [0, 1], clamp);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  const panes = `url(${staticFile(P + 'room_panes.png')})`;
  const mask: React.CSSProperties = { WebkitMaskImage: panes, maskImage: panes, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' };
  // the outside: the same city as 31 (the shock-wave plate), seconds later, through the dust the wave raised. It is
  // far away, so it grows less than the room as the camera pushes in. The dust rolls past in three layers at three speeds
  const tex = staticFile('assets/archive/use/haboob_tex.jpg');
  const outside = (dx: number, dy: number) => (
    <div style={{ ...full, transform: `translate(${dx}px, ${dy}px) scale(${1 - 0.09 * tu})`, transformOrigin: '1230px 480px' }}>
      <div style={{ ...full, background: 'linear-gradient(180deg, rgb(206,196,178) 0%, rgb(196,184,164) 55%, rgb(170,156,136) 100%)' }} />
      <Img src={staticFile('assets/ph/plates/shock.jpg')} style={{ position: 'absolute', left: 380, top: -20, width: 1600, height: 900, filter: 'grayscale(0.5) sepia(0.45) brightness(0.5) contrast(0.95) blur(1.4px)', opacity: 0.9 }} />
      {/* the far air: the city fades into it with distance, the tower stands out of it */}
      <div style={{ ...full, background: 'linear-gradient(180deg, rgba(208,196,176,0.5) 0%, rgba(204,192,172,0.3) 50%, rgba(196,182,160,0.42) 100%)' }} />
      {([[0.55, 0.45, 0.9, 120], [1.3, 0.35, 1.6, 340], [3.2, 0.3, 2.6, 520]] as const).map(([v, op, sc, top], i) => (
        <div key={i} style={{ position: 'absolute', left: 0, top: top - 300 * sc * 0.3, width: 1920, height: 300 * sc * 1.4, opacity: op * (1 + 0.25 * Math.sin(f * 0.03 + i)),
          backgroundImage: `url(${tex})`, backgroundRepeat: 'repeat-x', backgroundSize: `${2100 * sc}px ${300 * sc * 1.4}px`, backgroundPosition: `${-(f + 40 * (1 - Math.exp(-f / 12))) * v * 3}px 0px`,
          filter: `blur(${1 + i * 2}px) brightness(1.05)`, mixBlendMode: i === 2 ? 'screen' : 'normal' }} />
      ))}
    </div>
  );
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: xf, transformOrigin: xo, filter: 'sepia(0.2) saturate(0.8) brightness(0.9) contrast(1.08)' }}>
        <Img src={staticFile(P + 'room_clean.jpg')} style={full} />
        {/* the holes: no glass between the room and the day, the outside air rolling past, thick with dust */}
        <div style={{ ...full, ...mask }}>{outside(0, 0)}</div>
        {/* what is left of the glass: no outline, no drawn crack. Each piece shows the scene behind it shifted by its
            own refraction (two groups of pieces at two tilts, loose in the frame, trembling in the draft), a shade
            darker and greener, as soft as the photograph; only the break edges facing the light catch it */}
        {([['A', 6, -3, 0.97], ['B', -4, 5, 0.92]] as const).map(([id, dx, dy, b]) => {
          const m = `url(${staticFile(P + `room_rem${id}.png`)})`;
          const jx = dx + 0.8 * Math.sin(f * 0.37 + dy), jy = dy + 0.6 * Math.sin(f * 0.29 + dx);
          return (
            <div key={id} style={{ ...full, WebkitMaskImage: m, maskImage: m, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
              <div style={{ ...full, filter: `brightness(${b}) blur(0.8px)` }}>{outside(jx * 2.2, jy * 2.2)}</div>
              {/* the room reflected in the piece: the dark curtain and the wall, faint and soft, different in each tilt */}
              <Img src={staticFile(P + 'room.jpg')} style={{ ...full, transform: `scaleX(-1) translate(${dx * 14}px, ${dy * 10}px)`, filter: 'blur(3px) brightness(0.9)', opacity: 0.14, mixBlendMode: 'screen' }} />
              <div style={{ ...full, background: 'rgb(200,228,214)', mixBlendMode: 'multiply', opacity: 0.32 }} />
            </div>
          );
        })}
        {/* the glass's own shading, multiplied over the pieces (white everywhere else) */}
        <Img src={staticFile(P + 'room_shade.png')} style={{ ...full, mixBlendMode: 'multiply' }} />
        {/* the break edges and the cracks, seen through the glass's thickness: dark, in short broken runs */}
        <Img src={staticFile(P + 'room_edge.png')} style={full} />
        <div style={{ ...full, ...mask }}><canvas ref={airRef} width={1920} height={1080} style={full} /></div>
        <Img src={staticFile(P + 'room_spec.png')} style={{ ...full, mixBlendMode: 'screen', opacity: 0.85 + 0.15 * Math.sin(f * 0.21) }} />
        <Img src={staticFile(P + 'room_floor.png')} style={full} />
        {/* the light coming through the opening: a wedge of dusty air down to the floor */}
        <div style={{ ...full, mixBlendMode: 'screen', clipPath: `polygon(${SHAFT.map(([x, y]) => `${x}px ${y}px`).join(',')})`, filter: 'blur(26px)',
          background: 'linear-gradient(215deg, rgba(236,222,198,0.3) 10%, rgba(236,222,198,0.12) 55%, rgba(236,222,198,0.03) 90%)', opacity: 0.85 + 0.15 * Math.sin(f * 0.07) }} />
        {/* the glints are on the glass and the floor: behind the curtains */}
        <canvas ref={glintRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen' }} />
        <canvas ref={curRef} width={1920} height={1080} style={full} />
        {/* the room fills with a little of the dust */}
        <div style={{ ...full, background: 'rgba(206,192,170,1)', opacity: 0.04 + 0.06 * sstep(0, 40, f), mixBlendMode: 'screen' }} />
        <canvas ref={dustRef} width={1920} height={1080} style={full} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
      <AbsoluteFill style={{ background: '#000', opacity: fade }} />
    </AbsoluteFill>
  );
};
