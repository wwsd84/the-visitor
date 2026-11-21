import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltf } from '../lib/assets';

export type Pose = Record<string, [number, number, number]>;

/** Blend between keyed poses over time (frame-accurate, eased). */
export const poseAt = (frame: number, keys: { f: number; pose: Pose }[]): Pose => {
  if (frame <= keys[0].f) return keys[0].pose;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (frame <= b.f) {
      let t = (frame - a.f) / (b.f - a.f);
      t = t * t * (3 - 2 * t);
      const out: Pose = {};
      new Set([...Object.keys(a.pose), ...Object.keys(b.pose)]).forEach((k) => {
        const p = a.pose[k] ?? [0, 0, 0], q = b.pose[k] ?? [0, 0, 0];
        out[k] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      });
      return out;
    }
  }
  return keys[keys.length - 1].pose;
};

const silhouetteMat = (rim: string) =>
  new THREE.ShaderMaterial({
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
      void main(){ float f = smoothstep(0.85, 1.0, 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0));
        gl_FragColor = vec4(uRim*f*0.2, 1.0); }`,
  });

/** A rigged model, scaled to a real height, posed by relative joint rotations (radians). */
export const RiggedFigure: React.FC<{
  file: string; height: number; pose: Pose; position?: [number, number, number]; rotationY?: number;
  silhouette?: boolean; rim?: string;
}> = ({ file, height, pose, position = [0, 0, 0], rotationY = 0, silhouette = true, rim = '#9fb8ff' }) => {
  const src = gltf(file);
  const { root, bones, rest } = useMemo(() => {
    const m = SkeletonUtils.clone(src.scene) as THREE.Object3D;
    const mat = silhouette ? silhouetteMat(rim) : null;
    const bones = new Map<string, THREE.Object3D>();
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        if (mat) mesh.material = mat;
        mesh.frustumCulled = false;
      }
      if ((o as THREE.Bone).isBone) bones.set(o.name.replace(/_\d+$/, ''), o);
    });
    const rest = new Map<string, THREE.Quaternion>();
    bones.forEach((b, k) => rest.set(k, b.quaternion.clone()));
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3());
    m.position.set(-(box.min.x + size.x / 2), -box.min.y, -(box.min.z + size.z / 2));
    const inner = new THREE.Group();
    inner.add(m);
    inner.scale.setScalar(height / size.y);
    const root = new THREE.Group();
    root.add(inner);
    return { root, bones, rest };
  }, [src, height, silhouette, rim]);
  useLayoutEffect(() => {
    bones.forEach((b, k) => {
      b.quaternion.copy(rest.get(k)!);
      const r = pose[k];
      if (r) b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'XYZ')));
    });
  });
  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
};
