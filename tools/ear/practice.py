"""practice.py PAGE N: the practice pages, played right: how often a wrong note is told though none was played, and how often it gets stuck"""
from bench import *
import random, json; from evenings import room, PIANOS
name, n = put(sys.argv[1]), int(sys.argv[2]); port = serve(); SETS = {"scales": ["state.scaleKey='C';state.scaleHand='right';state.scaleOctaves=1", "state.scaleKey='G';state.scaleHand='both';state.scaleOctaves=1", "state.scaleKey='F';state.scaleHand='left';state.scaleOctaves=2", "state.scaleKey='D';state.scaleHand='right';state.scaleOctaves=2"], "notes": ["0"], "chords": ["0"]}
with sync_playwright() as p:
    b = launch(p); tot = {}
    for k in range(n):
        r = random.Random(500 + k); c = room(r, k * 7 + 1)
        for mode, l in SETS.items():
            if len(sys.argv) > 3 and mode not in sys.argv[3]: continue
            pg = ear_page(b, port, name); X(pg, l[k % len(l)] + ";0"); o = pg.evaluate("async ([room, mode, seed]) => { const E = __EAR; await E.setup(room); await E.begin(); return await E.page(mode, 40, {}, seed); }", [c, mode, k + 1]); e = pg.evaluate("window.__ERR")[:2]; t = tot.setdefault(mode, [0, 0, 0, 0]); t[0] += o["bars"]; t[1] += o["keys"]; t[2] += len(o["told"]); t[3] += o["stuck"]; print(name, c["piano"], mode, l[k % len(l)][:60], {x: o[x] for x in ("bars", "keys", "told", "stuck")}, e, flush=True); [print("      ", q) for q in o["log"]] if len(sys.argv) > 4 else None; pg.context.close()
    print(name, "bars, keys, wrongly told, stuck:", tot); b.close()
