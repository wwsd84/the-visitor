"""Six Hours: vertical Shorts (1080x1920), cut from a clean render of the film (the SixHoursClean composition: the picture
without the film's clock, cards and tags), with text set for a phone: word-timed captions, the key numbers, a legible
truth tag per segment, the title and a call to action naming the film at the top, clear of the Shorts buttons (right
15%) and the caption/title area (bottom 20%).

Called from make_shorts.py (VIDEO=v2). Each segment: (a, b, mode, x0, x1, tag) in film seconds; mode 'full' crops a 9:16
column (its centre panning from x0 to x1, as fractions of the width), 'square' a 1:1 block set high in the frame, 'fit'
the whole 16:9 frame on black. Texts: (a, b, text, style) in film seconds, drawn while their segment plays."""
import glob, json, os, re, shutil, subprocess

FPS = 30
CLEAN = 'out/v2_clean'
SCALE = 4 / 3  # the clean render's scale: 2560x1440, the film's delivery size
W, H = 2560, 1440
D = 'story/video2-six-hours/'

# round 29d: short 3 opens on DART's real still (Dimorphos, then Didymos and OURS · 3 HOURS); short 2 drops 04:52
# round 30: retimed (-0.6 s after the title); short 1 ends on the real SOHO footage; short 3 sets DART's and our numbers as
# cards (the film's own collided with the captions) and its second segment is now the city.
# round 29f: retimed to the round-29f timeline; short 1 opens on the trail photo and the real dashcam, short 3 ends on the new climax
# (was: round 29c: retimed to the round-29c timeline (chapter I is 3.6 s shorter); short 3 opens on the real DART footage
SHORTS = [
  dict(name='short1_nobody_saw_it', title='THE ONE NOBODY SAW', segs=[
      (89.80, 93.67, 'full', 0.52, 0.60, 'REAL PHOTO · CHELYABINSK, 2013'),
      (93.67, 101.87, 'full', 0.36, 0.46, 'REAL FOOTAGE · YEKATERINBURG, 2013'),  # round 35: security camera
      (101.87, 108.17, 'full', 0.40, 0.50, 'REAL PHOTO · CHELYABINSK, 2013'),
      (108.20, 111.63, 'full', 0.62, 0.60, 'RECONSTRUCTION · REAL PHOTO, WINDOW DRAWN'),  # round 32: shot 10 is Alishevskikh's dawn photo
      (111.63, 122.43, 'full', 0.30, 0.36, 'REAL PHOTO · CHELYABINSK, 2013'),
      (122.43, 131.77, 'full', 0.10, 0.70, 'DIAGRAM · NOT TO SCALE'),
      (131.77, 137.16, 'full', 0.50, 0.50, 'REAL FOOTAGE · SOHO (ESA & NASA), 2011'),
    ], texts=[(125.9, 128.6, 'IT CAME OUT OF THE SUN.', 'card'), (133.3, 137.16, 'A COMET SHOWS UP.\\NA DARK ROCK\\NWOULD NOT.', 'card')]),
  dict(name='short2_if_your_phone_said_this', title='IF YOUR PHONE SAID THIS', segs=[
      (4.0, 5.67, 'full', 0.50, 0.50, 'DRAMATIZATION'),
      (5.67, 10.0, 'full', 0.40, 0.74, 'DRAMATIZATION'),
      (10.0, 14.0, 'full', 0.50, 0.50, None),
      (14.0, 20.4, 'full', 0.70, 0.70, 'DRAMATIZATION · OUR STORY'),  # round 32: the story's own blink (the real 2014 AA frames are gone from 02)
      (0.0, 3.5, 'full', 0.33, 0.36, 'REAL FOOTAGE · CHELYABINSK, 2013'),
      (33.0, 35.6, 'fit', 0, 0, None),  # round 30: the title is 2.6 s
    ], texts=[(10.13, 11.53, 'WHAT IF THE NEXT ONE WAS\\NSEEN SIX HOURS AWAY,', 'card'), (11.6, 12.87, 'AND WE STILL\\NCOULDN’T STOP IT?', 'cardRed'),
              (12.93, 14.0, '◀◀ 6 HOURS EARLIER', 'cardAmber'), (14.27, 17.4, 'OUR STORY\\NBEGINS HERE', 'note'),
              (0.6, 3.5, 'THIS ONE WAS REAL.\\NNOBODY SAW IT COMING.', 'card')]),
  dict(name='short3_nothing_to_send', title='NOTHING TO SEND', segs=[
      (208.60, 217.30, 'full', 0.78, 0.74, 'REAL IMAGE · DART, 2022'),  # round 31: shot 20 is the to-scale timeline; DART's image sits top right
      (217.30, 222.40, 'full', 0.85, 0.86, 'DRAMATIZATION'),  # the loupe on the 3-hour sliver
      (223.30, 228.30, 'full', 0.45, 0.68, 'DRAMATIZATION · REAL TIME-LAPSE STANDS IN'),
      (228.30, 233.30, 'full', 0.30, 0.50, 'DRAMATIZATION · NOT A REAL ALERT'),
      (233.30, 237.36, 'full', 0.50, 0.50, 'REAL PHOTO · AN INNER CORRIDOR'),  # round 33: 22's second half
      (237.40, 243.03, 'full', 0.46, 0.55, 'DRAMATIZATION · THE PREDICTION'),  # round 34: 23 is the corridor countdown
      (243.50, 251.10, 'full', 0.50, 0.50, 'DRAMATIZATION · REAL 2013 FOOTAGE STANDS IN'),
    ], texts=[(212.40, 217.30, 'DART’S FLIGHT:\\N10 MONTHS', 'cardAmber'), (217.50, 222.40, 'CERTAIN TO IMPACT:\\N3 HOURS', 'cardRed'),
              (223.46, 228.30, 'IMPACT IN 2½ HOURS', 'note'), (237.53, 243.03, 'IMPACT IN 10 MINUTES', 'note'),
              (249.90, 251.10, 'THE FULL STORY:\\NSIX HOURS', 'card')]),
]


