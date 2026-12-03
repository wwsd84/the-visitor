// Render several stills of a composition from one bundle: node scripts/stills.mjs <outdir> <scale> <frame> [<frame> ...]
// Env COMP picks the composition (default FullFilm); FMT=png writes lossless PNGs.
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';

const [outdir, scale, ...frames] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const id = process.env.COMP || 'FullFilm';
const composition = await selectComposition({ serveUrl, id });
for (const fr of frames) {
  const t = Date.now();
  const png = process.env.FMT === 'png';
  await renderStill({ serveUrl, composition, frame: Number(fr), output: `${outdir}/${fr}.${png ? 'png' : 'jpg'}`, imageFormat: png ? 'png' : 'jpeg', ...(png ? {} : { jpegQuality: 90 }), scale: Number(scale), timeoutInMilliseconds: 300000 });
  console.log(fr, ((Date.now() - t) / 1000).toFixed(1) + 's');
}
// the bundle is a full copy of public/ (gigabytes): never leave it behind
fs.rmSync(serveUrl, { recursive: true, force: true });
