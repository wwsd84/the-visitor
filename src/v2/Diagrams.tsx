import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';
import * as TL from './timeline';

/** 2D diagram shots for video 2, in the documentary style: black, thin white lines, amber for what matters. */

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const ramp = (f: number, a: number, b: number) => ease(interpolate(f, [a, b], [0, 1], clamp));
const WHITE = '#e9ecf1', DIM = '#5b6472', RED = '#ff5a3c', BLUE = '#5d9cff';

/** Frame (relative to the shot's start) where the narration says `text`; falls back to `dflt`. */
export const cueIn = (shot: string, text: string, dflt = 0) => {
  const s = TL.SHOTS.find((x) => x.id === shot); if (!s) return dflt;
  const l = TL.LINES.find((x) => x.from >= s.from && x.from < s.from + s.dur && x.text.includes(text));
  return l ? l.from - s.from : dflt;
};

/** Deep-space backdrop textures, generated once: a soft nebula, three star layers and a grain tile (data URLs). */
const mulb = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tex = (() => {
  let v: { neb: string; stars: string[]; grain: string } | null = null;
  return () => {
    if (v) return v;
    const mk = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); return c.toDataURL('image/png'); };
    const neb = mk(1280, 720, (g) => {
      const r = mulb(5); g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 720);
      const cols = ['60,80,140', '120,70,60', '40,90,110', '90,60,120'];
      for (let i = 0; i < 70; i++) {
        const x = r() * 1280, y = 200 + (r() - 0.5) * 600, rad = 80 + r() * 260; const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(${cols[i % 4]},${0.09 + r() * 0.12})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    });
    const stars = [0, 1, 2].map((k) => mk(1920, 1080, (g) => {
      const r = mulb(11 + k); const n = [900, 260, 60][k];
      for (let i = 0; i < n; i++) {
        const x = r() * 1920, y = r() * 1080, s = [0.6, 1.0, 1.6][k] * (0.6 + r() * 0.8), a = [0.35, 0.55, 0.8][k] * (0.5 + r() * 0.5);
        g.fillStyle = `rgba(${215 + r() * 40},${220 + r() * 35},255,${a})`; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
        if (k === 2) { const gr = g.createRadialGradient(x, y, 0, x, y, s * 6); gr.addColorStop(0, `rgba(200,220,255,${a * 0.25})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s * 6, y - s * 6, s * 12, s * 12); }
      }
    }));
    const grain = mk(256, 256, (g) => { const r = mulb(3); const im = g.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 22; } g.putImageData(im, 0, 0); });
    v = { neb, stars, grain }; return v;
  };
})();

/** Diagram backdrop: drifting nebula, parallax star layers, animated grain, and a slow push-in on the content. */
const Bg: React.FC<{ children: React.ReactNode; tint?: string }> = ({ children, tint = '#05070b' }) => {
  const f = useCurrentFrame(); const t = tex();
  const layer = (src: string, k: number): React.CSSProperties => ({ position: 'absolute', inset: -60, backgroundImage: `url(${src})`, backgroundSize: '1920px 1080px', transform: `translate(${-f * 0.06 * (k + 1)}px, ${-f * 0.015 * (k + 1)}px)` });
  const gx = Math.floor(mulb(f + 1)() * 256), gy = Math.floor(mulb(f + 7)() * 256);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, #0d1118 0%, ${tint} 70%)`, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: -120, backgroundImage: `url(${t.neb})`, backgroundSize: 'cover', opacity: 0.85, transform: `translate(${-f * 0.04}px, 0) scale(${1.05 + f * 0.0001})`, mixBlendMode: 'screen' }} />
      {t.stars.map((s, k) => <div key={k} style={{ ...layer(s, k), opacity: 0.55 }} />)}
      <AbsoluteFill style={{ transform: `scale(${1 + Math.min(f, 600) * 0.00008})`, transformOrigin: '50% 50%' }}>{children}</AbsoluteFill>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${t.grain})`, backgroundPosition: `${gx}px ${gy}px`, opacity: 0.7, mixBlendMode: 'overlay' }} />
    </AbsoluteFill>
  );
};
const T: React.FC<{ x: number; y: number; s?: number; c?: string; a?: 'start' | 'middle' | 'end'; o?: number; f?: string; ls?: number; children: React.ReactNode }> = ({ x, y, s = 26, c = WHITE, a = 'start', o = 1, f = OSW, ls = 4, children }) => (
  <text x={x} y={y} fill={c} fontFamily={f} fontSize={s} letterSpacing={ls} textAnchor={a} opacity={o}>{children}</text>
);
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg style={{ position: 'absolute', inset: 0 }} width={1920} height={1080} viewBox="0 0 1920 1080">{children}</svg>
);
/** Irregular rock outline (deterministic). */
const rock = (cx: number, cy: number, r: number, seed = 1) => {
  const n = 11; let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 0.78 + 0.22 * Math.abs(Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453 % 1);
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r * k).toFixed(1)},${(cy + Math.sin(a) * r * k * 0.9).toFixed(1)}`;
  }
  return d + 'Z';
};
/** A standing person, height h px, feet at (x, y). */
const person = (x: number, y: number, h: number) => {
  const u = h / 18;
  return `M${x - 1.6 * u},${y} L${x - 1.2 * u},${y - 8 * u} L${x - 2.4 * u},${y - 9 * u} L${x - 2.2 * u},${y - 14 * u} L${x - 1 * u},${y - 15 * u} L${x + 1 * u},${y - 15 * u} L${x + 2.2 * u},${y - 14 * u} L${x + 2.4 * u},${y - 9 * u} L${x + 1.2 * u},${y - 8 * u} L${x + 1.6 * u},${y} Z M${x},${y - 15.4 * u} m-1.4,0 a${1.6 * u},${1.6 * u} 0 1,0 0.01,0`;
};

// ---------------------------------------------------------------- title
export const ShotTitle: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [8, 36, dur - 28, dur - 4], [0, 1, 1, 0], clamp);
  const sweep = interpolate(f, [0, dur], [-90, 90]);
  return (
    <AbsoluteFill style={{ background: '#000', alignItems: 'center', justifyContent: 'center' }}>
      <Svg>
        <g opacity={0.35 * o}>
          <circle cx={960} cy={540} r={300} fill="none" stroke={DIM} strokeWidth={1} />
          {Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <line key={i} x1={960 + Math.cos(a) * 284} y1={540 + Math.sin(a) * 284} x2={960 + Math.cos(a) * 300} y2={540 + Math.sin(a) * 300} stroke={i % 3 ? DIM : WHITE} strokeWidth={i % 3 ? 1 : 2} />; })}
          <line x1={960} y1={540} x2={960 + Math.cos((sweep * Math.PI) / 180) * 270} y2={540 + Math.sin((sweep * Math.PI) / 180) * 270} stroke={AMBER} strokeWidth={2} />
        </g>
      </Svg>
      <div style={{ opacity: o, fontFamily: "'Cinzel', serif", fontWeight: 700, color: '#f0e6d2', fontSize: 120, letterSpacing: 28, textShadow: '0 0 40px rgba(255,190,110,0.35)', transform: `scale(${1 + f * 0.0004})` }}>SIX HOURS</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- world maps (NASA Blue Marble texture, darkened)
