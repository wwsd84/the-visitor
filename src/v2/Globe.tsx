import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { Starfield } from '../scenes/parts';
import { PhotoEarth } from '../scenes/photoPlanets';
import { useAssetsReady } from '../lib/assets';
import { AMBER, MONO } from '../ui/DocOverlay';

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
  return (text: string, sub: string, color: string) => {
    const k = text + sub + color; if (cache.has(k)) return cache.get(k)!;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d')!;
    g.shadowColor = 'rgba(0,0,0,0.95)'; g.shadowBlur = 12;
    g.fillStyle = '#f2f2f0'; g.font = '500 54px Oswald, sans-serif'; g.fillText(text, 8, 66);
    if (sub) { g.fillStyle = color; g.font = '500 34px "IBM Plex Mono", monospace'; g.fillText(sub, 10, 124); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(k, t); return t;
  };
})();

/** A site on the globe: a dot, an expanding ping ring lying on the surface, and a camera-facing label. */
const Site: React.FC<{ lat: number; lon: number; label: string; sub?: string; color: string; t: number; scale?: number }> = ({ lat, lon, label, sub = '', color, t, scale = 1 }) => {
  const p = ll(lat, lon, 1.002); const n = p.clone().normalize();
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), [lat, lon]); // eslint-disable-line react-hooks/exhaustive-deps
  if (t <= 0) return null;
  const a = Math.min(1, t / 12); const ping = (t % 45) / 45;
  const lp = ll(lat, lon, 1.03);
  return (
    <group>
      <mesh position={v3(p)} quaternion={q}><circleGeometry args={[0.009 * scale, 24]} /><meshBasicMaterial color={color} transparent opacity={a} toneMapped={false} /></mesh>
      <mesh position={v3(p)} quaternion={q}><ringGeometry args={[(0.012 + ping * 0.06) * scale, (0.015 + ping * 0.06) * scale, 48]} /><meshBasicMaterial color={color} transparent opacity={a * (1 - ping)} toneMapped={false} depthWrite={false} /></mesh>
      <sprite position={v3(lp)} center={new THREE.Vector2(-0.06, 0.2)} scale={[0.5 * scale, 0.078 * scale, 1]}><spriteMaterial map={labelTex(label, sub, color)} transparent opacity={a} depthTest={false} toneMapped={false} /></sprite>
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
        {sites.map((s, i) => <Site key={i} {...s} t={f - s.at} />)}
      </Stage>
      <div style={{ position: 'absolute', right: 110, bottom: 90, textAlign: 'right', fontFamily: MONO, fontSize: 20, letterSpacing: 3, color: '#9fb8e8' }}>TELESCOPES STILL IN DARKNESS TAKE THEIR TURN</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. the corridor
const P0 = { lat: 18, lon: -50 }, CITY = { lat: 39.7, lon: -8.1 }; // a fictional city; no real one is meant
/** A band on the sphere along the great circle P0 → CITY, `w` radians wide, drawn up to `grow` (0..1). */
const Band: React.FC<{ w: number; grow: number }> = ({ w, grow }) => {
  const geo = useMemo(() => {
    const A = ll(P0.lat, P0.lon), B = ll(CITY.lat, CITY.lon); const N = 80; const pts: number[] = []; const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N; const c = new THREE.Vector3().copy(A).lerp(B, t).normalize();
      const tan = new THREE.Vector3().copy(B).sub(A).normalize(); const side = new THREE.Vector3().crossVectors(c, tan).normalize();
      const ww = w * (1 - 0.35 * t); // narrows toward the end
      [-1, 1].forEach((s) => { const p = c.clone().addScaledVector(side, s * ww).normalize().multiplyScalar(1.004); pts.push(p.x, p.y, p.z); });
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); return g;
  }, [w]);
  const edges = useMemo(() => {
    const A = ll(P0.lat, P0.lon), B = ll(CITY.lat, CITY.lon); const N = 80;
    return [-1, 0, 1].map((s) => {
      const pts = Array.from({ length: N + 1 }, (_, i) => {
        const t = i / N; const c = new THREE.Vector3().copy(A).lerp(B, t).normalize();
        const side = new THREE.Vector3().crossVectors(c, new THREE.Vector3().copy(B).sub(A).normalize()).normalize();
        return c.clone().addScaledVector(side, s * w * (1 - 0.35 * t)).normalize().multiplyScalar(1.005);
      });
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      const m = s === 0 ? new THREE.LineDashedMaterial({ color: RED, dashSize: 0.012, gapSize: 0.012, transparent: true, opacity: 0.7, toneMapped: false }) : new THREE.LineBasicMaterial({ color: '#ff7a5c', transparent: true, opacity: 0.95, toneMapped: false });
      const l = new THREE.Line(g, m); if (s === 0) l.computeLineDistances(); return l;
    });
  }, [w]);
  const n = Math.floor(80 * Math.min(1, grow));
  geo.setDrawRange(0, n * 6); edges.forEach((l) => l.geometry.setDrawRange(0, n + 1));
  return (
    <group>
      <mesh geometry={geo}><meshBasicMaterial color={RED} transparent opacity={0.2} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      {edges.map((l, i) => <primitive key={i} object={l} />)}
    </group>
  );
};

export const ShotCorridorGlobe: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const ready = useAssetsReady();
  const grow = ease(interpolate(f, [6, 70], [0, 1], clamp));
  const w = interpolate(f, [0, dur], [0.06, 0.022], { ...clamp, easing: ease });
  const push = ease(interpolate(f, [40, dur], [0, 1], clamp));
  const mid = ll((P0.lat + CITY.lat) / 2 - 6, (P0.lon + CITY.lon) / 2, 1);
  const end = ll(CITY.lat - 9, CITY.lon - 6, 1);
  const camP = mid.clone().multiplyScalar(2.9).lerp(end.clone().multiplyScalar(1.55), push);
  const tgt = ll(CITY.lat, CITY.lon, 1).multiplyScalar(0.55 + push * 0.45).lerp(new THREE.Vector3(0, 0, 0), 0.0);
  if (!ready) return null;
  // at −3:00 it is 04:52 at the city: still dark there, dawn a little to the east
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage cam={{ pos: v3(camP), target: v3(tgt), fov: 34 }} bloom={1.1} bloomThreshold={0.65} background="#000">
        <Starfield radius={60} time={f / 30} />
        <PhotoEarth radius={1} spin={0} tilt={0} sunDir={sunAt(CITY.lon + 107, -12)} />
        <Band w={w} grow={grow} />
        <Site lat={CITY.lat} lon={CITY.lon} label="CITY · 1 MILLION PEOPLE" sub="FICTION" color="#ffd2c4" t={f - 60} scale={0.7} />
      </Stage>
      <div style={{ position: 'absolute', right: 110, top: 96, fontFamily: MONO, fontSize: 22, letterSpacing: 2, color: RED, opacity: interpolate(f, [10, 30], [0, 1], clamp), textShadow: '0 2px 10px #000' }}>IMPACT CORRIDOR · PROBABILITY 100%</div>
    </AbsoluteFill>
  );
};
