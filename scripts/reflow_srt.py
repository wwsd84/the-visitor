#!/usr/bin/env python3
"""Reflow SRT files to broadcast style: at most 42 characters per line and 2 lines per cue.
Long cues are split into consecutive cues, timed in proportion to their text. Usage: reflow_srt.py FILE..."""
import re, sys, textwrap
def t2s(t): h, m, s = t.replace(',', '.').split(':'); return int(h) * 3600 + int(m) * 60 + float(s)
def s2t(x):
    ms = round(x * 1000); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'
for path in sys.argv[1:]:
    blocks = [b for b in open(path, encoding='utf-8').read().strip().split('\n\n') if b.strip()]
    out = []
    for b in blocks:
        lines = b.split('\n'); a, z = [t2s(x.strip()) for x in lines[1].split('-->')]
        text = ' '.join(lines[2:]).strip()
        wrapped = textwrap.wrap(text, 42)
        groups = [wrapped[i:i + 2] for i in range(0, len(wrapped), 2)]
        tot = sum(len(' '.join(g)) for g in groups); acc = 0
        for g in groups:
            n = len(' '.join(g)); s0 = a + (z - a) * acc / tot; acc += n; s1 = a + (z - a) * acc / tot
            out.append((s0, s1, '\n'.join(g)))
    with open(path, 'w', encoding='utf-8') as fh:
        for i, (s0, s1, tx) in enumerate(out, 1): fh.write(f'{i}\n{s2t(s0)} --> {s2t(s1)}\n{tx}\n\n')
    print(path, len(blocks), '->', len(out), 'cues; longest line', max(len(l) for _, _, tx in out for l in tx.split('\n')))
