"""lessons.py OUT PAGE N [FIRST]: N whole lessons as they come, played right at recorded pianos with a noise now and then, and what the page made of them.
Then: python3 lessons_sum.py -20 OUT    (what went wrong, and in which twenty places)"""
import sys, json, time, random, multiprocessing as mp
from bench import *
from evenings import room, PIANOS
def work(a):
    page, ks, out, w = a; key, f = RECS[page.split("-")[0]]; rec = (HERE / f).read_text(encoding="utf-8"); port = serve()
    with sync_playwright() as p:
        b = launch(p); pg = None
        for k in ks:
            t = time.time(); r = random.Random(8000 + k); c = room(r, k)
            try:
                if pg: pg.context.close()
                pg = ear_page(b, port, page, store={key: rec}, start=ms(2026, 12, 30 + k % 2, 9 + k % 9, 0), seed=k + 1); qs = pg.evaluate("async ([room, seed]) => { const E = __EAR; await E.setup(room); await E.begin(); return await E.lesson({}, seed); }", [c, k + 1]); r2 = dict(k=k, kind="lesson", room=c, page=page, qs=qs, errs=pg.evaluate("window.__ERR")[:3], sec=round(time.time() - t, 1))
            except Exception as e: r2 = dict(k=k, kind="lesson", room=c, page=page, qs=[], errs=[str(e)[:300]], sec=0); pg = None
            with open(out, "a") as f2: f2.write(json.dumps(r2) + "\n")
        b.close()
if __name__ == "__main__":
    out, page, n = outside(sys.argv[1]), put(sys.argv[2]), int(sys.argv[3]); base = int(sys.argv[4]) if len(sys.argv) > 4 else 0; open(out, "w").close(); ks = list(range(base, base + n))
    with mp.get_context("spawn").Pool(2) as pool: pool.map(work, [(page, ks[i::2], out, i) for i in range(2)])
