"""train.py NAME there|pair EPOCHS TRAINSETS TESTSETS [HIDDEN, such as 112,32] [HOW MANY NETWORKS]: learns from data/SET.*, made by material.mjs, into data/NAME-there.pkl or data/NAME-pair.pkl.
there: was this key struck? pair: this one, or that one in its place? The ones in the page: there with 112,32 and pair with 128,32, three networks each. Needs jax and optax."""
import sys, json, numpy as np, jax, jax.numpy as jnp, optax, time, pickle
def init(key, sizes): return [(jax.random.normal(k, (a, b)) * np.sqrt(2 / a), jnp.zeros(b)) for k, a, b in zip(jax.random.split(key, len(sizes) - 1), sizes[:-1], sizes[1:])]
def net(p, x):
    for i, (w, b) in enumerate(p): x = x @ w + b; x = jax.nn.relu(x) if i < len(p) - 1 else x
    return x[:, 0]
def auc(z, y): o = np.argsort(z); r = np.empty(len(z)); r[o] = np.arange(len(z)); n = y.sum(); return (r[y > .5].sum() - n * (n - 1) / 2) / (n * (len(y) - n))
name, what, EP, sets, tests = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4].split(","), sys.argv[5].split(","); HID = tuple(int(x) for x in (sys.argv[6] if len(sys.argv) > 6 else ("56,24" if what == "there" else "72,28")).split(",")); NETS = int(sys.argv[7]) if len(sys.argv) > 7 else 3
dim = 123 if what == "there" else 214; ex = "" if what == "there" else ".p"
def load(l):
    X, M = [], []
    for s in l:
        m = np.fromfile(f"data/{s}{ex}.y", np.float32).reshape(-1, 9); x = np.fromfile(f"data/{s}{ex}.f32", np.float32); x = x[:len(x) // dim * dim].reshape(-1, dim); n = min(len(x), len(m)); m = m[:n].copy(); m[:, 2] += 1e5 * l.index(s); X.append(x[:n]); M.append(m)
    return np.concatenate(X), np.concatenate(M)
def weight(M):
    how = M[:, 1]; w = np.ones(len(M), np.float32)
    if what == "there":
        for k, v in {1: 1.3, 2: 1.3, 3: 1.1, 4: .8, 5: 1.5, 7: .6, 8: 1., 9: .8}.items(): w[how == k] = v
    else:
        for k, v in {1: 1., 2: 2.2, 3: .8, 4: .8}.items(): w[how == k] = v
    return w
def loss(p, x, y, w): z = net(p, x); return jnp.mean(w * (jax.nn.softplus(z) - y * z)) + 2e-6 * sum(jnp.sum(q[0] ** 2) for q in p)
def fit(X, Y, W, seed):
    rng = np.random.default_rng(seed); p = init(jax.random.PRNGKey(seed), (X.shape[1],) + HID + (1,)); B = 768; steps = EP * (len(X) // B); opt = optax.adamw(optax.cosine_decay_schedule(3e-3, steps, .01), weight_decay=1e-4); s = opt.init(p)
    @jax.jit
    def step(p, s, x, y, w): l, g = jax.value_and_grad(loss)(p, x, y, w); u, s = opt.update(g, s, p); return optax.apply_updates(p, u), s, l
    for e in range(EP):
        o = rng.permutation(len(X)); tot = 0
        for i in range(0, len(o) - B, B): j = o[i:i + B]; x = X[j]; x = x + rng.normal(0, .015, x.shape).astype(np.float32); p, s, l = step(p, s, x, Y[j], W[j]); tot += float(l)
    return p, tot / max(1, len(o) // B)
def say(t, z, M):
    y, how, size = M[:, 0], M[:, 1], M[:, 5]; r = lambda s, f: 100 * np.mean(f(z[s])) if s.any() else float("nan")
    if what == "there":
        pos = how == 1; print(f"{t}: area {auc(z, y):.4f} | right keys missed at 0: alone {r(pos & (size == 1), lambda v: v < 0):.1f}%, in chords {r(pos & (size > 1), lambda v: v < 0):.1f}%, chord half known {r(how == 8, lambda v: v < 0):.1f}% | let in: hard {r(how == 3, lambda v: v > 0):.1f}% near {r(how == 4, lambda v: v > 0):.1f}% half known {r(how == 9, lambda v: v > 0):.1f}% noise {r((how == 5) | (how == 6), lambda v: v > 0):.1f}%")
        hid = M[:, 2] * 1000 + M[:, 3]; ns = (how == 5) | (how == 6); u, inv = np.unique(hid[ns], return_inverse=True); top = np.full(len(u), -99.); np.maximum.at(top, inv, z[ns]); ps = how == 1; u2, inv2 = np.unique(hid[ps], return_inverse=True); tp = np.full(len(u2), -99.); np.maximum.at(tp, inv2, z[ps])
        print("     noises taken for a key: " + ", ".join(f"{100*np.mean(top > np.quantile(tp, q)):.1f}% (from {np.quantile(tp, q):.1f}) at {100*q:g}% of strikes lost" for q in (.003, .005, .01, .02, .05)), flush=True)
    else:
        hid = M[:, 2] * 1e6 + M[:, 3] * 1000 + M[:, 4]; a, b, c = how == 1, how == 2, how >= 3; u, inv = np.unique(hid[a], return_inverse=True); top = np.full(len(u), -99.); np.maximum.at(top, inv, z[a]); one = np.zeros(len(u), bool); one[inv] = size[a] == 1; bz, bs = z[b], size[b]
        f = lambda T, Z: ", ".join(f"{100*np.mean(Z < np.quantile(T, 1-q)):.1f}% (from {np.quantile(T, 1-q):.1f}) at {100*q:g}%" for q in (.002, .005, .01, .02))
        print(f"{t}: area {auc(z, y):.4f}\n     wrong keys missed, at so many right ones called wrong. alone: {f(top[one], bz[bs == 1])}\n     in chords and two hands: {f(top[~one], bz[bs > 1])}", flush=True)
X, M = load(sets); XT, MT = load(tests); print(what, "learning from", X.shape, "tested on", XT.shape, "share", M[:, 0].mean().round(3), flush=True); say("the old net", MT[:, 6], MT); W = weight(M); nets = []
for s in range(NETS):
    t = time.time(); p, l = fit(X, M[:, 0], W, s + 1); nets.append([(np.asarray(w), np.asarray(b)) for w, b in p]); pickle.dump(nets, open(f"data/{name}-{what}.pkl", "wb")); 
    if s in (0, NETS - 1): say(f"new, {s+1} net(s), loss {l:.4f}, {time.time()-t:.0f} s", np.mean([np.asarray(net(q, jnp.asarray(XT))) for q in nets], 0), MT)
