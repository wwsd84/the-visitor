import React, { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { ShotClimax } from './Climax';
import { ShotScale2D } from './ScaleChart';
import { ShotAirburstCut } from './WindowLight';
import * as TL from './timeline';
import { ShotImpactGlobe } from './Globe';
import { ShotTargetPlot } from './Space3D';
import { ShotSurveyorIR } from './Archive';
import { ShotCredits } from './Diagrams';
import { usePHModel, fitBase } from '../lib/ph';

/** Round 29f previews: new shots rendered on their own while the delivery render still bundles the live film. */
export const DevClimax: React.FC = () => <ShotClimax dur={228} />;

/**
 * Round 29f, the scale chart's objects (the clipped-photo rocks scored 5.5: "low-poly silhouettes, blurry stretched
 * texture"): each is a Poly Haven photogrammetry scan (CC0), rendered once in side view under a low raking Sun from the
 * left, on a transparent background (FMT=png), then cut to its bounding box by scripts/v2_sprites.py.
 * Frame k renders SPRITES[k].
 */
export const SPRITES: { id: string; model: string; yaw: number; by: 'max' | 'height' }[] = [
  { id: 'rock60', model: 'moon_rock_02', yaw: 0.6, by: 'max' },
  { id: 'chel', model: 'moon_rock_05', yaw: 2.2, by: 'max' },
  { id: 'tc3', model: 'moon_rock_01', yaw: 0.3, by: 'max' },
  { id: 'cx1', model: 'moon_rock_04', yaw: 1.1, by: 'max' },
  { id: 'bx1', model: 'moon_rock_07', yaw: 2.9, by: 'max' },
  { id: 'car', model: 'covered_car', yaw: Math.PI / 2, by: 'height' },
];
const Cam: React.FC<{ h: number; w: number }> = ({ h, w }) => {
  const { camera } = useThree();
  React.useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera; const d = Math.max(h, w) * 6;
    c.fov = 12; c.position.set(0, h * 0.5 + d * Math.tan((4 * Math.PI) / 180), d); c.lookAt(0, h * 0.5, 0); c.near = d * 0.2; c.far = d * 3; c.updateProjectionMatrix();
  }, [camera, h, w]);
  return null;
};
const SpriteScene: React.FC<{ k: number }> = ({ k }) => {
  const s = SPRITES[k];
  const g = usePHModel(s.model);
  const obj = useMemo(() => (g ? fitBase(g, 1, s.by) : null), [g, s.by]);
  const size = useMemo(() => { if (!obj) return null; obj.rotation.y = s.yaw; obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj); return b.getSize(new THREE.Vector3()); }, [obj, s.yaw]);
  if (!obj || !size) return null;
  // the scans are dielectric (their ARM metalness otherwise reads as black mirror)
  obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const mt = m.material as THREE.MeshStandardMaterial; mt.metalness = 0; mt.metalnessMap = null; } });
  return (
    <ThreeCanvas width={1600} height={1600} gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: true }} style={{ background: 'transparent' }}>
      <Cam h={size.y} w={Math.max(size.x, size.z)} />
      <primitive object={obj} />
      {/* low Sun from the left and a little in front: one side lit hard, the right side and the base in shadow */}
      <directionalLight position={[-6, 3.2, 3.5]} intensity={3.2} color="#fff0dc" />
      <hemisphereLight args={['#8ea4c4', '#2a2622', 0.35]} />
      <directionalLight position={[5, 1, -4]} intensity={0.35} color="#9fb6d8" />
    </ThreeCanvas>
  );
};
export const DevSprites: React.FC = () => { const f = useCurrentFrame(); return <AbsoluteFill><SpriteScene k={Math.min(SPRITES.length - 1, f)} /></AbsoluteFill>; };

const durOf = (id: string) => TL.SHOTS.find((s) => s.id === id)!.dur;
export const DevScale: React.FC = () => <ShotScale2D dur={150} />;
export const DevSize60: React.FC = () => <ShotScale2D dur={durOf('size60')} big />;
export const DevGrid: React.FC = () => <ShotAirburstCut dur={durOf('airburst')} />;
export const DevGlobes: React.FC = () => { const f = useCurrentFrame(); return f < 300 ? <ShotImpactGlobe dur={durOf('impactMap')} /> : <Sequence from={300}><ShotTargetPlot dur={durOf('probability')} /></Sequence>; };
export const DevMisc: React.FC = () => { const f = useCurrentFrame(); return f < 420 ? <ShotSurveyorIR dur={420} heat={206} glare={272} /> : <Sequence from={420}><ShotCredits dur={600} /></Sequence>; };
