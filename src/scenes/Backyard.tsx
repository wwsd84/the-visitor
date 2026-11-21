import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '../lib/random';

// ---------- Materials ----------
const skin = new THREE.MeshPhysicalMaterial({ color: '#e9b48f', roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ffb08a') });
const hair = new THREE.MeshPhysicalMaterial({ color: '#d9a640', roughness: 0.45, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ffe2a0') });
const shirt = new THREE.MeshPhysicalMaterial({ color: '#2f5fc4', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#9ab8ff') });
const jeans = new THREE.MeshPhysicalMaterial({ color: '#2b3346', roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color('#6f7da3') });
const shoe = new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.6 });
const sole = new THREE.MeshStandardMaterial({ color: '#33302c', roughness: 0.8 });
const eyeWhite = new THREE.MeshPhysicalMaterial({ color: '#f6f3ee', roughness: 0.15, clearcoat: 1 });
const iris = new THREE.MeshPhysicalMaterial({ color: '#3a2a1c', roughness: 0.1, clearcoat: 1 });
const white = new THREE.MeshPhysicalMaterial({ color: '#f1f2f4', roughness: 0.3, metalness: 0.1, clearcoat: 0.8 });
const dark = new THREE.MeshStandardMaterial({ color: '#1c1f26', roughness: 0.45, metalness: 0.4 });
const siding = new THREE.MeshStandardMaterial({ color: '#d9cfbd', roughness: 0.85 });
const trim = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.6 });
const roof = new THREE.MeshStandardMaterial({ color: '#5e3328', roughness: 0.8 });
const door = new THREE.MeshStandardMaterial({ color: '#4a2f22', roughness: 0.7 });
const bark = new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 0.95 });
const leaves = new THREE.MeshStandardMaterial({ color: '#2d5a2c', roughness: 0.9 });
const leaves2 = new THREE.MeshStandardMaterial({ color: '#365f2a', roughness: 0.9 });
const paint = new THREE.MeshStandardMaterial({ color: '#ece8de', roughness: 0.7 });

const rbox = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 4, r);

const HAIR_CLUMPS = (() => {
  const out: { p: [number, number, number]; q: THREE.Quaternion; s: [number, number, number] }[] = [];
  const face = new THREE.Vector3(0, -0.25, 1).normalize();
  const rnd = mulberry32(17);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 70; i++) {
    // Fibonacci points over the upper head
    const y = 1 - (i / 69) * 1.45;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
    const fd = d.dot(face);
    if (fd > 0.3 && d.y < 0.7) continue; // keep the face clear
    if (d.y < 0.05 && d.z > 0.05) continue; // nothing over the cheeks
    const q = new THREE.Quaternion().setFromUnitVectors(up, d);
    const sz = 0.055 + rnd() * 0.02;
    out.push({ p: [d.x * 0.158, d.y * 0.165 + 0.008, d.z * 0.158], q, s: [sz, sz * 0.45, sz * 1.25] });
  }
  // A side-swept fringe
  for (let k = 0; k < 3; k++) {
    const d = new THREE.Vector3(-0.3 + k * 0.3, 0.86 - k * 0.05, 0.5).normalize();
    out.push({ p: [d.x * 0.162, d.y * 0.168, d.z * 0.162], q: new THREE.Quaternion().setFromUnitVectors(up, d), s: [0.07, 0.026, 0.045] });
  }
  return out;
})();

