import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { vignette } from '../ui/DocOverlay';
import { RealTrain } from './RealTrain';

/**
 * 29: the airburst over the city. Round 9 rebuild (cold review, round 8: "a white wash with no direction"; the reviewer
 * asked for a moving point source with sweeping shadows). Built the way the Chelyabinsk dashcams saw it:
 *  - a small, hard, overexposed point crosses the sky in about two seconds, brightening, with bloom and a lens streak;
 *  - its light swings across the city: the plate's own relief lit from the point's direction (a fan of rake maps from
 *    scripts/r8_airburst_maps.py, crossfaded as the point moves), and shafts of light and shadow cast through the air by
 *    every building it passes behind (a radial blur of the open sky out from the point, drawn each frame);
 *  - the camera's auto-exposure fights it: the city sinks to silhouette as the point brightens, clamps down hard after the
 *    burst, then recovers;
 *  - the burst is a white point that blooms and fades, not a disc; the train it leaves is real smoke (round 16: a launch's
 *    exhaust column from NASA's 4K causeway footage, keyed and laid along the path by RealTrain), boiling as it spreads.
 * All 2D over the real plate (Poly Haven, CC0), so the buildings (the plate's own matte) stand in front of the sky effects.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const PL = 'assets/ph/plates/';

/** The burst lands on "explodes" in the narration (2.23 s into the shot). */
export const AB_BURST = 67;
const F_IN = 2;
// the path on screen (composition pixels): in from the left above the clock's corner, down across the sky to a point over
// the skyline right of the tower
const A = { x: -70, y: 175 }, B = { x: 1400, y: 320 };
const kOf = (f: number) => ease(interpolate(f, [F_IN, AB_BURST], [0, 1], clamp)) * 0.35 + interpolate(f, [F_IN, AB_BURST], [0, 1], clamp) * 0.65;
const headAt = (f: number) => { const k = kOf(f); return { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k }; };

/** The light the point puts out, relative to the dawn sky (1 = as bright as the daylight on the city). */
const bump = (f: number, at: number, a: number, w: number) => (f < at ? 0 : a * Math.exp(-(f - at) / w) * Math.min(1, (f - at + 1) / 4));
export const lightAt = (f: number) => {
  if (f < F_IN) return 0;
  if (f < AB_BURST - 3) {
    const k = (f - F_IN) / (AB_BURST - 3 - F_IN);
    return 0.12 + 3.2 * Math.pow(k, 2.2) + bump(f, 41, 1.4, 7) + bump(f, 54, 2.2, 7); // brighter than the sun before it bursts, flaring as it breaks up
  }
  const up = interpolate(f, [AB_BURST - 3, AB_BURST + 1], [1.7, 14], clamp);
  const t = Math.max(0, f - AB_BURST - 1);
  const down = f <= AB_BURST + 1 ? up : t < 6 ? 14 - 0.5 * t : 11 * Math.exp(-(t - 6) / 7) + 1.8 * Math.exp(-t / 50);
  return down + bump(f, AB_BURST + 9, 3.2, 4) + bump(f, AB_BURST + 19, 1.6, 5); // and two fragments go off after it
};
/** The camera's exposure: it chases the light with a lag, so the flash blows out before it clamps, then the city goes dark
 * for a beat once the light falls away, and recovers. */
const EXPO: number[] = (() => {
  const out: number[] = []; let e = 1;
  for (let f = 0; f < 400; f++) {
    const target = 1 / (1 + 0.6 * lightAt(f));
    e += (target - e) * (target < e ? 0.2 : 0.07);
    out.push(e);
  }
  return out;
})();
const expo = (f: number) => EXPO[Math.max(0, Math.min(EXPO.length - 1, Math.round(f)))];

