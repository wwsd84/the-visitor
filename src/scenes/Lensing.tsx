import React, { createContext, forwardRef, useContext, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Effect, EffectAttribute } from 'postprocessing';

/**
 * Real gravitational lensing as a screen-space pass. Each frame the rendered image is remapped with the
 * point-lens equation  β = θ (1 − θE² / θ²)  around the black hole's projected centre, so everything behind
 * it (stars, the galaxy, the far side of the accretion disk, a city) is bent into arcs and an Einstein ring.
 * Inside the shadow radius the pixel is black, with a thin photon ring on its edge.
 */
const FRAG = /* glsl */ `
uniform vec2 uCenter; uniform float uShadow; uniform float uThetaE; uniform float uAspect; uniform float uOn; uniform float uRing; uniform float uBHDepth;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (uOn < 0.5) { outputColor = inputColor; return; }
  // Anything nearer than the black hole is in front of it: untouched, and it hides the shadow.
  if (depth < uBHDepth) { outputColor = inputColor; return; }
  vec2 d = uv - uCenter; d.x *= uAspect;
  float r = max(length(d), 1e-5);
  float re = uThetaE;
  // Point-lens deflection, tapered smoothly to zero far out (continuous mapping: no ghost images).
  float taper = smoothstep(re * 11.0, re * 4.0, r);
  vec2 beta = d - d * ((re * re) / (r * r)) * taper;
  vec2 suv = clamp(uCenter + vec2(beta.x / uAspect, beta.y), vec2(0.001), vec2(0.999));
  vec4 c = texture2D(inputBuffer, suv);
  // If the source pixel is something in front of the hole, it can't be seen bent around it.
  if (readDepth(suv) < uBHDepth) c = inputColor;
  float u = r / re; float mag = clamp(abs(1.0 / (1.0 - pow(1.0 / u, 4.0))), 1.0, 3.0);
  c.rgb *= mix(1.0, mag, 0.3 * taper);
  vec3 col = c.rgb;
  col *= smoothstep(uShadow * 0.975, uShadow * 1.005, r);
  float ring = exp(-pow((r - uShadow * 1.035) / (uShadow * 0.022), 2.0));
  col += vec3(1.7, 1.3, 0.95) * ring * uRing;
  outputColor = vec4(col, inputColor.a);
}`;

class LensEffectImpl extends Effect {
  constructor() {
    super('LensEffect', FRAG, {
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ['uCenter', new THREE.Uniform(new THREE.Vector2(0.5, 0.5))],
        ['uShadow', new THREE.Uniform(0.05)],
        ['uThetaE', new THREE.Uniform(0.1)],
        ['uAspect', new THREE.Uniform(16 / 9)],
        ['uOn', new THREE.Uniform(0)],
        ['uRing', new THREE.Uniform(1)],
        ['uBHDepth', new THREE.Uniform(1)],
      ]),
    });
  }
}

/** Per-Stage registry: the black hole registers its group and lens settings here. */
export type LensEntry = { obj: THREE.Object3D; radius: number; ring: number; strength: number };
export type LensStore = { entry: LensEntry | null; effect: LensEffectImpl };
const Ctx = createContext<LensStore | null>(null);
export const useLensStore = () => useContext(Ctx);
export const LensProvider: React.FC<{ store: LensStore; children: React.ReactNode }> = ({ store, children }) => <Ctx.Provider value={store}>{children}</Ctx.Provider>;
export const makeLensStore = (): LensStore => ({ entry: null, effect: new LensEffectImpl() });

/** The effect object for the EffectComposer (r3f-postprocessing accepts primitives). */
export const LensPass = forwardRef<unknown, { store: LensStore }>(({ store }, ref) => <primitive ref={ref} object={store.effect} dispose={null} />);

/** Updates the effect from the registered black hole after the camera is placed (render it last in the scene). */
export const LensUpdater: React.FC<{ store: LensStore }> = ({ store }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const u = store.effect.uniforms;
    const e = store.entry;
    if (!e) { u.get('uOn')!.value = 0; return; }
    camera.updateMatrixWorld(true);
    e.obj.updateWorldMatrix(true, false);
    const c = e.obj.getWorldPosition(new THREE.Vector3());
    const view = c.clone().applyMatrix4(camera.matrixWorldInverse);
    if (view.z > -0.01) { u.get('uOn')!.value = 0; return; } // behind the camera
    const p = c.clone().project(camera);
    // Screen-space radius of the shadow: project a point offset by the world radius along camera-right.
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const ws = e.obj.getWorldScale(new THREE.Vector3()).x;
    const q = c.clone().addScaledVector(right, e.radius * ws).project(camera);
    const aspect = size.width / size.height;
    const shadow = Math.abs(q.x - p.x) * 0.5 * aspect; // in units of screen height
    u.get('uCenter')!.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
    u.get('uAspect')!.value = aspect;
    u.get('uShadow')!.value = shadow;
    u.get('uThetaE')!.value = shadow * e.strength;
    u.get('uRing')!.value = e.ring;
    u.get('uBHDepth')!.value = p.z * 0.5 + 0.5 - 1e-6;
    u.get('uOn')!.value = 1;
  });
  return null;
};

/** Register a black hole for lensing from inside its own component. Returns whether a lens pass is active. */
export const useRegisterLens = (ref: React.RefObject<THREE.Object3D | null>, radius: number, opts: { ring?: number; strength?: number; enabled?: boolean } = {}) => {
  const store = useLensStore();
  const active = !!store && opts.enabled !== false;
  useLayoutEffect(() => {
    if (!store || !active || !ref.current) return;
    store.entry = { obj: ref.current, radius, ring: opts.ring ?? 1, strength: opts.strength ?? 1.9 };
    return () => { if (store.entry?.obj === ref.current) store.entry = null; };
  });
  return active;
};
export const useLensMemo = () => useMemo(makeLensStore, []);
