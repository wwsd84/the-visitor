import fs from 'fs';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
globalThis.self = globalThis; globalThis.window = globalThis;
for (const f of process.argv.slice(2)) {
  const buf = fs.readFileSync(f);
  const g = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const a = g.animations[0];
  console.log(f.split('/').pop(), 'clips', g.animations.length, 'dur', a.duration.toFixed(2), 'tracks', a.tracks.length, a.tracks.slice(0, 3).map((t) => t.name).join(' '));
}
