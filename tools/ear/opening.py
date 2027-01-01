"""opening.py PAGE [KEPT]: the opening step, “Play middle C to begin”, at twelve pianos that stand from a good half step flat to nearly as much sharp, keys and strings worn.
At which strike was it heard, and where did the page find the piano to stand? KEPT: the tuning already in the browser, in cents; left out, there is none yet.
A dash is a lesson that never began. From -75 to 30 cents it should be heard at the first strike, and further out at the second or third."""
import sys, json, multiprocessing as mp
from bench import *
from evenings import PIANOS
CENTS = [-120, -100, -75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 90]
OPEN = """async ([room, seed]) => { const E = __EAR; await E.setup(room); await E.begin(); return await E.opening(seed); }"""
PLAY = """(() => { const E = window.__EAR; E.opening = async (seed) => {
  E.seed(seed); playReferencePitches = async () => {}; hearCurrentPrompt = async () => {}; if (!rxM().check) rxM().check = { d: rxMemToday(), no: {}, n: 0, skip: 1 }; rxMem.s = null; rxMem.heard = 0; rxStartLesson();
  const c = rxMem.s.cur, t0 = E.t + 1.2, on = [0, 1, 2, 3, 4].map(i => t0 + 2 * i); if (!c || c.kind !== "warm") return { no: 1 }; E.play(on.map(t => ({ midi: 60, on: t, off: t + .8, vel: E.U(.3, .75) }))); let at = null;
  while (E.t < t0 + 10.5 && at == null) { await E.step(); if (c.done || rxMem.s.cur !== c) at = E.t; }
  const n = at == null ? 0 : on.filter(t => t < at).length; await E.wait(.8); return { n, tune: typeof rxRowTune === "number" ? Math.round(rxRowTune) : null }; }; })()"""
def work(a):
    page, kept, jobs = a; key, f = RECS[page.split("-")[0]]; rec = (HERE / f).read_text(encoding="utf-8"); port = serve(); out = []
    with sync_playwright() as p:
        b = launch(p)
        for i, c in jobs:
            store = {key: rec}
            if kept is not None: store["reflex_piano"] = json.dumps({"tune": kept})
            pg = ear_page(b, port, page, store=store); X(pg, PLAY); r = pg.evaluate(OPEN, [dict(piano=PIANOS[i], mic="laptop" if i % 3 == 0 else "phone", seed=3 + i, cents=c, uneven=8, unison=3), 3 + i]); pg.context.close(); out.append((i, c, r))
        b.close()
    return out
if __name__ == "__main__":
    page = put(sys.argv[1]); kept = float(sys.argv[2]) if len(sys.argv) > 2 else None; jobs = [(i, c) for i in range(len(PIANOS)) for c in CENTS]
    with mp.get_context("spawn").Pool(2) as pool: got = {(i, c): r for l in pool.map(work, [(page, kept, jobs[k::2]) for k in range(2)]) for i, c, r in l}
    print("strike at which middle C was heard, and the tuning found\n" + " " * 12 + "".join(f"{c:>9d}" for c in CENTS))
    for i, p in enumerate(PIANOS): print(f"{p:12s}" + "".join(f"{(str(got[i, c].get('n') or '-') + ('' if got[i, c].get('tune') is None else '@' + str(got[i, c]['tune']))):>9s}" for c in CENTS))
    l = list(got.values()); print(f"heard at the first strike {sum(r.get('n') == 1 for r in l)}, later {sum((r.get('n') or 0) > 1 for r in l)}, never {sum(not r.get('n') for r in l)} of {len(l)}")
