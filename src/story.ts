// The whole pilot, as data. Frames at 30 fps.
export const FPS = 30;

export const SHOTS = [
  { id: 'hook', from: 0, dur: 240 },
  { id: 'reveal', from: 240, dur: 420 },
  { id: 'system', from: 660, dur: 420 },
  { id: 'earth', from: 1080, dur: 420 },
  { id: 'backyard', from: 1500, dur: 300 },
] as const;

export const DURATION = 1800;

/** Captions double as the voiceover script. `*word*` is highlighted. */
export const LINES: { from: number; to: number; text: string }[] = [
  { from: 15, to: 118, text: 'Something out there is *falling toward us.*' },
  { from: 124, to: 232, text: 'It gives off *no light* at all.' },
  { from: 262, to: 395, text: 'A black hole. *Seven times* the mass of our Sun.' },
  { from: 405, to: 650, text: 'That glow is gas being *torn apart,* whipping round at a fifth of the speed of light.' },
  { from: 675, to: 760, text: "It won't hit us." },
  { from: 765, to: 860, text: "*It doesn't need to.*" },
  { from: 868, to: 1072, text: 'Its gravity alone will *bend every orbit* in the solar system.' },
  { from: 1095, to: 1265, text: 'Earth feels it first, *in its oceans.*' },
  { from: 1275, to: 1490, text: 'Then the Moon starts to *slip away.*' },
  { from: 1515, to: 1670, text: "But tonight it's just a *star that moved* in one kid's telescope." },
  { from: 1680, to: 1790, text: 'And nobody has *noticed yet.*' },
];

/** Countdown HUD. */
export const CLOCK: { from: number; value: string; sub: string; tone?: 'warn' | 'rewind' }[] = [
  { from: 30, value: '−40 YEARS', sub: 'UNTIL CLOSEST APPROACH' },
  { from: 660, value: '−1 YEAR', sub: 'UNTIL CLOSEST APPROACH' },
  { from: 1080, value: '−7 DAYS', sub: 'UNTIL CLOSEST APPROACH', tone: 'warn' },
  { from: 1500, value: '−40 YEARS', sub: 'REWIND · TONIGHT', tone: 'rewind' },
];

/** Big on-screen callouts. */
export const CALLOUTS: { from: number; to: number; text: string; sub?: string }[] = [
  { from: 285, to: 400, text: '7 SUNS', sub: 'OF MASS' },
  { from: 470, to: 640, text: '60,000 KM/S', sub: 'INNER EDGE OF THE DISK' },
];
