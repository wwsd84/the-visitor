import json, re, sys
from faster_whisper import WhisperModel
audio, lines_json, out_json = sys.argv[1:4]
lines = [l for act in json.load(open(lines_json)) for l in act]
model = WhisperModel("small.en", device="cpu", compute_type="int8")
import subprocess, numpy as np
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", audio, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
pcm = np.frombuffer(raw, dtype=np.float32)
segs, _ = model.transcribe(pcm, word_timestamps=True, beam_size=5, vad_filter=False)
words = [(w.word, w.start, w.end) for s in segs for w in s.words]
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
print("words heard", len(words))
# Greedy sequential alignment: each line consumes as many heard words as its own word count (by normalized match)
out, wi = [], 0
for li, line in enumerate(lines):
    target = [norm(w) for w in line.replace("…", " ").split() if norm(w)]
    # find start: first heard word matching target[0] (or close) from wi
    start = wi
    for k in range(wi, min(wi + 12, len(words))):
        if norm(words[k][0]) == target[0] or (len(target[0]) > 3 and norm(words[k][0])[:4] == target[0][:4]):
            start = k; break
    end = start + len(target) - 1
    # extend/shrink end to match last word
    best = end
    for k in range(max(start, end - 4), min(end + 5, len(words))):
        if norm(words[k][0]) == target[-1]:
            best = k; break
    end = min(best, len(words) - 1)
    out.append({"text": line, "t0": round(words[start][1], 3), "t1": round(words[end][2], 3), "heard": " ".join(w[0].strip() for w in words[start:end + 1])})
    wi = end + 1
json.dump(out, open(out_json, "w"), indent=1)
for i, o in enumerate(out):
    ok = norm(o["heard"])[:12] == norm(o["text"])[:12] and norm(o["heard"])[-8:] == norm(o["text"].replace("…", ""))[-8:]
    print(f"{i:2d} {o['t0']:6.2f}-{o['t1']:6.2f} {'OK ' if ok else '?? '} {o['heard'][:70]}")
