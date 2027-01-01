"""reading.py PAGE STYLES N: N sittings of five song lines each, played by somebody learning, and how each line was marked against what was really played.
STYLES, one or more with commas: steady, slips, learner, stuck (stops of up to seven seconds), two, twolearner and smooth (both hands), noisy. The pianos stand from 50 cents flat to 15 sharp.
cut: lines that were over before he was. hung: lines that never were. right_bad: right notes called wrong. fixed_red: notes put right at once, and red all the same.
wrong_missed: wrong keys let by.
While he plays: shown, right notes that were there to be coloured; false_red, those that were red for a moment; wrong_red of wrongs, wrong keys that turned red;
green_ms, how long after the key a note was green (half of them, nine in ten, nearly all), in the page’s own time, so without what a phone needs to work it out.
What went wrong in each line is in ~/reflex-ear/out/reading-PAGE-STYLE.json. Needs fetch.sh few."""
import sys, json, random, multiprocessing as mp, os
from bench import *
import bench
ST = {
  "smooth": dict(pace=[.42, .62], think=[.8, 1.5], hunt=0, hunts=[0, 0], slip=.03, fix=0, back=0, hands="2"),
  "two": dict(pace=[.7, 1.1], think=[.8, 2], hunt=0, hunts=[0, 0], slip=.05, fix=0, back=0, hands="2"),
  "twolearner": dict(pace=[1, 1.6], think=[1, 3], hunt=.22, hunts=[.8, 6], slip=.08, fix=.6, back=.3, hands="2"),
  "noisy": dict(pace=[.8, 1.4], think=[1.5, 4], hunt=.2, hunts=[.6, 5], slip=.08, fix=.6, back=.3, noise=.7),
  "steady":  dict(pace=[.5, .9], think=[.8, 1.6], hunt=0, hunts=[0, 0], slip=0, fix=0, back=0),
  "slips":   dict(pace=[.6, 1.0], think=[.8, 2], hunt=0, hunts=[0, 0], slip=.1, fix=0, back=0),
  "learner": dict(pace=[.8, 1.4], think=[1, 3], hunt=.22, hunts=[.6, 2.6], slip=.1, fix=.6, back=.4),
  "stuck":   dict(pace=[.9, 1.5], think=[1, 3], hunt=.16, hunts=[2.5, 7], slip=.08, fix=.7, back=.4),
}
def work(a):
    page, style, ks = a; key, f = RECS[page.split("-")[0]]; rec = (bench.HERE / f).read_text(encoding="utf-8"); port = serve(); out = []
    with sync_playwright() as p:
        b = launch(p)
        for k in ks:
            r = random.Random(500 + k); room = dict(piano=["iowa", "tonejs", "fluidr3_gm"][k % 3], rt=round(r.uniform(.2, .7), 2), far=round(r.uniform(0, .8), 2), mic=r.choice(["phone", "laptop"]), level=round(r.uniform(-34, -18), 1), room=round(r.uniform(-72, -56), 1), cents=round(r.uniform(-50, 15)), uneven=round(r.uniform(0, 9), 1), unison=round(r.uniform(0, 4), 1), press=-26, seed=k + 1)
            pg = ear_page(b, port, page, store={key: rec, "reflex_piano": json.dumps({"tune": room["cents"]})}); X(pg, (bench.HERE / "reading.js").read_text(encoding="utf-8"))
            try: res = pg.evaluate("async ([room, st, seed, n]) => { const E = __EAR; await E.setup(room); await E.begin(); return await E.reading(st, seed, n); }", [room, ST[style], k + 1, 5])
            except Exception as e: res = []; print("ERR", str(e)[:400], flush=True)
            out.append(dict(k=k, room=room, res=res, errs=pg.evaluate("window.__ERR")[:3])); pg.context.close()
        b.close()
    return out
def tally(rows):
    c = dict(lines=0, cut=0, hung=0, right=0, right_bad=0, fixed=0, fixed_red=0, wrong=0, wrong_missed=0, nores=0, clean=0, clean_bad=0)
    for r in rows:
        for q in r["res"]:
            c["lines"] += 1
            if q.get("hung"): c["hung"] += 1
            if not q.get("res"): c["nores"] += 1; continue
            if q.get("left"): c["cut"] += 1; continue
            bad = 0
            for st, (found, notes) in zip(q["did"], q["res"]["notes"]):
                for x, (ok, wr, un) in enumerate(notes):
                    if st[0] == "right" or st[1] != x:
                        c["right"] += 1
                        if not ok: c["right_bad"] += 1; bad = 1
                    elif st[0] == "fixed": c["fixed"] += 1; c["fixed_red"] += (not ok)
                    else: c["wrong"] += 1; c["wrong_missed"] += bool(ok)
            c["clean"] += 1; c["clean_bad"] += bad
    lat=[]; c.update(shown=0, false_red=0, false_green=0, wrong_red=0, wrongs=0)
    for r in rows:
        for q in r["res"]:
            if not q.get("hue") or q.get("back"): continue
            H=q["hue"]; k=0; on=q["keys"]
            for i,(st,ms) in enumerate(zip(q["did"],q["ev"])):
                t=on[k][0] if k<len(on) else None; k+=len(ms)*(2 if st[0]=="fixed" else 1)
                for x,m in enumerate(ms):
                    o=H.get(f"{i}.{x}") or {}
                    if st[0]=="right" or st[1]!=x:
                        c["shown"]+=1; c["false_red"]+=bool(o.get("n"))
                        if o.get("g") and t and st[0]=="right": lat.append(o["g"]-t)
                    elif st[0]=="wrong": c["wrongs"]+=1; c["wrong_red"]+=bool(o.get("r")); c["false_green"]+=bool(o.get("g"))
    lat.sort(); c["green_ms"]=[round(1000*lat[int(p*len(lat))]) for p in (.5,.9,.98)] if lat else None; c["greened"]=len(lat)
    return c
if __name__ == "__main__":
    page = put(sys.argv[1]); W = 2
    for style in sys.argv[2].split(","):
        n = int(sys.argv[3])
        with mp.get_context("spawn").Pool(W) as pool: rows = [x for l in pool.map(work, [(page, style, list(range(n))[k::W]) for k in range(W)]) for x in l]
        json.dump(rows, open(outside(f"reading-{page}-{style}.json"), "w")); print(page, style, tally(rows), [e for r in rows for e in r["errs"]][:3], flush=True)
