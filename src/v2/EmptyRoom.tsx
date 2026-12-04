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
  const cur = useImg(P + 'room_curtains.png');
  const curRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null), airRef = useRef<HTMLCanvasElement>(null), glintRef = useRef<HTMLCanvasElement>(null);
  const airA = useRef<HTMLCanvasElement>(null), airB = useRef<HTMLCanvasElement>(null);
  // the draft: one hard gust as the wave's wind arrives (the shot opens on it), then the air keeps coming in
  const whip = sstep(0, 5, f) * Math.exp(-Math.max(0, f - 5) / 13);
  const gust = (t: number) => 0.6 + 0.4 * Math.sin(t * 0.045) * Math.sin(t * 0.017 + 1) + 0.25 * Math.sin(t * 0.11);
  useLayoutEffect(() => {
    // the left curtain, row by row (1px rows, so no steps): the edge on the wall is held where it hangs, the cloth is
    // thrown out across the opening and into the room, the hem most; a ripple runs down the folds. They only ever widen
    // over the window, so nothing a curtain covered in the photograph is uncovered.
    const g = curRef.current?.getContext('2d'); if (!g || !cur) return;
    g.clearRect(0, 0, 1920, 1080);
    for (let y = 60; y < 1080; y++) {
      const k = Math.pow(y / 1080, 1.4);
      const rip = 0.55 * Math.sin(f * 0.16 - y * 0.012) + 0.45 * Math.sin(f * 0.09 - y * 0.005 + 1.3);
      // the wind keeps coming through the open frame: the cloth stays blown out into the room and keeps working
      const throw_ = 0.2 + 0.17 * gust(f - y * 0.04) + 0.06 * (1 + rip) + 0.42 * whip * (0.9 + 0.1 * Math.sin(y * 0.004 - f * 0.3));
      const lift = k * (24 + 18 * gust(f - y * 0.02) + 46 * whip);
      g.drawImage(cur, 560, y, 380, 1, 560, y - lift, 380 * (1 + k * throw_), 2);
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
  }, [f, cur, whip]);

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

  useLayoutEffect(() => {
    // the outside air through the holes: dust the wave raised, rolling past, lit by the day
    const g = airRef.current?.getContext('2d'); if (!g) return;
    const W = 96, H = 54, img = g.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = i / W, v = j / H;
      const n = 0.5 + 0.25 * Math.sin(u * 9 - f * 0.05 + Math.sin(v * 5 + f * 0.02)) + 0.25 * Math.sin(v * 7 + u * 3 + f * 0.035) * Math.sin(u * 13 - f * 0.07);
      const m = (j * W + i) * 4; img.data[m] = 214; img.data[m + 1] = 200; img.data[m + 2] = 176; img.data[m + 3] = 255 * (0.08 + 0.26 * n);
    }
    g.putImageData(img, 0, 0);
    for (const r of [airA, airB]) r.current?.getContext('2d')?.putImageData(img, 0, 0);
  }, [f]);

  useLayoutEffect(() => {
    // glints: a broken edge or a piece on the floor turns to the light for a moment as the camera moves
    const g = glintRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    for (const [x, y, ph, floor] of GLINTS as number[][]) {
      const tw = Math.pow(Math.max(0, Math.sin(ph * 40 + f * (floor ? 0.09 : 0.06) + x * 0.013)), 14);
      const a = (floor ? 0.85 : 0.7) * tw; if (a < 0.02) continue;
      const r = floor ? 5 : 7;
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.4); gr.addColorStop(0, `rgba(255,252,244,${a})`); gr.addColorStop(0.25, `rgba(255,246,230,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,246,230,0)');
      g.fillStyle = gr; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
      g.fillStyle = `rgba(255,255,250,${a * 0.25})`; g.fillRect(x - r * 1.1, y - 0.5, r * 2.2, 1);
    }
  }, [f]);

  const tu = ease(interpolate(f, [0, dur - 10], [0, 1], clamp));
  // the gust also shoves the camera once, a small hand-held recoil
  const sh = 7 * whip;
  const xf = `translate(${sh * Math.sin(f * 2.1)}px, ${sh * 0.6 * Math.sin(f * 2.9 + 1)}px) scale(${1.06 + 0.16 * tu})`, xo = '57% 46%';
  const fade = interpolate(f, [dur - 16, dur - 1], [0, 1], clamp);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  const panes = `url(${staticFile(P + 'room_panes.png')})`;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: xf, transformOrigin: xo, filter: 'sepia(0.2) saturate(0.8) brightness(0.9) contrast(1.08)' }}>
        <Img src={staticFile(P + 'room_clean.jpg')} style={full} />
        {/* the holes: no glass between the room and the day, the outside air rolling past, thick with dust */}
        <div style={{ ...full, WebkitMaskImage: panes, maskImage: panes, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
          <canvas ref={airRef} width={96} height={54} style={{ ...full, filter: 'blur(18px)' }} />
        </div>
        {/* what is left of the glass: no outline, no drawn crack. Each piece shows the scene behind it shifted by its
            own refraction (two groups of pieces at two tilts, loose in the frame, trembling in the draft), a shade
            darker and greener, as soft as the photograph; only the break edges facing the light catch it */}
        {([['A', 6, -3, 0.93, airA], ['B', -4, 5, 0.9, airB]] as const).map(([id, dx, dy, b, ref]) => {
          const m = `url(${staticFile(P + `room_rem${id}.png`)})`;
          const jx = dx + 0.8 * Math.sin(f * 0.37 + dy), jy = dy + 0.6 * Math.sin(f * 0.29 + dx);
          return (
            <div key={id} style={{ ...full, WebkitMaskImage: m, maskImage: m, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
              <div style={{ ...full, transform: `translate(${jx}px, ${jy}px)`, filter: `brightness(${b}) blur(0.8px)` }}>
                <Img src={staticFile(P + 'room_clean.jpg')} style={full} />
                <div style={{ ...full, WebkitMaskImage: panes, maskImage: panes, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
                  <canvas ref={ref} width={96} height={54} style={{ ...full, filter: 'blur(18px)' }} />
                </div>
              </div>
              {/* the room reflected in the piece: the dark curtain and the wall, faint and soft, different in each tilt */}
              <Img src={staticFile(P + 'room.jpg')} style={{ ...full, transform: `scaleX(-1) translate(${dx * 14}px, ${dy * 10}px)`, filter: 'blur(2.5px) brightness(0.85)', opacity: 0.3 }} />
              <div style={{ ...full, background: 'rgb(220,236,228)', mixBlendMode: 'multiply', opacity: 0.3 }} />
            </div>
          );
        })}
        {/* the glass's own shading, multiplied over the pieces (white everywhere else) */}
        <Img src={staticFile(P + 'room_shade.png')} style={{ ...full, mixBlendMode: 'multiply' }} />
        {/* the dust outside takes the glare off the day: the opening is bright but no longer blank */}
        <div style={{ ...full, WebkitMaskImage: panes, maskImage: panes, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', background: 'rgb(214,204,188)', mixBlendMode: 'multiply' }} />
        <Img src={staticFile(P + 'room_spec.png')} style={{ ...full, mixBlendMode: 'screen', opacity: 0.8 + 0.2 * Math.sin(f * 0.21) }} />
        <Img src={staticFile(P + 'room_floor.png')} style={full} />
        {/* the light coming through the opening: a wedge of dusty air down to the floor */}
        <div style={{ ...full, mixBlendMode: 'screen', clipPath: `polygon(${SHAFT.map(([x, y]) => `${x}px ${y}px`).join(',')})`, filter: 'blur(26px)',
          background: 'linear-gradient(215deg, rgba(236,222,198,0.3) 10%, rgba(236,222,198,0.12) 55%, rgba(236,222,198,0.03) 90%)', opacity: 0.85 + 0.15 * Math.sin(f * 0.07) }} />
        <canvas ref={curRef} width={1920} height={1080} style={full} />
        {/* the room fills with a little of the dust */}
        <div style={{ ...full, background: 'rgba(206,192,170,1)', opacity: 0.04 + 0.06 * sstep(0, 40, f), mixBlendMode: 'screen' }} />
        <canvas ref={glintRef} width={1920} height={1080} style={{ ...full, mixBlendMode: 'screen' }} />
        <canvas ref={dustRef} width={1920} height={1080} style={full} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
      <AbsoluteFill style={{ background: '#000', opacity: fade }} />
    </AbsoluteFill>
  );
};
