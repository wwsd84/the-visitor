import { mulberry32 } from '../lib/random';
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { PhotoEarth } from '../scenes/photoPlanets';
import { useAssetsReady } from '../lib/assets';
import { AMBER, MONO, OSW } from '../ui/DocOverlay';
import { cueIn } from './Diagrams';

/**
 * The countdown act on a real globe. 1) The relay: the night side turns under the camera and observatories
 * further west ping one after another. 2) The corridor: a red band narrows across the dark side of the Earth and the
 * camera pushes in to where it ends, near a city (fiction; the place is deliberately not named).
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
type V3 = [number, number, number];
const BLUE = '#5d9cff', RED = '#ff5a3c';

/** lat/lon (degrees) → point on a unit sphere, matching the equirectangular Earth texture */
export const ll = (lat: number, lon: number, r = 1) => {
  const a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * Math.cos(o) * r, Math.sin(a) * r, -Math.cos(a) * Math.sin(o) * r);
};
const v3 = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

const labelTex = (() => {
  const cache = new Map<string, THREE.CanvasTexture>();
  return (text: string, sub: string, color: string, right = false) => {
    const k = text + sub + color + (right ? 'R' : ''); if (cache.has(k)) return cache.get(k)!;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d')!;
    // a dark backing plate under the label, so it reads over bright desert and cloud
    g.font = '600 56px Oswald, sans-serif'; const w1 = g.measureText(text).width;
    g.font = '500 44px "IBM Plex Mono", monospace'; const w2 = sub ? g.measureText(sub).width : 0;
    const bw = Math.min(1016, Math.max(w1, w2) + 36); const bx = right ? 1020 - bw : 2;
    g.fillStyle = 'rgba(4,6,10,0.62)'; g.fillRect(bx, 4, bw, sub ? 150 : 86);
    g.shadowColor = 'rgba(0,0,0,0.95)'; g.shadowBlur = 8;
    g.textAlign = right ? 'right' : 'left'; const X = right ? 1002 : 18;
    g.fillStyle = '#f6f5f2'; g.font = '600 56px Oswald, sans-serif'; g.fillText(text, X, 68);
    // the sub-line in a light tint of the site colour: the saturated colour alone was too dark to read at phone size
    if (sub) { g.fillStyle = '#' + new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55).getHexString(); g.font = '500 44px "IBM Plex Mono", monospace'; g.fillText(sub, X + (right ? 0 : 2), 134); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(k, t); return t;
  };
})();

/** A site on the globe: a dot, an expanding ping ring lying on the surface, and a camera-facing label. */
const Site: React.FC<{ lat: number; lon: number; label: string; sub?: string; color: string; t: number; scale?: number; left?: boolean; labelA?: number }> = ({ lat, lon, label, sub = '', color, t, scale = 1, left = false, labelA = 1 }) => {
  const p = ll(lat, lon, 1.002); const n = p.clone().normalize();
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), [lat, lon]); // eslint-disable-line react-hooks/exhaustive-deps
  const camera = useThree((st) => st.camera);
  if (t <= 0) return null;
  // labels draw without depth test (so the globe's limb can't clip them): fade a site's label out as it turns to the far side
  const facing = n.dot(camera.position.clone().sub(p).normalize());
  const vis = THREE.MathUtils.smoothstep(facing, 0.02, 0.2);
  if (vis <= 0) return null;
  const a = Math.min(1, t / 12) * vis; const ping = (t % 45) / 45;
  const lp = ll(lat, lon, 1.03);
  return (
    <group>
      <mesh position={v3(p)} quaternion={q}><circleGeometry args={[0.009 * scale, 24]} /><meshBasicMaterial color={color} transparent opacity={a} toneMapped={false} /></mesh>
      <mesh position={v3(p)} quaternion={q}><ringGeometry args={[(0.012 + ping * 0.06) * scale, (0.015 + ping * 0.06) * scale, 48]} /><meshBasicMaterial color={color} transparent opacity={a * (1 - ping)} toneMapped={false} depthWrite={false} /></mesh>
      <sprite position={v3(lp)} center={new THREE.Vector2(left ? 1.06 : -0.06, 0.2)} scale={[0.82 * scale, 0.128 * scale, 1]}><spriteMaterial map={labelTex(label, sub, color, left)} transparent opacity={a * labelA} depthTest={false} toneMapped={false} /></sprite>
    </group>
  );
};

