import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Stage } from '../scenes/Stage';
import { keys } from '../lib/ease';
import { mulberry32 } from '../lib/random';
import { OSW, MONO, countdownAt } from '../ui/DocOverlay';
import * as TL from './timeline';
import { Sky } from './Places';
import { Meteor, meteorHead, shake, V3, SkyPhoto, Env } from './Fx';
import { usePHHdri, usePHTex, usePHModel, tiled, fitBase, PBR, useTexFile } from '../lib/ph';
import { PlateStage, PlateName, plateInfo, toPx } from './Plates';
import { CleanCtx } from './clean';

/**
 * The hook (fiction, flash-forward): a phone glows on a nightstand with the alert; the camera rises to the window as the
 * fireball crosses the dawn sky and its light swings the window's shadow across the room; white-out; black; two lines; rewind.
 */
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (x: number) => x * x * (3 - 2 * x);

export const T = { fly0: 50, burst: 172, black: 180, line1: 184, line2: 228, rewind: 268 };
const FROM: V3 = [-820, 300, -1900], TO: V3 = [160, 70, -1500];

const phoneTex = (() => {
  const cache: Record<string, THREE.CanvasTexture> = {};
  const shown: Record<string, string> = {};
  // `clock`: the lock screen's time; the alert variant follows the countdown (impact at 08:52 city time)
  // round 32: late spring. 04:52 in eastern Turkey (UTC+3) is just before sunrise there, and 02:52 in the city (UTC+1)
  return (alert = false, clock = alert ? '06:52' : '08:51') => {
    const key = alert ? 'a' : 'h'; if (cache[key] && shown[key] === clock) return cache[key];
    shown[key] = clock;
    const W = 450, H = 960; const c = (cache[key]?.image as HTMLCanvasElement) ?? document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1b2333'); bg.addColorStop(1, '#07090e'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8edf6'; g.textAlign = 'center'; g.font = '300 132px Oswald, sans-serif'; g.fillText(clock, W / 2, 250);
    g.font = '500 26px "IBM Plex Mono", monospace'; g.fillStyle = 'rgba(232,237,246,0.7)'; g.fillText('SATURDAY', W / 2, 300);
    // the alert card
    const x = 22, y = 360, w = W - 44, h = 330, r = 30;
    g.fillStyle = 'rgba(206,209,216,0.97)'; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill();
    g.textAlign = 'left'; g.fillStyle = '#a3140c'; g.font = '700 25px "IBM Plex Mono", monospace'; g.fillText('⚠ EMERGENCY ALERT', x + 26, y + 52);
    g.fillStyle = '#6b6f78'; g.font = '400 20px "IBM Plex Mono", monospace'; g.textAlign = 'right'; const ago = alert ? (+clock.slice(0, 2)) * 60 + (+clock.slice(3)) - (6 * 60 + 52) : 120;
    g.fillText(ago < 1 ? 'now' : ago < 60 ? `${ago}m ago` : `${Math.floor(ago / 60)}h ago`, x + w - 26, y + 52); g.textAlign = 'left';
    g.fillStyle = '#111'; g.font = '700 38px Inter, sans-serif';
    // round 29b: one message on every phone in the film (the auditor saw two different alerts for the same event)
    ['Asteroid impact', 'within 2 hours.'].forEach((l, i) => g.fillText(l, x + 26, y + 112 + i * 46));
    g.fillStyle = '#0a0a0a'; g.font = '600 31px Inter, sans-serif'; // round 29c: heavier + darker (the bloom washed out the 400 weight)
    // round 29c: three lines (the second clipped at the card's edge)
    ['Extreme threat.', 'Stay inside, away', 'from windows.'].forEach((l, i) => g.fillText(l, x + 26, y + 214 + i * 38));
    if (cache[key]) { cache[key].needsUpdate = true; return cache[key]; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache[key] = t; return t;
  };
})();

/** The far side of the street from a high floor: dark towers with a scatter of lit windows, as a texture on a distant plane. */
const skylineTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const W = 2048, H = 1024; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; const r = mulberry32(9);
    g.clearRect(0, 0, W, H); const hz = g.createLinearGradient(0, 200, 0, 560); hz.addColorStop(0, 'rgba(60,52,58,0)'); hz.addColorStop(0.3, 'rgba(38,34,42,0.95)'); hz.addColorStop(1, '#07090d'); g.fillStyle = hz; g.fillRect(0, 200, W, H - 200);
    for (let x = -30; x < W;) {
      const w = 40 + r() * 110, h = 60 + r() * 270; const top = 560 - h; g.fillStyle = `rgb(${14 + r() * 8},${17 + r() * 8},${24 + r() * 10})`; g.fillRect(x, top, w, H - top);
      for (let wy = top + 10; wy < H - 8; wy += 14) for (let wx = x + 8; wx < x + w - 8; wx += 11) {
        const v = r(); if (v < 0.11) { g.fillStyle = v < 0.035 ? 'rgba(170,200,255,0.9)' : 'rgba(255,200,130,0.85)'; g.fillRect(wx, wy, 5, 6); }
      }
      x += w + 6 + r() * 30;
    }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); return t;
  };
})();

