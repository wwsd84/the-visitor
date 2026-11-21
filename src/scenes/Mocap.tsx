import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltf } from '../lib/assets';

// Mixamo joint -> Character Creator joint.
const SIDES = [['Left', 'L'], ['Right', 'R']] as const;
export const MIXAMO_TO_CC: Record<string, string> = {
  Hips: 'CC_Base_Hip', Spine: 'CC_Base_Waist', Spine1: 'CC_Base_Spine01', Spine2: 'CC_Base_Spine02',
  Neck: 'CC_Base_NeckTwist01', Head: 'CC_Base_Head',
};
for (const [m, c] of SIDES) {
  Object.assign(MIXAMO_TO_CC, {
    [`${m}Shoulder`]: `CC_Base_${c}_Clavicle`, [`${m}Arm`]: `CC_Base_${c}_Upperarm`, [`${m}ForeArm`]: `CC_Base_${c}_Forearm`, [`${m}Hand`]: `CC_Base_${c}_Hand`,
    [`${m}UpLeg`]: `CC_Base_${c}_Thigh`, [`${m}Leg`]: `CC_Base_${c}_Calf`, [`${m}Foot`]: `CC_Base_${c}_Foot`, [`${m}ToeBase`]: `CC_Base_${c}_ToeBase`,
  });
  for (const [mf, cf] of [['Thumb', 'Thumb'], ['Index', 'Index'], ['Middle', 'Mid'], ['Ring', 'Ring'], ['Pinky', 'Pinky']])
    for (const k of [1, 2, 3]) MIXAMO_TO_CC[`${m}Hand${mf}${k}`] = `CC_Base_${c}_${cf}${k}`;
}

// Each joint's child in the chain, used to align the two rigs' rest poses.
const CHILD: Record<string, string> = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head' };
for (const [m] of SIDES) {
  Object.assign(CHILD, { [`${m}Shoulder`]: `${m}Arm`, [`${m}Arm`]: `${m}ForeArm`, [`${m}ForeArm`]: `${m}Hand`, [`${m}Hand`]: `${m}HandMiddle1`,
    [`${m}UpLeg`]: `${m}Leg`, [`${m}Leg`]: `${m}Foot`, [`${m}Foot`]: `${m}ToeBase` });
  for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) { CHILD[`${m}Hand${f}1`] = `${m}Hand${f}2`; CHILD[`${m}Hand${f}2`] = `${m}Hand${f}3`; }
}

const clean = (n: string) => n.replace(/^mixamorig:?/, '').replace(/_\d+(_\d+)*$/, '');

type Layer = { clip: string; from: number; weight?: number };

/**
 * A rigged character driven by motion-captured clips, retargeted joint by joint.
 * Motion is copied as world-space rotation deltas from each rig's T-pose, so
 * differing bone axes between the two rigs don't matter.
 */
