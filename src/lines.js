  /* =====================================================================
     READING
     Knowing every note is one half of reading. The other half is keeping it going through a line you haven't seen, so a lesson ends
     with a few lines of real music made only of the notes, keys and rhythms you have met: tunes, the left hand of piano pieces, and
     the chords of songs. The next is a little harder when the last went well and a little easier when it didn't, for each hand on its
     own and for both together. A line doesn't come back until the others that fit have had their turn, and its name comes after
     you have played it. How much someone has practised explains nearly half of the difference between one sight reader and
     another (Meinz and Hambrick, 2010).

     A song in songs-data.js is [id, name, by, year, kind, key signature, mode, time, lines], and a line is its notes as letters, a bar to a
     bar line, and sometimes its chords: "G4e A4e|B4 D5 D5 E5" is two eighths before the bar and four quarters in it. A 1 at the end: that is
     all of the song, from its first note to its last. Kind n is a nursery tune. A length is w h. h
     q. e. e s or, for a quarter, nothing, and t is one of three quarters in the time of two; ~ is a note held on and - a rest. Carols (kind x) are kept for around Christmas.
     ===================================================================== */
  const RX_LN = { w: [4, "w"], "h.": [3, "hd"], h: [2, "h"], "q.": [1.5, "qd"], "": [1, "q"], "e.": [0.75, "8d"], e: [0.5, "8"], s: [0.25, "16"], t: [2 / 3, "q"] };
  const rxMod = (a, n) => ((a % n) + n) % n, rxStepOf = (l, o) => o * 7 + LETTERS.indexOf(l), rxStepL = (s) => LETTERS[rxMod(s, 7)], rxStepM = (s) => (Math.floor(s / 7) + 1) * 12 + LETTER_SEMI[rxStepL(s)];
  const RX_READ_SIGS = ["C", "G", "F", "D", "Bb", "A", "Eb"], RX_READ_AT = { t: [21, 42], b: [14, 32] };   // the keys a tune is moved to, and how low and how high each hand reads
  const RX_REL_MINOR = { C: "A", G: "E", F: "D", D: "B", Bb: "G", A: "F♯", Eb: "C" };

  /* ---------- the tunes ---------- */
  const RX_TS_LEN = { "4/4": 4, "3/4": 3, "2/4": 2, "6/8": 3, "3/2": 6, "6/4": 6, "9/8": 4.5, "3/8": 1.5 };   // how many quarters a bar holds
  // what a line asks for, whatever key it is put in: its rhythms, its notes as steps with how each differs from the key, how far it moves
  function rxLineFacts(bars, ts) {
    const need = new Set([1]), six = ts === "6/8", three = ts === "3/4", len = RX_TS_LEN[ts], notes = new Map(), run = []; let n = 0, beats = 0, off = false, rest = false;
    if (six) need.add(11); if (three) need.add(5);
    bars.forEach((b, i) => {
      const own = b.reduce((a, e) => a + e.q, 0); let at = i ? 0 : len - own; beats += own;
      b.forEach(e => {
        const and = Math.abs(at % 1) > 1e-6; at += e.q;
        if (e.r) { rest = true; return; }
        if (rest && run.length) need.add(3); rest = false;   // a rest at the end of a line asks for nothing
        if (e.tup) need.add(9); if (e.q === 4) need.add(2); if (e.q === 3 && !three && !six) need.add(4);
        if (e.q <= 0.25 || e.q === 0.75) need.add(10); if (!six && e.q === 0.5) need.add(6); if (!six && e.q === 1.5) need.add(7);
        if (e.h) { if (off && !six) need.add(8); return; }
        off = and; if (and && !six && e.q >= 1) need.add(8);
        n++; run.push(e.s); notes.set(e.s + "|" + e.a, [e.s, e.a]);
      });
    });
    const move = run.length > 1 ? run.slice(1).reduce((a, s, i) => a + Math.abs(s - run[i]), 0) / (run.length - 1) : 0, l = [...notes.values()];
    return { need: [...need], n, beats, move, notes: l, lo: Math.min(...run), hi: Math.max(...run), marks: bars.reduce((a, b) => a + b.filter(e => !e.r && !e.h && e.a).length, 0) };
  }
  let rxTuneList = null;
  function rxTunes() {
    if (rxTuneList) return rxTuneList;
    rxTuneList = [];
    RX_SONGS.forEach(([song, name, by, year, kind, sig, mode, ts, lines, whole]) => lines.forEach(([text, ch], k) => {
      const key = KEY_SIGS[sig].alter, bars = text.split("|").map(b => b.split(" ").map(t => {
        const m = /^(~?)(-|([A-G])(#|b)?(\d))(w|h\.|h|q\.|e\.|e|s|t|)$/.exec(t), [q, d] = RX_LN[m[6]], three = m[6] === "t" ? { tup: [3, 2] } : null;
        return m[2] === "-" ? Object.assign({ q, d, r: 1 }, three) : Object.assign({ q, d, h: m[1] ? 1 : 0, s: rxStepOf(m[3], Number(m[5])), a: (m[4] === "#" ? 1 : m[4] === "b" ? -1 : 0) - (key[m[3]] || 0) }, three);
      }));
      rxTuneList.push(Object.assign({ id: `${song}.${k + 1}`, song, name, by, year, kind, whole: !!whole, sig, mode, ts, bars, ch: ch ? ch.split("|").map(c => c.split(" ")) : null }, rxLineFacts(bars, ts)));
    }));
    return rxTuneList;
  }
  // carols belong to the weeks around Christmas
  function rxCarols() { const d = new Date(), k = (d.getMonth() + 1) * 100 + d.getDate(); return k >= 1127 || k <= 106; }

  /* ---------- what you can read ---------- */
  // more: things still to be learned today, for a look ahead
  function rxReadKnown(more) {
    const k = { t: new Set(), b: new Set(), keys: new Set(["C"]), sign: new Set(), beat: new Set([1]), chords: new Set() };
    Object.keys(rxM().items).concat(more || []).forEach(id => {
      const f = rxFacet(id), key = rxKey(id);
      if (f === "note") { const p = POS_BY_ID[key]; if (p) k[p.clef === "treble" ? "t" : "b"].add(rxStepOf(p.letter, p.octave)); }
      else if (f === "ksr") k.keys.add(key); else if (f === "acc") k.sign.add(/#$/.test(key) ? 1 : -1);
      else if (f === "rh") k.beat.add(parseInt(key, 10)); else if (f === "chy" || f === "chs") k.chords.add(key);
    });
    // with rhythm out of the lessons only the notes are listened to, and what the lines ask for in time grows with how well you read
    if (!state.rhythmOn) { const lv = Math.max(rxReadLog().lv.t, rxReadLog().lv.b); [[2, 0], [4, 0], [5, 1.3], [3, 1.5], [6, 1.8], [7, 2.6], [11, 3], [8, 3.6], [9, 4.4], [10, 5]].forEach(([b, from]) => { if (lv >= from) k.beat.add(b); }); }
    return k;
  }
  /* How hard a line is, on a scale of about 0 to 10: its rhythm, how thick the notes come, how far they jump, its key and its sharps and
     flats, and whether one hand reads or two. "Mary Had a Little Lamb" is about 1, a Bach minuet with both hands about 7. */
  const RX_HARD_BEAT = { 1: 0, 2: 0.1, 3: 0.3, 4: 0.2, 5: 0.2, 6: 0.7, 7: 1.2, 8: 2.2, 9: 2.4, 10: 2.8, 11: 1.2 };
  function rxHard(f, o) {
    const beat = f.need.map(x => RX_HARD_BEAT[x] * (f.air && !state.rhythmOn ? 0.3 : 1)).sort((a, b) => b - a), cut = (v, hi) => Math.max(0, Math.min(hi, v));
    return 0.8 + beat[0] + 0.15 * beat.slice(1).reduce((a, x) => a + x, 0) + cut((f.n / f.beats - 0.7) * 1.3, 3) + cut((f.move - 1) * 0.7, 2) + cut((f.hi - f.lo - 4) * 0.1, 1)
      + (o.used ? 0.3 * o.used + 0.25 * ((KEY_SIGS[o.sig].trebleD || []).length) : 0) + 0.6 * Math.min(3, o.marks || 0) + 0.15 * (o.ledger || 0) + (o.more || 0);
  }
  const rxLedgers = (h, l) => l.filter(s => h === "t" ? s < 30 || s > 38 : s < 18 || s > 26).length;

  /* ---------- where a tune can stand ----------
     Every key and octave in which you have met each of its notes. A key you haven't met is written without its signature, with a sharp or
     flat at each note that needs one, as long as you have met those. */
  function rxPlaces(tn, h, k) {
    const out = [], met = k[h], [low, high] = RX_READ_AT[h], from = LETTERS.indexOf(tn.sig[0]);
    RX_READ_SIGS.forEach(sig => {
      const know = k.keys.has(sig), key = KEY_SIGS[sig].alter, base = LETTERS.indexOf(sig[0]) - from;
      for (let o = -4; o <= 2; o++) {
        const by = base + 7 * o; if (tn.lo + by < low || tn.hi + by > high) continue;
        const used = new Set(), signs = new Set(); let fits = true;
        for (const [s, a] of tn.notes) {
          const l = rxStepL(s + by), in_ = key[l] || 0, act = in_ + a;
          if (!met.has(s + by) || Math.abs(act) > 1) { fits = false; break; }
          if (a && know) signs.add(act); else if (!know && act) signs.add(act); else if (!a && in_) used.add(l);
        }
        if (!fits || [...signs].some(x => x ? !k.sign.has(x) : !k.sign.size)) continue;
        const steps = tn.notes.map(([s]) => s + by), marks = know ? tn.marks : tn.bars.flat().filter(e => !e.r && !e.h && (key[rxStepL(e.s + by)] || 0) + e.a).length;
        out.push({ by, sig: know ? sig : "C", home: sig, used: know ? used.size : 0, marks, ledger: rxLedgers(h, steps), low: Math.min(...steps), mid: Math.abs(steps.reduce((a, s) => a + s, 0) / steps.length - (h === "t" ? 34 : 22)) });
      }
    });
    return out;
  }
  // the left hand under a tune: the bottom note of each chord, or the whole chord, near the last one and clear of the right hand. stand: on its own bottom note where it can be
  const RX_TRIAD = { "": [4, 7], 7: [4, 7], m: [3, 7], m7: [3, 7], dim: [3, 6] };
  function rxUnder(tn, at, k, whole, stand) {
    const key = KEY_SIGS[at.home].alter, src = KEY_SIGS[tn.sig].alter, shift = rxMod(at.by, 7); let last = null;
    const bars = [];
    for (const c of tn.ch) {
      const own = [];
      for (const name of c) {
        const m = /^([A-G])(#|b)?(m7|m|7|dim|)$/.exec(name), l = LETTERS[rxMod(LETTERS.indexOf(m[1]) + shift, 7)], act = (key[l] || 0) + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) - (src[m[1]] || 0);
        const v = rxVoice(l, act, whole ? RX_TRIAD[m[3]] : null, k.b, last, 16, at.low - 2, 21, k, at.sig, stand); if (!v) return null;
        last = v.notes; own.push(Object.assign(v, { name: l + (act === 1 ? "♯" : act === -1 ? "♭" : "") + (m[3] === "m7" ? "m7" : m[3]) }));
      }
      bars.push(own);
    }
    return bars;
  }
  // a chord from its root: the arrangement of its notes nearest to the last chord, or to where the hand starts. third and fifth in half steps, or none for the root alone
  function rxVoice(l, act, tri, met, last, lo, hi, home, k, sig, stand) {
    const alter = KEY_SIGS[sig].alter, r = LETTERS.indexOf(l), pc = LETTER_SEMI[l] + act, tones = [[l, act]];
    if (tri) tri.forEach((up, i) => { const x = LETTERS[(r + 2 * (i + 1)) % 7]; let d = rxMod(pc + up - LETTER_SEMI[x], 12); if (d > 6) d -= 12; tones.push([x, d]); });
    if (tones.some(([x, a]) => Math.abs(a) > 1 || (a !== (alter[x] || 0) && (a ? !k.sign.has(a) : !k.sign.size)))) return null;
    const mid = last ? last.reduce((a, q) => a + q[0], 0) / last.length : home; let best = null;
    for (let turn = 0; turn < tones.length; turn++) for (let o = 1; o <= 5; o++) {
      let s = o * 7 + LETTERS.indexOf(tones[turn][0]); const notes = [];
      for (let j = 0; j < tones.length; j++) { const [x, a] = tones[(turn + j) % tones.length], want = LETTERS.indexOf(x); while (rxMod(s, 7) !== want) s++; notes.push([s, a]); }
      if (notes[0][0] < lo || notes[notes.length - 1][0] > hi || !notes.every(([q]) => met.has(q))) continue;
      const far = Math.abs(notes.reduce((a, q) => a + q[0], 0) / notes.length - mid) + (stand ? [0, 2, 7][turn] : last ? 0 : 0.6 * turn); if (!best || far < best.far) best = { notes, far };
    }
    return best;
  }

  /* ---------- onto the page ---------- */
  // the sharp, flat or natural printed at a note: only where it differs from the key, or from what the bar has said already
  function rxPrinter(sig) { const alter = KEY_SIGS[sig].alter || {}; let bar = {}; return { bar() { bar = {}; }, sign(s, act) { const was = s in bar ? bar[s] : alter[rxStepL(s)] || 0; if (act === was) return null; bar[s] = act; return act === 1 ? "#" : act === -1 ? "b" : "n"; } }; }
  const rxRestCodes = (q) => { const out = []; while (q > 1e-6) { const [v, d] = RX_LEN_CODE.find(([x]) => x <= q + 1e-6); out.push({ d, r: 1 }); q -= v; } return out; };
  /* Two lines of { q, d, r, h, notes: [[step, how it is raised or lowered]] } to the bars the rest of Reflex reads: a column for each moment a
     note starts, and each hand's own row of notes and rests. */
  function rxToBars(tre, bas, sig, names) {
    const pt = rxPrinter(sig), pb = rxPrinter(sig), n = Math.max(tre ? tre.length : 0, bas ? bas.length : 0), sum = (b) => b.reduce((a, e) => a + e.q, 0);
    return Array.from({ length: n }, (_, i) => {
      const cols = new Map(), len = sum(tre ? tre[i] : bas[i]), hands = [["t", "treble", tre, pt], ["b", "bass", bas, pb]], bar = { cols: null, label: "", tip: "" };
      hands.forEach(([h, clef, v, p]) => {
        p.bar(); if (!v) return; let at = 0, sum = 0;   // three thirds make a whole again, so that both hands are at the same place
        v[i].forEach(e => {
          if (!e.r && !e.h) { const c = cols.get(at) || cols.set(at, { at, notes: [] }).get(at); e.notes.forEach(([s, a]) => c.notes.push([clef, rxStepL(s), Math.floor(s / 7), p.sign(s, a), rxStepM(s) + a, null])); }
          sum += e.q; at = Math.round(sum * 1e4) / 1e4;
        });
      });
      bar.cols = [...cols.values()].sort((a, b) => a.at - b.at); const ix = new Map(bar.cols.map((c, j) => [c.at, j]));
      hands.forEach(([h, clef, v]) => {
        if (!v) { bar[h] = RX_LEN_CODE.some(([q]) => q === len) ? [{ d: rxLenCode(len), r: 1 }] : rxRestCodes(len); return; }
        let at = 0, sum = 0, tg = 0, inside = 0, unit = 9; const next = v[i + 1] && v[i + 1][0];
        bar[h] = v[i].map((e, j) => {
          const o = e.r ? { d: e.d, r: 1 } : e.h ? { d: e.d, h: 1, p: e.notes.map(([s, a]) => [clef, rxStepL(s), Math.floor(s / 7), null, rxStepM(s) + a]) } : { d: e.d, c: ix.get(at) };
          if (e.tup) { o.tup = e.tup; o.tg = tg; inside += e.q; unit = Math.min(unit, (RX_DUR_BEATS[e.d] || 1) * e.tup[1]); if (Math.abs(inside / unit - Math.round(inside / unit)) < 1e-6) { tg++; inside = 0; unit = 9; } }   // a group is over when it comes out even
          if (!e.r && j === v[i].length - 1 && next && next.h) o.o = 1;
          sum += e.q; at = Math.round(sum * 1e4) / 1e4; return o;
        });
      });
      if (names && names[i]) bar.names = names[i];
      return bar;
    });
  }
  const RX_SPLIT = { "4/4": [[4], [2, 2]], "3/4": [[3], [2, 1]], "2/4": [[2], [1, 1]], "6/8": [[3], [1.5, 1.5]] };   // a bar in one chord, or in two
  /* What the left hand does with a bar's chords: hold them; play them a note at a time (step), or in eighths, low high middle high (run); or
     the bottom note and then the rest (beat), which in three is a waltz. l is the bar's chords, each with its notes from the bottom up. */
  function rxLeftBar(l, ts, how) {
    const out = [], put = (q, notes) => out.push({ q, d: rxLenCode(q), notes }), split = RX_SPLIT[ts][l.length - 1], unit = ts === "6/8" || ts === "2/4" ? 0.5 : 1;
    l.forEach((v, j) => {
      const q = split[j], c = v.notes, up = c.slice(1);
      if (how === "held" || c.length < 3) return put(q, c);
      if (how === "beat") { const n = ts === "6/8" ? q / 1.5 : q; if (n < 2) return put(q, c); for (let i = 0; i < n; i++) put(q / n, i % (ts === "3/4" ? 3 : 2) ? up : [c[0]]); return; }
      const n = Math.round(q / (how === "run" ? 0.5 : unit)), way = how === "run" ? [0, 2, 1, 2] : n % 3 === 0 ? [0, 1, 2] : n % 4 === 0 ? [0, 1, 2, 1] : [0, 2];
      for (let i = 0; i < n; i++) put(q / n, [c[way[i % way.length]]]);
    });
    return out;
  }
  // under: the chords for its left hand, or, with a bass written for it, how many steps that moves
  function rxTuneMake(tn, h, at, under, how, end) {
    const key = KEY_SIGS[at.home].alter, move = (bars, by) => bars.map(b => b.map(e => e.r ? e : { q: e.q, d: e.d, h: e.h, tup: e.tup, notes: [[e.s + by, (key[rxStepL(e.s + by)] || 0) + e.a]] })), own = move(tn.bars, at.by), full = tn.bars.length - (tn.ch ? tn.ch.length : 0); let bas = null, names = null;
    if (typeof under === "number") bas = move(tn.bas, under);
    else if (under) {
      bas = tn.bars.map((b, i) => i < full ? rxRestCodes(b.reduce((a, e) => a + e.q, 0)).map(x => ({ q: RX_DUR_BEATS[x.d], d: x.d, r: 1 })) : rxLeftBar(under[i - full], tn.ts, end && i === tn.bars.length - 1 ? "held" : how || "held"));   // a tune comes to rest
      names = tn.bars.map((b, i) => { if (i < full) return null; let x = 0; const split = RX_SPLIT[tn.ts]; return under[i - full].map((v, j, l) => { const r = [x, v.name]; x += split[l.length - 1][j]; return r; }); });
    }
    return { name: tn.name, ks: at.sig, beats: tn.beats || { "4/4": 4, "3/4": 3, "2/4": 2, "6/8": 6 }[tn.ts], hands: bas ? 2 : 1, six: tn.six != null ? tn.six : tn.ts === "6/8", ts: tn.ts, line: true, up: tn.bars[0].reduce((a, e) => a + e.q, 0) < RX_TS_LEN[tn.ts] - 1e-6,
      bars: rxToBars(h === "b" ? null : own, h === "b" ? own : bas, at.sig, names) };
  }

  /* ---------- lines from the piano pieces ----------
     Four bars at a time, or eight short ones: the right hand, the left hand, or both as they were written. */
  let rxPieceList = null;
  function rxPieceLines() {
    if (rxPieceList) return rxPieceList;
    rxPieceList = [];
    RX_PDMX_IDS.forEach(id => {
      const p = RX_PDMX[id], m = rxMeterOf(p), bars = p.bars.map(rxLined), up = rxBarLen(bars[0]) < m.len - 1e-6 ? 1 : 0, per = m.len >= 6 ? 2 : m.len >= 3 ? 4 : 8, key = (KEY_SIGS[p.ks] || KEY_SIGS.C).alter, compound = m.three, said = new Set();
      for (let i = up; i + per * 0.75 <= bars.length; i += per) {
        const own = bars.slice(i === up ? 0 : i, i + per), hands = {};
        [["t", "treble"], ["b", "bass"]].forEach(([h, clef]) => {
          const need = new Set([1]), steps = new Set(), used = new Set(), top = []; let n = 0, all = 0, marks = 0, flat = 0, off = false, rest = false;
          if (compound) need.add(11); if (m.len === 3 || m.len === 6) need.add(5);
          own.forEach((b, j) => {
            let at = j ? 0 : Math.max(0, m.len - rxBarLen(b)); const alone = b[h].length === 1 && b[h][0].r;
            b[h].forEach(e => {
              const q = (RX_DUR_BEATS[e.d] || 1) * (e.tup ? e.tup[1] / e.tup[0] : 1), and = Math.abs(at % 1) > 1e-6; at += q;
              if (e.r) { if (!alone) rest = true; return; }
              if (rest && n) need.add(3); rest = false;
              if (e.tup) need.add(9); else if (q < 0.5 || q === 0.75) need.add(10); else if (!compound && q === 0.5) need.add(6); else if (!compound && q === 1.5) need.add(7);
              if (q === 4) need.add(2); if (q === 3 && m.len === 4) need.add(4);
              if (e.h) { if (off && !compound) need.add(8); return; }
              off = and; if (and && !compound && q >= 1) need.add(8);
              const ns = (b.cols[e.c] || { notes: [] }).notes.filter(x => x[0] === clef); if (!ns.length) return;
              n++; all += ns.length; top.push(rxStepOf(...(h === "t" ? ns[ns.length - 1] : ns[0]).slice(1, 3)));
              ns.forEach(x => { const s = rxStepOf(x[1], x[2]); steps.add(s); if (x[3]) { marks++; if (x[3] === "b" || (x[3] === "n" && (key[x[1]] || 0) > 0)) flat++; } else if (key[x[1]]) used.add(x[1]); });
            });
          });
          const l = [...steps], move = top.length > 1 ? top.slice(1).reduce((a, s, j) => a + Math.abs(s - top[j]), 0) / (top.length - 1) : 0;
          hands[h] = { need: [...need], steps: l, used: used.size, marks, flat, n, all, move, lo: Math.min(...l), hi: Math.max(...l), beats: own.reduce((a, b) => a + rxBarLen(b), 0), held: !!(own[0][h][0] || {}).h };
        });
        const [, name, by] = /^(.*?)(?: \((.*)\))?$/.exec(p.name), base = { song: id, piece: p, name, by: by || "", from: i === up ? 0 : i, to: Math.min(bars.length, i + per), up: i === up && up > 0 }, fair = (x) => x.n >= 5 && x.n <= 30 && !x.held;
        const same = (h) => { const key = `${h}|${own.map(b => (h === "2" ? ["t", "b"] : [h]).map(q => b[q].map(e => `${e.d}${e.r ? "r" : e.h ? "h" : (b.cols[e.c] || { notes: [] }).notes.filter(x => (x[0] === "treble") === (q === "t")).map(x => x[4]).join(".")}`).join(" ")).join("/")).join("|")}`; if (said.has(key)) return true; said.add(key); return false; };
        ["t", "b"].forEach(h => { if (fair(hands[h]) && hands[h].steps.length >= 3 && !same(h)) rxPieceList.push(Object.assign({ id: `${id}.${i}`, h, f: [hands[h]] }, base)); });
        if (hands.t.n >= 4 && hands.b.n >= 3 && hands.t.n + hands.b.n <= 44 && !hands.t.held && !hands.b.held && !same("2")) rxPieceList.push(Object.assign({ id: `${id}.${i}`, h: "2", f: [hands.t, hands.b] }, base));
      }
    });
    return rxPieceList;
  }
  function rxPieceMake(x) {
    const p = x.piece, clef = x.h === "t" ? "treble" : "bass", bars = p.bars.slice(x.from, x.to).map(rxLined).map((b, i, l) => {
      const last = i === l.length - 1, tail = (v) => v.map((e, j) => last && j === v.length - 1 && e.o ? Object.assign({}, e, { o: undefined }) : e);
      if (x.h === "2") return { cols: b.cols, t: tail(b.t), b: tail(b.b), label: "", tip: "" };
      const map = {}, cols = [], own = x.h, other = own === "t" ? "b" : "t", len = rxBarLen(b);
      b.cols.forEach((c, j) => { const ns = c.notes.filter(n => n[0] === clef); if (ns.length) { map[j] = cols.length; cols.push({ at: c.at, notes: ns }); } });
      return { cols, [own]: tail(b[own].map(e => e.c != null ? Object.assign({}, e, { c: map[e.c] }) : e)), [other]: rxRestCodes(len), label: "", tip: "" };
    });
    return { name: x.name, ks: p.ks, beats: p.beats, hands: x.h === "2" ? 2 : 1, six: p.six, ts: rxMeterOf(p).ts, line: true, up: x.up, bars };
  }

  /* ---------- the chords of songs ----------
     A row of four from the table in rows.js, a bar to a chord, the way songs are played at a piano: the bottom note in the left hand and
     the chord in the right, held, repeated, broken up, or in the long-long-short that so much pop moves to. */
  const RX_COMP = [
    [1.9, [1], [[4, [0, 1, 2]]]], [2.2, [1], [[2, [0, 1, 2]], [2, [0, 1, 2]]]], [2.4, [1], [[1, [0]], [1, [1]], [1, [2]], [1, [1]]]],
    [3.4, [1, 6], [[0.5, [0]], [0.5, [1]], [0.5, [2]], [0.5, [1]], [0.5, [0]], [0.5, [1]], [0.5, [2]], [0.5, [1]]]], [4.6, [1, 7, 8], [[1.5, [0, 1, 2]], [1.5, [0, 1, 2]], [1, [0, 1, 2]]]]
  ];
  const RX_MINOR_SIG = { A: "C", E: "G", D: "F", B: "D", G: "Bb", C: "Eb" };
  function rxCompLines(k) {
    const out = [];
    ["major", "minor"].forEach(mode => RX_ROW_KEYS[mode].forEach(([root]) => {
      const home = mode === "major" ? root : RX_MINOR_SIG[root]; if (!home || !RX_READ_SIGS.includes(home)) return;
      const sig = k.keys.has(home) ? home : "C";
      RX_ROWS[mode].forEach(([w, pat]) => {
        const l = pat.split(" ").map(d => rxDegree(root, d)); if (!l.every(c => k.chords.has(c))) return;
        let hi = null, lo = null; const v = [];
        for (const c of l) {
          const m = /^([A-G])(#|b)?(m7|m|7|dim|)$/.exec(c), act = m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0, top = rxVoice(m[1], act, RX_TRIAD[m[3]], k.t, hi, 28, 38, 32, k, sig), low = top && rxVoice(m[1], act, null, k.b, lo, 14, 26, 21, k, sig);
          if (!top || !low) return; hi = top.notes; lo = low.notes; v.push([top.notes, low.notes, RX_CHORD[c].symbol]);
        }
        const marks = sig === "C" ? v.flatMap(([a]) => a).filter(([, a]) => a).length : 0, ledger = rxLedgers("t", [...new Set(v.flatMap(([a]) => a.map(q => q[0])))]);
        RX_COMP.forEach(([d, need, beat], j) => {
          if (!need.every(x => k.beat.has(x))) return;
          out.push({ id: `chords.${l.join("-")}.${j}`, song: "chords", h: "2", w, name: v.map(q => q[2]).join(", "), by: "", most: pat === "I V vi IV", d: d + 0.25 * marks + 0.1 * ledger + (sig === "C" ? 0 : 0.5), sig, make: () => ({
            name: "", ks: sig, beats: 4, hands: 2, ts: "4/4", line: true, up: false,
            bars: rxToBars(v.map(([a]) => beat.map(([q, on]) => ({ q, d: rxLenCode(q), notes: on.map(z => a[z]) }))), v.map(([, b]) => [{ q: 4, d: "w", notes: b }]), sig, v.map(q => [[0, q[2]]])) }) });
        });
      });
    }));
    return out;
  }

  /* ---------- the book ----------
     tunes-data.js holds thousands of tunes, enough to read for a hundred hours and more without meeting one again. A tune is a row, and only the
     few that are being looked at are opened up. A row is its id; its time, mode, lowest note, reach, rhythms, how hard its hardest line is, and how
     hard it would be in notes twice as long, or -- where it can't be written so; its name, or nothing where the source gives none that can be printed; who or where it is from; the year; its kind; and its lines, up to four, with a space between.
     Every tune is written as if in C. In a line a letter is a step up from the lowest note, | is a bar line, and a figure is the length of
     everything after it until the next one, from 0 for a whole note to 7 for a sixteenth. + and _ raise and lower a note, ~ is one held on, - is a rest.
     After = come the chords, a bar to a comma, as the step of the bottom note and what is built on it; after / comes a bass of its own. */
  const RX_BOOK_LEN = [[4, "w"], [3, "hd"], [2, "h"], [1.5, "qd"], [1, "q"], [0.75, "8d"], [0.5, "8"], [0.25, "16"]], RX_BOOK_TS = { 4: "4/4", 3: "3/4", 2: "2/4", 6: "6/8" };
  // In notes twice as long, eighths are quarters and a line is two: the way a tune can be read before eighths have been met, or easily after
  const RX_SLOW_TS = { "4/4": "4/4", "2/4": "4/4", "6/8": "3/4" };
  let rxBookList = null;
  function rxBook() {
    if (rxBookList) return rxBookList;
    rxBookList = RX_TUNES.split("\n").flatMap(row => {
      const [id, m, name, by, year, kind, body] = row.split("\t"), mask = parseInt(m.slice(4, 7), 36), who = RX_TUNE_BY[by], need = []; for (let i = 0; i < 11; i++) if (mask >> i & 1) need.push(i + 1);
      const t = { id, name: name || rxUp(who.slice(1)), by: name ? who : "", year: Number(year) || 0, kind, ts: RX_BOOK_TS[m[0]], mode: m[1] === "M" ? "" : m[1], lo: 28 + Number(m[2]), need, d: Number(m.slice(7, 9)) / 10, low: m.length > 11 ? 28 + Number(m[11]) - 7 * (m.charCodeAt(12) - 65) : 0, chords: body.includes("="), body };
      return m[9] === "-" ? [t] : [t, Object.assign({}, t, { slow: t.ts, ts: RX_SLOW_TS[t.ts], need: [1, 2].concat(need.includes(3) ? 3 : [], need.includes(7) ? 4 : [], t.ts === "6/8" ? 5 : []), d: Number(m.slice(9, 11)) / 10 })];
    });
    return rxBookList;
  }
  function rxBookVoice(text, lo) {
    let len = RX_BOOK_LEN[4], h = 0, a = 0;
    return text.split("|").map(b => {
      const out = [];
      for (const c of b) {
        if (c >= "0" && c <= "7") len = RX_BOOK_LEN[c]; else if (c === "~") h = 1; else if (c === "+") a = 1; else if (c === "_") a = -1;
        else if (c === "-") out.push({ q: len[0], d: len[1], r: 1 });
        else { out.push({ q: len[0], d: len[1], h, s: lo + c.charCodeAt(0) - 65, a }); h = a = 0; }
      }
      return out;
    });
  }
  const rxBookChords = (text) => text.split(",").map(b => (b.match(/[0-6][+_]?[m7nd]?/g) || []).map(c => { const [, r, a, k] = /^(\d)([+_]?)(.?)$/.exec(c); return LETTERS[r] + (a === "+" ? "#" : a === "_" ? "b" : "") + ({ n: "m7", d: "dim" }[k] || k); }));
  // the lines of a tune opened up, each as good as one of the songs above, and the tune as a whole, which has to find one place for all of them
  function rxBookOpen(t) {
    if (t.lines) return t.lines;
    const one = (bars, x) => Object.assign({ id: t.id, song: t.id, name: t.name, by: t.by, year: t.year, kind: t.kind, sig: "C", mode: t.mode, ts: t.ts, bars, ch: null }, x, rxLineFacts(bars, t.ts));
    return t.body.split(" ").flatMap(x => {
      const [top, low] = x.split("/"), [tune, ch] = top.split("="), a = rxBookVoice(tune, t.lo), b = low ? rxBookVoice(low, t.low) : null, c = ch ? rxBookChords(ch) : null;
      return t.slow ? rxSlowLines(a, b, c, t.slow).map(l => one(l.bars, { ch: l.ch, bas: l.bas })) : [one(a, { ch: c, bas: b })];
    });
  }
  function rxSlowLines(top, low, ch, ts) {
    const size = ts === "6/8" ? 3 : 4, was = { "4/4": 4, "2/4": 2, "6/8": 3 }[ts], from = 2 * (was - top[0].reduce((a, e) => a + e.q, 0)), first = Math.floor(from / size + 1e-6), up = from % size > 1e-6 ? 1 : 0;
    const long = (bars) => {
      const out = []; let t = from;
      bars.forEach(b => b.forEach(e => { let q = 2 * e.q, on = true; while (q > 1e-6) { const k = Math.floor(t / size + 1e-6), d = Math.min(q, (k + 1) * size - t); (out[k - first] = out[k - first] || []).push(Object.assign({}, e, { q: d, d: rxLenCode(d), h: e.r ? 0 : on ? e.h : 1 })); on = false; t += d; q -= d; } }));
      return out;
    };
    const a = long(top), b = low && long(low), c = ch && (ts === "2/4" ? ch : ch.flatMap(x => x.length > 1 ? [[x[0]], [x[1]]] : [x, x])), out = [];
    for (let i = 0; i < a.length;) { let j = i + 4 + (i ? 0 : up); if (a.length - j < 2) j = a.length; const none = c ? a.length - c.length : 0; out.push({ bars: a.slice(i, j), bas: b && b.slice(i, j), ch: c && c.slice(Math.max(0, i - none), Math.max(0, j - none)) }); i = j; }
    return out;
  }
  const rxBookWhole = (lines, own) => { const l = lines.map(own); return Object.assign({}, l[0], { bars: l.flatMap(x => x.bars), notes: [...new Map(l.flatMap(x => x.notes).map(n => [n.join("|"), n])).values()], lo: Math.min(...l.map(x => x.lo)), hi: Math.max(...l.map(x => x.hi)), marks: l.reduce((a, x) => a + x.marks, 0), ch: l.every(x => x.ch) ? l.flatMap(x => x.ch) : null }); };
  const RX_LEFT = [["held", false, 1.6], ["held", true, 2.8], ["step", true, 2.5], ["beat", true, 3.1], ["run", true, 3.9]];   // what the left hand can do, and how much harder the line gets
  /* The ways a tune can be read by a hand, or by both: where it stands and what is under it. Each is its lines in order, with how hard they are. */
  function rxBookWays(t, h, k) {
    const lines = rxBookOpen(t), bass = lines[0].bas, own = h === "b" && bass && !t.air ? (x) => Object.assign({}, x, { bars: x.bas, ch: null }, rxLineFacts(x.bas, t.ts)) : (x) => x, mine = lines.map(own), all = rxBookWhole(mine, x => x), n = mine.length, out = [];
    const hand = h === "2" ? "t" : h, keyed = (sig) => sig === "C" ? 1 : 1.5;
    if (h === "2" && !bass && !all.ch) return out;
    const at = rxPlaces(all, hand, k).sort((a, b) => a.mid - b.mid).slice(0, 9);
    const way = (p, make, hard) => { const d = mine.map(hard); out.push({ key: `${p.home}.${p.sig}.${p.by}.${out.length}`, d: Math.max(...d), w: (t.air && p.home === lines[0].sig ? p.by === 0 ? 6 : p.by % 7 === 0 ? 3 : 1 : 1) * keyed(p.sig) * Math.exp(-p.mid / 5), sig: p.sig, home: p.home, list: mine.map((x, i) => ({ d: d[i], make: () => make(x, i) })) }); };
    at.forEach(p => {
      const hard = (more) => (x) => rxHard(x, Object.assign({}, p, { marks: p.marks / n, more }));
      if (h !== "2") return way(p, x => rxTuneMake(x, h, p), hard(h === "b" ? 0.3 : 0));
      if (bass) {
        // the bass moves as far as the tune does, or an octave more or less, and stays under it
        const low = lines.map(x => Object.assign(rxLineFacts(x.bas, t.ts), { air: x.air })), notes = [...new Map(low.flatMap(x => x.notes).map(q => [q.join("|"), q])).values()], key = KEY_SIGS[p.home].alter, print = KEY_SIGS[p.sig].alter || {};
        const by = [p.by, p.by - 7, p.by + 7].find(b => ((t.air && b === p.by) || Math.max(...notes.map(q => q[0])) + b <= p.low + 1) && notes.every(([s, a]) => { const l = rxStepL(s + b), act = (key[l] || 0) + a; return k.b.has(s + b) && Math.abs(act) < 2 && (act === (print[l] || 0) || (act ? k.sign.has(act) : k.sign.size)); }));
        if (by != null) way(p, x => rxTuneMake(x, "t", p, by), (x, i) => { const one = [hard(0)(x), rxHard(low[i], { used: p.used, sig: p.sig, marks: p.sig === p.home ? low[i].marks : 2 * low[i].marks })]; return Math.max(...one) + 1.4 + 0.45 * Math.min(...one); });
        return;
      }
      [["held", false], ["held", true], ["", true]].forEach(([own, whole]) => {   // broken chords and waltzes stand on the bottom note of the chord
        const u = rxUnder(all, p, k, whole, !own); if (!u) return; let from = 0; const part = lines.map(x => u.slice(from, from += x.ch.length));
        RX_LEFT.forEach(([how, full, more]) => {
          if ((own ? how !== own || full !== whole : how === "held") || (how === "run" && (t.ts === "2/4" || t.ts === "6/8")) || ((how === "run" || (how === "step" && t.ts === "2/4")) && !k.beat.has(6))) return;
          way(p, (x, i) => rxTuneMake(x, "t", p, part[i], how, i === n - 1), hard(more));
        });
      });
    });
    return out;
  }

  /* ---------- which line next ---------- */
  const RX_READ_START = { t: 1.2, b: 0.9, 2: 2.6 };   // how hard the first ones are, for each hand and for both
  function rxReadLog() { const t = rxTeacher(); if (!t.read || !t.read.lv) t.read = { lv: Object.assign({}, RX_READ_START), seen: {}, log: [] }; return t.read; }
  // everything that can be read today, by hand: each with the places it can stand and how hard it is in each
  function rxReadPool(more) {
    const k = rxReadKnown(more), pool = [], keyed = (sig) => sig === "C" ? 1 : 1.5;
    rxTunes().forEach(tn => {
      if ((tn.kind === "x" && !rxCarols()) || !tn.need.every(x => k.beat.has(x))) return;
      const n = tn.bars.flat().filter(q => !q.r && !q.h).length, full = n < 6 ? 0.1 : n < 8 ? 0.5 : 1;   // four long notes are little to read
      ["t", "b"].forEach(h => {
        const at = rxPlaces(tn, h, k); if (!at.length) return;
        const put = (hand, opts) => { if (opts.length) pool.push({ id: tn.id, song: tn.song, h: hand, name: tn.name, by: tn.by, year: tn.year, kind: tn.kind, mode: tn.mode, w: (tn.kind === "x" ? 1.6 : 1) * full, opts }); };
        const opt = (p, more, under) => ({ d: rxHard(tn, Object.assign({ more }, p)), w: keyed(p.sig) * Math.exp(-p.mid / 5), sig: p.sig, home: p.home, make: () => rxTuneMake(tn, h, p, under) });
        put(h, at.map(p => opt(p, h === "b" ? 0.3 : 0)));
        if (h === "t" && tn.ch) put("2", at.flatMap(p => [[false, 1.6], [true, 2.8]].map(([whole, more]) => { const u = rxUnder(tn, p, k, whole); return u && opt(p, more, u); }).filter(Boolean)));
      });
    });
    rxPieceLines().forEach(x => {
      const ks = x.piece.ks || "C"; if (ks !== "C" && !k.keys.has(ks)) return;
      const met = x.h === "2" ? [k.t, k.b] : [k[x.h]];
      if (!x.f.every((f, i) => f.need.every(n => k.beat.has(n)) && f.steps.every(s => met[i].has(s)) && (f.marks === 0 || ((f.flat === 0 || k.sign.has(-1)) && (f.flat === f.marks || k.sign.has(1)))))) return;
      const d = x.f.map((f, i) => rxHard(f, { used: f.used, sig: ks, marks: f.marks / 2, ledger: rxLedgers(x.h === "2" ? "tb"[i] : x.h, f.steps), more: 0.9 * (f.all / f.n - 1) })), hard = x.h === "2" ? Math.max(...d) + 1.4 + 0.45 * Math.min(...d) : d[0] + (x.h === "b" ? 0.3 : 0);
      pool.push({ id: x.id, song: x.song, h: x.h, name: x.name, by: x.by, kind: "c", from: x.from, to: x.to, w: 0.8, opts: [{ d: hard, w: keyed(ks), sig: ks, home: "", make: () => rxPieceMake(x) }] });
    });
    rxCompLines(k).forEach(x => pool.push({ id: x.id, song: x.song, h: "2", name: x.name, by: "", kind: "s", most: x.most, w: x.w / 12, opts: [{ d: x.d, w: 1, sig: x.sig, home: "", make: x.make }] }));
    return pool;
  }
  // whether there is enough to read yet; looked up once for each thing learned
  let rxReadHas = { at: "", n: 0 };
  const rxReadSongs = (pool) => new Set(pool.filter(g => g.h !== "2").map(g => g.song)).size;
  function rxReadReady() { const at = `${rxMemToday()}|${Object.keys(rxM().items).length}`; if (rxReadHas.at !== at) rxReadHas = { at, n: rxReadSongs(rxReadPool()) }; return rxReadHas.n >= 3; }
  function rxReadWith(ids) { return rxReadSongs(rxReadPool(ids)) >= 3; }
  function rxReadSec() { return Math.max(22, Math.min(75, rxReadLog().sec || 38)); }   // what one line takes, reading it and looking at how it went
  // how long ago a line was read: the other hand's turn with the same tune counts too
  const rxReadAgo = (rd, today, id, song) => { const l = [rd.seen[id], rd.seen[song]].filter(x => x != null); return l.length ? today - Math.max(...l) : Infinity; };
  const rxReadFresh = (n) => n === Infinity ? 1 : n < 14 ? 0.002 : n < 45 ? 0.03 : n < 120 ? 0.25 : 0.7;
  const rxReadNear = (aim) => (o) => Math.exp(-Math.pow((o.d - aim) / 0.8, 2)) * o.w;
  function rxReadPick(L) {
    const rd = rxReadLog(), today = rxDayNo(rxMemToday()), both = Math.min(rd.lv.t, rd.lv.b) >= 1.7 && !rxTapping() && L.pool.some(g => g.h === "2"), turn = both ? ["t", "b", "2"] : ["t", "b"];
    for (let j = 0; j < turn.length; j++) {
      const h = turn[(L.i + today + j) % turn.length], near = rxReadNear(rd.lv[h] + 0.25);
      const list = L.pool.filter(g => g.h === h && !L.songs.has(g.song)).map(g => ({ g, new: rxReadAgo(rd, today, `${g.id}|${g.h}`, g.song) > 120, fit: Math.max(...g.opts.map(near)), w: 0 }));
      list.forEach(x => { x.w = x.g.w * rxReadFresh(rxReadAgo(rd, today, `${x.g.id}|${h}`, x.g.song)) * (L.kinds[x.g.kind] ? 0.7 : 1) * x.fit; });
      // the tunes most people know come first; as the ones at your level are used up, the book takes over
      const left = list.filter(x => x.new && x.fit > 0.35).length;
      if (left < 8 && Math.random() * 8 > left) { const c = rxBookPick(L, h, true); if (c) return c[0]; }
      const got = rxDraw(list); if (got) { const o = rxDraw(got.g.opts.map(x => ({ x, w: near(x) }))).x; return { g: got.g, o, h, d: o.d, last: true }; }
    }
    return null;
  }
  /* What comes next when you read for as long as you like: a tune, a stretch of a piano piece or a row of chords, taken to its end four bars at a
     time. The kinds share the time, the hands take turns, and what has been read doesn't come back for months. */
  const RX_BOOK_SHARE = { p: 3, f: 2.6, x: 2.4, g: 2.4, t: 2.2, b: 1.8, c: 2.2, s: 1.2 };
  let rxSongList = null;
  function rxSongBook() {
    if (rxSongList) return rxSongList;
    const by = new Map(); rxTunes().forEach(x => { if (!by.has(x.song)) by.set(x.song, []); by.get(x.song).push(x); });
    rxSongList = [...by.values()].map(l => ({ id: l[0].song, name: l[0].name, by: l[0].by, year: l[0].year, kind: l[0].kind, ts: l[0].ts, mode: l[0].mode, need: [...new Set(l.flatMap(x => x.need))], d: Math.max(...l.map(x => rxHard(x, { marks: x.marks }))), low: 0, chords: l.every(x => x.ch), lines: l }));
    return rxSongList;
  }
  // the lines of one piece that follow on from each other, from each one that is new to you
  function rxPieceRuns(L, h, rd, today) {
    const own = L.pool.filter(g => g.kind === "c" && g.h === h).sort((a, b) => a.song === b.song ? a.from - b.from : a.song < b.song ? -1 : 1), seen = (g) => rxReadAgo(rd, today, `${g.id}|${h}`) <= 120, out = [];
    own.forEach((g, i) => { if (seen(g)) return; const l = [g]; for (let z = own[i + 1]; z && l.length < 4 && z.song === g.song && z.from - l[l.length - 1].to <= 4 && !seen(z); z = own[i + l.length]) l.push(z); out.push(l); });
    return out;
  }
  function rxReadTurns(L, rd) {
    const own = state.readHands || "", two = !rxTapping() && L.pool.some(g => g.h === "2"), lv = Math.min(rd.lv.t, rd.lv.b);
    return own === "2" && !two ? ["t", "b"] : own ? [own] : !two || lv < 1.7 ? ["t", "b"] : lv < 3.2 ? ["t", "b", "2"] : ["t", "2", "b", "2"];
  }
  function rxBookPick(L, hand, one) {
    const rd = rxReadLog(), k = L.known || (L.known = rxReadKnown()), today = rxDayNo(rxMemToday()), turn = hand ? [hand] : rxReadTurns(L, rd), all = rxBook().concat(one ? [] : rxSongBook()), carols = rxCarols();
    // first what is new and near your level, then further from it, for the hand whose turn it is and then for the others; only then what was read
    // longest ago. It never runs out
    for (const steps of [[[0.6, 0], [1.4, 0], [3, 0]], [[1.4, 1], [9, 1]], [[9, 2]]]) for (let j = 0; j < turn.length; j++) {
      const h = turn[(L.tunes + j) % turn.length], aim = rd.lv[h] + 0.25, near = rxReadNear(aim), by = {};
      const add = (kind, x) => { (by[kind] = by[kind] || []).push(x); };
      for (const [wide, old] of steps) {
        Object.keys(by).forEach(x => delete by[x]);
        all.forEach(t => {
          if ((t.kind === "x" && !carols) || L.songs.has(t.id) || (h === "2" && !t.chords && !t.low)) return;
          const least = h === "2" ? t.low ? 2.2 : 1.6 : h === "b" ? 0.3 : 0, most = h === "2" ? t.low ? 4 : 3.9 : least + 0.6;
          if (t.slow && wide < 1 && aim > 2 && k.beat.has(6)) return;   // once eighths have been met, tunes come as they are written while there are enough
          if (t.d + least > aim + wide || t.d + most < aim - wide || !t.need.every(x => k.beat.has(x))) return;
          const ago = rd.seen[t.id] == null ? Infinity : today - rd.seen[t.id]; if (old ? ago < 4 - 2 * old : ago <= 120) return;
          // a line of a song that a lesson has had is left out
          if (t.lines && !old) { const left = t.lines.filter(x => !["t", "b", "2"].some(q => rxReadAgo(rd, today, `${x.id}|${q}`) <= 120)); if (!left.length) return; if (left.length < t.lines.length) t = Object.assign({}, t, { lines: left, chords: left.every(x => x.ch) }); if (h === "2" && !t.chords) return; }
          add(t.kind, { t, ago });
        });
        if (!one) {
          rxPieceRuns(L, h, rd, today).forEach(l => { if (!L.songs.has(l[0].id) && Math.abs(l[0].opts[0].d - aim) < wide + 0.6) add("c", { run: l, ago: 0 }); });
          if (h === "2") L.pool.forEach(g => { if (g.kind === "s" && !L.songs.has(g.id) && (old || rxReadAgo(rd, today, `${g.id}|2`) > 120) && Math.abs(g.opts[0].d - aim) < wide) add("s", { run: [g], ago: 0 }); });
        }
        for (let kinds = Object.keys(by).map(x => ({ x, w: (RX_BOOK_SHARE[x] || 1) * (L.kinds[x] ? 0.35 : 1) })); kinds.length;) {
          const kind = rxDraw(kinds).x; kinds = kinds.filter(q => q.x !== kind);
          let l = by[kind]; if (old) l = l.sort((a, b) => b.ago - a.ago).slice(0, 40);
          const some = []; while (l.length && some.length < 16) some.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]);
          const ways = some.flatMap(({ t, run }) => run ? rxRunWays(run, near) : rxBookWays(t, h, k).map(o => ({ t, o, w: near(o) }))).filter(x => x.w > (wide > 1 ? 1e-9 : 0.05)), got = rxDraw(ways); if (!got) continue;
          const { t, o } = got, g = t.g || { id: t.id, song: t.id, h, name: t.name, by: t.by, year: t.year, kind: t.kind, mode: t.mode };
          const list = o.list.map((x, i) => ({ g: x.g || g, o: { sig: x.sig || o.sig, home: o.home, make: x.make }, h, d: x.d, part: i, last: i === o.list.length - 1, tune: t.id }));
          return one ? [Object.assign(list[0], { last: true })] : list;
        }
      }
    }
    return null;
  }
  // a stretch of a piece stops before a line that is much harder than the first
  function rxRunWays(run, near) {
    const first = run[0].opts[0], n = run.findIndex((g, i) => i && g.opts[0].d > first.d + 0.9), l = run.slice(0, n < 0 ? run.length : n);
    return run[0].opts.map(o => ({ t: { id: run[0].id, g: run[0] }, o: { d: o.d, sig: o.sig, home: o.home, list: l.length > 1 ? l.map(g => ({ d: g.opts[0].d, make: g.opts[0].make, sig: g.opts[0].sig, g })) : [{ d: o.d, make: o.make, sig: o.sig, g: run[0] }] }, w: near(o) * run[0].w }));
  }

  /* ---------- songs ----------
     What a lesson ends with, and what reading on is made of: a song people know, by its name, from its first note to its last, four bars at a time. Until January 1,
     2027 it was four bars of one tune and then four of another, most of them folk songs nobody has heard of, and a tune had to wait until its rhythm had been
     met, which left little but nursery rhymes. But how a song goes you know by ear, and your hand follows; so a song asks only for its notes, and what its rhythm
     adds to how hard it is counts for a third. A sharp or a flat is printed where it is needed and makes the song harder too, whether it has been taught yet or not. They are the whole songs in songs-data.js and the piano pieces, each moved to where you know all of its notes:
     the tune in the right hand or in the left, or both hands as the piece has them. A song that isn't over at the end of a lesson goes on in the next. */
  let rxAirList = null;
  function rxAirPiece(id) {
    const p = RX_PDMX[id], m = rxMeterOf(p), whole = p.bars.map(rxLined), sings = whole.map(b => b.t.some(e => !e.r && !e.h && e.c != null)), all = whole.slice(sings.indexOf(true), sings.lastIndexOf(true) + 1), ks = p.ks || "C", key = (KEY_SIGS[ks] || KEY_SIGS.C).alter || {}, up = rxBarLen(all[0]) < m.len - 1e-6 ? 1 : 0, per = m.len >= 6 ? 2 : m.len >= 3 ? 4 : 8, [, name, by] = /^(.*?)(?: \((.*)\))?$/.exec(p.name);
    if (!RX_TS_LEN[m.ts] || Math.abs(RX_TS_LEN[m.ts] - m.len) > 1e-6) return null;
    const voice = (h, clef) => { let last = null; return all.map(b => b[h].map(e => {
      const o = { q: (RX_DUR_BEATS[e.d] || 1) * (e.tup ? e.tup[1] / e.tup[0] : 1), d: e.d }; if (e.tup) o.tup = e.tup;
      if (e.h && last) return Object.assign(o, { h: 1 }, last);
      const ns = e.r || e.c == null ? [] : b.cols[e.c].notes.filter(x => x[0] === clef); if (!ns.length) return Object.assign(o, { r: 1 });
      const x = h === "t" ? ns[ns.length - 1] : ns[0], s = rxStepOf(x[1], x[2]); last = { s, a: x[4] - rxStepM(s) - (key[x[1]] || 0) }; return Object.assign(o, { h: 0 }, last);
    })); };
    const top = voice("t", "treble"), low = voice("b", "bass"), lines = [], begun = (v) => v.map((b, i) => i ? b : b.map((e, j) => e.h && b.slice(0, j + 1).every(z => z.h || z.r) ? { q: e.q, d: e.d, tup: e.tup, r: 1 } : e));
    if ([...top, ...low].flat().some(e => !e.r && Math.abs(e.a) > 2)) return null;
    for (let i = 0; i < all.length;) { let j = i + per + (i ? 0 : up); if (all.length - j < per / 2) j = all.length; const bars = begun(top.slice(i, j)), bas = begun(low.slice(i, j)), f = rxLineFacts(bars, m.ts); if (f.n >= 3) lines.push(Object.assign({ id: `${id}.${i}`, song: id, name: /^Korobeiniki/.test(name) ? "The Tetris tune" : name.replace(/, (beginner arrangement|the tune|the hymn|the big tune|the gallop)$/, "").replace(/^Bridal Chorus, “(.*)”$/, "$1"), by: /^the /.test(by || "") ? "@Korobeiniki" : by || "", year: 0, kind: "c", sig: ks, mode: "", ts: m.ts, beats: p.beats, six: !!p.six, bars, bas, ch: null, air: 1 }, f)); i = j; }
    const sung = lines.flatMap(l => l.bars.flat()), sum = (l) => l.reduce((a, e) => a + e.q, 0);
    return lines.length > 1 ? { lines, low: 1, chords: false, split: sum(sung.filter(e => e.r)) > 0.22 * sum(sung) } : null;   // split: the tune goes from hand to hand, so it takes both
  }
  function rxAirs() {
    if (rxAirList) return rxAirList;
    const by = new Map(); rxTunes().forEach(x => { if (!x.whole) return; if (!by.has(x.song)) by.set(x.song, []); by.get(x.song).push(Object.assign({}, x, { air: 1 })); });
    rxAirList = [...by.values()].map(l => ({ lines: l, low: 0, chords: l.every(x => x.ch) })).concat(RX_PDMX_IDS.map(rxAirPiece).filter(Boolean)).map(t => {
      const x = t.lines[0], names = [x.name]; return Object.assign(t, { id: x.song, name: x.name, by: x.by, year: x.year, kind: x.kind, mode: x.mode, ts: x.ts, air: 1 });
    });
    const said = new Set(); rxAirList = rxAirList.reverse().filter(t => !said.has(t.name) && said.add(t.name));   // a piece rather than the tune alone, where there are both
    return rxAirList;
  }
  const rxAirLines = (t, h, o) => { const g = { id: t.id, song: t.id, h, name: t.name, by: t.by, year: t.year, kind: t.kind, mode: t.mode }; return o.list.map((x, i, l) => ({ g, o: { sig: o.sig, home: "", make: x.make }, h, d: x.d, part: i, of: l.length, last: i === l.length - 1, tune: t.id, air: o.key })); };
  const RX_AIR_SHARE = { c: 3, p: 2, f: 1.6, x: 1.6 };
  // the ones nearly everybody can hum come up most, and the ones mainly pianists know least
  const RX_AIR_KNOWN = new RegExp("^(Für Elise|Ode to Joy|Pachelbel’s Canon|The Tetris tune|Bella Ciao|Amazing Grace|Greensleeves|Auld Lang Syne|Swan Lake|In the Hall|Danny Boy|Habanera|Toreador|Here Comes the Bride|The Blue Danube|Moonlight|Spring|Nocturne|Clair de lune|Hungarian Dance|Rondo alla Turca|Hava Nagila|Kalinka|Ave Maria|La donna|Dance of the Sugar|Lullaby|Scarborough|Funeral March|William Tell|Carol of the Bells|Take Me Out|Happy Birthday|When the Saints|Are You Lonesome|Oh! Susanna|It Had to Be You|Sweet Georgia|Drunken Sailor|La cumparsita|’O sole|Battle Hymn|America the|The Stars and|Santa Lucia|Home on the|She’ll Be Coming|Daisy Bell|El cóndor|For He’s a|Aura Lee|Chicago|Swing Low|La Marseillaise|Pomp and|Radetzky|Morning Mood|Dream a Little|I Got Rhythm|Georgia on|All of Me|As Time Goes)");
  const RX_AIR_RARE = /^(Old French Song|Musette|Minuet in G minor|Soldier’s March|The Wild Rider|Papageno|Hornpipe|Gnossienne|Sonata K\. 331|Sarabande|Somebody Loves|Manhattan|Waltz in A|Bourrée|Swanee|Simple Gifts|I’m Sitting|Look for the)/, rxAirFame = (t) => RX_AIR_KNOWN.test(t.name) ? 3 : RX_AIR_RARE.test(t.name) ? 0.4 : 1;
  function rxAirPick(L) {
    const rd = rxReadLog(), known = L.known || (L.known = rxReadKnown()), k = Object.assign({}, known, { sign: new Set([1, -1]) }, state.rhythmOn ? {} : { beat: new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) }), today = rxDayNo(rxMemToday()), turn = rxReadTurns(L, rd), carols = rxCarols() && new Date().getMonth() === 11;
    const fits = (t) => !state.rhythmOn || t.lines.every(x => x.need.every(b => k.beat.has(b)));
    // the one that was begun goes on where it was
    const on = rd.song; rd.song = null;
    if (on && turn.includes(on.h)) { const t = rxAirs().find(x => x.id === on.id), ways = t && fits(t) ? rxBookWays(t, on.h, k) : [], o = ways.find(x => x.key === on.key) || ways.sort((a, b) => a.d - b.d)[0]; if (o && on.at < o.list.length) { rd.song = on; return rxAirLines(t, on.h, o).slice(on.at); } }
    for (const [over, rest] of [[0.9, 40], [1.8, 20], [3.2, 20], [1.8, 3], [3.2, 1], [99, 1]]) for (let j = 0; j < turn.length; j++) {
      const h = turn[(L.tunes + j) % turn.length], aim = rd.lv[h] + 0.25, by = {};
      rxAirs().forEach(t => { if ((t.kind === "x" && !carols) || L.songs.has(t.id) || (h === "2" ? !t.chords && !t.low : t.split) || !fits(t) || (rd.seen[t.id] != null && today - rd.seen[t.id] < rest)) return; (by[t.kind] = by[t.kind] || []).push(t); });
      for (let kinds = Object.keys(by).map(x => ({ x, w: (RX_AIR_SHARE[x] || 1) * (L.kinds[x] ? 0.5 : 1) })); kinds.length;) {
        const kind = rxDraw(kinds).x, l = by[kind]; kinds = kinds.filter(q => q.x !== kind);
        for (const some = []; l.length; some.length = 0) {
          while (l.length && some.length < 16) some.push(l.splice(l.indexOf(rxDraw(l.map(t => ({ t, w: rxAirFame(t) }))).t), 1)[0]);
          // near your level. An easier one is fine too, since it is a song; a much harder one only when nothing else is left
          const ways = some.flatMap(t => rxBookWays(t, h, k).map(o => ({ t, o, w: rxAirFame(t) * o.w * Math.exp(-Math.pow((o.d - aim) / (o.d < aim ? 2 : 0.9), 2)) + 1e-6 }))).filter(x => x.o.d <= aim + over), got = rxDraw(ways);
          if (got) return rxAirLines(got.t, h, got.o);
        }
      }
    }
    return null;
  }

  /* ---------- one line after another ---------- */
  let rxRead = null;
  function rxReadStart(opts) {
    const from = opts.from || {};   // where a lesson left partway had got to
    rxRead = { lesson: !!opts.lesson, n: opts.n || 0, i: from.i || 0, songs: new Set(from.songs || []), kinds: {}, done: from.done || [], miss: from.miss || {}, keep: opts.from || null, onClose: opts.onClose, pool: rxReadPool(), t0: performance.now(), queue: [], held: null, was: null, tunes: (rxReadLog().turn || 0), sec: 0, lines: 0, notes: 0, ok: 0, since: 0 };
    rxReadNext();
  }
  /* The next line: the one that was waiting while an earlier one was played again, the rest of the tune, or something new. */
  function rxReadNext() {
    const L = rxRead; if (!L) return;
    let c = L.held; L.held = null;
    if (!c && L.queue.length && (!L.n || L.i < L.n || L.queue[0].shown)) c = L.queue.shift();
    if (!c && (!L.n || L.i < L.n)) {
      let l = rxAirPick(L); if (!l && L.songs.size) { L.songs.clear(); l = rxAirPick(L); }
      if (l) {
        // a lesson ends with the song when only a line or two of it would be left
        const left = L.n - L.i; if (L.n && l.length > left && l.length <= left + 2) { L.n += l.length - left; if (L.keep) L.keep.n = L.n; }
        c = l.shift(); c.again = c.part > 0; L.queue = l; L.tunes++; rxReadLog().turn = L.tunes % 12; L.kinds = {};
      }
    }
    if (!c && L.n && L.i < L.n) { c = rxReadPick(L); if (!c && L.songs.size) { L.songs.clear(); c = rxReadPick(L); } }
    else if (!c && !L.n) { let l = rxBookPick(L); if (!l && L.songs.size) { L.songs.clear(); l = rxBookPick(L); } if (l) { c = l.shift(); L.queue = l; L.tunes++; rxReadLog().turn = L.tunes % 12; L.kinds = {}; } }
    if (!c) { rxCloseTake(); return; }
    if (!c.shown) { c.shown = true; L.i++; L.songs.add(c.tune || c.g.song); if (L.songs.size > 400) L.songs.clear(); L.kinds[c.g.kind] = 1; }
    L.cur = c; L.at = performance.now(); if (!c.piece) { c.piece = c.o.make(); c.piece.more = !c.last; }
    BEGINNER_PIECES.rx_line = c.piece;
    if (rxTake && rxTake.line) { Object.assign(rxTake, { line: c, lesson: L.lesson }); rxShowTake(); return; }
    rxOpenTake({ pieceId: "rx_line", from: 0, bars: 99, lesson: L.lesson, line: c, onClose: () => { const l = rxRead; rxRead = null; if (l && l.onClose) l.onClose(l); } });
  }
  // another tune in place of this one
  function rxReadSwap() {
    const L = rxRead; if (!L || !rxTake || !rxTake.line || rxTake.over) return;
    if (rxTake.rec) rxStopTake(true);
    if (L.cur && !L.cur.marked) L.i--;
    rxReadLog().song = null; L.queue = []; L.held = null; rxReadNext();
  }
  const RX_READ_HAND = { t: "Right hand", b: "Left hand", 2: "Both hands" };
  // which hand and which key
  function rxReadWhat(c) { return c.air ? c.g.name : RX_READ_HAND[c.h] + (c.o.home && c.o.home === c.o.sig && c.o.sig !== "C" ? c.g.mode === "m" ? `, in ${RX_REL_MINOR[c.o.sig]} minor` : c.g.mode ? "" : `, in ${rxNice(c.o.sig)}` : ""); }
  const rxReadWhere = (c) => `${RX_READ_HAND[c.h]}, line ${c.part + 1} of ${c.of}${c.again ? ", continued" : ""}`;   // of a song
  const rxReadOut = (L) => !!L.n && L.i >= L.n && !(L.queue[0] && L.queue[0].shown) && !L.held;   // that was the last line of a lesson
  const rxSome = (n, w) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`;
  // what to do, in words: only for the first line. After that it is the same every time
  function rxReadHint() { const L = rxRead; return !L || L.lines || (L.cur && L.cur.marked) ? "" : rxTapping() ? "Tap it on the keys, straight through." : "Take your time. Each note turns green or red as you play it."; }
  // what it was, once it has been played to its end
  function rxReadName(c) {
    const g = c.g, by = g.by && g.by[0] === "@" ? g.by.slice(1) : "", who = !by && g.by || "", year = g.year && (g.kind === "p" || g.by) ? String(g.year) : "";
    if (g.kind === "s") return `${g.name}: ${g.most ? "the four chords pop songs use most" : "four chords, the way songs play them"}`;
    const long = by || [who, year].filter(Boolean).join(", "), from = long.length + g.name.length > 50 ? long.split(",")[0] : long; return from ? `“${g.name},” ${from}` : `“${g.name}”`;
  }
  // what a lesson's reading was, by name: the ones that went best, and how many others
  function rxReadSum(l) {
    const songs = [...new Set(l.map(x => x.name))]; if (l.length && l.every(x => x.air) && songs.length < 5) return `You played ${rxAndList(songs.map((x, i) => `“${x}${i === songs.length - 1 ? "." : songs.length > 2 ? "," : ""}”`)).replace(/,” and /, ",” and ").replace(/”, /g, "” ")}`;
    const named = l.filter(x => x.name).sort((a, b) => b.ok / b.n - a.ok / a.n), show = named.slice(0, named.length === 4 && l.length === 4 ? 4 : 3).map(x => ({ hit: [x.name] })), more = l.length - show.length;
    if (!show.length) return `You read ${more === 1 ? "a row of chords" : `${more} rows of chords`}.`;
    const say = rxHitSay(show, 4); return `You read ${more ? `${rxHitSay([...show, { hit: [""] }], show.length).replace(/ and 1 more$/, "")} and ${more} more line${more === 1 ? "" : "s"}.` : say.replace(/”$/, ".”")}`;
  }
  const rxAndList = (l) => l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l[0] || "";
  // a wrong key is named as the key signature would, unless the other name is the neighbour of what was asked: B♭ for C, not A♯
  function rxWrongName(m, asked, flats) {
    const name = (f) => rxNice(formatMidiNoteName(m, f).replace(/-?\d+$/, "")), steps = (a) => { const d = rxMod(LETTERS.indexOf(a[0]) - LETTERS.indexOf(asked[0]), 7); return Math.min(d, 7 - d); }, a = name(flats), b = name(!flats);
    return steps(a) > 1 && steps(b) < steps(a) ? b : a;
  }
  // how it went, in a sentence or two; the notes on the page show the rest in colour
  function rxReadSay(result) {
    const p = rxTake.piece, ev = rxTake.events, flats = (KEY_SIGS[p.ks] || KEY_SIGS.C).type === "flat", bpm = Math.round(result.bpm / (p.six ? 1.5 : 1)), nice = (m, asked) => rxWrongName(m, asked, flats);
    let last = result.res.length - 1; while (last > 0 && !result.res[last].found) last--;
    const timed = !!state.rhythmOn, short = result.res.length - 1 - last >= 2, stops = timed ? result.res.slice(0, last + 1).filter(r => r.pause).length : 0, at = (r) => `bar ${Math.max(1, r.bar - (p.up ? 1 : 0))}`;
    const wrong = [], lost = [], far = [];   // far: the right letter in another octave
    result.res.slice(0, last + 1).forEach((r, i) => r.notes.forEach((n, j) => { if (n.ok) return; const name = ev[i].notes[j].name; if (n.wrong != null && rxMod(n.wrong - n.midi, 12) === 0) far.push([`${name} in ${at(r)}`, n.wrong > n.midi ? "high" : "low"]); else if (n.wrong != null && !/n/.test(name)) wrong.push(`${nice(n.wrong, name)} for ${name} in ${at(r)}`); else lost.push([at(r), name, n.hand]); }));
    const say = `${result.right === result.total ? `All ${result.total}` : `${result.right} of ${result.total}`} notes${timed && last >= 3 ? `, ${bpm} beats a minute` : ""}`;
    const more = []; if (short) more.push(`You got as far as ${at(result.res[last])}.`);
    if (wrong.length) more.push(`You played ${rxAndList([...new Set(wrong)].slice(0, 3))}.`);
    if (far.length) more.push(`You played ${far.length > 2 ? `${far.length} notes` : rxAndList(far.map(x => x[0]))} an octave too ${far[0][1]}.`);
    if (lost.length) {   // by the bar: “C and E in bar 1”; the same note in both hands is “either C”
      const bars = [...new Set(lost.map(l => l[0]))].map(b => { const own = lost.filter(l => l[0] === b); return `${rxAndList([...new Set(own.map(l => l[1]))].map(x => new Set(own.filter(l => l[1] === x).map(l => l[2])).size > 1 ? `either ${x}` : x))} in ${b}`; });
      more.push(`${result.sure ? "You left out" : "Reflex didn’t hear"} ${lost.length > 4 ? `${lost.length} of them, marked in red` : rxAndList(bars)}.`);
    }
    if (stops) more.push(`You stopped ${rxTimes(stops)}.${stops > 1 ? " Slower is fine if it keeps going." : ""}`);
    const amber = timed && result.res.some(r => r.found && (r.pause || r.timingOff)), gray = result.res.some(r => r.notes.some(n => n.unsure)), red = result.res.slice(0, last + 1).some(r => r.notes.some(n => !n.ok));
    const k = (c, t) => `<span class="rx-k"><span style="color:var(--${c})">■</span> ${t}</span>`, key = (amber || gray) && rxReadLog().log.length < 30 ? [amber && k("hm", "late, early or after a stop"), gray && k("wait", "hidden by another note")].filter(Boolean).join(" ") : "";
    return { say, more: more.concat(key || []).join(" "), all: result.right === result.total && !more.length, look: more.length > 0 };
  }
  /* What a line changes. Only the first time through counts. It moves how hard the next one is, and it is kept, so that Stats can say how
     well you read. A slip in the middle of a line is mostly the hand or the hurry, so a note is taken for forgotten only when it was missed at
     least twice in one lesson's reading and at least half the times it came. Then it is asked alone again tomorrow. Nothing past the place where
     you stopped is counted as missed. */
  function rxReadLost(L) {
    const m = rxM(), l = Object.keys(L.miss).filter(id => { const [n, of] = L.miss[id]; return m.items[id] && n >= 2 && n >= of / 2; });
    l.forEach(id => rxAskSoon(m.items[id])); return l;
  }
  function rxReadMark(result) {
    const L = rxRead, c = L && L.cur; if (!c || c.marked) return; c.marked = true;
    const rd = rxReadLog(), today = rxMemToday(), lv = rd.lv, stops = state.rhythmOn ? result.res.filter(r => r.pause).length : 0, got = result.right / Math.max(1, result.total), was = lv[c.h], own = rd.log.filter(x => x.h === c.h);
    /* The level settles where about 93 notes in 100 are right: hard enough to be reading, easy enough to keep going. A line read without a slip
       moves it up, more so when several in a row were, so that it finds you quickly; an easy line of a tune says little, and a line above
       your level that went badly counts for less. */
    let run = got === 1 && !stops ? 1 : 0; for (let i = own.length - 1; run && i >= 0 && own[i].ok === own[i].n && !own[i].stops; i--) run++;
    const off = got - 0.03 * Math.max(0, stops - 1) - 0.93, up = c.d > was - 0.4 ? (run ? 0.5 * Math.max(0, c.d - was) : 0) + 2.5 * off * (1 + 0.5 * Math.min(4, Math.max(0, run - 1))) : 0.03;
    lv[c.h] = Math.round(100 * Math.max(0.8, Math.min(10, was + (off >= 0 ? up : Math.max(-0.5, 2.5 * off) * (c.d > was + 0.5 ? 0.6 : 1))))) / 100;
    if (c.air) rd.song = got < 0.5 || c.part + 1 >= c.of ? null : { id: c.tune, h: c.h, key: c.air, at: c.part + 1, d: today };   // where the song goes on
    rd.seen[c.air || (c.tune && c.g.kind !== "c" && c.g.kind !== "s") ? c.tune : `${c.g.id}|${c.h}`] = rxDayNo(today);
    if (rd.log.length % 100 === 0) Object.keys(rd.seen).forEach(k => { if (rxDayNo(today) - rd.seen[k] > 300) delete rd.seen[k]; });
    if (got < (c.air ? 0.5 : 0.7)) { L.queue = []; c.last = true; }   // a tune that is too hard isn't read any further
    // what lies past the place where you stopped is not counted as missed
    let end = result.res.length - 1; while (end > 0 && !result.res[end].found) end--;
    const of = result.res.slice(0, end + 1).reduce((a, r) => a + r.notes.length, 0);
    // how long you have read, by the day: seconds, lines, notes, how many of them right, and how hard the lines were, added up; from the line coming up to its end, with a pause before it counted up to half a minute
    const long = Math.min(30, Math.max(0, (performance.now() - L.at) / 1000 - 60 / result.bpm * rxTake.beats)) + Math.min(120, 60 / result.bpm * rxTake.beats), days = rd.days = rd.days || {}, day = days[today] = days[today] || [0, 0, 0, 0, 0];
    [long, 1, of, result.right, c.d].forEach((x, i) => { day[i] = Math.round((day[i] + x) * 10) / 10; }); L.sec += long; L.since += long; L.lines++; L.notes += of; L.ok += result.right;
    rd.log.push({ d: today, id: c.g.id, h: c.h, n: of, ok: result.right, bpm: Math.round(result.bpm), lv: Math.round(10 * c.d) / 10, stops }); if (rd.log.length > 240) rd.log = rd.log.slice(-240);
    L.done.push({ air: c.air ? 1 : 0, name: c.g.kind === "s" ? "" : c.g.name, n: of, ok: result.right });
    {
      const m = rxM(), ks = (KEY_SIGS[rxTake.piece.ks] || KEY_SIGS.C).alter; let last = result.res.length - 1; while (last > 0 && !result.res[last].found) last--;
      result.res.slice(0, last + 1).forEach((r, i) => r.notes.forEach((n, j) => {
        if (n.unsure || n.masked) return;
        const e = rxTake.events[i].notes[j], p = rxPosForKey(`${e.hand === "t" ? "treble" : "bass"}:${e.at}`); if (!p) return;
        const up = n.midi - p.naturalMidi, id = up && (ks[p.letter] || 0) === up && m.items["ksr:" + rxTake.piece.ks] ? "ksr:" + rxTake.piece.ks : up && m.items[`acc:${p.id}:${up > 0 ? "#" : "b"}`] ? `acc:${p.id}:${up > 0 ? "#" : "b"}` : up && c.air ? "" : "note:" + p.id, st = m.items[id]; if (!st) return;   // a sharp that hasn't been taught says nothing about its note
        const x = L.miss[id] = L.miss[id] || [0, 0]; x[1]++; if (!n.ok) x[0]++;   // missed, out of how many times it came
      }));
    }
    saveState();
    if (L.keep) { Object.assign(L.keep, { i: L.i, songs: [...L.songs] }); rxLessonKeep(); }
  }
  // from the line coming up to the next one: how long to set aside for each
  function rxReadTimed() { const L = rxRead, rd = rxReadLog(); if (!L || !L.at || !L.cur || !L.cur.marked) return; const sec = Math.min(120, (performance.now() - L.at) / 1000); rd.sec = Math.round(rd.sec ? 0.7 * rd.sec + 0.3 * sec : sec); }

  /* The line as it is written, played by Reflex: at the speed you took it, or a middling one */
  function rxLineSteps(piece, bpm) {
    const beat = 60 / bpm, out = []; let at0 = 0;
    piece.bars.map(rxLined).forEach(b => {
      ["t", "b"].forEach(h => {
        let at = at0; const clef = h === "t" ? "treble" : "bass";
        b[h].forEach(e => {
          const q = (RX_DUR_BEATS[e.d] || 1) * (e.tup ? e.tup[1] / e.tup[0] : 1);
          if (e.h) { const l = out.filter(x => x.h === h).pop(); if (l) l.q += q; }
          else if (!e.r && e.c != null) { const midis = b.cols[e.c].notes.filter(n => n[0] === clef).map(n => n[4]); if (midis.length) out.push({ h, midis, b: at, q }); }
          at += q;
        });
      });
      at0 += rxBarLen(b);
    });
    return out.map(x => ({ midis: x.midis, at: x.b * beat, hold: Math.max(0.12, x.q * beat * 0.94), vel: x.h === "t" ? 0.72 : 0.56 }));
  }
  /* ---------- the page ----------
     The last step looks like the ones before it: the same bar at the top, the words and three buttons where they were, and two rows of music, always in
     the same two places and nearly always at the same size. Your hands are on the keys, so there is nothing to press. A line is over with its last note:
     its notes take their colours, it says how it went, and then the next one stands where it stood, waiting for your first note for as long as you like. */
  function rxReadPage(on) { rxEl("readPage").hidden = !on; document.body.classList.toggle("is-reading", on); }
  function rxReadSaid(say, more, tone) {
    const el = rxEl("rdSay"); el.textContent = say || ""; el.className = tone ? "say" : "say is-quiet"; rxEl("rdMore").innerHTML = more || "";
    rxEl("rdPanel").className = `panel${tone === "hit" ? " state-hit" : ""}`; rxFit(el);
  }
  // the line you are at in a lesson, and otherwise how much you have read
  function rxReadBar() {
    const L = rxRead, el = rxEl("stProg"); if (!L) return;
    if (L.lesson) { rxLessonBar(); return; }
    const min = Math.round(L.sec / 60); el.dataset.sig = "read"; el.classList.remove("is-new"); el.innerHTML = `<p><b>Read</b> ${[L.lines ? rxSome(L.lines, "line") : "", min ? rxSome(min, "minute") : ""].filter(Boolean).join(", ")}</p>`;
  }
  function rxShowLine() {
    const c = rxTake.line, ev = rxTakeEvents(rxTake.pieceId, 0, 99); if (!ev || !ev.events.length) { rxCloseTake(); return; }
    rxTakeOn = true; markGuidedActivity(); rxReadStay();   // whatever is played from here on belongs to this page
    Object.assign(rxTake, ev, { result: null, rec: null, over: false }); rxReadPage(true); rxReadBar();
    const keyed = rxByKeys() && !rxMicTrying; rxEl("rdKeys").classList.toggle("hidden", !(keyed && rxTapping()));
    const title = rxEl("rdTitle"); title.textContent = rxReadWhat(c); rxFit(title); rxEl("rdCue").textContent = c.marked ? "Once more" : c.air ? rxReadWhere(c) : ""; rxReadSaid("");
    rxTakeKeysDraw(); const set = rxDrawTakeBars(null), p = c.piece, up = p.up ? 1 : 0, n = up + Math.ceil((p.bars.length - up) / 2);
    // more than the page can hold at a size worth reading comes in two halves, and an upbeat stays with the bar it leads to
    if (set && set.size < Math.min(1.1, 1.1 * rxEl("rdMusic").clientWidth / 390) && p.bars.length > 1 + up && !c.marked) {
      rxRead.queue.unshift(Object.assign({}, c, { piece: Object.assign({}, p, { bars: p.bars.slice(n), up: false }) }));
      c.last = false; BEGINNER_PIECES.rx_line = c.piece = Object.assign({}, p, { bars: p.bars.slice(0, n), more: true }); rxShowLine(); return;
    }
    if (keyed || micActive) { rxStartTake(); return; }
    // the microphone is still starting. If it is refused, the keys come up instead
    const t = rxTake, look = () => { if (rxTake !== t || t.rec || t.over) return; if (micActive) rxStartTake(); else if (rxMicTrying) setTimeout(look, 120); else rxShowTake(); };
    rxReadSaid("Starting the microphone"); look();
  }
  // result says how the line went, and rec is what was recorded
  function rxReadOver(result, rec) {
    const L = rxRead, own = rxTake; if (!L || !own) return;
    if (!result || result.error) { rxStartTake((result && result.error) || "Reflex could not check this one. Play it once more."); return; }
    const go = (stray) => { if (rxTake !== own || own.rec || rxRead !== L) return; if (stray) rxStartTake(stray); else rxReadDone(result); };
    if (rec) rxReadStray(result, rec).then(go); else go("");
  }
  function rxReadDone(result) {
    const L = rxRead, own = rxTake, c = L.cur; own.over = true; own.result = window.__rxLastTake = result;
    const { say, more, all, look } = rxReadSay(result); rxReadMark(result); rxDrawTakeBars(result); rxReadBar(); L.was = { c, piece: own.piece, events: own.events };
    if (c.last) { const cue = rxEl("rdCue"); cue.textContent = rxReadName(c); rxFit(cue); }   // its name, now that it has been played
    const rest = L.since >= 45 * 60; if (rest) L.since = 0;
    rxReadSaid(say, rest ? `That’s ${rxSome(Math.round(L.sec / 60), "minute")} of reading. Rest your hands for a few. The next line will wait.` : more, all ? "hit" : "part");
    rxReadWait(look || rest ? 6 : 1.8);
  }
  /* Not every sound is a try at the line. When next to nothing of it was heard, that may have been talk, or the line before played once more, which
     is a good thing to do; so the line stays and waits. The second time that as much was played as it has notes, it counts. */
  async function rxReadStray(result, rec) {
    const L = rxRead, c = L.cur, got = result.right / Math.max(1, result.total); if (!rec || got >= 0.34 || result.right >= 7) return "";
    if (L.was && !c.marked) { const r = rec.keys ? RXL.keys(rec.keys, 0, L.was.events, 1) : await rxlAsk(rec.x, rec.sr, L.was.events, rec.rec); if (r && !r.error && r.right >= Math.max(3, result.right + 2)) return "That was the line before. This one is waiting."; }
    if (rec.n >= 0.6 * rxTake.events.length && (c.tries = (c.tries || 0) + 1) > 1) return "";
    return rec.keys && rxTapping() ? "That wasn’t much of this line. Tap it again." : "That didn’t sound like this line. Play it again.";
  }
  // on to the next one, or out when that was the last
  function rxReadOn() { rxReadTimed(); rxReadNext(); }
  /* It goes on by itself: soon when the line went well, later when there is something to look at. If you play in the meantime, going over the place
     that slipped, it waits until you have finished. */
  let rxReadTick = null, rxReadLeft = 0;
  function rxReadStay() { clearInterval(rxReadTick); rxReadTick = null; }
  function rxReadPlayed() { if (rxReadTick) rxReadLeft = Math.max(rxReadLeft, 2.2); }
  function rxReadWait(sec) {
    rxReadStay(); rxReadLeft = sec; let last = performance.now(); const own = rxTake;
    // someone is playing when it is well above how quiet the room was a moment ago, so a fan or a street outside doesn't hold it up
    const hush = own && own.hush != null ? own.hush : -45, level = () => micActive && rxmLastDebug ? 20 * Math.log10((rxmLastDebug.rms || 0) + 1e-9) : -120; let low = !own || !!own.rec;
    rxReadTick = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000; last = now; if (document.hidden) return;
      if (rxTake !== own || !own || !own.over) { rxReadStay(); return; }
      if (level() > hush) { if (low) rxReadPlayed(); } else low = true;   // the last note dying away isn't more playing
      rxReadLeft -= dt; if (rxReadLeft <= 0) { rxReadStay(); rxReadOn(); }
    }, 100);
  }
  /* The three buttons. “Again” is this line from the top, or the one before while a new one is waiting. “Listen” plays the line on the page. “Next”
     goes on: past a line that is over, to the end of one you have stopped in, or to another in place of one you'd rather not play. */
  function rxReadAgain() {
    const L = rxRead, w = L && L.was; if (!L || !rxTake || !rxTake.line) return;
    const top = rxTake.over || (rxTake.rec && rxTake.rec.heard); if (!top && !w) { rxToast("Play it when you’re ready."); return; }
    rxReadStay(); rxReadQuiet(); if (rxTake.rec) rxStopTake(true);
    if (!top) { if (L.cur !== w.c) L.held = L.cur; L.cur = w.c; L.was = null; BEGINNER_PIECES.rx_line = w.piece; Object.assign(rxTake, { line: w.c }); }
    rxShowTake();
  }
  function rxReadPress() {
    const L = rxRead; if (!L || !rxTake || !rxTake.line) return; rxReadStay(); rxReadQuiet();
    if (rxTake.over) rxReadOn(); else if (rxTake.rec && rxTake.rec.heard) rxStopTake(); else rxReadSwap();
  }
  let rxReadEar = null;   // while Reflex plays, the microphone waits
  function rxReadQuiet() { clearInterval(rxReadEar); rxReadEar = null; rxSoundStop(); rxEl("rdHear").classList.remove("is-on"); }
  function rxReadHear() {
    if (!rxRead || !rxTake || !rxTake.line) return;
    if (rxReadEar) { rxReadHeard(); return; }
    rxReadStay(); if (rxTake.rec) rxStopTake(true);
    const own = rxTake; rxEl("rdHear").classList.add("is-on"); if (!own.over) { rxDrawTakeBars(null); rxReadSaid(""); }
    rxHearTake(own); rxReadEar = setInterval(() => { if (rxTake === own && rxSound.busy && performance.now() < rxSound.busy + 350) return; rxReadHeard(); }, 120);
  }
  function rxReadHeard() { rxReadQuiet(); if (!rxRead || !rxTake || !rxTake.line) return; if (rxTake.over) rxReadWait(2.5); else if (!rxTake.rec) rxStartTake(); }
  // reading for as long as you like: one tune after another until you close it, and then a word on how much that was
  function rxOpenRead() {
    if (rxMem.s && rxMem.s.only) rxOnlyLeave();
    rxMem.from = rxPlaying ? "today" : rxView; rxOpenStage("read"); rxMicOn();
    rxReadStart({ onClose: (L) => { rxReadLost(L); saveState(); rxCloseStage(); if (L.lines) rxToast(`${rxSome(L.lines, "line")}${L.sec >= 60 ? ` in ${rxSome(Math.round(L.sec / 60), "minute")}` : ""}, ${Math.round(100 * L.ok / Math.max(1, L.notes))}% of the notes right`); } });
  }
  /* How you have read: lately, in all, and week by week. Days from before the time was kept are worked out from the lines that are left of them. */
  function rxReadStat() {
    const r = rxTeacher().read || {}, log = r.log || [], l = log.slice(-24), n = l.reduce((a, x) => a + x.n, 0), days = Object.assign({}, r.days); if (log.length < 3) return null;
    log.forEach(x => { if (r.days && r.days[x.d]) return; const d = days[x.d] = days[x.d] || [0, 0, 0, 0, 0]; [30, 1, x.n, x.ok, x.lv].forEach((v, i) => { d[i] += v; }); });
    const today = rxMemToday(), mon = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return formatLocalISODate(x); }, first = mon(Object.keys(days).sort()[0]), weeks = [], sum = (l) => l.reduce((a, d) => a.map((v, i) => v + (d[i] || 0)), [0, 0, 0, 0, 0]);
    for (let k = 7; k >= 0; k--) { const d = rxShiftDay(mon(today), -7 * k); if (d < first) continue; const [sec, lines, , , hard] = sum(Object.keys(days).filter(x => mon(x) === d).map(x => days[x])); weeks.push({ d, sec, lines, hard: lines ? hard / lines : 0 }); }
    const all = sum(Object.values(days));
    return { lines: all[1], sec: all[0], weeks, pct: Math.round(100 * l.reduce((a, x) => a + x.ok, 0) / n) };
  }
