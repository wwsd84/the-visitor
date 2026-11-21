// The Visitor (short cut). 30 fps.
export const FPS = 30;

export const SHOTS = [
  { id: 'eyepiece', from: 0, dur: 150 },
  { id: 'lookup', from: 150, dur: 180 },
  { id: 'hook', from: 330, dur: 180 },
  { id: 'reveal', from: 510, dur: 300 },
  { id: 'system', from: 810, dur: 300 },
  { id: 'earth', from: 1110, dur: 300 },
  { id: 'final', from: 1410, dur: 240 },
] as const;
export const DURATION = 1650;

/** Narration = captions. `from` is where the line starts; `to` is filled from the recorded audio. */
export const LINES: { from: number; to: number; text: string }[] = [
  { from: 345, to: 425, text: 'Something out there is *falling toward us.*' },
  { from: 432, to: 505, text: 'It gives off *no light* at all.' },
  { from: 528, to: 660, text: 'A black hole. *Seven times* the mass of our Sun.' },
  { from: 668, to: 808, text: 'That glow is gas being *torn apart,* whipping round at a fifth of the speed of light.' },
  { from: 828, to: 880, text: "It won't hit us." },
  { from: 885, to: 950, text: "*It doesn't need to.*" },
  { from: 962, to: 1100, text: 'Its gravity alone will *bend every orbit* in the solar system.' },
  { from: 1128, to: 1250, text: 'Earth feels it first, *in its oceans.*' },
  { from: 1262, to: 1400, text: 'Then the Moon starts to *slip away.*' },
  { from: 1440, to: 1555, text: "But tonight, it's just a *smudge* in one kid's telescope." },
  { from: 1560, to: 1640, text: 'And nobody has *noticed yet.*' },
];

export const CLOCK: { from: number; value: string; sub: string; tone?: 'warn' | 'rewind' }[] = [
  { from: 345, value: '−40 YEARS', sub: 'UNTIL CLOSEST APPROACH' },
  { from: 810, value: '−1 YEAR', sub: 'UNTIL CLOSEST APPROACH' },
  { from: 1110, value: '−7 DAYS', sub: 'UNTIL CLOSEST APPROACH', tone: 'warn' },
  { from: 1410, value: '−40 YEARS', sub: 'REWIND · TONIGHT', tone: 'rewind' },
];

export const CALLOUTS: { from: number; to: number; text: string; sub?: string }[] = [
  { from: 560, to: 660, text: '7 SUNS', sub: 'OF MASS' },
];
