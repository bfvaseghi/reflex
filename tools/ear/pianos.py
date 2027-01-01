"""Every piano in one form: a mono recording of each key from A1 to C7, at 48,000 samples a second, in two or three strengths."""
import os, re, sys, json, glob, base64, subprocess, numpy as np, soundfile as sf, soxr
R = os.environ.get("REFLEX_EAR") or os.path.expanduser("~/reflex-ear"); OUT = R + "/bank"; os.makedirs(OUT, exist_ok=True); SR = 48000; LO, HI = 33, 96; LEN = int(4.5 * SR)
N = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
def num(name):
    m = re.match(r"([A-Ga-g])([#sb]?)(-?\d)$", name); return N[m[1].upper()] + {"": 0, "#": 1, "s": 1, "b": -1}[m[2]] + 12 * (int(m[3]) + 1)
def load(f):
    if f.endswith(".mp3"):
        p = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout; return np.frombuffer(p, np.float32).copy()
    x, sr = sf.read(f, dtype="float32", always_2d=True); x = x.mean(1); return soxr.resample(x, sr, SR) if sr != SR else x
def f0(x, guess):
    """the pitch of a recording near what its name says, in half steps from the guess (tried over octaves too)"""
    n = 1 << 16; s = x[int(.12 * SR):int(.12 * SR) + n]; 
    if len(s) < n: s = np.pad(s, (0, n - len(s)))
    X = np.abs(np.fft.rfft(s * np.hanning(n), 4 * n)); hz = SR / (4 * n); best = None
    for o in (-12, 0, 12):
        for c in np.arange(-1.5, 1.5, .02):
            f = 440 * 2 ** ((guess + o + c - 69) / 12); v = 0
            for h in range(1, 7):
                g = f * h * np.sqrt(1 + .0003 * h * h); i = int(round(g / hz)); 
                if i + 8 < len(X): v += np.log1p(X[max(0, i - 6):i + 7].max() * 1.0) / h ** .5
            for h in (.5, 1.5, 2.5): 
                i = int(round(f * h / hz)); v -= .45 * np.log1p(X[max(0, i - 6):i + 7].max())
            if best is None or v > best[0]: best = (v, o + c)
    return best[1]
def trim(x):
    e = np.convolve(x * x, np.ones(96) / 96, "same"); top = e[:int(1.5 * SR)].max(); i = int(np.argmax(e > top * 1e-3)); a = max(0, i - 240); y = x[a:a + LEN + 4800].copy(); y[:96] *= np.linspace(0, 1, 96); return y
def sets():
    g = lambda p: sorted(glob.glob(p)); d = {}
    d["salamander"] = [[(num(re.search(r"/([A-G]#?\d)v", f)[1]), f) for f in g(f"{R}/SalamanderGrandPiano/Samples/*v{v}.flac")] for v in (5, 9, 13)]
    d["splendid"] = [[(num(re.search(r" ([A-G]#?-?\d)\.", f)[1]), f) for f in g(f"{R}/SplendidGrandPiano/Samples/{v} *.flac")] for v in ("Mp", "MF", "FF")]
    d["kawai-up"] = [[(num(re.search(r"/([A-G]#?\d)v", f)[1]), f) for f in g(f"{R}/upright-piano-KW/samples/*v{v}.flac")] for v in ("L", "H")]
    Z = f"{R}/vcsl/Chordophones/Zithers"
    d["kawai-gr"] = [[(num(re.search(r"sus_([A-G]#?-?\d)_v", f)[1]), f) for f in g(f"{Z}/Grand Piano, Kawai/Sustains/*_v{v}_rr1*.wav")] for v in (2, 3, 4)]
    d["steinway-b"] = [[(num(re.search(r"Close_([A-G]#?-?\d)_vl", f)[1]), f) for f in g(f"{Z}/Grand Piano, Steinway B/Sus/*_vl{v}_rr1*.wav")] for v in (2, 3, 4)]
    d["knight-up"] = [[(num(re.search(r"rr1_([A-G]#?-?\d)\.", f)[1]), f) for f in g(f"{Z}/Upright Piano, Knight/Sustains/*_vl{v}_rr1*.wav")] for v in (1, 2, 3)]
    d["yamaha-up"] = [[(num(re.search(r"Sus_([A-G]#?-?\d)_vl", f)[1]), f) for f in g(f"{Z}/Upright Piano, Yamaha/Sustains/*_vl{v}_rr1*.wav")] for v in (1, 2, 3)]
    d["old-fb"] = [[(num(os.path.basename(f)[:-5]), f) for f in g(f"{R}/old-piano-FB/samples/*.flac") if re.match(r"[A-G]#?\d\.flac$", os.path.basename(f))]]
    d["iowa"] = [[(num(os.path.basename(f)[:-4]), f) for f in g(f"{R}/piano-mp3/piano-mp3/*.mp3") if re.match(r"[A-G]b?\d\.mp3$", os.path.basename(f))]]
    d["tonejs"] = [[(num(os.path.basename(f)[:-4]), f) for f in g(f"{R}/tonejs-instruments/samples/piano/*.mp3")]]
    for s in ("MusyngKite", "FluidR3_GM", "FatBoy"):
        t = f"{R}/sf/{s}"; os.makedirs(t, exist_ok=True); js = open(f"{R}/sf/{s}.js").read(); l = []
        for m in re.finditer(r'"([A-G]b?\d)":\s*"data:audio/mp3;base64,([^"]+)"', js):
            f = f"{t}/{m[1]}.mp3"
            if not os.path.exists(f): open(f, "wb").write(base64.b64decode(m[2]))
            l.append((num(m[1]), f))
        d[s.lower()] = [l]
    return d
