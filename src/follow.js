  /* =====================================================================
     FOLLOWING YOU THROUGH A ROW
     The quick listener turns a right note green the moment it is sure, but it only knows the note it is waiting for. After a wrong key that you
     play on from, every right note after it would be the wrong one. So while a row or a scale is on the page it is recorded, and after every key
     the whole of it is listened to again, against the whole row. That settles where you are, what was right, what slipped, what was put right
     and what was left out, and the page is brought in line with it. The marks at the end rest on one last look at all of it.
     ===================================================================== */
  let rxRow = null, rxRowTune = null;   // how far the piano stands from 440, as the last rows found it
  // how loud a key is here as a rule, from the last ones that were surely right: a key brushed by the hand is far softer, and most of what isn't a piano is too
  const rxLoudKeys = [], rxLoudAsRule = () => { if (rxLoudKeys.length < 4) return null; const l = [...rxLoudKeys].sort((a, b) => a - b); return l[l.length >> 1]; };
  function rxLoudLearn(r) { if (r && r.cols) r.cols.forEach(q => { if (q.st === "ok" && q.low > 1 && q.loud != null) { rxLoudKeys.push(q.loud); if (rxLoudKeys.length > 16) rxLoudKeys.shift(); } }); }
  const rxTuneNow = () => rxRowTune != null ? rxRowTune : rxmTuneHist.length > 4 ? rxmTuneCents + 1200 * Math.log2(tuningA4Hz / 440) : null;   // from 440; null while it isn't known
  const rxTuneGuess = () => { const t = rxTuneNow(); return t != null ? t : 1200 * Math.log2(tuningA4Hz / 440); };   // the same, and what Settings says until it is known
  const rxRoomNow = () => rxmFloorSeeded ? 20 * Math.log10(rxmFloor) : null;
  // a piano stands where it stood yesterday, so its tuning is kept in the browser, apart from the record
  const RX_PIANO = "reflex_piano", RX_OFF = 130;   // RX_OFF: the furthest from 440 a piano may stand, in cents
  /* No piano is quite in tune with itself, least of all one that nobody has tuned for years. So where each key stands is kept as well, in cents from 440, as answers that were surely
     right show it, and both listeners look for it there. A key that hasn't been heard yet is taken to lean the way the ones beside it do, and is given the more room around that, the
     less the keys of this piano have been found to agree. */
  let rxKeys = {}; const rxOwnT = new Float32Array(128), rxGiveT = new Float32Array(128), rxOwn = (m) => rxOwnT[m] || 0;
  try { const e = JSON.parse(localStorage.getItem(RX_PIANO) || "null"); if (e && Math.abs(e.tune) <= RX_OFF) { rxRowTune = e.tune; if (e.keys && typeof e.keys === "object") for (const m in e.keys) if (Math.abs(e.keys[m] - e.tune) <= 70) rxKeys[m] = e.keys[m]; } } catch (_) {}
  function rxOwnMake() {
    rxOwnT.fill(0); rxGiveT.fill(0); const l = Object.keys(rxKeys).map(m => [Number(m), rxKeys[m] - rxRowTune]); if (rxRowTune == null || !l.length) return;
    const each = Math.sqrt((4 * 81 + l.reduce((a, q) => a + q[1] * q[1], 0)) / (4 + l.length) * (1 + 1 / l.length));   // and the fewer are known, the less is known of where the piano stands
    for (let m = 21; m < 109; m++) { rxGiveT[m] = each; if (rxKeys[m] != null) { rxOwnT[m] = Math.max(-65, Math.min(65, rxKeys[m] - rxRowTune)); rxGiveT[m] = 6; continue; } let s = 0, w = 1.2; l.forEach(([k, d]) => { const a = Math.abs(k - m); if (a < 9) { const u = Math.exp(-a / 3); s += u * d; w += u; } }); rxOwnT[m] = s / w; }
  }
  const rxPianoKeep = () => { try { localStorage.setItem(RX_PIANO, JSON.stringify({ tune: rxRowTune, keys: rxKeys })); } catch (_) {} };
  // other: this is another piano, or one that has been tuned since, and nothing that is known of its keys holds any longer
  function rxTuneSet(t, other) { if (other) rxKeys = {}; else if (rxRowTune != null && Math.abs(t - rxRowTune) < 0.5) return; const far = rxRowTune == null || Math.abs(t - rxRowTune) > 12; rxRowTune = Math.round(t * 10) / 10; rxOwnMake(); if (far) { rxTuned.length = 0; rxmTuneTake(); } rxPianoKeep(); }
  function rxKeysLearn(r, most) {
    if (!r || !r.own || !r.own.length || rxRowTune == null) return;
    r.own.forEach(([m, c]) => { if (Math.abs(c - rxRowTune) > (most || 50)) return; const was = rxRowTune + rxOwn(m), g = rxGiveT[m] || 9; rxKeys[m] = Math.round((was + (rxKeys[m] != null ? 0.35 : g * g / (g * g + 16)) * (c - was)) * 10) / 10; });   // a first finding counts for the more, the less was known
    const l = Object.values(rxKeys).sort((a, b) => a - b), mid = l[l.length >> 1]; if (l.length > 2 && Math.abs(mid - rxRowTune) > 3) rxTuneSet(mid); else { rxOwnMake(); rxPianoKeep(); }   // the piano stands where most of its keys do
  }
  const rxTuned = []; function rxTuneLearn(r) { const q = r && r.cols && r.cols[0]; if (!q || q.st !== "ok" || q.low < 2 || q.key < 4) return; rxTuned.push(r.tune); if (rxTuned.length > 5) rxTuned.shift(); const l = [...rxTuned].sort((a, b) => a - b), m = l[l.length >> 1]; if (l.length > 2 && (rxRowTune == null || Math.abs(m - rxRowTune) > 6)) rxTuneSet(m); }

  /* ---------- the opening step ----------
     “Play middle C to begin” makes sure that the piano is heard, and it is the one moment when it is known beforehand which key goes down. So middle C is taken here at
     whatever pitch this piano gives it, and how far that is from 440 holds for everything after it. A piano nobody has tuned for years is easily a third of a half step
     flat, and until that is known the rest of the listening, which wants a pitch to within a quarter of one, hears next to nothing of it.
     And this step may never keep anyone from a lesson: what can't be settled in a few tries is let be, and the first question comes. */
  const rxWarm = { c: null, on: 0, look: 3, q: null, tries: 0, far: [], held: false, told: false, tone: null, at: -1e9 };   // c: the question, on: the strike it is at, look: how often that was looked at, q: the best of it, tone: the pitches heard in it, each with how many frames
  const rxWarmOn = () => { const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur, q = currentCols && currentCols[0]; return !!c && c.kind === "warm" && !c.done && !rxMem.s.ending && currentCols.length === 1 && !!q && q.notes.length === 1 && !q.notes[0].solved; };
  // what key m says of the piano, struck when `at` samples had come in, or a little before: where the strings of a key no longer agree they beat against each other, and the quick
  // listener can take the swell for the strike
  function rxWarmAsk(m, at) {
    const rec = rxmDiag.rec, sr = audioCtx ? audioCtx.sampleRate : 0; if (!rec || !micWorkletNode || !sr) return null;
    const since = (rxmTaken - at) / sr; if (since < 0.12 || since > 2) return null;
    const n = Math.min(rxmTaken, rec.length, Math.round(sr * (since + 0.8))), x = new Float32Array(n); for (let i = 0, p = rxmDiag.recPos - n; i < n; i++, p++) x[i] = rec[p < 0 ? p + rec.length : p] / 32767;
    return RXL.stand(x, sr, since + 0.4, since - 0.02, m, { tune: rxTuneGuess(), still: rxRoomNow(), usual: rxLoudAsRule() });
  }
  const rxWarmLikely = (c) => c > -70 && c < 35;   // pianos go flat with the years, and hardly ever sharp
  const rxWarmSure = (q) => !!q && q.y != null && q.y > 3.5 && q.oct < 0;
  function rxWarmSet(c) { rxTuneSet(c, true); rxKeys[60] = Math.round(c * 10) / 10; rxOwnMake(); rxPianoKeep(); }
  // the same piano as the last time: middle C stands where it stood. Before that is known, one key may well be a little off the rest, so a tuning that hears it well enough stays as it is
  function rxWarmTune(q) { const k = rxTuneNow(), c = rxKeys[60]; if (k == null || (c != null ? Math.abs(q.cents - c) > 15 : Math.abs(q.cents - k) > 30 || q.had < 3)) rxWarmSet(q.cents); }
  // true: that was it. Three looks at every strike, each surer than the last
  function rxWarmListen(now, r) {
    const W = rxWarm, c = rxMem.s.cur, m = currentCols[0].notes[0].midi; if (W.c !== c) Object.assign(W, { c, on: 0, look: 3, tries: 0, far: [], at: -1e9 });
    if (advancingTimer || overlayState || rxTakeOn || !rxmArmed) return false;
    if (W.on !== rxmOnsetTs) { if (W.look < 3 && W.q && rxWarmOver(r)) return true; Object.assign(W, { on: rxmOnsetTs, look: 0, q: null, held: false, told: false, tone: new Map() }); }
    if (r.why === "a key?" && r.entry && r.entry.midi === m) W.held = true;   // the quick listener would have had it
    if (r.accept != null) W.told = true;                                        // and here it has named another key
    if (r.entry && r.entry.clarity > 0.85) W.tone.set(r.entry.midi, (W.tone.get(r.entry.midi) || 0) + 1);
    if (W.look > 2 || now - rxmOnsetTs < [200, 330, 470][W.look]) return false;
    const q = rxWarmAsk(m, rxmOnsetAt), k = rxTuneNow(); W.look++; if (q && q.y != null && !(rxWarmSure(W.q) && !rxWarmSure(q))) W.q = q;
    if (rxWarmSure(q) && (k == null ? rxWarmLikely(q.cents) : Math.abs(q.cents - k) < 75)) { rxWarmTune(q); return true; }
    return W.look > 2 && rxWarmOver(r);
  }
  // a strike that didn't settle it. true: it has been tried often enough. Three that sounded like a key at all, or had one steady pitch, will do; of knocks and words it takes a dozen
  function rxWarmOver(r) {
    const W = rxWarm, q = W.q, k = rxTuneNow(); if (W.on - W.at < 700) return false; W.at = W.on;   // one strike can look like two, where its strings beat
    // the key beside it would look the same on a piano that stands a half step off. So what is that far from where this one was thought to stand has to come again, and the unlikelier
    // such a piano is, the more often
    if (rxWarmSure(q)) { const n = rxWarmLikely(q.cents) || (k == null && Math.abs(q.cents) < 75) ? 2 : k == null ? 3 : 4, l = W.far = W.far.concat([q.cents]).slice(-4), m = l.slice(-n); W.tries++; if (m.length === n && Math.max(...m) - Math.min(...m) < 25) { rxWarmSet(q.cents); return true; } }
    else if (r.rms >= r.gate) W.tries += W.held ? 1.5 : W.told ? 0.75 : (q && q.y > 0) || Math.max(0, ...W.tone.values()) * rxmFrameMs > 180 ? 1 : 0.25;
    rxUndoSync(); return W.tries >= (rxWarmSure(q) ? 4 : 3);
  }
  // the quick listener had it before there was enough to measure: that is done a moment later, while the first question is coming up
  function rxWarmLater(m) { const at = rxmOnsetAt, sr = audioCtx.sampleRate; setTimeout(() => { try { const q = rxWarmAsk(m, at); if (rxWarmSure(q) && Math.abs(q.cents - rxTuneGuess()) < 75) rxWarmTune(q); } catch (_) {} }, Math.max(0, 440 - (rxmTaken - at) / sr * 1000)); }

  /* A note that isn't heard may have been played all the same, on a key that stands far off the rest, or on a piano that stands elsewhere than was thought. So it is asked where
     that key would have to stand for this to have been it. Up to half the way to the next key that is good enough, and a little further when it comes again. Words and knocks
     pass for a key at no pitch at all, and the key beside it lies twice as far off. */
  const rxElse = { on: 0, c: null, far: [] };
  function rxElsewhere(m, now) {
    const solo = rxSoloOn(); if (rxElse.on === rxmOnsetTs || now - rxmOnsetTs < (solo ? 480 : 300) || rxRowOn() || rxWarmOn()) return false; rxElse.on = rxmOnsetTs;
    const q = rxWarmAsk(m, rxmOnsetAt); if (!rxWarmSure(q)) return false; if (rxElse.c !== currentCols) { rxElse.c = currentCols; rxElse.far = []; }
    const d = Math.abs(q.cents - rxTuneGuess() - rxOwn(m)), again = rxElse.far.some(c => Math.abs(c - q.cents) < 15); rxElse.far.push(q.cents); if (d > (again ? 65 : 50)) return false;
    if (Object.keys(rxKeys).length > 2 || Math.abs(q.cents - rxTuneGuess()) < 15) rxKeysLearn({ own: [[m, q.cents]] }, 65); else { rxTuneSet(q.cents); rxKeysLearn({ own: [[m, q.cents]] }); } return true;
  }

  const RX_SETTLE = 430;   // a key has to sound this long, in milliseconds, before it is judged with the rest
  function rxRowOpen() {
    rxRowShut(); rxSawQuestion();
    if (rxPlaying !== "lesson" || rxMemRhythm || currentCols.some(c => c.rxTie || !c.notes.length)) return;
    const c = rxMem.s && rxMem.s.cur, solo = currentCols.length < 3, cols = solo ? currentCols.slice(activeColIdx) : currentCols; if (!c || c.kind === "warm" || (solo && cols.length !== 1) || cols.some(q => q.rxRest)) return;
    rxRow = { c, solo, cols: currentCols, spec: cols.map(q => ({ notes: q.notes.map(n => n.midi), any: !!q.rxAnyOctave, bass: !!q.rxBass })),
      chunks: [], when: [], n: 0, sr: 0, on: [], db: [], room: null, lastOn: 0, live: [], slip: [], keys: [], open: rxFacet(c.id) === "sc" && !solo, shown: new Set(), seen: 0, asking: false, asked: 0, last: null, told: -9, closing: false, took: [], sp: null };
    if (micActive && !micWorkletNode && micSourceNode && audioCtx) {   // no worklet here: a plain recorder does it
      const f = rxRow, sp = f.sp = audioCtx.createScriptProcessor(1024, 1, 1);
      sp.onaudioprocess = (e) => { if (rxRow === f) rxRowFeed(new Float32Array(e.inputBuffer.getChannelData(0))); };
      micSourceNode.connect(sp); sp.connect(micZeroGainNode || audioCtx.destination);
    }
  }
  /* open: the first note of a scale is on the page only to say where to begin. Finding it is not part of the scale, so nothing that is heard before it
     counts, and what was played instead of it only does if you went on from there. */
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
    if (top >= Math.max(-58, f.room + 8)) f.heard = now;
    const unsure = !fresh && !f.closing && !advancingTimer && f.heard > f.asked + 120 && now - f.asked > 650 && wait > RX_SETTLE && wait < 6000 && f.on.length > 0;
    if (!f.asking && !f.done && (f.solo && f.closing ? now >= f.due : (fresh && (wait > RX_SETTLE || since1 > 900)) || unsure || (f.closing && !f.all && wait > RX_SETTLE))) rxRowAsk();
  }
  function rxRowAsk() {
    const f = rxRow, x = rxTakeSound(f), count = f.on.length, t0 = performance.now(); f.asking = true; f.seen = count; f.asked = t0;
    const all = performance.now() - f.lastOn > RX_SETTLE;   // nothing struck since that hasn't had time to sound
    // from a place in the recording to the time it was
    const ends = [], when = f.when.slice(), sr = f.sr; let sum = 0; f.chunks.forEach(c => { sum += c.length; ends.push(sum); });
    const clock = (sec) => { const at = sec * sr; let k = 0, b = ends.length - 1; while (k < b) { const m = (k + b) >> 1; if (ends[m] < at) k = m + 1; else b = m; } return when[k] - (ends[k] - at) / sr * 1000; };
    const place = (t) => { const k = when.findIndex(w => w >= t); if (k < 0) return null; const at = ends[k] / sr - (when[k] - t) / 1000; return at >= (k ? ends[k - 1] / sr : 0) - 0.002 ? at : null; };   // and back again
    rxlRow(x, f.sr, f.spec, { count, on: f.on.map(place).filter(t => t != null), tune: f.deaf > 2 ? null : rxTuneNow(), own: rxOwnT, give: f.solo && f.tries > 1 ? rxGiveT.map(v => (v || 9) * (1 + 0.6 * Math.min(3, f.tries - 1))) : rxGiveT, open: f.open, still: f.quiet = Math.min(f.quiet == null ? 0 : f.quiet, rxRoomNow() == null ? 0 : rxRoomNow()), usual: f.usual == null ? f.usual = rxLoudAsRule() : f.usual }).then(r => { f.asking = false; f.took.push(Math.round(performance.now() - t0)); if (r && r.cols) { r.cols.forEach(q => { if (q.t != null) q.at = clock(q.t); }); if (r.struck) r.struck.forEach(s => { s[3] = clock(s[0]); }); if (r.hits > 2 && r.cols.filter(q => q.st === "ok" && q.low > 1).length > 2) rxTuneSet(r.tune); } f.all = all && count >= f.on.length; if (rxRow === f && rxRowHere()) { (f.solo ? rxSoloTake : rxRowTake)(r, f); rxUndoSync(); } });
  }

  /* What was heard, brought to the page. to: the last column that was certainly right. Everything before it has been played or passed. */
  function rxRowTake(r, f) {
    if (r && r.cols) {
      // in a scale for both hands each note rings in the other, an octave away, so the right letter in another octave is never a slip there
      r.cols.forEach((q, i) => {
        if (!f.cols[i].rxHands) return; const same = (k) => f.spec[i].notes.some(m => rxMod(k - m, 12) === 0);
        if (q.st === "wrong" && q.key > 1 && q.bad.every(same)) Object.assign(q, { st: "ok", bad: [], keys: f.spec[i].notes.slice(), low: 0.6 });
        if (q.tried && same(q.tried.k)) { q.tried = null; q.extra = Math.max(0, q.extra - 1); }
      });
      // nobody plays one note of a scale an octave off, so there the right letter is the right key
      if (f.open) r.cols.forEach((q, i) => { const same = (k) => f.spec[i].notes.some(m => rxMod(k - m, 12) === 0); if (q.st === "wrong" && q.key > 1 && q.bad.length && q.bad.every(same)) Object.assign(q, { st: "ok", bad: [], keys: f.spec[i].notes.slice(), low: 0.6 }); if (q.tried && same(q.tried.k)) q.tried = null; });
      /* The upper hand hides in the overtones of the lower one, so in a step or two it may not be heard, and that is let pass. When it goes on like that all
         through, the hand is not playing. */
      const two = r.cols.map((q, i) => f.cols[i].rxHands && q.told && q.told.length === 2 && (q.st === "ok" || (q.st === "part" && q.keys.length)) ? q : null), of = (h) => { const l = two.filter(Boolean).map(q => Math.max(-6, Math.min(6, q.told[h][1]))); return l.length > 2 ? l.reduce((a, v) => a + v, 0) / l.length : 0; }, low = of(0), high = of(1);
      const bar = two.filter(Boolean).length < 6 ? -0.8 : 0; f.alone = low > 1 && high < bar ? "left" : high > 1 && low < bar ? "right" : "";
      two.forEach(q => { if (!q) return; const y = q.told.map(d => d[1]); q.half = Math.min(...y) < 0 && Math.max(...y) > 0; if (q.half && f.alone) { q.st = "part"; return; } if (q.half ? q.st === "part" || q.low <= 0 : q.low <= 0 && q.told.every(d => d[2] < 0.5)) Object.assign(q, { st: "ok", keys: q.want.slice(), low: 0.6, key: Math.max(q.key, 0.6) }); });
      // what was surely right in one look stays right, unless a later look is as sure that it wasn't
      f.good = f.good || []; r.cols.forEach((q, i) => { if (q.st === "ok" && !q.half) f.good[i] = Math.max(f.good[i] || 0, Math.min(q.low, q.key)); });
      f.last = r; let to = -1; const first = !activeColIdx && r.cols.length < 2, fine = (q) => q.st === "ok" && q.low > (first ? 1 : 0) && q.key > (first ? 2 : 0);   // before you have begun, all sorts may be heard
      // to go past a note that wasn't heard right, what comes after it has to be beyond doubt: the next two, or one that is very sure
      r.cols.forEach((q, i) => { if (!fine(q)) return; const gap = r.cols.slice(activeColIdx, i).some((p, k) => !fine(p) && !(p.st === "wrong" && p.meant && !(f.open && !(activeColIdx + k)))), after = r.cols.slice(i).filter(fine).length; if (!gap || to === i - 1 || after > 1 || (q.low > 2.5 && q.key > 2.5 && !(f.open && !activeColIdx))) to = i; });
      // before you have begun, a few faint likenesses in a row are words or a rustle, not a start
      if (!activeColIdx && to >= 0 && r.cols.slice(0, to + 1).filter(q => fine(q) && q.key > 2 && (q.low > 1 || q.half)).length < Math.max(1, (to + 1) / 2)) to = -1;
      // right as far as it can tell, but not for certain. Played once more, and right again, that will do, and so will going on from it
      const here = r.cols[activeColIdx];
      if (to < activeColIdx && here && here.st === "ok" && here.low > -1) { if (!f.twice || f.twice.i !== activeColIdx) f.twice = { i: activeColIdx, on: f.seen, at: here.at, hits: r.hits }; else if (f.seen > f.twice.on && (here.at > f.twice.at + 150 || r.hits > f.twice.hits) && (!first || here.key > 0.5)) to = activeColIdx; }
      if (!f.closing) {
        while (rxRow === f && !f.closing && activeColIdx <= to && !f.done) {
          const i = activeColIdx, q = r.cols[i]; rxRowStep(i, q && q.st === "ok" ? q.keys : null);
        }
        const i = activeColIdx, q = r.cols[i];
        if (!f.closing && q && Math.abs(q.till - f.told) > 0.1) {
          if (f.open && !i) { if (q.st === "wrong" && q.low < -3 && q.meant && q.clear > 3 && !f.hint) { f.hint = true; setVerdict("neutral", `Start on ${rxNoteName(f.cols[0].notes[0])}`, null, ""); } }
          else if (q.st === "wrong" && q.low < -1.5 && q.meant && (i || rxWrongSure(q) > 0)) { f.told = q.till; f.slip[i] = { t: q.t, got: q.bad[0], keys: q.keys }; rxRowMiss(q.keys, q.bad); }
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
      const back = i ? rows[i - 1] : [{ b: -1, s: 0, from: null }], r = [], skips = new Map();   // a note left out is remembered with where the keys stood, or two in a row would throw off all that follows
      back.forEach(p => { const q = skips.get(p.b); if (!q || p.s - 1.4 > q.s) skips.set(p.b, { i, b: p.b, s: p.s - 1.4, from: i ? p : null, out: true }); });
      for (let b = 0; b < H; b++) { let top = null; back.forEach(p => { if (p.b >= b) return; const v = p.s - 0.6 * (b - p.b - 1) + (fits(i, T[b]) ? 1 : -0.35); if (!top || v > top.s) top = { i, b, s: v, from: i ? p : null }; }); if (top) { r.push(top); const v = top.s - 0.6 * (H - 1 - b); if (!last || v > last.v) last = { q: top, v }; } }
      r.push(...skips.values()); rows.push(r);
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
    const r = f.last, n = f.cols.length, c = f.c, marks = []; rxLoudLearn(r); rxKeysLearn(r);
    if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; }
    /* A step of a scale that wasn't heard: was it left out? A scale goes along evenly, so if it took as long to the next one as two steps take, a key went
       down in between, and it was Reflex that missed it. */
    c.oneHand = f.alone || "";
    const at = (i) => { const q = r && r.cols && r.cols[i]; return q && q.st === "ok" && q.at ? q.at : null; }, steps = []; for (let i = 1; i < n; i++) if (at(i) && at(i - 1)) steps.push(at(i) - at(i - 1)); steps.sort((a, b) => a - b);
    const pace = steps[steps.length >> 1], rowHeld = (i) => { let a = i - 1, b = i + 1; while (a >= 0 && !at(a)) a--; while (b < n && !at(b)) b++; return !!pace && a >= 0 && b < n && (at(b) - at(a)) / pace > b - a - 0.45; };
    for (let i = 0; i < n; i++) {
      const q = r && r.cols && r.cols[i], sure = f.live[i], had = f.slip[i], was = (c.marks || [])[i] || { ok: true, ms: 0 }; let slip = null;
      if (!r || !r.cols) { marks.push({ ok: was.ok && !had && !f.cols[i].rxMiss && !f.shown.has(i), ms: was.ms, got: had ? had.got : was.got == null ? null : was.got, keys: null, out: !!f.cols[i].rxMiss && !had }); continue; }   // tapped, or from a cable: every key is certain
      if (q && q.st === "wrong" && q.meant && -q.low > ((f.good || [])[i] > 2 ? 3 : sure ? 1 : 0.5)) slip = { got: q.bad[0], keys: q.keys };
      else if (q && q.tried && q.tried.z > (sure ? 2 : 1.2)) slip = { got: q.tried.k, keys: q.tried.keys };
      else if (had && !(q && q.st === "ok" && !q.extra && !r.again)) slip = had;                // told on the way. With nothing left over before the right key, it was a mishearing
      else if (f.alone && f.cols[i].rxHands && !(q && q.st === "ok" && !q.half)) slip = { got: null };   // only one hand was playing
      else if (!sure && f.cols[i].rxMiss && !((f.good || [])[i] > 1) && !(f.open && (!i || rowHeld(i)))) slip = { got: null };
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
    rxLoudLearn(f.last); rxTuneLearn(f.last); rxKeysLearn(f.last); f.go();
  }
  function rxSoloTake(r, f) {
    const q = r && r.cols && r.cols[0], col = currentCols[activeColIdx]; f.last = r; if (!col || f.done) return; f.tries = rxStrikes(r, f.saidAt || 0); if (r && r.noise && f.on.length > 1 && f.spec[0].notes.length > 1) f.deaf = (f.deaf || 0) + 1;   // nothing at all that could be a key, again and again: then what is known of the tuning may be wrong
    if (f.closing) {
      if (f.asked < f.due) return;   // asked before the key that settled it
      const odd = q && q.st === "wrong" && (q.low < -3 || rxAbsent(q)) && rxWrongSure(q) > 1, short = q && q.st === "part" && q.keys.length && q.low < -7;   // it takes more to go against the first listener
      if (!odd && !short) { rxSoloEnd(); return; }
      if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; }
      f.closing = false; f.c.at = 0; col.notes.forEach(n => { n.solved = false; n.at = null; });
      if (odd) rxSoloSay(q); else rxHeardChord(q.keys, [], true);
      return;
    }
    if (!q || q.at == null || advancingTimer || overlayState || f.saidAt > q.at) return;   // the quick listener has already spoken of this one
    if (rxmOnsetTs < q.at - 250 && !(q.low > 3 && q.key > 3) && !(q.st === "wrong" && q.low < -5 && q.clear > 3)) return;   // it heard no key at all, so this one has to be beyond doubt
    if (q.st === "ok" && q.low > 1 && q.key > 0.5) { f.at = Math.min(performance.now(), q.at + 250); if (col.notes.length > 1) completeSimultaneousChordFromMic(q.keys); else handleDetectedPitch(q.keys[0], "row"); }
    else if (rxSoloAgain(q, r, f)) { f.at = Math.min(performance.now(), q.at + 250); if (col.notes.length > 1) completeSimultaneousChordFromMic(q.want); else handleDetectedPitch(q.want[0], "row"); }
    else if (q.st === "wrong" && q.low < -0.5 && rxWrongSure(q) > 0) rxSoloSay(q);
    else if (q.st === "part" && q.keys.length && !(Math.abs(q.at - (f.partAt || 0)) < 90) && q.told.every(d => !q.keys.includes(d[0]) || d[1] > 3)) { f.partAt = q.at; rxHeardChord(q.keys, [], true); }
  }
  // how often something was struck since then that was a key or a chord: what goes down within half a second or so is one
  const rxStrikes = (r, since) => { let n = 0, last = -1e9; ((r && r.struck) || []).forEach(s => { if (s[2] > 1 && s[3] > since && s[3] > last + 600) { n++; last = s[3]; } }); return n; };
  /* Whoever plays the same thing again and again is most likely playing what was asked. So with every time the keys are given more room to stand off the rest. What is right as far as it
     can tell, but not for certain, will do the second time. And so will, the third time, a chord in which one key is only faintly there and nothing sounds that doesn't belong: then it
     is the microphone that hides it. A key that was left out isn't there at all. */
  function rxSoloAgain(q, r, f) {
    const gone = q.st === "part" && q.keys.length > 1 && q.key > 2 ? q.want.filter(m => !q.keys.includes(m)) : [], short = gone.length === 1 && q.told.some(d => d[0] === gone[0] && d[1] > -6.5) ? String(gone[0]) : ""; if (!short && !(q.st === "ok" && q.key > -1 && q.low > -1)) return false;
    return f.tries >= (short ? 3 : 2);
  }
  /* How sure it is that a wrong key went down, and not a word or a knock: from the odds that the key asked for was struck (d[1]), that another was in its place
     (d[2]), that this one was struck at all (clear), and that it was a key of any kind (key). In a chord the keys beside it speak for it too. The weights come from
     some thousand made-up questions with noises and wrong keys in them. Above 0 it is told. */
  function rxWrongSure(q) {
    const odd = q.told.filter(d => q.bad.includes(d[3])), d = (odd.length ? odd : q.told).reduce((a, b) => b[2] > a[2] ? b : a), rest = q.told.filter(e => e !== d).map(e => Math.max(-6, Math.min(6, e[1])));
    const y = Math.max(d[1], -12), z = Math.min(d[2], 14), c = q.clear < 90 ? Math.min(q.clear, 10) : -6, k = Math.min(q.key, 10);
    return rest.length ? -0.14 * y + 0.25 * z + 0.23 * c + 0.27 * k + 0.81 * rest.reduce((a, v) => a + v, 0) / rest.length - 4.3 : 0.15 * y + 0.21 * z + 0.66 * c + 0.54 * k - 4.05;
  }
  // the key that was asked for is plainly not there, and another is
  const rxAbsent = (q) => q.told.some(d => d[2] > 0.5 && d[1] < -8);
  function rxSoloSay(q) { if (currentCols[activeColIdx].notes.length > 1) rxHeardChord(q.keys, q.bad, true); else handleDetectedPitch(q.bad[0], "row"); }
