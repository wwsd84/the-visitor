import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { bvh, fbx, gltf } from '../lib/assets';

// Canonical (Mixamo-style) joint -> Character Creator joint.
const SIDES = [['Left', 'L'], ['Right', 'R']] as const;
export const TO_CC: Record<string, string> = {
  Hips: 'CC_Base_Hip', Spine: 'CC_Base_Waist', Spine1: 'CC_Base_Spine01', Spine2: 'CC_Base_Spine02',
  Neck: 'CC_Base_NeckTwist01', Head: 'CC_Base_Head',
};
for (const [m, c] of SIDES) {
  Object.assign(TO_CC, {
    [`${m}Shoulder`]: `CC_Base_${c}_Clavicle`, [`${m}Arm`]: `CC_Base_${c}_Upperarm`, [`${m}ForeArm`]: `CC_Base_${c}_Forearm`, [`${m}Hand`]: `CC_Base_${c}_Hand`,
    [`${m}UpLeg`]: `CC_Base_${c}_Thigh`, [`${m}Leg`]: `CC_Base_${c}_Calf`, [`${m}Foot`]: `CC_Base_${c}_Foot`, [`${m}ToeBase`]: `CC_Base_${c}_ToeBase`,
  });
  for (const [mf, cf] of [['Thumb', 'Thumb'], ['Index', 'Index'], ['Middle', 'Mid'], ['Ring', 'Ring'], ['Pinky', 'Pinky']])
    for (const k of [1, 2, 3]) TO_CC[`${m}Hand${mf}${k}`] = `CC_Base_${c}_${cf}${k}`;
}
// Each joint's child in the chain, used to align the rigs' rest poses.
const CHILD: Record<string, string> = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head' };
for (const [m] of SIDES) {
  Object.assign(CHILD, { [`${m}Shoulder`]: `${m}Arm`, [`${m}Arm`]: `${m}ForeArm`, [`${m}ForeArm`]: `${m}Hand`,
    [`${m}UpLeg`]: `${m}Leg`, [`${m}Leg`]: `${m}Foot`, [`${m}Foot`]: `${m}ToeBase` });
  for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) { CHILD[`${m}Hand${f}1`] = `${m}Hand${f}2`; CHILD[`${m}Hand${f}2`] = `${m}Hand${f}3`; }
}
// CMU BVH joint names -> canonical.
const CMU: Record<string, string> = { LowerBack: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Neck1: 'Neck', Neck: '_neck0' };

const canon = (n: string) => {
  const c = n.replace(/^mixamorig:?/, '').replace(/_\d+(_\d+)*$/, '');
  return CMU[c] ?? c;
};
const cleanCC = (n: string) => n.replace(/_\d+(_\d+)*$/, '');
/** Epic/Renderpeople-style rigs (hip, spine_01, upperarm_l …) mapped onto the CC names the retarget uses. */
const EPIC_TO_CC: Record<string, string> = { hip: 'CC_Base_Hip', spine_01: 'CC_Base_Waist', spine_02: 'CC_Base_Spine01', spine_03: 'CC_Base_Spine02', neck: 'CC_Base_NeckTwist01', head: 'CC_Base_Head' };
for (const [s, c] of [['l', 'L'], ['r', 'R']]) {
  Object.assign(EPIC_TO_CC, { [`shoulder_${s}`]: `CC_Base_${c}_Clavicle`, [`upperarm_${s}`]: `CC_Base_${c}_Upperarm`, [`lowerarm_${s}`]: `CC_Base_${c}_Forearm`, [`hand_${s}`]: `CC_Base_${c}_Hand`,
    [`thigh_${s}`]: `CC_Base_${c}_Thigh`, [`calf_${s}`]: `CC_Base_${c}_Calf`, [`upperleg_${s}`]: `CC_Base_${c}_Thigh`, [`lowerleg_${s}`]: `CC_Base_${c}_Calf`, [`foot_${s}`]: `CC_Base_${c}_Foot`, [`ball_${s}`]: `CC_Base_${c}_ToeBase` });
  for (const [e, cf] of [['thumb', 'Thumb'], ['index', 'Index'], ['middle', 'Mid'], ['ring', 'Ring'], ['pinky', 'Pinky']])
    for (const k of [1, 2, 3]) EPIC_TO_CC[`${e}_0${k}_${s}`] = `CC_Base_${c}_${cf}${k}`;
}
const targetKey = (n: string) => {
  // Mixamo rigs (mixamorig:Hips, or mixamorigHips once three.js sanitises the name) map through the canonical names.
  if (/^mixamorig/.test(n)) { const m = n.replace(/^mixamorig:?/, ''); return TO_CC[m] ?? m; }
  const c = cleanCC(n); return EPIC_TO_CC[c] ?? c;
};