type Site = { lat: number; lon: number; label: string; sub?: string; at: number; color?: string; left?: boolean };
const MapView: React.FC<{ lon: [number, number]; lat: [number, number]; sites: Site[]; f: number; night?: boolean; ring?: boolean }> = ({ lon, lat, sites, f, night = false, ring = false }) => {
  // crop window in degrees → place the equirectangular image so the window fills 1920×1080
  const wDeg = lon[1] - lon[0], hDeg = lat[1] - lat[0];
  const sx = 1920 / wDeg, sy = 1080 / hDeg;
  const X = (lo: number) => (lo - lon[0]) * sx, Y = (la: number) => (lat[1] - la) * sy;
  return (
    <AbsoluteFill style={{ background: '#020407', overflow: 'hidden' }}>
      <Img src={staticFile(night ? 'assets/earth_night_4k.jpg' : 'assets/earth_day_4k.jpg')} style={{ position: 'absolute', left: X(-180), top: Y(90), width: 360 * sx, height: 180 * sy, filter: night ? 'brightness(1.1) saturate(0.6)' : 'grayscale(0.85) brightness(0.32) contrast(1.25)' }} />
      <Svg>
        {Array.from({ length: 13 }, (_, i) => -180 + i * 30).map((g) => <line key={`m${g}`} x1={X(g)} y1={0} x2={X(g)} y2={1080} stroke="#ffffff" strokeOpacity={0.06} />)}
        {Array.from({ length: 7 }, (_, i) => -90 + i * 30).map((g) => <line key={`p${g}`} x1={0} y1={Y(g)} x2={1920} y2={Y(g)} stroke="#ffffff" strokeOpacity={0.06} />)}
        {sites.map((s, i) => {
          const p = ramp(f, s.at, s.at + 18); if (p <= 0) return null;
          const x = X(s.lon), y = Y(s.lat), c = s.color ?? AMBER; const pulse = ring ? ((f - s.at) % 45) / 45 : 1;
          return (
            <g key={i} opacity={p}>
              <circle cx={x} cy={y} r={7} fill={c} />
              <circle cx={x} cy={y} r={7 + (ring ? pulse * 28 : 18 * (1 - p) + 12)} fill="none" stroke={c} strokeWidth={1.5} opacity={ring ? 1 - pulse : 0.6} />
              <line x1={x + (s.left ? -9 : 9)} y1={y - 9} x2={x + (s.left ? -40 : 40)} y2={y - 40} stroke={c} strokeWidth={1.2} />
              <T x={x + (s.left ? -46 : 46)} y={y - 44} s={26} c={WHITE} a={s.left ? 'end' : 'start'}>{s.label}</T>
              {s.sub && <T x={x + (s.left ? -46 : 46)} y={y - 16} s={23} c={c} f={MONO} ls={1} a={s.left ? 'end' : 'start'}>{s.sub}</T>}
            </g>
          );
        })}
      </Svg>
    </AbsoluteFill>
  );
};

/** Asteroids caught before impact: the three the narration names, with their warning times. */
export const ShotImpactMap: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [0, 1]);
  const lon: [number, number] = [-38 + z * 6, 72 - z * 6], lat: [number, number] = [-2 + z * 3, 72 - z * 2];
  const nIn = cueIn('impactMap', 'Hungarian', 200);
  return <MapView f={f} lon={lon} lat={lat} sites={[
    { lat: 20.8, lon: 32.2, label: 'NUBIAN DESERT, SUDAN', sub: '2008 · 19 HOURS WARNING', at: 10 },
    { lat: 49.9, lon: 1.0, label: 'NORMANDY, FRANCE', sub: '2023 · ABOUT 7 HOURS', at: nIn + 60, left: true },
    { lat: 52.6, lon: 12.7, label: 'NEAR BERLIN', sub: '2024 · 3 HOURS', at: nIn + 190 },
  ]} />;
};

/** ATLAS: four telescopes, two hemispheres, the whole dark sky every night. */
export const ShotAtlas: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [0, 1]);
  return <MapView f={f} night ring lon={[-172 + z * 6, 62 - z * 4]} lat={[-62, 62]} sites={[
    { lat: 20.1, lon: -156.0, label: 'HAWAIʻI', sub: 'HALEAKALĀ + MAUNA LOA', at: 6, color: BLUE },
    { lat: -30.5, lon: -70.8, label: 'RÍO HURTADO', sub: 'CHILE', at: 26, color: BLUE },
    { lat: -32.4, lon: 20.8, label: 'SUTHERLAND', sub: 'SOUTH AFRICA', at: 36, color: BLUE },
  ]} />;
};

