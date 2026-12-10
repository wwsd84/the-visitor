import React from 'react';
import { Img, interpolate, interpolateColors, staticFile, useCurrentFrame } from 'remotion';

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
  | { type: 'file'; from: number; to: number; title: string; rows: string[]; source?: string; ref?: string; image?: string; imageCredit?: string; fast?: boolean; big?: boolean }
  | { type: 'label'; from: number; to: number; text: string; sub?: string }
  | { type: 'stat'; from: number; to: number; value: string; text: string; ref?: string }
  | { type: 'term'; from: number; to: number; title: string; kind: string; body: string; side?: 'left' | 'right' }
  | { type: 'measure'; from: number; to: number; title: string; value: string; rows: string[] }
  | { type: 'graph'; from: number; to: number }
  | { type: 'hook'; from: number; to: number; text: string }
  | { type: 'quote'; from: number; to: number; text: string; who: string; cite: string; ref?: string }
  | { type: 'chapter'; from: number; to: number; num: string; title: string }
  | { type: 'pop'; from: number; to: number; value: string; label: string; sub?: string; side?: 'left' | 'right' | 'center'; count?: number; icons?: number; tone?: 'warn'; back?: boolean };
export type Clock = { from: number; value: string; sub: string; tone?: 'warn' | 'rewind'; slam?: boolean; cut?: boolean };
/** Frames a slammed countdown value spends full-screen before settling into the corner. */
export const SLAM = 30;

const ease = (x: number) => x * x * (3 - 2 * x);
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
    {/* a clean hairline frame: the old hand-drawn wobble (an SVG turbulence filter) read as an aliased, noisy edge */}
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(7,9,13,0.88)', border: '2px solid rgba(236,235,230,0.8)', boxShadow: '0 10px 40px rgba(0,0,0,0.45)' }} />
    <div style={{ position: 'relative', padding: '30px 34px 26px' }}>{children}</div>
  </div>
);

const FileCard: React.FC<{ c: Extract<Card, { type: 'file' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  return (
    <div style={{ position: 'absolute', left: 110, top: '50%', transform: `translateY(-50%) translateY(${(1 - o) * 14}px)`, opacity: o, width: c.big ? 860 : 640 }}>
      <Panel>
        {c.ref && <div style={{ position: 'absolute', right: 18, top: 12, fontFamily: MONO, fontSize: 23, color: AMBER }}>{c.ref}</div>}
        <Plate>{c.title}</Plate>
        <div style={{ height: 22 }} />
        {c.rows.map((r, i) => (
          <Typed key={i} text={r} start={c.from + (c.fast ? 8 : 14) + i * (c.fast ? 9 : 16)} f={f} cps={c.fast ? 85 : 40} style={{ fontFamily: MONO, fontSize: c.big ? 32 : 22, lineHeight: c.big ? 1.6 : 1.75, color: '#dfe3e8', letterSpacing: 0.5 }} />
        ))}
        {c.source && <div style={{ marginTop: 18, fontFamily: MONO, fontSize: c.big ? 26 : 22, letterSpacing: 1.5, color: c.big ? '#b9c0c9' : GREY, textTransform: 'uppercase' }}>{c.source}</div>}
      </Panel>
      {c.image && (
        <div style={{ position: 'absolute', left: 700, top: -40, width: 860, opacity: interpolate(f, [c.from + 20, c.from + 40], [0, 1], clamp) }}>
          <div style={{ position: 'relative' }}>
            <div style={{ position: 'absolute', inset: -12, background: '#ecebe6', filter: 'url(#rough)' }} />
            <Img src={staticFile(c.image)} style={{ position: 'relative', display: 'block', width: 860, height: 484, objectFit: 'cover' }} />
          </div>
          {c.imageCredit && <div style={{ marginTop: 16, fontFamily: MONO, fontSize: 22, letterSpacing: 1.2, color: GREY, textTransform: 'uppercase' }}>{c.imageCredit}</div>}
        </div>
      )}
    </div>
  );
};

const Label: React.FC<{ c: Extract<Card, { type: 'label' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to, 14, 12);
  const bar = interpolate(f, [c.from, c.from + 14], [0, 56], clamp);
  return (
    // on a dark backing like every other label: over a photo's gravel the grey sub-line was lost at phone size
    <div style={{ position: 'absolute', left: 96, bottom: 196, opacity: o, background: 'rgba(6,8,12,0.72)', padding: '14px 18px 14px' }}>
      <div style={{ width: bar, height: 4, background: AMBER, marginBottom: 12 }} />
      <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 32, letterSpacing: 9, color: '#f4f4f1' }}>{c.text}</div>
      {c.sub && <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: 2.5, color: '#dfe3e8', marginTop: 6 }}>{c.sub}</div>}
    </div>
  );
};

