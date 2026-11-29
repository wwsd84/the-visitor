import React, { useMemo } from 'react';
import * as THREE from 'three';
import { mulberry32 } from '../lib/random';

/**
 * Stars gravitationally lensed by an invisible point mass (point-lens equations).
 * Each star is drawn twice: the primary image (pushed outward, brightened) and the
 * faint secondary image on the other side. Stars near the lens form an Einstein ring.
 */
const VERT = `
attribute float aSize; attribute vec3 aTint; attribute float aPh;
uniform vec3 uLens; uniform float uThetaE; uniform float uSide; uniform float uTime; uniform float uMaxMag; uniform float uSizeK;
varying vec3 vTint; varying float vA;
void main(){
  vec3 d = normalize(position);
  float c = clamp(dot(d, uLens), -1.0, 1.0);
  float th = acos(c);
  vec3 a = d - uLens * c; float al = length(a);
  a = al > 1e-6 ? a / al : vec3(1.0, 0.0, 0.0);
  float s = sqrt(th * th + 4.0 * uThetaE * uThetaE);
  float thp = 0.5 * (th + uSide * s);              // signed image angle
  float u = max(th / max(uThetaE, 1e-6), 1e-3);
  float A = (u * u + 2.0) / (u * sqrt(u * u + 4.0));
  float Ai = min(0.5 * (A + uSide), uMaxMag);       // image magnification
  vec3 nd = uLens * cos(thp) + a * sin(thp);
  vec4 mv = modelViewMatrix * vec4(nd * length(position), 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.85 + 0.15 * sin(uTime * 2.0 + aPh);
  gl_PointSize = aSize * uSizeK * (0.8 + 0.35 * sqrt(Ai));
  vTint = aTint; vA = Ai * tw;
}`;
const FRAG = `
varying vec3 vTint; varying float vA; uniform float uBright;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a *= a;
  gl_FragColor = vec4(vTint * a * vA * uBright, a); }`;

export type LensProps = {
  lens: [number, number, number]; thetaE: number; time: number;
  /** Concentrate stars in a cone around this direction (eyepiece) or spread over the sky. */
  coneDir?: [number, number, number]; coneDeg?: number; count?: number; brightness?: number; seed?: number;
  bright?: { dir: [number, number, number]; size: number }[]; sizeK?: number;
  /** Brightness multiplier for the faint secondary images (1 = physical). */
  secondaryK?: number;
};

export const LensStars: React.FC<LensProps> = ({ lens, thetaE, time, coneDir, coneDeg = 180, count = 30000, brightness = 1.4, seed = 5, bright = [], sizeK = 1, secondaryK = 1 }) => {
  const { geo, mats } = useMemo(() => {
    const r = mulberry32(seed);
    const n = count + bright.length;
    const pos = new Float32Array(n * 3), size = new Float32Array(n), tint = new Float32Array(n * 3), ph = new Float32Array(n);
    const axis = new THREE.Vector3(...(coneDir ?? [0, 0, -1])).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    const cosMax = Math.cos(THREE.MathUtils.degToRad(coneDeg));
    const R = 500;
    for (let i = 0; i < count; i++) {
      const z = 1 - r() * (1 - cosMax), phi = r() * Math.PI * 2, s = Math.sqrt(1 - z * z);
      const v = new THREE.Vector3(Math.cos(phi) * s, Math.sin(phi) * s, z).applyQuaternion(q).multiplyScalar(R);
      pos.set(v.toArray(), i * 3);
      const k = r();
      size[i] = k > 0.995 ? 5 : k > 0.96 ? 3.2 : 1.3 + r() * 1.6;
      const t = r(); const c = new THREE.Color(t < 0.15 ? '#a9c8ff' : t > 0.88 ? '#ffd6a8' : '#ffffff');
      tint.set([c.r, c.g, c.b], i * 3); ph[i] = r() * 100;
    }
    bright.forEach((b, j) => {
      const i = count + j;
      pos.set(new THREE.Vector3(...b.dir).normalize().multiplyScalar(R).toArray(), i * 3);
      size[i] = b.size; tint.set([1, 0.97, 0.92], i * 3); ph[i] = 0;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
    g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
    const mk = (side: number, bright: number) => new THREE.ShaderMaterial({
      uniforms: { uLens: { value: new THREE.Vector3() }, uThetaE: { value: 0.01 }, uSide: { value: side }, uTime: { value: 0 }, uMaxMag: { value: 12 }, uBright: { value: bright }, uSizeK: { value: sizeK } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    return { geo: g, mats: [mk(1, brightness), mk(-1, brightness * secondaryK)] };
  }, [count, coneDir?.[0], coneDir?.[1], coneDir?.[2], coneDeg, seed, brightness, bright.length, sizeK, secondaryK]);
  const L = new THREE.Vector3(...lens).normalize();
  mats.forEach((m) => { m.uniforms.uLens.value.copy(L); m.uniforms.uThetaE.value = thetaE; m.uniforms.uTime.value = time; });
  return (
    <>
      <points geometry={geo} material={mats[0]} frustumCulled={false} />
      <points geometry={geo} material={mats[1]} frustumCulled={false} />
    </>
  );
};

/** Direction helper: a sky direction `degX`/`degY` degrees off a base direction (small-angle). */
export const offsetDir = (base: [number, number, number], degX: number, degY: number): [number, number, number] => {
  const b = new THREE.Vector3(...base).normalize();
  const right = new THREE.Vector3().crossVectors(b, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, b).normalize();
  return b.addScaledVector(right, Math.tan(THREE.MathUtils.degToRad(degX))).addScaledVector(up, Math.tan(THREE.MathUtils.degToRad(degY))).normalize().toArray() as [number, number, number];
};
