/* Somebody learning, in front of the song lines on the page: stops to find the next note, keys put right, bars gone over again. What he really did is kept beside what
   Reflex made of it, and when each note took its colour. Loaded after play.js by reading.py. */
(() => {
  const E = window.__EAR, { U, rnd, pick } = E, ctx = new AudioContext(), sps = new Set();
  E.rec = [];
  ctx.createScriptProcessor = (n) => { const s = { n, on: false, buf: new Float32Array(n), k: 0, onaudioprocess: null, connect() { s.on = true; }, disconnect() { s.on = false; } }; sps.add(s); return s; };
  const step0 = E.step; E.step = async () => {
    await step0(); const x = E.rec.pop(); E.rec.length = 0;
    for (const s of [...sps]) { if (!s.on || !s.onaudioprocess) { if (!s.on && s.k) sps.delete(s); continue; } s.buf.set(x, s.k); s.k += x.length; if (s.k >= s.n) { s.k = 0; const b = s.buf.slice(); s.onaudioprocess({ inputBuffer: { getChannelData: () => b } }); } }
    for (let k = 0; k < 6; k++) await null;
  };
  /* st: pace (seconds a beat), think (before the first note), hunt: chance of a pause before a note, hunts: how long, slip: chance of a wrong key, fix: chance that it is put right at once,
     back: chance that after a slip he goes back to the start of the bar */
  E.reading = async (st, seedNo, lines) => {
    E.seed(seedNo); { let z = seedNo * 7919 + 13; Math.random = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; }; for (let i = 0; i < 9; i++) Math.random(); } E.log = []; playReferencePitches = async () => {}; if (!rxM().check) rxM().check = { d: rxMemToday(), no: {}, n: 0, skip: 1 };
    if (st.lv) { const rd = rxReadLog(); Object.assign(rd.lv, st.lv); }
    state.showTestStrip = false; if (st.hands) state.readHands = st.hands;
    if (st.lesson) { const keep = E.keep = {}; E.closed = null; rxMem.from = "today"; rxOpenStage("read"); rxMicOn(); rxReadStart({ lesson: true, n: st.lesson, from: keep, onClose: (L) => { E.closed = { done: L.done, n: L.n, i: L.i, sum: rxReadSum(L.done), song: rxReadLog().song }; } }); } else rxOpenRead(); await E.wait(.3);
    const out = []; let cur = null, q = null; const guard = E.t + lines * 90;
    while (E.t < guard && out.filter(o => o.res).length < lines) {
      if (st.lesson && E.closed) break; const T = rxTake;
      if (T && T.line && T.events && T.rec && T.rec.sr && !T.rec.heard && (T !== cur || T.line !== (q && q.line))) {
        cur = T; q = { line: T.line, h: T.line.h, name: T.line.g.name, head: [...document.querySelectorAll('#rxTakeTitle,#rxTakeSub,#rdTitle,#rdCue')].map(e => e.textContent).filter(Boolean), d: T.line.d, ev: T.events.map(e => e.notes.map(n => n.midi)), did: [], t: E.t, says: [] }; out.push(q);
        if (rnd() < (st.noise || 0)) { const a = E.t + U(.2, 1), lv = E.C.level + U(-18, -5); if (rnd() < .4) E.knock(a, lv); else E.recorded(a, lv, rnd() < .5 ? k => k === "word" : k => k !== "word"); q.noise = +a.toFixed(2); }
        const keys = [], v = U(.3, .75), ev = T.events; let t = E.t + U(...st.think), pace = U(...st.pace);
        const press = (ms, len) => ms.forEach((m, x) => keys.push({ midi: m, on: t + (x ? .012 * Math.abs(E.norm()) : 0), off: t + len, vel: Math.max(.05, Math.min(.95, v + .1 * E.norm())) }));
        const state = ev.map(() => null); let i = 0, went = 0;
        while (i < ev.length) {
          const len = ((i < ev.length - 1 ? ev[i + 1].beat : T.beats) - ev[i].beat) * pace, ms = ev[i].notes.map(n => n.midi);
          if (i && rnd() < st.hunt) { const p = U(...st.hunts); t += p; q.longest = Math.max(q.longest || 0, +(p + len).toFixed(1)); }
          if (rnd() < st.slip && !state[i]) {
            const x = Math.floor(rnd() * ms.length); let bad = ms[x]; for (let g = 0; g < 9 && ms.includes(bad); g++) bad = ms[x] + pick([1, -1, 2, -2]); const w = ms.slice(); w[x] = bad;
            if (rnd() < st.fix) { press(w, U(.35, .7)); t += U(.6, 1.4); press(ms, len * .95); state[i] = ["fixed", x, bad]; t += len; i++; }
            else if (rnd() < st.back && went < 1) { press(w, U(.35, .7)); t += U(.7, 1.6); state[i] = ["fixed", x, bad]; went++; while (i > 0 && ev[i - 1].barK === ev[i].barK) i--; }
            else { press(w, len * .95); state[i] = ["wrong", x, bad]; t += len; i++; }
            continue;
          }
          if (rnd() < (st.noise || 0) * .12) (E.later = E.later || []).push(t + U(0, len)); press(ms, len * U(.8, 1)); if (!state[i]) state[i] = ["right"]; t += len * (1 + .06 * E.norm()); i++;
        }
        q.did = state; q.back = went; q.end = t; q.keys = keys.map(k => [+k.on.toFixed(2), k.midi]); E.queue = keys.sort((a, b) => a.on - b.on);
      }
      // the mix holds some twenty seconds, so he plays what comes in the next few
      if (E.queue && E.queue.length && E.queue[0].on < E.t + 3) { const now = []; while (E.queue.length && E.queue[0].on < E.t + 4) now.push(E.queue.shift()); E.play(now); }
      if (E.later && E.later.length && E.later[0] < E.t + .5) { const a = E.later.shift(), lv = E.C.level + U(-22, -8); E.recorded(Math.max(a, E.t + .05), lv, rnd() < .5 ? k => k === "word" : k => k !== "word"); }
      await E.step();
      if (q && !q.res && cur === rxTake && cur && cur.over && cur.result) { const r = cur.result; q.res = { right: r.right, total: r.total, notes: r.res.map(z => [z.found ? 1 : 0, z.notes.map(n => [n.ok ? 1 : 0, n.wrong == null ? null : n.wrong, n.unsure ? 1 : 0])]) }; q.at = E.t; q.left = E.queue ? E.queue.length : 0; q.say = (document.querySelector(".read-was:last-child .read-say") || {}).innerText || (document.getElementById("rxTakeStatus") || {}).textContent;
        if (E.queue && E.queue.length) { const until = q.end + .8; E.queue = E.queue; while (E.t < until) { if (E.queue.length && E.queue[0].on < E.t + 3) { const now = []; while (E.queue.length && E.queue[0].on < E.t + 4) now.push(E.queue.shift()); E.play(now); } await E.step(); if (rxTake && rxTake.over && rxTake !== cur) break; } q.over = true; break; } }
      if (q && !q.res && cur && cur.hue && cur === rxTake) { const H = q.hue = q.hue || {}; q.ev.forEach((ms, i) => ms.forEach((m, x) => { const v = cur.hue[`--q${i}-${m}`]; if (!v) return; const o = H[i + "." + x] = H[i + "." + x] || { g: null, r: null, n: 0 }; if (v === RX_OK && o.g == null) o.g = +E.t.toFixed(2); if (v === RX_NO && o.v !== v) { o.n++; if (o.r == null) o.r = +E.t.toFixed(2); } o.v = v; })); }
      const s = (document.getElementById("rxTakeStatus") || {}).textContent; if (q && s && q.says[q.says.length - 1] !== s) q.says.push(s);
      if (q && !q.res && E.t > q.end + 25) { q.hung = true; const R = rxTake && rxTake.rec; q.dbg = R ? { on: R.pos.map(x => +x.toFixed(2)), cut: R.cut, n: R.n / R.sr, heard: R.heard, asking: R.asking, now: +E.t.toFixed(2), room: R.room, seen: R.seen && { c: R.seen.c, mid: R.seen.mid, end: R.seen.end, age: R.seen.age, sure: R.seen.sure, err: R.seen.r.error, res: (R.seen.r.res || []).map(z => [z.found ? 1 : 0, +z.at.toFixed(2), z.notes.map(n => n.ok ? 1 : n.wrong || 0)]) } } : 'norec'; break; }
    }
    return out.map(o => Object.assign({}, o, { line: undefined }));
  };
})();