const Stat: React.FC<{ c: Extract<Card, { type: 'stat' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  return (
    <div style={{ position: 'absolute', left: 110, top: '50%', transform: 'translateY(-50%)', opacity: o }}>
      <Panel>
        {c.ref && <div style={{ position: 'absolute', right: 18, top: 12, fontFamily: MONO, fontSize: 23, color: AMBER }}>{c.ref}</div>}
        <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 92, letterSpacing: 6, color: '#f6f5f1', lineHeight: 1 }}>{c.value}</div>
        <Typed text={c.text} start={c.from + 10} f={f} style={{ fontFamily: MONO, fontSize: 32, lineHeight: 1.35, letterSpacing: 2, color: '#e2e5ea', marginTop: 16, textTransform: 'uppercase', maxWidth: 600 }} />
      </Panel>
    </div>
  );
};

/** A big number slammed in on the spoken word: punch-in scale, optional count-up, optional row of flash marks. */
const Pop: React.FC<{ c: Extract<Card, { type: 'pop' }>; f: number }> = ({ c, f }) => {
  const t = f - c.from; const len = c.to - c.from;
  const inn = interpolate(t, [0, 5], [0, 1], clamp); const out = interpolate(t, [len - 10, len], [1, 0], clamp);
  const sc = 1.35 - 0.35 * ease(interpolate(t, [0, 8], [0, 1], clamp)) + t * 0.0012;
  const col = c.tone === 'warn' ? '#ff5a3c' : AMBER;
  const shown = c.count !== undefined ? c.value.replace(/[\d,]+/, Math.round(c.count * ease(interpolate(t, [0, 26], [0, 1], clamp))).toLocaleString('en-US')) : c.value;
  const pos: React.CSSProperties = c.side === 'left' ? { left: 70, alignItems: 'flex-start' } : c.side === 'center' ? { left: 0, right: 0, alignItems: 'center' } : { right: 70, alignItems: 'flex-end' };
  return (
    <div style={{ position: 'absolute', top: '50%', display: 'flex', flexDirection: 'column', transform: 'translateY(-50%)', opacity: inn * out, padding: '40px 50px', background: c.tone === 'warn' ? 'none' : 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.28) 45%, rgba(0,0,0,0) 72%)', ...pos }}>
      <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 168, letterSpacing: 6, lineHeight: 1, color: '#f6f5f1', transform: `scale(${sc})`, transformOrigin: c.side === 'left' ? 'left center' : c.side === 'center' ? 'center' : 'right center', textShadow: c.tone === 'warn' ? '0 0 3px rgba(0,0,0,0.95), 0 3px 10px rgba(0,0,0,0.85), 0 6px 24px rgba(0,0,0,0.6)' : `0 0 50px ${col}44, 0 8px 40px rgba(0,0,0,0.9)` }}>{shown}</div>
      <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: c.tone === 'warn' ? 54 : 40, letterSpacing: c.tone === 'warn' ? 6 : 7, /* round 22: legible at 540p */ color: c.tone === 'warn' ? '#fffaf6' : col, marginTop: 10, textShadow: c.tone === 'warn' ? 'none' : '0 0 6px rgba(0,0,0,1), 0 2px 16px rgba(0,0,0,0.95)',
        // the warning pop lands on a bright, smoke-filled sky (the airburst): red on pale grey needs a solid backing
        // (and so does any pop flagged `back`: small text on a busy photograph)
        ...(c.tone === 'warn' ? { background: 'rgba(196,38,22,0.94)', padding: '6px 14px 8px 20px', marginTop: 14 } : c.back ? { background: 'rgba(10,6,6,0.78)', padding: '6px 10px 8px 18px', marginTop: 14 } : {}) }}>{c.label}</div>
      {c.sub && <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 32, letterSpacing: 4, color: '#e3e6ea', marginTop: c.back ? 0 : 8, textShadow: '0 0 6px rgba(0,0,0,1), 0 2px 16px rgba(0,0,0,0.95)', ...(c.back ? { background: 'rgba(10,6,6,0.78)', padding: '2px 10px 8px 18px' } : {}) }}>{c.sub}</div>}
      {c.icons && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 22px)', gap: 8, marginTop: 18 }}>
          {Array.from({ length: c.icons }, (_, i) => { const a = interpolate(t, [6 + i * 1.2, 9 + i * 1.2], [0, 1], clamp); return (
            <div key={i} style={{ width: 22, height: 22, borderRadius: 11, background: `radial-gradient(circle, #fff6e0 0%, ${col} 45%, rgba(0,0,0,0) 72%)`, opacity: a, transform: `scale(${0.4 + a * 0.6 + (a < 1 ? 0.6 * a : 0)})` }} />); })}
        </div>
      )}
    </div>
  );
};