export const MocapCharacter: React.FC<{
  file: string; height: number; source?: string; clip: string; time: number;
  blendTo?: { clip: string; time: number; weight: number };
  position?: [number, number, number]; rotationY?: number; hide?: RegExp; overrides?: Record<string, [number, number, number]>; debugSource?: boolean;
}> = ({ file, height, source = 'xbot.glb', clip, time, blendTo, position = [0, 0, 0], rotationY = 0, hide = /Skate/i, overrides, debugSource }) => {
  const tgtSrc = gltf(file);
  const srcSrc = gltf(source);
  const rig = useMemo(() => {
    // Target
    const tgt = SkeletonUtils.clone(tgtSrc.scene) as THREE.Object3D;
    const kill: THREE.Object3D[] = [];
    tgt.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).frustumCulled = false;
        (o as THREE.Mesh).castShadow = true;
        if (hide.test(o.name)) kill.push(o);
      }
    });
    kill.forEach((o) => o.removeFromParent());
    const tBones = new Map<string, THREE.Object3D>();
    tgt.traverse((o) => { if ((o as THREE.Bone).isBone) { const k = clean(o.name); if (!tBones.has(k)) tBones.set(k, o); } });
    // Normalise size and stand on the ground
    tgt.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tgt);
    const size = box.getSize(new THREE.Vector3());
    const scale = height / size.y;
    tgt.position.set(-(box.min.x + size.x / 2), -box.min.y, -(box.min.z + size.z / 2));
    const inner = new THREE.Group(); inner.add(tgt); inner.scale.setScalar(scale);
    const root = new THREE.Group(); root.add(inner);
    root.updateMatrixWorld(true);
    // Source
    const src = SkeletonUtils.clone(srcSrc.scene) as THREE.Object3D;
    const sRoot = new THREE.Group(); sRoot.add(src); sRoot.updateMatrixWorld(true);
    const sBones = new Map<string, THREE.Object3D>();
    src.traverse((o) => { if ((o as THREE.Bone).isBone) sBones.set(clean(o.name), o); });
    // Bind (T-pose) world rotations
    const pairs: { s: THREE.Object3D; t: THREE.Object3D; sB: THREE.Quaternion; tB: THREE.Quaternion }[] = [];
    const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
    Object.entries(MIXAMO_TO_CC).forEach(([m, c]) => {
      const s = sBones.get(m), t = tBones.get(c);
      if (!s || !t) return;
      const tB = t.getWorldQuaternion(new THREE.Quaternion());
      // Align the target's rest direction to the source's (e.g. A-pose arm -> T-pose arm)
      const sc = CHILD[m] && sBones.get(CHILD[m]), tc = CHILD[m] && tBones.get(MIXAMO_TO_CC[CHILD[m]]);
      if (sc && tc) {
        const sd = wp(sc).sub(wp(s)).normalize(), td = wp(tc).sub(wp(t)).normalize();
        if (sd.lengthSq() > 0 && td.lengthSq() > 0) tB.premultiply(new THREE.Quaternion().setFromUnitVectors(td, sd));
      }
      pairs.push({ s, t, sB: s.getWorldQuaternion(new THREE.Quaternion()), tB });
    });
    const sHip = sBones.get('Hips')!, tHip = tBones.get('CC_Base_Hip')!;
    const sHipB = sHip.getWorldPosition(new THREE.Vector3());
    const tHipB = tHip.getWorldPosition(new THREE.Vector3());
    const sBox = new THREE.Box3().setFromObject(src);
    const hipScale = height / sBox.getSize(new THREE.Vector3()).y;
    const tRest = new Map<THREE.Object3D, THREE.Quaternion>();
    tBones.forEach((b) => tRest.set(b, b.quaternion.clone()));
    const mixer = new THREE.AnimationMixer(src);
    const actions = new Map(srcSrc.animations.map((a) => [a.name, mixer.clipAction(a)]));
    // Order pairs parent-first
    const order = new Map<THREE.Object3D, number>(); let i = 0;
    tgt.traverse((o) => order.set(o, i++));
    pairs.sort((a, b) => order.get(a.t)! - order.get(b.t)!);
    return { root, pairs, mixer, actions, sRoot, sHip, tHip, sHipB, tHipB, hipScale, tRest, tBones };
  }, [tgtSrc, srcSrc, height, hide]);

  useLayoutEffect(() => {
    const { mixer, actions, sRoot, pairs, sHip, tHip, sHipB, tHipB, hipScale, root, tRest, tBones } = rig;
    // Pose the source at this exact time (deterministic per frame)
    mixer.stopAllAction();
    const a = actions.get(clip);
    if (!a) throw new Error(`No clip ${clip}`);
    a.reset().play(); a.setEffectiveWeight(blendTo ? 1 - blendTo.weight : 1); a.time = time % a.getClip().duration;
    if (blendTo && blendTo.weight > 0) {
      const b = actions.get(blendTo.clip)!;
      b.reset().play(); b.setEffectiveWeight(blendTo.weight); b.time = blendTo.time % b.getClip().duration;
    }
    mixer.update(0);
    sRoot.updateMatrixWorld(true);
    tRest.forEach((q, b) => b.quaternion.copy(q));
    root.updateMatrixWorld(true);
    const qs = new THREE.Quaternion(), qp = new THREE.Quaternion(), qw = new THREE.Quaternion();
    for (const p of pairs) {
      p.s.getWorldQuaternion(qs);
      qw.copy(qs).multiply(p.sB.clone().invert()).multiply(p.tB); // delta applied to target bind
      p.t.parent!.getWorldQuaternion(qp);
      p.t.quaternion.copy(qp.invert().multiply(qw));
      p.t.updateMatrixWorld(true);
    }
    // Hip translation, scaled to the target's size
    const d = sHip.getWorldPosition(new THREE.Vector3()).sub(sHipB).multiplyScalar(hipScale / (sRoot.scale.x || 1));
    const want = tHipB.clone().add(d.multiplyScalar(1 / (root.children[0] as THREE.Group).scale.x * (root.children[0] as THREE.Group).scale.x));
    tHip.parent!.updateMatrixWorld(true);
    tHip.position.copy(tHip.parent!.worldToLocal(want));
    // Optional hand-tuned offsets layered on top (radians, local)
    if (overrides) Object.entries(overrides).forEach(([k, r]) => {
      const b = tBones.get(k);
      if (b) b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)));
    });
  });
  return (
    <>
      <primitive object={rig.root} position={position} rotation={[0, rotationY, 0]} />
      {debugSource && <primitive object={rig.sRoot} position={[1.0, 0, 0]} />}
    </>
  );
};
