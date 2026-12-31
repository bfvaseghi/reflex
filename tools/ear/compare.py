"""compare.py there|pair NAMES TESTSETS...: trained networks on the same test questions"""
import sys, pickle; what, names, groups = sys.argv[1], sys.argv[2].split(","), sys.argv[3:]
src = open(__file__.replace("compare.py", "train.py")).read(); src = src[:src.index("X, M = load(sets)")]; argv = sys.argv; sys.argv = ["x", "x", what, "1", "a", "a"]; exec(src); sys.argv = argv
for g in groups:
    XT, MT = load(g.split(",")); print("==", what, g, XT.shape)
    for n in names: nets = pickle.load(open(f"data/{n}-{what}.pkl", "rb")); z = np.mean([np.asarray(net(q, jnp.asarray(XT))) for q in nets], 0); say(n, z, MT)
