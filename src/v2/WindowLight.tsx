import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';
import { AB_BURST } from './Airburst';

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
const inPoly = (x: number, y: number, q: number[][]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xi, yi] = q[i], [xj, yj] = q[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const MOTES: number[][] = (() => { let q = 12345; const r = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
  return Array.from({ length: 420 }, () => [-0.9 + 2.5 * r(), 0.15 + 2.3 * r(), 0.5 + 1.45 * r(), r(), r()]); })();
const jit = Array.from({ length: 64 }, (_, i) => ((i * 0.6180339) % 1));

/** Round 22: the whole of 29 stays in this room (the cold reviewer's one praise was the light sweeping the wall; the exterior
 * is gone). The approach runs to AB_BURST: the light grows from a glow and swings ever faster across the wall and floor,
 * its shadows sharpening as it nears, flickering as the rock breaks up. On the burst the room whites out, the window's
 * shadows hard across it; then a long, dim decay while the burst cloud glows and cools, and dust hangs in what light is left. */
export const ROOM_CUT = AB_BURST;
const DEG = Math.PI / 180;
const kApp = (f: number) => Math.pow(Math.min(1, Math.max(0, f) / AB_BURST), 1.7);
const bumpF = (f: number, c: number, a: number, w: number) => (Math.abs(f - c) < w ? a * Math.cos(((f - c) / w) * (Math.PI / 2)) ** 2 : 0);
const PEAK = 46;
const preL = (f: number) => 0.12 + 9 * Math.pow(kApp(f), 1.8);
const roomLight = (f: number) => {
  if (f < AB_BURST - 3) return preL(f) + bumpF(f, 46, 1.1, 3) + bumpF(f, 55, 1.8, 3) + bumpF(f, 61, 2.6, 2);
  if (f <= AB_BURST) return interpolate(f, [AB_BURST - 3, AB_BURST], [preL(AB_BURST - 3), PEAK]);
  const t = f - AB_BURST;
  const hold = t < 9 ? PEAK - 1.6 * t : (PEAK - 14.4) * Math.exp(-(t - 9) / 6);
  return hold + 1.4 * Math.exp(-t / 70) + 0.5 + bumpF(f, AB_BURST + 13, 5, 3) + bumpF(f, AB_BURST + 24, 2.5, 4);
};
const dirAt = (f: number, daz = 0, del = 0) => {
  const k = kApp(Math.min(f, AB_BURST)), age = Math.max(0, f - AB_BURST);
  const az = (112 - 44 * k + daz) * DEG, el = (3 + 13 * k + 3 * ease(Math.min(1, age / 150)) + del) * DEG;   // the patch crosses the left wall and ends on the socket
  return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
};
/** The source's apparent size (the penumbra): broad and far at first, a hard point at the burst, then the cloud spreads. */
const softAt = (f: number) => (f < AB_BURST ? 2.6 - 2.15 * kApp(f) : 0.45 + 2.6 * ease(Math.min(1, Math.max(0, f - AB_BURST - 6) / 80)));
/** The fireball cools as it fades: white, then warm. */
const tintAt = (f: number) => {
  const w = interpolate(f, [AB_BURST, AB_BURST + 30, AB_BURST + 140], [0, 0.45, 1], clamp);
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
  const L = roomLight(f), s = dirAt(f), tint = tintAt(f), sw = softAt(f);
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
      if (r.kind === 2) { /* round 21: dim at first, so the glow has somewhere to build */ const gg = 0.05 + 0.75 * L; const m = idx * 4; for (let c = 0; c < 3; c++) gI.data[m + c] = 255 * ((gg * tint[c]) / (1 + gg * tint[c])); gI.data[m + 3] = 255; } // the sky through the glass, on its own softer layer
      else if (r.kind === 1) { if (sees(r.p[0], r.p[1], r.p[2], s, false)) g += 0.45 * L * Math.max(0.2, s[0]); } // a curtain's folds catch it
      else { const lam = r.n[0] * s[0] + r.n[1] * s[1] + r.n[2] * s[2]; if (lam > 0) { let v = 0; for (const q of ring) if (sees(r.p[0], r.p[1], r.p[2], q, true)) v++; v /= ring.length;
        // the glass is not clean: the patch carries a faint mottle (dust and streaks on the panes), brightest at its centre
        const mot = 0.86 + 0.14 * Math.sin(r.p[1] * 23 + r.p[2] * 17) * Math.sin(r.p[1] * 7.3 - r.p[2] * 31 + 1.3);
        g += 0.72 * L * lam * v * v * (3 - 2 * v) * mot; } }
      // beams: march the camera ray through the air
      let acc = 0; const tMax = Math.min(r.tS, 4.2), dt = tMax / STEPS;
      for (let k = 0; k < STEPS; k++) {
        const t = (k + jit[idx % 64]) * dt; /* dithered, so the steps do not band */ const x = r.d[0] * t, y = CAMH + r.d[1] * t, z = r.d[2] * t;
        if (sees(x, y, z, s, true)) acc += dt;
      }
      const m = idx * 4;
      for (let c = 0; c < 3; c++) { const gc = g * tint[c]; dI.data[m + c] = 255 * (gc / (1 + gc)); }
      dI.data[m + 3] = 255;
      const b = Math.min(0.55, 0.05 * L * acc);   // round 22: the beams never swamp the room, so the white-out keeps its shadows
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
      const a = Math.min(0.9, 0.11 * L * lit * (0.4 + 0.6 * ex) * (0.5 + m[3]));
      if (a < 0.01) continue;
      const r = (1.1 + 1.6 * m[3]) * (1.6 / zc) * 1.4;
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r * 2);
      gr.addColorStop(0, `rgba(${255 * tint[0]},${255 * tint[1]},${235 * tint[2]},${a})`); gr.addColorStop(1, 'rgba(255,240,220,0)');
      g.fillStyle = gr; g.fillRect(sx - r * 2, sy - r * 2, r * 4, r * 4);
    }
  }, [f, L, s, tint]);

  // round 22: locked off (shot 32 is the same frame, after), a flinch on the burst only
  const flinch = f > AB_BURST - 2 ? Math.exp(-(f - AB_BURST + 2) / 7) : 0;
  const fx = 8 * flinch * Math.sin(f * 2.7), fy = 6 * flinch * Math.sin(f * 3.3 + 1);
  // the burst clips the sensor: the room overexposes (the dodge does the lit surfaces), and a white veil from the window holds it
  const clip = interpolate(f, [AB_BURST - 1, AB_BURST, AB_BURST + 8, AB_BURST + 24], [0, 0.42, 0.34, 0], clamp);
  const bl = Math.min(1, L / 40);
  // when the stat lands (the pop card on the left), the left of the frame falls darker
  const statDim = interpolate(f, [AB_BURST + 75, AB_BURST + 95], [0, 1], clamp);
  const base = 0.42 * (0.35 + 0.65 * e);
  const full: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 };
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${fx}px, ${fy}px) scale(${1 + 0.01 * flinch})` }}>
        <div style={{ ...full, isolation: 'isolate' }}>
          <Img src={staticFile('assets/ph/plates/room.jpg')} style={{ ...full, filter: `brightness(${base}) saturate(0.85) contrast(1.04)` }} />
          <canvas ref={dodge} width={MW} height={MH} style={{ ...full, mixBlendMode: 'color-dodge', filter: 'blur(1.1px)' }} />
          {/* overexposed glass halates onto its frame */}
          <canvas ref={glass} width={MW} height={MH} style={{ ...full, mixBlendMode: 'color-dodge', filter: 'blur(7px)' }} />
        </div>
        <canvas ref={beams} width={MW} height={MH} style={{ ...full, mixBlendMode: 'screen', filter: 'blur(9px)', opacity: 0.9 }} />
        {/* bloom off the blown-out glass */}
        <div style={{ ...full, mixBlendMode: 'screen', opacity: Math.min(1, 0.06 * L),
          background: `radial-gradient(ellipse ${34 + 40 * bl}% ${52 + 45 * bl}% at 58% 42%, rgba(${255 * tint[0]},${255 * tint[1]},${255 * tint[2]},0.9), rgba(255,255,255,0) 70%)` }} />
      </AbsoluteFill>
      <canvas ref={motes} width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, mixBlendMode: 'screen' }} />
      <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: clip, background: 'radial-gradient(ellipse 75% 95% at 60% 42%, #fff 0%, rgba(255,248,236,0.75) 40%, rgba(255,244,228,0.2) 100%)' }} />
      <AbsoluteFill style={{ opacity: statDim, background: 'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.35) 30%, rgba(0,0,0,0) 48%)' }} />
      <AbsoluteFill style={{ background: vignette(0.45) }} />
    </AbsoluteFill>
  );
};

const EXPO: number[] = (() => {
  const out: number[] = []; let e = 1;
  for (let f = 0; f < 400; f++) { const target = 1 / (1 + 0.18 * roomLight(f)); e += (target - e) * (target < e ? 0.2 : 0.06); out.push(e); }
  return out;
})();
const expo = (f: number) => EXPO[Math.max(0, Math.min(EXPO.length - 1, Math.round(f)))];

/**
 * 29 as cut (round 11): inside, the light grows and swings across the room as the fireball comes down; on the flash, a hard
 * cut outside to the burst itself over the city, the train behind it (the room never has to carry the white-out).
 */
export const ShotAirburstCut: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return <ShotWindowFlash dur={dur} />;
};
