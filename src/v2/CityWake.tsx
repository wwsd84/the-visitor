import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { mulberry32 } from '../lib/random';
import { vignette } from '../ui/DocOverlay';
import WINDOWS from './city_windows';

/**
 * 26: the city wakes. Apartment towers before dawn (Mostafa Meraji, CC0); every window in the photograph found
 * (scripts/r8_city.py), with a dark plate (every window put out) and a lit one (every window lit from its own pixels).
 *
 * Round 14 rebuild. The facade is no longer crushed: it is lit as at blue hour, by the sky, so the concrete, the
 * panels and the window frames read, cool and dim, and the sky keeps its colour. Each window is its own room, drawn on
 * one canvas at twice the frame's resolution: the real curtains from the lit plate, under its own light (a warm
 * table lamp low in a corner, a ceiling light, a cold tube, a television's flicker), some with a curtain half drawn,
 * a few with someone standing behind the curtain. Before the room light, the alert: a phone's small screen somewhere in
 * the dark room, held in a hand (it moves a little), its cold light on the glass round it.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const DARK = 'assets/ph/plates/city2_dark.jpg', LIT = 'assets/ph/plates/city2_lit.jpg', BLDG = 'assets/ph/plates/city2_bldg.png';

const useImg = (file: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender(file));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = staticFile(file); }, [file, h]);
  return img;
};

type Kind = 'lamp' | 'ceiling' | 'tube' | 'tv';
const TINT: Record<Kind, string> = { lamp: '255,178,104', ceiling: '255,214,164', tube: '206,226,255', tv: '150,180,255' };

export const ShotCityWake: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const lit = useImg(LIT);
  const ref = useRef<HTMLCanvasElement>(null);
  const list = useMemo(() => {
    const r = mulberry32(31);
    return WINDOWS.filter(([x0, , x1]) => x1 - x0 >= 8).map(([x0, y0, x1, y1]) => {
      // the alert lands everywhere within a few seconds; people wake at their own pace after it. Not every flat lights
      // up, and not evenly: whole floors and stacks wake together, others sleep on (about half, in clusters). The far
      // block on the right is mostly asleep
      const far = (x0 + x1) / 2 > 1520;
      const cl = 0.5 + 0.5 * Math.sin(x0 * 0.013 + 1.1) * Math.sin(y0 * 0.021 + 2.3) + 0.25 * Math.sin(y0 * 0.05 + x0 * 0.004);
      const pPhone = far ? 0.22 : 0.62, pRoom = far ? 0.08 + 0.24 * Math.min(1, Math.max(0, cl)) : 0.12 + 0.62 * Math.min(1, Math.max(0, cl));
      const phone = r() < pPhone ? 8 + r() * 85 + (r() < 0.25 ? r() * 40 : 0) : 1e9;
      const room = r() < pRoom ? Math.min(phone, 60 + r() * 40) + 12 + r() * 70 : 1e9;
      const u = r(); const kind: Kind = u < 0.48 ? 'lamp' : u < 0.78 ? 'ceiling' : u < 0.9 ? 'tube' : 'tv';
      return { x0, y0, x1, y1, far, phone, room, kind, ph: r() * 6.28,
        // where the lamp stands, where the phone is held (and how its hand moves), whether a curtain is half drawn,
        // whether someone stands behind it
        lx: r() < 0.5 ? 0.18 + r() * 0.15 : 0.67 + r() * 0.15, ly: 0.55 + r() * 0.3,
        px: 0.25 + r() * 0.5, py: 0.45 + r() * 0.35, pm: 0.6 + r() * 0.8,
        curtain: r() < 0.35 ? (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.3) : 0,
        who: r() < 0.11 ? { x: 0.3 + r() * 0.4, sp: 0.01 + r() * 0.02, s: 0.75 + r() * 0.25 } : null,
        gain: 0.4 + r() * 0.8, pt: r() < 0.28, dim: far ? 0.4 + r() * 0.45 : 0.85 + r() * 0.15 };
    });
  }, []);

  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g || !lit) return;
    const K = 2; // the canvas is 3840 x 2160, the plates' own resolution
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 3840, 2160); g.setTransform(K, 0, 0, K, 0, 0);
    for (const w of list) {
      if (f < w.phone && f < w.room) continue;
      const W = w.x1 - w.x0, H = w.y1 - w.y0, ix = W * 0.12, iy = H * 0.1;
      const gx = w.x0 + ix, gy = w.y0 + iy, gw = W - 2 * ix, gh = H - 2 * iy;
      const a = interpolate(f, [w.room, w.room + 5], [0, 1], clamp) * w.dim;
      // a fluorescent tube or a bulb taking a moment: one stutter as it catches
      const catchUp = a > 0 && a < w.dim ? (Math.sin(f * 2.3 + w.ph) > 0 ? 1 : 0.35) : 1;
      const p = interpolate(f, [w.phone, w.phone + 3], [0, 1], clamp) * (w.far ? 0.35 : 1) * w.gain;
      // the hand holding the phone: a slow drift and a small tremor
      const hx = gx + gw * (w.px + 0.06 * Math.sin(f * 0.05 * w.pm + w.ph) + 0.015 * Math.sin(f * 0.7 + w.ph));
      const hy = gy + gh * (w.py + 0.05 * Math.sin(f * 0.037 * w.pm + w.ph * 2) + 0.012 * Math.sin(f * 0.9 + w.ph));
      g.save();
      g.beginPath(); g.rect(gx, gy, gw, gh); g.clip();
      const room = a * catchUp;
      if (room > 0.01) {
        // the room: the real curtains, under this room's light
        const tv = w.kind === 'tv' ? 0.65 + 0.35 * Math.sin(f * 0.9 + w.ph) * Math.sin(f * 0.31 + w.ph * 3) : 1;
        g.globalAlpha = room * (w.kind === 'tv' ? 0.38 * tv : w.kind === 'lamp' ? 0.78 : w.kind === 'tube' ? 0.72 : 1);
        g.drawImage(lit, gx * K, gy * K, gw * K, gh * K, gx, gy, gw, gh);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
        g.fillStyle = `rgba(${TINT[w.kind]},${w.kind === 'tube' || w.kind === 'tv' ? 0.5 : 0.32})`; g.fillRect(gx, gy, gw, gh);
        // where the light comes from: a lamp low in one corner (falling off across the room), a ceiling light (bright at
        // the top), a tube (even); a television: blue, flickering, from low down
        if (w.kind === 'lamp') {
          const R = Math.max(gw, gh) * 0.9, cx = gx + gw * w.lx, cy = gy + gh * w.ly;
          const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0.75)');
          g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
          g.globalCompositeOperation = 'lighter';
          const hs = g.createRadialGradient(cx, cy, 0, cx, cy, gw * 0.32); hs.addColorStop(0, `rgba(255,226,170,${0.75 * room})`); hs.addColorStop(1, 'rgba(255,200,140,0)');
          g.fillStyle = hs; g.fillRect(gx, gy, gw, gh);
        } else if (w.kind === 'ceiling' || w.kind === 'tube') {
          const gr = g.createLinearGradient(0, gy, 0, gy + gh); gr.addColorStop(0, 'rgba(255,240,215,0.35)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
          g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
        } else if (w.kind === 'tv') {
          const gr = g.createLinearGradient(0, gy, 0, gy + gh); gr.addColorStop(0, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
        }
        g.globalCompositeOperation = 'source-atop';
        // a curtain half drawn across one side: folds, darker, the light coming through it warm
        if (w.curtain) {
          const cw = gw * Math.abs(w.curtain), cx0 = w.curtain < 0 ? gx : gx + gw - cw;
          for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(70,34,16,${0.32 + 0.18 * Math.sin(i * 1.9 + w.ph)})`; g.fillRect(cx0 + (cw / 7) * i, gy, cw / 7 + 0.5, gh); }
        }
        // someone up, standing behind the curtain: a soft dark shape, moving a little
        if (w.who && room > 0.5 && (w.kind === 'lamp' || w.kind === 'ceiling')) {
          const sx = gx + gw * (w.who.x + 0.12 * Math.sin(f * w.who.sp * 2 + w.ph)), s = gh * w.who.s;
          g.filter = 'blur(2px)'; g.fillStyle = 'rgba(30,16,8,0.4)';
          g.beginPath(); g.ellipse(sx, gy + gh - s * 0.72, s * 0.11, s * 0.14, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(sx, gy + gh - s * 0.18, s * 0.27, s * 0.42, 0, 0, Math.PI * 2); g.fill();
          g.filter = 'none';
        }
        g.globalCompositeOperation = 'source-over';
      }
      // the phone: before the room light, the only light in the room; after it, a small cold point still in someone's hand
      const ph = p * (1 - 0.7 * Math.min(1, a / Math.max(0.01, w.dim)));
      if (ph > 0.01) {
        const flick = 0.85 + 0.15 * Math.sin(f * 0.8 + w.ph);
        if (room < 0.6) {
          // its light on what is near it: the curtain, the glass (the lit plate, faint and cold, round the phone only)
          g.globalAlpha = ph * 0.62 * (1 - room);
          g.drawImage(lit, gx * K, gy * K, gw * K, gh * K, gx, gy, gw, gh);
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
          g.fillStyle = 'rgba(120,165,255,0.62)'; g.fillRect(gx, gy, gw, gh);
          g.globalCompositeOperation = 'destination-in';
          const R = Math.max(gw, gh) * 1.1; const m = g.createRadialGradient(hx, hy, 0, hx, hy, R);
          m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.5, 'rgba(0,0,0,0.5)'); m.addColorStop(1, 'rgba(0,0,0,0.12)');
          g.fillStyle = m; g.fillRect(gx, gy, gw, gh);
          g.globalCompositeOperation = 'source-over';
        }
        g.globalCompositeOperation = 'lighter';
        const gl = g.createRadialGradient(hx, hy, 0, hx, hy, gw * 0.6); gl.addColorStop(0, `rgba(170,200,240,${0.09 * ph * flick})`); gl.addColorStop(1, 'rgba(150,180,230,0)');
        g.fillStyle = gl; g.fillRect(gx, gy, gw, gh);
        if (w.pt) { g.fillStyle = `rgba(215,232,255,${Math.min(0.7, 0.65 * ph)})`; g.fillRect(hx - 0.6, hy - 1, 1.2, 2); } // (mostly the screen faces away: its light, not itself)
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();
      // a lit room puts a little light on its own sill and reveal (not a pool on the wall)
      if (room > 0.01) {
        const gr = g.createLinearGradient(0, w.y1 - H * 0.1, 0, w.y1 + H * 0.12);
        gr.addColorStop(0, `rgba(${TINT[w.kind]},${0.22 * room})`); gr.addColorStop(1, `rgba(${TINT[w.kind]},0)`);
        g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(w.x0, w.y1 - H * 0.1, W, H * 0.22); g.globalCompositeOperation = 'source-over';
      }
    }
  }, [f, lit, list]);

  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const bldg = `url(${staticFile(BLDG)})`;
  const onB: React.CSSProperties = { position: 'absolute', width: 1920, height: 1080, WebkitMaskImage: bldg, maskImage: bldg, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${1.1 + 0.2 * t})`, transformOrigin: '68% 18%' }}>
        {/* the sky: the photograph's own dawn gradient, a little deeper (earlier) */}
        <Img src={staticFile(DARK)} style={{ position: 'absolute', width: 1920, height: 1080, filter: 'brightness(0.62) saturate(0.9) contrast(1.05)' }} />
        {/* the towers at blue hour: lit by the sky, not by the sun. Dim, cool, low in contrast, but every panel, frame
            and balcony still there */}
        <Img src={staticFile(DARK)} style={{ ...onB, filter: 'brightness(0.47) saturate(0.35) contrast(1.08)' }} />
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(118,140,196,1) 0%, rgba(96,116,170,1) 60%, rgba(74,88,132,1) 100%)', mixBlendMode: 'multiply' }} />
        {/* the sky's bounce: the upper floors and the faces turned to the sky catch a little more of it */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(70,92,140,0.38) 0%, rgba(40,52,84,0.12) 55%, rgba(0,0,0,0) 80%)', mixBlendMode: 'screen' }} />
        {/* the street below is lost; the far block on the right sits back in the haze */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(2,3,8,0) 45%, rgba(2,3,8,0.55) 100%)' }} />
        <div style={{ ...onB, background: 'linear-gradient(90deg, rgba(10,14,26,0) 0%, rgba(10,14,26,0) 52%, rgba(10,14,26,0.3) 80%, rgba(10,14,26,0.45) 100%)' }} />
        <canvas ref={ref} width={3840} height={2160} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.45) }} />
    </AbsoluteFill>
  );
};
