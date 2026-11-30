import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const INK = '#e9e9e4';
const DIM = '#7d848d';

/** Deterministic wobble so hand-drawn strata are not ruler-straight. */
const wob = (x: number, k: number) => Math.sin(x * 0.011 + k * 1.7) * 9 + Math.sin(x * 0.027 + k * 0.6) * 4;

/**
 * "Deep down, old faults slip. Volcanoes that have been quiet for centuries wake up."
 * LEMMiNO-style line diagram: a crust cross-section in thin white lines on black. A fault cuts the
 * strata and the right-hand block slips down; then the magma chamber (the only colour) brightens,
 * climbs the conduit, and the volcano vents.
 */
export const SceneCrustDiagram: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const draw = interpolate(f, [0, 40], [0, 1], clamp);
  const slip = interpolate(f, [dur * 0.18, dur * 0.42], [0, 26], clamp) + (f > dur * 0.18 && f < dur * 0.42 ? Math.sin(f * 2.3) * 1.2 : 0);
  const heat = interpolate(f, [dur * 0.45, dur * 0.8], [0, 1], clamp);
  const rise = interpolate(f, [dur * 0.5, dur * 0.82], [0, 1], clamp);
  const push = 1 + (f / dur) * 0.06;
  const W = 1920, top = 470, faultX = 820;
  const strata = [0, 1, 2, 3, 4, 5].map((k) => top + 60 + k * 72);
  const pathFor = (y: number, k: number, x0: number, x1: number, dy = 0) => {
    const pts: string[] = [];
    for (let x = x0; x <= x1; x += 20) pts.push(`${x},${y + wob(x, k) + dy}`);
    return 'M' + pts.join(' L');
  };
  // Ground line with the volcano profile on the right block.
  const vx = 1320, vh = 170, vw = 260;
  const ground = (x: number) => {
    const d = Math.abs(x - vx);
    const cone = d < vw ? vh * (1 - d / vw) - (d < 26 ? (26 - d) * 1.6 : 0) : 0;
    return top + wob(x, 9) * 0.4 - cone;
  };
  const groundPath = (x0: number, x1: number, dy: number) => { const p: string[] = []; for (let x = x0; x <= x1; x += 10) p.push(`${x},${ground(x) + dy}`); return 'M' + p.join(' L'); };
  const plume = Array.from({ length: 26 }, (_, i) => {
    const t = ((f - dur * 0.72) / 30) * 0.9 - i * 0.08;
    if (t <= 0 || heat < 0.6) return null;
    const life = t % 1.6;
    return <circle key={i} cx={vx + Math.sin(i * 7.1) * (8 + life * 30)} cy={top - vh + 8 + slip - life * 140} r={2 + life * 3} fill={AMBER} opacity={Math.max(0, 0.9 - life * 0.55)} />;
  });
  return (
    <AbsoluteFill style={{ backgroundColor: '#050607' }}>
      <svg viewBox={`0 0 ${W} 1080`} width="100%" height="100%" style={{ transform: `scale(${push})`, transformOrigin: '55% 55%' }}>
        <defs>
          <radialGradient id="mag"><stop offset="0%" stopColor="#fff0c8" /><stop offset="45%" stopColor={AMBER} /><stop offset="100%" stopColor="#ff6a1a" stopOpacity="0" /></radialGradient>
          <clipPath id="reveal"><rect x={0} y={0} width={W * draw} height={1080} /></clipPath>
        </defs>
        <g clipPath="url(#reveal)" fill="none" stroke={INK} strokeWidth={1.6}>
          {/* Left block */}
          <path d={groundPath(80, faultX, 0)} />
          {strata.map((y, k) => <path key={k} d={pathFor(y, k, 80, faultX - 6 + k * 14)} opacity={0.85 - k * 0.08} />)}
          {/* Right block, slipping down along the fault */}
          <path d={groundPath(faultX + 10, 1840, slip)} />
          {strata.map((y, k) => <path key={k} d={pathFor(y, k, faultX + 8 + k * 14, 1840, slip)} opacity={0.85 - k * 0.08} />)}
          {/* Fault */}
          <line x1={faultX - 6} y1={top - 30} x2={faultX + 6 + 5 * 14 + 40} y2={top + 520} stroke={INK} strokeWidth={2.2} strokeDasharray="10 7" />
          {/* Conduit */}
          <path d={`M${vx - 10},${top - vh + 26 + slip} C${vx - 30},${top + 120} ${vx + 30},${top + 240} ${vx},${top + 330}`} stroke={DIM} strokeWidth={1.4} />
        </g>
        {/* Magma chamber: the only colour */}
        <ellipse cx={vx} cy={top + 380} rx={150} ry={62} fill="url(#mag)" opacity={0.15 + heat * 0.85} />
        <ellipse cx={vx} cy={top + 380} rx={150} ry={62} fill="none" stroke={AMBER} strokeWidth={1.6} opacity={draw} />
        {/* Magma climbing the conduit */}
        <path d={`M${vx},${top + 330} C${vx + 30},${top + 240} ${vx - 30},${top + 120} ${vx - 10},${top - vh + 26 + slip}`} fill="none" stroke={AMBER} strokeWidth={6} strokeLinecap="round"
          strokeDasharray={600} strokeDashoffset={600 * (1 - rise)} opacity={rise > 0 ? 1 : 0} />
        {plume}
        {/* Annotations */}
        <g fontFamily={MONO} fontSize={19} fill="#c2c7ce" letterSpacing={2}>
          <g opacity={interpolate(f, [30, 50], [0, 1], clamp)}>
            <line x1={faultX + 60} y1={top + 300} x2={faultX + 190} y2={top + 250} stroke={DIM} strokeWidth={1.2} />
            <text x={faultX + 198} y={top + 246}>FAULT</text>
          </g>
          <g opacity={interpolate(f, [dur * 0.45, dur * 0.5], [0, 1], clamp)}>
            <line x1={vx + 150} y1={top + 380} x2={vx + 260} y2={top + 380} stroke={DIM} strokeWidth={1.2} />
            <text x={vx + 270} y={top + 386}>MAGMA CHAMBER</text>
          </g>
          {/* Depth bracket */}
          <g opacity={interpolate(f, [40, 60], [0, 1], clamp)} stroke={INK} strokeWidth={1.4}>
            <line x1={70} y1={top} x2={50} y2={top} /><line x1={50} y1={top} x2={50} y2={top + 470} /><line x1={50} y1={top + 470} x2={70} y2={top + 470} />
          </g>
          <text x={62} y={top + 520} opacity={interpolate(f, [40, 60], [0, 1], clamp)} fill={DIM} fontSize={16}>CRUST · ~35 KM</text>
          {/* Slip arrow */}
          <g opacity={interpolate(f, [dur * 0.18, dur * 0.22, dur * 0.5, dur * 0.56], [0, 1, 1, 0], clamp)} stroke={AMBER} strokeWidth={2.2} fill="none">
            <line x1={faultX + 150} y1={top + 120} x2={faultX + 150} y2={top + 175} /><polyline points={`${faultX + 140},${top + 163} ${faultX + 150},${top + 177} ${faultX + 160},${top + 163}`} />
          </g>
        </g>
        <text x={W - 90} y={1000} textAnchor="end" fontFamily={MONO} fontSize={14} fill={DIM} letterSpacing={1.5}>DIAGRAM · NOT TO SCALE</text>
      </svg>
    </AbsoluteFill>
  );
};

