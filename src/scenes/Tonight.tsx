import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from './Stage';
import { PhotoWorld } from './Stargaze';
import { BlackHole, Starfield } from './parts';
import { keys } from '../lib/ease';

/** Point of view, standing in a real night landscape, tilting up to the sky. */
export const LookUp: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const tilt = keys(f, [0, dur], [1.9, 5.2]);
  const pan = keys(f, [0, dur], [0.52, 0.66]);
  // Gentle handheld sway
  const sway = Math.sin(f * 0.05) * 0.02 + Math.sin(f * 0.13) * 0.008;
  return (
    <Stage cam={{ pos: [0, 1.6, 0], target: [Math.sin(sway) * 10, tilt, -10], fov: 50, roll: sway * 0.4 }} bloom={0.25} bloomThreshold={6}>
      <PhotoWorld name="satara_night_4k.hdr" exposure={0.5} rotation={pan} />
      <group position={[-9, 22, -45]}>
        <BlackHole time={f / 30} scale={0.4} intensity={0.45} />
      </group>
    </Stage>
  );
};

/** Through the telescope eyepiece: the star that moves. */
export const Eyepiece: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = f / 30;
  // Focus pull at the start, then the black hole drifts across the field.
  const blur = interpolate(f, [0, 40], [14, 0], { extrapolateRight: 'clamp' });
  const x = keys(f, [0, dur], [-2.2, 1.4]);
  const jitter = Math.sin(f * 0.9) * 0.004 + Math.sin(f * 1.7) * 0.002;
  const D = Math.min(width, height) * 0.86;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill
        style={{
          filter: `blur(${blur}px)`,
          WebkitMaskImage: `radial-gradient(circle ${D / 2}px at 50% 50%, #000 92%, transparent 100%)`,
          maskImage: `radial-gradient(circle ${D / 2}px at 50% 50%, #000 92%, transparent 100%)`,
        }}
      >
        <Stage cam={{ pos: [jitter * 30, jitter * 20, 30], target: [0, 0, 0], fov: 9 }} bloom={0.9} bloomThreshold={0.4}>
          <Starfield time={t} count={14000} brightness={1.3} />
          <group position={[x, 0.2, 0]}>
            <BlackHole time={t} scale={0.32} intensity={0.8} />
          </group>
        </Stage>
      </AbsoluteFill>
      {/* Eyepiece edge: soft dark ring and a faint lens glint */}
      <div
        style={{
          position: 'absolute', left: '50%', top: '50%', width: D, height: D, transform: 'translate(-50%,-50%)', borderRadius: '50%',
          boxShadow: 'inset 0 0 120px 40px rgba(0,0,0,0.95), inset 0 0 6px 2px rgba(120,150,200,0.18)',
        }}
      />
    </AbsoluteFill>
  );
};

export const SceneTonight: React.FC = () => (
  <>
    <AbsoluteFill>
      <SceneCut from={0} dur={150}>
        <LookUp dur={150} />
      </SceneCut>
      <SceneCut from={150} dur={150}>
        <Eyepiece dur={150} />
      </SceneCut>
    </AbsoluteFill>
  </>
);

import { Sequence } from 'remotion';
const SceneCut: React.FC<{ from: number; dur: number; children: React.ReactNode }> = ({ from, dur, children }) => (
  <Sequence from={from} durationInFrames={dur}>{children}</Sequence>
);