let PLASTER: PBR | null = null; // set by the shot once loaded
const wall = (color: string, rx = 2, ry = 1.5) => <meshStandardMaterial {...tiled(PLASTER, rx, ry)} color={color} roughness={1} />;
const Placed: React.FC<{ obj: THREE.Group | null; at: V3; ry?: number }> = ({ obj, at, ry = 0 }) => obj ? <primitive object={obj} position={at} rotation={[0, ry, 0]} /> : null;

/** `alert`: the same bedroom mid-film at 05:52, when the alert arrives (no fireball); the camera rises from the phone to the dark window. */
export const ShotColdOpen: React.FC<{ dur: number; alert?: boolean }> = ({ dur, alert = false }) => {
  const f = useCurrentFrame();
  const head = meteorHead(FROM, TO, f, T.fly0, T.burst);
  const k = interpolate(f, [T.fly0, T.burst], [0, 1], clamp);
  // fireball light: grows as it nears, peaks at the burst
  const glow = alert ? 0 : interpolate(f, [T.fly0, T.fly0 + 30, T.burst - 30, T.burst - 4, T.burst], [0, 0.25, 0.9, 2.2, 6], clamp);
  const rumble = alert ? 0 : interpolate(f, [T.fly0 + 30, T.burst], [0, 1], { ...clamp, easing: (x) => x * x });
  // the phone buzzes twice
  const buzz = (f < 14 || (f > 30 && f < 44) || (alert && f > 60 && f < 74)) ? Math.sin(f * 9.1) * 0.0012 : 0;
  // camera: on the phone, then up to the window
  const m = ease(alert ? interpolate(f, [70, dur - 10], [0, 1], clamp) : interpolate(f, [34, 118], [0, 1], clamp));
  const push = interpolate(f, [118, T.burst], [0, 1], clamp);
  const sh = shake(f, rumble * 0.012 + (f > T.burst - 10 ? 0.02 : 0), 3);
  const P0: V3 = [0.71, 0.8, 0.6], P1: V3 = alert ? [0.25, 1.55, 2.0] : [0.55, 1.72, 1.5 - push * 0.4];
  const L0: V3 = [0.7, 0.55, 0.39], L1: V3 = [-0.1, 1.45, -2];
  const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // the alert stays tight on the phone: a slow push into the screen as the message arrives (no drift into the dark room)
  const cp = alert ? lerp3(P0, L0, 0.32 * ease(interpolate(f, [0, dur], [0, 1], clamp))) : lerp3(P0, P1, m); const ct = alert ? L0 : lerp3(L0, L1, m);
  const cam = { pos: [cp[0] + sh.o[0], cp[1] + sh.o[1], cp[2] + sh.o[2]] as V3, target: ct, fov: alert ? 34 : keys(f, [34, 118], [42, 50]), roll: sh.roll };
  const ldir = head.clone().normalize();
  const rattle = rumble > 0.4 ? Math.sin(f * 7.3) * 0.004 * rumble : 0;
  const white = alert ? 0 : interpolate(f, [T.burst - 3, T.burst, T.black - 1], [0, 1, 1], clamp);
  const isBlack = !alert && f >= T.black;
  const dawn = alert ? 0.16 : 0.32 + glow * 0.12;
  const spotTarget = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0.3, 0.2, 0.2); return o; }, []);
  // photoreal assets (Poly Haven, CC0): the real city outside, scanned surfaces, real furniture
  const sky = usePHHdri('sunset_jhbcentral'); const floor = usePHTex('wood_floor'); const plaster = usePHTex('painted_plaster_wall');
  const bedG = usePHModel('old_bed_frame'), nsG = usePHModel('painted_wooden_nightstand'), chairG = usePHModel('WoodenChair_01'), plantG = usePHModel('potted_plant_01'), clockG = usePHModel('alarm_clock_01');
  const bed = useMemo(() => fitBase(bedG, 0.95), [bedG]); const ns = useMemo(() => fitBase(nsG, 0.55), [nsG]);
  const chair = useMemo(() => fitBase(chairG, 0.92), [chairG]); const plant = useMemo(() => fitBase(plantG, 1.05), [plantG]); const clock = useMemo(() => fitBase(clockG, 0.075), [clockG]);
  if (!sky || !floor || !plaster || !bed || !ns || !chair || !plant || !clock) return null;
  PLASTER = plaster;
  const skyK = alert ? 0.05 : 0.55 + glow * 0.25;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {!isBlack && (
        <Stage cam={cam} bloom={1.3} bloomThreshold={0.7} background="#05070c">
          {/* the real city outside (a rooftop capture at dawn), and its light on the room */}
          <SkyPhoto tex={sky} radius={4500} k={skyK} rotation={[0, 2.4, 0]} toneMapped />
          <Env tex={sky} k={alert ? 0.04 : 0.22 + glow * 0.05} />
          {!alert && f >= T.fly0 - 2 && <Meteor from={FROM} to={TO} f={f} f0={T.fly0} f1={T.burst} size={60 + k * k * 220} smoke={34} power={2.2 + k * 3} seed={5} wind={[10, 3, 0]} smokeLit={[0.75, 0.6, 0.5]} smokeDark={[0.16, 0.16, 0.2]} />}
          {/* the room: back wall with the window opening, side walls, floor, ceiling */}
          {[[-1.95, 1.5, 2.3, 3.0], [1.95, 1.5, 2.3, 3.0], [0, 0.42, 1.6, 0.84], [0, 2.74, 1.6, 0.52]].map(([x, y, w, h], i) => (
            <mesh key={i} position={[x, y, -2.1]} castShadow receiveShadow><boxGeometry args={[w, h, 0.45]} />{wall('#a49a8e')}</mesh>
          ))}
          {[[-0.79, 1.66, 0.05, 1.66], [0.79, 1.66, 0.05, 1.66], [0, 1.66, 0.045, 1.66], [0, 0.86, 1.62, 0.05], [0, 2.47, 1.62, 0.05]].map(([x, y, w, h], i) => (
            <mesh key={`f${i}`} position={[x, y, -1.95]} castShadow><boxGeometry args={[w, h, 0.07]} /><meshStandardMaterial color="#d9d4ca" roughness={0.8} /></mesh>
          ))}
          {[-0.39, 0.39].map((x) => <mesh key={x} position={[x, 1.665, -1.96 + rattle]}><planeGeometry args={[0.74, 1.56]} /><meshBasicMaterial color="#cfe0ea" transparent opacity={0.06} depthWrite={false} /></mesh>)}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[8, 8]} /><meshStandardMaterial {...tiled(floor, 4, 4)} roughness={1} /></mesh>
          <mesh position={[-2.25, 1.5, 1.0]} castShadow receiveShadow><boxGeometry args={[0.2, 3.2, 6.2]} />{wall('#9a9084')}</mesh>
          <mesh position={[2.25, 1.5, 1.0]} castShadow receiveShadow><boxGeometry args={[0.2, 3.2, 6.2]} />{wall('#9a9084')}</mesh>
          <mesh position={[0, 3.0, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[8, 8]} />{wall('#8a8278')}</mesh>
          {/* corner posts close the seams where back and side walls meet */}
          {[-2.08, 2.08].map((x) => <mesh key={x} position={[x, 1.5, -1.78]} castShadow receiveShadow><boxGeometry args={[0.2, 3.2, 0.3]} />{wall('#8f867b')}</mesh>)}
          {/* a chair and a plant by the window */}
          <Placed obj={chair} at={[0.78, 0, -1.25]} ry={-0.5 + Math.PI} />
          <Placed obj={plant} at={[-1.55, 0, -1.45]} />
          {/* the bed (real frame, made-up mattress), the nightstand with the phone and a clock */}
          <Placed obj={bed} at={[-0.45, 0, 1.0]} ry={Math.PI / 2} />
          <mesh position={[-0.45, 0.5, 1.0]} castShadow receiveShadow><boxGeometry args={[1.35, 0.2, 1.9]} /><meshStandardMaterial color="#d8d3ca" roughness={1} /></mesh>
          <mesh position={[-0.45, 0.66, 0.2]} castShadow receiveShadow><boxGeometry args={[1.0, 0.13, 0.38]} /><meshStandardMaterial color="#ebe6dc" roughness={1} /></mesh>
          <mesh position={[-0.45, 0.62, 1.25]} castShadow receiveShadow><boxGeometry args={[1.42, 0.07, 1.3]} /><meshStandardMaterial color="#5b6576" roughness={1} /></mesh>
          <Placed obj={ns} at={[0.74, 0, 0.42]} ry={Math.PI} />
          <Placed obj={clock} at={[0.93, 0.55, 0.24]} ry={-0.9} />
          <group position={[0.7 + buzz, 0.546, 0.39]} rotation={[0, 0.22, 0]}>
            <mesh castShadow><boxGeometry args={[0.075, 0.009, 0.158]} /><meshStandardMaterial color="#101114" roughness={0.3} metalness={0.4} /></mesh>
            <mesh position={[0, 0.0047, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.069, 0.148]} /><meshBasicMaterial map={phoneTex(alert)} toneMapped={false} color={new THREE.Color(0.95, 0.95, 0.95)} /></mesh>
            <pointLight position={[0, 0.12, 0]} intensity={0.22} distance={2.4} color="#b8c8ff" />
          </group>
          <ambientLight intensity={0.02 + glow * 0.1} color="#ffd2a0" />
          <pointLight position={[0, 1.7, -1.2]} intensity={glow * 1.4} distance={7} decay={1.2} color="#ffc890" />
          {/* the fireball's light through the window: its shadows sweep across the room as it moves */}
          <spotLight position={[ldir.x * 4, 1.66 + ldir.y * 4, -2 + ldir.z * 4]} target={spotTarget} angle={0.42} penumbra={0.25} decay={0} distance={0} intensity={glow * 22} color="#ffe2b8" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-near={0.5} shadow-camera-far={20} shadow-bias={-0.0015} />
          <primitive object={spotTarget} />
        </Stage>
      )}
      <AbsoluteFill style={{ background: '#fffaf0', opacity: isBlack ? 0 : white }} />
      {!isBlack && !alert && <div style={{ position: 'absolute', left: 70, bottom: 56, fontFamily: MONO, fontSize: 34, letterSpacing: 4, color: 'rgba(244,240,232,0.95)', background: 'rgba(5,6,9,0.72)', padding: '6px 14px', textShadow: '0 1px 8px rgba(0,0,0,0.85)', opacity: 1 - white }}>DRAMATIZATION</div>}
      {isBlack && <Lines f={f} dur={dur} />}
    </AbsoluteFill>
  );
};