/** End: what's real vs fiction, then credits on the left with the right half kept clear for YouTube's end screen. */
export const Credits: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const split = 210; // 7 s
  const oA = interpolate(f, [4, 22, split - 18, split], [0, 1, 1, 0], clamp);
  const oB = interpolate(f, [split, split + 20, dur - 24, dur - 2], [0, 1, 1, 0], clamp);
  const H: React.CSSProperties = { fontFamily: OSW, fontWeight: 500, fontSize: 20, letterSpacing: 6, color: '#f1f1ee', marginTop: 20 };
  const T: React.CSSProperties = { fontFamily: MONO, fontSize: 15, lineHeight: 1.55, color: '#aeb5bd', letterSpacing: 0.4 };
  const col = (title: string, color: string, items: string[]) => (
    <div style={{ width: 640 }}>
      <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 40, letterSpacing: 14, color }}>{title}</div>
      <div style={{ height: 3, width: 70, background: color, margin: '14px 0 26px' }} />
      {items.map((x, i) => <div key={i} style={{ fontFamily: MONO, fontSize: 24, lineHeight: 1.5, color: '#e3e6ea', marginBottom: 14, opacity: interpolate(f, [16 + i * 10, 30 + i * 10], [0, 1], clamp) }}>{x}</div>)}
    </div>
  );
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ opacity: oA, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 120 }}>
        {col('REAL', AMBER, ['Lone black holes drift through our galaxy', 'One was confirmed in 2022, ~7 solar masses', 'Light bends around them: that is how we find them', 'Gaia BH1 sits ~1,560 light-years away'])}
        {col('FICTION', '#9aa1aa', ['A black hole on course for the Sun', 'The 38-year countdown, the tides, the new orbit', 'The boy, the yard, the town', 'The odds of this happening: astonishingly small'])}
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: oB }}>
        <div style={{ position: 'absolute', left: 120, top: 110, width: 760 }}>
          <div style={{ fontFamily: "'Cinzel', serif", fontWeight: 700, fontSize: 40, letterSpacing: 12, color: '#f0e6d2' }}>THE VISITOR</div>
          <div style={H}>SOURCES</div>
          <div style={T}>[1] Sahu, K. C. et al. (2022). The Astrophysical Journal 933, 83.<br />[2] NASA / ESA Hubble release on OGLE-2011-BLG-0462 (2022).<br />[3] El-Badry, K. et al. (2023). MNRAS 518, 1057.</div>
          <div style={H}>MUSIC AND SOUND</div>
          <div style={T}>Epidemic Sound · "Distant Encounter" · Curved Mirror · and others listed in the description</div>
          <div style={H}>3D MODELS · CC BY 4.0</div>
          <div style={T}>Canino3d · Renderpeople · Francesco Coldesina · Rouker · AleixoAlonso<br />mbuannoart · spaceparmesan · Simlion · Sereib · bez_glaza · 99.Miles · somnbody</div>
          <div style={H}>IMAGERY</div>
          <div style={T}>Hubble: NASA, ESA, K. Sahu (STScI) · Gaia BH1 concept: International Gemini<br />Observatory/NOIRLab/NSF/AURA/J. da Silva/Spaceengine/M. Zamani · Earth, Moon: NASA</div>
          <div style={{ ...T, marginTop: 26, color: '#6f7680' }}>Made by hand, without AI-generated video.</div>
        </div>
        <div style={{ position: 'absolute', left: 120, bottom: 120, width: 760, opacity: interpolate(f, [split + 60, split + 90], [0, 1], clamp) }}>
          <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 18, letterSpacing: 6, color: AMBER }}>NEXT</div>
          <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 40, letterSpacing: 4, color: '#f6f5f1', marginTop: 6 }}>THE ASTEROID WE'D SEE SIX HOURS TOO LATE</div>
        </div>
        {/* Right half intentionally empty: YouTube end-screen video and subscribe elements go here. */}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
