import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { MONO, vignette } from '../ui/DocOverlay';
import { AB_BURST } from './Airburst';
import { PhotoTrail } from './PhotoTrail';

/**
 * 29, rebuilt (round 10): the airburst seen only through its light, inside an empty room in the city.
 *
 * The plate is the real room of shots 10 and 32 (public/assets/ph/plates/room.jpg: rectilinear, hfov 100°, pitch −10°).
 * The room is fitted as a box (scratchpad fit, kept here as numbers): camera 1.5 m up, the window wall 2.0 m ahead,
 * the left wall at x = −0.95 m, ceiling 2.6 m; the door's four panes as rectangles on the window wall.
 * Every frame a light map is ray traced at 640×360: each surface point looks toward the fireball and is lit only if that
 * line passes through a pane and misses both curtains, so the mullions and the curtain throw hard, moving shadows as the
 * object crosses the sky (never seen: it is off to the right, outside the window's view). The same test, marched along
 * each camera ray, gives the beams in the air. The map multiplies the photograph (colour-dodge), so the room's own
 * texture carries the light and the burst clips the sensor where it should.
 * Mattes (curtains, glass): scripts/r10_room_mattes.py.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);

const PW = 3200, PH = 1800, FOC = (PW / 2) / Math.tan((50 * Math.PI) / 180), PITCH = (-10 * Math.PI) / 180, CAMH = 1.5;
const WALLZ = 2.0, LEFTX = -0.95, RIGHTX = 2.6, CEIL = 2.6, CURZ = 1.86;
// the door's glazing on the window wall (x0, x1, y0, y1, metres)
const PANES = [[0.03, 0.56, 0.83, 2.15], [0.71, 1.21, 0.76, 2.16], [0.03, 0.57, 0.14, 0.75], [0.7, 1.18, 0.08, 0.7]];
// the two curtains as slabs hanging just inside the window wall
const CURT = [[LEFTX, -0.09], [1.12, 2.4]];
const MW = 960, MH = 540;
// the panes as seen in the plate (plate pixels), for the glass itself: exact edges instead of the matte's ragged ones
const PANE_PX = [[[972, 122], [1202, 100], [1179, 668], [970, 655]], [[1266, 114], [1494, 97], [1418, 692], [1234, 684]],
  [[971, 682], [1178, 698], [1166, 910], [970, 896]], [[1226, 712], [1412, 702], [1390, 924], [1216, 919]]].map((q) => q.map(([x, y]) => [x / 0.6, y / 0.6]));
const PANE_COMP = [[[972, 122], [1202, 100], [1179, 668], [970, 655]], [[1266, 114], [1494, 97], [1418, 692], [1234, 684]],
  [[971, 682], [1178, 698], [1166, 910], [970, 896]], [[1226, 712], [1412, 702], [1390, 924], [1216, 919]]];
const inPoly = (x: number, y: number, q: number[][]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xi, yi] = q[i], [xj, yj] = q[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const MOTES: number[][] = (() => { let q = 12345; const r = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
  return Array.from({ length: 420 }, () => [-0.9 + 2.5 * r(), 0.15 + 2.3 * r(), 0.5 + 1.45 * r(), r(), r()]); })();
const jit = Array.from({ length: 64 }, (_, i) => ((i * 0.6180339) % 1));

/** Round 23: 29 opens on real footage (the Chelyabinsk fireball, 2013, a dashcam), its flash peak on AB_BURST; at ARCH it
 * cuts hard into the room, still inside the flash: the whole frame clipped white, then the window's bars throw hard
 * shadows that race across the wall and floor as the light fades and swings (the fragments flare twice), then nothing:
 * no patch is left on the wall, only the room in its daylight, the clear sky and the city through the window. */
