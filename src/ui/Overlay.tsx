import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import * as PILOT from '../story';

type Data = { LINES: typeof PILOT.LINES; CLOCK: typeof PILOT.CLOCK; CALLOUTS: typeof PILOT.CALLOUTS };

const SERIF = "'Cinzel', serif";
const SANS = "'Inter', sans-serif";

const Caption: React.FC<{ text: string; from: number; to: number; frame: number }> = ({ text, from, to, frame }) => {
  const words = text.split(' ');
  const local = frame - from;
  const total = to - from;
  const fadeOut = interpolate(frame, [to - 8, to], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const perWord = Math.min(7, (total * 0.7) / words.length);
  let hl = false;
  return (
    <div style={{ position: 'absolute', bottom: 110, width: '100%', display: 'flex', justifyContent: 'center', opacity: fadeOut }}>
      <div style={{ maxWidth: 1500, textAlign: 'center', fontFamily: SANS, fontWeight: 700, fontSize: 54, lineHeight: 1.22, letterSpacing: -0.5, textShadow: '0 3px 18px rgba(0,0,0,0.85)' }}>
        {words.map((w, i) => {
          const start = w.startsWith('*');
          if (start) hl = true;
          const isHl = hl;
          if (w.endsWith('*') || w.endsWith('*,') || w.endsWith('*.')) hl = false;
          const clean = w.replace(/\*/g, '');
          const p = interpolate(local, [i * perWord, i * perWord + 6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <span key={i} style={{ display: 'inline-block', marginRight: 14, opacity: 0.15 + p * 0.85, transform: `translateY(${(1 - p) * 10}px)`, color: isHl ? '#ffc35c' : '#ffffff' }}>
              {clean}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const Clock: React.FC<{ frame: number; CLOCK: Data['CLOCK'] }> = ({ frame, CLOCK }) => {
  const { fps } = useVideoConfig();
  const idx = CLOCK.reduce((acc, c, i) => (frame >= c.from ? i : acc), -1);
  if (idx < 0) return null;
  const c = CLOCK[idx];
  if (!c.value) return null;
  const s = spring({ frame: frame - c.from, fps, config: { damping: 14, mass: 0.6 } });
  const color = c.tone === 'warn' ? '#ff7a59' : c.tone === 'rewind' ? '#ff5d6c' : '#f5c66b';
  return (
    <div style={{ position: 'absolute', top: 56, right: 72, textAlign: 'right', transform: `translateY(${(1 - s) * -24}px)`, opacity: s }}>
      <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 64, color, letterSpacing: 2, textShadow: `0 0 28px ${color}66` }}>{c.value}</div>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 18, letterSpacing: 5, color: '#e9edf5', opacity: 0.85, marginTop: 4 }}>{c.sub}</div>
    </div>
  );
};

const Callout: React.FC<{ frame: number; CALLOUTS: Data['CALLOUTS'] }> = ({ frame, CALLOUTS }) => {
  const { fps } = useVideoConfig();
  const c = CALLOUTS.find((x) => frame >= x.from && frame < x.to);
  if (!c) return null;
  const s = spring({ frame: frame - c.from, fps, config: { damping: 12, mass: 0.7 } });
  const out = interpolate(frame, [c.to - 10, c.to], [1, 0], { extrapolateLeft: 'clamp' });
  return (
    <div style={{ position: 'absolute', top: 110, width: '100%', textAlign: 'center', opacity: s * out, transform: `scale(${0.85 + s * 0.15})` }}>
      <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 120, color: '#ffd27a', letterSpacing: 8, textShadow: '0 0 50px rgba(255,170,60,0.55)' }}>{c.text}</div>
      {c.sub && <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 22, letterSpacing: 8, color: '#fff', opacity: 0.9, marginTop: 6, textShadow: '0 2px 12px #000, 0 0 30px #000' }}>{c.sub}</div>}
    </div>
  );
};

export const Overlay: React.FC<{ data?: Data }> = ({ data = PILOT }) => {
  const { LINES, CLOCK, CALLOUTS } = data;
  const frame = useCurrentFrame();
  const line = LINES.find((l) => frame >= l.from && frame < l.to);
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {/* Letterbox bars for a cinematic frame */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 34, background: '#000' }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 34, background: '#000' }} />
      {/* Soft shade behind captions so they read over bright planets */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 360, background: 'linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0))' }} />
      <Clock frame={frame} CLOCK={CLOCK} />
      <Callout frame={frame} CALLOUTS={CALLOUTS} />
      {line && <Caption key={line.from} {...line} frame={frame} />}
    </div>
  );
};