if __name__ == "__main__":
    pick = sys.argv[1:]
    for name, layers in sets().items():
        if pick and name not in pick: continue
        layers = [l for l in layers if l]; out = []; meta = {"name": name, "sr": SR, "lo": LO, "hi": HI, "len": LEN, "layers": len(layers)}
        for li, l in enumerate(layers):
            mid = sorted(l, key=lambda q: abs(q[0] - 62))[:7]; off = [f0(trim(load(f)), m) for m, f in mid]; o = 12 * round(float(np.median(off)) / 12); fine = float(np.median(off)) - o
            keys = {}; raw = {}
            for m, f in l:
                if m + o < LO - 4 or m + o > HI + 4: continue
                raw[m + o] = trim(load(f))
            have = sorted(raw); 
            # each recording's own pitch, so that the piano ends in tune with itself to a few cents, as a tuned one is
            dev = {k: f0(raw[k], k) for k in have}; med = float(np.median([d for d in dev.values() if abs(d) < 1.2]))
            for k in range(LO, HI + 1):
                b = min(have, key=lambda q: (abs(q - k), q)); d = dev[b] if abs(dev[b]) < 1.2 else med; d = med if abs(d - med) > .6 else d; r = 2 ** ((k - b - d) / 12)
                x = raw[b]; y = soxr.resample(x, SR * r, SR) if abs(r - 1) > 1e-4 else x; y = y[:LEN]; y = np.pad(y, (0, LEN - len(y))); keys[k] = y
            # loudness: smooth over the keys, since some sets were levelled key by key
            e = np.array([20 * np.log10(np.sqrt(np.mean(keys[k][240:240 + int(.35 * SR)] ** 2)) + 1e-9) for k in range(LO, HI + 1)]); p = np.polyfit(np.arange(LO, HI + 1), e, 3); sm = np.polyval(p, np.arange(LO, HI + 1)); norm = name in ("kawai-gr", "steinway-b")
            for i, k in enumerate(range(LO, HI + 1)):
                want = -24 - .12 * (k - 60) if norm else -24 + (sm[i] - sm[60 - LO]); g = 10 ** ((want - (e[i] if norm else sm[i] + .5 * (e[i] - sm[i]))) / 20) if norm else 10 ** ((want - e[i]) / 20) * 10 ** (.5 * (e[i] - sm[i]) / 20); out.append(np.clip(keys[k] * g * 32767, -32767, 32767).astype(np.int16))
            print(f"{name:12s} layer {li}: {len(l)} recordings, octave shift {o:+d}, {fine*100:+.0f} cents from A440, spread {np.std([d for d in dev.values() if abs(d) < 1.2])*100:.0f} cents, wild {[k for k in have if abs(dev[k]) >= 1.2]}", flush=True)
        np.concatenate(out).tofile(f"{OUT}/{name}.i16"); json.dump(meta, open(f"{OUT}/{name}.json", "w"))