export const ARCH = 144;   // the room's own timing (ShotWindowFlash, kept)
export const ARCH29 = 114; // round 26: the archive runs to the fragments, then the scale grid   // round 24: the archive runs on past the flash (the fragments burning out, the trail), the room only carries the stat
/** the room's framing: pushed in a little from the plate, so the power strip sits low, clear of the ×1,000 card (32 opens on the same frame) */
export const RF = 1.1, RF_O = '70% 0%';
export const ROOM_CUT = ARCH;
const DEG = Math.PI / 180;
const bumpF = (f: number, c: number, a: number, w: number) => (Math.abs(f - c) < w ? a * Math.cos(((f - c) / w) * (Math.PI / 2)) ** 2 : 0);
const PEAK = 46;
const roomLight = (f: number) => {
  if (f < ARCH) return PEAK;
  const t = f - ARCH;
  return (t < 4 ? PEAK : PEAK * Math.exp(-(t - 4) / 13)) + bumpF(f, ARCH + 16, 8, 4) + bumpF(f, ARCH + 31, 4, 4);   // round 24: a ~1.5 s sweep
};
/** the direct light through the window dies completely once the flash is over: no ghost of the window left on the wall */
const directAt = (f: number) => 1 - Math.min(1, Math.max(0, (f - ARCH - 38) / 20));
const tR = (f: number) => Math.min(1, Math.max(0, (f - ARCH) / 46));
const dirAt = (f: number, daz = 0, del = 0) => {
  const t = ease(tR(f));
  const az = (80 - 58 * t + daz) * DEG, el = (14 + 16 * t + del) * DEG;   // racing: the bars sweep across the wall to the floor
  return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
};
const softAt = (f: number) => 0.45 + 1.4 * tR(f);
/** The fireball cools as it fades: white, then warm. */
const tintAt = (f: number) => {
  const w = interpolate(f, [ARCH, ARCH + 24, ARCH + 60], [0, 0.45, 1], clamp);
  return [1, 0.97 - 0.17 * w, 0.92 - 0.36 * w];
};

const inPane = (x: number, y: number) => {
  for (const p of PANES) if (x > p[0] && x < p[1] && y > p[2] && y < p[3]) return true;
  return false;
};
/** Can the point see the fireball through the glass? */
const sees = (px: number, py: number, pz: number, s: number[], curtains: boolean) => {
  if (s[2] <= 0) return false;
  const t = (WALLZ - pz) / s[2]; if (t < 0) return false;
  if (!inPane(px + t * s[0], py + t * s[1])) return false;
  if (curtains && pz < CURZ) {
    const u = (CURZ - pz) / s[2]; const cx = px + u * s[0], cy = py + u * s[1];
    if (cy < 2.5) for (const c of CURT) if (cx > c[0] && cx < c[1]) return false;
  }
  return true;
};

type Px = { kind: number; p: number[]; n: number[]; d: number[]; tS: number };
/** Per light-map pixel: the camera ray, what it hits (0 wall/floor/ceiling, 1 curtain, 2 glass), the point and its normal. */
const buildRays = (matte: Uint8ClampedArray) => {
  const out: Px[] = [];
  const cp = Math.cos(-PITCH), sp = Math.sin(-PITCH);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const x = ((i + 0.5) * (PW / MW) - PW / 2) / FOC, yc = -((j + 0.5) * (PH / MH) - PH / 2) / FOC;
    const y = yc * cp - sp, z = yc * sp + cp; // rotate (x, yc, 1) by the pitch
    const L = Math.hypot(x, y, z), d = [x / L, y / L, z / L];
    // nearest box plane
    let tS = 1e9, n = [0, 0, -1];
    const tryPlane = (t: number, nn: number[], ok: (q: number[]) => boolean) => { if (t > 0 && t < tS) { const q = [d[0] * t, CAMH + d[1] * t, d[2] * t]; if (ok(q)) { tS = t; n = nn; } } };
    if (d[2] > 0) tryPlane(WALLZ / d[2], [0, 0, -1], () => true);
    if (d[0] < 0) tryPlane(LEFTX / d[0], [1, 0, 0], () => true);
    if (d[0] > 0) tryPlane(RIGHTX / d[0], [-1, 0, 0], () => true);
    if (d[1] < 0) tryPlane(-CAMH / d[1], [0, 1, 0], () => true);
    if (d[1] > 0) tryPlane((CEIL - CAMH) / d[1], [0, -1, 0], () => true);
    // the glass stops at the sill (below it the matte catches the bright floor)
    const m = (j * MW + i) * 4, cur = matte[m] > 110, gl = !cur && PANE_PX.some((q) => inPoly((i + 0.5) * (PW / MW), (j + 0.5) * (PH / MH), q));
    let kind = 0, p = [d[0] * tS, CAMH + d[1] * tS, d[2] * tS];
    if (gl) kind = 2;
    else if (cur && d[2] > 0) { kind = 1; const t = CURZ / d[2]; p = [d[0] * t, CAMH + d[1] * t, CURZ]; tS = Math.min(tS, t); }
    out.push({ kind, p, n, d, tS });
  }
  return out;
};

const useLoaded = (file: string) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [h] = useState(() => delayRender(file));
  useEffect(() => { const im = new Image(); im.onload = () => { setImg(im); continueRender(h); }; im.onerror = () => continueRender(h); im.src = staticFile(file); }, [file, h]);
  return img;
};

