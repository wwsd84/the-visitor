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
    return WINDOWS.map(([x0, y0, x1, y1]) => {
      // the alert lands everywhere within a couple of seconds; people wake at their own pace after it. Not every flat
      // lights up, and not evenly: whole floors and stacks wake together, others sleep on (about half, in clusters)
      const cl = 0.5 + 0.5 * Math.sin(x0 * 0.013 + 1.1) * Math.sin(y0 * 0.021 + 2.3) + 0.25 * Math.sin(y0 * 0.05 + x0 * 0.004);
      const phone = 12 + r() * 70, room = r() < 0.04 + 0.56 * Math.min(1, Math.max(0, cl)) ? phone + 10 + r() * 45 : 1e9;
      return { x0, y0, x1, y1, phone, room, ph: r() * 6, px: 0.15 + r() * 0.7, py: 0.6 + r() * 0.3, ps: 0.6 + r() * 0.7, rot: (r() - 0.5) * 50, tint: r(), gain: 0.45 + r() * 0.8, glow: 0.6 + r() * 0.9, fl: r() < 0.3 ? 0.5 + r() : 0 };
    });
  }, []);
  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const lit = staticFile(LIT);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${1.1 + 0.2 * t})`, transformOrigin: '68% 18%', filter: 'brightness(0.92) saturate(0.95)' }}>
        <Img src={staticFile(DARK)} style={{ position: 'absolute', width: 1920, height: 1080, filter: 'brightness(0.56) saturate(0.72) contrast(1.18)' }} />{/* the facade sinks back: before dawn it is lit by its own windows, not the sky */}
        {/* the last of the sky catches the top floors and the roof edges, the street below is lost */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, background: 'linear-gradient(180deg, rgba(120,140,190,0.16), rgba(0,0,0,0) 45%, rgba(0,0,0,0.35) 100%)', mixBlendMode: 'soft-light' }} />
        {/* before dawn the walls take the sky's colour: a cool blue cast over the dark plate (under the windows) */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, background: 'linear-gradient(180deg, rgba(96,116,170,0.62), rgba(60,72,118,0.68))', mixBlendMode: 'multiply' }} />
        {list.map((w, i) => {
          const p = interpolate(f, [w.phone, w.phone + 3], [0, 1], clamp);
          if (p <= 0) return null;
          const a = interpolate(f, [w.room, w.room + 5], [0, 1], clamp);
          // a fluorescent tube or a bulb taking a moment: one stutter as it catches
          const catchUp = a > 0 && a < 1 ? (Math.sin(f * 2.3 + w.ph) > 0 ? 1 : 0.4) : 1;
          const W = w.x1 - w.x0, H = w.y1 - w.y0;
          const crop: React.CSSProperties = { position: 'absolute', left: w.x0, top: w.y0, width: W, height: H, backgroundImage: `url(${lit})`, backgroundSize: '1920px 1080px', backgroundPosition: `${-w.x0}px ${-w.y0}px` };
          const phone = p * (1 - 0.6 * a) * w.gain * (w.fl ? 0.7 + 0.3 * Math.sin(f * w.fl * 1.7 + w.ph) * Math.sin(f * 0.43 + w.ph * 2) : 0.85 + 0.15 * Math.sin(f * 0.8 + w.ph));
                    return (
            <React.Fragment key={i}>
              {/* the phone: the room's own window, lit cold from inside by a screen. The same curtain and frame the lamp will
                  show, in blue-white and dimmer, with the screen's flicker (a video playing, a feed scrolling) */}
              <div style={{ ...crop, opacity: Math.min(1, phone * 0.85), filter: `grayscale(1) brightness(${0.72 + 0.3 * w.tint}) sepia(1) hue-rotate(178deg) saturate(${w.tint < 0.85 ? 2 : 0.5})`,
                // the screen is a point in the room: the glass is brightest round it and falls off to the frame
                WebkitMaskImage: `radial-gradient(ellipse 110% 90% at ${w.px * 100}% ${w.py * 100}%, #000 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0.25) 100%)`, maskImage: `radial-gradient(ellipse 110% 90% at ${w.px * 100}% ${w.py * 100}%, #000 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0.25) 100%)` }} />
              {a > 0 && <>
                <div style={{ ...crop, opacity: a * catchUp }} />
                {/* the light spilling out over the sill and the wall round it */}
                <div style={{ position: 'absolute', left: w.x0 - W * 0.6, top: w.y0 - H * 0.5, width: W * 2.2, height: H * 2, opacity: a * catchUp * 0.5, mixBlendMode: 'screen',
                  background: 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255,200,140,0.32) 0%, rgba(255,190,130,0.1) 45%, rgba(0,0,0,0) 100%)' }} />
              </>}
            </React.Fragment>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};
