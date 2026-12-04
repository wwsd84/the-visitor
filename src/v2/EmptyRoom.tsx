import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';
import { BrokenPanes } from './PlateShots';

/**
 * 32, rebuilt (round 10): the same room as 29, after the shock wave. "But the rooms behind them are empty."
 * The glass is gone: a jagged fringe is left in each frame, the curtains move in the air now coming straight through,
 * dust drifts in, and the glass lies across the floor. The camera starts low on the floor and tilts up to the window.
 * The curtains are cut from the plate (scripts/r10_room_curtains.py) and swayed strip by strip over a plate with them
 * painted out; the floor glass is drawn as broken edges and glints, not as flat pieces.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const useImg = (file: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender(file));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = staticFile(file); }, [file, h]);
  return img;
};

export const ShotEmptyRoom: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const cur = useImg('assets/ph/plates/room_curtains.png');
  const curRef = useRef<HTMLCanvasElement>(null), glassRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null);
  // the draft: gusts through the empty frame
  const gust = (t: number) => 0.6 + 0.4 * Math.sin(t * 0.045) * Math.sin(t * 0.017 + 1) + 0.25 * Math.sin(t * 0.11);
  useLayoutEffect(() => {
    const g = curRef.current?.getContext('2d'); if (!g || !cur) return;
    g.clearRect(0, 0, 1920, 1080);
    const STRIP = 6;
    for (const side of [0]) { // the left curtain: the draft catches it (the right one hangs as photographed, in the plate)
      const x0 = side ? 1000 : 0, w = side ? 920 : 1000;
      for (let y = 0; y < 1080; y += STRIP) {
        const k = Math.pow(y / 1080, 1.7); // the hem moves, the rail holds
        const wave = Math.sin(f * 0.13 + y * 0.009 + side * 2) * 0.6 + Math.sin(f * 0.07 - y * 0.004 + side) * 0.4;
        // the air pushes the cloth into the room; its hem swings across the opening (always over the window, so the cloth
        // never uncovers what was behind it in the photograph)
        const dx = k * (gust(f + side * 40) * 22 * (side ? -1 : 1) + 10 * wave + 10 * (side ? -1 : 1));
        const sx = 1 + k * 0.04 * gust(f); // billowing: the cloth fills out
        g.drawImage(cur, x0, y, w, STRIP + 1, x0 + dx - (sx - 1) * w * 0.5, y - k * 6 * gust(f), w * sx, STRIP + 1);
      }
    }
  }, [f, cur]);
  // the glass on the floor: pieces as edges and glints (most of it landed within a couple of metres of the window)
  const shards = useMemo(() => { const r = rng(32); return Array.from({ length: 520 }, () => {
    const u = r(), v = Math.pow(r(), 0.7); // v: 0 at the sill, 1 near the camera
    const y = 960 + v * 160 + (r() - 0.5) * 10, x = 360 + u * 800 + (u - 0.5) * v * 500;
    const s = (3 + r() * r() * 22) * (0.6 + v * 0.9); const n = 3 + Math.floor(r() * 3); const a0 = r() * 6.28;
    const pts = Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * 6.28 + (r() - 0.5) * 1.2, rr = s * (0.4 + r() * 0.8); return [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.32]; });
    return { pts, ph: r() * 6.28, sp: 0.02 + r() * 0.05, edge: 0.25 + r() * 0.5 }; }); }, []);
  useLayoutEffect(() => {
    const g = glassRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1200);
    for (const s of shards) {
      const p = s.pts; const tw = Math.max(0, Math.sin(s.ph + f * s.sp)) ** 12;
      g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.closePath();
      g.fillStyle = 'rgba(210,225,230,0.07)'; g.fill();
      g.strokeStyle = `rgba(20,24,26,${0.35 * s.edge})`; g.lineWidth = 1.2; g.save(); g.translate(0.8, 1.2); g.stroke(); g.restore();
      g.strokeStyle = `rgba(240,248,255,${s.edge * (0.5 + 0.5 * tw)})`; g.lineWidth = 0.9; g.stroke();
      if (tw > 0.3) { const [x, y] = p[0]; const gr = g.createRadialGradient(x, y, 0, x, y, 9); gr.addColorStop(0, `rgba(255,255,255,${tw})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - 9, y - 9, 18, 18); }
    }
  }, [f, shards]);
  // dust drifting in through the empty frame, catching the light
  const motes = useMemo(() => { const r = rng(5); return Array.from({ length: 90 }, () => ({ x: 980 + r() * 420, y: 120 + r() * 780, life: 120 + r() * 120, off: r(), s: 40 + r() * 140, a: 0.06 + r() * 0.1, dx: -(80 + r() * 380), dy: 40 + r() * 160 })); }, []);
  useLayoutEffect(() => {
    const g = dustRef.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 960, 540);
    for (const m of motes) {
      const ph = ((f / m.life) + m.off) % 1; const x = (m.x + m.dx * ph) / 2, y = (m.y + m.dy * ph) / 2, r = (m.s * (0.5 + ph)) / 2;
      const a = m.a * Math.sin(Math.PI * ph);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(230,214,190,${a})`); gr.addColorStop(1, 'rgba(230,214,190,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }, [f, motes]);

  const tu = ease(interpolate(f, [0, dur - 10], [0, 1], clamp));
  const xf = `scale(${1.45 - 0.2 * tu})`, xo = `58% ${97 - 50 * tu}%`;
  const fade = interpolate(f, [dur - 16, dur - 1], [0, 1], clamp);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <filter id="er-billow" x="-20%" y="-20%" width="160%" height="160%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves={3} seed={8} result="n" />
          <feOffset dx={-f * 1.2} dy={f * 0.4} in="n" result="m" />
          <feDisplacementMap in="SourceGraphic" in2="m" scale={50} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <AbsoluteFill style={{ transform: xf, transformOrigin: xo, filter: 'sepia(0.2) saturate(0.78) brightness(0.9) contrast(1.06)' }}>
        <Img src={staticFile('assets/ph/plates/room_clean.jpg')} style={full} />
        {/* what is left of the glass in the frames */}
        <BrokenPanes f={f} seed={8} blown />
        {/* the air coming through: a warm, dusty light from the opening */}
        <div style={{ ...full, mixBlendMode: 'screen', background: 'radial-gradient(ellipse 30% 50% at 62% 45%, rgba(236,214,182,0.32), rgba(236,214,182,0) 75%)' }} />
        <canvas ref={glassRef} width={1920} height={1200} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1200 }} />
        <canvas ref={dustRef} width={960} height={540} style={{ ...full, filter: 'url(#er-billow) blur(4px)' }} />
        <canvas ref={curRef} width={1920} height={1080} style={full} />
      </AbsoluteFill>
      {vignette(0.5)}
      <AbsoluteFill style={{ background: '#000', opacity: fade }} />
    </AbsoluteFill>
  );
};
