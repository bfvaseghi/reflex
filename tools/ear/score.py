"""score.py FILE...: what was heard that was never played, and what was played and not heard right"""
import sys, json, collections
def judge(q):
    """one scale (or chord): a list of what went wrong"""
    bad = []; n = len(q["cols"]); first = {}; slip = q.get("slip")
    for p in q["played"]: first.setdefault(p["i"], p["t"])
    t0 = min(first.values()) if first else 0; seen = set(); done = next((l for l in q["log"] if l["k"] == "done"), None)
    for l in q["log"]:
        if l["k"] == "col" and n > 1:
            i = l["i"]
            if i in seen: continue
            seen.add(i)
            if l["t"] < first.get(i, 1e9) - .02: bad.append(("early", i, l["t"] - t0, l["by"]))
            elif l["by"] == "row passed" and not (slip and slip["i"] == i): bad.append(("passed", i, l["t"] - t0, ""))
        if l["k"] == "col" and n == 1 and q["played"] and not any(b[0] == "green too soon" for b in bad):
            good = min((p["t"] for p in q["played"] if not p.get("bad")), default=1e9)
            if l["t"] < good - .02: bad.append(("green too soon", 0, l["t"] - good, l["by"]))
        if l["k"] == "miss" and not (slip and l["t"] >= slip["t"] - .02): bad.append(("told", l["i"], l["t"] - t0, l["s"]))
        if l["k"] == "move": bad.append(("moved", 0, l["t"] - t0, [l["a"], l["b"]]))
    if q.get("stuck") and not (slip and not slip["fixed"] and slip["i"] == n - 1 and q["stuck"][0][1] == n - 1 and len(q["stuck"]) == 1): bad.append(("stuck", q["stuck"][0][1], 0, q["stuck"]))
    if done and n > 1 and done["marks"]:
        wrong = [i for i, m in enumerate(done["marks"]) if not m[0]]
        if not slip:
            if wrong: bad.append(("marked", wrong[0], 0, [(i, done["marks"][i][1]) for i in wrong]))
        else:
            again = slip["i"] > 0 and slip["fixed"] and slip["bad"] in q["cols"][slip["i"] - 1]   # the key before it, pressed twice: that is let pass on purpose
            if slip["i"] not in wrong and not again and not (slip["i"] == 0 and slip["fixed"]): bad.append(("slip missed", slip["i"], 0, [slip["good"], slip["bad"], slip["fixed"], [(i, done["marks"][i][1]) for i in wrong]]))
            other = [i for i in wrong if i != slip["i"]]
            if other: bad.append(("marked too", other[0], 0, [(i, done["marks"][i][1]) for i in other]))
    if slip and n == 1 and not any(l["k"] == "miss" for l in q["log"]) and not (done and done["wrong"]): bad.append(("slip missed", 0, 0, [slip["good"], slip["bad"], q["cols"]]))
    if done and not slip and n == 1 and not done["ok"] and not any(b[0] == "told" for b in bad): bad.append(("marked", 0, 0, done["wrong"]))
    if q.get("only"):
        ok = bool(done and done["clean"]) and not q.get("stuck"); return [("one hand passed", 0, 0, q["only"])] if ok else []
    if not done: bad.append(("never closed", 0, 0, ""))
    return bad
def table(files, show=0):
    for f in files:
        recs = [json.loads(l) for l in open(f)]; groups = collections.OrderedDict()
        for r in recs:
            for q in r["qs"]:
                if q["kind"] == "warm": continue
                g = ("scale, both hands" if q["id"].endswith("|b") else "scale, one hand") if q["id"].startswith("sc:") else "one note" if q["id"].startswith("note:") else "chord"; groups.setdefault((r["kind"], g), []).append((r, q, judge(q)))
        print(f"\n{f}: {len(recs)} evenings, errors {sum(bool(r['errs']) for r in recs)}")
        for (kd, g), l in groups.items():
            c = collections.Counter(b[0] for _, _, bs in l for b in {x[0]: x for x in bs}.values()); start = sum(any(x[0] in ("early", "told", "passed", "marked", "marked too") and x[1] <= 1 for x in bs) for _, _, bs in l); any_ = sum(bool([x for x in bs if x[0] not in ("moved",)]) for _, _, bs in l)
            d = sorted(l["t"] - p["t"] for _, q, _ in l for p in q["played"] if not p.get("bad") and not p.get("again") for l in [next((x for x in q["log"] if x["k"] == "col" and x["i"] == p["i"] and x["t"] > p["t"] - .05), None)] if l); lag = f"green after {1000*d[len(d)//2]:.0f} ms, nine in ten within {1000*d[int(len(d)*.9)]:.0f}" if d else ""
            print(f"  {kd:7s} {g:18s} {len(l):4d} asked, {any_:4d} ({100*any_/len(l):.0f}%) with anything wrong, {start} at its first two notes | {lag} |", dict(c))
        if show:
            k = 0
            for (kd, g), l in groups.items():
                for r, q, bs in l:
                    if bs and k < show : k += 1; print("   ", r["k"], r["room"]["piano"], "hall" if r["room"]["hall"] else "", r["room"]["mic"], q["id"], "slip" if q.get("slip") else "", [(b[0], b[1], round(b[2], 2), b[3]) for b in bs][:4])
if __name__ == "__main__": a = sys.argv[1:]; n = int(a.pop(0)[1:]) if a[0].startswith("-") else 0; table(a, n)