/** Subsolar direction for a given subsolar longitude/latitude. */
const sunAt = (lon: number, lat = -12): V3 => v3(ll(lat, lon));

// ---------------------------------------------------------------- 1. the relay
export const ShotRelayGlobe: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const step = Math.max(28, Math.floor((dur - 60) / 5));
  // round 29c: the geometry has to hold. The rock comes from near the Sun, so a telescope can only see it in its own dawn:
  // the discovery is two time zones east of the city in late spring (04:52 there is 02:52 in the city), and the follow-ups
  // are the sites west of it whose dawn still comes before 08:52 in the city. (The Americas and Hawaii only reach dawn after impact.)
  const camLon = interpolate(f, [0, dur], [44, -14], { ...clamp, easing: ease });
  const cam = v3(ll(30, camLon, 3.4));
  const sites = [
    { lat: 39.78, lon: 41.23, label: 'DISCOVERY · DAWN', sub: 'EASTERN TURKEY · FICTION', at: 4, color: AMBER },
    { lat: 36.82, lon: 30.34, label: 'ANTALYA', sub: 'TURKEY', at: 4 + step, color: BLUE, left: true }, // round 29d: label runs west, off the discovery site
    { lat: 37.22, lon: -2.55, label: 'CALAR ALTO', sub: 'SPAIN', at: 4 + step * 2, color: BLUE },
    { lat: 28.76, lon: -17.89, label: 'LA PALMA', sub: 'CANARY ISLANDS', at: 4 + step * 3, color: BLUE },
    { lat: 39.7, lon: -8.1, label: 'THE CITY', sub: 'FICTION · 1 MILLION PEOPLE', at: 4 + step * 4, color: '#ffd2c4' },
  ];
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: cam, target: [0, 0, 0], fov: 36 }} bloom={1.0} bloomThreshold={0.7} background="#000">
        <Starfield radius={60} time={f / 30} />
        {/* the Sun is to the east: dawn is just reaching the discovery site; the city is in the dark */}
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(41 + 94)} />
        {/* one label at a time: a site's label hands over to the next site's (its dot and ping stay), so the names never pile up */}
        {sites.map((s, i) => <Site key={i} {...s} t={f - s.at} scale={1.4}
          labelA={i < sites.length - 1 ? 1 - interpolate(f, [sites[i + 1].at - 12, sites[i + 1].at], [0, 1], clamp) : 1} />)}
      </Stage>
      <div style={{ position: 'absolute', left: 110, bottom: 150, textAlign: 'left', fontFamily: MONO, fontSize: 40, lineHeight: 1.4, letterSpacing: 3, color: '#cfe0ff', textShadow: '0 2px 10px #000', background: 'rgba(5,6,9,0.62)', padding: '10px 18px' }}>WEST OF IT, TELESCOPES<br />STILL IN THE DARK</div>
      {/* round 30 (scored 6: "slow globe of pins, small labels"): every site's measurement moves one big number (the odds the
          probability plot left at 39 %), so each ping visibly does something */}
      {(() => {
        const n = sites.filter((s) => f >= s.at + 10).length; const odds = [39, 39, 58, 81, 96, 99][n];
        const pop = sites.reduce((a, s) => Math.max(a, interpolate(f, [s.at + 10, s.at + 16, s.at + 30], [0, 1, 0], clamp)), 0);
        return (
          <div style={{ position: 'absolute', right: 90, top: 600, textAlign: 'right', background: 'rgba(5,6,9,0.72)', padding: '14px 26px 18px', borderRight: `5px solid ${RED}` }}>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: '#e9e4da' }}>CHANCE IT HITS</div>
            <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 150, lineHeight: 1, color: '#ff6a52', transform: `scale(${1 + 0.08 * pop})`, transformOrigin: 'right center' }}>{odds}%</div>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 2, color: '#9aa5b8', marginTop: 4 }}>{Math.max(1, n)} {Math.max(1, n) === 1 ? 'OBSERVATORY' : 'OBSERVATORIES'} · FICTION</div>
          </div>
        );
      })()}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. the corridor
