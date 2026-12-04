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

type Kind = 'lamp' | 'ceiling' | 'tube';
// colour of each room's light: a warm shaded lamp or ceiling bulb, a cooler tube
const TINT: Record<Kind, string> = { lamp: '255,170,96', ceiling: '255,206,150', tube: '214,230,255' };
let SCR: HTMLCanvasElement | null = null;
const scratch = () => { if (!SCR) { SCR = document.createElement('canvas'); SCR.width = 256; SCR.height = 256; } return SCR; };
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const ShotCityWake: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const lit = useImg(LIT);
  const ref = useRef<HTMLCanvasElement>(null);
  const list = useMemo(() => {
    const r = mulberry32(31);
    const out = WINDOWS.filter(([x0, , x1]) => x1 - x0 >= 8).map(([x0, y0, x1, y1]) => {
      // the alert lands everywhere within a few seconds; people wake at their own pace after it. Not every flat lights
      // up, and not evenly: whole floors and stacks wake together, others sleep on (about half, in clusters). The far
      // block on the right is mostly asleep
      const far = (x0 + x1) / 2 > 1520;
      const cl = 0.5 + 0.5 * Math.sin(x0 * 0.013 + 1.1) * Math.sin(y0 * 0.021 + 2.3) + 0.25 * Math.sin(y0 * 0.05 + x0 * 0.004);
      const pPhone = far ? 0.2 : 0.42, pRoom = far ? 0.22 + 0.3 * Math.min(1, Math.max(0, cl)) : 0.14 + 0.6 * Math.min(1, Math.max(0, cl));
      const phone = r() < pPhone ? 8 + r() * 85 + (r() < 0.25 ? r() * 40 : 0) : 1e9;
      // round 16: rooms wake across the whole shot, the far block too: a phone's room a little after its phone, the others
      // spread evenly from the first seconds to the last
      const room = r() < pRoom ? (phone < 1e9 ? phone + 10 + r() * 55 : 6 + r() * 136) : 1e9;
      const u = r(); const kind: Kind = u < 0.5 ? 'lamp' : u < 0.86 ? 'ceiling' : 'tube';
      return { x0, y0, x1, y1, far, phone, room, kind, ph: r() * 6.28,
        // where the lamp stands, where the phone is held (and how its hand moves), whether a curtain is half drawn,
        // whether someone stands behind it
        lx: r() < 0.5 ? 0.18 + r() * 0.15 : 0.67 + r() * 0.15, ly: 0.55 + r() * 0.3,
        px: 0.25 + r() * 0.5, py: 0.72 + r() * 0.16, pm: 0.6 + r() * 0.8, bloom: 6 + r() * 6,
        curtain: r() < 0.35 ? (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.3) : 0,
        who: r() < 0.11 ? { x: 0.3 + r() * 0.4, sp: 0.01 + r() * 0.02, s: 0.75 + r() * 0.25 } : null,
        gain: 0.45 + r() * 0.55, pt: r() < 0.28, dim: far ? 0.4 + r() * 0.45 : 0.85 + r() * 0.15, held: false };
    });
    // two people we can just make out: a dark head and shoulders against the curtain their phone is lighting (near tower,
    // phones that come on early and stay the only light for a good while)
    out.filter((w) => !w.far && w.phone < 50 && w.room - w.phone > 40 && w.x1 - w.x0 > 30).slice(1, 3).forEach((w) => { w.held = true; });
    return out;
  }, []);

  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g || !lit) return;
    const K = 2; // the canvas is 3840 x 2160, the plates' own resolution
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 3840, 2160); g.setTransform(K, 0, 0, K, 0, 0);
    for (const w of list) {
      if (f < w.phone && f < w.room) continue;
      const W = w.x1 - w.x0, H = w.y1 - w.y0, ix = W * 0.12, iy = H * 0.1;
      const gx = w.x0 + ix, gy = w.y0 + iy, gw = W - 2 * ix, gh = H - 2 * iy;
      // the room light comes on and blooms from the ceiling down over a few frames (a bulb, a tube that catches)
      const q = interpolate(f, [w.room, w.room + w.bloom], [0, 1], clamp);
      const catchUp = w.kind === 'tube' && q > 0 && q < 1 ? (Math.sin(f * 2.3 + w.ph) > 0 ? 1 : 0.3) : 1;
      const room = ease(q) * w.dim * catchUp;
      const p = interpolate(f, [w.phone, w.phone + 3], [0, 1], clamp) * (w.far ? 0.45 : 1) * w.gain;
      // the phone, held low in the room (below the sill line, near the bed): a slow drift and a small tremor
      const hx = gx + gw * (w.px + 0.05 * Math.sin(f * 0.05 * w.pm + w.ph) + 0.012 * Math.sin(f * 0.7 + w.ph));
      const hy = gy + gh * (w.py + 0.03 * Math.sin(f * 0.037 * w.pm + w.ph * 2) + 0.01 * Math.sin(f * 0.9 + w.ph));
      if (room > 0.01) {
        // light on the wall round the window and the sill below it, before the glass is drawn
        g.globalCompositeOperation = 'lighter';
        const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, R = Math.max(W, H) * 1.25;
        const halo = g.createRadialGradient(cx, cy, Math.min(W, H) * 0.35, cx, cy, R);
        halo.addColorStop(0, `rgba(${TINT[w.kind]},${0.16 * room})`); halo.addColorStop(0.55, `rgba(${TINT[w.kind]},${0.06 * room})`); halo.addColorStop(1, `rgba(${TINT[w.kind]},0)`);
        g.fillStyle = halo; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        const sill = g.createLinearGradient(0, w.y1 - H * 0.04, 0, w.y1 + H * 0.3);
        sill.addColorStop(0, `rgba(${TINT[w.kind]},${0.42 * room})`); sill.addColorStop(0.25, `rgba(${TINT[w.kind]},${0.16 * room})`); sill.addColorStop(1, `rgba(${TINT[w.kind]},0)`);
        g.fillStyle = sill; g.fillRect(w.x0 - W * 0.08, w.y1 - H * 0.04, W * 1.16, H * 0.34);
        // the reveal: the inside edges of the opening catch the room's light
        g.strokeStyle = `rgba(${TINT[w.kind]},${0.22 * room})`; g.lineWidth = 1.2; g.strokeRect(gx - 1.2, gy - 1.2, gw + 2.4, gh + 2.4);
        g.globalCompositeOperation = 'source-over';
      }
      g.save();
      g.beginPath(); g.rect(gx, gy, gw, gh); g.clip();
      if (room > 0.01) {
        // the whole room lit behind the curtain: the real curtains from the lit plate, filled with this room's light
        g.globalAlpha = room;
        g.drawImage(lit, gx * K, gy * K, gw * K, gh * K, gx, gy, gw, gh);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
        g.fillStyle = `rgba(${TINT[w.kind]},${w.kind === 'tube' ? 0.42 : 0.34})`; g.fillRect(gx, gy, gw, gh);
        // from above: the ceiling is the brightest part of the room; the light front moves down as it blooms
        const top = g.createLinearGradient(0, gy, 0, gy + gh);
        top.addColorStop(0, `rgba(0,0,0,0)`); top.addColorStop(Math.min(0.95, 0.15 + 0.8 * q), 'rgba(0,0,0,0)'); top.addColorStop(1, `rgba(0,0,0,${0.55 * (1 - q) + 0.18})`);
        g.fillStyle = top; g.fillRect(gx, gy, gw, gh);
        g.globalCompositeOperation = 'lighter';
        const ce = g.createLinearGradient(0, gy, 0, gy + gh * 0.55);
        ce.addColorStop(0, `rgba(255,236,205,${0.32 * room})`); ce.addColorStop(1, 'rgba(255,220,180,0)');
        g.fillStyle = ce; g.fillRect(gx, gy, gw, gh);
        g.globalCompositeOperation = 'source-atop';
        // a curtain half drawn across one side: folds, denser, the light through it deeper and warmer
        if (w.curtain) {
          const cw = gw * Math.abs(w.curtain), cx0 = w.curtain < 0 ? gx : gx + gw - cw;
          for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(90,40,16,${0.3 + 0.16 * Math.sin(i * 1.9 + w.ph)})`; g.fillRect(cx0 + (cw / 6) * i, gy, cw / 6 + 0.5, gh); }
        }
        // someone up, standing behind the curtain: a soft dark shape, moving a little
        if (w.who && room > 0.5 && w.kind !== 'tube') {
          const sx = gx + gw * (w.who.x + 0.12 * Math.sin(f * w.who.sp * 2 + w.ph)), s = gh * w.who.s;
          g.filter = 'blur(2px)'; g.fillStyle = 'rgba(30,16,8,0.42)';
          g.beginPath(); g.ellipse(sx, gy + gh - s * 0.72, s * 0.11, s * 0.14, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(sx, gy + gh - s * 0.18, s * 0.27, s * 0.42, 0, 0, Math.PI * 2); g.fill();
          g.filter = 'none';
        }
        g.globalCompositeOperation = 'source-over';
      }
      // the phone: a small cold glow low in the dark room, flickering as the screen changes (scrolling, the alert, the
      // lock screen); once the room light is on it is lost in it
      const ph = p * (1 - 0.85 * Math.min(1, room / Math.max(0.01, w.dim)));
      if (ph > 0.01) {
        const step = Math.floor((f + w.ph * 10) / 5);
        const flick = (0.72 + 0.28 * hash(step + w.x0)) * (0.92 + 0.08 * Math.sin(f * 1.7 + w.ph));
        const R = Math.max(gw * 0.62, 7);
        // its light on the curtain right by it: the curtain's own folds, cold, fading out round the phone (built on a
        // small scratch canvas so the falloff is soft)
        const sc = scratch(); const sg = sc.getContext('2d')!;
        const sw = Math.ceil(gw * K), sh = Math.ceil(gh * K);
        sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, sc.width, sc.height);
        sg.filter = 'saturate(0) brightness(1.1)'; sg.drawImage(lit, gx * K, gy * K, gw * K, gh * K, 0, 0, sw, sh); sg.filter = 'none';
        sg.globalCompositeOperation = 'multiply'; sg.fillStyle = 'rgb(120,165,255)'; sg.fillRect(0, 0, sw, sh);
        sg.globalCompositeOperation = 'destination-in';
        const lx = (hx - gx) * K, ly = (hy - gy) * K;
        const m = sg.createRadialGradient(lx, ly, 0, lx, ly, R * 1.8 * K);
        m.addColorStop(0, 'rgba(0,0,0,0.95)'); m.addColorStop(0.45, 'rgba(0,0,0,0.45)'); m.addColorStop(1, 'rgba(0,0,0,0)');
        sg.fillStyle = m; sg.fillRect(0, 0, sw, sh);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = Math.min(1, 1.25 * ph * flick);
        g.drawImage(sc, 0, 0, sw, sh, gx, gy, gw, gh);
        g.globalAlpha = 1;
        // someone holding it: a dark head and shoulders between us and the lit curtain (silhouette only)
        if (w.held) {
          g.globalCompositeOperation = 'source-over'; g.filter = 'blur(1.2px)'; g.fillStyle = `rgba(4,6,12,${Math.min(0.85, 0.9 * ph)})`;
          const hs = gh * 0.2, bx = hx + gw * 0.08, by = hy - gh * 0.08;
          g.beginPath(); g.ellipse(bx, by - hs * 1.25, hs * 0.42, hs * 0.52, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(bx, by + hs * 0.75, hs * 1.1, hs * 0.95, 0, Math.PI, 0); g.lineTo(bx + hs * 1.1, gy + gh); g.lineTo(bx - hs * 1.1, gy + gh); g.fill();
          g.filter = 'none'; g.globalCompositeOperation = 'lighter';
        }
        // and the screen's own soft glow
        const gl = g.createRadialGradient(hx, hy, 0, hx, hy, R);
        gl.addColorStop(0, `rgba(185,215,255,${0.62 * ph * flick})`); gl.addColorStop(0.25, `rgba(130,170,245,${0.34 * ph * flick})`); gl.addColorStop(0.6, `rgba(100,140,230,${0.1 * ph * flick})`); gl.addColorStop(1, 'rgba(80,110,200,0)');
        g.fillStyle = gl; g.fillRect(gx, gy, gw, gh);
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();
      // a little of the phone's light on the sill, just below it
      if (ph > 0.01) {
        g.globalCompositeOperation = 'lighter';
        const sx = hx, sy = w.y1 - H * 0.02, R = W * 0.55;
        const sp = g.createRadialGradient(sx, sy, 0, sx, sy, R); sp.addColorStop(0, `rgba(140,180,255,${0.26 * ph})`); sp.addColorStop(1, 'rgba(140,180,255,0)');
        g.fillStyle = sp; g.fillRect(sx - R, sy - R, 2 * R, 2 * R);
        // and on the frame: the jambs and the transom nearest it catch its cold light
        const fr = g.createRadialGradient(hx, hy, 0, hx, hy, Math.max(W, H) * 0.8);
        fr.addColorStop(0, `rgba(130,170,250,${0.3 * ph})`); fr.addColorStop(1, 'rgba(130,170,250,0)');
        g.strokeStyle = fr; g.lineWidth = Math.max(1.5, W * 0.07); g.strokeRect(w.x0 + W * 0.06, w.y0 + H * 0.05, W * 0.88, H * 0.9);
        g.globalCompositeOperation = 'source-over';
      }
    }
  }, [f, lit, list]);

  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const bldg = `url(${staticFile(BLDG)})`;
  const onB: React.CSSProperties = { position: 'absolute', width: 1920, height: 1080, WebkitMaskImage: bldg, maskImage: bldg, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <defs>
          {/* the facade's own texture back: local contrast (the panels, the frames, the balconies) and a fine sharpen */}
          <filter id="cw-tex" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={14} result="lo" />
            <feComposite in="SourceGraphic" in2="lo" operator="arithmetic" k1={0} k2={1.7} k3={-0.7} k4={0} result="lc" />
            <feGaussianBlur in="lc" stdDeviation={1.1} result="fb" />
            <feComposite in="lc" in2="fb" operator="arithmetic" k1={0} k2={2.0} k3={-1.0} k4={0} />
          </filter>
        </defs>
      </svg>
      {/* framed on the towers: the near tower and the block behind it fill the frame; only a sliver of the hills and
          the dawn on the left */}
      <AbsoluteFill style={{ transform: `scale(${1.36 + 0.12 * t})`, transformOrigin: '100% 16%' }}>
        {/* the sky: the photograph's own dawn gradient, a little deeper (earlier); the hills lifted out of black */}
        <Img src={staticFile(DARK)} style={{ position: 'absolute', width: 1920, height: 1080, filter: 'brightness(0.66) saturate(0.9) contrast(1.02)' }} />
        <div style={{ position: 'absolute', left: 0, top: 470, width: 700, height: 610, background: 'linear-gradient(180deg, rgba(40,52,84,0.5), rgba(18,24,40,0.3) 60%, rgba(8,10,18,0) 100%)', mixBlendMode: 'screen' }} />
        {/* the towers at blue hour: lit by the sky, cool and dim, with every panel, frame and balcony */}
        <Img src={staticFile(DARK)} style={{ ...onB, filter: 'url(#cw-tex) brightness(0.45) saturate(0.42) contrast(1.15)' }} />
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(158,176,222,1) 0%, rgba(136,154,204,1) 55%, rgba(104,118,168,1) 100%)', mixBlendMode: 'multiply' }} />
        {/* the sky's bounce: the upper floors catch more of it; the face turned to the dawn a little more */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(60,80,128,0.26) 0%, rgba(30,40,66,0.06) 45%, rgba(0,0,0,0) 70%)', mixBlendMode: 'screen' }} />
        <div style={{ ...onB, background: 'linear-gradient(90deg, rgba(120,96,130,0.16) 30%, rgba(0,0,0,0) 48%)', mixBlendMode: 'screen' }} />
        {/* the street below is lost; the far block on the right sits back a little in the haze */}
        {/* round 16: falloff. The sky lights the top floors; the light dies toward the street. The balcony face, turned
            away from the dawn, a stop under the face that looks at it; the far block deeper still */}
        <div style={{ ...onB, background: 'linear-gradient(180deg, rgba(2,3,8,0) 30%, rgba(2,3,8,0.3) 68%, rgba(2,3,8,0.66) 100%)' }} />
        <div style={{ ...onB, background: 'linear-gradient(90deg, rgba(4,6,14,0) 0%, rgba(4,6,14,0) 54.6%, rgba(4,6,14,0.42) 55.4%, rgba(4,6,14,0.5) 76.5%, rgba(4,6,14,0.3) 77.5%, rgba(4,6,14,0.45) 100%)' }} />
        <div style={{ ...onB, background: 'radial-gradient(ellipse 900px 700px at 820px 160px, rgba(70,82,120,0.22), rgba(0,0,0,0) 100%)', mixBlendMode: 'screen' }} />
        <canvas ref={ref} width={3840} height={2160} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.4) }} />
    </AbsoluteFill>
  );
};