// ---------------------------------------------------------------- sizes
/** Every rock caught before impact was tiny: drawn to scale beside a person and a car. */
export const ShotScale: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const M = 120, G = 760; // px per metre, ground line
  const out = cueIn('scale', 'hurt people', dur - 90);
  const fade = interpolate(f, [out + 20, out + 70], [1, 0], clamp);
  const items: [number, number, string, string, number][] = [ // x, size m, label, sub, appear
    [620, 4, '2008 TC3', '≈ 4 M', 20], [1080, 1, '2023 CX1', '≈ 1 M', 50], [1300, 1, '2024 BX1', '≈ 1 M', 70],
  ];
  return (
    <Bg>
      <Svg>
        <g opacity={fade}>
          <line x1={120} y1={G} x2={1800} y2={G} stroke={DIM} strokeWidth={1.5} opacity={ramp(f, 0, 20)} />
          <path d={person(220, G, 1.8 * M)} fill="none" stroke={WHITE} strokeWidth={1.6} opacity={ramp(f, 4, 24)} />
          <T x={220} y={G + 44} s={20} c={DIM} a="middle" f={MONO} ls={1} o={ramp(f, 4, 24)}>PERSON · 1.8 M</T>
          <g opacity={ramp(f, 90, 110)}>
            <path d={`M1480,${G} l0,-70 l60,-10 l80,-60 l220,0 l60,60 l40,10 l0,70 Z`} transform={`translate(${-1480 + 1440},0) scale(1)`} fill="none" stroke={WHITE} strokeWidth={1.6} />
            <T x={1640} y={G + 44} s={20} c={DIM} a="middle" f={MONO} ls={1}>CAR · 4.5 M</T>
          </g>
          {items.map(([x, m, l, s, at], i) => {
            const r = (m * M) / 2; const p = ramp(f, at, at + 20);
            return (
              <g key={i} opacity={p}>
                <path d={rock(x, G - r, r, i + 3)} fill="#1a1d22" stroke={AMBER} strokeWidth={1.6} />
                <T x={x} y={G - 2 * r - 34} s={24} a="middle">{l}</T>
                <T x={x} y={G - 2 * r - 8} s={23} c={AMBER} a="middle" f={MONO} ls={1}>{s}</T>
              </g>
            );
          })}
        </g>
      </Svg>
    </Bg>
  );
};

/** The fictional rock beside Chelyabinsk's and a football pitch. */
export const ShotSize60: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const M = 11, G = 820, x0 = 640; // px per metre
  const pitch = 105 * M;
  return (
    <Bg>
      <Svg>
        <g opacity={ramp(f, 30, 60)}>
          <rect x={x0} y={G - 6} width={pitch} height={6} fill="#1b3a24" />
          <line x1={x0} y1={G + 30} x2={x0 + pitch} y2={G + 30} stroke={DIM} strokeWidth={1} />
          <line x1={x0} y1={G + 22} x2={x0} y2={G + 38} stroke={DIM} /><line x1={x0 + pitch} y1={G + 22} x2={x0 + pitch} y2={G + 38} stroke={DIM} />
          <T x={x0 + pitch / 2} y={G + 66} s={20} c={DIM} a="middle" f={MONO} ls={1}>FOOTBALL PITCH · 105 M</T>
        </g>
        <g opacity={ramp(f, 8, 30)}>
          <path d={rock(x0 + 380, G - 30 * M, 30 * M, 7)} fill="#16191e" stroke={AMBER} strokeWidth={2} />
          <T x={x0 + 380} y={G - 60 * M - 40} s={30} a="middle">THE ROCK · 60 M</T>
          <T x={x0 + 380} y={G - 60 * M - 10} s={23} c={AMBER} a="middle" f={MONO} ls={1}>FICTION</T>
        </g>
        <g opacity={ramp(f, 50, 75)}>
          <path d={rock(x0 + 880, G - 9 * M, 9 * M, 2)} fill="#16191e" stroke={WHITE} strokeWidth={1.6} />
          <T x={x0 + 880} y={G - 18 * M - 36} s={24} a="middle">CHELYABINSK</T>
          <T x={x0 + 880} y={G - 18 * M - 10} s={23} c={DIM} a="middle" f={MONO} ls={1}>≈ 18 M · 2013</T>
        </g>
        <g opacity={ramp(f, 80, 100)}>
          <path d={person(x0 + 1180, G, 1.8 * M)} fill={WHITE} />
          <T x={x0 + 1180} y={G - 40} s={23} c={DIM} a="middle" f={MONO} ls={1}>PERSON</T>
        </g>
      </Svg>
    </Bg>
  );
};

