import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from './scenes/Stage';
import { MocapCharacter } from './scenes/Mocap';
import { useAssetsReady } from './lib/assets';

export const MocapTest: React.FC<{ clip?: string; side?: boolean; start?: number; overrides?: Record<string, [number, number, number]> }> = ({ clip = 'idle', side = false, start = 0, overrides }) => {
  const ok = useAssetsReady();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!ok) return null;
  return (
    <AbsoluteFill>
      <Stage cam={{ pos: side ? [2.6, 0.9, 0.0] : [0.0, 0.9, 2.6], target: [0, 0.8, 0], fov: 36 }} bloom={0.15} bloomThreshold={2} background="#0b1224">
        <hemisphereLight args={['#6f86c9', '#10131c', 0.8]} />
        <directionalLight position={[-3, 4, 2]} intensity={1.4} color="#a9c1ff" />
        <directionalLight position={[2.5, 1.5, -2.5]} intensity={2.0} color="#ffb36b" />
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[20, 20]} />
          <meshStandardMaterial color="#1a2030" roughness={1} />
        </mesh>
        <MocapCharacter file="sketchfab/toon_boy.glb" height={1.55} source={/\.(bvh|fbx)$/.test(clip) ? clip : 'xbot.glb'} clip={clip} time={f / fps + start} anchor={start} relaxHands={clip.endsWith('.bvh') ? 0.35 : 0} loop={clip.endsWith('Idle.fbx')} overrides={overrides} />
      </Stage>
    </AbsoluteFill>
  );
};
