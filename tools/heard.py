#!/usr/bin/env python3
"""What Reflex makes of the sounds it misheard: then, and now.

    python3 tools/heard.py reflex-misheard-2026-12-31.zip            the page the sounds came from, as it is built in this folder
    python3 tools/heard.py FILE.zip --page /path/to/index.html       another build of it
    python3 tools/heard.py FILE.zip --only 2 --all                   one sound, with everything the quick listener thought

Each sound is played into the page again, with the same questions up at the same moments. Nothing leaves this machine.
Needs Python with Playwright, and Google Chrome or Chromium (CHROME=/path/to/it if it isn't found)."""
import argparse, functools, http.server, json, os, pathlib, shutil, sys, tempfile, threading, time, zipfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent
KEYS = {"live": "reflex_vexflow_urtext_v1", "trial": "reflex_trial_v11"}
NOTE = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"]
name = lambda m: f"{NOTE[m % 12]}{m // 12 - 1}" if isinstance(m, (int, float)) else str(m)
names = lambda l: " ".join(name(m) for m in l)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def say(q):
    w = q["what"]
    if w == "heard": return f"heard {names(q['keys']) if q.get('keys') else name(q.get('key'))} ({q.get('by', 'mic')}), step {q.get('step', 0) + 1}" + (f", {names(q['odd'])} odd" if q.get("odd") else "")
    if w == "told wrong": return f"TOLD WRONG: {name(q.get('key'))}, step {q.get('step', 0) + 1}"
    if w == "answer": return "answer: " + ("right" if q.get("ok") else "not right") + (f", in {q['ms'] / 1000:.1f} s" if q.get("ms") else "") + (f", marks {''.join('+' if m['ok'] else '-' for m in q['marks'])}" if q.get("marks") else "")
    return w
def part(l, a, b): return [q for q in l if a <= q["at"] < b and q["what"] != "asked"]
def main():
    p = argparse.ArgumentParser(); p.add_argument("zip"); p.add_argument("--page"); p.add_argument("--only", type=int); p.add_argument("--all", action="store_true"); a = p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp); z = zipfile.ZipFile(a.zip); inside = {pathlib.PurePosixPath(n).name: z.read(n) for n in z.namelist() if not n.endswith("/")}; when = {pathlib.PurePosixPath(i.filename).name: i.date_time for i in z.infolist()}
        clips = sorted((n for n in inside if n.endswith(".wav")), key=lambda n: int(n.split(".")[0])); infos = {n: json.loads(inside[n.replace(".wav", ".json")]) for n in clips}; copy = next(iter(infos.values()))["copy"]
        page = pathlib.Path(a.page) if a.page else ROOT / ("new/index.html" if copy == "trial" else "index.html"); text = page.read_text(encoding="utf-8").replace('src="../', 'src="')
        at = text.rindex("})();"); (tmp / "index.html").write_text(text[:at] + "\n  window.__x = (code) => eval(code);\n" + text[at:], encoding="utf-8")   # a way into the page's own script
        for folder in (ROOT, page.parent):
            for f in list(folder.glob("*.js")) + list(folder.glob("*.woff2")) + list(folder.glob("piano.bin")):
                if f.name != "sw.js": shutil.copy(f, tmp / f.name)
        (tmp / "sw.js").write_text('const BUILD = "";\n')
        for n in clips: (tmp / n).write_bytes(inside[n])
        s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(tmp))); threading.Thread(target=s.serve_forever, daemon=True).start()
        chrome = os.environ.get("CHROME") or next((c for c in ("google-chrome", "chromium", "chromium-browser", "chrome") if shutil.which(c)), None)
        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path=shutil.which(chrome) if chrome else None, args=["--no-sandbox"])
            for n in clips:
                if a.only and n != f"{a.only}.wav": continue
                info = infos[n]; c = b.new_context(viewport={"width": 393, "height": 852}, service_workers="block"); pg = c.new_page(); pg.set_default_timeout(0)
                start = int(time.mktime(when[n] + (0, 0, -1)) * 1000); record = json.dumps(inside.get("record.json", b"").decode("utf-8"))
                c.add_init_script(f"window.__START = {start};\n{(HERE / 'clock.js').read_text(encoding='utf-8')}\n{{ const r = {record}; if (r) localStorage.setItem('{KEYS[copy]}', r); }}")
                pg.goto(f"http://127.0.0.1:{s.server_address[1]}/index.html")
                for _ in range(200):   # its clock stands still, so it is asked from here whether it is ready
                    if pg.evaluate("!!(window.FSRS && window.Vex && window.Tonal && window.__x)"): break
                    time.sleep(0.05)
                else: sys.exit("the page did not start")
                pg.evaluate("window.__VC.adv(9000)"); pg.evaluate("(c)=>window.__x(c)", (HERE / "heard.js").read_text()); r = pg.evaluate("([u, i]) => window.__heard(u, i)", [n, info])
                print(f"\n{n}  {info['seconds']} s, {info['tapped'][:24]}, Reflex {info['reflex']} {copy}. Tapped for: {info['why']}. Now: {r.get('reflex', '?')}")
                if r.get("error") or r.get("errors"): print("  ", r.get("error") or r["errors"])
                if r.get("error"): c.close(); continue
                asks = [q for q in info["happened"] if q["what"] == "asked"]; now = r["happened"]
                for k, q in enumerate(asks):
                    end = asks[k + 1]["at"] if k + 1 < len(asks) else 1e9
                    print(f"  {max(q['at'], 0):6.2f}  asked {q['id']} ({q['kind']}): {' | '.join(names(l) for l in q['keys'])}")
                    for title, l in (("then", info["happened"]), ("now", now)):
                        got = part(l, q["at"], end); print(f"          {title:4} " + ("\n               ".join(f"{x['at']:6.2f}  {say(x)}" for x in got) if got else "nothing heard"))
                if r["end"]: print(f"          at the end: step {r['end']['step'] + 1} of {r['end']['of']}" + (", and a key was struck that nothing came of" if r["end"]["unheard"] else "")); print("          the closer look:", json.dumps(r["end"]["closer"], ensure_ascii=False)[:600])
                if a.all: print("\n".join(f"          {q['at']:6.2f}  {name(q['m']) if q['m'] is not None else '-':4} {q['q'] or 0:.2f}  {q['why'] or ''} {'taken' if q['acc'] is not None else ''}" for q in info["quick"]))
                c.close()
            b.close()
if __name__ == "__main__": main()
