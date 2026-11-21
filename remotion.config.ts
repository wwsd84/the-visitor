import fs from 'node:fs';
import { Config } from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
// No GPU in the cloud: render WebGL on the CPU with ANGLE + SwiftShader.
Config.setChromiumOpenGlRenderer('swangle');
Config.setConcurrency(3);
Config.setCodec('h264');
Config.setCrf(18);

// Cloud sessions ship a headless Chromium; use it instead of downloading one.
const CLOUD_BROWSER = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
if (fs.existsSync(CLOUD_BROWSER)) Config.setBrowserExecutable(CLOUD_BROWSER);