type Source = { root: THREE.Object3D; bones: Map<string, THREE.Object3D>; clip: THREE.AnimationClip };

const buildSource = (source: string, clipName?: string): Source => {
  const root = new THREE.Group();
  if (source.endsWith('.bvh')) {
    const b = bvh(source);
    root.add(SkeletonUtils.clone(b.skeleton.bones[0]));
    const bones = new Map<string, THREE.Object3D>();
    root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(canon(o.name), o); });
    return { root, bones, clip: b.clip };
  }
  if (source.endsWith('.fbx')) {
    // Mixamo FBX "without skin": its own skeleton rests in T-pose; play the clip on it.
    const g = fbx(source);
    root.add(SkeletonUtils.clone(g));
    const bones = new Map<string, THREE.Object3D>();
    root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(canon(o.name), o); });
    return { root, bones, clip: g.animations[0] };
  }
  const g = gltf(source);
  root.add(SkeletonUtils.clone(g.scene));
  const bones = new Map<string, THREE.Object3D>();
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(canon(o.name), o); });
  const clip = g.animations.find((a) => a.name === clipName) ?? g.animations[0];
  return { root, bones, clip };
};

/**
 * A rigged character driven by real motion capture, retargeted joint by joint.
 * - rest poses are aligned bone by bone (A-pose vs T-pose doesn't matter)
 * - the performer's starting heading and position are removed, so `rotationY`
 *   and `position` decide where the character faces and stands
 * - CMU data has no finger motion, so hands get a relaxed curl
 */