const Lines: React.FC<{ f: number; dur: number }> = ({ f, dur }) => {
  const show = (a: number, b: number) => interpolate(f, [a, a + 5, b - 6, b], [0, 1, 1, 0], clamp);
  const big = { fontFamily: OSW, fontWeight: 600, fontSize: 92, letterSpacing: 6, color: '#f4f1ea', textAlign: 'center' as const };
  const o1 = show(T.line1, T.line2 - 2), o2 = show(T.line2, T.rewind - 2), o3 = interpolate(f, [T.rewind, T.rewind + 4, dur - 4, dur], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      {/* round 29b: the film now opens on the real one nobody saw; this one is the next one */}
      <div style={{ position: 'absolute', opacity: o1, textAlign: 'center', transform: `scale(${1 + (f - T.line1) * 0.0012})` }}>
        {/* round 32: a question, not a past-tense claim (the cold viewer read "we saw it" as fact) */}
        <div style={{ fontFamily: OSW, fontWeight: 500, fontSize: 56, letterSpacing: 10, color: '#c9c4ba', marginBottom: 6 }}>WHAT IF THE NEXT ONE</div>
        <div style={big}>WAS SEEN SIX HOURS AWAY,</div>
      </div>
      <div style={{ ...big, position: 'absolute', opacity: o2, color: '#ff5a3c', transform: `scale(${1 + (f - T.line2) * 0.0012})` }}>AND WE STILL COULDN'T STOP IT?</div>
      <div style={{ position: 'absolute', opacity: o3, textAlign: 'center' }}>
        <div style={{ fontFamily: OSW, fontWeight: 600, fontSize: 76, letterSpacing: 12, color: '#ffc061', textShadow: '0 0 30px rgba(255,170,60,0.35)' }}>◀◀ 6 HOURS EARLIER</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 6, color: '#d9d3c8', marginTop: 10 }}>OUR STORY · FICTION</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the hook, on real photographs (review round 2)