// ---------- The kid ----------
// About 1.35 units tall. Stylised, but smooth and properly proportioned.
export const Kid: React.FC<{ lookUp?: number; time: number }> = ({ lookUp = 0.5, time }) => {
  const breathe = Math.sin(time * 1.6) * 0.006;
  const blink = (time % 4.3) > 4.18 ? 0.15 : 1;
  return (
    <group>
      {/* Legs and shoes */}
      {[-0.09, 0.09].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={jeans} position={[0, 0.33, 0]} castShadow>
            <capsuleGeometry args={[0.065, 0.42, 8, 24]} />
          </mesh>
          <mesh material={shoe} position={[0, 0.05, 0.04]} castShadow geometry={rbox(0.13, 0.09, 0.24, 0.04)} />
          <mesh material={sole} position={[0, 0.008, 0.04]} geometry={rbox(0.135, 0.02, 0.245, 0.008)} />
        </group>
      ))}
      {/* Torso */}
      <group position={[0, 0.78 + breathe, 0]}>
        <mesh material={shirt} castShadow scale={[1, 1, 0.75]}>
          <capsuleGeometry args={[0.14, 0.22, 10, 32]} />
        </mesh>
        {/* Shoulders, hips and arms with a natural elbow bend */}
        {[-1, 1].map((sd) => (
          <mesh key={sd} material={shirt} position={[sd * 0.135, 0.12, 0]}>
            <sphereGeometry args={[0.062, 24, 16]} />
          </mesh>
        ))}
        <mesh material={jeans} position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.8]}>
          <capsuleGeometry args={[0.085, 0.1, 8, 20]} />
        </mesh>
        {[
          { sd: -1, up: [0.08, 0, 0.1], fore: [-0.25, 0, 0] },
          { sd: 1, up: [-0.55, 0, -0.18], fore: [-0.9, 0, 0] },
        ].map(({ sd, up, fore }) => (
          <group key={sd} position={[sd * 0.15, 0.12, 0]} rotation={up as [number, number, number]}>
            <mesh material={shirt} position={[0, -0.12, 0]} castShadow>
              <capsuleGeometry args={[0.05, 0.16, 8, 20]} />
            </mesh>
            <group position={[0, -0.24, 0]} rotation={fore as [number, number, number]}>
              <mesh material={shirt}>
                <sphereGeometry args={[0.05, 20, 14]} />
              </mesh>
              <mesh material={shirt} position={[0, -0.09, 0]} castShadow>
                <capsuleGeometry args={[0.046, 0.1, 8, 20]} />
              </mesh>
              <mesh material={skin} position={[0, -0.2, 0]} scale={[0.8, 1.05, 0.55]}>
                <sphereGeometry args={[0.048, 24, 16]} />
              </mesh>
              <mesh material={skin} position={[sd * -0.03, -0.185, 0.02]} rotation={[0, 0, sd * 0.5]}>
                <capsuleGeometry args={[0.012, 0.025, 6, 10]} />
              </mesh>
            </group>
          </group>
        ))}
        {/* Neck and head */}
        <mesh material={skin} position={[0, 0.26, 0]}>
          <cylinderGeometry args={[0.045, 0.05, 0.08, 20]} />
        </mesh>
        <group position={[0, 0.44, 0]} rotation={[-lookUp, 0.15, 0]}>
          <mesh material={skin} castShadow scale={[1, 1.06, 1]}>
            <sphereGeometry args={[0.165, 48, 32]} />
          </mesh>
          {/* Ears */}
          {[-1, 1].map((s) => (
            <mesh key={s} material={skin} position={[s * 0.163, -0.01, -0.01]} scale={[0.4, 1, 0.7]}>
              <sphereGeometry args={[0.045, 20, 14]} />
            </mesh>
          ))}
          {/* Nose */}
          <mesh material={skin} position={[0, -0.025, 0.162]} scale={[1, 0.9, 0.8]}>
            <sphereGeometry args={[0.025, 20, 14]} />
          </mesh>
          {/* Eyes */}
          {[-0.058, 0.058].map((x) => (
            <group key={x} position={[x, 0.025, 0.138]} scale={[1, blink, 1]}>
              <mesh material={eyeWhite} scale={[1, 1.15, 0.6]}>
                <sphereGeometry args={[0.03, 24, 16]} />
              </mesh>
              <mesh material={iris} position={[0, 0.004, 0.016]}>
                <sphereGeometry args={[0.018, 20, 14]} />
              </mesh>
            </group>
          ))}
          {/* Eyebrows */}
          {[-1, 1].map((sd) => (
            <mesh key={sd} material={hair} position={[sd * 0.06, 0.078, 0.15]} rotation={[0.25, sd * 0.25, Math.PI / 2 + sd * 0.12]}>
              <capsuleGeometry args={[0.008, 0.04, 6, 12]} />
            </mesh>
          ))}
          {/* Smile */}
          <mesh position={[0, -0.075, 0.148]} rotation={[0.15, 0, Math.PI + Math.PI * 0.2]}>
            <torusGeometry args={[0.028, 0.0055, 10, 24, Math.PI * 0.6]} />
            <meshStandardMaterial color="#7a3b33" roughness={0.6} />
          </mesh>
          {/* Hair: soft overlapping clumps over the scalp, leaving the face open */}
          {HAIR_CLUMPS.map((c, i) => (
            <mesh key={i} material={hair} position={c.p} quaternion={c.q} scale={c.s} castShadow>
              <sphereGeometry args={[1, 24, 16]} />
            </mesh>
          ))}
          <mesh material={hair} castShadow position={[0, 0.19, -0.08]}>
            <sphereGeometry args={[0.07, 32, 20]} />
          </mesh>
          <mesh material={hair} position={[0, 0.155, -0.065]} scale={[1.2, 0.5, 1.2]}>
            <sphereGeometry args={[0.05, 24, 16]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// ---------- Telescope ----------
export const Telescope: React.FC = () => (
  <group>
    <group position={[0, 0.95, 0]} rotation={[-0.75, 0, 0]}>
      <mesh material={white} castShadow>
        <cylinderGeometry args={[0.075, 0.065, 0.95, 40]} />
      </mesh>
      <mesh material={dark} position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.085, 0.085, 0.08, 40]} />
      </mesh>
      <mesh material={dark} position={[0, -0.47, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.12, 20]} />
      </mesh>
    </group>
    {[0, 2.1, 4.2].map((a) => (
      <mesh key={a} material={dark} castShadow position={[Math.cos(a) * 0.16, 0.45, Math.sin(a) * 0.16]} rotation={[Math.sin(a) * 0.33, 0, -Math.cos(a) * 0.33]}>
        <cylinderGeometry args={[0.012, 0.014, 0.98, 10]} />
      </mesh>
    ))}
  </group>
);

