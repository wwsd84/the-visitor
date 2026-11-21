import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from './scenes/Stage';
import { Kid } from './scenes/Backyard';

// Turnaround sheet for checking the character: front, three-quarter, side, back.
const View: React.FC<{ a: number }> = ({ a }) => (
  <div style={{ position: 'relative', width: 480, height: 1080, overflow: 'hidden' }}>
    <div style={{ position: 'absolute', left: -720, top: 0, width: 1920, height: 1080 }}>
      <Stage cam={{ pos: [Math.sin(a) * 2.4, 1.0, Math.cos(a) * 2.4], target: [0, 0.78, 0], fov: 32 }} bloom={0.3} background="#20242c">
        <hemisphereLight args={['#cfd8ff', '#3a3326', 0.9]} />
        <directionalLight position={[2, 4, 3]} intensity={1.6} />
        <Kid time={0} lookUp={0} />
      </Stage>
    </div>
  </div>
);

export const KidTest: React.FC = () => (
  <AbsoluteFill style={{ flexDirection: 'row', backgroundColor: '#20242c' }}>
    {[0, 0.7, Math.PI / 2, Math.PI].map((a) => <View key={a} a={a} />)}
  </AbsoluteFill>
);
