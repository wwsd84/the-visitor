import fs from 'fs';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
globalThis.self = globalThis; globalThis.window = globalThis;
for (const f of process.argv.slice(2)) {
  const buf = fs.readFileSync(f);
  const g = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const t = g.animations[0].tracks.find((t) => t.name === 'mixamorigHips.position');
  let hips; g.traverse((o) => { if (o.name === 'mixamorigHips') hips = o; });
  console.log(f.split('/').pop(), 'track first', [...t.values.slice(0, 3)].map((v) => v.toFixed(2)).join(','), 'rest local', hips.position.toArray().map((v) => v.toFixed(2)).join(','), 'root scale', g.scale.toArray().join(','));
}