def tl():
    t = open('src/v2/timeline.ts').read()
    g = lambda k: json.loads(re.search(k + r'.*?= (\[.*?\]);\n', t, re.S).group(1))
    return g('SHOTS'), g('CARDS')


def words():
    """Every spoken word with its film time: (t0, t1, word)."""
    W_ = {w['line']: w['words'] for w in json.load(open(D + 'words.json'))}
    out = []
    for p in json.load(open(D + 'placement.json')):
        for w, a, b in W_.get(p['line'], []):
            if w.startswith('-') and out: out[-1] = (out[-1][0], p['at'] + b, out[-1][2] + w); continue
            out.append((p['at'] + a, p['at'] + b, w))
    return out


def clean_ranges(segs):
    """Render (once) the clean picture for each segment, padded by a few frames."""
    os.makedirs(CLEAN, exist_ok=True)
    if os.environ.get('SHORTS_SRC'):  # layout tests: cut from a finished film file instead
        for _ in segs: yield os.environ['SHORTS_SRC'], 0.0
        return
    for a, b, *_ in segs:
        fa, fb = max(0, round(a * FPS) - 2), round(b * FPS) + 2
        f = f'{CLEAN}/{fa:05d}_{fb:05d}.mp4'
        if not os.path.exists(f):
            subprocess.run(['npx', 'remotion', 'render', 'SixHoursClean', f + '.part.mp4', f'--frames={fa}-{fb}', '--muted', '--crf=16', '--log=error',
                            '--timeout=300000', f'--scale={SCALE}', '--concurrency=3'], check=True)
            os.replace(f + '.part.mp4', f)
            # each render bundles a full copy of public/ (gigabytes) and can leave it behind
            for b in glob.glob('/tmp/remotion-webpack-bundle-*'): shutil.rmtree(b, ignore_errors=True)
        yield f, fa / FPS


def ass_time(t):
    t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h}:{m:02d}:{s:05.2f}'