// ---------------------------------------------------------------- the Sun blind spot
/** Top-down: the Sun, Earth, the glare cone telescopes can't look into, and a rock coming out of it. */
export const ShotBlindSun: React.FC<{ dur: number; fiction?: boolean }> = ({ dur, fiction = false }) => {
  const f = useCurrentFrame();
  const E = [1360, 540], S = [260, 540];
  const cone = ramp(f, fiction ? 0 : cueIn('blindSun', "can't look", 120) - 10, (fiction ? 0 : cueIn('blindSun', "can't look", 120)) + 20);
  const path = ramp(f, fiction ? 10 : 20, fiction ? 90 : 110);
  const start = [520, 470];
  const px = start[0] + (E[0] - 60 - start[0]) * path, py = start[1] + (E[1] - 8 - start[1]) * path;
  return (
    <Bg tint="#04060a">
      <Svg>
        <defs><radialGradient id="sun"><stop offset="0" stopColor="#fff4d6" /><stop offset="0.25" stopColor="#ffd27a" /><stop offset="1" stopColor="#ff9a3c" stopOpacity={0} /></radialGradient></defs>
        <circle cx={S[0]} cy={S[1]} r={240} fill="url(#sun)" opacity={0.85} />
        <circle cx={S[0]} cy={S[1]} r={62} fill="#fff1cc" />
        <T x={S[0]} y={S[1] + 120} s={24} a="middle" c="#ffe2a8">THE SUN</T>
        {/* glare cone from Earth toward the Sun */}
        <path d={`M${E[0]},${E[1]} L${E[0] - 1100},${E[1] - 330} L${E[0] - 1100},${E[1] + 330} Z`} fill={RED} opacity={0.12 * cone} />
        <path d={`M${E[0]},${E[1]} L${E[0] - 1100},${E[1] - 330} M${E[0]},${E[1]} L${E[0] - 1100},${E[1] + 330}`} stroke={RED} strokeWidth={1.5} strokeDasharray="8 8" opacity={cone} fill="none" />
        <T x={E[0] - 560} y={E[1] + 250} s={28} c={RED} a="middle" o={cone}>TOO BRIGHT · CAN'T SEE HERE</T>
        {/* night side: where telescopes look */}
        <path d={`M${E[0]},${E[1]} L${E[0] + 520},${E[1] - 420} A660,660 0 0,1 ${E[0] + 520},${E[1] + 420} Z`} fill={BLUE} opacity={0.07 * ramp(f, 0, 30)} />
        <T x={E[0] + 330} y={E[1] - 300} s={22} c={BLUE} a="middle" o={ramp(f, 0, 30)}>NIGHT SKY · WHERE WE LOOK</T>
        <circle cx={E[0]} cy={E[1]} r={30} fill="#2a6fd6" />
        <path d={`M${E[0]},${E[1] - 30} A30,30 0 0,1 ${E[0]},${E[1] + 30} Z`} fill="#06101f" opacity={0.75} />
        <T x={E[0]} y={E[1] + 76} s={24} a="middle">EARTH</T>
        {/* the rock's path, out of the glare */}
        <line x1={start[0]} y1={start[1]} x2={px} y2={py} stroke={AMBER} strokeWidth={2.2} strokeDasharray="10 7" opacity={path > 0 ? 1 : 0} />
        <circle cx={px} cy={py} r={6} fill={AMBER} opacity={path > 0 ? 1 : 0} />
        <T x={start[0] + 40} y={start[1] - 30} s={22} c={AMBER} o={ramp(f, 30, 50)}>{fiction ? 'THE ROCK (FICTION)' : 'CHELYABINSK, 2013'}</T>
      </Svg>
    </Bg>
  );
};

// ---------------------------------------------------------------- 2019 OK
/** Earth, the Moon's orbit, and 2019 OK's path a fifth of the way out. */
export const ShotEarthMoon: React.FC<{ dur: number; miss?: boolean }> = ({ dur, miss = false }) => {
  const f = useCurrentFrame();
  const zoom = miss ? interpolate(f, [0, dur], [1, 1.9], { ...clamp, easing: ease }) : 1;
  const E = [1200, 560], R = 400; // Moon orbit radius px
  const d = R / 5.4; // 70,000 / 384,400 of the orbit
  const p = miss ? 1 : ramp(f, 20, dur - 20);
  const a0 = [E[0] - 900, E[1] - d - 120], a1 = [E[0] + 900, E[1] - d + 120];
  const bx = a0[0] + (a1[0] - a0[0]) * p, by = a0[1] + (a1[1] - a0[1]) * p;
  const moonA = -0.6 + f * 0.0008;
  return (
    <Bg>
      <Svg>
        <g transform={`translate(${E[0]},${E[1]}) scale(${zoom}) translate(${-E[0]},${-E[1]})`}>
          <circle cx={E[0]} cy={E[1]} r={R} fill="none" stroke={DIM} strokeWidth={1.2 / zoom} strokeDasharray={`${6 / zoom} ${6 / zoom}`} />
          <circle cx={E[0] + Math.cos(moonA) * R} cy={E[1] + Math.sin(moonA) * R} r={9} fill="#c9c9c9" />
          <T x={E[0] + Math.cos(moonA) * R + 18} y={E[1] + Math.sin(moonA) * R + 8} s={22 / zoom}>MOON</T>
          <circle cx={E[0]} cy={E[1]} r={16} fill="#2a6fd6" />
          <T x={E[0]} y={E[1] + 46 / zoom} s={22 / zoom} a="middle">EARTH</T>
          <line x1={a0[0]} y1={a0[1]} x2={bx} y2={by} stroke={AMBER} strokeWidth={2.2 / zoom} />
          <circle cx={bx} cy={by} r={6 / zoom} fill={AMBER} />
          <T x={E[0] - 300} y={a0[1] + 96} s={24 / zoom} c={AMBER} o={ramp(f, 10, 30)}>2019 OK · ≈ 100 M</T>
          {miss && (
            <g opacity={ramp(f, 20, 45)}>
              <line x1={E[0]} y1={E[1] - 20} x2={E[0]} y2={E[1] - d + 4} stroke={WHITE} strokeWidth={1.4 / zoom} />
              <T x={E[0] + 14 / zoom} y={E[1] - d / 2 + 6 / zoom} s={22 / zoom}>≈ 70,000 KM</T>
              <T x={E[0] + R * 0.72} y={E[1] + R * 0.78} s={20 / zoom} c={DIM} f={MONO} ls={1}>MOON ≈ 384,000 KM</T>
            </g>
          )}
        </g>
      </Svg>
    </Bg>
  );
};