const P0 = { lat: 18, lon: -50 }, CITY = { lat: 39.7, lon: -8.1 }; // a fictional city; no real one is meant
/** A band on the sphere along the great circle P0 → CITY, `w` radians wide, drawn up to `grow` (0..1). */
const Band: React.FC<{ w: number; grow: number; k?: number }> = ({ w, grow, k: dens = 1 }) => {
  // the corridor as the orbit solutions draw it, not a ribbon: a cloud of predicted impact points along the ground track,
  // densest on the centre line and thinning to nothing at the sides, over a faint glow; it tightens as w shrinks
  const N = 80;
  const frame = (t: number) => {
    const A = ll(P0.lat, P0.lon), B = ll(CITY.lat, CITY.lon);
    const c = new THREE.Vector3().copy(A).lerp(B, t).normalize();
    const side = new THREE.Vector3().crossVectors(c, new THREE.Vector3().copy(B).sub(A).normalize()).normalize();
    return { c, side };
  };
  const ACROSS = [-1.6, -1, -0.6, -0.3, 0, 0.3, 0.6, 1, 1.6];
  const geo = useMemo(() => {
    const pts: number[] = []; const col: number[] = []; const idx: number[] = []; const red = new THREE.Color(RED); const M = ACROSS.length;
    for (let i = 0; i <= N; i++) {
      const t = i / N; const { c, side } = frame(t); const ww = w * (1 - 0.35 * t); const along = THREE.MathUtils.smoothstep(t, 0, 0.22);
      ACROSS.forEach((sx) => {
        const p = c.clone().addScaledVector(side, sx * ww * 0.6).normalize().multiplyScalar(1.003); pts.push(p.x, p.y, p.z);
        const k = 0.16 * Math.exp(-sx * sx * 1.4) * along; col.push(red.r * k, red.g * k, red.b * k);
      });
      if (i < N) for (let j = 0; j < M - 1; j++) { const q = i * M + j, r = q + M; idx.push(q, q + 1, r, q + 1, r + 1, r); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
  }, [w]); // eslint-disable-line react-hooks/exhaustive-deps
  const cloud = useMemo(() => {
    const r = mulberry32(17); const pts: number[] = []; const col: number[] = []; const ts: number[] = [];
    for (let i = 0; i < 2600; i++) {
      const t = (i + r()) / 2600; const g = (r() + r() + r() + r() - 2) * 0.9; const { c, side } = frame(t);
      const ww = w * (1 - 0.35 * t);
      const p = c.clone().addScaledVector(side, g * ww * 0.55).normalize().multiplyScalar(1.004); pts.push(p.x, p.y, p.z);
      const hot = Math.exp(-g * g * 1.2); const k = (0.35 + 0.65 * hot) * THREE.MathUtils.smoothstep(t, 0, 0.18);
      col.push(1.0 * k, (0.24 + 0.32 * hot) * k, (0.18 + 0.14 * hot) * k); ts.push(t);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return { g, ts };
  }, [w]); // eslint-disable-line react-hooks/exhaustive-deps
  const centre = useMemo(() => {
    const pts = Array.from({ length: N + 1 }, (_, i) => frame(i / N).c.clone().multiplyScalar(1.005));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#ffd2c4', dashSize: 0.012, gapSize: 0.012, transparent: true, opacity: 0.55, toneMapped: false }));
    l.computeLineDistances(); return l;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Math.floor(N * Math.min(1, grow));
  geo.setDrawRange(0, n * 6 * (ACROSS.length - 1)); centre.geometry.setDrawRange(0, n + 1);
  cloud.g.setDrawRange(0, Math.floor(cloud.ts.length * Math.min(1, grow))); // stored in order along the track
  return (
    <group>
      <mesh geometry={geo}><meshBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      <points geometry={cloud.g}><pointsMaterial vertexColors size={2.6} sizeAttenuation={false} transparent opacity={0.9 * dens} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></points>
      <primitive object={centre} />
    </group>
  );
};

export const ShotCorridorGlobe: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const grow = ease(interpolate(f, [6, 70], [0, 1], clamp));
  const w = interpolate(f, [0, dur], [0.06, 0.022], { ...clamp, easing: ease });
  const mid = ll((P0.lat + CITY.lat) / 2 - 6, (P0.lon + CITY.lon) / 2, 1);
  const end = ll(CITY.lat - 9, CITY.lon - 6, 1);
  const camAt = (fr: number) => mid.clone().multiplyScalar(2.9).lerp(end.clone().multiplyScalar(1.55), ease(interpolate(fr, [40, dur], [0, 1], clamp)));
  const push = ease(interpolate(f, [40, dur], [0, 1], clamp));
  const camP = camAt(f);
  // the label keeps one size on screen as the camera closes in (a world-size sprite grew off the frame edge)
  const cityP = ll(CITY.lat, CITY.lon, 1.002);
  const labelK = 0.85 * camP.distanceTo(cityP) / camAt(150).distanceTo(cityP);
  const tgt = ll(CITY.lat, CITY.lon, 1).multiplyScalar(0.55 + push * 0.45).lerp(new THREE.Vector3(0, 0, 0), 0.0);
  if (!ready) return null;
  // at −3:00 it is 04:52 at the city: still dark there, dawn a little to the east
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: v3(camP), target: v3(tgt), fov: 34 }} bloom={1.1} bloomThreshold={0.65} background="#000">
        <Starfield radius={60} time={f / 30} />
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(CITY.lon + 107, -12)} />
        <Band w={w} grow={grow} k={0.4 + 0.6 * push} />
        <Site lat={CITY.lat} lon={CITY.lon} label="CITY · 1 MILLION PEOPLE" sub="FICTION" color="#ffd2c4" t={f - 60} scale={labelK} left />
      </Stage>
      <div style={{ position: 'absolute', right: 80, top: 80, fontFamily: MONO, fontWeight: 700, fontSize: 38, letterSpacing: 3, color: '#ff7a62', background: 'rgba(5,6,9,0.78)', padding: '8px 16px', opacity: interpolate(f, [10, 30], [0, 1], clamp) }}>IMPACT CORRIDOR · CHANCE 100%</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3. impacts caught in time, on the day side
export const ShotImpactGlobe: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const nIn = cueIn('impactMap', 'Hungarian', 200);
  // start over Africa, drift north toward Europe as the 2023 and 2024 cases come in
  const t = ease(interpolate(f, [nIn - 20, nIn + 120], [0, 1], clamp));
  const lat = 22 + t * 14, lon = 22 - t * 8, dist = 3.2 - t * 0.6;
  const cam = v3(ll(lat, lon, dist));
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: cam, target: v3(ll(lat, lon, 0.35)), fov: 34 }} bloom={0.9} bloomThreshold={0.75} background="#000">
        <Starfield radius={60} time={f / 30} />
        {/* round 29f: night side (all three fell at night: 02:46, 02:59 and 00:32 UTC; the day-lit disc read as a screensaver) */}
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(128, 8)} />
        <Site lat={20.8} lon={32.2} label="NUBIAN DESERT, SUDAN" sub="2008 · 19 HOURS WARNING" color={AMBER} t={f - 10} scale={0.9} />
        <Site lat={49.9} lon={1.0} label="NORMANDY, FRANCE" sub="2023 · ABOUT 7 HOURS" color={AMBER} t={f - nIn - 60} scale={0.8} left />
        <Site lat={52.6} lon={12.7} label="NEAR BERLIN" sub="2024 · 3 HOURS" color={AMBER} t={f - nIn - 190} scale={0.8} />
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4. ATLAS: telescopes in both hemispheres, on the night side
/**
 * One night of the survey, on an all-sky map (Hammer projection): fields tile the dark sky as the night goes on, and the
 * patch around the Sun stays empty all night. (Round 5: the right half of the frame was black; it now carries the point
 * of the line, "the whole dark sky, every night", and the blind spot the film is about.)
 */
