"""real.py PAGE SONG HAND [SLOWER] [BEAT]: a song line played into the page in real time, through Chrome's own microphone fed from a file.
HAND: t, b or 2 (both). SLOWER: how many times slower than this computer the page is to think it runs, 4 for an old phone. BEAT: seconds to a beat, .6 to begin with.
The other tests run on a clock of their own, where listening takes no time and every sound comes when it should. This one says when each note turned green after its
key went down, how many strikes were counted as they came, and for how long the page was ever held up. Needs fetch.sh few."""
import sys, json, base64, wave, shutil, time
from bench import *
import bench
SONG = r'''(() => {
  window.__song = (name, h) => {   // goes on with this song, as if it had been begun yesterday
    state.showTestStrip = false; state.readHands = h; const rd = rxReadLog(); while (rd.log.length < 5) rd.log.push({ d: rxMemToday(), id: "x", h: "t", n: 9, ok: 8, bpm: 80, lv: 1, stops: 0 });
    const t = rxAirs().find(x => x.name === name), k = Object.assign({}, rxReadKnown(), { sign: new Set([1, -1]), beat: new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) });
    const o = rxBookWays(t, h, k).sort((a, b) => b.w - a.w || a.d - b.d)[0]; rd.song = { id: t.id, h, key: o.key, at: 0, d: "" }; rxOpenRead();
  };
  window.__mic = async () => { if (!micActive) await toggleMicrophone(); };   // without one the trial asks for keys on the screen, one hand at a time
  window.__take = () => rxTake; window.__ok = () => RX_OK; window.__keys = () => rxTake.events.map(e => e.notes.map(n => n.midi)); window.__beside = () => !!rxlBeside;
})()'''
PLAY = r'''async ([name, h, beat]) => {
  const E = __EAR; await E.setup({ piano: "iowa", rt: .4, far: .3, mic: "phone", level: -24, room: -64, cents: -25, press: -26, seed: 3 }); await E.begin(); __song(name, h); await E.wait(.5);
  const T = __take(), ev = T.events, keys = [], t0 = E.t; let t = t0 + 8; E.rec = [];
  ev.forEach((e, i) => { const len = ((ev[i + 1] || { beat: T.beats }).beat - e.beat) * beat; e.notes.forEach(n => keys.push({ midi: n.midi, on: t, off: t + len * .95, vel: .5 })); t += len; });
  const on = keys.map(k => +(k.on - t0).toFixed(3)), all = __keys();
  while (E.t < t + 6) { const now = []; while (keys.length && keys[0].on < E.t + 4) now.push(keys.shift()); if (now.length) E.play(now); await E.step(); }
  const o = new Int16Array(E.rec.length * 512); let a = 0; E.rec.forEach(x => x.forEach(v => { o[a++] = Math.max(-32768, Math.min(32767, Math.round(v * 32767))); }));
  let s = ""; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { on, all, sound: btoa(s) };
}'''
WATCH = r'''async ([name, h]) => {
  const W = window.__W = { keys: null, green: {}, red: {}, on: [], long: [], res: null }; new PerformanceObserver(l => l.getEntries().forEach(e => W.long.push([e.startTime, Math.round(e.duration)]))).observe({ entryTypes: ["longtask"] });
  await __mic(); __song(name, h); let first = null;
  setInterval(() => {
    const T = __take(); if (!first) { first = T; W.keys = __keys(); } if (!T || T !== first) return; if (T.rec && T.rec.on.length > W.on.length) W.on = T.rec.on.slice(); if (T.result && !W.res) W.res = [T.result.right, T.result.total];
    Object.entries(T.hue || {}).forEach(([k, v]) => { const to = v === __ok() ? W.green : v ? W.red : null; if (to && !(k in to)) to[k] = performance.now(); });
  }, 8);
}'''
if __name__ == "__main__":
    page = put(sys.argv[1]); name, hand = sys.argv[2], sys.argv[3]; slow = float(sys.argv[4]) if len(sys.argv) > 4 else 1; beat = float(sys.argv[5]) if len(sys.argv) > 5 else .6
    key, f = RECS[page.split("-")[0]]; rec = (bench.HERE / f).read_text(encoding="utf-8"); port = serve(); wav = str(outside("real.wav"))
    with sync_playwright() as p:
        b = launch(p); pg = ear_page(b, port, page, store={key: rec}); pg.set_viewport_size({"width": 393, "height": 760}); X(pg, SONG); r = pg.evaluate(PLAY, [name, hand, beat]); b.close()
        with wave.open(wav, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(base64.b64decode(r["sound"]))
        b = p.chromium.launch(executable_path=shutil.which("google-chrome"), args=["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", f"--use-file-for-fake-audio-capture={wav}%noloop", "--autoplay-policy=no-user-gesture-required"])
        cx = b.new_context(service_workers="block", viewport={"width": 393, "height": 760}, permissions=["microphone"]); cx.add_init_script(f"try {{ if (!localStorage.getItem({json.dumps(key)})) localStorage.setItem({json.dumps(key)}, {json.dumps(rec)}); }} catch (e) {{}}")
        pg = cx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto(f"http://127.0.0.1:{port}/{page}/index.html"); pg.wait_for_function("!!(window.FSRS && window.Vex && window.Tonal && window.__x)")
        if slow > 1: cx.new_cdp_session(pg).send("Emulation.setCPUThrottlingRate", {"rate": slow})
        X(pg, SONG); pg.evaluate(WATCH, [name, hand]); time.sleep(r["on"][-1] + 9); q = pg.evaluate("() => Object.assign({ beside: __beside() }, __W)"); b.close()
    if q["keys"] != r["all"]: print("another line came up than the one that was played:", q["keys"])
    late, k, none = [], 0, 0
    for i, ms in enumerate(r["all"]):
        for m in ms:
            at = q["green"].get(f"--q{i}-{m}"); none += at is None
            if at and q["on"]: late.append(at - q["on"][0] - 1000 * (r["on"][k] - r["on"][0]))
            k += 1
    late.sort(); held = [d for s, d in q["long"] if q["on"] and s > q["on"][0]]
    print(page, name, hand, {"right": q["res"] or "the line wasn’t over nine seconds after the last key", "never green": none, "red for a moment": len(q["red"]), "green after ms": [round(late[int(x * (len(late) - 1))]) for x in (.5, .9, 1)] if late else None,
        "strikes counted": f"{len(q['on'])} of {len(r['all'])}", "held up over 50 ms": held, "listens beside the page": q["beside"]}, errs[:3])
