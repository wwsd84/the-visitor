import React, { useLayoutEffect } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration } from '@react-three/postprocessing';
import { useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { LensPass, LensProvider, LensUpdater, useLensMemo } from './Lensing';

export type Cam = { pos: [number, number, number]; target: [number, number, number]; fov?: number; roll?: number };

const CameraRig: React.FC<Cam> = ({ pos, target, fov = 40, roll = 0 }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...pos);
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(...target);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
};

/** One 3D shot: camera + cinematic post-processing. */
export const Stage: React.FC<{ cam: Cam; bloom?: number; bloomThreshold?: number; children: React.ReactNode; background?: string; far?: number }> = ({
  cam, bloom = 1.1, bloomThreshold = 0.55, children, background = '#020308', far = 5000,
}) => {
  const { width, height } = useVideoConfig();
  const lens = useLensMemo();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{ backgroundColor: background }}
      shadows
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}
      camera={{ fov: cam.fov ?? 40, near: 0.1, far, position: cam.pos }}
    >
      <color attach="background" args={[background]} />
      <CameraRig {...cam} />
      <LensProvider store={lens}>{children}</LensProvider>
      <LensUpdater store={lens} />
      <EffectComposer multisampling={4}>
        <LensPass store={lens} />
        <Bloom intensity={bloom} luminanceThreshold={bloomThreshold} luminanceSmoothing={0.25} mipmapBlur radius={0.75} />
        <ChromaticAberration offset={new THREE.Vector2(0.0009, 0.0006)} radialModulation modulationOffset={0.35} />
        <Noise opacity={0.035} />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
    </ThreeCanvas>
  );
};