// ---------- Ground ----------
// A small generated grass texture, tiled, on a standard lit material.
const grassMat = () => {
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const r = mulberry32(11);
  g.fillStyle = '#223d16';
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 9000; i++) {
    const x = r() * N, y = r() * N, l = 2 + r() * 5;
    const t = r();
    g.strokeStyle = t > 0.66 ? '#3a5e22' : t > 0.33 ? '#2c4c1b' : '#1b3211';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 2, y - l);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
};

// ---------- House, fence, tree ----------
const House: React.FC = () => (
  <group position={[3.6, 0, -3.2]} rotation={[0, -0.35, 0]}>
    <mesh material={siding} position={[0, 1.2, 0]} castShadow receiveShadow geometry={rbox(3.2, 2.4, 2.6, 0.03)} />
    {/* Clapboard lines */}
    {Array.from({ length: 11 }).map((_, i) => (
      <mesh key={i} material={trim} position={[0, 0.2 + i * 0.21, 1.305]}>
        <boxGeometry args={[3.2, 0.012, 0.01]} />
      </mesh>
    ))}
    {/* Roof */}
    {[-1, 1].map((s) => (
      <mesh key={s} material={roof} position={[0, 2.85, s * 0.74]} rotation={[s * 0.72, 0, 0]} castShadow geometry={rbox(3.5, 0.1, 2.05, 0.03)} />
    ))}
    <mesh material={siding} position={[-1.59, 2.4, 0]} rotation={[0, Math.PI / 2, 0]}>
      <extrudeGeometry
        args={[
          new THREE.Shape([new THREE.Vector2(-1.3, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(0, 1.1)]),
          { depth: 3.18, bevelEnabled: false },
        ]}
      />
    </mesh>
    {/* Warm windows with frames */}
    {[-0.8, 0.8].map((x) => (
      <group key={x} position={[x, 1.35, 1.31]}>
        <mesh material={trim} geometry={rbox(0.82, 0.82, 0.06, 0.02)} />
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[0.66, 0.66]} />
          <meshBasicMaterial color={[1.5, 1.0, 0.5]} toneMapped={false} />
        </mesh>
        <mesh material={trim} position={[0, 0, 0.04]}>
          <boxGeometry args={[0.04, 0.66, 0.01]} />
        </mesh>
        <mesh material={trim} position={[0, 0, 0.04]}>
          <boxGeometry args={[0.66, 0.04, 0.01]} />
        </mesh>
      </group>
    ))}
    <mesh material={door} position={[1.62, 0.95, 0.3]} geometry={rbox(0.05, 1.9, 0.85, 0.02)} />
  </group>
);

