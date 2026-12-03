import { useRegisterLens } from './Lensing';
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { buildVoxelClouds, buildVoxelPlanet, Palette, VoxelData } from '../lib/voxelPlanet';
import { mulberry32 } from '../lib/random';

// ---------- Voxel meshes ----------
const box = new THREE.BoxGeometry(0.96, 0.96, 0.96);

export const VoxelInstances: React.FC<{
  data: VoxelData;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  castShadow?: boolean;
}> = ({ data, roughness = 0.85, emissive, emissiveIntensity = 0, transparent, opacity = 1 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    mesh.instanceMatrix.array.set(data.matrices);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(data.colors, 3);
    mesh.computeBoundingSphere();
  }, [data]);
  return (
    <instancedMesh ref={ref} args={[box, undefined, data.count]} frustumCulled={false}>
      <meshStandardMaterial
        roughness={roughness}
        metalness={0}
        emissive={emissive ?? '#000000'}
        emissiveIntensity={emissiveIntensity}
        transparent={transparent}
        opacity={opacity}
        depthWrite={!transparent}
      />
    </instancedMesh>
  );
};

export const VoxelPlanet: React.FC<{
  radius: number;
  palette: Palette;
  seed?: number;
  scale?: number;
  spin?: number;
  clouds?: boolean;
  cloudSpin?: number;
  atmosphere?: string;
}> = ({ radius, palette, seed = 7, scale = 1, spin = 0, clouds, cloudSpin = 0, atmosphere }) => {
  const data = useMemo(() => buildVoxelPlanet(radius, palette, seed), [radius, palette, seed]);
  const cloudData = useMemo(() => (clouds ? buildVoxelClouds(radius + 3, seed + 1) : null), [clouds, radius, seed]);
  return (
    <group scale={scale}>
      <group rotation={[0.41, spin, 0]}>
        <VoxelInstances data={data} />
      </group>
      {cloudData && (
        <group rotation={[0.41, cloudSpin, 0.05]}>
          <VoxelInstances data={cloudData} roughness={1} transparent opacity={0.72} />
        </group>
      )}
      {atmosphere && <Atmosphere radius={radius + 6.5} color={atmosphere} />}
    </group>
  );
};

// ---------- Atmosphere rim glow ----------
// (the clamp: with multisampling, silhouette pixels extrapolate the varyings, |dot| can pass 1, and pow of a negative
// base gave NaN/Inf that the bloom spread into a one-frame cyan flash)
export const Atmosphere: React.FC<{ radius: number; color: string; power?: number; strength?: number }> = ({
  radius, color, power = 3.2, strength = 1.3,
}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uStrength: { value: strength } },
        vertexShader: `varying vec3 vN; varying vec3 vV;
          void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uColor; uniform float uPower; uniform float uStrength; varying vec3 vN; varying vec3 vV;
          void main(){ float f = pow(clamp(1.0 - abs(dot(vN, vV)), 0.0, 1.0), uPower); gl_FragColor = vec4(uColor * f * uStrength, f); }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
      }),
    [color, power, strength],
  );
  return (
    <mesh material={mat}>
      <sphereGeometry args={[radius, 96, 64]} />
    </mesh>
  );
};

// ---------- Starfield ----------
export const Starfield: React.FC<{ count?: number; radius?: number; time: number; seed?: number; brightness?: number }> = ({
  count = 9000, radius = 900, time, seed = 42, brightness = 1,
}) => {
  const { geo, mat } = useMemo(() => {
    const rnd = mulberry32(seed);
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const tint = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const band = new THREE.Vector3(0.3, 1, 0.2).normalize();
    for (let i = 0; i < count; i++) {
      let v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
      // 45% of stars cluster into a Milky Way band.
      if (i < count * 0.45) {
        v.addScaledVector(band, -v.dot(band) * (0.85 + rnd() * 0.15)).normalize();
      }
      pos.set([v.x * radius, v.y * radius, v.z * radius], i * 3);
      const r = rnd();
      size[i] = r > 0.995 ? 3.4 : r > 0.97 ? 2.8 : 1.2 + rnd() * 1.6;
      const t = rnd();
      const c = new THREE.Color(t < 0.15 ? '#9fc3ff' : t > 0.9 ? '#ffd2a1' : '#ffffff');
      tint.set([c.r, c.g, c.b], i * 3);
      phase[i] = rnd() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uBright: { value: brightness } },
      vertexShader: `attribute float aSize; attribute vec3 aTint; attribute float aPhase; uniform float uTime;
        varying vec3 vTint; varying float vTw;
        void main(){ vTint = aTint; vTw = 0.75 + 0.25*sin(uTime*2.0 + aPhase);
          vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = aSize; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uBright; varying vec3 vTint; varying float vTw;
        void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d); a = a*a;
          gl_FragColor = vec4(vTint*a*vTw*uBright*1.6, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    return { geo: g, mat: m };
  }, [count, radius, seed]);
  mat.uniforms.uTime.value = time; mat.uniforms.uBright.value = brightness;
  return <points geometry={geo} material={mat} frustumCulled={false} />;
};

