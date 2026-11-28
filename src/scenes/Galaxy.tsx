import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { Stage } from './Stage';
import { Starfield } from './parts';
import { mulberry32 } from '../lib/random';
import { keys } from '../lib/ease';

/** A barred spiral galaxy built from ~160k soft points, plus pale "lone black hole" markers that blink in. */
const GalaxyPoints: React.FC<{ time: number; markers: number }> = ({ time, markers }) => {
  const { geo, mat, mgeo, mmat } = useMemo(() => {
    const r = mulberry32(9);
    const N = 160000;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
    const core = new THREE.Color('#ffe2b0'), arm = new THREE.Color('#9fc2ff'), dust = new THREE.Color('#ff9a7a');
    for (let i = 0; i < N; i++) {
      const isBulge = i < N * 0.18;
      let x, y, z; const c = new THREE.Color();
      if (isBulge) {
        const rr = Math.pow(r(), 2.2) * 9, a = r() * Math.PI * 2;
        x = Math.cos(a) * rr * 1.5; z = Math.sin(a) * rr * 0.7; y = (r() - 0.5) * 3 * (1 - rr / 9);
        c.copy(core).lerp(new THREE.Color('#fff4dc'), r() * 0.5);
      } else {
        const arms = 2, k = i % arms;
        const rr = 6 + Math.pow(r(), 0.8) * 48;
        const theta = rr * 0.16 + k * Math.PI + (r() - 0.5) * (0.5 + 6 / rr);
        const spread = (r() - 0.5) * (1.2 + rr * 0.08);
        x = Math.cos(theta) * rr + spread; z = Math.sin(theta) * rr + (r() - 0.5) * (1.2 + rr * 0.08);
        y = (r() - 0.5) * 0.9;
        c.copy(arm).lerp(core, Math.max(0, 1 - rr / 22) * 0.8);
        if (r() < 0.06) c.copy(dust);
      }
      pos.set([x, y, z], i * 3); col.set([c.r, c.g, c.b], i * 3);
      size[i] = isBulge ? 1.6 + r() * 1.6 : 1.0 + r() * 1.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: `attribute float aSize; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = aSize * (90.0 / -mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d); gl_FragColor = vec4(vC*a*0.55, a); }`,
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    // Lone black hole markers
    const M = 900, mpos = new Float32Array(M * 3), mph = new Float32Array(M);
    for (let i = 0; i < M; i++) {
      const rr = 8 + r() * 44, a = r() * Math.PI * 2;
      mpos.set([Math.cos(a) * rr, (r() - 0.5) * 1.5, Math.sin(a) * rr], i * 3); mph[i] = r();
    }
    const mgeo = new THREE.BufferGeometry();
    mgeo.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
    mgeo.setAttribute('aPh', new THREE.BufferAttribute(mph, 1));
    const mmat = new THREE.ShaderMaterial({
      uniforms: { uShow: { value: 0 } },
      vertexShader: `attribute float aPh; uniform float uShow; varying float vA; void main(){ vA = smoothstep(aPh, aPh + 0.08, uShow); vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = 6.0 * (90.0 / -mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float ring = smoothstep(0.5,0.42,d) * smoothstep(0.22,0.32,d); gl_FragColor = vec4(vec3(1.0,0.82,0.55)*ring*vA*1.6, ring*vA); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    return { geo, mat, mgeo, mmat };
  }, []);
  mmat.uniforms.uShow.value = markers;
  return (
    <group rotation={[0, time * 0.03, 0]}>
      <points geometry={geo} material={mat} frustumCulled={false} />
      <points geometry={mgeo} material={mmat} frustumCulled={false} />
    </group>
  );
};

/** Act 1: the Milky Way from far above; lone black holes blink in across it. */
export const SceneGalaxy: React.FC<{ dur?: number }> = ({ dur = 450 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const markers = interpolate(f, [dur * 0.35, dur * 0.85], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <Stage cam={{ pos: [0, keys(f, [0, dur], [95, 70]), keys(f, [0, dur], [70, 42])], target: [0, 0, 0], fov: 40 }} bloom={1.0} bloomThreshold={0.35} background="#010104">
      <Starfield time={t} count={6000} radius={600} brightness={0.5} />
      <GalaxyPoints time={t} markers={markers} />
    </Stage>
  );
};
