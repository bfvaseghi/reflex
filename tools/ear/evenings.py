"""evenings.py OUT PAGE N KINDS [FIRST]: N evenings of playing, each at a different piano in a different room, and what Reflex made of every question.

PAGE is a built page (index.html, or new/index.html for the trial). KINDS, one or more with commas: clean (single notes and chords, all of them right), noisy, daily, quick, hold, slips, notes, notesnoisy, talky,
talkscale, both, talkboth, left, right. PIANOS=yamaha-up,iowa in the environment keeps to those. Then: python3 score.py OUT"""
import sys, json, time, random, multiprocessing as mp
from bench import *
PIANOS = ["salamander", "splendid", "kawai-up", "kawai-gr", "steinway-b", "knight-up", "yamaha-up", "iowa", "tonejs", "musyngkite", "fluidr3_gm", "fatboy"]
if os.environ.get("PIANOS"): PIANOS = os.environ["PIANOS"].split(",")
SC = ["sc:C", "sc:C|l", "sc:G", "sc:G|l", "sc:F", "sc:F|l", "sc:D", "sc:D|l", "sc:A", "sc:Bb", "sc:Am_harm", "sc:C|b", "sc:G|b", "sc:F|b", "sc:D|b"]
CH = ["chy:C", "chy:F", "chy:G", "chy:Am", "chy:Dm", "chy:Em", "chy:G7", "chy:D"]
NOTES = ["note:" + x for x in "D4 E4 F4 G4 C3 D3 E3 F3 G3 A4 B4 C5 D5 E5 F5 G5 C4_LH B3 A3 B2 A2 G2 F2 A5 B5 C6 E2 D2 C2 B3_treble A3_treble D4_bass E4_bass".split()]
CHS = "chy:C chy:F chy:G chs:C chs:F chs:G chy:Am chy:Dm chy:Em chs:Am chs:Dm chs:Em inv:C|1 inv:F|1 inv:G|1 inv:C|2 inv:G|2 chy:D chy:A chy:E chs:G7 chs:Bdim chs:Dm7 chy:Bb chy:G7 chy:D7 chs:D".split()
def room(r, k):
    """a different evening: k settles which piano. WORN in the environment makes it one that nobody has tuned for years: how far off it stands, how far the keys
    stand from each other and the strings of a key from each other, in cents, as in WORN=-35,8,3, or any, for another in every evening"""
    c = evening(r, k); w = os.environ.get("WORN")
    if w: z = random.Random(90000 + k); c.update(zip(("cents", "uneven", "unison"), (round(z.uniform(-60, 25)), round(z.uniform(0, 11), 1), round(z.uniform(0, 6), 1)) if w == "any" else map(float, w.split(",")))); c["hall"] = None
    return c
def evening(r, k):
    p = PIANOS[k % len(PIANOS)]; digital = p in ("musyngkite", "fluidr3_gm", "fatboy", "splendid", "salamander", "jclive", "generaluser", "chaos", "aspirin", "sblive", "generaluser-b", "jclive-e") and r.random() < .6
    return dict(piano=p, rt=round(r.uniform(.2, .75), 2), far=round(r.uniform(0, 1), 2), hall=dict(rt=round(r.uniform(1.2, 2.8), 2), wet=round(r.uniform(-24, -11), 1)) if digital else None, mic=r.choice(["phone", "phone", "laptop"]), level=round(r.uniform(-38, -16), 1), room=round(r.uniform(-74, -54), 1), hum=round(r.uniform(-95, -68), 1), cents=0 if digital else round(r.gauss(0, 9), 1), press=round(r.uniform(-34, -12), 1), seed=1000 + k)
