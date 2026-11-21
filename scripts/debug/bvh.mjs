import fs from 'fs';
import * as THREE from 'three';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';
const b = new BVHLoader().parse(fs.readFileSync(process.argv[2], 'utf8'));
const root = new THREE.Group(); root.add(b.skeleton.bones[0]);
const byName = {}; root.traverse((o) => { if (o.isBone) byName[o.name] = o; });
const wp = (n) => byName[n].getWorldPosition(new THREE.Vector3());
const f = (v) => v.toArray().map((x) => x.toFixed(2)).join(',');
root.updateMatrixWorld(true);
console.log('REST hips', f(wp('Hips')), 'Ltoe', f(wp('LeftToeBase')), 'head', f(wp('Head')));
const mixer = new THREE.AnimationMixer(root); const a = mixer.clipAction(b.clip); a.play();
for (const t of [0, 1, 3]) { a.time = t; mixer.update(0); root.updateMatrixWorld(true);
  console.log('t=' + t, 'hips', f(wp('Hips')), 'Ltoe', f(wp('LeftToeBase')), 'Rtoe', f(wp('RightToeBase')), 'head', f(wp('Head'))); }
console.log('tracks', b.clip.tracks.slice(0, 3).map((t) => t.name));
