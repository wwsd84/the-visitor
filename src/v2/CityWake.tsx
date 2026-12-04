import React, { useMemo } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { mulberry32 } from '../lib/random';
import { vignette } from '../ui/DocOverlay';
import WINDOWS from './city_windows';

/**
 * 26: the city wakes. Apartment towers before dawn (Mostafa Meraji, CC0); every window in the photograph found and lit
 * from its own pixels (scripts/r8_city.py), so each room is a real one: its curtains, its frame. The alert reaches the
 * phones first, a cold point of light in a dark room; then the room light comes on, window after window, tower after tower.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);
const DARK = 'assets/ph/plates/city2_dark.jpg', LIT = 'assets/ph/plates/city2_lit.jpg';

export const ShotCityWake: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const list = useMemo(() => {
    const r = mulberry32(31);
    return WINDOWS.filter(([x0, , x1]) => x1 - x0 >= 8).map(([x0, y0, x1, y1]) => {
      // the alert lands everywhere within a few seconds; people wake at their own pace after it. Not every flat lights
      // up, and not evenly: whole floors and stacks wake together, others sleep on (about half, in clusters). The far
      // block on the right is mostly asleep, and what wakes there wakes unevenly, so its windows never read as a grid
      const far = (x0 + x1) / 2 > 1520;
      const cl = 0.5 + 0.5 * Math.sin(x0 * 0.013 + 1.1) * Math.sin(y0 * 0.021 + 2.3) + 0.25 * Math.sin(y0 * 0.05 + x0 * 0.004);
      const pPhone = far ? 0.28 : 0.85, pRoom = far ? 0.06 + 0.22 * Math.min(1, Math.max(0, cl)) : 0.04 + 0.56 * Math.min(1, Math.max(0, cl));
      const phone = r() < pPhone ? 8 + r() * 85 + (r() < 0.25 ? r() * 40 : 0) : 1e9;
      const room = r() < pRoom ? Math.min(phone, 60 + r() * 40) + 12 + r() * 70 : 1e9;
      return { x0, y0, x1, y1, far, phone, room, ph: r() * 6, px: 0.2 + r() * 0.6, tint: r(), gain: 0.5 + r() * 0.6, fl: r() < 0.5 ? 0.6 + r() * 1.2 : 0,
        warm: 0.75 + r() * 0.5, hue: (r() - 0.5) * 22, dim: far ? 0.35 + r() * 0.5 : 1 };
    });
  }, []);
  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const lit = staticFile(LIT), bldg = `url(${staticFile('assets/ph/plates/city2_bldg.png')})`;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${1.1 + 0.2 * t})`, transformOrigin: '68% 18%', filter: 'brightness(0.92) saturate(0.95)' }}>
        <Img src={staticFile(DARK)} style={{ position: 'absolute', width: 1920, height: 1080, filter: 'brightness(0.56) saturate(0.72) contrast(1.18)' }} />{/* the facade sinks back: before dawn it is lit by its own windows, not the sky */}
        {/* the last of the sky catches the top floors and the roof edges, the street below is lost */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, background: 'linear-gradient(180deg, rgba(120,140,190,0.16), rgba(0,0,0,0) 45%, rgba(0,0,0,0.35) 100%)', mixBlendMode: 'soft-light' }} />
        {/* before dawn the walls take the sky's colour: a cool blue cast over the dark plate (under the windows) */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, background: 'linear-gradient(180deg, rgba(96,116,170,0.62), rgba(60,72,118,0.68))', mixBlendMode: 'multiply' }} />
        {/* the towers sink toward black under the windows, darkest toward the street; the sky keeps its colour */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, WebkitMaskImage: bldg, maskImage: bldg, WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
          background: 'linear-gradient(180deg, rgba(2,3,8,0.5) 0%, rgba(2,3,8,0.72) 40%, rgba(2,3,8,0.9) 100%)' }} />
        <div style={{ position: 'absolute', width: 1920, height: 1080, WebkitMaskImage: bldg, maskImage: bldg, WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
          background: 'linear-gradient(90deg, rgba(2,3,8,0) 0%, rgba(2,3,8,0) 50%, rgba(2,3,8,0.35) 80%, rgba(2,3,8,0.5) 100%)' }} />
        {list.map((w, i) => {
          if (f < w.phone && f < w.room) return null;
          const p = interpolate(f, [w.phone, w.phone + 3], [0, 1], clamp);
          const a = interpolate(f, [w.room, w.room + 5], [0, 1], clamp) * w.dim;
          // a fluorescent tube or a bulb taking a moment: one stutter as it catches
          const catchUp = a > 0 && a < w.dim ? (Math.sin(f * 2.3 + w.ph) > 0 ? 1 : 0.4) : 1;
          // the glass only: the window's box less its reveal, so the frame and the wall round it never light up as a box
          const W = w.x1 - w.x0, H = w.y1 - w.y0, ix = W * 0.12, iy = H * 0.1;
          const gx = w.x0 + ix, gy = w.y0 + iy, gw = W - 2 * ix, gh = H - 2 * iy;
          const crop: React.CSSProperties = { position: 'absolute', left: gx, top: gy, width: gw, height: gh, backgroundImage: `url(${lit})`, backgroundSize: '1920px 1080px', backgroundPosition: `${-gx}px ${-gy}px` };
          const flick = w.fl ? 0.65 + 0.35 * Math.sin(f * w.fl * 1.7 + w.ph) * Math.sin(f * 0.43 + w.ph * 2) : 0.85 + 0.15 * Math.sin(f * 0.8 + w.ph);
          const phone = p * (1 - a) * w.gain * flick * (w.far ? 0.6 : 1);
          // a small screen glow low in the room: a soft blue pool near the sill, the rest of the pane dark
          const pm = `radial-gradient(ellipse ${w.far ? 80 : 70}% ${w.far ? 45 : 30}% at ${w.px * 100}% 88%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 50%, rgba(0,0,0,0) 100%)`;
          return (
            <React.Fragment key={i}>
              {phone > 0.01 && <div style={{ ...crop, opacity: Math.min(1, phone), WebkitMaskImage: pm, maskImage: pm,
                filter: `grayscale(1) brightness(${0.7 + 0.25 * w.tint}) sepia(1) hue-rotate(178deg) saturate(2)` }} />}
              {a > 0 && <>
                <div style={{ ...crop, opacity: a * catchUp, filter: `brightness(${w.warm}) hue-rotate(${w.hue}deg)` }} />
                {/* the light falling out over the sill onto the wall below it, and a little above the head */}
                <div style={{ position: 'absolute', left: w.x0 - W * 0.2, top: w.y1 - H * 0.08, width: W * 1.4, height: H * 0.95, opacity: a * catchUp * 0.55, mixBlendMode: 'screen',
                  background: 'radial-gradient(ellipse 50% 100% at 50% 0%, rgba(255,196,136,0.34) 0%, rgba(255,186,126,0.1) 50%, rgba(0,0,0,0) 100%)' }} />
                <div style={{ position: 'absolute', left: w.x0 - W * 0.1, top: w.y0 - H * 0.3, width: W * 1.2, height: H * 0.32, opacity: a * catchUp * 0.3, mixBlendMode: 'screen',
                  background: 'radial-gradient(ellipse 50% 100% at 50% 100%, rgba(255,196,136,0.25) 0%, rgba(0,0,0,0) 100%)' }} />
              </>}
            </React.Fragment>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};
