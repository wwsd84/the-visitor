#!/usr/bin/env python3
"""Find and repair one-frame flashes in rendered shots.

SwiftShader occasionally hands the bloom pass a bad pixel (NaN/Inf) on a random frame; bloom spreads it into a bright
blob for exactly one frame. It does not reproduce: the same frame rendered again is clean. So: detect frames that are
locally brighter than BOTH neighbours over a blob-sized area, render those frames again as stills, and splice in the
ones that come back clean. A spike that the re-render reproduces is content (a pane breaking on a frame) and stays. The shot is re-encoded with the
same x264 settings as the renderer, so it still concatenates with stream copy.

    python3 scripts/deflash.py out/v2_hi [shotId ...]      # check (and repair) all shots, or the ones named
    python3 scripts/deflash.py out/v2_hi --dry [shotId ...]  # report only
Env: COMP (default SixHours), TL (default src/v2/timeline.ts), SCALE (default 1.3333333333333333).
"""
import json, os, re, shutil, subprocess, sys, tempfile
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FF = 'ffmpeg'  # the system build (the renderer's own has no rawvideo); x264 defaults match the renderer's, so shots still concat
SW, SH = 120, 68  # detection scale: each cell averages ~21x21 px of the 1440p frame, so stars, grain and small moving
# things wash out and only a blob-sized brightening survives
THRESH = 80  # a cell this much brighter than in BOTH neighbouring frames (measured: bloom flashes 105-250, motion < 70)


def small_frames(path):
    p = subprocess.Popen([FF, '-v', 'error', '-i', path, '-vf', f'scale={SW}:{SH}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    n = SW * SH * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n: break
        yield np.frombuffer(b, np.uint8).reshape(SH, SW, 3).astype(np.int16).mean(-1)
    p.wait()


def flash_score(prev, cur, nxt):
    return float(np.minimum(cur - prev, cur - nxt).max())


def detect(path):
    fr = list(small_frames(path))
    hits = [i for i in range(1, len(fr) - 1) if flash_score(fr[i - 1], fr[i], fr[i + 1]) > THRESH]
    # a flash lasts one frame (two or three when they land back to back); a longer run is something bright moving fast
    # (hits up to 2 frames apart are grouped, so a blinking element or a run with gaps is not taken for flashes)
    runs, keep = [], []
    for i in hits:
        if runs and i - runs[-1][-1] <= 2: runs[-1].append(i)
        else: runs.append([i])
    for r in runs:
        if r[-1] - r[0] <= 2: keep += r
    return fr, keep


def main():
    args = sys.argv[1:]
    outdir = args.pop(0)
    dry = '--dry' in args
    ids = [a for a in args if a != '--dry']
    tl = open(os.path.join(ROOT, os.environ.get('TL', 'src/v2/timeline.ts'))).read()
    shots = json.loads(re.search(r'SHOTS = (\[.*?\]);', tl).group(1))
    scale = float(os.environ.get('SCALE', '1.3333333333333333'))
    W, H = round(1920 * scale), round(1080 * scale)
    fsz = W * H * 3 // 2  # yuv420p
    for k, s in enumerate(shots):
        if ids and s['id'] not in ids: continue
        path = os.path.join(outdir, f"{k:02d}_{s['id']}.mp4")
        if not os.path.exists(path): print(f"{os.path.basename(path)}: missing"); continue
        small, hits = detect(path)
        print(f"{os.path.basename(path)}: {len(small)} frames, flashes at {hits}" if hits else f"{os.path.basename(path)}: clean", flush=True)
        if not hits or dry: continue
        tmp = tempfile.mkdtemp(prefix='deflash_', dir=os.path.join(ROOT, 'out'))
        try:
            env = dict(os.environ, COMP=os.environ.get('COMP', 'SixHours'), FMT='png')
            subprocess.run(['node', 'scripts/stills.mjs', tmp, str(scale)] + [str(s['from'] + i) for i in hits], cwd=ROOT, env=env, check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            repl = {}
            for i in hits:
                png = os.path.join(tmp, f"{s['from'] + i}.png")
                yuv = subprocess.run([FF, '-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'yuvj420p', '-'], capture_output=True, check=True).stdout
                sm = subprocess.run([FF, '-v', 'error', '-i', png, '-vf', f'scale={SW}:{SH}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
                sm = np.frombuffer(sm, np.uint8).reshape(SH, SW, 3).astype(np.int16).mean(-1)
                ok = len(yuv) == fsz and flash_score(small[i - 1], sm, small[i + 1]) <= THRESH
                repl[i] = yuv if ok else None
                print(f"  frame {i}: {'re-rendered clean: replaced' if ok else 'the re-render shows it too: content (a cut, a pane breaking), kept'}", flush=True)
            repl = {i: y for i, y in repl.items() if y is not None}
            if not repl: continue
            # stream the shot through, swapping the bad frames, and re-encode with the renderer's settings
            dec = subprocess.Popen([FF, '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'yuvj420p', '-'], stdout=subprocess.PIPE)
            part = path + '.deflash.mp4'
            enc = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuvj420p', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                                    '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuvj420p', '-video_track_timescale', '90000', '-movflags', '+faststart', part],
                                   stdin=subprocess.PIPE)
            prev = None; cur = dec.stdout.read(fsz); i = 0
            while len(cur) == fsz:
                nxt = dec.stdout.read(fsz)
                out = cur
                if i in repl: out = repl[i]
                enc.stdin.write(out)
                prev, cur, i = cur, nxt, i + 1
            enc.stdin.close(); enc.wait(); dec.wait()
            if enc.returncode != 0 or i != len(small): raise RuntimeError(f'encode failed ({enc.returncode}, {i} frames)')
            _, left = detect(part)
            os.replace(part, path)
            print(f"  repaired; remaining flashes: {left or 'none'}", flush=True)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
