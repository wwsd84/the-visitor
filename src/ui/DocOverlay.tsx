import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

/**
 * Documentary overlay in the LEMMiNO / Storified idiom: quiet countdown top-left, location labels
 * lower-left (accent bar + spaced caps), dossier cards with typed rows and sources, footnote refs,
 * a light-curve graph, and a vignette. No burned-in captions (those ship as an .srt).
 */
export const OSW = "'Oswald', sans-serif";
export const MONO = "'IBM Plex Mono', monospace";
export const AMBER = '#ffb24a';
const GREY = '#8d949e';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export type Card =
  | { type: 'file'; from: number; to: number; title: string; rows: string[]; source?: string; ref?: string }
  | { type: 'label'; from: number; to: number; text: string; sub?: string }
  | { type: 'stat'; from: number; to: number; value: string; text: string; ref?: string }
  | { type: 'term'; from: number; to: number; title: string; kind: string; body: string; side?: 'left' | 'right' }
  | { type: 'measure'; from: number; to: number; title: string; value: string; rows: string[] }
  | { type: 'graph'; from: number; to: number };
export type Clock = { from: number; value: string; sub: string; tone?: 'warn' | 'rewind' };

const inOut = (f: number, from: number, to: number, a = 12, b = 10) =>
  interpolate(f, [from, from + a, to - b, to], [0, 1, 1, 0], clamp);

/** Torn-paper edge used on LEMMiNO-style frames. */
const RoughDefs: React.FC = () => (
  <svg width={0} height={0} style={{ position: 'absolute' }}>
    <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" /><feDisplacementMap in="SourceGraphic" scale="3.5" /></filter>
  </svg>
);

/** Text that types on, character by character. */
const Typed: React.FC<{ text: string; start: number; f: number; cps?: number; style?: React.CSSProperties }> = ({ text, start, f, cps = 40, style }) => {
  const n = Math.max(0, Math.floor(((f - start) / 30) * cps));
  const shown = text.slice(0, n);
  // Amber for anything between {braces}.
  const parts = shown.split(/(\{[^}]*\}?)/g).filter(Boolean);
  return (
    <div style={style}>
      {parts.map((p, i) => p.startsWith('{') ? <span key={i} style={{ color: AMBER }}>{p.replace(/[{}]/g, '')}</span> : <span key={i}>{p}</span>)}
      <span style={{ opacity: 0 }}>{text.slice(n).replace(/[{}]/g, '')}</span>
    </div>
  );
};

const Plate: React.FC<{ children: React.ReactNode; size?: number }> = ({ children, size = 30 }) => (
  <div style={{ display: 'inline-block', background: '#050506', border: '1.5px solid #e9e9e6', padding: '6px 18px 7px', fontFamily: OSW, fontWeight: 500, fontSize: size, letterSpacing: size * 0.22, color: '#f2f2ef', textTransform: 'uppercase' }}>{children}</div>
);

const Panel: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ position: 'relative', ...style }}>
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(6,7,9,0.86)', border: '3px solid #ecebe6', filter: 'url(#rough)' }} />
    <div style={{ position: 'relative', padding: '30px 34px 26px' }}>{children}</div>
  </div>
);

const FileCard: React.FC<{ c: Extract<Card, { type: 'file' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  return (
    <div style={{ position: 'absolute', left: 110, top: '50%', transform: `translateY(-50%) translateY(${(1 - o) * 14}px)`, opacity: o, width: 640 }}>
      <Panel>
        {c.ref && <div style={{ position: 'absolute', right: 18, top: 12, fontFamily: MONO, fontSize: 18, color: AMBER }}>{c.ref}</div>}
        <Plate>{c.title}</Plate>
        <div style={{ height: 22 }} />
        {c.rows.map((r, i) => (
          <Typed key={i} text={r} start={c.from + 14 + i * 16} f={f} style={{ fontFamily: MONO, fontSize: 22, lineHeight: 1.75, color: '#dfe3e8', letterSpacing: 0.5 }} />
        ))}
        {c.source && <div style={{ marginTop: 18, fontFamily: MONO, fontSize: 13, letterSpacing: 1.5, color: GREY, textTransform: 'uppercase' }}>{c.source}</div>}
      </Panel>
    </div>
  );
};

const Label: React.FC<{ c: Extract<Card, { type: 'label' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to, 14, 12);
  const bar = interpolate(f, [c.from, c.from + 14], [0, 56], clamp);
  return (
    <div style={{ position: 'absolute', left: 110, bottom: 118, opacity: o }}>
      <div style={{ width: bar, height: 4, background: AMBER, marginBottom: 12 }} />
      <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 30, letterSpacing: 9, color: '#f4f4f1', textShadow: '0 2px 14px rgba(0,0,0,0.9)' }}>{c.text}</div>
      {c.sub && <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: 2.5, color: '#b9c0c8', marginTop: 6, textShadow: '0 2px 10px #000' }}>{c.sub}</div>}
    </div>
  );
};

