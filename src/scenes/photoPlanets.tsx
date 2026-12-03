import React, { useMemo } from 'react';
import * as THREE from 'three';
import { tex } from '../lib/assets';
import { Atmosphere } from './parts';

// Real-imagery planets. Maps: Solar System Scope (CC BY 4.0), from NASA data.

const useTex = (name: string, _srgb = true) => tex(name);

const VERT = `
varying vec2 vUv; varying vec3 vNw; varying vec3 vView; varying vec3 vTw; varying vec3 vBw;
attribute vec4 tangent;
void main(){
  vUv = uv;
  vNw = normalize(mat3(modelMatrix) * normal);
  // no normalize here: at the poles the tangent is zero and normalize(0) is NaN (bloom spread it into a blue flash)
  vTw = mat3(modelMatrix) * tangent.xyz;
  vBw = cross(vNw, vTw) * tangent.w;
  vec4 wp = modelMatrix * vec4(position,1.0);
  vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const EARTH_FRAG = `
uniform sampler2D uDay; uniform sampler2D uNight; uniform sampler2D uNormal; uniform sampler2D uSpec; uniform vec3 uSun;
varying vec2 vUv; varying vec3 vNw; varying vec3 vView; varying vec3 vTw; varying vec3 vBw;
void main(){
  vec3 day = texture2D(uDay, vUv).rgb;
  vec3 night = texture2D(uNight, vUv).rgb;
  vec3 nm = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
  float water = texture2D(uSpec, vUv).r;
  vec3 Ng = normalize(vNw);
  // normal-mapped normal, falling back to the geometric one where the tangent basis degenerates (the poles)
  vec3 N = Ng;
  float lt = dot(vTw, vTw), lb = dot(vBw, vBw);
  if (lt > 1e-6 && lb > 1e-6) {
    vec3 Np = mat3(vTw * inversesqrt(lt), vBw * inversesqrt(lb), Ng) * vec3(nm.xy * 1.2, nm.z);
    float ln = dot(Np, Np);
    if (ln > 1e-6) N = Np * inversesqrt(ln);
  }
  float ndl = dot(N, uSun);
  float dayMix = smoothstep(-0.12, 0.2, dot(Ng, uSun));
  vec3 col = day * (0.02 + 1.25 * max(ndl, 0.0));
  vec3 Hs = uSun + vView; vec3 H = Hs * inversesqrt(max(dot(Hs, Hs), 1e-8));
  // sunglint: a tight hot spot with a faint wider sheen (one broad lobe read as a white smudge on the ocean)
  float nh = clamp(dot(Ng, H), 0.0, 1.0);
  col += vec3(1.0, 0.92, 0.8) * (pow(nh, 260.0) * 0.55 + pow(nh, 24.0) * 0.06) * water * dayMix;
  col = mix(night * vec3(1.3, 1.05, 0.8) * 1.4, col, dayMix);
  // Thin blue haze toward the limb on the day side
  float fres = pow(clamp(1.0 - dot(Ng, vView), 0.0, 1.0), 3.0); // clamped: extrapolated varyings at the silhouette
  col += vec3(0.25, 0.45, 0.9) * fres * 0.6 * dayMix;
  gl_FragColor = vec4(clamp(col, 0.0, 4.0), 1.0);
  #include <colorspace_fragment>
}`;

const CLOUD_FRAG = `
uniform sampler2D uClouds; uniform vec3 uSun;
varying vec2 vUv; varying vec3 vNw; varying vec3 vView; varying vec3 vTw; varying vec3 vBw;
void main(){
  float c = texture2D(uClouds, vUv).r;
  float ndl = dot(normalize(vNw), uSun);
  float light = smoothstep(-0.1, 0.25, ndl) * (0.15 + 0.95 * max(ndl, 0.0));
  gl_FragColor = vec4(vec3(light), smoothstep(0.08, 0.9, c) * 0.92);
  #include <colorspace_fragment>
}`;

const MOON_FRAG = `
uniform sampler2D uMap; uniform vec3 uSun;
varying vec2 vUv; varying vec3 vNw; varying vec3 vView; varying vec3 vTw; varying vec3 vBw;
void main(){
  vec3 c = texture2D(uMap, vUv).rgb;
  float ndl = max(dot(normalize(vNw), uSun), 0.0);
  gl_FragColor = vec4(c * (0.01 + 1.35 * pow(ndl, 0.8)), 1.0);
  #include <colorspace_fragment>
}`;

const sphere = (r: number) => {
  const g = new THREE.SphereGeometry(r, 256, 192);
  g.computeTangents();
  // the pole rows have zero UV area, so their tangents come out zero or non-finite: replace them with the analytic
  // direction of increasing u, cross(up, n) (at the exact pole, +x)
  const t = g.getAttribute('tangent') as THREE.BufferAttribute; const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < t.count; i++) {
    const x = t.getX(i), y = t.getY(i), z = t.getZ(i), w = t.getW(i); const l = Math.hypot(x, y, z);
    if (Number.isFinite(l) && l > 1e-4 && Number.isFinite(w) && w !== 0) continue;
    let ax = n.getZ(i), az = -n.getX(i); const la = Math.hypot(ax, az);
    if (la < 1e-6) { ax = 1; az = 0; } else { ax /= la; az /= la; }
    t.setXYZW(i, ax, 0, az, 1);
  }
  return g;
};

type V3 = [number, number, number];

export const PhotoEarth: React.FC<{ radius: number; spin: number; sunDir: V3; tilt?: number }> = ({ radius, spin, sunDir, tilt = 0.41 }) => {
  const day = useTex('earth_day_4k.jpg');
  const night = useTex('earth_night_4k.jpg');
  const normal = useTex('earth_normal_4k.png', false);
  const spec = useTex('earth_specular_4k.png', false);
  const clouds = useTex('earth_clouds_4k.jpg', false);
  const geo = useMemo(() => sphere(radius), [radius]);
  const cloudGeo = useMemo(() => sphere(radius * 1.008), [radius]);
  const mats = useMemo(() => {
    if (!day || !night || !normal || !spec || !clouds) return null;
    const sun = { value: new THREE.Vector3() };
    return {
      sun,
      ground: new THREE.ShaderMaterial({
        uniforms: { uDay: { value: day }, uNight: { value: night }, uNormal: { value: normal }, uSpec: { value: spec }, uSun: sun },
        vertexShader: VERT, fragmentShader: EARTH_FRAG,
      }),
      cloud: new THREE.ShaderMaterial({
        uniforms: { uClouds: { value: clouds }, uSun: sun },
        vertexShader: VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
      }),
    };
  }, [day, night, normal, spec, clouds]);
  if (!mats) return null;
  mats.sun.value.set(...sunDir).normalize();
  return (
    <group rotation={[0, 0, tilt]}>
      <mesh geometry={geo} material={mats.ground} rotation={[0, spin, 0]} />
      <mesh geometry={cloudGeo} material={mats.cloud} rotation={[0, spin * 1.15 + 0.3, 0]} />
      <Atmosphere radius={radius * 1.035} color="#4f9dff" power={3.4} strength={1.6} />
    </group>
  );
};

export const PhotoMoon: React.FC<{ radius: number; spin: number; sunDir: V3 }> = ({ radius, spin, sunDir }) => {
  const map = useTex('moon_4k.jpg');
  const geo = useMemo(() => sphere(radius), [radius]);
  const mat = useMemo(
    () => (map ? new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uSun: { value: new THREE.Vector3() } }, vertexShader: VERT, fragmentShader: MOON_FRAG }) : null),
    [map],
  );
  if (!mat) return null;
  mat.uniforms.uSun.value.set(...sunDir).normalize();
  return <mesh geometry={geo} material={mat} rotation={[0, spin, 0]} />;
};