// ---------------------------------------------------------------- the countdown screens
const Panel: React.FC<{ children: React.ReactNode; title: string; c?: string }> = ({ children, title, c = DIM }) => (
  <div style={{ position: 'absolute', left: 260, top: 200, width: 1400, height: 680, border: `1px solid ${c}`, background: 'rgba(8,11,16,0.92)', padding: '34px 44px', boxSizing: 'border-box' }}>
    <div style={{ fontFamily: MONO, fontSize: 22, color: c, letterSpacing: 2, marginBottom: 26 }}>{title}</div>
    {children}
  </div>
);
/** The public list of new objects waiting for confirmation. Ours lands on top. */
export const ShotNeocp: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const rows = [['P21kR1x', '04:52', '19.2', '100', 'NEW'], ['A11bQ3z', '03:10', '21.8', '41', ''], ['C44kT9a', '02:47', '22.1', '12', ''], ['ZTF0bF2', '01:58', '20.9', '63', ''], ['P21kM0c', '00:31', '21.4', '8', ''], ['K25Wq7e', '23:02', '22.0', '27', '']];
  const drop = ramp(f, 12, 30);
  return (
    <Bg>
      <Panel title="NEAR-EARTH OBJECT CONFIRMATION LIST · PUBLIC">
        <div style={{ fontFamily: MONO, fontSize: 26, color: DIM, display: 'grid', gridTemplateColumns: '260px 200px 200px 220px 1fr', rowGap: 18 }}>
          {['OBJECT', 'POSTED', 'MAG', 'NEO SCORE', ''].map((h) => <div key={h} style={{ color: '#3e4653' }}>{h}</div>)}
          {rows.map((r, i) => r.map((c, j) => (
            <div key={`${i}${j}`} style={{ color: i === 0 ? (j === 4 ? '#111' : AMBER) : DIM, opacity: i === 0 ? drop : 1, transform: i === 0 ? `translateY(${(1 - drop) * -20}px)` : `translateY(${drop * 0}px)`, background: i === 0 && j === 4 ? AMBER : 'none', padding: i === 0 && j === 4 ? '0 10px' : 0, justifySelf: 'start' }}>{c}</div>
          )))}
        </div>
      </Panel>
    </Bg>
  );
};
/** Automated orbit solutions: a fan of possible paths, the odds of a hit climbing. */
export const ShotProbability: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const hit = cueIn('probability', 'might hit', dur - 60);
  const steps: [number, number][] = [[0, 0], [30, 2], [90, 11], [hit - 20, 38]];
  let v = 0; for (const [t, val] of steps) if (f >= t) v = val;
  const spread = interpolate(f, [0, dur], [1, 0.45]);
  const E = [1450, 560];
  return (
    <Bg>
      <Svg>
        <circle cx={E[0]} cy={E[1]} r={36} fill="#2a6fd6" />
        <T x={E[0]} y={E[1] + 80} s={22} a="middle">EARTH</T>
        {Array.from({ length: 21 }, (_, i) => {
          const k = (i - 10) / 10; const endY = E[1] + k * 330 * spread; const through = Math.abs(endY - E[1]) < 36;
          return <path key={i} d={`M260,${520 + k * 40} Q900,${540 + k * 140 * spread} ${E[0] + 40},${endY}`} fill="none" stroke={through ? RED : WHITE} strokeOpacity={through ? 0.9 : 0.22} strokeWidth={through ? 2 : 1} />;
        })}
        <T x={260} y={300} s={30} c={DIM}>IMPACT PROBABILITY</T>
        <T x={260} y={420} s={130} c={v >= 38 ? RED : WHITE} ls={2}>{v}%</T>
        <T x={260} y={820} s={20} c={DIM} f={MONO} ls={1}>AUTOMATED ORBIT SOLUTIONS · NASA · ESA</T>
      </Svg>
    </Bg>
  );
};
/** −3:00: certainty, and a corridor narrowing toward a city. */
export const ShotCorridor: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const n = interpolate(f, [0, dur], [1, 0.35], { ...clamp, easing: ease });
  return (
    <Bg tint="#050608">
      <Svg>
        {Array.from({ length: 17 }, (_, i) => <line key={`v${i}`} x1={i * 120} y1={0} x2={i * 120} y2={1080} stroke="#fff" strokeOpacity={0.05} />)}
        {Array.from({ length: 10 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 120} x2={1920} y2={i * 120} stroke="#fff" strokeOpacity={0.05} />)}
        <path d={`M0,700 ${Array.from({ length: 49 }, (_, i) => `L${i * 40},${700 + 40 * Math.sin(i * 0.45) + 22 * Math.sin(i * 1.3)}`).join(' ')} L1920,1080 L0,1080 Z`} fill="#0d141b" stroke="#24313d" />
        <g transform="translate(160,170) rotate(17)">
          <rect x={0} y={-140 * n} width={1500} height={280 * n} fill={RED} opacity={0.18} />
          <rect x={0} y={-140 * n} width={1500} height={280 * n} fill="none" stroke={RED} strokeWidth={2} />
          <line x1={0} y1={0} x2={1500} y2={0} stroke={RED} strokeDasharray="6 10" opacity={0.6} />
        </g>
        <circle cx={1550} cy={630} r={9} fill="#ffd2c4" />
        <T x={1570} y={620} s={28} c="#ffd2c4" o={ramp(f, 30, 60)}>CITY · 1 MILLION PEOPLE</T>
        <T x={1800} y={120} s={22} c={RED} f={MONO} ls={2} a="end">IMPACT CORRIDOR · PROBABILITY 100%</T>
      </Svg>
    </Bg>
  );
};
/** Ten months to reach an asteroid vs three hours left. */
export const ShotDartCompare: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const W = 1300, months = 10, hours = 3; const px3h = (W * hours) / (months * 30.4 * 24);
  return (
    <Bg>
      <Svg>
        <T x={300} y={360} s={30}>FLYING A SPACECRAFT TO AN ASTEROID</T>
        <T x={300} y={394} s={23} c={DIM} f={MONO} ls={1}>DART · LAUNCH NOV 2021 → IMPACT SEP 2022</T>
        <rect x={300} y={420} width={W * ramp(f, 10, 60)} height={34} fill={WHITE} opacity={0.85} />
        <T x={300 + W + 20} y={448} s={28} c={WHITE} o={ramp(f, 50, 70)}>10 MONTHS</T>
        <T x={300} y={620} s={30} c={RED} o={ramp(f, 70, 90)}>TIME LEFT</T>
        <rect x={300} y={650} width={Math.max(2, px3h)} height={34} fill={RED} opacity={ramp(f, 80, 95)} />
        <T x={330} y={678} s={28} c={RED} o={ramp(f, 90, 110)}>3 HOURS</T>
      </Svg>
    </Bg>
  );
};
/** The emergency alert on a phone screen in a dark room. */
export const ShotPhoneAlert: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const on = ramp(f, 6, 14); const z = interpolate(f, [0, dur], [1, 1.08]);
  return (
    <AbsoluteFill style={{ background: '#010203', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: `radial-gradient(circle, rgba(120,150,210,${0.18 * on}) 0%, rgba(0,0,0,0) 65%)` }} />
      <div style={{ transform: `scale(${z}) rotate(-4deg)`, width: 430, height: 880, borderRadius: 56, background: '#0b0c0f', border: '2px solid #23262c', padding: 18, boxSizing: 'border-box', boxShadow: '0 30px 80px rgba(0,0,0,0.8)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 42, background: `linear-gradient(#141a26, #0a0d14)`, opacity: 0.3 + on * 0.7, padding: '70px 22px', boxSizing: 'border-box' }}>
          <div style={{ fontFamily: OSW, fontSize: 64, color: '#dfe6f2', textAlign: 'center', letterSpacing: 2 }}>06:52</div>
          <div style={{ marginTop: 60, background: 'rgba(235,238,245,0.95)', borderRadius: 22, padding: '22px 22px', opacity: on }}>
            <div style={{ fontFamily: MONO, fontSize: 23, color: '#b3261e', fontWeight: 500, letterSpacing: 1 }}>⚠ EMERGENCY ALERT</div>
            <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 22, color: '#111', marginTop: 10, lineHeight: 1.35 }}>
              Extreme threat. Stay indoors. Move to an inner room, <b>away from windows</b>, and stay there until told it is safe.
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- closing the gap
/** 100 city-killer asteroids near Earth: about 40 found, the rest unknown. */
export const ShotPercent: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <Bg>
      <Svg>
        {Array.from({ length: 100 }, (_, i) => {
          const c = i % 20, r = Math.floor(i / 20); const found = (i * 37) % 100 < 40;
          const x = 820 + c * 44, y = 330 + r * 88; const p = ramp(f, 4 + i * 0.25, 14 + i * 0.25);
          return <path key={i} d={rock(x, y, 15, i)} fill={found ? AMBER : 'none'} stroke={found ? AMBER : DIM} strokeWidth={1.2} opacity={p * (found ? 1 : 0.7)} />;
        })}
        <T x={820} y={820} s={22} c={AMBER} o={ramp(f, 40, 60)}>■ FOUND</T>
        <T x={1000} y={820} s={22} c={DIM} o={ramp(f, 40, 60)}>□ NOT YET FOUND</T>
        <T x={820} y={250} s={20} c={DIM} f={MONO} ls={1} o={ramp(f, 0, 20)}>NEAR-EARTH ASTEROIDS LARGER THAN 140 M (1 SHAPE ≈ 1%)</T>
      </Svg>
    </Bg>
  );
};