const Stat: React.FC<{ c: Extract<Card, { type: 'stat' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  return (
    <div style={{ position: 'absolute', left: 110, top: '50%', transform: 'translateY(-50%)', opacity: o }}>
      <Panel>
        {c.ref && <div style={{ position: 'absolute', right: 18, top: 12, fontFamily: MONO, fontSize: 18, color: AMBER }}>{c.ref}</div>}
        <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 92, letterSpacing: 6, color: '#f6f5f1', lineHeight: 1 }}>{c.value}</div>
        <Typed text={c.text} start={c.from + 10} f={f} style={{ fontFamily: MONO, fontSize: 20, letterSpacing: 2, color: '#c9ced5', marginTop: 16, textTransform: 'uppercase' }} />
      </Panel>
    </div>
  );
};

const Term: React.FC<{ c: Extract<Card, { type: 'term' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  return (
    <div style={{ position: 'absolute', ...(c.side === 'right' ? { right: 110 } : { left: 110 }), top: '50%', transform: 'translateY(-50%)', opacity: o, width: 700 }}>
      <Panel>
        <Plate size={32}>{c.title}</Plate>
        <div style={{ fontFamily: MONO, fontSize: 18, fontStyle: 'italic', color: GREY, marginTop: 18 }}>{c.kind}</div>
        <Typed text={c.body} start={c.from + 12} f={f} cps={45} style={{ fontFamily: MONO, fontSize: 23, lineHeight: 1.6, color: '#e3e6ea', marginTop: 8 }} />
      </Panel>
    </div>
  );
};

const Measure: React.FC<{ c: Extract<Card, { type: 'measure' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  const w = interpolate(f, [c.from + 8, c.from + 30], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', left: 110, top: '50%', transform: 'translateY(-50%)', opacity: o, width: 560 }}>
      <Panel>
        <Plate size={28}>{c.title}</Plate>
        <svg width={480} height={70} style={{ display: 'block', marginTop: 26 }}>
          <g stroke="#ecebe6" strokeWidth={2} fill="none">
            <line x1={240 - 220 * w} y1={35} x2={240 + 220 * w} y2={35} />
            <line x1={240 - 220 * w} y1={18} x2={240 - 220 * w} y2={52} />
            <line x1={240 + 220 * w} y1={18} x2={240 + 220 * w} y2={52} />
          </g>
          <rect x={160} y={20} width={160} height={30} fill="#060709" />
          <text x={240} y={44} textAnchor="middle" fill={AMBER} fontFamily={MONO} fontSize={24} opacity={w}>{c.value}</text>
        </svg>
        {c.rows.map((r, i) => <Typed key={i} text={r} start={c.from + 26 + i * 14} f={f} style={{ fontFamily: MONO, fontSize: 21, lineHeight: 1.75, color: '#dfe3e8', marginTop: i === 0 ? 14 : 0 }} />)}
      </Panel>
    </div>
  );
};

/** Paczyński light curves: three background stars, each magnified in turn as the lens passes. */
const Graph: React.FC<{ c: Extract<Card, { type: 'graph' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to, 14, 12);
  const W = 520, H = 300, x0 = 54, y0 = 250, x1 = 500, y1 = 30;
  const p = interpolate(f, [c.from + 10, c.to - 30], [0, 1], clamp);
  const A = (u: number) => (u * u + 2) / (u * Math.sqrt(u * u + 4));
  const curves = [0.22, 0.5, 0.78].map((t0, k) => {
    const pts: string[] = [];
    const N = 160;
    for (let i = 0; i <= N * p; i++) {
      const t = i / N; const u = Math.sqrt(0.32 ** 2 + ((t - t0) / 0.055) ** 2);
      const y = y0 - (A(u) - 1) * 70 - 8 - k * 0;
      pts.push(`${x0 + t * (x1 - x0)},${Math.max(y1, y)}`);
    }
    return pts.join(' ');
  });
  return (
    <div style={{ position: 'absolute', right: 70, top: '50%', transform: 'translateY(-50%)', opacity: o, width: W + 68 }}>
      <Panel>
        <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 24, letterSpacing: 6, color: '#f2f2ef' }}>BRIGHTNESS OF BACKGROUND STARS</div>
        <svg width={W} height={H} style={{ display: 'block', marginTop: 14 }}>
          <g stroke="#9aa1aa" strokeWidth={1.2}>
            <line x1={x0} y1={y0} x2={x1} y2={y0} /><line x1={x0} y1={y0} x2={x0} y2={y1} />
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <line key={i} x1={x0 + (i / 8) * (x1 - x0)} y1={y0} x2={x0 + (i / 8) * (x1 - x0)} y2={y0 + 6} />)}
          </g>
          {curves.map((pts, k) => <polyline key={k} points={pts} fill="none" stroke={k === 0 ? '#ecebe6' : k === 1 ? '#d9dadb' : AMBER} strokeWidth={2.2} />)}
          <text x={x1} y={y0 + 30} textAnchor="end" fill={GREY} fontFamily={MONO} fontSize={14} letterSpacing={2}>TIME (WEEKS) →</text>
          <text x={x0 - 14} y={y1 + 4} textAnchor="end" fill={GREY} fontFamily={MONO} fontSize={14} transform={`rotate(-90 ${x0 - 14} ${y1 + 4})`} letterSpacing={2}>BRIGHTER →</text>
        </svg>
        <div style={{ fontFamily: MONO, fontSize: 13, letterSpacing: 1.2, color: GREY, marginTop: 10 }}>ILLUSTRATIVE · EACH PEAK IS ONE STAR, BRIEFLY MAGNIFIED</div>
      </Panel>
    </div>
  );
};