/**
 * Cut A: a phone lying on a real hotel bed (Poly Haven hotel_room, CC0), buzzing with the alert.
 * Cut B: the same room's window behind sheer curtains; the fireball crosses behind the fabric as a moving, swelling glow
 * that lights the room, until the white-out. `alert`: the 05:52 variant mid-film, cut A only, at night.
 */
const CUT = 74; // round 30: the alert holds 2.5 s (was 1.7: "on screen ~1.5 s"); the fireball, burst and black keep their frames
/** A phone body: a rounded slab (extruded rounded rectangle) with a satin metal rim, lying flat. */
const usePhoneGeo = () => useMemo(() => {
  const w = 0.075, h = 0.158, r = 0.011, sh = new THREE.Shape();
  sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2);
  sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 3, curveSegments: 10 });
  g.rotateX(-Math.PI / 2); g.translate(0, -0.0045, 0); // lie flat; the glass sits at y ≈ +0.003
  return g;
}, []);
const BED_Y = -0.82; // the bed's top surface, below the panorama's camera
const onSurface = (name: PlateName, x: number, y: number, planeY: number): V3 => {
  const I = plateInfo(name); const d = I.f.clone().addScaledVector(I.r, x * I.tx).addScaledVector(I.u, y * I.ty).normalize();
  const t = planeY / d.y; return [d.x * t, planeY, d.z * t];
};
/**
 * Playbook recut. `mode`:
 *  - 'hook': the cold open (alert, curtains, white-out, the two lines, the rewind)
 *  - 'return': the climax goes back to the same room at 07:51 (cut A, cut B, white-out), then plain black (no lines)
 *  - 'after': "the rooms behind them are empty": the same room in the grey light after, seen wider (hotelBed); the phone
 *    still on the bed with its alert, glass across the covers, dust in the air, nobody there
 */
