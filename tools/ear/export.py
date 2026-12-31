"""export.py THERE.pkl PAIR.pkl OUT.json: the weights as the page keeps them, sixteen bits each"""
import sys, pickle, json, base64, numpy as np
def pack(nets):
    out = []
    for net in nets:
        l = []
        for w, b in net:
            W = np.vstack([w, b[None]]).astype(np.float64); s = np.abs(W).max(1) / 32767; s[s == 0] = 1; q = np.round(W / s[:, None]).astype(np.int16); l.append([w.shape[0], w.shape[1], base64.b64encode(s.astype(np.float32).tobytes()).decode(), base64.b64encode(q.tobytes()).decode()])
        out.append(l)
    return out
d = {"pair": pack(pickle.load(open(sys.argv[2], "rb"))), "there": pack(pickle.load(open(sys.argv[1], "rb")))}; s = json.dumps(d, separators=(",", ":")); open(sys.argv[3], "w").write(s); print(sys.argv[3], len(s))