const Fence: React.FC = () => {
  const posts = useMemo(() => Array.from({ length: 34 }, (_, i) => -8 + i * 0.36), []);
  return (
    <group position={[0, 0, -5]}>
      {posts.map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={paint} position={[0, 0.5, 0]} castShadow receiveShadow geometry={rbox(0.12, 1.0, 0.04, 0.015)} />
          <mesh material={paint} position={[0, 1.03, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.35]}>
            <coneGeometry args={[0.085, 0.12, 4]} />
          </mesh>
        </group>
      ))}
      {[0.3, 0.75].map((y) => (
        <mesh key={y} material={paint} position={[-2, y, -0.04]} castShadow>
          <boxGeometry args={[12.4, 0.08, 0.035]} />
        </mesh>
      ))}
    </group>
  );
};

const Tree: React.FC = () => {
  const blobs = useMemo(() => {
    const r = mulberry32(3);
    return Array.from({ length: 16 }, () => ({
      p: [(r() - 0.5) * 2.2, 3.1 + (r() - 0.5) * 1.6, (r() - 0.5) * 2.2] as [number, number, number],
      s: 0.7 + r() * 0.6,
      alt: r() > 0.5,
    }));
  }, []);
  return (
    <group position={[-4.6, 0, -3.6]}>
      <mesh material={bark} position={[0, 1.3, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.22, 2.6, 16]} />
      </mesh>
      {blobs.map((b, i) => (
        <mesh key={i} material={b.alt ? leaves : leaves2} position={b.p} scale={b.s} castShadow>
          <icosahedronGeometry args={[0.75, 3]} />
        </mesh>
      ))}
    </group>
  );
};

export const Backyard: React.FC<{ time: number; frame: number }> = ({ time }) => {
  const ground = useMemo(grassMat, []);
  return (
    <group>
      <hemisphereLight args={['#5b74c9', '#0b0e12', 0.45]} />
      <ambientLight intensity={0.05} />
      <directionalLight
        position={[-6, 9, 5]}
        intensity={0.7}
        color="#a9bcff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0005}
        shadow-radius={4}
      />
      {/* Warm spill from the windows onto the lawn and the kid */}
      <pointLight position={[1.6, 1.3, 0.2]} intensity={2.4} distance={7} decay={2} color="#ffb562" />
      {/* Soft cool rim light from behind */}
      <pointLight position={[-1.5, 2.2, -2.5]} intensity={2.2} distance={6} decay={2} color="#8fb0ff" />
      <mesh material={ground} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
      </mesh>
      <House />
      <Fence />
      <Tree />
      <group position={[0, 0, 0]} rotation={[0, -0.3, 0]}>
        <Kid time={time} lookUp={0.35} />
        <group position={[0.34, 0, 0.36]} scale={0.72}>
          <Telescope />
        </group>
      </group>
      {/* The Moon low in the sky */}
      <mesh position={[-14, 9, -40]}>
        <sphereGeometry args={[1.1, 48, 32]} />
        <meshBasicMaterial color={[1.25, 1.22, 1.15]} toneMapped={false} />
      </mesh>
    </group>
  );
};
