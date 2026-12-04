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
      // the alert lands everywhere within a couple of seconds; people wake at their own pace after it
      const phone = 12 + r() * 70, room = r() < 0.78 ? phone + 10 + r() * 45 : 1e9;
      return { x0, y0, x1, y1, phone, room, ph: r() * 6, px: 0.15 + r() * 0.7, py: 0.6 + r() * 0.3, ps: 0.6 + r() * 0.7, rot: (r() - 0.5) * 50, tint: r() };
    });
  }, []);
  const t = ease(interpolate(f, [0, dur], [0, 1], clamp));
  const lit = staticFile(LIT);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${1.02 + 0.07 * t})`, transformOrigin: '50% 42%', filter: 'brightness(0.86) saturate(0.95)' }}>
        <Img src={staticFile(DARK)} style={{ position: 'absolute', width: 1920, height: 1080, filter: 'brightness(0.5) saturate(0.75)' }} />{/* the facade sinks back so the rooms carry the shot */}
        {/* before dawn the walls take the sky's colour: a cool blue cast over the dark plate (under the windows) */}
        <div style={{ position: 'absolute', width: 1920, height: 1080, background: 'linear-gradient(180deg, rgba(70,90,150,0.55), rgba(40,50,90,0.6))', mixBlendMode: 'multiply' }} />
        {list.map((w, i) => {
          const p = interpolate(f, [w.phone, w.phone + 3], [0, 1], clamp);
          if (p <= 0) return null;
          const a = interpolate(f, [w.room, w.room + 5], [0, 1], clamp);
          // a fluorescent tube or a bulb taking a moment: one stutter as it catches
          const catchUp = a > 0 && a < 1 ? (Math.sin(f * 2.3 + w.ph) > 0 ? 1 : 0.4) : 1;
          const W = w.x1 - w.x0, H = w.y1 - w.y0;
          const crop: React.CSSProperties = { position: 'absolute', left: w.x0, top: w.y0, width: W, height: H, backgroundImage: `url(${lit})`, backgroundSize: '1920px 1080px', backgroundPosition: `${-w.x0}px ${-w.y0}px` };
          const phone = p * (1 - 0.6 * a) * (0.8 + 0.2 * Math.sin(f * 0.8 + w.ph));
          const s = Math.max(3.4, W * 0.11);
          return (
            <React.Fragment key={i}>
              {/* the phone: a cold glow low in the dark room, lighting a little of the curtain round it */}
              <div style={{ ...crop, backgroundImage: undefined, opacity: phone * 0.9,
                // held low in a hand or lying on a bed: the screen lights the ceiling and the wall above it more than itself
                background: `radial-gradient(ellipse ${W * 0.5 * w.ps}px ${H * 0.75}px at ${w.px * 100}% ${w.py * 100 - 25}%, rgba(${w.tint > 0.5 ? '160,190,255' : '190,205,240'},0.55) 0%, rgba(110,140,220,0.22) 50%, rgba(0,0,0,0) 100%)`, mixBlendMode: 'screen' }} />
              <div style={{ position: 'absolute', left: w.x0 + W * w.px - s / 2, top: w.y0 + H * w.py - s * 0.8, width: s * w.ps, height: s * 1.7 * w.ps, borderRadius: s * 0.2, background: '#eef4ff', opacity: phone * 0.9, transform: `rotate(${w.rot}deg)`, boxShadow: `0 0 ${s}px ${s * 0.25}px rgba(170,200,255,0.5)` }} />
              {a > 0 && <>
                <div style={{ ...crop, opacity: a * catchUp }} />
                {/* the light spilling out over the sill and the wall round it */}
                <div style={{ ...crop, opacity: a * catchUp * 0.35, filter: `blur(${Math.max(4, W * 0.25)}px)`, mixBlendMode: 'screen', transform: 'scale(1.35)' }} />
              </>}
            </React.Fragment>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: vignette(0.5) }} />
    </AbsoluteFill>
  );
};
