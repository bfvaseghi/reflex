/* The pianist: reads the question off the page, thinks for a moment, plays it. What was really played is kept beside what Reflex made of it. */
(() => {
  const E = window.__EAR, VC = window.__VC, { U, rnd, pick } = E, now = () => performance.now(), L = (k, o) => E.log.push(Object.assign({ k, t: +(E.t).toFixed(3) }, o));
  const nop = () => {}; renderVexFlowScore = nop; updateHudAndStrips = nop; rxPanel = nop; rxLessonBar = nop; rxFit = nop; if (typeof rxKeepAwake === "function") rxKeepAwake = nop;
  if (typeof rxlBeside !== "undefined") rxlBeside = false;
  const wrap = (name, f) => { const old = eval(name); eval(`${name} = function () { return (${f}).call(this, old, arguments); }`); };
  const HOOK = { old: {} }; window.__HOOK = HOOK;
  HOOK.old.cc = completeCurrentColumn; completeCurrentColumn = function (...a) { L("col", { i: activeColIdx, n: currentCols.length, by: HOOK.by || "quick" }); return HOOK.old.cc.apply(this, a); };
  HOOK.old.rs = rxRowStep; rxRowStep = function (i, keys) { const w = HOOK.by; HOOK.by = keys ? "row" : "row passed"; try { return HOOK.old.rs.apply(this, arguments); } finally { HOOK.by = w; } };
  HOOK.old.sm = rxShowMiss; rxShowMiss = function (m, s) { L("miss", { i: activeColIdx, m, s }); return HOOK.old.sm.apply(this, arguments); };
  HOOK.old.dp = handleDetectedPitch; handleDetectedPitch = function (m, src) { L("key", { m, src, i: activeColIdx }); return HOOK.old.dp.apply(this, arguments); };
  HOOK.old.sv = setVerdict; setVerdict = function (tone, msg, p, more) { if (msg) L("say", { tone, msg, more: more || "" }); return HOOK.old.sv.apply(this, arguments); };
  HOOK.old.mv = rxRowMove; rxRowMove = function (a, b) { L("move", { a, b }); return HOOK.old.mv.apply(this, arguments); };
  HOOK.old.md = rxMemDone; rxMemDone = function () { const c = rxMem.s && rxMem.s.cur, was = c && c.done, r = HOOK.old.md.apply(this, arguments); if (c && !was && c.done) L("done", { id: c.id, kind: c.kind, clean: c.clean, ok: c.kind === "warm" ? true : (rxMem.s.log[rxMem.s.log.length - 1] || {}).ok, wrong: c.wrong.slice(), marks: c.marks ? c.marks.map(m => [m.ok ? 1 : 0, m.got == null ? null : m.got, Math.round(m.ms)]) : null }); return r; };
  HOOK.old.rt = rxRowTake; rxRowTake = function (r, f) { if (E.deep) L("row", { at: r && r.at, hits: r && r.hits, tune: r && +(r.tune || 0).toFixed(1), cols: r && r.cols ? r.cols.map(q => [q.st, q.low == null ? null : +q.low.toFixed(1), q.keys, q.bad, q.tried ? [q.tried.k, +q.tried.z.toFixed(1)] : null, q.extra, q.t == null ? null : +q.t.toFixed(2), q.key == null ? null : q.key, q.told || null]) : null }); return HOOK.old.rt.apply(this, arguments); };
  HOOK.old.st = rxSoloTake; rxSoloTake = function (r, f) { if (E.deep) { const q = r && r.cols && r.cols[0]; L("solo", { hits: r && r.hits, noise: r && r.noise, st: q && q.st, low: q && q.low, key: q && q.key, meant: q && q.meant, bad: q && q.bad, clear: q && q.clear, told: q && q.told, on: f.on.length, at: q && q.at != null ? Math.round(performance.now() - q.at) : null, ons: Math.round(performance.now() - rxmOnsetTs) }); } return HOOK.old.st.apply(this, arguments); };   // soloTake
  E.begin = async () => { await startMicrophoneStream(null); for (let k = 0; k < 20; k++) await null; };
  const meet = (id) => { if (!rxM().items[id]) rxMeet(id, 2); };
  /* a session on just these, in this order. style: how he plays, all in seconds
       think [from, to]: from the question coming up to the first key; pace: from step to step; over: how long a key overlaps the next; skew: between the hands
       hold [from, to]: how long the last keys are held; slips: chance that a question has one; fidget: chance of a noise before he begins */
  E.session = async (ids, style, seedNo) => {
    E.seed(seedNo || 1); E.log = []; const st = Object.assign({ think: [.9, 2.4], pace: [.38, .8], over: [-.02, .08], skew: .012, hold: [.35, 1.6], chord: [.4, 1.6], slip: 0, fix: .5, fidget: 0, talk: 0, vel: [.3, .8] }, style || {}), out = [];
    ids.forEach(meet); Date.now(); rxMem.s = null; rxStartOnly("scales", "test", ids); rxMem.s.only.queue = ids.slice(); rxMem.s.only.rest = []; rxNoteOk = () => true;
    let cur = null, q = null, guard = E.t + 40 * ids.length, last = [];
    while (E.t < guard) {
      const s = rxMem.s, c = s && s.cur; if (!s || s.ending || (typeof overlayState !== "undefined" && overlayState)) break;
      if (c && c !== cur) {   // a new question is on the page
        cur = c; q = { id: c.id, kind: c.kind, t: E.t, cols: currentCols.map(k => k.notes.map(n => n.midi)), any: !!currentCols[0].rxAnyOctave, played: [], from: E.log.length, before: last }; out.push(q);
        const t0 = E.t + U(...st.think), pace = U(...st.pace), v0 = U(...st.vel), n = q.cols.length, keys = []; let t = t0;
        if (rnd() < st.fidget) { const a = E.t + U(.3, Math.max(.4, t0 - E.t - .15)), lv = E.C.level + U(-22, -4); if (rnd() < .35) { E.knock(a, lv); q.knock = [+a.toFixed(2), "knock"]; } else q.knock = [+a.toFixed(2), E.recorded(a, lv, k => k !== "word")[0]]; }
        if (rnd() < st.talk) { let a = E.t + U(.2, Math.max(.3, t0 - E.t - .5)); q.talk = +a.toFixed(2); const lv = E.C.level + U(-18, -4); if (rnd() < .2) E.voice(a, U(.3, .9), lv, true); else for (let k = 0, m = 1 + Math.floor(rnd() * 3); k < m; k++) a += E.recorded(a, lv, k => k === "word")[1] + U(.02, .2); }
        if (st.during && rnd() < st.during) { const a = t0 + U(0, Math.max(.5, n * pace)), lv = E.C.level + U(-24, -10); q.during = [+a.toFixed(2), rnd() < .4 ? E.recorded(a, lv, k => k === "word")[0] : E.recorded(a, lv, k => k !== "word")[0]]; }
        if (n === 1 && c.kind !== "warm" && st.miss && rnd() < st.miss) {   // a wrong key first, and the right one once he has seen it
          const mids = q.cols[0].slice(), h = Math.floor(rnd() * mids.length), good = mids[h]; let bad = good; for (let g = 0; g < 9 && mids.includes(bad); g++) bad = good + pick(mids.length > 1 ? [1, -1, 2, -2] : [1, -1, 2, -2, 3, -3, 4, -5, 5]);
          const wrong = mids.slice(); wrong[h] = bad; const e = t + U(.4, 1); wrong.forEach((m, x) => keys.push({ midi: m, on: t + (x ? st.skew * Math.abs(E.norm()) : 0), off: e, vel: Math.max(.05, Math.min(.98, v0 + .1 * E.norm())) })); q.slip = { i: 0, good, bad, fixed: true, t: +t.toFixed(3) }; q.played.push({ i: 0, t: +t.toFixed(3), keys: wrong, bad: true }); t = e + U(.9, 1.9);
        }
        const slipAt = n > 2 && rnd() < st.slip ? Math.floor(rnd() * n) : -1;
        const side = st.only && currentCols[0].rxHands ? st.only : null; if (side) q.only = side;
        for (let i = 0; i < n; i++) {
          const step = pace * (1 + .12 * E.norm()) * (n > 2 && i === 3 ? 1.12 : 1), end = i === n - 1 ? t + U(...(n > 2 ? st.hold : st.chord)) : t + step + U(...st.over); let mids = q.cols[i].slice(); if (side) mids = [side === "l" ? Math.min(...mids) : Math.max(...mids)];
          if (i === slipAt) {
            const h = Math.floor(rnd() * mids.length), good = mids[h], bad = good + pick([1, -1, 2, -2]), fixed = rnd() < st.fix, sl = { i, good, bad, fixed, t: +t.toFixed(3) }; q.slip = sl;
            const wrong = mids.slice(); wrong[h] = bad; wrong.forEach((m, x) => { const on = t + (x ? st.skew * E.norm() : 0); keys.push({ midi: m, on, off: fixed ? t + U(.25, .5) : end, vel: Math.max(.05, Math.min(.98, v0 + .1 * E.norm())) }); }); q.played.push({ i, t: +t.toFixed(3), keys: wrong, bad: true });
            if (!fixed) { t += step; continue; } t += U(.45, .9);
          }
          const e2 = i === n - 1 ? t + U(...(n > 2 ? st.hold : st.chord)) : t + step + U(...st.over);
          mids.forEach((m, x) => { const on = t + (x ? st.skew * E.norm() : 0); keys.push({ midi: m, on, off: e2, vel: Math.max(.05, Math.min(.98, v0 + .1 * E.norm())) }); }); q.played.push({ i, t: +t.toFixed(3), keys: mids }); t += step;
        }
        E.play(keys); q.end = Math.max(...keys.map(k => k.off)); q.start = t0; last = keys.slice(-Math.max(1, q.cols[n - 1].length)).map(k => k.midi); q.tries = 0;
      }
      await E.step();
      // it is still waiting though everything has been played: he looks, and plays on from where it stands
      if (q && cur && !cur.done && E.t > q.end + 1.6 && !advancingTimer) {
        q.tries++; q.stuck = (q.stuck || []).concat([[+(E.t).toFixed(2), activeColIdx]]); if (q.tries > 3) { q.gave = true; cur.done = true; rxMemNext(); continue; }
        let t = E.t + .5; const keys = []; for (let i = activeColIdx; i < q.cols.length; i++) { const e = t + U(.5, .8); q.cols[i].forEach(m => keys.push({ midi: m, on: t, off: e, vel: .55 })); q.played.push({ i, t: +t.toFixed(3), keys: q.cols[i], again: true }); t += U(.5, .7); } E.play(keys); q.end = Math.max(...keys.map(k => k.off));
      }
    }
    out.forEach((q, k) => { q.log = E.log.slice(q.from, out[k + 1] ? out[k + 1].from : undefined); }); return out;
  };
  /* a whole lesson as it comes, everything in it played right: rows, chords, notes, scales, what is new and what is due */
  E.lesson = async (style, seedNo, most) => {
    E.seed(seedNo || 1); E.log = []; const st = Object.assign({ think: [.7, 2.2], pace: [.45, .9], chords: [.8, 1.6], over: [-.05, .06], skew: .012, hold: [.35, 1.4], fidget: .2, talk: .1, vel: [.3, .8] }, style || {}), out = [];
    playReferencePitches = async () => {}; hearCurrentPrompt = async () => {}; if (typeof rxHearItem === "function") rxHearItem = nop; rxReadStart = (q) => { q.onClose({ done: [], miss: {} }); }; state.showTestStrip = true; state.rhythmOn = false; rxRhythmSync(); if (!rxM().check) rxM().check = { d: rxMemToday(), no: {}, n: 0, skip: 1 };
    rxMem.s = null; rxStartLesson(); let cols = null, q = null, guard = E.t + 1500, n = 0;
    while (E.t < guard && n < (most || 99)) {
      const s = rxMem.s; if (!s || (typeof overlayState !== "undefined" && overlayState && s.ending)) break;
      if (typeof overlayState !== "undefined" && overlayState) { const f = overlayState.onPrimary; hideStageOverlay(); f(); continue; }
      const c = s.cur;
      if (c && !c.done && currentCols !== cols && currentCols && currentCols.length && !advancingTimer && !(typeof rxCard !== "undefined" && rxCard)) {
        cols = currentCols; n++; q = { id: c.id, kind: c.kind, t: E.t, cols: cols.map(k => k.notes.map(z => z.midi)), any: !!cols[0].rxAnyOctave, played: [], from: E.log.length }; out.push(q);
        const big = q.cols.some(k => k.length > 2), pace = U(...(big ? st.chords : st.pace)), v0 = U(...st.vel), keys = [], N = cols.length, t0 = Math.max(E.t, ignoreMicUntilTs > performance.now() ? E.t + (ignoreMicUntilTs - performance.now()) / 1000 : 0) + U(...st.think); let t = t0;
        const sound = (at, lv, f) => { (q.sounds = q.sounds || []).push([+at.toFixed(2), E.recorded(at, lv, f)]); }; if (rnd() < st.fidget) sound(E.t + U(.3, Math.max(.4, t0 - E.t - .2)), E.C.level + U(-22, -4), k => k !== "word"); if (rnd() < st.talk) sound(E.t + U(.2, Math.max(.3, t0 - E.t - .4)), E.C.level + U(-18, -4), k => k === "word");
        for (let i = activeColIdx; i < N; i++) { const mids = cols[i].notes.filter(z => !z.solved).map(z => z.midi); if (!mids.length) continue; const step = pace * (1 + .12 * E.norm()), end = i === N - 1 ? t + U(...st.hold) : t + step + U(...st.over); mids.forEach((m, x) => keys.push({ midi: m, on: t + (x ? st.skew * Math.abs(E.norm()) : 0), off: end, vel: Math.max(.05, Math.min(.98, v0 + .1 * E.norm())) })); q.played.push({ i, t: +t.toFixed(3), keys: mids }); t += step; }
        if (keys.length) E.play(keys); q.end = keys.length ? Math.max(...keys.map(k => k.off)) : E.t; q.tries = 0;
      }
      await E.step();
      if (q && cols === currentCols && s.cur && !s.cur.done && E.t > q.end + 1.7 && !advancingTimer && !(typeof overlayState !== "undefined" && overlayState)) {
        q.tries++; q.stuck = (q.stuck || []).concat([[+(E.t).toFixed(2), activeColIdx]]); if (q.tries > 3) { q.gave = true; s.cur.done = true; rxMemNext(); cols = null; continue; }
        let t = E.t + .4; const keys = []; for (let i = activeColIdx; i < cols.length; i++) { const e = t + U(.5, .8); cols[i].notes.filter(z => !z.solved).forEach(z => keys.push({ midi: z.midi, on: t, off: e, vel: .55 })); q.played.push({ i, t: +t.toFixed(3), keys: cols[i].notes.map(z => z.midi), again: true }); t += U(.7, 1); } if (keys.length) E.play(keys); q.end = keys.length ? Math.max(...keys.map(k => k.off)) : E.t;
      }
    }
    out.forEach((q, k) => { q.log = E.log.slice(q.from, out[k + 1] ? out[k + 1].from : undefined); }); return out;
  };
  /* a practice page: he plays whatever is on it, bar after bar, and nothing wrong */
  E.page = async (mode, sec, style, seedNo, set) => {
    E.seed(seedNo || 1); E.log = []; const st = Object.assign({ wait: [.3, .9], pace: [.35, .75], over: [-.02, .08], hold: [.3, .9], skew: .012, vel: [.3, .8], fidget: .1, talk: .05 }, style || {}); if (set) set(); rxOpenDrill(mode);
    let cur = null, end = E.t + sec, last = null, n = 0, played = 0, out = [], q = null; const pace = U(...st.pace), v0 = U(...st.vel);
    while (E.t < end) {
      if (typeof overlayState !== "undefined" && overlayState && !(q && E.t < q.end + .8)) { const f = overlayState.onPrimary; hideStageOverlay(); if (f) f(); cur = null; }
      if (currentCols !== cur && !advancingTimer && currentCols && currentCols.length) {
        cur = currentCols; const t0 = E.t + U(...st.wait), keys = []; let t = t0; q = { t: t0, cols: cur.map(c => c.notes.map(z => z.midi)), from: E.log.length, played: [] }; out.push(q); n++;
        if (rnd() < st.fidget) E.recorded(E.t + U(.1, .6), E.C.level + U(-22, -6), k => k !== "word"); if (rnd() < st.talk) E.recorded(E.t + U(.1, .5), E.C.level + U(-18, -6), k => k === "word");
        cur.forEach((c, i) => { const l = c.notes.filter(z => !z.solved).map(z => z.midi); if (!l.length || c.rxRest) return; const e = t + pace + U(...st.over); l.forEach((m, x) => keys.push({ midi: m, on: t + (x ? st.skew * E.norm() : 0), off: e, vel: Math.max(.05, Math.min(.98, v0 + .1 * E.norm())) })); q.played.push([+t.toFixed(2), l]); t += pace * (1 + .1 * E.norm()); });
        E.play(keys); q.end = t; played += keys.length;
      }
      await E.step();
      if (q && cur === currentCols && !advancingTimer && E.t > q.end + 1.6 && currentCols[activeColIdx]) { q.stuck = (q.stuck || 0) + 1; const l = [], t = E.t + .1; let u = t; for (let i = activeColIdx; i < cur.length; i++) { cur[i].notes.forEach(z => { if (!z.solved) l.push({ midi: z.midi, on: u, off: u + .5, vel: .55 }); }); u += .55; } E.play(l); q.end = u; if (q.stuck > 3) { dealPrompt(); } }
    }
    const told = E.log.filter(l => l.k === "miss"); return { hung: out.filter(q => q.stuck).map(q => [q.cols, +q.t.toFixed(2), q.played.slice(0, 2), q.stuck]), bars: n, keys: played, told: told.map(l => [l.t, l.m, l.s]), stuck: out.filter(q => q.stuck).length, seen: out.slice(0, 3).map(q => [q.cols, q.played.length]), log: E.log.slice(-40) };
  };
})();