const Term: React.FC<{ c: Extract<Card, { type: 'term' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  return (
    <div style={{ position: 'absolute', ...(c.side === 'right' ? { right: 110 } : { left: 110 }), top: '50%', transform: 'translateY(-50%)', opacity: o, width: 700 }}>
      <Panel>
        <Plate size={32}>{c.title}</Plate>
        <div style={{ fontFamily: MONO, fontSize: 23, fontStyle: 'italic', color: GREY, marginTop: 18 }}>{c.kind}</div>
        <Typed text={c.body} start={c.from + 12} f={f} cps={45} style={{ fontFamily: MONO, fontSize: 23, lineHeight: 1.6, color: '#e3e6ea', marginTop: 8 }} />
      </Panel>
    </div>
  );
};

const Measure: React.FC<{ c: Extract<Card, { type: 'measure' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  const w = interpolate(f, [c.from + 8, c.from + 30], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', left: 110, top: '50%', transform: 'translateY(-50%)', opacity: o, width: 660 }}>
      <Panel>
        <Plate size={28}>{c.title}</Plate>
        {/* playbook review: the size is the point of the card, so it is set as a big number, the ruler under it */}
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 132, lineHeight: 1, letterSpacing: 2, color: AMBER, marginTop: 22, opacity: w, textShadow: '0 4px 18px rgba(0,0,0,0.6)' }}>{c.value}</div>
        <svg width={480} height={44} style={{ display: 'block', marginTop: 10 }}>
          <g stroke="#ecebe6" strokeWidth={4} fill="none">
            <line x1={240 - 220 * w} y1={22} x2={240 + 220 * w} y2={22} />
            <line x1={240 - 220 * w} y1={6} x2={240 - 220 * w} y2={38} />
            <line x1={240 + 220 * w} y1={6} x2={240 + 220 * w} y2={38} />
          </g>
        </svg>
        {c.rows.map((r, i) => <Typed key={i} text={r} start={c.from + 26 + i * 14} f={f} style={{ fontFamily: MONO, fontSize: 28, lineHeight: 1.6, color: '#dfe3e8', marginTop: i === 0 ? 14 : 0 }} />)}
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
          <text x={x1} y={y0 + 30} textAnchor="end" fill={GREY} fontFamily={MONO} fontSize={22} letterSpacing={2}>TIME (WEEKS) →</text>
          <text x={x0 - 14} y={y1 + 4} textAnchor="end" fill={GREY} fontFamily={MONO} fontSize={22} transform={`rotate(-90 ${x0 - 14} ${y1 + 4})`} letterSpacing={2}>BRIGHTER →</text>
        </svg>
        <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 1.2, color: GREY, marginTop: 10 }}>ILLUSTRATIVE · EACH PEAK IS ONE STAR, BRIEFLY MAGNIFIED</div>
      </Panel>
    </div>
  );
};

