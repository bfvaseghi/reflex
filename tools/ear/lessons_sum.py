"""lsum.py [-N] FILES: whole lessons, everything played right: what was marked wrong, told wrong, or got stuck"""
import sys, json, collections
from score import judge
a = sys.argv[1:]; show = int(a.pop(0)[1:]) if a[0].startswith("-") else 0
for f in a:
    g = collections.OrderedDict(); ev = 0; er = 0; places = wrongp = 0; bad = []; lag = []; open1 = shut = 0
    for l in open(f):
        r = json.loads(l); ev += 1; er += bool(r["errs"])
        for q in r["qs"]:
            if q["kind"] == "warm": open1 += 1; d = next((x for x in q["log"] if x["k"] == "done"), None); shut += bool(q.get("stuck")) or not d or bool(q.get("gave")); continue   # the opening step: was middle C heard the first time
            if not q["played"]: continue
            n = len(q["cols"]); big = any(len(c) > 2 for c in q["cols"]); fam = q["id"].split(":")[0]
            name = ("scale" if fam == "sc" else "row of chords" if big else "row of notes") if n > 1 else ("chord" if big else "one note" if fam in ("note", "rd", "acc", "ksr") and len(q["cols"][0]) == 1 else "other single")
            js = [x for x in judge(q) if x[0] not in ("moved", "never closed")]
            if q["kind"] == "study": js = [x for x in js if x[0] != "marked"]
            g.setdefault(name, []).append(js); done = next((x for x in q["log"] if x["k"] == "done"), None)
            if done and done.get("marks") and q["kind"] != "study": places += len(done["marks"]); wrongp += sum(1 for m in done["marks"] if not m[0])
            for p in q["played"]:
                if p.get("again"): continue
                x = next((x for x in q["log"] if x["k"] == "col" and x["i"] == p["i"] and x["t"] > p["t"] - .05), None)
                if x: lag.append(x["t"] - p["t"])
            if js: bad.append((r["k"], r["room"]["piano"], r["room"]["mic"], q["id"], q["kind"], [(x[0], x[1], round(x[2], 2), x[3]) for x in js][:3]))
    lag.sort(); print(f"\n{f}: {ev} lessons, errors {er}, middle C not heard at once in {shut} of {open1} | places in rows marked wrong {wrongp} of {places} ({100*wrongp/max(1,places):.1f}%) | green after {1000*lag[len(lag)//2]:.0f} ms, nine in ten within {1000*lag[int(len(lag)*.9)]:.0f}")
    for k, l in g.items(): c = collections.Counter(b for js in l for b in {x[0] for x in js}); w = sum(bool(js) for js in l); print(f"   {k:14s} {len(l):4d} asked, {w:3d} ({100*w/len(l):.1f}%) with anything wrong", dict(c))
    for b in bad[:show]: print("     ", *b)
