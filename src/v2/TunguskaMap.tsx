import React, { useMemo } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { MONO } from '../ui/DocOverlay';
import { mulberry32 } from '../lib/random';
import { Finish, Tag } from './Archive';

/**
 * Tunguska, as a map over the real site: the forest there today seen from orbit (Sentinel-2 cloudless 2016, EOX, CC BY 4.0;
 * fetched and cropped from the z11 tiles, 37.19 m per pixel, north up), with the 1908 blast drawn on it: the front running
 * out from the epicentre, every tree it reaches marked falling away from the centre, the butterfly-shaped area of flattened
 * forest (axis along the incoming trajectory, azimuth about 115°, scaled to the measured 2,150 km²; the outline is an
 * approximation after Fast's maps, and is labelled as one).
 * Round 3 rebuild: the 3D reconstruction (flat sticks on a flat plane, cone trees) read as primitives, so it is now real
 * imagery plus a diagram.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const MPP = 37.19; // metres per image pixel
const E = { x: 2986, y: 1669 }; // the epicentre (60.886° N, 101.894° E) in the cropped image
const AT = { x: 1300, y: 540 }; // ... and where it sits on screen (the fact card fills the left)
const AXIS = (115 * Math.PI) / 180; // azimuth of the trajectory, from north through east
const ax = { x: Math.sin(AXIS), y: -Math.cos(AXIS) }; // image axes: x east, y south
// wider across the trajectory than along it (≈ 70 by 55 km), longer up-track, slightly waisted: the butterfly
const shape = (phi: number) => 0.86 - 0.12 * Math.cos(2 * phi) + 0.1 * Math.cos(phi) - 0.07 * Math.cos(4 * phi);
const AREA_PX = 2150e6 / (MPP * MPP);
const K = (() => { let a = 0; const n = 720; for (let i = 0; i < n; i++) { const r = shape((i / n) * 2 * Math.PI); a += 0.5 * r * r * ((2 * Math.PI) / n); } return Math.sqrt(AREA_PX / a); })();
const at = (phi: number, r: number) => {
  const th = Math.atan2(ax.y, ax.x) + phi;
  return { x: E.x + Math.cos(th) * r, y: E.y + Math.sin(th) * r };
};

export const ShotTunguskaMap: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const outline = useMemo(() => {
    const pts = Array.from({ length: 241 }, (_, i) => { const phi = (i / 240) * 2 * Math.PI; return at(phi, K * shape(phi)); });
    return 'M' + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L') + 'Z';
  }, []);
  const maxR = useMemo(() => { let m = 0; for (let i = 0; i < 360; i++) m = Math.max(m, K * shape((i / 360) * 2 * Math.PI)); return m; }, []);
  const trees = useMemo(() => {
    const r = mulberry32(1908); const out: { x: number; y: number; dx: number; dy: number; d: number; len: number }[] = [];
    while (out.length < 1300) {
      const phi = r() * 2 * Math.PI; const rr = Math.sqrt(r()) * K * shape(phi);
      if (rr < 90) continue; // the standing "telegraph-pole" forest right under the burst
      const p = at(phi, rr); const a = Math.atan2(p.y - E.y, p.x - E.x) + (r() - 0.5) * 0.3;
      out.push({ x: p.x, y: p.y, dx: Math.cos(a), dy: Math.sin(a), d: rr, len: 22 + r() * 18 });
    }
    return out;
  }, []);

  // camera: a slow push in on the epicentre
  const s = 0.46 + 0.14 * ease(interpolate(f, [0, dur], [0, 1], clamp));
  const scr = (p: { x: number; y: number }) => ({ x: AT.x + (p.x - E.x) * s, y: AT.y + (p.y - E.y) * s });
  // the blast front, then the flattened area
  const R = maxR * 1.05 * Math.pow(interpolate(f, [16, 96], [0, 1], clamp), 0.8);
  const ringO = interpolate(f, [16, 22, 80, 100], [0, 1, 0.8, 0], clamp);
  const fill = interpolate(f, [86, 116], [0, 1], clamp);
  const draw = ease(interpolate(f, [84, 128], [0, 1], clamp));
  const cross = ease(interpolate(f, [4, 18], [0, 1], clamp));
  const lab = ease(interpolate(f, [112, 128], [0, 1], clamp));
  const e = scr(E);
  // area label: in the open ground under the fact card, a leader line to the outline's west-south-west edge (azimuth 245°)
  const PH = (130 * Math.PI) / 180;
  const edge = scr(at(PH, K * shape(PH)));
  const L = { x: 120, y: 820 };
  const bar = (20000 / MPP) * s; // a 20 km scale bar
  // from frame 181 Kulik's photograph covers this shot (an insert that fades out over its last 5 frames): under it, black,
  // so the fade dips to black instead of showing the map's labels through the photo
  if (f >= 190) return <AbsoluteFill style={{ background: '#000' }} />;
  return (
    <AbsoluteFill style={{ background: '#05070a', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 4420, height: 3584, transformOrigin: '0 0', transform: `translate(${AT.x}px, ${AT.y}px) scale(${s}) translate(${-E.x}px, ${-E.y}px)` }}>
        <Img src={staticFile('assets/archive/use/tunguska_site_s2_2016.jpg')} style={{ position: 'absolute', inset: 0, width: 4420, height: 3584, filter: 'saturate(0.75) brightness(0.92) contrast(1.12)' }} />
        <svg width={4420} height={3584} style={{ position: 'absolute', inset: 0 }}>
          <path d={outline} fill="rgba(255,168,92,0.16)" opacity={fill} />
          {trees.map((t, i) => {
            const g = Math.min(1, Math.max(0, (R - t.d) / 80)); if (g <= 0) return null;
            return <line key={i} x1={t.x} y1={t.y} x2={t.x + t.dx * t.len * g} y2={t.y + t.dy * t.len * g} stroke="#f3e6cf" strokeWidth={2.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={0.85} />;
          })}
          {ringO > 0 && <circle cx={E.x} cy={E.y} r={R} fill="none" stroke="rgba(255,226,180,0.25)" strokeWidth={14} vectorEffect="non-scaling-stroke" opacity={ringO} />}
          {ringO > 0 && <circle cx={E.x} cy={E.y} r={R} fill="none" stroke="#ffe7c2" strokeWidth={2.5} vectorEffect="non-scaling-stroke" opacity={ringO} />}
          <path d={outline} fill="none" stroke="#ffb066" strokeWidth={3} vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
        </svg>
      </div>
      <Finish />
      {/* the epicentre */}
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <circle cx={e.x} cy={e.y} r={22 * cross + 4} fill="none" stroke="#ffe7c2" strokeWidth={2.5} opacity={cross} />
        {[0, 1, 2, 3].map((k) => { const a = (k * Math.PI) / 2; return <line key={k} x1={e.x + Math.cos(a) * 30} y1={e.y + Math.sin(a) * 30} x2={e.x + Math.cos(a) * (30 + 22 * cross)} y2={e.y + Math.sin(a) * (30 + 22 * cross)} stroke="#ffe7c2" strokeWidth={2.5} opacity={cross} />; })}
        {lab > 0 && <polyline points={`${edge.x},${edge.y} ${L.x + 600},${L.y + 18}`} fill="none" stroke="#ffb066" strokeWidth={2.5} opacity={lab} />}
        {/* scale bar and north */}
        <g opacity={cross}>
          <line x1={1800 - bar} y1={1012} x2={1800} y2={1012} stroke="#f3eee4" strokeWidth={3} />
          <line x1={1800 - bar} y1={1002} x2={1800 - bar} y2={1022} stroke="#f3eee4" strokeWidth={3} />
          <line x1={1800} y1={1002} x2={1800} y2={1022} stroke="#f3eee4" strokeWidth={3} />
          <path d="M1840,1022 L1852,986 L1864,1022 L1852,1014 Z" fill="#f3eee4" />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: e.x + 64, top: e.y - 70, fontFamily: MONO, letterSpacing: 4, background: 'rgba(6,8,12,0.72)', padding: '8px 14px 10px', opacity: cross }}>
        <div style={{ fontSize: 28, fontWeight: 600, color: '#ffe7c2' }}>EPICENTRE</div>
        <div style={{ fontSize: 24, color: '#e9e6df', marginTop: 2 }}>BURST ≈ 5–10 KM UP</div>
      </div>
      <div style={{ position: 'absolute', left: L.x, top: L.y - 22, width: 600, whiteSpace: 'nowrap', fontFamily: MONO, letterSpacing: 4, opacity: lab, background: 'rgba(6,8,12,0.72)', padding: '10px 16px 12px' }}>
        <div style={{ fontSize: 30, fontWeight: 600, color: '#ffb066' }}>FOREST FLATTENED</div>
        <div style={{ fontSize: 24, color: '#e9e6df', marginTop: 4 }}>≈ 2,150 KM² · OUTLINE APPROX.</div>
      </div>
      <div style={{ position: 'absolute', left: 1800 - bar, width: bar, top: 968, textAlign: 'center', fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: '#f3eee4', textShadow: '0 1px 6px rgba(0,0,0,1)', opacity: cross }}>20 KM</div>
      <Tag kind="REAL IMAGE · THE SITE TODAY, FROM ORBIT" credit="EOX S2CLOUDLESS 2016 (MODIFIED COPERNICUS SENTINEL DATA) · CC BY 4.0" />
    </AbsoluteFill>
  );
};
