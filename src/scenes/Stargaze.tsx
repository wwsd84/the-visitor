import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltf, tex } from '../lib/assets';

/** Real 360° night photo as backdrop and light, projected onto a ground plane. */
export const PhotoWorld: React.FC<{ name: string; height?: number; radius?: number; exposure?: number; rotation?: number }> = ({
  name, height = 1.6, radius = 60, exposure = 1, rotation = 0,
}) => {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const env = tex(name);
  const sky = useMemo(() => {
    const s = new GroundedSkybox(env, height, radius, 128);
    s.position.y = height - 0.01;
    return s;
  }, [env, height, radius]);
  useLayoutEffect(() => {
    scene.environment = env;
    scene.environmentRotation.set(0, rotation, 0);
    scene.environmentIntensity = 1;
    gl.toneMappingExposure = exposure;
    return () => {
      scene.environment = null;
      gl.toneMappingExposure = 1;
    };
  }, [scene, gl, env, exposure, rotation]);
  return <primitive object={sky} rotation={[0, rotation, 0]} />;
};

export type Pose = Partial<Record<string, [number, number, number]>>;

// Relative rotations (radians) applied on top of the T-pose.
export const STARGAZE_POSE: Pose = {
  'mixamorig:LeftArm': [0, 0, -1.15],
  'mixamorig:RightArm': [0.25, 0.6, 0.75],
  'mixamorig:RightForeArm': [0, 1.2, 0],
  'mixamorig:LeftForeArm': [0, -0.15, 0],
  'mixamorig:Head': [-0.45, 0, 0],
  'mixamorig:Neck': [-0.2, 0, 0],
  'mixamorig:Spine2': [-0.06, 0, 0],
};

export const Person: React.FC<{ pose?: Pose; scale?: number; tint?: string }> = ({ pose = STARGAZE_POSE, scale = 1 }) => {
  const src = gltf('michelle.glb');
  const model = useMemo(() => {
    const m = SkeletonUtils.clone(src.scene) as THREE.Object3D;
    m.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.envMapIntensity = 1;
      }
    });
    // Apply the T-pose clip's first frame, then our relative rotations.
    const tpose = src.animations.find((a) => a.name === 'TPose');
    if (tpose) {
      const mixer = new THREE.AnimationMixer(m);
      mixer.clipAction(tpose).play();
      mixer.update(0);
      mixer.stopAllAction();
    }
    return m;
  }, [src]);
  useLayoutEffect(() => {
    model.traverse((o) => {
      const r = pose[o.name];
      if (r) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'XYZ'));
        o.quaternion.multiply(q);
      }
    });
    return () => {};
  }, [model, pose]);
  return <primitive object={model} scale={scale} />;
};

/** Any downloaded model, stood on the ground and scaled to a real-world height in metres. */
export const Model: React.FC<{ file: string; height: number; position?: [number, number, number]; rotationY?: number }> = ({
  file, height, position = [0, 0, 0], rotationY = 0,
}) => {
  const src = gltf(file);
  const obj = useMemo(() => {
    const m = SkeletonUtils.clone(src.scene) as THREE.Object3D;
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3());
    const s = height / size.y;
    const wrap = new THREE.Group();
    m.position.set(-(box.min.x + size.x / 2), -box.min.y, -(box.min.z + size.z / 2));
    const inner = new THREE.Group();
    inner.add(m);
    inner.scale.setScalar(s);
    wrap.add(inner);
    return wrap;
  }, [src, height]);
  return <primitive object={obj} position={position} rotation={[0, rotationY, 0]} />;
};

/** Soft dark blob on the ground so objects sit in the photo instead of floating. */
export const ContactShadow: React.FC<{ position?: [number, number, number]; size?: number; opacity?: number }> = ({
  position = [0, 0, 0], size = 1.2, opacity = 0.7,
}) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(0,0,0,1)');
    grd.addColorStop(0.5, 'rgba(0,0,0,0.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh position={[position[0], 0.005, position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
};
