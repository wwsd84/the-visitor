#!/usr/bin/env python3
"""Video 2: word-level timings for every narration line, cached to story/video2-six-hours/words.json.
Each entry: {"line": i, "words": [[word, start, end], ...]} with times in seconds from the line's t0 in its narration file.
The timeline builder combines these with placement.json to put effects on exact spoken words."""
import json, subprocess
import numpy as np
from faster_whisper import WhisperModel

D = 'story/video2-six-hours/'
seg = json.load(open(D + 'segments_a.json')) + json.load(open(D + 'segments_b.json'))
model = WhisperModel('small.en', device='cpu', compute_type='int8')
audio = {}
def pcm(src):
    if src not in audio:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/v2/narration_{src}.mp3', '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
        audio[src] = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    return audio[src]
out = []
for i, s in enumerate(seg):
    a = pcm(s['src'])[int(s['t0'] * 16000): int((s['t1'] + 0.2) * 16000)]
    segs, _ = model.transcribe(a, word_timestamps=True, beam_size=5, initial_prompt=s['text'])
    out.append({'line': i, 'words': [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for x in segs for w in x.words]})
    print(i, ' '.join(w[0] for w in out[-1]['words'])[:90], flush=True)
json.dump(out, open(D + 'words.json', 'w'), indent=0)
print('wrote', D + 'words.json')