const Hook: React.FC<{ c: Extract<Card, { type: 'hook' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to, 6, 8);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: o }}>
      <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 92, letterSpacing: 10, color: '#fff', textShadow: '0 0 30px rgba(0,0,0,0.9), 0 4px 40px rgba(0,0,0,0.9)', transform: `scale(${1 + (f - c.from) * 0.0012})` }}>{c.text}</div>
    </div>
  );
};

const Quote: React.FC<{ c: Extract<Card, { type: 'quote' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to);
  return (
    <div style={{ position: 'absolute', left: 110, top: '50%', transform: 'translateY(-50%)', opacity: o, width: 680 }}>
      <Panel>
        {c.ref && <div style={{ position: 'absolute', right: 18, top: 12, fontFamily: MONO, fontSize: 23, color: AMBER }}>{c.ref}</div>}
        <div style={{ fontFamily: "'Cinzel', serif", fontSize: 80, lineHeight: 0.6, color: AMBER, height: 34 }}>“</div>
        <Typed text={c.text} start={c.from + 8} f={f} cps={38} style={{ fontFamily: MONO, fontSize: 25, lineHeight: 1.55, color: '#eef0f2' }} />
        <div style={{ marginTop: 18, fontFamily: OSW, fontWeight: 500, fontSize: 20, letterSpacing: 5, color: '#f2f2ef' }}>{c.who}</div>
        <div style={{ marginTop: 4, fontFamily: MONO, fontSize: 22, letterSpacing: 1.3, color: GREY }}>{c.cite}</div>
      </Panel>
    </div>
  );
};

const Chapter: React.FC<{ c: Extract<Card, { type: 'chapter' }>; f: number }> = ({ c, f }) => {
  const o = inOut(f, c.from, c.to, 10, 8);
  const bar = interpolate(f, [c.from + 4, c.from + 22], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: o,
      // a dark band behind the title: over a pale sky (the desert at dusk, the control room's window) light grey text vanished
      // round 29f: darker (chapter II on a mid-blue sky was the film's lowest-contrast title)
      background: `linear-gradient(0deg, rgba(0,0,0,${0.4 * o}) 0%, rgba(0,0,0,${0.8 * o}) 38%, rgba(0,0,0,${0.8 * o}) 62%, rgba(0,0,0,${0.4 * o}) 100%)` }}>
      <div style={{ fontFamily: "'Cinzel', serif", fontWeight: 900, fontSize: 84, letterSpacing: 16, color: AMBER, /* round 22: thick enough to survive compression */ textShadow: '0 2px 14px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.8)' }}>{c.num}</div>
      <div style={{ width: 240 * bar, height: 5, background: '#ecebe6', margin: '16px 0 20px', boxShadow: '0 1px 6px rgba(0,0,0,0.7)' }} />
      <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 76, letterSpacing: 14, color: '#f8f7f3', textShadow: '0 2px 20px rgba(0,0,0,0.9), 0 0 3px rgba(0,0,0,0.8)' }}>{c.title}</div>
    </div>
  );
};

/** Where on the −38 years → 0 line a countdown value sits (0..1), or null when it has no place on it. */
const PROGRESS: Record<string, number> = { '−38 YEARS': 0, '−30 YEARS': 0.21, '−12 YEARS': 0.68, '−1 YEAR': 0.9, '−9 MONTHS': 0.925, '−5 MONTHS': 0.95, '−2 MONTHS': 0.97, '−7 DAYS': 0.985, '−1 DAY': 0.995, '0': 1 };