// the rake fan: the angle (degrees, y up) each map is lit from
const FAN = [160, 135, 110, 85, 60, 35];
const CENTRE = { x: 1000, y: 650 }; // the middle of the buildings
// the glass in the foreground block's windows
const GLASS: [number, number, number, number][] = [[18, 954, 102, 1038], [126, 954, 216, 1038], [234, 954, 318, 1038], [336, 954, 414, 1038], [558, 954, 624, 1038], [724, 954, 930, 1038], [1038, 954, 1104, 1038]];

/** Light and shadow shafts through the air: the open sky round the point, blurred outward from it. The buildings block
 * it, so each one throws a dark wedge away from the point, and the wedges swing as it moves. */
const Shafts: React.FC<{ x: number; y: number; power: number; f: number }> = ({ x, y, power, f }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [sky, setSky] = useState<HTMLImageElement | null>(null);
  const [handle] = useState(() => delayRender('airburst sky'));
  useEffect(() => {
    const im = new Image(); im.onload = () => { setSky(im); continueRender(handle); };
    im.onerror = () => continueRender(handle); im.src = staticFile(`${PL}airburst_sky.png`);
  }, [handle]);
  useLayoutEffect(() => {
    const c = ref.current; if (!c || !sky) return;
    const W = 640, H = 360, sx = x / 3, sy = y / 3;
    const src = document.createElement('canvas'); src.width = W; src.height = H;
    const g = src.getContext('2d')!;
    const r = 70 + 200 * Math.sqrt(Math.min(power, 9));
    const grd = g.createRadialGradient(sx, sy, 0, sx, sy, r);
    grd.addColorStop(0, 'rgba(255,250,240,1)'); grd.addColorStop(0.3, 'rgba(255,244,228,0.45)'); grd.addColorStop(1, 'rgba(255,240,220,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(sky, 0, 0, W, H);
    const o = c.getContext('2d')!; o.clearRect(0, 0, W, H); o.globalCompositeOperation = 'lighter';
    const N = 36;
    for (let i = 0; i < N; i++) {
      const s = 1 + 2.6 * (i / N), a = 0.085 * (1 - i / N);
      o.globalAlpha = a; o.setTransform(s, 0, 0, s, sx * (1 - s), sy * (1 - s)); o.drawImage(src, 0, 0);
    }
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1;
  }, [sky, x, y, power, f]);
  return <canvas ref={ref} width={640} height={360} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, filter: 'blur(3px)', mixBlendMode: 'screen', opacity: Math.min(0.9, 0.25 + 0.3 * power) }} />;
};

