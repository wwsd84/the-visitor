import { interpolate, Easing } from 'remotion';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Smoothly map frame -> value across keyframes, eased in/out. */
export const keys = (frame: number, input: number[], output: number[]) =>
  interpolate(frame, input, output, {
    easing: Easing.bezier(0.45, 0, 0.2, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

export const fadeInOut = (frame: number, dur: number, fade = 15) =>
  interpolate(frame, [0, fade, dur - fade, dur], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
