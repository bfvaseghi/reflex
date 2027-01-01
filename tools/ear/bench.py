"""Serves a built copy of Reflex with a way into its script, and opens it in Chrome with a clock and a microphone that are made up.
Everything big or private stays out of the repository, in ~/reflex-ear (or wherever REFLEX_EAR says): the pianos, the pages served, what comes out."""
import functools, hashlib, http.server, json, os, pathlib, random, shutil, sys, threading, time
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]; WORK = pathlib.Path(os.environ.get("REFLEX_EAR") or pathlib.Path.home() / "reflex-ear"); S = WORK / "serve"; S.mkdir(parents=True, exist_ok=True)
LIBS = ["vexflow-4.2.2.js", "tonal-5.0.0.min.js", "tonejs-midi-2.0.28.js", "ts-fsrs-5.4.2.js", "pitchy-4.1.0.js", "piano.bin", "jost-var.woff2", "reflex-score-400.woff2", "reflex-score-700.woff2"]
RECS = {"live": ("reflex_vexflow_urtext_v1", "player-live.json"), "trial": ("reflex_trial_v11", "player-trial.json")}   # made-up players, a few weeks in
def put(page):
    """page: a built index.html, such as index.html or new/index.html in this repository. Comes back with the name it is served under"""
    page = pathlib.Path(page).resolve(); t = page.read_text(encoding="utf-8").replace('src="../', 'src="'); name = ("trial-" if "const RX_TRIAL = true" in t else "live-") + hashlib.md5(t.encode()).hexdigest()[:8]; d = S / name; d.mkdir(exist_ok=True)
    i = t.rindex("})();"); (d / "index.html").write_text(t[:i] + "\n  window.__x = (code) => eval(code);\n" + t[i:], encoding="utf-8")
    for l in LIBS: shutil.copy(next(f for f in (page.parent / l, ROOT / l) if f.exists()), d / l)
    (d / "sw.js").write_text('const BUILD = "";\n'); return name
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve():
    b = S / "bank"
    if not b.exists() and (WORK / "bank").exists(): b.symlink_to(WORK / "bank")
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(S))); threading.Thread(target=s.serve_forever, daemon=True).start(); return s.server_address[1]
def launch(p):
    c = os.environ.get("CHROME") or next((c for c in ("google-chrome", "chromium", "chromium-browser", "chrome") if shutil.which(c)), None)
    return p.chromium.launch(executable_path=shutil.which(c) if c else None, args=["--no-sandbox"])
def ms(y, m, d, h=19, mi=30):
    import datetime, zoneinfo
    return int(datetime.datetime(y, m, d, h, mi, tzinfo=zoneinfo.ZoneInfo("America/New_York")).timestamp() * 1000)
def X(pg, code): return pg.evaluate("(c)=>window.__x(c)", code)
def ear_page(b, port, name, start=None, store=None, sr=48000, seed=1):
    """the page, nine seconds after it opened, with a pianist (play.js) in front of its microphone (ear.js). seed: for the page's own random choices, so that a run can be repeated"""
    c = b.new_context(timezone_id="America/New_York", locale="en-US", service_workers="block", viewport={"width": 1280, "height": 800}); pg = c.new_page(); pg.set_default_timeout(0)
    c.add_init_script(f"window.__START={int(start or ms(2026, 12, 30, 15, 0))};window.__EARSR={sr};(() => {{ let s = {int(seed)} * 7919; Math.random = () => {{ s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }}; }})();\n{(HERE.parent / 'clock.js').read_text(encoding='utf-8')}\n" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});" for k, v in (store or {}).items()))
    pg.goto(f"http://127.0.0.1:{port}/{name}/index.html")
    for _ in range(200):
        if pg.evaluate("!!(window.FSRS&&window.Vex&&window.Tonal&&window.__x)"): break
        time.sleep(0.05)
    else: sys.exit("the page did not start")
    pg.evaluate("window.__VC.adv(9000)"); pg.evaluate((HERE / "ear.js").read_text(encoding="utf-8")); X(pg, (HERE / "play.js").read_text(encoding="utf-8")); return pg
def outside(path):
    """where results go: into the working folder, unless a whole path is given"""
    p = pathlib.Path(path); p = p if p.is_absolute() else WORK / "out" / p; p.parent.mkdir(parents=True, exist_ok=True); return str(p)