const SkyTiles: React.FC<{ f: number; dur: number }> = ({ f, dur }) => {
  const W = 345, H = 172, cx = 1535, cy = 545; // ellipse half-axes and centre (frame px)
  const hammer = (l: number, b: number) => { const L = l * Math.PI / 180, B = b * Math.PI / 180; const d = Math.sqrt(1 + Math.cos(B) * Math.cos(L / 2));
    return [cx + W * Math.cos(B) * Math.sin(L / 2) / d, cy - H * Math.sin(B) / d] as const; };
  const sun = { l: 105, b: 8 }; // where the Sun is tonight on this map
  const tiles = useMemo(() => { const r = mulberry32(44); const out: { l: number; b: number; t: number }[] = [];
    for (let b = -75; b <= 75; b += 10) { const n = Math.max(2, Math.round(36 * Math.cos(b * Math.PI / 180))); for (let i = 0; i < n; i++) { const l = -180 + (i + 0.5) * 360 / n;
      const dl = Math.min(Math.abs(l - sun.l), 360 - Math.abs(l - sun.l)); if (Math.hypot(dl * Math.cos(b * Math.PI / 180), b - sun.b) < 52) continue; // too close to the Sun
      // the night sweeps east to west: a field's turn comes with its longitude, plus a little scatter
      out.push({ l, b, t: ((180 - l + 360) % 360) / 360 * 0.85 + r() * 0.12 }); } }
    return out; }, []);
  const p = interpolate(f, [24, dur - 30], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const on = interpolate(f, [6, 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const done = tiles.filter((q) => q.t < p).length / tiles.length;
  const edge = (lv: number) => Array.from({ length: 37 }, (_, i) => hammer(lv, -90 + i * 5)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const par = (bv: number) => Array.from({ length: 73 }, (_, i) => hammer(-180 + i * 5, bv)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const [sx, sy] = hammer(sun.l, sun.b);
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: on }}>
      <text x={cx} y={cy - H - 104} textAnchor="middle" fontFamily={MONO} fontSize={30} letterSpacing={5} fill="#9fb8e8">ONE NIGHT OF ATLAS</text>
      <text x={cx} y={cy - H - 68} textAnchor="middle" fontFamily={MONO} fontSize={23} letterSpacing={3} fill="#6f7f99">THE WHOLE SKY, AS SEEN FROM EARTH</text>
      <ellipse cx={cx} cy={cy} rx={W} ry={H} fill="rgba(20,30,50,0.55)" stroke="rgba(159,184,232,0.55)" strokeWidth={1.5} />
      {[-120, -60, 0, 60, 120].map((lv) => <path key={lv} d={edge(lv)} fill="none" stroke="rgba(159,184,232,0.12)" />)}
      {[-60, -30, 0, 30, 60].map((bv) => <path key={bv} d={par(bv)} fill="none" stroke="rgba(159,184,232,0.12)" />)}
      {tiles.map((q, i) => { const a = interpolate(p, [q.t, q.t + 0.03], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }); if (a <= 0) return null;
        const [x, y] = hammer(q.l, q.b); const s = 15.5 * Math.max(0.55, Math.cos(q.b * Math.PI / 180) ** 0.3);
        return <rect key={i} x={x - s / 2} y={y - s * 0.45} width={s} height={s * 0.9} fill={BLUE} fillOpacity={0.22 + 0.5 * (1 - a) + 0.18} stroke={BLUE} strokeOpacity={0.5} strokeWidth={0.8} />; })}
      {/* the Sun and the patch of sky around it that no night ever reaches */}
      <circle cx={sx} cy={sy} r={68} fill="rgba(255,178,74,0.08)" stroke={AMBER} strokeOpacity={0.6} strokeDasharray="5 5" />
      <circle cx={sx} cy={sy} r={11} fill={AMBER} />
      <line x1={sx} y1={sy - 68} x2={sx} y2={cy - H - 14} stroke={AMBER} strokeOpacity={0.6} />
      <text x={Math.min(sx + 60, 1890)} y={cy - H - 22} textAnchor="end" fontFamily={MONO} fontSize={23} letterSpacing={3} fill={AMBER}>THE SUN · NEVER COVERED</text>
      <text x={cx - W} y={cy + H + 96} fontFamily={MONO} fontSize={26} letterSpacing={3} fill="#9fb8e8">DARK SKY COVERED TONIGHT</text>
      <text x={cx + W} y={cy + H + 106} textAnchor="end" fontFamily={OSW} fontWeight={700} fontSize={66} fill="#eef1f4">{Math.round(done * 100)}%</text>
      <text x={cx - W} y={cy + H + 134} fontFamily={MONO} fontSize={21} letterSpacing={2} fill="#6f7f99">ILLUSTRATIVE</text>
    </svg>
  );
};

export const ShotAtlasGlobe: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const lon = interpolate(f, [0, dur], [-150, -10], { ...clamp, easing: ease });
  const cam = v3(ll(-8, lon, 3.4));
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: 'translateX(-420px)' }}>
      <Stage cam={{ pos: cam, target: [0, -0.05, 0], fov: 36 }} bloom={1.0} bloomThreshold={0.7} background="#000">
        <Starfield radius={60} time={f / 30} />
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(lon + 175, -12)} />
        <Site lat={20.1} lon={-156.0} label="HAWAIʻI" sub="HALEAKALĀ + MAUNA LOA" color={BLUE} t={f - 6} />
        <Site lat={-30.5} lon={-70.8} label="RÍO HURTADO" sub="CHILE" color={BLUE} t={f - 26} />
        <Site lat={-32.4} lon={20.8} label="SUTHERLAND" sub="SOUTH AFRICA" color={BLUE} t={f - 36} />
      </Stage>
      </AbsoluteFill>
      <SkyTiles f={f} dur={dur} />
    </AbsoluteFill>
  );
};