def make(n, kind, base=0):
    out = []
    for k in range(base, base + n):
        r = random.Random(7000 + k); c = room(r, k); ids = []
        for _ in range(5): ids += [r.choice(CH if r.random() < .7 else SC), r.choice(SC)]
        style = dict(slip=0, fidget=0, talk=0)
        if kind in ("left", "right"): ids = [r.choice(["sc:C|b", "sc:G|b", "sc:F|b", "sc:D|b"]) for _ in range(4)]; style = dict(only=kind[0], pace=[.4, .8])
        if kind.startswith("notes"): ids = [r.choice(NOTES if r.random() < .6 else CHS) for _ in range(16)]; style = dict(miss=.3, fidget=.35 if kind == "notesnoisy" else .1, talk=.2 if kind == "notesnoisy" else .05, think=[.7, 2.4], chord=[.3, 1.6])
        if kind == "slips": style = dict(slip=1, fix=.5)
        if kind == "clean": ids = [r.choice(NOTES if r.random() < .45 else CHS + CH) for _ in range(20)]; style = dict(fidget=.1, talk=.05, think=[.7, 1.8], chord=[.4, 1.6])   # single notes and chords, all of them right: what is played again and again and not heard?
        if kind == "both": ids = [r.choice([x for x in SC if x.endswith("|b")]) for _ in range(10)]; style = dict(slip=.4, fix=.5, fidget=.2, think=[.6, 1.8], pace=[.28, .85], hold=[.3, 2.0])
        if kind == "talky": ids = [r.choice(NOTES if r.random() < .6 else CHS) for _ in range(16)]; style = dict(miss=.45, fidget=.9, talk=.8, think=[1.8, 3.6], chord=[.3, 1.6])
        if kind == "talkboth": ids = [r.choice([x for x in SC if x.endswith("|b")]) for _ in range(8)]; style = dict(slip=.2, fidget=.9, talk=.8, during=.2, think=[1.8, 3.6], pace=[.3, .85], hold=[.3, 2.0])
        if kind == "talkscale": ids = [r.choice(SC) for _ in range(8)]; style = dict(slip=.3, fidget=.9, talk=.8, during=.3, think=[1.8, 3.6], pace=[.3, .85], hold=[.3, 2.0])
        if kind == "noisy": style = dict(slip=0, fidget=.7, talk=.35)
        if kind == "daily": style = dict(slip=.3, fidget=.3, talk=.15, during=.15, think=[.6, 2.2], pace=[.3, .85], hold=[.3, 2.0], chord=[.35, 2.0])
        if kind == "quick": style = dict(think=[.45, .9], pace=[.24, .4], hold=[.3, .9], chord=[.3, 1.0])
        if kind == "hold": style = dict(think=[.5, 1.6], hold=[1.0, 2.6], chord=[1.0, 2.6])
        out.append(dict(k=k, kind=kind, room=c, ids=ids, style=style, seed=k + 1))
    return out
def work(args):
    page, jobs, out, w = args; port = serve(); res = []
    with sync_playwright() as p:
        b = launch(p); pg = None
        for j in jobs:
            t = time.time()
            try:
                if pg: pg.context.close()
                pg = ear_page(b, port, page); qs = pg.evaluate("async ([room, ids, style, seed, deep]) => { const E = __EAR; await E.setup(room); await E.begin(); E.deep = deep; return await E.session(ids, style, seed); }", [j["room"], j["ids"], j["style"], j["seed"], bool(os.environ.get("DEEP"))])
                rec = dict(j, page=page, qs=qs, errs=pg.evaluate("window.__ERR")[:3], sec=round(time.time() - t, 1))
            except Exception as e: rec = dict(j, page=page, qs=[], errs=[str(e)[:300]], sec=0); pg = None
            with open(out, "a") as f: f.write(json.dumps(rec) + "\n")
        b.close()
if __name__ == "__main__":
    out, page, n = outside(sys.argv[1]), put(sys.argv[2]), int(sys.argv[3]); kinds = (sys.argv[4] if len(sys.argv) > 4 else "plain").split(","); base = int(sys.argv[5]) if len(sys.argv) > 5 else 0
    jobs = [j for kd in kinds for j in make(n, kd, base)]; open(out, "w").close(); W = 2
    with mp.get_context("spawn").Pool(W) as pool: pool.map(work, [(page, jobs[i::W], out, i) for i in range(W)])
