import { mulberry32 } from '../lib/random';
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { PhotoEarth } from '../scenes/photoPlanets';
import { useAssetsReady } from '../lib/assets';
import { AMBER, MONO } from '../ui/DocOverlay';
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
const Site: React.FC<{ lat: number; lon: number; label: string; sub?: string; color: string; t: number; scale?: number; left?: boolean }> = ({ lat, lon, label, sub = '', color, t, scale = 1, left = false }) => {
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
      <sprite position={v3(lp)} center={new THREE.Vector2(left ? 1.06 : -0.06, 0.2)} scale={[0.82 * scale, 0.128 * scale, 1]}><spriteMaterial map={labelTex(label, sub, color, left)} transparent opacity={a} depthTest={false} toneMapped={false} /></sprite>
    </group>
  );
};

/** Subsolar direction for a given subsolar longitude/latitude. */
const sunAt = (lon: number, lat = -12): V3 => v3(ll(lat, lon));

// ---------------------------------------------------------------- 1. the relay
export const ShotRelayGlobe: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const step = Math.max(28, Math.floor((dur - 60) / 5));
  const camLon = interpolate(f, [0, dur], [10, -120], { ...clamp, easing: ease });
  const cam = v3(ll(22, camLon, 3.7));
  const sites = [
    { lat: 38, lon: 23, label: 'DISCOVERY · DAWN', sub: 'FICTION', at: 4, color: AMBER },
    { lat: 28.76, lon: -17.89, label: 'LA PALMA', sub: 'CANARY ISLANDS', at: 4 + step, color: BLUE },
    { lat: 32.44, lon: -110.79, label: 'MOUNT LEMMON', sub: 'ARIZONA', at: 4 + step * 2, color: BLUE },
    { lat: -30.24, lon: -70.74, label: 'CERRO PACHÓN', sub: 'CHILE', at: 4 + step * 3, color: BLUE },
    { lat: 20.71, lon: -156.25, label: 'HALEAKALĀ', sub: 'HAWAIʻI', at: 4 + step * 4, color: BLUE },
  ];
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: cam, target: [0, 0, 0], fov: 36 }} bloom={1.0} bloomThreshold={0.7} background="#000">
        <Starfield radius={60} time={f / 30} />
        {/* the Sun is to the east: dawn is just reaching the discovery site */}
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(24 + 92)} />
        {sites.map((s, i) => <Site key={i} {...s} t={f - s.at} scale={1.4} />)}
      </Stage>
      <div style={{ position: 'absolute', left: 110, bottom: 150, textAlign: 'left', fontFamily: MONO, fontSize: 22, lineHeight: 1.5, letterSpacing: 3, color: '#9fb8e8', textShadow: '0 2px 10px #000' }}>TELESCOPES STILL IN DARKNESS<br />TAKE THEIR TURN</div>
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
      <div style={{ position: 'absolute', right: 110, top: 96, fontFamily: MONO, fontSize: 22, letterSpacing: 2, color: RED, opacity: interpolate(f, [10, 30], [0, 1], clamp), textShadow: '0 2px 10px #000' }}>IMPACT CORRIDOR · PROBABILITY 100%</div>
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
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(10, 8)} />
        <Site lat={20.8} lon={32.2} label="NUBIAN DESERT, SUDAN" sub="2008 · 19 HOURS WARNING" color={AMBER} t={f - 10} scale={0.9} />
        <Site lat={49.9} lon={1.0} label="NORMANDY, FRANCE" sub="2023 · ABOUT 7 HOURS" color={AMBER} t={f - nIn - 60} scale={0.8} left />
        <Site lat={52.6} lon={12.7} label="NEAR BERLIN" sub="2024 · 3 HOURS" color={AMBER} t={f - nIn - 190} scale={0.8} />
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4. ATLAS: telescopes in both hemispheres, on the night side
export const ShotAtlasGlobe: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const lon = interpolate(f, [0, dur], [-150, -10], { ...clamp, easing: ease });
  const cam = v3(ll(-8, lon, 3.4));
  if (!ready) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: cam, target: [0, -0.05, 0], fov: 36 }} bloom={1.0} bloomThreshold={0.7} background="#000">
        <Starfield radius={60} time={f / 30} />
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(lon + 175, -12)} />
        <Site lat={20.1} lon={-156.0} label="HAWAIʻI" sub="HALEAKALĀ + MAUNA LOA" color={BLUE} t={f - 6} />
        <Site lat={-30.5} lon={-70.8} label="RÍO HURTADO" sub="CHILE" color={BLUE} t={f - 26} />
        <Site lat={-32.4} lon={20.8} label="SUTHERLAND" sub="SOUTH AFRICA" color={BLUE} t={f - 36} />
      </Stage>
      <div style={{ position: 'absolute', right: 110, bottom: 90, textAlign: 'right', fontFamily: MONO, fontSize: 20, letterSpacing: 3, color: '#9fb8e8' }}>ATLAS · THE WHOLE DARK SKY, EVERY NIGHT</div>
    </AbsoluteFill>
  );
};
