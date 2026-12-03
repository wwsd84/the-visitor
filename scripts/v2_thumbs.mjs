import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const only = process.argv.slice(2);
for (const v of (only.length ? only : ['A', 'B', 'C', 'D'])) {
  const composition = await selectComposition({ serveUrl, id: 'SixThumb', inputProps: { variant: v } });
  await renderStill({ serveUrl, composition, frame: 0, inputProps: { variant: v }, output: `out/v2_thumb_${v}.jpg`, imageFormat: 'jpeg', jpegQuality: 92, scale: 1, timeoutInMilliseconds: 300000 });
  console.log('thumb', v);
}
fs.rmSync(serveUrl, { recursive: true, force: true }); // the bundle is a full copy of public/