export const ShotColdOpenP: React.FC<{ dur: number; alert?: boolean; mode?: 'hook' | 'return' | 'after' }> = ({ dur, alert = false, mode = 'hook' }) => {
  if (mode === 'after') return <RoomAfter dur={dur} />;
  return <RoomHook dur={dur} alert={alert} mode={mode} />;
};
const RoomHook: React.FC<{ dur: number; alert: boolean; mode: 'hook' | 'return' | 'after' }> = ({ dur, alert, mode }) => {
  const f = useCurrentFrame(); const clean = React.useContext(CleanCtx);
  const bed = useTexFile('assets/ph/plates/hotelPhone.jpg'), env = usePHHdri('hotel_room');
  const win = staticFile('assets/ph/plates/hotelWin.jpg'), mask = staticFile('assets/ph/plates/hotelWin_win.png');
  const isB = !alert && f >= CUT;
  const k = interpolate(f, [T.fly0, T.burst], [0, 1], clamp);
  const glow = alert ? 0 : interpolate(f, [CUT, T.fly0 + 30, T.burst - 30, T.burst - 4, T.burst], [0.05, 0.25, 0.9, 2.2, 4], clamp);
  const rumble = alert ? 0 : interpolate(f, [T.fly0 + 30, T.burst], [0, 1], { ...clamp, easing: (x) => x * x });
  const white = alert ? 0 : interpolate(f, [T.burst - 3, T.burst, T.black - 1], [0, 1, 1], clamp);
  const isBlack = !alert && f >= T.black;
  const buzz = (f < 14 || (f > 30 && f < 44) || (alert && f > 60 && f < 74)) ? Math.sin(f * 9.1) * 0.0016 : 0;
  const phoneAt = useMemo(() => onSurface('hotelPhone', 0.02, -0.08, BED_Y), []);
  const phonePx = toPx('hotelPhone', phoneAt);
  const phoneGeo = usePhoneGeo();
  // the lock screen tells the same time as the countdown: impact is at 08:52 city time, the alert went out at 06:52
  const lockM = 7 * 60 + 52 - (countdownAt(TL.CLOCK, (TL.SHOTS.find((s) => s.id === 'phoneAlert')?.from ?? 0) + f) ?? 120);
  const lockClock = `${String(Math.floor(lockM / 60)).padStart(2, '0')}:${String(lockM % 60).padStart(2, '0')}`;
  const wake = alert ? interpolate(f, [4, 12], [0.55, 1], clamp) : 1; // the screen lights up as the alert lands
  // playbook recut: frame one starts tighter on the phone (it filled ~17% of the width and the rug out-shouted it)
  // round 29b: tighter still, so the alert's headline reads on a phone (it was ~2% of the frame height)
  const pushA = (alert ? 1 : 2.3) + (alert ? 0.14 : 0.1) * ease(interpolate(f, [0, alert ? dur : CUT], [0, 1], clamp));
  // the fireball behind the curtain: from high on the left of the window to low right, swelling as it comes
  const fx = interpolate(k, [0, 1], [0.32, 0.86]) * 1920, fy = interpolate(k, [0, 1], [0.08, 0.5]) * 1080 + Math.sin(k * Math.PI) * 40;
  const fr = 60 + k * k * 520;
  const sh = shake(f, rumble * 8 + (f > T.burst - 10 ? 14 : 0), 3);
  if (!bed || !env) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {!isB && !isBlack && (
        <AbsoluteFill style={{ transform: `scale(${pushA})`, transformOrigin: `${phonePx.x / 19.2}% ${phonePx.y / 10.8}%`, filter: alert ? 'brightness(0.46) contrast(1.2) saturate(0.6) hue-rotate(-12deg)' : 'brightness(0.62) saturate(0.85)' }}>
          <PlateStage name="hotelPhone" plate={bed} k={0.95} bloom={1.1} bloomThreshold={0.85} far={50}>
            <Env tex={env} k={0.7} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BED_Y + 0.001, 0]} receiveShadow><planeGeometry args={[20, 20]} /><shadowMaterial opacity={0.45} /></mesh>
            <group position={[phoneAt[0] + buzz, phoneAt[1] + 0.005, phoneAt[2]]} rotation={[0, 0.5 + Math.PI, 0]}>
              <mesh castShadow geometry={phoneGeo}>
                <meshStandardMaterial attach="material-0" color="#08090b" roughness={0.18} metalness={0.2} />
                <meshStandardMaterial attach="material-1" color="#5a5d63" roughness={0.32} metalness={0.9} />
              </mesh>
              <mesh position={[0, 0.0052, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.067, 0.146]} /><meshBasicMaterial map={phoneTex(alert, alert ? lockClock : undefined)} toneMapped={false} color={new THREE.Color(...[1, 1, 1].map((v) => v * (alert ? 1.0 : 1.4) * wake) as [number, number, number])} /></mesh>
              {alert && <pointLight position={[0, 0.06, 0]} intensity={0.5 * wake} distance={0.7} decay={2} color="#c9d8ff" />}
            </group>
            <directionalLight position={[2, 3, -1]} intensity={0.6} color="#dfe6f2" castShadow shadow-mapSize={[1024, 1024]} />
          </PlateStage>
        </AbsoluteFill>
      )}
      {/* the screen's light on the bedding */}
      {!isB && !isBlack && !alert && <AbsoluteFill style={{ background: `radial-gradient(circle at ${phonePx.x}px ${phonePx.y}px, rgba(190,210,255,0.16) 0px, rgba(190,210,255,0) 620px)`, mixBlendMode: 'screen' }} />}
      {!isB && !isBlack && !alert && <AbsoluteFill style={{ background: `radial-gradient(ellipse 620px 520px at 960px ${phonePx.y}px, rgba(0,0,0,0) 40%, rgba(2,2,4,0.72) 100%)` }} />}
      {/* at night the screen is the only light: a cool pool on the sheets around it, the rest of the bed falling away to black */}
      {!isB && alert && <>
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 420px 360px at ${phonePx.x}px ${phonePx.y}px, rgba(150,180,255,${0.2 * wake}) 0px, rgba(120,150,230,${0.06 * wake}) 55%, rgba(0,0,0,0) 100%)`, mixBlendMode: 'screen' }} />
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 760px 560px at ${phonePx.x}px ${phonePx.y}px, rgba(0,0,0,0) 35%, rgba(2,3,6,0.6) 100%)` }} />
      </>}
      {isB && !isBlack && (
        <AbsoluteFill style={{ transform: `translate(${sh.o[0]}px, ${sh.o[1]}px) rotate(${sh.roll * 18}deg) scale(${1.03 + (f - CUT) * 0.0004 + Math.abs(sh.roll * 18) * 0.0311 + (Math.abs(sh.o[0]) + Math.abs(sh.o[1])) / 520})` }}>{/* round 29f: overscan follows the shake (its roll showed the frame edge at the burst) */}
          <Img src={win} style={{ position: 'absolute', width: 1920, height: 1080, filter: `brightness(${0.42 + glow * 0.32}) saturate(${0.8 + glow * 0.1}) sepia(${Math.min(0.35, glow * 0.12)})` }} />
          {/* light through the sheer curtains: the fireball as a moving glow behind the fabric, a smear along its path */}
          <AbsoluteFill style={{ WebkitMaskImage: `url(${mask})`, maskImage: `url(${mask})`, WebkitMaskSize: '1920px 1080px', maskSize: '1920px 1080px', mixBlendMode: 'screen' }}>
            <AbsoluteFill style={{ background: `radial-gradient(circle at ${fx}px ${fy}px, rgba(255,250,235,${Math.min(1, 0.5 + glow * 0.5)}) 0px, rgba(255,214,150,${Math.min(0.9, 0.2 + glow * 0.35)}) ${fr * 0.35}px, rgba(255,160,80,0) ${fr * 1.6}px)` }} />
            <div style={{ position: 'absolute', left: fx - 900, top: fy - 70, width: 900, height: 140, transform: 'rotate(18deg)', transformOrigin: '100% 50%', background: `linear-gradient(90deg, rgba(255,190,120,0) 0%, rgba(255,210,160,${0.25 * Math.min(1, glow)}) 70%, rgba(255,240,220,${0.6 * Math.min(1, glow)}) 100%)`, filter: 'blur(22px)', opacity: k > 0 ? 1 : 0 }} />
            <AbsoluteFill style={{ background: '#ffe9c8', opacity: Math.min(0.75, glow * 0.18) }} />
          </AbsoluteFill>
          {/* the whole room catching it */}
          <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${fx}px ${fy}px, rgba(255,200,140,${Math.min(0.55, glow * 0.14)}) 0%, rgba(255,170,100,${Math.min(0.3, glow * 0.07)}) 60%, rgba(0,0,0,0) 100%)`, mixBlendMode: 'screen' }} />
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ background: '#fffaf0', opacity: isBlack ? 0 : white }} />
      {!isBlack && !clean && <div style={{ position: 'absolute', left: 70, bottom: 56, fontFamily: MONO, fontSize: 34, letterSpacing: 4, color: 'rgba(244,240,232,0.95)', background: 'rgba(5,6,9,0.72)', padding: '6px 14px', textShadow: '0 1px 8px rgba(0,0,0,0.85)', opacity: 1 - white }}>{alert ? 'DRAMATIZATION · NOT A REAL ALERT' : 'DRAMATIZATION'}</div>}
      {isBlack && mode === 'hook' && !clean && <Lines f={f} dur={dur} />}
    </AbsoluteFill>
  );
};

/** 32, after: frame one again (the same plate, the same phone), in the flat grey daylight after: the alert still on the
 * screen, fine glass glinting across the cover, dust in the air, nobody there. A slow pull back. */
const RoomAfter: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const bed = useTexFile('assets/ph/plates/hotelPhone.jpg'), env = usePHHdri('hotel_room');
  const phoneGeo = usePhoneGeo();
  const phoneAt = useMemo(() => onSurface('hotelPhone', 0.02, -0.08, BED_Y), []);
  const phonePx = toPx('hotelPhone', phoneAt);
  // fine glass: small thin splinters lying on the cover, a few larger pieces; mostly seen as glints
  const shards = useMemo(() => {
    const R = mulberry32(32); const out: { at: V3; ry: number; tilt: number; geo: THREE.ShapeGeometry }[] = [];
    for (let i = 0; i < 55; i++) {
      const x = -0.95 + 1.9 * R(), y = -0.9 + 1.8 * R();
      if (Math.abs(x - 0.02) < 0.2 && Math.abs(y + 0.08) < 0.42) continue; // not on the phone
      const at = onSurface('hotelPhone', x, y, BED_Y + 0.0015);
      const sz = 0.002 + 0.011 * Math.pow(R(), 2.6), n = 3 + Math.floor(R() * 2), sh = new THREE.Shape();
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + R() * 0.8, r = sz * (0.4 + R()); const px = Math.cos(a) * r, py = Math.sin(a) * r * (0.25 + 0.6 * R()); if (k === 0) sh.moveTo(px, py); else sh.lineTo(px, py); }
      out.push({ at, ry: R() * Math.PI * 2, tilt: (R() - 0.5) * 0.5, geo: new THREE.ShapeGeometry(sh) });
    }
    return out;
  }, []);
  const motes = useMemo(() => { const R = mulberry32(7); return Array.from({ length: 50 }, () => ({ x: R() * 1920, y: R() * 1080, r: 0.8 + R() * 2.2, v: 0.12 + R() * 0.3, ph: R() * 6.28 })); }, []);
  const u = ease(Math.min(1, f / Math.max(1, dur - 1)));
  const push = 1.62 - 0.12 * u; // from frame one's framing, pulling slowly back
  const fade = interpolate(f, [0, 8], [0, 1], clamp);
  if (!bed || !env) return null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: `${phonePx.x / 19.2}% ${phonePx.y / 10.8}%`, opacity: fade, filter: 'brightness(0.9) saturate(0.5) contrast(1.04) hue-rotate(-8deg)' }}>
        <PlateStage name="hotelPhone" plate={bed} k={0.95} bloom={1.1} bloomThreshold={0.86} far={50}>
          <Env tex={env} k={0.9} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BED_Y + 0.001, 0]} receiveShadow><planeGeometry args={[20, 20]} /><shadowMaterial opacity={0.3} /></mesh>
          <group position={[phoneAt[0], phoneAt[1] + 0.005, phoneAt[2]]} rotation={[0, 0.5 + Math.PI, 0]}>
            <mesh castShadow geometry={phoneGeo}>
              <meshStandardMaterial attach="material-0" color="#08090b" roughness={0.18} metalness={0.2} />
              <meshStandardMaterial attach="material-1" color="#5a5d63" roughness={0.32} metalness={0.9} />
            </mesh>
            <mesh position={[0, 0.0052, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.067, 0.146]} /><meshBasicMaterial map={phoneTex(true, '07:55')} toneMapped={false} color={new THREE.Color(1.0, 1.0, 1.0)} /></mesh>
            {/* a crack across the glass of the phone itself, from a piece that hit it */}
            <mesh position={[0.012, 0.0056, -0.03]} rotation={[-Math.PI / 2, 0, 0.7]}><planeGeometry args={[0.07, 0.0009]} /><meshBasicMaterial color="#cfd6de" transparent opacity={0.55} toneMapped={false} /></mesh>
          </group>
          {shards.map((s, i) => (
            <mesh key={i} geometry={s.geo} position={s.at} rotation={[-Math.PI / 2 + s.tilt, 0, s.ry]} castShadow>
              <meshStandardMaterial color="#f4f8fb" roughness={0.02} metalness={0.7} transparent opacity={0.16} side={THREE.DoubleSide} envMapIntensity={3} />
            </mesh>
          ))}
          <directionalLight position={[-3, 2.5, -1]} intensity={1.1} color="#e8eef6" castShadow shadow-mapSize={[1024, 1024]} />
        </PlateStage>
      </AbsoluteFill>
      {/* grey daylight from the broken window (screen left), dust hanging in it */}
      <AbsoluteFill style={{ opacity: fade }}>
        <AbsoluteFill style={{ background: 'linear-gradient(105deg, rgba(220,226,235,0.2) 0%, rgba(220,226,235,0) 50%)', mixBlendMode: 'screen' }} />
        {motes.map((m, i) => <div key={i} style={{ position: 'absolute', left: m.x + Math.sin(f * 0.02 + m.ph) * 14, top: (m.y - f * m.v + 1080) % 1080, width: m.r * 2, height: m.r * 2, borderRadius: '50%', background: 'rgba(235,232,225,0.28)', filter: 'blur(1px)' }} />)}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
