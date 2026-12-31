"""The pianos of a few old sound cards and keyboards, brought into the same form as the recorded ones."""
import re, json, base64, subprocess, sys, numpy as np, soxr
from pianos import R, f0, SR, LO, HI, LEN, OUT
S = R + "/webaudiofontdata/sound/"
for name, f in {"jclive": "0000_JCLive_sf2_file", "generaluser": "0000_GeneralUserGS_sf2_file", "chaos": "0000_Chaos_sf2_file", "aspirin": "0000_Aspirin_sf2_file", "sblive": "0000_SBLive_sf2", "jclive-b": "0010_JCLive_sf2_file", "generaluser-b": "0010_GeneralUserGS_sf2_file", "jclive-e": "0020_JCLive_sf2_file", "new-a": "0011_Aspirin_sf2_file", "new-b": "0000_SoundBlasterOld_sf2", "new-c": "0010_SBLive_sf2", "new-d": "0010_Aspirin_sf2_file"}.items():
    t = open(S + f + ".js").read(); zones = []
    for z in re.split(r"\{\s*\n?\s*midi:", t)[1:]:
        g = lambda k, d=0: float(m[1]) if (m := re.search(rf"{k}:\s*(-?[\d.]+)", z)) else d; a = re.search(r"(file|sample):\s*'([^']+)'", z)
        if not a: continue
        raw = base64.b64decode(a[2]); sr = int(g("sampleRate", 44100))
        if a[1] == "file": p = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"], input=raw, capture_output=True).stdout; x = np.frombuffer(p, np.float32).copy()
        else: x = np.frombuffer(raw[:len(raw) // 2 * 2], np.int16).astype(np.float32) / 32768
        if len(x) < 500: continue
        zones.append(dict(lo=int(g("keyRangeLow")), hi=int(g("keyRangeHigh", 127)), pitch=(g("originalPitch") - 100 * g("coarseTune") - g("fineTune")) / 100, a=int(g("loopStart")), b=int(g("loopEnd")), sr=sr, x=x))
    out = []; dev = []
    for k in range(LO, HI + 1):
        z = min(zones, key=lambda z: 0 if z["lo"] <= k <= z["hi"] else min(abs(k - z["lo"]), abs(k - z["hi"]))); r = 2 ** ((k - z["pitch"]) / 12); need = int(LEN / SR * z["sr"] * r) + 4000; x = z["x"]; a, b = z["a"], min(z["b"], len(x) - 1)
        if len(x) < need and b - a > 20:
            loop = x[a:b]; y = np.concatenate([x[:b], np.tile(loop, int((need - b) / len(loop)) + 2)])[:need]
        else: y = np.pad(x, (0, max(0, need - len(x))))[:need]
        y = soxr.resample(y.astype(np.float32), z["sr"] * r, SR)[:LEN]; y = np.pad(y, (0, LEN - len(y))); e = np.convolve(y * y, np.ones(96) / 96, "same"); i = max(0, int(np.argmax(e > e[:SR].max() * 1e-3)) - 240); y = np.pad(y[i:], (0, i))
        tau = 2.6 * 2 ** (-(k - 48) / 22); y = y * np.exp(-np.maximum(0, np.arange(LEN) / SR - .05) / tau); y[-2400:] *= np.linspace(1, 0, 2400); lev = 20 * np.log10(np.sqrt(np.mean(y[240:240 + int(.35 * SR)] ** 2)) + 1e-9); y *= 10 ** ((-24 - .1 * (k - 60) - lev) / 20)
        if k % 6 == 0: dev.append(f0(y, k))
        out.append(np.clip(y * 32767, -32767, 32767).astype(np.int16))
    np.concatenate(out).tofile(f"{OUT}/{name}.i16"); json.dump({"name": name, "sr": SR, "lo": LO, "hi": HI, "len": LEN, "layers": 1}, open(f"{OUT}/{name}.json", "w")); print(name, len(zones), "zones, pitch off by", [round(d * 100) for d in dev])