// ---------------------------------------------------------------- credits
export const ShotCredits: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  // round 8: the credits were one 10 s wall of small grey text; now two pages, larger and brighter
  // round 29d: the end card (the recap and WATCH NEXT) holds the last 12 s, where YouTube's end-screen elements go; the
  // credit pages come first (it was on for 9.5 s, then the credits replaced it)
  // round 29f: the sources page (about 250 words held 4 s, unreadable) moves to the video description; the end card
  // comes up at 4.3 s and holds the rest (about 16 s), the whole YouTube end-screen window
  const b = interpolate(f, [0, 16, 112, 124], [0, 1, 1, 0], clamp), b2 = 0;
  const a = interpolate(f, [128, 150], [0, 1], clamp);
  const col = (title: string, rows: string[], c: string) => (
    <div style={{ width: 760 }}>
      <div style={{ fontFamily: OSW, fontSize: 60, letterSpacing: 12, color: c }}>{title}</div>
      <div style={{ width: 56, height: 3, background: c, margin: '16px 0 34px' }} />
      {rows.map((r, i) => <div key={r} style={{ fontFamily: MONO, fontSize: 30, color: '#d3d8df', marginBottom: 22, lineHeight: 1.35, opacity: interpolate(f, [140 + i * 12 + (c === AMBER ? 0 : 30), 154 + i * 12 + (c === AMBER ? 0 : 30)], [0, 1], clamp) }}>{r}</div>)}
    </div>
  );
  const head = (t: string) => <div style={{ fontFamily: OSW, fontSize: 28, letterSpacing: 6, color: '#eef0f3', marginTop: 30, marginBottom: 8 }}>{t}</div>;
  const line = (t: string) => <div style={{ fontFamily: MONO, fontSize: 27, color: '#b3bac5', lineHeight: 1.45, marginBottom: 6 }}>{t}</div>;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* round 30 (21 s static, scored 6): the sky drifts behind the end card, the rows arrive one by one */}
      <Img src={staticFile('assets/milky_way.jpg')} style={{ position: 'absolute', left: -120, top: -80, width: 2160, height: 1240, objectFit: 'cover', opacity: 0.16 * a, transform: `translate(${-f * 0.12}px, ${f * 0.03}px) scale(${1.05 + f * 0.0001})` }} />
      <AbsoluteFill style={{ opacity: a, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', paddingTop: 110, boxSizing: 'border-box', gap: 90 }}>
        {col('REAL', ['13 asteroids spotted before impact', 'Chelyabinsk, 2013: unseen, from the Sun', 'Its shock wave hurt about 1,500 people', 'DART moved an asteroid in 2022'], AMBER)}
        {col('FICTION', ['A 60-metre rock out of the Sun', 'The six-hour countdown', 'The observer, the city, the alert, the rooms'], '#e9ecf1')}
      </AbsoluteFill>
      {/* round 29b: room for YouTube's end-screen elements (The Visitor) under a plain heading, the lower half kept clear */}
      <AbsoluteFill style={{ opacity: a, top: 640, alignItems: 'center' }}>
        <div style={{ fontFamily: OSW, fontSize: 40, letterSpacing: 14, color: '#9aa3b0' }}>WATCH NEXT · THE VISITOR</div>
        <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: 3, color: '#c9ced6', marginTop: 6 }}>AN OBJECT FROM ANOTHER STAR</div>
        {/* round 29c: the slot had nothing in it ("floats over nothing"); The Visitor's own thumbnail sits where YouTube's video element goes */}
        <div style={{ marginTop: 20, width: 496, height: 279, boxShadow: '0 0 0 2px rgba(231,211,176,0.55), 0 18px 60px rgba(0,0,0,0.7)', overflow: 'hidden' }}>
          <Img src={staticFile('assets/v2/visitor_endcard.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: b, padding: '0 220px', boxSizing: 'border-box', justifyContent: 'center' }}>
        <div style={{ fontFamily: "'Cinzel', serif", fontWeight: 700, fontSize: 64, letterSpacing: 16, color: '#f0e6d2', marginBottom: 6 }}>SIX HOURS</div>
        {head('SOURCES')}
        {line('[1] Jenniskens et al. (2009), Nature 458, 485 · [2] ESA NEO Coordination Centre, past impactors')}
        {line('[3] Popova et al. (2013), Science 342, 1069 · [4] Encyclopaedia Britannica, Tunguska event')}
        {line('[5] NASA / JPL CNEOS · [6] Thomas et al. (2023), Nature 616, 448')}
        {head('MUSIC AND SOUND')}
        {line('Epidemic Sound · "Question Mark", Dream Cave · "Mystical Tension", Dream Cave · "Never the End", Stefan Ekström · Sound effects: Epidemic Sound')}
        {head('3D')}
        {line('The observer at the window: Renderpeople · "Eric Rigged 001" (Sketchfab, CC BY 4.0), animation: Mixamo, shown as a silhouette · Models, textures, HDRIs and the background photographs of the reconstructions: Poly Haven (CC0)')}
        {head('ARCHIVE')}
        {line('NASA, ESA, ESO, EUMETSAT, Rubin Observatory, ATLAS and Wikimedia Commons contributors · every image credited on screen and in the description')}
        <div style={{ fontFamily: MONO, fontSize: 28, letterSpacing: 2, color: '#e7d3b0', marginTop: 36 }}>Made by hand, without AI-generated video.</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: b2, padding: '0 220px', boxSizing: 'border-box', justifyContent: 'center' }}>
        {head('ARCHIVE IMAGERY AND FOOTAGE')}
        {line('DART/DRACO: NASA/Johns Hopkins APL · Sun: NASA/SDO and the AIA, EVE and HMI science teams · NEO Surveyor: NASA/JPL-Caltech · Comet Lovejoy, 2011: courtesy of SOHO/LASCO consortium; SOHO is an ESA–NASA project · 2014 AA discovery images: NASA/JPL-Caltech/CSS-Univ. of Arizona')}
        {line('Earth, Moon and Milky Way maps: Solar System Scope (CC BY 4.0), based on NASA imagery · Rubin First Look: NSF–DOE Vera C. Rubin Observatory (CC BY 4.0) · Tunguska from orbit: EOX Sentinel-2 cloudless 2016, contains modified Copernicus Sentinel data (CC BY 4.0)')}
        {line('Control rooms: ESO/M. Zamani, E. Facon/ESO, ESO; ESO/A. Santerne (CC BY 4.0) · Paranal time-lapses: ESO/J. Colosimo, R. Wesson/ESO, ESO/C. Malin (CC BY 4.0) · Castle Bravo, 1954: U.S. DOE (public domain)')}
        {line('Trail at dawn: Alex Alishevskikh (CC BY-SA 2.0, window frame added) · Arlington House, Margate: Mutney (CC BY-SA 4.0, rock added) · Inner corridor: Piotrus (CC BY-SA 3.0) · all via Wikimedia Commons')}
        {line('2008 TC3 expedition: NASA/SETI Institute/P. Jenniskens · Meteosat-8 views of the 2008 TC3 fireball: © EUMETSAT 2008 (spot retouched out, then restored) · 2018 LA: NASA/JPL-Caltech/CSS-Univ. of Arizona · 2023 CX1: Wokege (CC BY-SA 4.0) · 2024 BX1 over Berlin: Michael Aye, Franck Marchis (CC0) · 2024 YR4: ATLAS / University of Hawaiʻi / NASA')}
        {line('Observatories at night, Wikimedia Commons (CC BY-SA 4.0): TÜBİTAK RTT150, R. Ya. Zhuchkov · GOTO, La Palma, Benjamin Godson · TNG, La Palma, Gianni0088')}
        {line('Catalina Sky Survey: Daniel Oberhaus (CC BY-SA 4.0) · 2008 TC3: NASA/SETI Institute/P. Jenniskens · Tunguska, 1929: Leonid Kulik · Shock wave arriving, Kalachevo, 2013: Христофор Балько / Wikimedia Commons (CC BY 3.0, excerpted and enlarged) · City time-lapse: “Sunset on Avenue Marie-José, Woluwe-Saint-Lambert”, Trougnouf / Wikimedia Commons (CC BY 4.0), played in reverse and graded')}
        {line('Chelyabinsk fireball dashcam, Magnitogorsk: Noo4891 / Wikimedia Commons (public domain) · Chelyabinsk fireball dashcam, 15 Feb 2013 (the climax and its aftermath): Aleksandr Ivanov / Wikimedia Commons (CC BY 3.0, text removed) · Chelyabinsk trail: Uragan. TT; Nikita Plekhanov (CC BY-SA 3.0, cropped) · Window blown in: “Broken window in Chelyabinsk”, Miass / Wikimedia Commons (CC BY-SA 3.0, cropped)')}
        {line('Europe at night from the ISS: NASA Johnson Space Center, Earth Science and Remote Sensing Unit · Infrared asteroid: NASA/JPL-Caltech/UCLA (WISE) · DART debris tail: NASA, ESA, J.-Y. Li (PSI), J. DePasquale (STScI) · Dimorphos boulders: NASA, ESA, D. Jewitt (UCLA)')}
        {line('Rubin video re-encoded, images cropped and graded; survey fields cut from Rubin’s Virgo cluster image')}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- −4:30: telescopes further west take their turn
