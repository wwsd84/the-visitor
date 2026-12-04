import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';

/**
 * 32, rebuilt (round 10): the same room as 29, after the shock wave. "But the rooms behind them are empty."
 * The glass is gone, so the outside air comes straight in: the curtain fills out across the empty frame and dust
 * drifts through the light. Nothing is drawn on the photograph (round 10 tried drawn shards and a pane fringe; they
 * read as wireframes). The curtain is cut from the plate (scripts/r10_room_curtains.py) and moved row by row over a
 * plate with it painted out. A slow push toward the opening, then black.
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
  const curRef = useRef<HTMLCanvasElement>(null), dustRef = useRef<HTMLCanvasElement>(null);
  // the draft: gusts through the empty frame
  const gust = (t: number) => 0.6 + 0.4 * Math.sin(t * 0.045) * Math.sin(t * 0.017 + 1) + 0.25 * Math.sin(t * 0.11);
  useLayoutEffect(() => {
    // the left curtain, row by row (1px rows, so no steps): its wall-side edge is held where it hangs, the cloth fills
    // out across the opening as the draft takes it, a ripple running down the folds. It only ever widens over the
    // window, so nothing the curtain covered in the photograph is ever uncovered.
    const g = curRef.current?.getContext('2d'); if (!g || !cur) return;
    g.clearRect(0, 0, 1920, 1080);
    const X0 = 560, W = 380; // the left curtain's columns in the cut-out
    for (let y = 60; y < 1080; y++) {
      const k = Math.pow(y / 1080, 1.4); // the rail holds, the hem moves most
      const ripple = 0.55 * Math.sin(f * 0.16 - y * 0.012) + 0.45 * Math.sin(f * 0.09 - y * 0.005 + 1.3);
      const sx = 1 + k * (0.1 * gust(f - y * 0.04) + 0.035 * (1 + ripple));
      g.drawImage(cur, X0, y, W, 1, X0, y - k * 8 * gust(f), W * sx, 2);
    }
  }, [f, cur]);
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
  const xf = `scale(${1.06 + 0.16 * tu})`, xo = '57% 46%';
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
        {/* the air coming through: a warm, dusty light from the opening */}
        <div style={{ ...full, mixBlendMode: 'screen', background: 'radial-gradient(ellipse 30% 50% at 62% 45%, rgba(236,214,182,0.32), rgba(236,214,182,0) 75%)' }} />
        <canvas ref={dustRef} width={960} height={540} style={{ ...full, filter: 'url(#er-billow) blur(4px)' }} />
        <canvas ref={curRef} width={1920} height={1080} style={full} />
      </AbsoluteFill>
      {vignette(0.5)}
      <AbsoluteFill style={{ background: '#000', opacity: fade }} />
    </AbsoluteFill>
  );
};
