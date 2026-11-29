import { SpaceDust } from '../full/Extras';
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from './Stage';
import { BlackHole, OrbitRing, Starfield, Sun, VoxelPlanet } from './parts';
import { Backyard } from './Backyard';
import { PhotoEarth, PhotoMoon } from './photoPlanets';
import { RockPlanet } from './planets';
import { keys } from '../lib/ease';

const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { f, t: f / fps };
};

/** 1. Hook: something dark crosses the stars. */
export const SceneHook: React.FC = () => {
  const { f, t } = useT();
  const z = keys(f, [0, 240], [120, 70]);
  const bhX = keys(f, [0, 240], [-14, -2]);
  return (
    <Stage cam={{ pos: [0, 2, z], target: [0, 0, 0], fov: 35, roll: keys(f, [0, 240], [0.04, -0.02]) }} bloom={1.3}>
      <Starfield time={t} />
      <group position={[bhX, 3, -60]}>
        <BlackHole time={t} scale={2.4} intensity={keys(f, [0, 90, 240], [0, 0.35, 1.2])} />
      </group>
    </Stage>
  );
};

/** 2. Reveal: the black hole up close. */
export const SceneReveal: React.FC = () => {
  const { f, t } = useT();
  const a = keys(f, [0, 420], [-0.5, 0.35]);
  const d = keys(f, [0, 160, 420], [30, 17, 14]);
  const y = keys(f, [0, 420], [3.5, 1.4]);
  return (
    <Stage cam={{ pos: [Math.sin(a) * d, y, Math.cos(a) * d], target: [0, 0.2, 0], fov: 38 }} bloom={1.5}>
      <Starfield time={t} />
      <SpaceDust t={t} />
      <BlackHole time={t * 1.4} scale={1.6} />
    </Stage>
  );
};

/** 3. The solar system, and the path it will take. */
export const SceneSystem: React.FC = () => {
  const { f, t } = useT();
  const camA = keys(f, [0, 420], [0.2, -0.25]);
  const camD = keys(f, [0, 420], [150, 118]);
  const orbits = [16, 24, 33, 44, 66, 88];
  const speeds = [1.6, 1.2, 1.0, 0.8, 0.45, 0.32];
  const appear = (i: number) => keys(f, [10 + i * 8, 40 + i * 8], [0, 1]);
  const pathP = keys(f, [150, 420], [0, 1]);
  const bhPos: [number, number, number] = [keys(f, [0, 420], [-150, -60]), 0, keys(f, [0, 420], [-120, -50])];
  return (
    <Stage cam={{ pos: [Math.sin(camA) * camD, 62, Math.cos(camA) * camD], target: [0, -6, 0], fov: 38 }} bloom={1.3}>
      <Starfield time={t} brightness={0.6} />
      <pointLight position={[0, 0, 0]} intensity={9000} decay={2} color="#fff1d6" />
      <ambientLight intensity={0.04} />
      <Sun time={t} radius={7} />
      {orbits.map((r, i) => {
        const ang = t * 0.25 * speeds[i] + i * 1.7;
        return (
          <group key={r}>
            <OrbitRing radius={r} opacity={appear(i) * 0.55} thickness={0.07} />
            <group position={[Math.cos(ang) * r, 0, Math.sin(ang) * r]} scale={appear(i)}>
              {i === 2 ? (
                <PhotoEarth radius={2.2} spin={t * 0.4} sunDir={[-Math.cos(ang), 0, -Math.sin(ang)]} tilt={0.41} />
              ) : (
                <RockPlanet
                  radius={i === 4 ? 4.2 : i === 5 ? 2.6 : i === 3 ? 1.6 : 1.3}
                  spin={t * 0.3}
                  sunDir={[-Math.cos(ang), 0.1, -Math.sin(ang)]}
                  a={['#5d5a57', '#8a6b4a', '', '#7a3420', '#9a7650', '#5b8fae'][i]}
                  b={['#a9a49e', '#d8b98a', '', '#d0704a', '#e8cfa0', '#b9e0ee'][i]}
                />
              )}
            </group>
          </group>
        );
      })}
      {/* Projected path: a dotted line of light that draws itself */}
      {Array.from({ length: 60 }).map((_, i) => {
        const p = i / 59;
        if (p > pathP) return null;
        const x = -150 + p * 300, zz = -120 + p * 200 - Math.sin(p * Math.PI) * 50;
        return (
          <mesh key={i} position={[x, 0, zz]}>
            <sphereGeometry args={[0.35, 8, 8]} />
            <meshBasicMaterial color={[3, 1.2, 0.6]} toneMapped={false} />
          </mesh>
        );
      })}
      <group position={bhPos}>
        <BlackHole time={t} scale={3} />
      </group>
    </Stage>
  );
};

/** 4. Earth and the Moon, feeling the pull. */
export const SceneEarth: React.FC = () => {
  const { f, t } = useT();
  const camX = keys(f, [0, 420], [-55, -25]);
  const camZ = keys(f, [0, 420], [205, 180]);
  const moonA = 0.3 + t * 0.01 + keys(f, [200, 420], [0, 0.25]);
  const moonD = keys(f, [200, 420], [95, 112]);
  const tug = keys(f, [190, 260], [0, 1]);
  return (
    <Stage cam={{ pos: [camX, 22, camZ], target: [38, 6, 0], fov: 34 }} bloom={1.0}>
      <Starfield time={t} brightness={0.8} />
      <PhotoEarth radius={36} spin={t * 0.02 + 3.6} sunDir={[1, 0.2, 0.45]} />
      <group position={[Math.cos(moonA) * moonD, 12, -Math.sin(moonA) * moonD]}>
        <PhotoMoon radius={9.8} spin={4.2} sunDir={[1, 0.2, 0.45]} />
      </group>
      {/* Tidal tug: a glowing thread between Earth and Moon */}
      {Array.from({ length: 40 }).map((_, i) => {
        const p = i / 39;
        if (p > tug) return null;
        const mx = Math.cos(moonA) * moonD, mz = -Math.sin(moonA) * moonD;
        const wob = Math.sin(p * Math.PI) * 10 * Math.sin(t * 2);
        return (
          <mesh key={i} position={[mx * (0.42 + p * 0.5), 6 + p * 6 + wob * 0.3, mz * (0.42 + p * 0.5) + wob]}>
            <sphereGeometry args={[0.55, 8, 8]} />
            <meshBasicMaterial color={[0.8, 2.4, 3.2]} toneMapped={false} />
          </mesh>
        );
      })}
    </Stage>
  );
};

/** 5. Backyard: for now, it's only a smudge. */
export const SceneBackyard: React.FC = () => {
  const { f, t } = useT();
  return (
    <Stage
      cam={{ pos: [keys(f, [0, 300], [-1.9, -1.5]), keys(f, [0, 300], [1.05, 0.95]), keys(f, [0, 300], [2.9, 2.3])], target: [0.25, 1.0, -0.4], fov: 36 }}
      bloom={1.2}
      background="#03050d"
    >
      <Starfield time={t} brightness={0.9} />
      <Backyard time={t} frame={f} />
      <group position={[9.5, 7.5, -25.5]}>
        <BlackHole time={t} scale={0.55} intensity={0.9} />
      </group>
    </Stage>
  );
};
