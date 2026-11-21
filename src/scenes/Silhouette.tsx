import React, { useMemo } from 'react';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltf } from '../lib/assets';
import { mulberry32 } from '../lib/random';

const BLACK = new THREE.MeshBasicMaterial({ color: '#03040a' });

/** Twilight sky dome: deep blue overhead, a warm glow at the horizon. */
export const TwilightSky: React.FC<{ glowDir?: number }> = ({ glowDir = 0 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uDir: { value: glowDir } },
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uDir; varying vec3 vD;
          void main(){
            float h = vD.y;
            vec3 top = vec3(0.004,0.008,0.03), mid = vec3(0.02,0.045,0.12), low = vec3(0.10,0.12,0.22);
            vec3 c = mix(low, mid, smoothstep(0.0, 0.25, h));
            c = mix(c, top, smoothstep(0.25, 0.9, h));
            float az = atan(vD.x, -vD.z) - uDir;
            float glow = exp(-pow(az*1.1, 2.0)) * exp(-max(h,0.0)*9.0);
            c += vec3(0.55,0.25,0.10) * glow * 0.55;
            c = mix(vec3(0.0), c, smoothstep(-0.05, 0.0, h));
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [glowDir],
  );
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[800, 64, 32]} />
    </mesh>
  );
};

/** A model rendered as pure silhouette with a cool rim light around its edge. */
export const SilhouetteModel: React.FC<{ file: string; height: number; position?: [number, number, number]; rotationY?: number; rim?: string }> = ({
  file, height, position = [0, 0, 0], rotationY = 0, rim = '#9fb8ff',
}) => {
  const src = gltf(file);
  const obj = useMemo(() => {
    const rimMat = new THREE.ShaderMaterial({
      uniforms: { uRim: { value: new THREE.Color(rim) } },
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        varying vec3 vN; varying vec3 vV;
        void main(){
          #include <skinbase_vertex>
          #include <beginnormal_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 mv = modelViewMatrix*vec4(transformed,1.);
          vN = normalize(normalMatrix*objectNormal); vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uRim; varying vec3 vN; varying vec3 vV;
        void main(){ float f = smoothstep(0.82, 1.0, 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0));
          gl_FragColor = vec4(vec3(0.004,0.005,0.01) + uRim*f*0.22, 1.0); }`,
    });
    const m = SkeletonUtils.clone(src.scene) as THREE.Object3D;
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.material = rimMat;
        mesh.frustumCulled = false;
      }
    });
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3());
    m.position.set(-(box.min.x + size.x / 2), -box.min.y, -(box.min.z + size.z / 2));
    const inner = new THREE.Group();
    inner.add(m);
    inner.scale.setScalar(height / size.y);
    const wrap = new THREE.Group();
    wrap.add(inner);
    return wrap;
  }, [src, height, rim]);
  return <primitive object={obj} position={position} rotation={[0, rotationY, 0]} />;
};

/** Rolling ground, distant hills, houses with warm windows and trees, all as dark shapes. */
export const NightLandscape: React.FC = () => {
  const { trees, houses } = useMemo(() => {
    const r = mulberry32(4);
    const trees = Array.from({ length: 26 }, () => {
      const a = (r() - 0.5) * 2.4, d = 30 + r() * 60;
      return { x: Math.sin(a) * d, z: -Math.cos(a) * d, h: 5 + r() * 7, w: 2.5 + r() * 3, blobs: 5 + Math.floor(r() * 5), seed: r() };
    });
    const houses = [
      { x: -16, z: -34, w: 9, h: 5, d: 7, rot: 0.25 },
      { x: 13, z: -42, w: 11, h: 6, d: 8, rot: -0.2 },
      { x: 34, z: -60, w: 8, h: 4.5, d: 6, rot: -0.5 },
      { x: -40, z: -58, w: 10, h: 5, d: 7, rot: 0.5 },
    ];
    return { trees, houses };
  }, []);
  return (
    <group>
      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={BLACK}>
        <circleGeometry args={[700, 64]} />
      </mesh>
      {/* Distant hills */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} material={BLACK} position={[(i - 4) * 90, -30, -420]} scale={[1.6, 0.55 + (i % 3) * 0.12, 1]}>
          <sphereGeometry args={[70, 32, 16]} />
        </mesh>
      ))}
      {/* Houses */}
      {houses.map((h, i) => (
        <group key={i} position={[h.x, 0, h.z]} rotation={[0, h.rot, 0]}>
          <mesh material={BLACK} position={[0, h.h / 2, 0]}>
            <boxGeometry args={[h.w, h.h, h.d]} />
          </mesh>
          {/* Pitched roof: a triangular prism sitting on the walls */}
          <mesh material={BLACK} position={[0, h.h + h.w * 0.19, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[h.w * 0.6, h.d * 1.04, h.w * 0.44]}>
            <cylinderGeometry args={[1, 1, 1, 3]} />
          </mesh>
          <mesh material={BLACK} position={[h.w * 0.25, h.h + h.w * 0.45, 0]}>
            <boxGeometry args={[0.8, 2.2, 0.8]} />
          </mesh>
          {[-0.28, 0.28].map((fx) => (
            <mesh key={fx} position={[fx * h.w, h.h * 0.55, h.d / 2 + 0.02]}>
              <planeGeometry args={[1.1, 1.3]} />
              <meshBasicMaterial color={[2.2, 1.35, 0.55]} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Trees: trunk plus a cluster of crowns */}
      {trees.map((t, i) => {
        const r = mulberry32(Math.floor(t.seed * 1e6));
        return (
          <group key={i} position={[t.x, 0, t.z]}>
            <mesh material={BLACK} position={[0, t.h * 0.3, 0]}>
              <cylinderGeometry args={[0.15, 0.3, t.h * 0.6, 6]} />
            </mesh>
            {t.seed > 0.75 ? (
              // Conifer: stacked cones
              [0, 1, 2, 3].map((k) => (
                <mesh key={k} material={BLACK} position={[0, t.h * (0.35 + k * 0.17), 0]}>
                  <coneGeometry args={[t.w * (0.55 - k * 0.11), t.h * 0.32, 7]} />
                </mesh>
              ))
            ) : (
              // Broadleaf: many small irregular clumps, plus branch stubs
              <>
                {Array.from({ length: t.blobs * 4 }).map((_, k) => {
                  const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * t.w * 0.75;
                  const y = t.h * (0.5 + r() * 0.45);
                  return (
                    <mesh key={k} material={BLACK} position={[Math.cos(a) * rr, y, Math.sin(a) * rr]} rotation={[r() * 3, r() * 3, 0]} scale={(0.18 + r() * 0.3) * t.w}>
                      <dodecahedronGeometry args={[1, 0]} />
                    </mesh>
                  );
                })}
                {[0, 1, 2].map((k) => (
                  <mesh key={'b' + k} material={BLACK} position={[Math.cos(k * 2.1) * t.w * 0.25, t.h * 0.55, Math.sin(k * 2.1) * t.w * 0.25]} rotation={[Math.sin(k * 2.1) * 0.6, 0, -Math.cos(k * 2.1) * 0.6]}>
                    <cylinderGeometry args={[0.05, 0.1, t.h * 0.35, 5]} />
                  </mesh>
                ))}
              </>
            )}
          </group>
        );
      })}
    </group>
  );
};
