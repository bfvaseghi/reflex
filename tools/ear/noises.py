"""Everyday sounds and spoken words, cut to where something happens, all in one file. Every third clip of a kind is kept for testing only."""
import csv, glob, os, json, numpy as np, soundfile as sf, soxr
R = os.environ.get("REFLEX_EAR") or os.path.expanduser("~/reflex-ear"); SR = 48000; out = []; idx = []; at = 0; n = {}
cat = {x["filename"]: x["category"] for x in csv.DictReader(open(R + "/ESC-50/meta/esc50.csv"))}
def add(x, name, most):
    global at
    e = np.convolve(x * x, np.ones(480) / 480, "same"); 
    if e.max() < 1e-7: return
    on = np.flatnonzero(e > e.max() * .012); a = max(0, on[0] - 480); y = x[a:min(len(x), on[-1] + 2400, a + int(most * SR))]; 
    if len(y) < 960: return
    w = 4800; r = max(np.sqrt(np.mean(y[i:i + w] ** 2)) for i in range(0, max(1, len(y) - w), 1200)); y = y / (r + 1e-9) * .1; top = np.abs(y).max(); y = np.clip(y, -.98, .98); y[:96] *= np.linspace(0, 1, 96); y[-480:] *= np.linspace(1, 0, 480)
    n[name] = n.get(name, 0) + 1; idx.append(dict(kind=name, at=at, len=len(y), test=n[name] % 3 == 0)); out.append((y * 32767).astype(np.int16)); at += len(y)
for f in sorted(glob.glob(R + "/ESC-50/audio/*.wav")):
    x, sr = sf.read(f, dtype="float32", always_2d=True); add(soxr.resample(x.mean(1), sr, SR), cat[os.path.basename(f)], 2.2)
for f in sorted(glob.glob(R + "/free-spoken-digit-dataset/recordings/*.wav")):
    x, sr = sf.read(f, dtype="float32", always_2d=True); add(soxr.resample(x.mean(1), sr, SR), "word", 1.2)
np.concatenate(out).tofile(R + "/bank/noise.i16"); json.dump(idx, open(R + "/bank/noise.json", "w")); print(len(idx), "sounds", round(at / SR), "seconds", {k: v for k, v in sorted(n.items())})
