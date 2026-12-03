#!/usr/bin/env python3
"""Cut three vertical Shorts (1080x1920) and a 20-second teaser (16:9) from the finished film.
Shorts: the 16:9 frame sits in the middle over a blurred, enlarged copy of itself, with a hook title on top
and a call to the full film at the bottom. Usage: make_shorts.py film.mp4 mix.m4a outdir"""
import json, os, re, subprocess, sys
film, mix, outdir = sys.argv[1:4]
os.makedirs(outdir, exist_ok=True)
FPS = 30
VIDEO = os.environ.get('VIDEO', 'v1')  # v1: The Visitor, v2: Six Hours
t = open('src/v2/timeline.ts' if VIDEO == 'v2' else 'src/full/timeline.ts').read()
S = {s['id']: s for s in json.loads(re.search(r'SHOTS = (\[.*?\]);', t).group(1))}
st = lambda i: S[i]['from'] / FPS
en = lambda i: (S[i]['from'] + S[i]['dur']) / FPS
FONT = 'public/fonts/Oswald-600.ttf'

def esc(x): return x.replace(':', r'\:').replace("'", r"’")

def norm(path):
    """Bring a finished clip to -14 LUFS (YouTube's target), true peak at most -1 dB, video untouched."""
    m = subprocess.run(['ffmpeg', '-nostdin', '-i', path, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
    af = (f"loudnorm=I=-14:TP=-1:LRA=11:linear=true:measured_I={j['input_i']}:measured_TP={j['input_tp']}"
          f":measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}")
    tmp = path + '.tmp.mp4'
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', path, '-af', af, '-ar', '48000', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
                    '-movflags', '+faststart', tmp], check=True)
    os.replace(tmp, path)

# the same fine film grain as the main film's final encode (finish_delivery.sh): one texture over CG and photographs
GRAIN = 'noise=c0s=4:c0f=t+u' if VIDEO == 'v2' else 'null'

def short(name, a, b, title, sub, fit=False):
    """fit: show the whole 16:9 width (for shots whose content runs to the frame edges: diagrams, the filmstrip)."""
    d = b - a
    fg = 'scale=1080:-2' if fit else 'scale=1512:-2,crop=1080:ih'
    vf = (f"[0:v]split=2[bg][fg];"
          f"[bg]scale=-2:1920,crop=1080:1920,boxblur=24:2,eq=brightness=-0.12[bgb];"
          f"[fg]{fg},format=yuva420p,geq=lum='p(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*min(1,min(X,W-1-X)/90)'[fgs];"
          f"[bgb][fgs]overlay=(W-w)/2:(H-h)/2,"
          f"drawtext=fontfile={FONT}:text='{esc(title)}':fontsize=84:fontcolor=white:x=(w-text_w)/2:y=300:shadowcolor=black@0.8:shadowx=0:shadowy=4,"
          f"drawtext=fontfile={FONT}:text='{esc(sub)}':fontsize=40:fontcolor=0xffb24a:x=(w-text_w)/2:y=h-360,"
          f"fade=t=in:d=0.3,fade=t=out:st={d - 0.6}:d=0.6,{GRAIN}[v]")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-t', str(d), '-i', film, '-ss', str(a), '-t', str(d), '-i', mix,
                    '-filter_complex', vf, '-map', '[v]', '-map', '1:a', '-af', f'afade=t=in:d=0.2,afade=t=out:st={d - 0.8}:d=0.8',
                    '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
                    '-movflags', '+faststart', f'{outdir}/{name}.mp4'], check=True)
    norm(f'{outdir}/{name}.mp4')
    print('short', name, round(d, 1), 's')

if VIDEO == 'v2':
    # every v2 Short shows the whole width: the film's captions, file cards and labels sit near the frame edges, and a centre
    # crop cut them ("306 DAYS" read "6 DAYS")
    short('short1_nobody_saw_it', st('chelyabinsk'), en('blindSun'), 'THE ONE NOBODY SAW', 'FULL FILM ON THE CHANNEL', fit=True)
    short('short2_looked_like_a_star', st('headOn'), en('okMiss'), 'IT LOOKED LIKE A STAR', 'FULL FILM ON THE CHANNEL', fit=True)
    short('short3_nothing_to_send', st('dartCompare'), en('phoneAlert'), 'NOTHING TO SEND', 'FULL FILM ON THE CHANNEL', fit=True)
    short('short4_if_your_phone_said_this', st('coldOpen'), en('dashcam'), 'IF YOUR PHONE SAID THIS', 'FULL FILM ON THE CHANNEL', fit=True)
else:
    short('short1_star_that_moved', st('eyeMoved'), st('title'), 'THIS STAR MOVED', 'FULL FILM ON THE CHANNEL')
    short('short2_spaghettification', st('spaghetti'), en('spaghetti'), 'STRETCHED APART', 'FULL FILM ON THE CHANNEL')
    short('short3_sky_bends', st('skyBends'), en('rooftops'), 'THE SKY ITSELF BENDS', 'FULL FILM ON THE CHANNEL')

# Teaser: six beats, hard cuts, ending on the title.
beats = ([('coldOpen', 0.1, 2.4), ('coldOpen', 3.6, 2.2), ('dashcam', 1.2, 2.6), ('airburst', 0.4, 2.8), ('shockwave', 5.0, 2.4), ('tunguska', 6.3, 2.6), ('title', 0.2, 4.5)] if VIDEO == 'v2'
         else [('flash', 0.0, 3.0), ('eyeRing', 3.0, 3.0), ('reveal', 1.5, 3.0), ('city', 2.0, 3.0), ('skyBends', 4.0, 4.0), ('title', 0.5, 4.0)])
parts, inputs = [], []
for k, (sid, off, d) in enumerate(beats):
    a = st(sid) + off
    inputs += ['-ss', str(a), '-t', str(d), '-i', film, '-ss', str(a), '-t', str(d), '-i', mix]
    parts.append(f'[{2 * k}:v][{2 * k + 1}:a]')
g = ''.join(parts) + f'concat=n={len(beats)}:v=1:a=1[vc][a];[vc]{GRAIN}[v]'
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', g, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '19',
                '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', f'{outdir}/teaser.mp4'], check=True)
norm(f'{outdir}/teaser.mp4')
print('teaser', sum(b[2] for b in beats), 's')