ASS_HEAD = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Title,Oswald,84,&H00F4F1EA,&H000000FF,&H00000000,&H96000000,0,0,0,0,100,100,3,0,1,4,2,8,60,60,150,1
Style: CTA,Oswald,46,&H004AB2FF,&H000000FF,&H00000000,&H96000000,0,0,0,0,100,100,4,0,1,3,1,8,60,60,262,1
Style: Cap,Oswald,78,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,1,0,1,6,2,2,90,170,470,1
Style: Tag,Oswald,38,&H00F2F2F2,&H000000FF,&H1A08080A,&H1A08080A,0,0,0,0,100,100,3,0,3,10,0,7,60,60,360,1
Style: Pop,Oswald,190,&H00F4F1EA,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,2,0,1,7,3,5,60,170,0,1
Style: PopL,Oswald,54,&H004AB2FF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,5,0,1,4,2,5,60,170,0,1
Style: Card,Oswald,104,&H00F4F1EA,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,3,0,1,6,2,5,70,170,0,1
Style: CardRed,Oswald,104,&H003C5AFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,3,0,1,6,2,5,70,170,0,1
Style: CardAmber,Oswald,84,&H004AB2FF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,4,0,1,6,2,5,70,170,0,1
Style: Note,Oswald,64,&H00F4F1EA,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,3,0,1,5,2,8,60,170,560,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def build(film, mix, outdir, S_, GRAIN, norm):
    shots, cards = tl()
    W_ = words()
    pops = [c for c in cards if c['type'] == 'pop']
    for sh in SHORTS:
        segs = sh['segs']; srcs = list(clean_ranges(segs))
        # ---- picture and sound, segment by segment
        fc, ins, k = [], [], 0
        offs, acc = [], 0.0
        for (a, b, mode, x0, x1, tag), (src, s0) in zip(segs, srcs):
            d = b - a; offs.append(acc); acc += d
            ins += ['-ss', f'{a - s0:.3f}', '-t', f'{d:.3f}', '-i', src, '-ss', f'{a:.3f}', '-t', f'{d:.3f}', '-i', mix]
            if mode == 'full':
                cw = round(H * 9 / 16 / 2) * 2
                xe = f"max(0,min({W - cw},({x0}+({x1 - x0})*t/{d:.3f})*{W}-{cw // 2}))"
                v = f"crop={cw}:{H}:'{xe}':0,scale=1080:1920:flags=lanczos"
            elif mode == 'square':
                xe = f"max(0,min({W - H},({x0}+({x1 - x0})*t/{d:.3f})*{W}-{H // 2}))"
                v = f"crop={H}:{H}:'{xe}':0,scale=1080:1080:flags=lanczos,pad=1080:1920:0:330:black"
            else:
                v = "scale=1080:-2:flags=lanczos,pad=1080:1920:0:(oh-ih)/2:black"
            fc.append(f"[{2 * k}:v]{v},setsar=1,fps={FPS},format=yuv420p[v{k}];[{2 * k + 1}:a]afade=t=in:d=0.012,afade=t=out:st={d - 0.012:.3f}:d=0.012[a{k}]")
            k += 1
        total = acc
        fc.append(''.join(f'[v{i}][a{i}]' for i in range(k)) + f'concat=n={k}:v=1:a=1[vc][ac]')
        # ---- text
        film2short = lambda t: next((offs[i] + t - a for i, (a, b, *_) in enumerate(segs) if a <= t < b), None)
        ev = [f'Dialogue: 1,{ass_time(0)},{ass_time(total)},Title,,0,0,0,,{sh["title"]}',
              f'Dialogue: 1,{ass_time(0)},{ass_time(total)},CTA,,0,0,0,,FULL FILM · SIX HOURS · ON THE CHANNEL']
        for i, (a, b, mode, x0, x1, tag) in enumerate(segs):
            if tag: ev.append(f'Dialogue: 1,{ass_time(offs[i])},{ass_time(offs[i] + b - a)},Tag,,0,0,0,,{tag}')
        # captions: up to three words, broken at punctuation, each on until the next
        ws = [(film2short(t0), film2short(t0) + (t1 - t0), w) for t0, t1, w in W_ if film2short(t0) is not None]
        chunks, cur = [], []
        for w in ws:
            cur.append(w)
            if len(cur) == 3 or re.search(r'[.,:;?!…]$', w[2]): chunks.append(cur); cur = []
        if cur: chunks.append(cur)
        for j, c in enumerate(chunks):
            t0 = c[0][0]; t1 = min(c[-1][1] + 0.35, chunks[j + 1][0][0] if j + 1 < len(chunks) else total)
            seg_end = next(offs[i] + b - a for i, (a, b, *_) in enumerate(segs) if offs[i] <= t0 < offs[i] + b - a)
            ev.append(f'Dialogue: 2,{ass_time(t0)},{ass_time(min(t1, seg_end))},Cap,,0,0,0,,{" ".join(x[2] for x in c).upper()}')
        # the film's number pops, set large in the middle of the frame
        for p in pops:
            t = film2short(p['from'] / FPS)
            if t is None: continue
            te = min(t + (p['to'] - p['from']) / FPS, total)
            ev.append(f'Dialogue: 3,{ass_time(t)},{ass_time(te)},Pop,,0,0,0,,{{\\pos(500,760)\\fad(120,200)}}{p["value"]}')
            ev.append(f'Dialogue: 3,{ass_time(t)},{ass_time(te)},PopL,,0,0,0,,{{\\pos(500,900)\\fad(120,200)}}{p["label"]}' + (f'\\N{p["sub"]}' if p.get('sub') else ''))
        for a, b, text, style in sh['texts']:
            t = film2short(a)
            if t is None: continue
            ev.append(f'Dialogue: 4,{ass_time(t)},{ass_time(t + b - a)},{style[0].upper() + style[1:]},,0,0,0,,{{\\fad(80,120)}}{text}')
        ass = f'{outdir}/{sh["name"]}.ass'
        open(ass, 'w').write(ASS_HEAD + '\n'.join(ev) + '\n')
        fc.append(f"[vc]subtitles={ass}:fontsdir=public/fonts,{GRAIN}[v];[ac]afade=t=out:st={total - 0.3:.3f}:d=0.3[a]")
        out = f'{outdir}/{sh["name"]}.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]',
                        '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
                        '-movflags', '+faststart', out], check=True)
        norm(out)
        print('short', sh['name'], round(total, 1), 's')