export const ShotWindowFlash: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const matteImg = useLoaded('assets/ph/plates/room_mattes.png');
  const rays = useRef<Px[] | null>(null);
  const motes = useRef<HTMLCanvasElement>(null), dodge = useRef<HTMLCanvasElement>(null), glass = useRef<HTMLCanvasElement>(null), beams = useRef<HTMLCanvasElement>(null);
  const L = roomLight(f), s = dirAt(f), tint = tintAt(f), sw = softAt(f), dw = directAt(f);
  // the source is not a point (a glowing sheath, a halo, the trail): a ring of directions round it gives every shadow a soft penumbra
  const ring = [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [0.65, 0.65], [-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65]].map(([a, b]) => dirAt(f, a * sw, b * sw));
  // the camera's exposure chases the light with a lag: the burst clips before it clamps, then the room drops for a beat
  const e = expo(f);
  useLayoutEffect(() => {
    if (!matteImg || !dodge.current || !beams.current || !glass.current) return;
    if (!rays.current) {
      const c = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d')!;
      g.drawImage(matteImg, 0, 0, MW, MH); rays.current = buildRays(g.getImageData(0, 0, MW, MH).data);
    }
    const gD = dodge.current.getContext('2d')!, gB = beams.current.getContext('2d')!;
    const gG = glass.current.getContext('2d')!;
    const dI = gD.createImageData(MW, MH), bI = gB.createImageData(MW, MH), gI = gG.createImageData(MW, MH);
    const bounce = 0.04 * Math.min(L, 10); // the lit patches fill the room (capped: in the white-out the shadows stay hard)
    const STEPS = 16;
    rays.current.forEach((r, idx) => {
      let g = bounce;
      if (r.kind === 2) { /* round 21: dim at first, so the glow has somewhere to build */ const gg = 0.8 * Math.max(0, L - 1.5); const m = idx * 4; for (let c = 0; c < 3; c++) gI.data[m + c] = 255 * ((gg * tint[c]) / (1 + gg * tint[c])); gI.data[m + 3] = 255; } // the sky through the glass, on its own softer layer
      else if (r.kind === 1) { if (sees(r.p[0], r.p[1], r.p[2], s, false)) g += 0.45 * L * dw * Math.max(0.2, s[0]); } // a curtain's folds catch it
      else { const lam = r.n[0] * s[0] + r.n[1] * s[1] + r.n[2] * s[2]; if (lam > 0) { let v = 0; for (const q of ring) if (sees(r.p[0], r.p[1], r.p[2], q, true)) v++; v /= ring.length;
        // the glass is not clean: the patch carries a faint mottle (dust and streaks on the panes), brightest at its centre
        const mot = 0.86 + 0.14 * Math.sin(r.p[1] * 23 + r.p[2] * 17) * Math.sin(r.p[1] * 7.3 - r.p[2] * 31 + 1.3);
        g += 0.72 * L * dw * lam * v * v * (3 - 2 * v) * mot; } }
      // beams: march the camera ray through the air
      let acc = 0; const tMax = Math.min(r.tS, 4.2), dt = tMax / STEPS;
      for (let k = 0; k < STEPS; k++) {
        const t = (k + jit[idx % 64]) * dt; /* dithered, so the steps do not band */ const x = r.d[0] * t, y = CAMH + r.d[1] * t, z = r.d[2] * t;
        if (sees(x, y, z, s, true)) acc += dt;
      }
      const m = idx * 4;
      for (let c = 0; c < 3; c++) { const gc = g * tint[c]; dI.data[m + c] = 255 * (gc / (1 + gc)); }
      dI.data[m + 3] = 255;
      const b = Math.min(0.55, 0.05 * L * dw * acc);   // round 22: the beams never swamp the room, so the white-out keeps its shadows
      bI.data[m] = 255 * b * tint[0]; bI.data[m + 1] = 255 * b * tint[1]; bI.data[m + 2] = 255 * b * tint[2]; bI.data[m + 3] = 255;
    });
    gD.putImageData(dI, 0, 0); gB.putImageData(bI, 0, 0); gG.putImageData(gI, 0, 0);
  }, [f, matteImg, L, s, tint, ring]);
  // dust in the room's air, seen only where the light through the glass crosses it (3D points, projected with the plate's camera)
  useLayoutEffect(() => {
    const g = motes.current?.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 1920, 1080);
    const cp = Math.cos(-PITCH), sp = Math.sin(-PITCH), sc = 1920 / PW;
    const ex = expo(f);
    for (const m of MOTES) {
      const x = m[0] + 0.05 * Math.sin(f * 0.011 + m[4] * 9), z = m[2] + 0.04 * Math.sin(f * 0.009 + m[4] * 5);
      const y = 0.15 + ((((m[1] - 0.15 - f * 0.0009 * (0.5 + m[3])) % 2.3) + 2.3) % 2.3);
      const Y = y - CAMH, yc = Y * cp + z * sp, zc = -Y * sp + z * cp; if (zc < 0.3) continue;
      const sx = (PW / 2 + (FOC * x) / zc) * sc, sy = (PH / 2 - (FOC * yc) / zc) * sc;
      if (sx < -10 || sx > 1930 || sy < -10 || sy > 1090) continue;
      const lit = sees(x, y, z, s, true) ? 1 : 0.04;
      const a = Math.min(0.9, 0.11 * L * dw * lit * (0.4 + 0.6 * ex) * (0.5 + m[3]));
      if (a < 0.01) continue;
      const r = (1.1 + 1.6 * m[3]) * (1.6 / zc) * 1.4;
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r * 2);
      gr.addColorStop(0, `rgba(${255 * tint[0]},${255 * tint[1]},${235 * tint[2]},${a})`); gr.addColorStop(1, 'rgba(255,240,220,0)');
      g.fillStyle = gr; g.fillRect(sx - r * 2, sy - r * 2, r * 4, r * 4);
    }
  }, [f, L, s, tint]);

  // round 22: locked off (shot 32 is the same frame, after), a flinch on the burst only
  const flinch = f > ARCH - 1 ? Math.exp(-(f - ARCH + 1) / 9) : 0;
  const fx = 8 * flinch * Math.sin(f * 2.7), fy = 6 * flinch * Math.sin(f * 3.3 + 1);
  // the burst clips the sensor: the room overexposes (the dodge does the lit surfaces), and a white veil from the window holds it
  const clip = interpolate(f, [ARCH, ARCH + 4, ARCH + 20], [1, 1, 0], clamp);
  const bl = Math.min(1, L / 40);
  // when the stat lands (the pop card on the left), the left of the frame falls darker
  const statDim = interpolate(f, [150, 168], [0, 1], clamp);   // the card pops at local 156
  const base = 0.42 * (0.35 + 0.65 * e);
  // after the sweep: the fire light in the sky dies over ~3 s and the room settles from amber back to the day's grey
  const rt = Math.max(0, (f - ARCH) / Math.max(1, dur - ARCH));
  const glow = Math.exp(-Math.max(0, f - ARCH - 6) / 42) * (1 + 0.12 * Math.sin(f * 0.6) * Math.exp(-Math.max(0, f - ARCH) / 30));
  const settle = interpolate(f, [ARCH + 20, ARCH + 110], [0, 1], clamp);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${fx}px, ${fy}px) scale(${RF * (1 + 0.01 * flinch)})`, transformOrigin: RF_O }}>
        <div style={{ ...full, isolation: 'isolate' }}>
          <Img src={staticFile('assets/ph/plates/room.jpg')} style={{ ...full, filter: `brightness(${base}) saturate(0.85) contrast(1.04)` }} />
          {/* round 23: what is through the window: the sky and the city, clear (the plate's own window was blown out) */}
          {PANE_COMP.map((q, i) => (
            <div key={i} style={{ ...full, clipPath: `polygon(${q.map(([x, y]) => `${x}px ${y}px`).join(',')})` }}>
              <Img src={staticFile('assets/ph/plates/airburst_lc.jpg')} style={{ position: 'absolute', left: 360 - 6 * rt, top: -40 - 3 * rt, width: 1760 * (1 + 0.008 * rt), height: 990 * (1 + 0.008 * rt), filter: `brightness(${(0.5 + 0.55 * e) * (0.82 + 0.18 * settle)}) saturate(${0.75 + 0.35 * (1 - settle)}) sepia(${0.35 * (1 - settle)})` }} />
              {/* the sky over the city glows where it burst, and fades */}
              <div style={{ ...full, mixBlendMode: 'screen', background: `radial-gradient(ellipse 520px 380px at 1590px 320px, rgba(255,196,120,${0.75 * glow}) 0%, rgba(255,150,80,${0.3 * glow}) 45%, rgba(255,140,70,0) 100%)` }} />
              {/* the real Chelyabinsk trail (Plekhanov), hanging over the city: lit hot by the burst, cooling to smoke, spreading and drifting */}
              <PhotoTrail from={{ x: 800 + 18 * rt, y: 168 + 6 * rt }} to={{ x: 1600 + 22 * rt, y: 318 + 8 * rt }} reveal={1} across={1.05 + 0.45 * rt} flip day feather={0.02}
                opacity={0.97} filter={`brightness(${0.92 + 0.9 * glow}) sepia(${0.55 * glow}) saturate(${1 + 0.8 * glow}) contrast(1.22)`} />
              {/* the head, still burning out */}
              <div style={{ ...full, mixBlendMode: 'screen', background: `radial-gradient(circle 80px at 1595px 318px, rgba(255,240,210,${0.9 * glow * glow}) 0%, rgba(255,170,90,${0.4 * glow}) 40%, rgba(255,150,80,0) 100%)` }} />
              {/* the glass itself: a dirty pane's sheen and the room's reflection, sliding as the light swings */}
              <div style={{ ...full, mixBlendMode: 'screen', background: `linear-gradient(${112 + 10 * tR(f)}deg, rgba(255,255,255,0) ${18 + 30 * tR(f)}%, rgba(255,246,230,${0.05 + 0.1 * glow}) ${26 + 30 * tR(f)}%, rgba(255,255,255,0) ${36 + 30 * tR(f)}%, rgba(255,255,255,0) 70%, rgba(220,230,255,0.06) 82%, rgba(255,255,255,0) 92%)` }} />
              <div style={{ ...full, opacity: 0.16, mixBlendMode: 'multiply', background: 'linear-gradient(180deg, rgba(40,36,30,0.9), rgba(40,36,30,0) 25%, rgba(40,36,30,0) 80%, rgba(40,36,30,0.9))' }} />
            </div>
          ))}
          <canvas ref={dodge} width={MW} height={MH} style={{ ...full, mixBlendMode: 'color-dodge', filter: 'blur(1.1px)' }} />
          {/* overexposed glass halates onto its frame */}
          <canvas ref={glass} width={MW} height={MH} style={{ ...full, mixBlendMode: 'color-dodge', filter: 'blur(7px)' }} />
        </div>
        <canvas ref={beams} width={MW} height={MH} style={{ ...full, mixBlendMode: 'screen', filter: 'blur(9px)', opacity: 0.9 }} />
        {/* bloom off the blown-out glass */}
        <div style={{ ...full, mixBlendMode: 'screen', opacity: Math.min(1, 0.06 * L * Math.max(dw, 0.3)),
          background: `radial-gradient(ellipse ${34 + 40 * bl}% ${52 + 45 * bl}% at 58% 42%, rgba(${255 * tint[0]},${255 * tint[1]},${255 * tint[2]},0.9), rgba(255,255,255,0) 70%)` }} />
      </AbsoluteFill>
      <canvas ref={motes} width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, mixBlendMode: 'screen', transform: `scale(${RF})`, transformOrigin: RF_O }} />
      <AbsoluteFill style={{ mixBlendMode: 'soft-light', opacity: 0.55 * (1 - settle), background: 'linear-gradient(100deg, rgba(120,70,30,0.0) 20%, rgba(255,150,70,0.9) 75%)' }} />
      <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: clip, background: '#fff' }} />
      <AbsoluteFill style={{ opacity: statDim, background: 'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.35) 30%, rgba(0,0,0,0) 48%)' }} />
      <AbsoluteFill style={{ background: vignette(0.45) }} />
    </AbsoluteFill>
  );
};

const EXPO: number[] = (() => {
  const out: number[] = []; let e = 1;
  for (let f = 0; f < 400; f++) { const target = 1 / (1 + 0.18 * roomLight(f)); if (f < ARCH) e = target; else e += (target - e) * (target < e ? 0.2 : 0.05); out.push(e); }
  return out;
})();
const expo = (f: number) => EXPO[Math.max(0, Math.min(EXPO.length - 1, Math.round(f)))];

/**
 * 29 as cut (round 11): inside, the light grows and swings across the room as the fireball comes down; on the flash, a hard
 * cut outside to the burst itself over the city, the train behind it (the room never has to carry the white-out).
 */
/** The real fireball (Aleksandr Ivanov's dashcam, Chelyabinsk, 15 February 2013, CC BY 3.0; text cleaned by
 * scripts/r23_chel_frames.py). c_k is clip frame 660 + k; the clip's flash peak (737) lands on AB_BURST. */
const ShotChelArchive: React.FC = () => {
  const f = useCurrentFrame();
  const k = Math.max(0, Math.min(180, f + 10));
  const lab = interpolate(f, [4, 12], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile(`assets/ph/chel/c_${String(k).padStart(3, '0')}.jpg`)} style={{ position: 'absolute', left: -38, top: -22, width: 1996, height: 1123, filter: `brightness(${1 + 0.9 * interpolate(f, [86, 104], [0, 1], clamp)}) contrast(${1 + 0.1 * interpolate(f, [86, 104], [0, 1], clamp)})` }} />
      <AbsoluteFill style={{ background: vignette(0.35) }} />
      <div style={{ position: 'absolute', right: 56, bottom: 52, opacity: lab, background: 'rgba(8,8,10,0.82)', padding: '12px 20px 14px', borderLeft: '4px solid #e8b04a' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 42, letterSpacing: 3, color: '#f4f2ec' }}>ARCHIVE · CHELYABINSK, 2013</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 44, letterSpacing: 2, color: '#ffd77a', marginTop: 6 }}>REAL FOOTAGE · ABOUT 1/30 OF THIS ENERGY</div>
      </div>
    </AbsoluteFill>
  );
};

export const ShotAirburstCut: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return f < ARCH29 ? <ShotChelArchive /> : <ShotThirtyTimes f={f - ARCH29} n={dur - ARCH29} />;   // round 26: the street is gone
};

/**
 * Round 26: the scale, made of the real footage. The flash replays full frame and shrinks into one tile; 29 more cascade in
 * beside it: 30 x Chelyabinsk (0.5 Mt each) = 15 Mt, the rock's energy, the ×1,000 Hiroshima of the stat (which takes the
 * left; the grid sits right). Each tile plays the fireball (t_050..t_100, 320 px) back and forth from its own offset.
 */
// round 29f (scored 5.5: tiles too small to read as fireballs, the layout jumping, the source's black matte showing as it
// shrank): the wall fills the frame, 6 x 5 tiles edge to edge, each one the real fireball cropped inside its own tile;
// the first shrinks into the top-left corner, the rest arrive faster and faster, and at the end all thirty flash together
const GC = 6, GR = 5, GAP = 4, CW = (1920 - GAP * (GC + 1)) / GC, CH = (1080 - GAP * (GR + 1)) / GR;
const cell = (i: number) => [GAP + (i % GC) * (CW + GAP), GAP + Math.floor(i / GC) * (CH + GAP)];
const pingK = (t: number, off: number) => { const p = (t + off) % 100; return 50 + Math.round(p < 50 ? p : 100 - p); };
/** One tile: the frame cropped inside its box (the source's ragged black matte stays outside it). */
const Tile: React.FC<{ src: string; x: number; y: number; w: number; h: number; a: number; b: number }> = ({ src, x, y, w, h, a, b }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden', opacity: a, background: '#000' }}>
    <Img src={staticFile(src)} style={{ position: 'absolute', left: -w * 0.06, top: -h * 0.06, width: w * 1.12, height: h * 1.12, objectFit: 'cover', filter: `brightness(${b})` }} />
  </div>
);
const ShotThirtyTimes: React.FC<{ f: number; n: number }> = ({ f, n }) => {
  // shrink: full frame -> cell 0, over 10..38
  const sh = ease(interpolate(f, [10, 38], [0, 1], clamp));
  const [c0x, c0y] = cell(0);
  const w = 1920 + (CW - 1920) * sh, h = 1080 + (CH - 1080) * sh, x = c0x * sh, y = c0y * sh;
  const k0 = Math.max(55, Math.min(100, 62 + f));
  // the cascade: accelerating, cells 1..29 from f 40 to ~92
  const appear = (i: number) => (i === 0 ? 0 : 40 + 52 * Math.sqrt((i - 1) / 28));
  const nOn = Array.from({ length: GC * GR }, (_, i) => i).filter((i) => f >= appear(i)).length;
  const lab = interpolate(f, [44, 54], [0, 1], clamp);
  // all thirty at once: a flash together 26 frames before the end
  const FT = n - 30; const all = f < FT ? 0 : Math.exp(-(f - FT) / 9);
  const fade = interpolate(f, [n - 8, n], [1, 0.85], clamp);
  const kAll = (i: number) => (f >= FT ? Math.min(100, 92 + Math.round((f - FT) * 0.4)) : pingK(f, i * 13));
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {Array.from({ length: GC * GR - 1 }, (_, j) => j + 1).map((i) => {
        const a = interpolate(f, [appear(i), appear(i) + 5], [0, 1], clamp);
        if (a <= 0) return null;
        const [cx, cy] = cell(i);
        return <Tile key={i} src={`assets/ph/chel/t_${String(kAll(i)).padStart(3, '0')}.jpg`} x={cx} y={cy} w={CW} h={CH} a={a * fade} b={1.05 + 1.6 * all} />;
      })}
      <Tile src={sh < 0.6 ? `assets/ph/chel/c_${String(k0).padStart(3, '0')}.jpg` : `assets/ph/chel/t_${String(kAll(0)).padStart(3, '0')}.jpg`} x={x} y={y} w={w} h={h} a={fade} b={1 + 1.6 * all} />
      {sh > 0.95 && <div style={{ position: 'absolute', left: c0x, top: c0y, width: CW, height: CH, boxSizing: 'border-box', border: '3px solid #e8b04a' }} />}
      <AbsoluteFill style={{ background: '#fff6e6', opacity: 0.35 * all, mixBlendMode: 'screen' }} />
      <div style={{ position: 'absolute', left: '50%', top: 96, transform: 'translateX(-50%)', opacity: lab, textAlign: 'center', background: 'rgba(5,6,9,0.82)', padding: '14px 34px', borderLeft: '4px solid #ffb24a' }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 60, letterSpacing: 3, color: '#f4f2ec' }}>{nOn} × CHELYABINSK</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 2, color: '#ffd77a', marginTop: 4 }}>EACH TILE: THE REAL 2013 FIREBALL</div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Round 25: after the archive, our burst seen only through its light on a real city (the rooftops-and-facades plate of
 * the opening, public/assets/ph/plates/cityDay.jpg, from Poly Haven's sunset_jhbcentral, CC0). One long slow move across
 * the facades: the white-out, then the light of a source far brighter than the sun, low over the roofs off to the right,
 * throws the shadows of the towers beside it (off frame) hard across the facades and the roofs; as it falls and fades
 * the shadows wheel round, lengthen and soften; then the light settles, the sky warm at first and cooling to the day's grey.
 * Everything is drawn in one canvas: the plate dimmed (the camera's exposure clamped by the flash), the plate overexposed
 * and tinted by the source, masked by the shadows (polygons in plate space, so they stay on the buildings as the camera
 * moves), and the plate's own relief embossed toward the light, so window reveals and ledges catch it as it swings.
 */
const SPW = 3200, SPH = 1800;
// the towers off frame to the right whose shadows cross the facades (plate px: a point high on each, its width)
const TOWERS: [number, number, number][] = [[3350, -150, 300], [3600, 260, 380], [3420, 760, 170], [3950, -40, 520], [4300, 520, 300]];
export const ShotStreetLight: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const plate = useLoaded('assets/ph/plates/cityDay.jpg');
  const cv = useRef<HTMLCanvasElement>(null);
  const t = f - ARCH;
  const u = Math.max(0, Math.min(1, t / Math.max(1, dur - ARCH - 1)));
  // the source: a hold at full, then falling away over ~2 s with two late flares (fragments)
  const Ls = t < 3 ? 1 : Math.exp(-(t - 3) / 48) + 0.22 * bumpF(f, ARCH + 22, 1, 5) + 0.12 * bumpF(f, ARCH + 44, 1, 6);
  // the shadows wheel: steep and short at first, then lengthening toward the horizontal as the source sinks and moves on
  const ang = (124 + 56 * ease(Math.min(1, t / 105)) + 4 * u) * DEG;
  const pen = 3 + 22 * Math.min(1, t / 90);                       // a point at first, a spreading cloud later: softer edges
  const settle = interpolate(f, [ARCH + 45, ARCH + 120], [0, 1], clamp);
  // one long slow move: across the facades and in
  const sc = 0.66 + 0.06 * ease(u), ox = -(SPW * sc - 1920) * (0.05 + 0.75 * ease(u)), oy = -(SPH * sc - 1080) * (0.62 - 0.12 * ease(u));
  useLayoutEffect(() => {
    const c = cv.current; if (!c || !plate) return;
    const g = c.getContext('2d')!;
    const W = 1920, H = 1080;
    const tf = (x: number, y: number) => [ox + x * sc, oy + y * sc];
    const lit = document.createElement('canvas'); lit.width = W; lit.height = H; const gl = lit.getContext('2d')!;
    const msk = document.createElement('canvas'); msk.width = W; msk.height = H; const gm = msk.getContext('2d')!;
    // base: the plate as the clamped exposure leaves it, the shadow side lit by the sky and the bounce
    const amb = 0.42 + 0.55 * settle + 0.2 * (1 - Ls) * (1 - settle);
    g.filter = `brightness(${amb}) saturate(${0.8 + 0.2 * settle})`;
    g.drawImage(plate, ox, oy, SPW * sc, SPH * sc);
    // lit: overexposed, the colour of the source (white-hot, cooling to amber)
    const warm = Math.min(1, t / 40);
    gl.filter = `brightness(${1 + 2.6 * Ls}) sepia(${0.15 + 0.5 * warm}) saturate(${1.1 + 0.6 * warm}) contrast(1.05)`;
    gl.drawImage(plate, ox, oy, SPW * sc, SPH * sc);
    // emboss toward the light: the relief (window reveals, ledges, units) lit on the side facing it, shaded on the other
    const dx = -Math.cos(ang) * 5, dy = -Math.sin(ang) * 5;
    gl.filter = 'grayscale(1) brightness(1.4)'; gl.globalCompositeOperation = 'multiply'; gl.globalAlpha = 0.5;
    gl.drawImage(plate, ox + dx, oy + dy, SPW * sc, SPH * sc);
    gl.globalAlpha = 1; gl.globalCompositeOperation = 'source-over'; gl.filter = 'none';
    // the shadows of the towers, hard at first
    gm.fillStyle = '#fff'; gm.fillRect(0, 0, W, H);
    gm.filter = `blur(${pen}px)`; gm.fillStyle = '#000';
    const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
    for (const [px, py, w] of TOWERS) {
      const a = [px + n[0] * w / 2, py + n[1] * w / 2], b = [px - n[0] * w / 2, py - n[1] * w / 2], L = 9000;
      const q = [a, b, [b[0] + d[0] * L, b[1] + d[1] * L], [a[0] + d[0] * L, a[1] + d[1] * L]].map(([x, y]) => tf(x, y));
      gm.beginPath(); q.forEach(([x, y], i) => (i ? gm.lineTo(x, y) : gm.moveTo(x, y))); gm.closePath(); gm.fill();
    }
    gm.filter = 'none';
    gl.globalCompositeOperation = 'destination-in';
    // (the mask is white where lit: use it as alpha via a luminance-to-alpha pass)
    const md = gm.getImageData(0, 0, W, H), dd = md.data;
    for (let i = 0; i < dd.length; i += 4) { dd[i + 3] = dd[i]; }
    gm.putImageData(md, 0, 0);
    gl.drawImage(msk, 0, 0);
    gl.globalCompositeOperation = 'source-over';
    g.filter = 'none';
    g.globalAlpha = Math.min(1, 1.5 * Ls + 0.04);
    g.drawImage(lit, 0, 0);
    g.globalAlpha = 1;
  }, [plate, f, ox, oy, sc, ang, pen, Ls, settle, t]);
  // the source's glow in the sky, off to the right, falling; then the sky settles from warm to the day's cool grey
  const sx = 2150 - 120 * Math.min(1, t / 60), sy = -60 + 260 * Math.min(1, t / 70);
  const clip = interpolate(f, [ARCH, ARCH + 3, ARCH + 16], [1, 1, 0], clamp);
  const statDim = interpolate(f, [150, 168], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <canvas ref={cv} width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
      <AbsoluteFill style={{ mixBlendMode: 'screen', background: `radial-gradient(ellipse 1100px 800px at ${sx}px ${sy}px, rgba(255,226,180,${0.85 * Ls}) 0%, rgba(255,170,100,${0.35 * Ls}) 35%, rgba(255,150,90,0) 75%)` }} />
      <AbsoluteFill style={{ mixBlendMode: 'soft-light', opacity: 0.5 * (1 - settle) * Math.min(1, t / 25), background: 'linear-gradient(180deg, rgba(255,150,70,1), rgba(200,100,50,0.6))' }} />
      <AbsoluteFill style={{ mixBlendMode: 'soft-light', opacity: 0.45 * settle, background: 'linear-gradient(180deg, rgba(90,120,170,1), rgba(70,90,120,0.6))' }} />
      <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: clip, background: '#fff' }} />
      <AbsoluteFill style={{ opacity: statDim, background: 'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.35) 30%, rgba(0,0,0,0) 48%)' }} />
      <AbsoluteFill style={{ background: vignette(0.4) }} />
    </AbsoluteFill>
  );
};