/** A countdown jump, slammed full-screen with a glitch, then flown into the corner. Opt-in via Clock.slam. */
const Slam: React.FC<{ f: number; CLOCK: Clock[] }> = ({ f, CLOCK }) => {
  const c = CLOCK.find((k) => k.slam && f >= k.from && f < k.from + SLAM);
  if (!c) return null;
  const t = f - c.from;
  const g = t < 7 ? 1 - t / 7 : 0; // glitch strength
  const j = (a: number) => Math.round(Math.sin(t * 12.9898 + a) * 43758.5453 % 1 * 22 * g);
  const fly = ease(interpolate(t, [17, SLAM - 2], [0, 1], clamp));
  const scale = (1 - fly) * 1 + fly * 0.16; const x = -fly * 784; const y = -fly * 436;
  const o = interpolate(t, [0, 2, SLAM - 4, SLAM], [0, 1, 1, 0], clamp) * (g > 0 && t % 2 === 1 ? 0.7 : 1);
  // a red slam that cools to the corner clock's amber as it flies there, so it lands as the same clock
  const col = c.tone === 'warn' ? interpolateColors(fly, [0, 1], ['#ff5a3c', AMBER]) : AMBER;
  const big: React.CSSProperties = { position: 'absolute', fontFamily: OSW, fontWeight: 600, fontSize: 250, letterSpacing: 14, lineHeight: 1, whiteSpace: 'nowrap' };
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', opacity: 1 - fly }} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: o }}>
        <div style={{ position: 'relative' }}>
          {g > 0 && <div style={{ ...big, left: j(1), top: j(2), color: 'rgba(255,0,60,0.7)', mixBlendMode: 'screen' }}><HM v={c.value} u={100} /></div>}
          {g > 0 && <div style={{ ...big, left: -j(3), top: -j(4), color: 'rgba(0,220,255,0.6)', mixBlendMode: 'screen' }}><HM v={c.value} u={100} /></div>}
          <div style={{ ...big, position: 'relative', color: col, textShadow: `0 0 60px ${c.tone === 'warn' ? 'rgba(255,90,60,0.33)' : `${AMBER}55`}, 0 6px 30px rgba(0,0,0,0.9)` }}><HM v={c.value} u={100} /></div>
        </div>
        {c.sub && <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 52, letterSpacing: 12, color: '#fbf8f2', marginTop: 14, textShadow: '0 2px 14px rgba(0,0,0,0.95), 0 0 4px rgba(0,0,0,0.9)', opacity: 1 - fly }}>{c.sub}</div>}
      </div>
      {g > 0 && <div style={{ position: 'absolute', left: 0, right: 0, top: 300 + j(5) * 10, height: 6 + j(6), background: 'rgba(255,255,255,0.12)' }} />}
    </div>
  );
};