const Countdown: React.FC<{ f: number; CLOCK: Clock[] }> = ({ f, CLOCK }) => {
  const idx = CLOCK.reduce((acc, c, i) => (f >= c.from ? i : acc), -1);
  if (idx < 0) return null;
  const c = CLOCK[idx];
  if (!c.value) return null;
  const s = interpolate(f, [c.from + 4, c.from + 16], [0, 1], clamp);
  const color = c.tone === 'rewind' ? '#f4f4f1' : AMBER;
  return (
    <div style={{ position: 'absolute', top: 74, left: 110, opacity: s, transform: `translateY(${(1 - s) * 10}px)` }}>
      <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 40, letterSpacing: 10, color, textShadow: '0 2px 14px rgba(0,0,0,0.9)' }}>{c.value}</div>
      {c.sub && <div style={{ fontFamily: MONO, fontSize: 14, letterSpacing: 3, color: '#aeb5bd', marginTop: 2 }}>{c.sub}</div>}
    </div>
  );
};

export const DocOverlay: React.FC<{ CLOCK: Clock[]; CARDS: Card[]; hideClock?: [number, number][] }> = ({ CLOCK, CARDS, hideClock = [] }) => {
  const f = useCurrentFrame();
  const cards = CARDS.filter((c) => f >= c.from && f < c.to);
  const clockOff = hideClock.some(([a, b]) => f >= a && f < b);
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <RoughDefs />
      {/* Lens vignette + letterbox */}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 34, background: '#000' }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 34, background: '#000' }} />
      {!clockOff && <Countdown f={f} CLOCK={CLOCK} />}
      {cards.map((c, i) => {
        switch (c.type) {
          case 'file': return <FileCard key={i} c={c} f={f} />;
          case 'label': return <Label key={i} c={c} f={f} />;
          case 'stat': return <Stat key={i} c={c} f={f} />;
          case 'term': return <Term key={i} c={c} f={f} />;
          case 'measure': return <Measure key={i} c={c} f={f} />;
          case 'graph': return <Graph key={i} c={c} f={f} />;
        }
      })}
    </div>
  );
};