/** Night-side map: dawn has reached the discovery site; observatories still in darkness to the west join in, one by one. */
export const ShotNightEarth: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const lon: [number, number] = [-175, 60], lat: [number, number] = [-58, 66];
  const X = (lo: number) => ((lo - lon[0]) * 1920) / (lon[1] - lon[0]);
  const term = X(24); // the dawn line
  const step = Math.max(28, Math.floor((dur - 60) / 5));
  return (
    <AbsoluteFill>
      <MapView f={f} night ring lon={lon} lat={lat} sites={[
        { lat: 38, lon: 23, label: 'DISCOVERY · DAWN', sub: 'FICTION', at: 4, color: AMBER },
        { lat: 28.76, lon: -17.89, label: 'LA PALMA', sub: 'CANARY ISLANDS', at: 4 + step, color: BLUE },
        { lat: 32.44, lon: -110.79, label: 'MOUNT LEMMON', sub: 'ARIZONA', at: 4 + step * 2, color: BLUE },
        { lat: -30.24, lon: -70.74, label: 'CERRO PACHÓN', sub: 'CHILE', at: 4 + step * 3, color: BLUE },
        { lat: 20.71, lon: -156.25, label: 'HALEAKALĀ', sub: 'HAWAIʻI', at: 4 + step * 4, color: BLUE },
      ]} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: term, right: 0, background: 'linear-gradient(90deg, rgba(120,150,200,0.0) 0%, rgba(150,170,210,0.22) 12%, rgba(150,170,210,0.28) 100%)', mixBlendMode: 'screen' }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: term - 1, width: 2, background: 'rgba(255,200,140,0.5)' }} />
      <div style={{ position: 'absolute', top: 960, left: term + 18, fontFamily: MONO, fontSize: 23, letterSpacing: 2, color: '#ffd2a0' }}>DAYLIGHT →</div>
      <div style={{ position: 'absolute', top: 960, left: term - 18, transform: 'translateX(-100%)', fontFamily: MONO, fontSize: 23, letterSpacing: 2, color: '#9fb8e8' }}>← STILL DARK</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- NEO Surveyor
