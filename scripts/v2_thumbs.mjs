import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'path';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
for (const v of ['A', 'B', 'C']) {
  const composition = await selectComposition({ serveUrl, id: 'SixThumb', inputProps: { variant: v } });
  await renderStill({ serveUrl, composition, frame: 0, inputProps: { variant: v }, output: `out/v2_thumb_${v}.jpg`, imageFormat: 'jpeg', jpegQuality: 92, scale: 2 / 3, timeoutInMilliseconds: 300000 });
  console.log('thumb', v);
}