export const ShotAirburstP: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const L = lightAt(f), e = expo(f), Le = L * e; // what the sensor records of the point's light
  const post = f >= AB_BURST;
  const h = post ? B : headAt(f);
  // after the burst the core cools and fades where the rock broke up, drifting up a little in the rising gas
  const age = interpolate(f, [AB_BURST, dur], [0, 1], clamp);
  const core = post ? { x: B.x + 30 * ease(age), y: B.y - 40 * ease(age) } : h;
  const cool = interpolate(f, [AB_BURST, AB_BURST + 30, AB_BURST + 110], [0, 0.45, 1], clamp);
  const cc = `255,${Math.round(250 - 70 * cool)},${Math.round(240 - 150 * cool)}`;
  // the light's direction from the buildings, for the rake fan
  const ang = (Math.atan2(CENTRE.y - core.y, core.x - CENTRE.x) * 180) / Math.PI;
  const fan = FAN.map((a) => Math.max(0, 1 - Math.abs(ang - a) / 25));
  const fanSum = fan.reduce((s, v) => s + v, 0) || 1;
  const rakeK = Math.min(1, 0.3 + 0.6 * Math.sqrt(Le) + (post ? 0.7 * Math.exp(-(f - AB_BURST) / 35) : 0));
  // the camera: base dawn exposure scaled by the auto-exposure; the scene's light added on top
  const eS = 0.3 + 0.7 * e; // what the pump does to the plate: a dip, not a blackout
  const base = 0.93 * eS;
  const lift = Math.min(0.5, 0.06 * Le); // the city catches some of the point's light
  // once the flash has gone the city sits in the cold, hazy morning again: the photo's own golden light is graded out
  const cold = post ? interpolate(f, [AB_BURST + 20, AB_BURST + 60], [0, 1], clamp) : 0;
  const plateFilter = `brightness(${(base + lift) * (1 - 0.1 * cold)}) contrast(${1.04 + 0.12 * (1 - e)}) saturate(${(0.85 - 0.25 * Math.min(1, Le / 4)) * (1 - 0.45 * cold)}) hue-rotate(${-6 * cold}deg)`;
  // (the photo itself is golden: after the flash a cool cast holds it to the colour of the minutes before)
  const coolCast = cold;
  // the train: the real smoke, white and sunlit; it grows behind the head and spreads once the gas rises
  const reveal = interpolate(f, [F_IN + 4, AB_BURST], [0, 0.86], clamp);
  const T0 = A, T1 = { x: A.x + (B.x - A.x) / 0.86, y: A.y + (B.y - A.y) / 0.86 };
  const thick = 110 + 80 * Math.pow(age, 0.7); // the train billows out as the hot gas rises and the wind takes it
  const trainLit = Math.min(1.75, (1.35 + 0.15 * Math.min(3, Le)) * (0.72 + 0.28 * e)); // lit by the point and the low sun
  const push = 1 + 0.24 * ease(interpolate(f, [40, dur], [0, 1], clamp)); // a push in toward the burst, all through
  // lens: a horizontal streak and bloom that scale with what the sensor sees of the point
  const bloomR = 26 + 120 * Math.sqrt(Math.min(Le, 12));
  const haloR = 120 + 520 * Math.sqrt(Math.min(Le, 12));
  const veil = Math.min(f >= AB_BURST ? 0.32 : 0.1, 0.035 * Le); // veiling glare over the whole frame (the sky must stay a sky until the burst)
  const streakW = 260 + 1300 * Math.min(1, Le / 3);
  const coreA = post ? Math.min(1, Le * 1.4 + 0.15 * (1 - cool)) * interpolate(f, [AB_BURST + 80, AB_BURST + 140], [1, 0], clamp) : Math.min(1, 0.4 + Le);
  // the ionised wake right behind the head (before the burst)
  const dir = Math.atan2(B.y - A.y, B.x - A.x);
  const cs = 11 + 12 * Math.min(1, Le / 5);
  // the burst clips the sensor: near-white for about eight frames, falling off from the burst point
  const clip = interpolate(f, [AB_BURST - 2, AB_BURST, AB_BURST + 4, AB_BURST + 16], [0, 1, 1, 0], clamp);
  // a hand on the camera: a slow drift all through, a jolt of surprise at the flash
  const jolt = f > AB_BURST && f < AB_BURST + 24 ? Math.sin((f - AB_BURST) * 1.9) * 5 * Math.exp(-(f - AB_BURST) / 8) : 0;
  const pan = post ? 110 * ease(Math.min(1, (f - AB_BURST - 30) > 0 ? (f - AB_BURST - 30) / 170 : 0)) : 0; // then the camera pans back along the train toward where it came from
  const hx = 4 * Math.sin(f * 0.031) + 2 * Math.sin(f * 0.077 + 1) + jolt + pan, hy = 3 * Math.sin(f * 0.026 + 2) + 1.5 * Math.sin(f * 0.09) + jolt * 0.6;
  // the wind takes the train once the rock is gone: it drifts and climbs a little
  const drift = post ? { x: 50 * ease(age), y: -16 * ease(age) } : { x: 0, y: 0 };
  const wake = post ? 0 : Math.min(1, 0.35 + 0.6 * Le);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${hx}px, ${hy}px) scale(${push})`, transformOrigin: '58% 38%' }}>
        {/* the dawn plate */}
        <Img src={staticFile(`${PL}airburst.jpg`)} style={{ position: 'absolute', width: 1920, height: 1080, filter: plateFilter }} />
        {/* the overcast in the photograph is replaced (its own sky matte) by the clear winter morning of 31: the same sky,
            the same city, two minutes apart */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, filter: plateFilter, background: 'linear-gradient(180deg, #6f8fb4 0%, #8eaac8 30%, #b9c8d6 52%, #d3d9de 64%)',
          WebkitMaskImage: `url(${staticFile(`${PL}airburst_sky.png`)})`, WebkitMaskSize: '100% 100%', maskImage: `url(${staticFile(`${PL}airburst_sky.png`)})`, maskSize: '100% 100%' }} />
        {/* a graduated grade on the sky, so the sunlit train reads white against it */}
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(40,46,60,0.34) 0%, rgba(40,46,60,0.18) 30%, rgba(40,46,60,0) 55%)', mixBlendMode: 'multiply' }} />
        {/* the sky lights up round the point (behind the buildings) */}
        <AbsoluteFill style={{ background: `radial-gradient(circle ${haloR}px at ${core.x}px ${core.y}px, rgba(${cc},${Math.min(1, 0.35 + 0.12 * Le)}) 0%, rgba(${cc},${Math.min(0.75, 0.2 + 0.07 * Le)}) 8%, rgba(${cc},${Math.min(0.4, 0.04 * Le)}) 32%, rgba(${cc},0) 100%)`, mixBlendMode: 'screen', opacity: post ? 1 : 0.4 }} />
        {/* shafts of light and shadow through the open sky, behind the buildings */}
        <Shafts x={core.x} y={core.y} power={Le} f={f} />
        {/* the train */}
        {/* a train has depth: a diffuse envelope of thinner smoke round it, a sunlit top and a grey, shadowed underside */}
        {/* real smoke (a launch's exhaust column, NASA): a soft envelope of thinner smoke round it, then the train itself */}
        {post && <RealTrain from={{ x: T0.x + drift.x * 0.5, y: T0.y + drift.y * 0.5 }} to={{ x: T1.x + drift.x, y: T1.y + drift.y }} reveal={reveal} thick={thick * 1.35} frame={f - 40 + 12}
          filter={`brightness(${trainLit * 0.9}) blur(12px)`} opacity={0.28 * ease(Math.min(1, age * 3))} />}
        <RealTrain from={{ x: T0.x + drift.x * 0.5, y: T0.y + drift.y * 0.5 }} to={{ x: T1.x + drift.x, y: T1.y + drift.y }} reveal={reveal} thick={thick} frame={f - 40}
          feather={post ? 0.1 : 0.02} filter={`brightness(${trainLit * 0.85}) contrast(1.2) blur(${post ? 0.6 + 1.2 * age : 0.8}px)`} opacity={0.96} />
        {/* the lit flank of the train: the burst lights it from the head end */}
        {post && <AbsoluteFill style={{ background: `radial-gradient(ellipse 900px 260px at ${B.x - 260}px ${B.y - 20}px, rgba(255,250,240,${Math.min(0.5, 0.08 * Le)}) 0%, rgba(255,250,240,0) 100%)`, mixBlendMode: 'screen' }} />}
        {/* the ionised wake and the point itself */}
        {wake > 0 && <div style={{ position: 'absolute', left: h.x, top: h.y - 2, width: 760, height: 7, transformOrigin: '0 50%', transform: `rotate(${(dir * 180) / Math.PI + 180}deg)`, opacity: wake,
          background: 'linear-gradient(90deg, rgba(255,255,255,1) 0%, rgba(230,240,255,0.5) 25%, rgba(220,230,255,0) 100%)', filter: 'blur(1.5px)' }} />}
        {/* the fireball itself before the burst: a teardrop of glowing gas streaming back from the head, white at the core,
            a yellow-orange sheath (as the Chelyabinsk dashcams recorded it), not a bare dot */}
        {!post && wake > 0 && (() => { const len = 150 + 170 * Math.min(1, Le / 3), wid = 40 + 26 * Math.min(1, Le / 3), fl = 1 + 0.12 * Math.sin(f * 1.7);
          return <div style={{ position: 'absolute', left: h.x - len * 0.86, top: h.y - wid / 2, width: len, height: wid, transformOrigin: `${len * 0.86}px 50%`, transform: `rotate(${(dir * 180) / Math.PI}deg) scale(${fl})`,
            borderRadius: '50%', background: 'radial-gradient(ellipse 60% 50% at 86% 50%, rgba(255,255,255,1) 0%, rgba(255,246,205,0.95) 22%, rgba(255,196,110,0.75) 48%, rgba(255,140,60,0.25) 75%, rgba(255,120,50,0) 100%)',
            filter: 'blur(2px)', opacity: wake }} />; })()}
        <AbsoluteFill style={{ background: `radial-gradient(circle ${bloomR}px at ${core.x}px ${core.y}px, rgba(255,255,255,${coreA}) 0%, rgba(${cc},${0.55 * coreA}) 18%, rgba(${cc},0) 100%)`, mixBlendMode: 'screen' }} />
        {post && (() => { const hot = Math.exp(-(f - AB_BURST) / 80); const R = 230 + 380 * Math.pow(age, 0.5);
          // five lobes of hot gas, each its own size and drift: the burst's light cloud swells and cools from white to orange
          const lobes = [[0, 0, 1], [-70, 18, 0.75], [60, -26, 0.7], [-140, 34, 0.55], [110, 12, 0.5]];
          return <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: Math.min(1, 0.4 + 1.0 * hot), filter: 'blur(6px)' }}>
            {lobes.map(([dx, dy, k], i) => { const r = R * k * (1 + 0.12 * Math.sin(f * 0.07 + i * 1.9)); const x = core.x - 40 + dx * (0.5 + age), y = core.y + 10 + dy * (0.5 + age) - 30 * age * k;
              return <AbsoluteFill key={i} style={{ background: `radial-gradient(ellipse ${r * 1.35}px ${r}px at ${x}px ${y}px, rgba(255,${Math.round(244 - 70 * cool)},${Math.round(215 - 130 * cool)},${0.95 * k}) 0%, rgba(255,${Math.round(205 - 55 * cool)},${Math.round(150 - 85 * cool)},${0.5 * k}) 28%, rgba(255,165,100,${0.12 * k}) 62%, rgba(255,160,100,0) 100%)` }} />; })}
          </AbsoluteFill>; })()}
        <div style={{ position: 'absolute', left: core.x - cs, top: core.y - cs, width: cs * 2, height: cs * 2, borderRadius: cs, background: '#fff', opacity: coreA, boxShadow: `0 0 18px 8px rgba(255,255,255,${0.8 * coreA})` }} />
        {/* the buildings stand in front of the sky effects (the plate's own matte), lit by the same camera */}
        <Img src={staticFile(`${PL}airburst_fg.png`)} style={{ position: 'absolute', width: 1920, height: 1080, filter: plateFilter }} />
        {/* the flash lights the city from the burst: a warm wash on the faces turned toward it, fading over about three seconds */}
        {post && <div style={{ position: 'absolute', width: 1920, height: 1080, mixBlendMode: 'screen', opacity: Math.min(0.85, 1.1 * Math.exp(-(f - AB_BURST) / 28)),
          background: `radial-gradient(ellipse 1500px 900px at ${core.x}px ${core.y - 120}px, rgba(255,214,160,0.9) 0%, rgba(255,190,130,0.45) 45%, rgba(255,170,110,0.08) 100%)`,
          WebkitMaskImage: `url(${staticFile(`${PL}airburst_fg.png`)})`, WebkitMaskSize: '100% 100%', maskImage: `url(${staticFile(`${PL}airburst_fg.png`)})`, maskSize: '100% 100%' }} />}
        {/* the rim: the faces turned toward the burst flare with its light, then cool */}
        {post && <Img src={staticFile(`${PL}airburst_rake35.png`)} style={{ position: 'absolute', width: 1920, height: 1080,
          opacity: Math.min(0.55, 0.7 * Math.exp(-(f - AB_BURST) / 28)), filter: `blur(5px) sepia(${1 - 0.8 * cool}) saturate(${1.4 - 0.8 * cool}) hue-rotate(-8deg) contrast(1.15) brightness(0.85)`, mixBlendMode: 'soft-light' }} />}
        {coolCast > 0 && <AbsoluteFill style={{ background: 'rgb(170,186,206)', mixBlendMode: 'multiply', opacity: 0.32 * coolCast }} />}
        {/* the light swings across their relief with the point */}
        {FAN.map((a, i) => fan[i] <= 0 ? null : (
          <Img key={a} src={staticFile(`${PL}airburst_rake${a}.png`)} style={{ position: 'absolute', width: 1920, height: 1080, mixBlendMode: post ? 'overlay' : 'hard-light', opacity: Math.min(1, rakeK * fan[i] / fanSum * (post ? 1.2 * (1 - 0.6 * cool) : 1.7)) }} />
        ))}
        {/* window glass mirrors the point (its reflection runs the other way), and flares at the burst */}
        {GLASS.map(([x0, y0, x1, y1], i) => {
          const cx = (x0 + x1) / 2, mirror = 1920 - core.x;
          const a = Math.min(1, (0.25 + 0.6 * Math.min(1, Le)) * Math.exp(-(((cx - mirror) / 280) ** 2)) + (post ? Math.min(0.45, 0.06 * Le) * (1 - 0.08 * (i % 3)) : 0));
          return a <= 0.01 ? null : <div key={i} style={{ position: 'absolute', left: x0, top: y0, width: x1 - x0, height: y1 - y0, opacity: a, mixBlendMode: 'screen',
            background: 'linear-gradient(170deg, rgba(255,250,240,0.95) 0%, rgba(255,240,220,0.55) 55%, rgba(255,230,200,0.25) 100%)' }} />;
        })}
        {/* the tower's glass: a highlight slides across its facets as the light moves */}
        {(() => {
          const bx = interpolate(core.x, [0, 1920], [940, 1095], clamp);
          return <div style={{ position: 'absolute', left: 918, top: 412, width: 198, height: 430, clipPath: 'polygon(0% 8%, 100% 8%, 100% 100%, 0% 100%)', mixBlendMode: 'screen', opacity: Math.min(0.35, 0.08 + 0.12 * Math.sqrt(Le)),
            background: `radial-gradient(ellipse 46px 420px at ${bx - 918}px 40%, rgba(255,246,232,0.9) 0%, rgba(255,236,210,0.3) 50%, rgba(255,230,200,0) 100%)` }} />;
        })()}
        {/* shafts of light and shadow through the air */}
        {/* in front of the buildings the shafts are thin haze: they must not wash out the photo's detail */}
        <div style={{ position: 'absolute', inset: 0, opacity: 0.4 }}><Shafts x={core.x} y={core.y} power={Le} f={f} /></div>
        {/* lens: veiling glare and the streak */}
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 140% 110% at ${core.x}px ${core.y}px, rgba(255,250,242,1) 0%, rgba(255,246,236,0.5) 35%, rgba(255,240,228,0.15) 100%)`, opacity: veil, mixBlendMode: 'screen' }} />
        <div style={{ position: 'absolute', left: core.x - streakW / 2, top: core.y - 2.5, width: streakW, height: 5, opacity: Math.min(0.85, 0.2 + 0.25 * Le), mixBlendMode: 'screen',
          background: 'linear-gradient(90deg, rgba(160,190,255,0) 0%, rgba(190,210,255,0.6) 40%, rgba(255,255,255,1) 50%, rgba(190,210,255,0.6) 60%, rgba(160,190,255,0) 100%)', filter: 'blur(1.2px)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 120% at ${B.x}px ${B.y}px, rgb(255,253,250) 0%, rgb(255,252,246) 45%, rgb(250,246,240) 100%)`, opacity: clip }} />
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};