/** Where we can look: telescopes on the ground see the night sky; a space telescope between Earth and the Sun can look much closer to the Sun's glare. */
export const ShotSurveyor: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const S = [200, 540], E = [1520, 540], L1 = [1240, 540];
  const g1 = ramp(f, 10, 40), g2 = ramp(f, 70, 110);
  const wedge = (c: number[], a0: number, a1: number, r: number) => {
    // angles measured from the Sun direction (pointing left), in degrees
    const p = (a: number) => [c[0] - Math.cos((a * Math.PI) / 180) * r, c[1] - Math.sin((a * Math.PI) / 180) * r];
    const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${c[0]},${c[1]} L${x0},${y0} A${r},${r} 0 0,1 ${x1},${y1} Z`;
  };
  return (
    <Bg tint="#04060a">
      <Svg>
        <defs><radialGradient id="sun2"><stop offset="0" stopColor="#fff4d6" /><stop offset="0.25" stopColor="#ffd27a" /><stop offset="1" stopColor="#ff9a3c" stopOpacity={0} /></radialGradient></defs>
        <circle cx={S[0]} cy={S[1]} r={220} fill="url(#sun2)" opacity={0.85} />
        <circle cx={S[0]} cy={S[1]} r={56} fill="#fff1cc" />
        <T x={S[0]} y={S[1] + 110} s={24} a="middle" c="#ffe2a8">THE SUN</T>
        {/* ground telescopes: the night side only */}
        <path d={wedge(E, 100, 260, 420)} fill={BLUE} opacity={0.14 * g1} />
        <T x={E[0] + 180} y={E[1] - 330} s={22} c={BLUE} a="middle" o={g1}>TELESCOPES ON THE GROUND</T>
        {/* NEO Surveyor: wide bands that reach in toward the Sun */}
        <path d={wedge(L1, 45, 125, 900)} fill={AMBER} opacity={0.12 * g2} />
        <path d={wedge(L1, 235, 315, 900)} fill={AMBER} opacity={0.12 * g2} />
        <T x={L1[0] - 330} y={L1[1] - 360} s={22} c={AMBER} a="middle" o={g2}>NEO SURVEYOR · INFRARED</T>
        <T x={L1[0] - 330} y={L1[1] - 332} s={23} c={AMBER} a="middle" f={MONO} ls={1} o={g2}>LOOKS MUCH CLOSER TO THE SUN</T>
        <circle cx={E[0]} cy={E[1]} r={28} fill="#2a6fd6" />
        <T x={E[0]} y={E[1] + 70} s={24} a="middle">EARTH</T>
        <g opacity={g2}>
          <rect x={L1[0] - 8} y={L1[1] - 8} width={16} height={16} fill={WHITE} />
          <line x1={L1[0] - 30} y1={L1[1]} x2={L1[0] + 30} y2={L1[1]} stroke={WHITE} strokeWidth={2} />
          <T x={L1[0]} y={L1[1] + 46} s={23} c={WHITE} a="middle" f={MONO} ls={1}>SPACE TELESCOPE</T>
        </g>
        <T x={1800} y={1000} s={22} c={DIM} a="end" f={MONO} ls={1}>NOT TO SCALE</T>
      </Svg>
    </Bg>
  );
};
