import * as THREE from 'three';
import { fbm3, mulberry32 } from './random';

export type Palette = 'earth' | 'moon' | 'mars' | 'gas' | 'ice';

export type VoxelData = {
  matrices: Float32Array; // 16 floats per voxel
  colors: Float32Array; // 3 floats per voxel
  count: number;
};

const C = (hex: string) => new THREE.Color(hex);
const EARTH = {
  deep: C('#0b2f6b'), ocean: C('#1450a8'), shallow: C('#2a83d6'), reef: C('#43b3e0'),
  sand: C('#e3cf8f'), grass: C('#4f9c3a'), forest: C('#2d6e2a'), jungle: C('#1f5a24'),
  desert: C('#cfa35c'), rock: C('#7d6f62'), snow: C('#f4f7fb'), ice: C('#dcecf7'),
};

/**
 * Builds the visible shell of a voxel sphere. Land rises in steps above the
 * ocean so the coastlines and mountains read as real 3D blocks.
 */
export const buildVoxelPlanet = (radius: number, palette: Palette, seed = 7): VoxelData => {
  const rnd = mulberry32(seed);
  const mats: number[] = [];
  const cols: number[] = [];
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  const R = Math.ceil(radius) + 4;

  for (let x = -R; x <= R; x++) {
    for (let y = -R; y <= R; y++) {
      for (let z = -R; z <= R; z++) {
        const d = Math.sqrt(x * x + y * y + z * z);
        if (d > R) continue;
        const nx = x / (d || 1), ny = y / (d || 1), nz = z / (d || 1);
        const s = 1.9;
        const n = fbm3(nx * s + 11, ny * s + 3, nz * s + 5, 6, seed);
        const lat = Math.abs(ny);

        let surface = radius;
        let elev = 0;
        if (palette === 'earth') {
          elev = n - 0.5; // >0 land
          if (elev > 0) surface = radius + 1 + (elev > 0.09 ? 1 : 0) + (elev > 0.16 ? 1 : 0);
        } else if (palette === 'moon') {
          const crater = fbm3(nx * 5, ny * 5, nz * 5, 3, seed + 9);
          surface = radius + (crater < 0.38 ? -1 : crater > 0.62 ? 1 : 0);
        } else if (palette === 'mars') {
          surface = radius + (n > 0.58 ? 1 : 0);
        }
        if (d > surface + 0.5 || d < surface - 1.2) continue;

        const jitter = (rnd() - 0.5) * 0.07;
        if (palette === 'earth') {
          if (lat > 0.93 || (lat > 0.88 && n > 0.5)) col.copy(EARTH.snow);
          else if (elev <= 0) {
            const depth = -elev;
            col.copy(depth > 0.12 ? EARTH.deep : depth > 0.06 ? EARTH.ocean : depth > 0.025 ? EARTH.shallow : EARTH.reef);
            if (lat > 0.84) col.lerp(EARTH.ice, 0.45);
          } else {
            const moist = fbm3(nx * 3 + 40, ny * 3, nz * 3, 4, seed + 3);
            if (elev < 0.02) col.copy(EARTH.sand);
            else if (elev > 0.2) col.copy(EARTH.snow);
            else if (elev > 0.15) col.copy(EARTH.rock);
            else if (lat < 0.35 && moist < 0.45) col.copy(EARTH.desert);
            else if (lat < 0.3) col.copy(EARTH.jungle);
            else col.copy(moist > 0.52 ? EARTH.forest : EARTH.grass);
          }
        } else if (palette === 'moon') {
          const g = 0.5 + (n - 0.5) * 0.9;
          col.setRGB(g, g, g * 1.02);
        } else if (palette === 'mars') {
          col.set(n > 0.55 ? '#8a3b22' : '#c1592f');
          if (lat > 0.85) col.set('#f2e6df');
        } else if (palette === 'gas') {
          const band = Math.sin(ny * 14 + n * 4);
          col.set(band > 0.3 ? '#e8c999' : band > -0.3 ? '#c99a64' : '#a8744a');
        } else {
          col.set(n > 0.5 ? '#bfe4f2' : '#8cc6de');
        }
        col.offsetHSL(0, 0, jitter);

        m.makeTranslation(x, y, z);
        mats.push(...m.elements);
        cols.push(col.r, col.g, col.b);
      }
    }
  }
  return { matrices: new Float32Array(mats), colors: new Float32Array(cols), count: cols.length / 3 };
};

/** Sparse cloud shell, drifting separately from the ground. */
export const buildVoxelClouds = (radius: number, seed = 3): VoxelData => {
  const mats: number[] = [];
  const cols: number[] = [];
  const m = new THREE.Matrix4();
  const R = Math.ceil(radius);
  for (let x = -R; x <= R; x++)
    for (let y = -R; y <= R; y++)
      for (let z = -R; z <= R; z++) {
        const d = Math.sqrt(x * x + y * y + z * z);
        if (Math.abs(d - radius) > 0.5) continue;
        const n = fbm3(x / radius * 2.6 + 5, y / radius * 5.2, z / radius * 2.6, 5, seed);
        if (n < 0.64) continue;
        m.makeTranslation(x, y, z);
        mats.push(...m.elements);
        const w = 0.9 + (n - 0.64) * 0.4;
        cols.push(w, w, w);
      }
  return { matrices: new Float32Array(mats), colors: new Float32Array(cols), count: cols.length / 3 };
};