const PLASTER = new THREE.MeshStandardMaterial({ color: '#eef1f3', roughness: 0.78, metalness: 0, flatShading: true });
/** Smooth, slightly warm plaster for a sculpted (not low-poly) statue look. */
const PLASTER_SMOOTH = new THREE.MeshStandardMaterial({ color: '#e4dfd6', roughness: 0.62, metalness: 0 });
/** A dark figure: near-black, slightly glossy, so it reads as a silhouette with screen light catching its edges. */
// Physical, with the specular cut to a tenth: a standard (4 % reflectance) material lights up blue-grey under the
// room's point lights however black its albedo, and the body read as a lit anatomical mannequin at 1440p.
const SILHOUETTE = new THREE.MeshPhysicalMaterial({ color: '#030304', roughness: 0.9, metalness: 0, specularIntensity: 0.1, envMapIntensity: 0.02 });
// A rim of light on the edges that face the light behind the figure (the window at dawn, the screens at night): with the
// matte black body alone, a figure against a bright window read as a cut-out hole in the frame.
const RIM = { dir: { value: new THREE.Vector3(0, 0, -1) }, color: { value: new THREE.Color(0, 0, 0) } };
SILHOUETTE.onBeforeCompile = (sh) => {
  sh.uniforms.uRimDirW = RIM.dir; sh.uniforms.uRimColor = RIM.color;
  sh.fragmentShader = 'uniform vec3 uRimDirW; uniform vec3 uRimColor;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec3 rd = normalize((viewMatrix * vec4(uRimDirW, 0.0)).xyz);
    float fr = pow(clamp(1.0 - dot(normal, normalize(vViewPosition)), 0.0, 1.0), 7.0); // a thin edge, not a lit body
    float side = clamp(dot(normal, rd) * 0.5 + 0.5, 0.0, 1.0);
    totalEmissiveRadiance += uRimColor * fr * side * side * side;
  }`);
};
/** Set the silhouette's rim light: world direction toward the light, its colour and strength (0 turns it off). */
export const setSilhouetteRim = (dir: [number, number, number], color: string, k: number) => {
  RIM.dir.value.set(...dir).normalize(); RIM.color.value.set(color).multiplyScalar(k);
};
export const MocapCharacter: React.FC<{
  file: string; height: number; source: string; clip?: string; time: number;
  position?: [number, number, number]; rotationY?: number; hide?: RegExp;
  overrides?: Record<string, [number, number, number]>; relaxHands?: number;
  lockXZ?: boolean; anchor?: number; loop?: boolean;
  /** Aim the gaze at a world-space point. weight 0..1 blends from the mocap gaze to an exact look-at. */
  lookAt?: { target: [number, number, number]; weight: number };
  /** Label for the audit readout (writes measured gaze/body angles into #audit). */
  audit?: string;
  /** Render as a matte, faceted plaster statue (no textures, flat-shaded). */
  plaster?: boolean;
  /** with plaster: smooth-shaded instead of faceted */
  smooth?: boolean;
  /** with plaster: a dark silhouette instead of white plaster */
  silhouette?: boolean;
}> = ({ plaster = false, smooth = false, silhouette = false, file, height, source, clip, time, anchor = 0, loop = false, lookAt, audit, position = [0, 0, 0], rotationY = 0, hide = /Skate/i, overrides, relaxHands = 0.35, lockXZ = false }) => {
  const tgtSrc = gltf(file);
  const rig = useMemo(() => {
    // Target
    const tgt = SkeletonUtils.clone(tgtSrc.scene) as THREE.Object3D;
    const kill: THREE.Object3D[] = [];
    tgt.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).frustumCulled = false;
        (o as THREE.Mesh).castShadow = true;
        if (hide.test(o.name)) kill.push(o);
        if (plaster) (o as THREE.Mesh).material = silhouette ? SILHOUETTE : smooth ? PLASTER_SMOOTH : PLASTER;
      }
    });
    kill.forEach((o) => o.removeFromParent());
    const tBones = new Map<string, THREE.Object3D>();
    tgt.traverse((o) => { if ((o as THREE.Bone).isBone) { const k = targetKey(o.name); if (!tBones.has(k)) tBones.set(k, o); } });
    tgt.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tgt);
    const size = box.getSize(new THREE.Vector3());
    tgt.position.set(-(box.min.x + size.x / 2), -box.min.y, -(box.min.z + size.z / 2));
    const inner = new THREE.Group(); inner.add(tgt); inner.scale.setScalar(height / size.y);
    const root = new THREE.Group(); root.add(inner);
    root.updateMatrixWorld(true);
    const tRest = new Map<THREE.Object3D, THREE.Quaternion>();
    tBones.forEach((b) => tRest.set(b, b.quaternion.clone()));

    // Source, at its rest pose
    const S = buildSource(source, clip);
    S.root.updateMatrixWorld(true);
    const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
    const pairs: { s: THREE.Object3D; t: THREE.Object3D; sB: THREE.Quaternion; tB: THREE.Quaternion }[] = [];
    Object.entries(TO_CC).forEach(([m, c]) => {
      const s = S.bones.get(m), t = tBones.get(c);
      if (!s || !t) return;
      const tB = t.getWorldQuaternion(new THREE.Quaternion());
      const sc = CHILD[m] && S.bones.get(CHILD[m]), tc = CHILD[m] && tBones.get(TO_CC[CHILD[m]]);
      if (sc && tc) {
        const sd = wp(sc).sub(wp(s)), td = wp(tc).sub(wp(t));
        if (sd.lengthSq() > 1e-10 && td.lengthSq() > 1e-10) tB.premultiply(new THREE.Quaternion().setFromUnitVectors(td.normalize(), sd.normalize()));
      }
      pairs.push({ s, t, sB: s.getWorldQuaternion(new THREE.Quaternion()), tB });
    });
    const order = new Map<THREE.Object3D, number>(); let i = 0;
    tgt.traverse((o) => order.set(o, i++));
    pairs.sort((a, b) => order.get(a.t)! - order.get(b.t)!);

    // Scale: head height above the toes, in each rig's rest pose
    const sH = wp(S.bones.get('Head')!).y - wp(S.bones.get('LeftToeBase')!).y;
    const tH = wp(tBones.get('CC_Base_Head')!).y - wp(tBones.get('CC_Base_L_ToeBase')!).y;
    const hipScale = tH / sH;
    const sHip = S.bones.get('Hips')!, tHip = tBones.get('CC_Base_Hip')!;
    const sHipRest = wp(sHip), tHipRest = wp(tHip);
    const restFoot = Math.min(wp(S.bones.get('LeftToeBase')!).y, wp(S.bones.get('RightToeBase')!).y);

    const mixer = new THREE.AnimationMixer(S.root);
    const action = mixer.clipAction(S.clip);
    action.play();
    // Heading and floor position of the performer at the anchor time (start of the shot)
    action.time = Math.min(anchor, S.clip.duration - 1e-3); mixer.update(0); S.root.updateMatrixWorld(true);
    const left = wp(S.bones.get('LeftUpLeg')!).sub(wp(S.bones.get('RightUpLeg')!)).setY(0).normalize();
    const fwd = new THREE.Vector3().crossVectors(left, new THREE.Vector3(0, 1, 0));
    const yaw0 = Math.atan2(fwd.x, fwd.z);
    const R = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw0);
    const Rinv = R.clone().invert();
    const hip0 = wp(sHip);
    // Lowest toe height at t = 0 keeps feet on the ground
    const foot0 = Math.min(wp(S.bones.get('LeftToeBase')!).y, wp(S.bones.get('RightToeBase')!).y);
    const headBone = tBones.get('CC_Base_Head')!;
    const gazeLocal = new THREE.Vector3(0, 0, 1).applyQuaternion(headBone.getWorldQuaternion(new THREE.Quaternion()).invert());
    return { headBone, gazeLocal, root, tBones, tRest, pairs, mixer, action, S, sHip, tHip, sHipRest, tHipRest, hipScale, R, Rinv, hip0, foot0, restFoot };
  }, [tgtSrc, source, clip, height, hide, anchor, plaster, smooth, silhouette]);

  useLayoutEffect(() => {
    const { headBone, gazeLocal, root, tBones, tRest, pairs, mixer, action, S, sHip, tHip, sHipRest, tHipRest, hipScale, R, Rinv, hip0, foot0, restFoot } = rig;
    // Looping clips wrap; one-shot clips hold their last frame (callers must stay within length)
    action.time = loop ? time % S.clip.duration : Math.min(time, S.clip.duration - 1e-3);
    mixer.update(0);
    S.root.updateMatrixWorld(true);
    tRest.forEach((q, b) => b.quaternion.copy(q));
    root.updateMatrixWorld(true);
    const qs = new THREE.Quaternion(), qp = new THREE.Quaternion(), delta = new THREE.Quaternion();
    // The character's own placement (rotationY) must apply to every joint.
    const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
    for (const p of pairs) {
      p.s.getWorldQuaternion(qs);
      delta.copy(qs).multiply(p.sB.clone().invert());
      delta.premultiply(R).multiply(Rinv); // re-head the motion
      const qw = rootQ.clone().multiply(delta).multiply(p.tB);
      p.t.parent!.getWorldQuaternion(qp);
      p.t.quaternion.copy(qp.invert().multiply(qw));
      p.t.updateMatrixWorld(true);
    }
    // Hips: horizontal travel relative to the start, vertical relative to standing rest
    const now = sHip.getWorldPosition(new THREE.Vector3());
    // height of the hips above the performer's floor, minus their standing hip height
    const d = new THREE.Vector3(now.x - hip0.x, (now.y - foot0) - (sHipRest.y - restFoot), now.z - hip0.z).applyQuaternion(R).multiplyScalar(hipScale);
    if (lockXZ) { d.x = 0; d.z = 0; }
    // Hip target in the character's own space, then into world space
    const want = root.localToWorld(tHipRest.clone().add(d));
    tHip.parent!.updateMatrixWorld(true);
    tHip.position.copy(tHip.parent!.worldToLocal(want));
    // Relaxed fingers (CMU has no finger motion)
    if (relaxHands > 0) for (const c of ['L', 'R']) for (const f of ['Index', 'Mid', 'Ring', 'Pinky']) for (const k of [1, 2, 3]) {
      const b = tBones.get(`CC_Base_${c}_${f}${k}`);
      if (b) b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, (c === 'L' ? -1 : 1) * relaxHands * (1 + (f === 'Pinky' ? 0.4 : f === 'Ring' ? 0.25 : 0)))));
    }
    // Look-at: rotate chest, neck, head (in that order) toward the target, head taking the largest share.
    const gazeNow = () => { root.updateMatrixWorld(true); return gazeLocal.clone().applyQuaternion(headBone.getWorldQuaternion(new THREE.Quaternion())).normalize(); };
    const eyeNow = () => headBone.getWorldPosition(new THREE.Vector3());
    if (lookAt && lookAt.weight > 0) {
      const chain: [string, number][] = [['CC_Base_Spine02', 0.2], ['CC_Base_NeckTwist01', 0.35], ['CC_Base_Head', 1.0]];
      for (const [name, share] of chain) {
        const b = tBones.get(name); if (!b) continue;
        const g = gazeNow();
        const d = new THREE.Vector3(...lookAt.target).sub(eyeNow()).normalize();
        const full = new THREE.Quaternion().setFromUnitVectors(g, d);
        const part = new THREE.Quaternion().slerp(full, share * lookAt.weight);
        const bw = b.getWorldQuaternion(new THREE.Quaternion());
        const pw = b.parent!.getWorldQuaternion(new THREE.Quaternion());
        b.quaternion.copy(pw.invert().multiply(part.multiply(bw)));
        b.updateMatrixWorld(true);
      }
    }
    if (overrides) Object.entries(overrides).forEach(([k, r]) => {
      const b = tBones.get(k);
      if (b) b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)));
    });
    if (audit && typeof document !== 'undefined') {
      const el = document.getElementById('audit');
      if (el) {
        const g = gazeNow(); const eye = eyeNow();
        const hipL = tBones.get('CC_Base_L_Thigh')!.getWorldPosition(new THREE.Vector3()), hipR = tBones.get('CC_Base_R_Thigh')!.getWorldPosition(new THREE.Vector3());
        const body = new THREE.Vector3().crossVectors(hipL.sub(hipR).setY(0).normalize(), new THREE.Vector3(0, 1, 0)).normalize();
        let txt = `${audit}: gaze (${g.toArray().map((v) => v.toFixed(2)).join(',')})`;
        if (lookAt) {
          const d = new THREE.Vector3(...lookAt.target).sub(eye).normalize();
          const dh = d.clone().setY(0).normalize();
          txt += ` | gaze→target ${THREE.MathUtils.radToDeg(g.angleTo(d)).toFixed(1)}° | body→target ${THREE.MathUtils.radToDeg(body.angleTo(dh)).toFixed(1)}°`;
        }
        el.setAttribute('data-' + audit, txt);
        el.textContent = Array.from(el.attributes).filter((a) => a.name.startsWith('data-')).map((a) => a.value).join('   ');
      }
    }
  });
  return <primitive object={rig.root} position={position} rotation={[0, rotationY, 0]} />;
};