// ---------- Black hole ----------
const diskVert = `varying vec2 vUv; varying vec3 vPos; void main(){ vUv = uv; vPos = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const diskFrag = `
uniform float uTime; uniform float uInner; uniform float uOuter; uniform float uBoost; uniform float uDoppler;
varying vec3 vPos;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  float r = length(vPos.xy);
  float t = clamp((r - uInner)/(uOuter - uInner), 0., 1.);
  float ang = atan(vPos.y, vPos.x);
  float swirl = ang + uTime * (1.6 / (0.35 + t*2.0)) + t*6.0;
  float streaks = noise(vec2(swirl*6.0, t*28.0)) * 0.6 + noise(vec2(swirl*17.0, t*60.0)) * 0.4;
  float edge = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.55, t);
  float heat = pow(1.0 - t, 2.2);
  vec3 col = mix(vec3(0.85,0.18,0.03), vec3(1.0,0.62,0.22), heat);
  col = mix(col, vec3(1.0,0.95,0.85), pow(heat, 3.0));
  float dop = 1.0 + uDoppler * cos(ang);
  float a = edge * (0.35 + streaks * 0.9) * dop;
  gl_FragColor = vec4(col * a * uBoost, a);
}`;

export const BlackHole: React.FC<{ time: number; scale?: number; tilt?: number; intensity?: number; lens?: boolean; lensStrength?: number; disk?: boolean }> = ({
  time, scale = 1, tilt = 1.35, intensity = 2.2, lens = true, lensStrength = 1.9, disk: showDisk = true,
}) => {
  const root = useRef<THREE.Group>(null);
  // With a lens pass active, the shadow, photon ring and the far side of the disk come from real lensing.
  const lensed = useRegisterLens(root, 1, { enabled: lens, strength: lensStrength });
  const mk = (inner: number, outer: number, boost: number, doppler: number) =>
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uInner: { value: inner }, uOuter: { value: outer }, uBoost: { value: boost }, uDoppler: { value: doppler } },
      vertexShader: diskVert, fragmentShader: diskFrag,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
  const disk = useMemo(() => mk(1.55, 5.2, intensity, 0.7), [intensity]);
  const halo = useMemo(() => mk(1.25, 2.6, intensity * 0.8, 0.25), [intensity]);
  disk.uniforms.uTime.value = time;
  halo.uniforms.uTime.value = time * 0.8;
  const camera = useThree((st) => st.camera);
  const bb = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    bb.current?.quaternion.copy(camera.quaternion);
  });
  return (
    <group scale={scale} ref={root}>
      <group ref={bb} visible={!lensed}>
      {/* Lensed image of the far side of the disk, wrapped over the shadow (always faces camera via parent billboard). */}
      <mesh material={halo} position={[0, 0, -0.05]} scale={[1, 0.92, 1]}>
        <ringGeometry args={[1.25, 2.6, 256, 8]} />
      </mesh>
      {/* Photon ring */}
      <mesh position={[0, 0, -0.02]}>
        <ringGeometry args={[1.02, 1.09, 256]} />
        <meshBasicMaterial color={[3.2, 2.4, 1.6]} toneMapped={false} transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      </group>
      {/* Event horizon shadow (drawn by the lens pass when lensing) */}
      <mesh visible={!lensed}>
        <sphereGeometry args={[1, 96, 64]} />
        <meshBasicMaterial color="#000000" />
      </mesh>
      {/* Accretion disk, nearly edge-on */}
      <mesh material={disk} rotation={[tilt, 0, 0.12]} visible={showDisk}>
        <ringGeometry args={[1.55, 5.2, 384, 24]} />
      </mesh>
    </group>
  );
};

// ---------- Sun ----------
export const Sun: React.FC<{ time: number; radius?: number }> = ({ time, radius = 6 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vP = position; vN = normalize(normalMatrix*normal);
          vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vP; varying vec3 vV;
          float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
          float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
          void main(){ vec3 p = normalize(vP)*3.0; float g = n3(p*2.0+uTime*0.2)*0.6 + n3(p*6.0-uTime*0.3)*0.4;
            float limb = pow(abs(dot(vN, vV)), 0.45);
            vec3 c = mix(vec3(1.0,0.45,0.08), vec3(1.0,0.92,0.6), g) * (0.6 + 0.9*limb);
            gl_FragColor = vec4(c*2.6, 1.0); }`,
        toneMapped: false,
      }),
    [],
  );
  mat.uniforms.uTime.value = time;
  return (
    <group>
      <mesh material={mat}>
        <sphereGeometry args={[radius, 96, 64]} />
      </mesh>
      <Atmosphere radius={radius * 1.35} color="#ffb347" power={1.6} strength={2.2} />
    </group>
  );
};

// ---------- Glowing orbit ring ----------
export const OrbitRing: React.FC<{ radius: number; color?: string; opacity?: number; thickness?: number }> = ({
  radius, color = '#7fd8ff', opacity = 1, thickness = 0.05,
}) => (
  <mesh rotation={[Math.PI / 2, 0, 0]}>
    <torusGeometry args={[radius, thickness, 8, 256]} />
    <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(2.2)} toneMapped={false} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
  </mesh>
);
