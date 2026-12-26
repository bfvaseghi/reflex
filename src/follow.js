  /* =====================================================================
     FOLLOWING YOU THROUGH A ROW
     The quick listener turns a right note green the moment it is sure, but it only knows the note it is waiting for. After a wrong key that you
     play on from, every right note after it would be the wrong one. So while a row or a scale is on the page it is recorded, and after every key
     the whole of it is listened to again, against the whole row. That settles where you are, what was right, what slipped, what was put right
     and what was left out, and the page is brought in line with it. The marks at the end rest on one last look at all of it.
     ===================================================================== */
  let rxRow = null, rxRowTune = null;   // how far the piano stands from 440, as the last rows found it
  const RX_SETTLE = 430;   // a key has to sound this long, in milliseconds, before it is judged with the rest
  function rxRowOpen() {
    rxRowShut();
    if (rxPlaying !== "lesson" || rxMemRhythm || currentCols.some(c => c.rxTie || !c.notes.length)) return;
    const c = rxMem.s && rxMem.s.cur, solo = currentCols.length < 3, cols = solo ? currentCols.slice(activeColIdx) : currentCols; if (!c || c.kind === "warm" || (solo && cols.length !== 1) || cols.some(q => q.rxRest)) return;
    rxRow = { c, solo, cols: currentCols, spec: cols.map(q => ({ notes: q.notes.map(n => n.midi), any: !!q.rxAnyOctave, bass: !!q.rxBass })),
      chunks: [], when: [], n: 0, sr: 0, on: [], db: [], room: null, lastOn: 0, live: [], slip: [], keys: [], shown: new Set(), seen: 0, asking: false, asked: 0, last: null, told: -9, closing: false, took: [], sp: null };
    if (micActive && !micWorkletNode && micSourceNode && audioCtx) {   // no worklet here: a plain recorder does it
      const f = rxRow, sp = f.sp = audioCtx.createScriptProcessor(1024, 1, 1);
      sp.onaudioprocess = (e) => { if (rxRow === f) rxRowFeed(new Float32Array(e.inputBuffer.getChannelData(0))); };
      micSourceNode.connect(sp); sp.connect(micZeroGainNode || audioCtx.destination);
    }
  }
  function rxRowShut() {
    const f = rxRow; rxRow = null; if (!f || !f.sp) return;
    f.sp.onaudioprocess = null; try { micSourceNode.disconnect(f.sp); } catch (_) {} try { f.sp.disconnect(); } catch (_) {}
  }
  const rxRowHere = () => !!rxRow && rxRow.cols === currentCols && rxPlaying === "lesson" && !!rxMem.s && rxMem.s.cur === rxRow.c;
  const rxRowOn = () => rxRowHere() && !rxRow.solo, rxSoloOn = () => rxRowHere() && rxRow.solo;
  // two hands may play a scale an octave from where it is written. Once the first step has been heard there, that is where all of it is
  function rxRowMove(lo, hi) { const f = rxRow; if (rxRowOn() && (lo || hi) && f.spec.every(c => c.notes.length === 2)) f.spec = f.spec.map(c => Object.assign({}, c, { notes: [c.notes[0] + lo, c.notes[1] + hi] })); }
  // the sound as it comes in. A long think between two notes is cut down to a moment, so that there is never much to listen to again
  function rxRowFeed(x) {
    const f = rxRow; if (!rxRowHere()) return;
    const now = performance.now(); if (now < ignoreMicUntilTs) { f.db = []; return; }
    if (f.sr !== audioCtx.sampleRate) { f.sr = audioCtx.sampleRate; f.chunks = []; f.when = []; f.n = 0; } const slice = 512, dt = slice / f.sr * 1000, n = Math.max(1, Math.floor(x.length / slice)); let top = -120;
    for (let k = 0; k < n; k++) {
      let s = 0; const a = k * slice, b = Math.min(x.length, a + slice); for (let i = a; i < b; i += 2) s += x[i] * x[i];
      const v = 10 * Math.log10(s / ((b - a) / 2) + 1e-12), past = f.db.slice(-5), crest = f.solo ? Math.max(...f.db) + 1.5 : -99, t = now - (n - 1 - k) * dt; f.db.push(v); if (f.db.length > (f.solo ? 24 : 8)) f.db.shift(); top = Math.max(top, v);
      f.room = f.room == null ? v : v < f.room ? f.room * 0.7 + v * 0.3 : f.room + 0.0004 * dt;
      // two keys side by side beat against each other, and that is no new key: on its own, a key stands out above the last quarter second
      if (past.length === 5 && v - Math.min(...past) > 5 && v > Math.max(f.room + 9, -56, crest) && t - f.lastOn > 75) { f.on.push(t); f.lastOn = t; }
    }
    if (rxmOnsetTs > f.lastOn + 75) { f.on.push(rxmOnsetTs); f.lastOn = rxmOnsetTs; }   // a key pressed while the last still rang, which the level alone doesn't show
    f.chunks.push(new Float32Array(x)); f.when.push(now); f.n += x.length;
    // while nothing sounds, only the first and the last half second of the silence are kept. What was played before it stays, however long the stop
    if (top >= Math.max(-58, f.room + 7)) f.still = 0; else if (!f.still) f.still = now;
    if (f.still && now - Math.max(f.still, f.lastOn) > 1600) {
      const keep = Math.ceil(0.5 * f.sr / x.length), since = Math.max(f.still, f.lastOn + 600), a = f.when.findIndex(t => t > since) + keep, b = f.chunks.length - keep;
      if (a >= keep && b > a) { f.n -= f.chunks.splice(a, b - a).reduce((q, c) => q + c.length, 0); f.when.splice(a, b - a); }
    }
    if (!f.chunks.length) return;
    const fresh = f.on.length > f.seen, wait = now - f.lastOn, since1 = fresh ? now - f.on[f.seen] : 0;
    if (!f.asking && !f.done && (f.solo && f.closing ? now >= f.due : (fresh && (wait > RX_SETTLE || since1 > 900)) || (f.closing && !f.all && wait > RX_SETTLE))) rxRowAsk();
  }
  function rxRowAsk() {
    const f = rxRow, x = rxTakeSound(f), count = f.on.length, t0 = performance.now(); f.asking = true; f.seen = count; f.asked = t0;
    const all = performance.now() - f.lastOn > RX_SETTLE;   // nothing struck since that hasn't had time to sound
    // from a place in the recording to the time it was
    const ends = [], when = f.when.slice(), sr = f.sr; let sum = 0; f.chunks.forEach(c => { sum += c.length; ends.push(sum); });
    const clock = (sec) => { const at = sec * sr; let k = 0, b = ends.length - 1; while (k < b) { const m = (k + b) >> 1; if (ends[m] < at) k = m + 1; else b = m; } return when[k] - (ends[k] - at) / sr * 1000; };
    rxlRow(x, f.sr, f.spec, { count, tune: rxRowTune }).then(r => { f.asking = false; f.took.push(Math.round(performance.now() - t0)); if (r && r.cols) { r.cols.forEach(q => { if (q.t != null) q.at = clock(q.t); }); if (r.hits > 2 && r.cols.filter(q => q.st === "ok" && q.low > 1).length > 2) rxRowTune = r.tune; } f.all = all && count >= f.on.length; if (rxRow === f && rxRowHere()) (f.solo ? rxSoloTake : rxRowTake)(r, f); });
  }

  /* What was heard, brought to the page. to: the last column that was certainly right. Everything before it has been played or passed. */
  function rxRowTake(r, f) {
    if (r && r.cols) {
      // in a scale for both hands each note rings in the other, an octave away, so the right letter in another octave is never a slip there
      r.cols.forEach((q, i) => {
        if (!f.cols[i].rxHands) return; const same = (k) => f.spec[i].notes.some(m => rxMod(k - m, 12) === 0);
        if (q.st === "wrong" && q.bad.every(same)) Object.assign(q, { st: "ok", bad: [], keys: f.spec[i].notes.slice(), low: 0.6 });
        if (q.tried && same(q.tried.k)) { q.tried = null; q.extra = Math.max(0, q.extra - 1); }
      });
      f.last = r; let to = -1; r.cols.forEach((q, i) => { if (q.st === "ok" && q.low > 0) to = i; });
      // right as far as it can tell, but not for certain. Played once more, and right again, that will do
      const here = r.cols[activeColIdx];
      if (to < activeColIdx && here && here.st === "ok") { if (!f.twice || f.twice.i !== activeColIdx) f.twice = { i: activeColIdx, on: f.seen }; else if (f.seen > f.twice.on) to = activeColIdx; }
      if (!f.closing) {
        while (rxRow === f && !f.closing && activeColIdx <= to && !f.done) {
          const i = activeColIdx, q = r.cols[i]; rxRowStep(i, q && q.st === "ok" ? q.keys : null);
        }
        const i = activeColIdx, q = r.cols[i];
        if (!f.closing && q && Math.abs(q.till - f.told) > 0.1) {
          if (q.st === "wrong" && q.low < -1.5) { f.told = q.till; f.slip[i] = { t: q.t, got: q.bad[0], keys: q.keys }; rxRowMiss(q.keys, q.bad); }
          else if (q.st === "part" && q.keys.length && !f.slip[i]) { f.told = q.till; rxHeardChord(q.keys, [], true); }   // part of a chord: the rest can follow
        }
      }
    }
    if (f.closing && f.all) rxRowEnd();
  }
  /* Tapped keys, or keys from a cable, are followed in the same way: all of them against the whole row. A wrong key costs less than a note left
     out, so one key alone never makes it jump ahead. True: the row went on, and this key has been dealt with. */
  function rxRowTap(midi, source) {
    const f = rxRow, cols = f.cols, at = activeColIdx, fits = (i, k) => cols[i].notes[0].midi === k || (cols[i].rxAnyOctave && rxMod(cols[i].notes[0].midi - k, 12) === 0);
    if (cols.some(c => c.notes.length !== 1)) return false;
    (f.taps = f.taps || []).push(midi); if (fits(at, midi)) return false;
    const T = f.taps, H = T.length, rows = []; let last = null;
    for (let i = 0; i < cols.length; i++) {
      const back = i ? rows[i - 1] : [{ b: -1, s: 0, from: null }], r = []; let skip = null;
      back.forEach(p => { if (!skip || p.s - 1.4 > skip.s) skip = { i, b: p.b, s: p.s - 1.4, from: i ? p : null, out: true }; });
      for (let b = 0; b < H; b++) { let top = null; back.forEach(p => { if (p.b >= b) return; const v = p.s - 0.6 * (b - p.b - 1) + (fits(i, T[b]) ? 1 : -0.35); if (!top || v > top.s) top = { i, b, s: v, from: i ? p : null }; }); if (top) { r.push(top); const v = top.s - 0.6 * (H - 1 - b); if (!last || v > last.v) last = { q: top, v }; } }
      r.push(skip); rows.push(r);
    }
    const to = last ? last.q : null; if (!to || to.i <= at || to.b !== H - 1 || !fits(to.i, midi)) return false;
    const path = []; for (let q = to; q; q = q.from) path[q.i] = q;
    for (let i = at; i < to.i && rxRow === f && !f.closing; i++) { const q = path[i], k = q.out ? null : T[q.b], ok = k != null && fits(i, k), tried = q.out ? null : T.slice((q.from ? q.from.b : -1) + 1, q.b).find(m => !fits(i, m)); f.slip[i] = ok ? (tried == null ? null : { got: tried }) : { got: k }; rxRowStep(i, ok ? [k] : null); }
    const was = to.from ? T.slice(to.from.b + 1, to.b).find(m => !fits(to.i, m)) : null;
    if (rxRow === f && !f.closing && activeColIdx === to.i) { if (was != null) f.slip[to.i] = { got: was }; f.taps.pop(); handleDetectedPitch(midi, source); }
    return true;
  }
  // a column is behind you: right, or passed without being right
  function rxRowStep(i, keys) {
    const col = currentCols[i], now = performance.now();
    if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; if (activeColIdx === i && col.notes.every(n => n.solved)) { rxNextCol(); return; } }
    if (!keys) { col.rxMiss = true; hadMissOnCol = true; }
    else if (col.rxRow && col.rxAnyOctave) col.notes.forEach(n => { const k = keys.find(m => rxMod(m - n.midi, 12) === 0); if (k != null) n.at = k; });
    col.notes.forEach(n => { n.solved = true; });
    ghostNote = null; lastSolvedTs = now; lastSolvedMidi = col.notes[col.notes.length - 1].midi; minRmsSinceSolve = 1.0; rxmUsed = true;
    completeCurrentColumn(now, lastSolvedMidi, false);
    if (rxRow && !rxRow.closing && advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; rxNextCol(); }
  }
  function rxRowMiss(keys, odd) {
    const col = currentCols[activeColIdx]; if (!col || advancingTimer) return;
    if (col.notes.length === 1) { handleDetectedPitch(odd[0], "row"); return; }
    if (col.rxHands) { handleDetectedPitch(odd[0], "row"); return; }
    rxHeardChord(keys, odd, true);
  }
  // the last column is green. One more look at the whole of it decides the marks
  function rxRowClose() {
    const f = rxRow; if (f.closing) return; f.closing = true; f.shut = f.c.at = performance.now(); f.all = f.all && f.seen >= f.on.length && !f.asking;
    updateHudAndStrips(); renderVexFlowScore();
    if (advancingTimer) clearTimeout(advancingTimer);
    advancingTimer = setTimeout(() => { advancingTimer = null; if (rxRow === f) rxRowEnd(); }, micActive && f.on.length && !f.all ? 1500 : 0);
  }
  function rxRowEnd() {
    const f = rxRow; if (!f || f.done) return; f.done = true;
    const r = f.last, n = f.cols.length, c = f.c, marks = [];
    if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; }
    for (let i = 0; i < n; i++) {
      const q = r && r.cols && r.cols[i], sure = f.live[i], had = f.slip[i], was = (c.marks || [])[i] || { ok: true, ms: 0 }; let slip = null;
      if (!r || !r.cols) { marks.push({ ok: was.ok && !had && !f.cols[i].rxMiss && !f.shown.has(i), ms: was.ms, got: had ? had.got : was.got == null ? null : was.got, keys: null, out: !!f.cols[i].rxMiss && !had }); continue; }   // tapped, or from a cable: every key is certain
      if (q && q.st === "wrong" && -q.low > (sure ? 1 : 0.5)) slip = { got: q.bad[0], keys: q.keys };
      else if (q && q.tried && q.tried.z > (sure ? 2 : 1.2)) slip = { got: q.tried.k, keys: q.tried.keys };
      else if (had && !(q && q.st === "ok" && !q.extra && !r.again)) slip = had;                // told on the way. With nothing left over before the right key, it was a mishearing
      else if (f.keys[i] && (!q || q.extra > 0 || (q.low < 2.5 && Math.abs(f.keys[i].at - (q.at || 0)) < 700 && !sure))) slip = { got: f.keys[i].k };   // the quick listener heard another key there, and this one is not sure
      else if (!sure && f.cols[i].rxMiss) slip = { got: null };
      // the right letter in another octave, and then where it is written, is no more a slip here than when a note is asked alone
      if (slip && slip.got != null && q && q.st === "ok" && f.spec[i].notes.length === 1 && rxMod(slip.got - f.spec[i].notes[0], 12) === 0) slip = null;
      const p = i && r && r.cols && r.cols[i - 1], ms = q && q.at && (i ? p && p.at : true) ? q.at - (i ? p.at : Math.max(c.dealt || 0, c.t0 || 0)) : was.ms, wrongAtEnd = slip && !(q && q.st === "ok") && (f.cols[i].rxMiss || (q && q.st === "wrong"));
      f.cols[i].rxMiss = !!wrongAtEnd;
      marks.push({ ok: !slip && !f.shown.has(i), ms: Math.max(60, ms), got: slip ? slip.got : null, keys: slip ? slip.keys : null, out: !!wrongAtEnd && slip.got == null });
    }
    c.marks = marks; c.wrong = marks.filter(m => !m.ok && m.got != null).map(m => m.got).slice(0, 6); c.clean = marks.every(m => m.ok);
    const hold = Math.max(500, rxMemClose() - Math.min(450, performance.now() - (f.shut || performance.now())));
    updateHudAndStrips(); renderVexFlowScore();
    advancingTimer = setTimeout(() => { advancingTimer = null; rxMemNext(); }, hold);
  }

  /* One note or chord on its own gets a second opinion in the same way. The quick listener turns it green at once; what was really struck is
     listened to again before it counts, a quarter of a second later. Now and then a chord with one wrong key in it passes for the right one,
     or a wrong key goes by without a word, and this is where that is put right. */
  function rxSoloClose(go) {
    const f = rxRow; if (f.closing) return true;
    if (!micActive || !f.on.length || f.tapped) return false;
    if (f.at) { f.c.at = f.at; return false; }   // it was the second look that heard it
    f.closing = true; f.go = go; f.shut = f.c.at = performance.now();   // its time is measured to here, however long the second look takes
    f.due = Math.max(f.shut + 40, (f.shut - rxmOnsetTs < 600 ? rxmOnsetTs : f.shut - 200) + RX_SETTLE);
    advancingTimer = setTimeout(() => { if (rxRow === f) rxSoloEnd(); }, 900);
    return true;
  }
  function rxSoloEnd() {
    const f = rxRow; if (!f || f.done) return; f.done = true;
    if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; }
    f.go();
  }
  function rxSoloTake(r, f) {
    const q = r && r.cols && r.cols[0], col = currentCols[activeColIdx]; f.last = r; if (!col || f.done) return;
    if (f.closing) {
      if (f.asked < f.due) return;   // asked before the key that settled it
      const odd = q && q.st === "wrong" && (q.low < -3 || rxAbsent(q)), short = q && q.st === "part" && q.keys.length && q.low < -7;   // it takes more to go against the first listener
      if (!odd && !short) { rxSoloEnd(); return; }
      if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; }
      f.closing = false; f.c.at = 0; col.notes.forEach(n => { n.solved = false; n.at = null; });
      if (odd) rxSoloSay(q); else rxHeardChord(q.keys, [], true);
      return;
    }
    if (!q || q.at == null || advancingTimer || overlayState || f.saidAt > q.at) return;   // the quick listener has already spoken of this one
    if (rxmOnsetTs < q.at - 250 && !(q.st === "wrong" && q.low < -5 && q.clear > 3)) return;   // it heard no key at all, so this one has to be beyond doubt
    if (q.st === "ok" && q.low > 1.5) { f.at = Math.min(performance.now(), q.at + 250); if (col.notes.length > 1) completeSimultaneousChordFromMic(q.keys); else handleDetectedPitch(q.keys[0], "row"); }
    else if (q.st === "wrong" && (q.low < -1 || rxAbsent(q)) && (q.clear > 1 || q.told.filter(d => d[1] > 1 && d[2] < 0).length > 1)) rxSoloSay(q);   // a key for certain, or one beside two of the chord's own
    else if (q.st === "part" && q.keys.length && q.told.every(d => !q.keys.includes(d[0]) || d[1] > 3)) rxHeardChord(q.keys, [], true);
  }
  // the key that was asked for is plainly not there, and another is
  const rxAbsent = (q) => q.told.some(d => d[2] > 0.5 && d[1] < -8);
  function rxSoloSay(q) { if (currentCols[activeColIdx].notes.length > 1) rxHeardChord(q.keys, q.bad, true); else handleDetectedPitch(q.bad[0], "row"); }