/** "−2:31" drawn with its units: −2 H 31 MIN (a reviewer read the bare H:MM as minutes:seconds next to "+2 MIN"). */
const HM: React.FC<{ v: string; u: number }> = ({ v, u }) => {
  const m = /^([−-])(\d+):(\d\d)$/.exec(v);
  if (!m) return <>{v}</>;
  const unit: React.CSSProperties = { fontSize: u, letterSpacing: u * 0.08, marginLeft: u * 0.18 };
  return <>{m[1]}{m[2]}<span style={{ ...unit, marginRight: u * 0.55 }}>H</span>{m[3]}<span style={unit}>MIN</span></>;
};
/** "−5:40" → minutes before impact (0 for "0"), or null for anything else. */
const mins = (v: string | undefined) => { if (v === '0') return 0; const m = v ? /^[−-](\d+):(\d\d)$/.exec(v) : null; return m ? +m[1] * 60 + +m[2] : null; };
const fmt = (m: number) => `−${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
/** The running clock: between two countdown values it counts down a minute at a time (it used to sit on −6:00 for five
 *  shots), so the next value arrives as one more tick rather than a jump. */
const runningValue = (CLOCK: Clock[], i: number, f: number) => {
  const c = CLOCK[i], n = CLOCK[i + 1]; const m0 = mins(c.value), m1 = mins(n?.value);
  if (m0 === null || m1 === null || m1 >= m0 || !n) return c.value;
  const t0 = c.from + (c.slam ? SLAM + 10 : 14), t = Math.min(1, Math.max(0, (f - t0) / (n.from - t0)));
  return fmt(m1 + Math.ceil((m0 - m1) * (1 - t) - 1e-9) || m1 + 1);
};

/** Minutes before impact shown by the running clock at global frame f (null outside the countdown). */
export const countdownAt = (CLOCK: Clock[], f: number) => {
  const idx = CLOCK.reduce((acc, c, i) => (f >= c.from ? i : acc), -1);
  return idx < 0 ? null : mins(runningValue(CLOCK, idx, f));
};
const Countdown: React.FC<{ f: number; CLOCK: Clock[] }> = ({ f, CLOCK }) => {
  const idx = CLOCK.reduce((acc, c, i) => (f >= c.from ? i : acc), -1);
  if (idx < 0) return null;
  const c0 = CLOCK[idx];
  if (!c0.value) return null;
  const hm = (v: string) => (v === '0' ? '0:00' : v); // impact keeps the clock's H:MM form
  const c = { ...c0, value: hm(runningValue(CLOCK, idx, f)) };
  const p0 = idx > 0 ? CLOCK[idx - 1] : null;
  // what the corner showed just before this value arrived (with a running clock, one minute more)
  const prev = p0 ? { ...p0, value: hm(runningValue(CLOCK, idx - 1, c0.from - 1)) } : null;
  const d0 = c.slam ? SLAM - 4 : 0; // a slammed value arrives in the corner as the full-screen one lands there
  // a cut value swaps on the picture cut itself: no roll, no two values on screen at once
  const s = c.cut ? 1 : interpolate(f, [c.from + 2 + d0, c.from + 14 + d0], [0, 1], clamp);
  // the old value rolls up and out, the new one rolls in. On a slam, the old corner value goes as the new value hits the
  // screen (a big −5:40 next to a corner still reading −6:00 contradicted itself), and the new one lands in the corner
  const gone = c.slam ? interpolate(f, [c.from, c.from + 4], [1, 0], clamp) : 1;
  const roll = prev && prev.value && !c.slam ? s : 1;
  const color = c.tone === 'rewind' ? '#f4f4f1' : AMBER;
  const pr = PROGRESS[c.value];
  const prPrev = prev ? PROGRESS[prev.value] ?? pr : pr;
  const prNow = pr === undefined ? undefined : (prPrev ?? pr) + (pr - (prPrev ?? pr)) * ease(s);
  return (
    <div style={{ position: 'absolute', top: 74, left: 110 }}>
      <div style={{ position: 'relative', height: 74, overflow: 'hidden', minWidth: 520 }}>
        {c.slam && prev && prev.value && gone > 0 && <div style={{ position: 'absolute', top: 0, fontFamily: OSW, fontWeight: 600, fontSize: 60, letterSpacing: 8, color: prev.tone === 'rewind' ? '#f4f4f1' : AMBER, textShadow: '0 2px 14px rgba(0,0,0,0.9)', opacity: gone }}><HM v={prev.value} u={46} /></div>}
        {prev && prev.value && roll < 1 && <div style={{ position: 'absolute', top: -roll * 74, fontFamily: OSW, fontWeight: 600, fontSize: 60, letterSpacing: 8, color: prev.tone === 'rewind' ? '#f4f4f1' : AMBER, textShadow: '0 2px 14px rgba(0,0,0,0.9)', opacity: 1 - roll }}><HM v={prev.value} u={46} /></div>}
        <div style={{ position: 'absolute', top: (1 - roll) * 74, fontFamily: OSW, fontWeight: 600, fontSize: 60, letterSpacing: 8, color, textShadow: '0 2px 14px rgba(0,0,0,0.9)', opacity: prev && prev.value && !c.slam ? roll : s }}><HM v={c.value} u={46} /></div>
      </div>
      {c.sub && <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 44, letterSpacing: 4, color: '#f4f6f8', marginTop: 4, textShadow: '0 0 4px rgba(0,0,0,0.95), 0 2px 12px rgba(0,0,0,0.9)', opacity: prev?.sub === c.sub ? (c.slam ? Math.max(gone, s) : 1) : s }}>{c.sub}</div>}
      {prNow !== undefined && (
        <div style={{ position: 'relative', width: 300, height: 14, marginTop: 12, opacity: 0.9 }}>
          <div style={{ position: 'absolute', top: 6, left: 0, right: 0, height: 2, background: 'rgba(236,235,230,0.35)' }} />
          <div style={{ position: 'absolute', top: 6, left: 0, width: 300 * prNow, height: 2, background: AMBER }} />
          <div style={{ position: 'absolute', top: 1, left: 300 * prNow - 6, width: 12, height: 12, borderRadius: 6, background: AMBER, boxShadow: `0 0 10px ${AMBER}` }} />
          <div style={{ position: 'absolute', top: 1, right: -2, width: 2, height: 12, background: '#ecebe6' }} />
        </div>
      )}
    </div>
  );
};

/**
 * A lens vignette with an eased (quadratic) ramp. A linear ramp that starts at some radius has a kink in brightness
 * there, and on a smooth bright sky the eye sees the kink as a pale ring (Mach banding).
 */
export const vignette = (max: number, start = 0.4, rgb = '0,0,0', at = '50% 50%') => {
  const stops = [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => `rgba(${rgb},${(max * u * u).toFixed(3)}) ${((start + (1 - start) * u) * 100).toFixed(1)}%`);
  return `radial-gradient(ellipse at ${at}, ${stops.join(', ')})`;
};

export const DocOverlay: React.FC<{ CLOCK: Clock[]; CARDS: Card[]; hideClock?: [number, number][]; vignetteOff?: [number, number][]; clockScrim?: [number, number][] }> = ({ CLOCK, CARDS, hideClock = [], vignetteOff = [], clockScrim = [] }) => {
  const f = useCurrentFrame();
  // a white-out fills the frame edge to edge: the lens vignette fades out under it (else it reads as a grey oval)
  const vig = vignetteOff.reduce((v, [a, b]) => Math.min(v, f < a || f >= b ? 1 : Math.min(1, Math.max(0, 1 - (f - a) / 4))), 1);
  const cards = CARDS.filter((c) => f >= c.from && f < c.to);
  const clockOff = hideClock.some(([a, b]) => f >= a && f < b);
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <RoughDefs />
      {/* Lens vignette + letterbox */}
      <div style={{ position: 'absolute', inset: 0, opacity: vig, background: vignette(0.55) }} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 34, background: '#000' }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 34, background: '#000' }} />
      {/* over a bright plate (a sunlit window behind the corner) the clock gets a soft dark pool under it */}
      {!clockOff && clockScrim.some(([a, b]) => f >= a && f < b) && <div style={{ position: 'absolute', left: 0, top: 0, width: 640, height: 260, background: 'radial-gradient(ellipse 100% 100% at 0% 0%, rgba(0,0,0,0.5), rgba(0,0,0,0.25) 45%, rgba(0,0,0,0) 100%)' }} />}
      {!clockOff && <Countdown f={f} CLOCK={CLOCK} />}
      {!clockOff && <Slam f={f} CLOCK={CLOCK} />}
      {cards.map((c, i) => {
        switch (c.type) {
          case 'file': return <FileCard key={i} c={c} f={f} />;
          case 'label': return <Label key={i} c={c} f={f} />;
          case 'stat': return <Stat key={i} c={c} f={f} />;
          case 'term': return <Term key={i} c={c} f={f} />;
          case 'measure': return <Measure key={i} c={c} f={f} />;
          case 'graph': return <Graph key={i} c={c} f={f} />;
          case 'hook': return <Hook key={i} c={c} f={f} />;
          case 'quote': return <Quote key={i} c={c} f={f} />;
          case 'pop': return <Pop key={i} c={c} f={f} />;
          case 'chapter': return <Chapter key={i} c={c} f={f} />;
        }
      })}
    </div>
  );
};
