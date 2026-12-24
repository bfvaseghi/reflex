  /* =====================================================================
     READING
     Knowing every note is one half of reading. The other half is keeping it going through a line you haven't seen, so a lesson ends
     with a few lines of real music made only of the notes, keys and rhythms you have met: tunes, the left hand of piano pieces, and
     the chords of songs. The next is a little harder when the last went well and a little easier when it didn't, for each hand on its
     own and for both together. A line doesn't come back until the others that fit have had their turn, and its name comes after
     you have played it. How much someone has practised explains nearly half of the difference between one sight reader and
     another (Meinz and Hambrick, 2010).

     A song in songs-data.js is [id, name, by, year, kind, key signature, mode, time, lines], and a line is its notes as letters, a bar to a
     bar line, and sometimes its chords: "G4e A4e|B4 D5 D5 E5" is two eighths before the bar and four quarters in it. A length is w h. h
     q. e. e s or, for a quarter, nothing; ~ is a note held on and - a rest. Carols (kind x) are kept for around Christmas.
     ===================================================================== */
  const RX_LN = { w: [4, "w"], "h.": [3, "hd"], h: [2, "h"], "q.": [1.5, "qd"], "": [1, "q"], "e.": [0.75, "8d"], e: [0.5, "8"], s: [0.25, "16"] };
  const rxMod = (a, n) => ((a % n) + n) % n, rxStepOf = (l, o) => o * 7 + LETTERS.indexOf(l), rxStepL = (s) => LETTERS[rxMod(s, 7)], rxStepM = (s) => (Math.floor(s / 7) + 1) * 12 + LETTER_SEMI[rxStepL(s)];
  const RX_READ_SIGS = ["C", "G", "F", "D", "Bb", "A", "Eb"], RX_READ_AT = { t: [21, 42], b: [14, 32] };   // the keys a tune is moved to, and how low and how high each hand reads
  const RX_REL_MINOR = { C: "A", G: "E", F: "D", D: "B", Bb: "G", A: "F♯", Eb: "C" };

  /* ---------- the tunes ---------- */
  // what a line asks for, whatever key it is put in: its rhythms, its notes as steps with how each differs from the key, how far it moves
  function rxLineFacts(bars, ts) {
    const need = new Set([1]), six = ts === "6/8", three = ts === "3/4", len = { "4/4": 4, "3/4": 3, "2/4": 2, "6/8": 3 }[ts], notes = new Map(), run = []; let n = 0, beats = 0, off = false, rest = false;
    if (six) need.add(11); if (three) need.add(5);
    bars.forEach((b, i) => {
      const own = b.reduce((a, e) => a + e.q, 0); let at = i ? 0 : len - own; beats += own;
      b.forEach(e => {
        const and = Math.abs(at % 1) > 1e-6; at += e.q;
        if (e.r) { rest = true; return; }
        if (rest && run.length) need.add(3); rest = false;   // a rest at the end of a line asks for nothing
        if (e.q === 4) need.add(2); if (e.q === 3 && !three && !six) need.add(4);
        if (e.q === 0.25 || e.q === 0.75) need.add(10); if (!six && e.q === 0.5) need.add(6); if (!six && e.q === 1.5) need.add(7);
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
    RX_SONGS.forEach(([song, name, by, year, kind, sig, mode, ts, lines]) => lines.forEach(([text, ch], k) => {
      const key = KEY_SIGS[sig].alter, bars = text.split("|").map(b => b.split(" ").map(t => {
        const m = /^(~?)(-|([A-G])(#|b)?(\d))(w|h\.|h|q\.|e\.|e|s|)$/.exec(t), [q, d] = RX_LN[m[6]];
        return m[2] === "-" ? { q, d, r: 1 } : { q, d, h: m[1] ? 1 : 0, s: rxStepOf(m[3], Number(m[5])), a: (m[4] === "#" ? 1 : m[4] === "b" ? -1 : 0) - (key[m[3]] || 0) };
      }));
      rxTuneList.push(Object.assign({ id: `${song}.${k + 1}`, song, name, by, year, kind, sig, mode, ts, bars, ch: ch ? ch.split("|").map(c => c.split(" ")) : null }, rxLineFacts(bars, ts)));
    }));
    return rxTuneList;
  }
  // carols belong to the weeks around Christmas
  function rxCarols() { const d = new Date(), k = (d.getMonth() + 1) * 100 + d.getDate(); return k >= 1127 || k <= 106; }

  /* ---------- what you can read ---------- */
  function rxReadKnown() {
    const k = { t: new Set(), b: new Set(), keys: new Set(["C"]), sign: new Set(), beat: new Set([1]), chords: new Set() };
    Object.keys(rxM().items).forEach(id => {
      const f = rxFacet(id), key = rxKey(id);
      if (f === "note") { const p = POS_BY_ID[key]; if (p) k[p.clef === "treble" ? "t" : "b"].add(rxStepOf(p.letter, p.octave)); }
      else if (f === "ksr") k.keys.add(key); else if (f === "acc") k.sign.add(/#$/.test(key) ? 1 : -1);
      else if (f === "rh") k.beat.add(parseInt(key, 10)); else if (f === "chy" || f === "chs") k.chords.add(key);
    });
    return k;
  }
  /* How hard a line is, on a scale of about 0 to 10: its rhythm, how thick the notes come, how far they jump, its key and its sharps and
     flats, and whether one hand reads or two. "Mary Had a Little Lamb" is about 1, a Bach minuet with both hands about 7. */
  const RX_HARD_BEAT = { 1: 0, 2: 0.1, 3: 0.3, 4: 0.2, 5: 0.2, 6: 0.7, 7: 1.2, 8: 2.2, 9: 2.4, 10: 2.8, 11: 1.2 };
  function rxHard(f, o) {
    const beat = f.need.map(x => RX_HARD_BEAT[x]).sort((a, b) => b - a), cut = (v, hi) => Math.max(0, Math.min(hi, v));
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
  // the left hand under a tune: the bottom note of each chord, or the whole chord, near the last one and clear of the right hand
  const RX_TRIAD = { "": [4, 7], 7: [4, 7], m: [3, 7], m7: [3, 7], dim: [3, 6] };
  function rxUnder(tn, at, k, whole) {
    const key = KEY_SIGS[at.home].alter, src = KEY_SIGS[tn.sig].alter, shift = rxMod(at.by, 7); let last = null;
    const bars = [];
    for (const c of tn.ch) {
      const own = [];
      for (const name of c) {
        const m = /^([A-G])(#|b)?(m7|m|7|dim|)$/.exec(name), l = LETTERS[rxMod(LETTERS.indexOf(m[1]) + shift, 7)], act = (key[l] || 0) + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) - (src[m[1]] || 0);
        const v = rxVoice(l, act, whole ? RX_TRIAD[m[3]] : null, k.b, last, 16, at.low - 2, 21, k, at.sig); if (!v) return null;
        last = v.notes; own.push(Object.assign(v, { name: l + (act === 1 ? "♯" : act === -1 ? "♭" : "") + (m[3] === "m7" ? "m7" : m[3]) }));
      }
      bars.push(own);
    }
    return bars;
  }
  // a chord from its root: the arrangement of its notes nearest to the last chord, or to where the hand starts. third and fifth in half steps, or none for the root alone
  function rxVoice(l, act, tri, met, last, lo, hi, home, k, sig) {
    const alter = KEY_SIGS[sig].alter, r = LETTERS.indexOf(l), pc = LETTER_SEMI[l] + act, tones = [[l, act]];
    if (tri) tri.forEach((up, i) => { const x = LETTERS[(r + 2 * (i + 1)) % 7]; let d = rxMod(pc + up - LETTER_SEMI[x], 12); if (d > 6) d -= 12; tones.push([x, d]); });
    if (tones.some(([x, a]) => Math.abs(a) > 1 || (a !== (alter[x] || 0) && (a ? !k.sign.has(a) : !k.sign.size)))) return null;
    const mid = last ? last.reduce((a, q) => a + q[0], 0) / last.length : home; let best = null;
    for (let turn = 0; turn < tones.length; turn++) for (let o = 1; o <= 5; o++) {
      let s = o * 7 + LETTERS.indexOf(tones[turn][0]); const notes = [];
      for (let j = 0; j < tones.length; j++) { const [x, a] = tones[(turn + j) % tones.length], want = LETTERS.indexOf(x); while (rxMod(s, 7) !== want) s++; notes.push([s, a]); }
      if (notes[0][0] < lo || notes[notes.length - 1][0] > hi || !notes.every(([q]) => met.has(q))) continue;
      const far = Math.abs(notes.reduce((a, q) => a + q[0], 0) / notes.length - mid) + (last ? 0 : 0.6 * turn); if (!best || far < best.far) best = { notes, far };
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
        p.bar(); if (!v) return; let at = 0;
        v[i].forEach(e => {
          if (!e.r && !e.h) { const c = cols.get(at) || cols.set(at, { at, notes: [] }).get(at); e.notes.forEach(([s, a]) => c.notes.push([clef, rxStepL(s), Math.floor(s / 7), p.sign(s, a), rxStepM(s) + a, null])); }
          at += e.q;
        });
      });
      bar.cols = [...cols.values()].sort((a, b) => a.at - b.at); const ix = new Map(bar.cols.map((c, j) => [c.at, j]));
      hands.forEach(([h, clef, v]) => {
        if (!v) { bar[h] = RX_LEN_CODE.some(([q]) => q === len) ? [{ d: rxLenCode(len), r: 1 }] : rxRestCodes(len); return; }
        let at = 0; const next = v[i + 1] && v[i + 1][0];
        bar[h] = v[i].map((e, j) => {
          const o = e.r ? { d: e.d, r: 1 } : e.h ? { d: e.d, h: 1, p: e.notes.map(([s, a]) => [clef, rxStepL(s), Math.floor(s / 7), null, rxStepM(s) + a]) } : { d: e.d, c: ix.get(at) };
          if (!e.r && j === v[i].length - 1 && next && next.h) o.o = 1;
          at += e.q; return o;
        });
      });
      if (names && names[i]) bar.names = names[i];
      return bar;
    });
  }
  const RX_SPLIT = { "4/4": [[4], [2, 2]], "3/4": [[3], [2, 1]], "2/4": [[2], [1, 1]], "6/8": [[3], [1.5, 1.5]] };   // a bar in one chord, or in two
  function rxTuneMake(tn, h, at, under) {
    const key = KEY_SIGS[at.home].alter, own = tn.bars.map(b => b.map(e => e.r ? e : { q: e.q, d: e.d, h: e.h, notes: [[e.s + at.by, (key[rxStepL(e.s + at.by)] || 0) + e.a]] })), full = tn.bars.length - (tn.ch ? tn.ch.length : 0); let bas = null, names = null;
    if (under) {
      const split = RX_SPLIT[tn.ts];
      bas = tn.bars.map((b, i) => i < full ? rxRestCodes(b.reduce((a, e) => a + e.q, 0)).map(x => ({ q: RX_DUR_BEATS[x.d], d: x.d, r: 1 })) : under[i - full].map((v, j, l) => { const q = split[l.length - 1][j]; return { q, d: rxLenCode(q), notes: v.notes }; }));
      names = tn.bars.map((b, i) => { if (i < full) return null; let x = 0; return under[i - full].map((v, j, l) => { const r = [x, v.name]; x += split[l.length - 1][j]; return r; }); });
    }
    return { name: tn.name, ks: at.sig, beats: { "4/4": 4, "3/4": 3, "2/4": 2, "6/8": 6 }[tn.ts], hands: under ? 2 : 1, six: tn.ts === "6/8", ts: tn.ts, line: true, up: tn.bars[0].reduce((a, e) => a + e.q, 0) < { "4/4": 4, "3/4": 3, "2/4": 2, "6/8": 3 }[tn.ts] - 1e-6,
      bars: rxToBars(h === "b" ? null : own, h === "b" ? own : bas, at.sig, names) };
  }

  /* ---------- lines from the piano pieces ----------
     Four bars at a time, or eight short ones: the right hand, the left hand, or both as they were written. */
  let rxPieceList = null;
  function rxPieceLines() {
    if (rxPieceList) return rxPieceList;
    rxPieceList = [];
    RX_PDMX_IDS.forEach(id => {
      const p = RX_PDMX[id], m = rxMeterOf(p), bars = p.bars.map(rxLined), up = rxBarLen(bars[0]) < m.len - 1e-6 ? 1 : 0, per = m.len >= 6 ? 2 : m.len >= 3 ? 4 : 8, key = (KEY_SIGS[p.ks] || KEY_SIGS.C).alter, compound = m.three;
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
        ["t", "b"].forEach(h => { if (fair(hands[h]) && hands[h].steps.length >= 3) rxPieceList.push(Object.assign({ id: `${id}.${i}`, h, f: [hands[h]] }, base)); });
        if (hands.t.n >= 4 && hands.b.n >= 3 && hands.t.n + hands.b.n <= 44 && !hands.t.held && !hands.b.held) rxPieceList.push(Object.assign({ id: `${id}.${i}`, h: "2", f: [hands.t, hands.b] }, base));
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

  /* ---------- which line next ---------- */
  const RX_READ_START = { t: 1.2, b: 0.9, 2: 2.6 };   // how hard the first ones are, for each hand and for both
  function rxReadLog() { const t = rxTeacher(); if (!t.read || !t.read.lv) t.read = { lv: Object.assign({}, RX_READ_START), seen: {}, log: [] }; return t.read; }
  // everything that can be read today, by hand: each with the places it can stand and how hard it is in each
  function rxReadPool() {
    const k = rxReadKnown(), pool = [], keyed = (sig) => sig === "C" ? 1 : 1.5;
    rxTunes().forEach(tn => {
      if ((tn.kind === "x" && !rxCarols()) || !tn.need.every(x => k.beat.has(x))) return;
      ["t", "b"].forEach(h => {
        const at = rxPlaces(tn, h, k); if (!at.length) return;
        const put = (hand, opts) => { if (opts.length) pool.push({ id: tn.id, song: tn.song, h: hand, name: tn.name, by: tn.by, year: tn.year, kind: tn.kind, mode: tn.mode, w: tn.kind === "x" ? 1.6 : 1, opts }); };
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
      pool.push({ id: x.id, song: x.song, h: x.h, name: x.name, by: x.by, kind: "c", w: 0.8, opts: [{ d: hard, w: keyed(ks), sig: ks, home: "", make: () => rxPieceMake(x) }] });
    });
    rxCompLines(k).forEach(x => pool.push({ id: x.id, song: x.song, h: "2", name: x.name, by: "", kind: "s", most: x.most, w: x.w / 12, opts: [{ d: x.d, w: 1, sig: x.sig, home: "", make: x.make }] }));
    return pool;
  }
  // whether there is enough to read yet; looked up once for each thing learned
  let rxReadHas = { at: "", n: 0 };
  function rxReadReady() { const at = `${rxMemToday()}|${Object.keys(rxM().items).length}`; if (rxReadHas.at !== at) rxReadHas = { at, n: new Set(rxReadPool().filter(g => g.h !== "2").map(g => g.song)).size }; return rxReadHas.n >= 3; }
  const rxReadMins = () => rxReadReady() ? Math.max(2, Math.min(6, Math.round(rxLessonMins() * 0.44) / 2)) : 0;   // out of a lesson: 2 minutes of 10, 4½ of 20, 6 of 30
  function rxReadSec() { return Math.max(22, Math.min(75, rxReadLog().sec || 38)); }   // what one line takes, reading it and looking at how it went
  const rxReadCount = () => Math.max(2, Math.min(12, Math.round(rxReadMins() * 60 / rxReadSec())));
  function rxReadPick(L) {
    const rd = rxReadLog(), today = rxDayNo(rxMemToday()), both = Math.min(rd.lv.t, rd.lv.b) >= 1.7 && L.pool.some(g => g.h === "2"), turn = both ? ["t", "b", "2"] : ["t", "b"];
    const fresh = (g) => { const last = rd.seen[`${g.id}|${g.h}`]; if (last == null) return 1; const n = today - last; return n < 14 ? 0.002 : n < 45 ? 0.03 : n < 120 ? 0.25 : 0.7; };
    for (let j = 0; j < turn.length; j++) {
      const h = turn[(L.i + today + j) % turn.length], aim = rd.lv[h] + 0.25, near = (o) => Math.exp(-Math.pow((o.d - aim) / 0.8, 2)) * o.w;
      const list = L.pool.filter(g => g.h === h && !L.songs.has(g.song)).map(g => ({ g, w: g.w * fresh(g) * (L.kinds[g.kind] ? 0.7 : 1) * Math.max(...g.opts.map(near)) })), got = rxDraw(list);
      if (got) { const o = rxDraw(got.g.opts.map(x => ({ x, w: near(x) }))).x; return { g: got.g, o, h, d: o.d }; }
    }
    return null;
  }

  /* ---------- one line after another ---------- */
  let rxRead = null;
  function rxReadStart(opts) {
    const from = opts.from || {};   // where a lesson left partway had got to
    rxRead = { lesson: !!opts.lesson, n: opts.n || 0, i: from.i || 0, songs: new Set(from.songs || []), kinds: {}, done: from.done || [], miss: from.miss || {}, keep: opts.from || null, onClose: opts.onClose, pool: rxReadPool(), t0: performance.now() };
    rxReadNext();
  }
  function rxReadNext() {
    const L = rxRead; if (!L) return;
    let c = null;
    if (!L.n || L.i < L.n) { c = rxReadPick(L); if (!c && L.songs.size) { L.songs.clear(); c = rxReadPick(L); } }
    if (!c) { rxCloseTake(); return; }
    L.i++; L.cur = c; L.songs.add(c.g.song); L.kinds[c.g.kind] = 1; L.at = performance.now();
    BEGINNER_PIECES.rx_line = c.o.make();
    rxOpenTake({ pieceId: "rx_line", from: 0, bars: 99, lesson: L.lesson, line: c, onClose: () => { const l = rxRead; rxRead = null; if (l && l.onClose) l.onClose(l); } });
  }
  const RX_READ_HAND = { t: "Right hand", b: "Left hand", 2: "Both hands" };
  function rxReadSub(c) {
    if (c.marked) return `${RX_READ_HAND[c.h]}. Once more, from the top.`;
    const L = rxRead, key = c.o.home && c.o.home === c.o.sig && c.o.sig !== "C" ? c.g.mode === "m" ? `, in ${RX_REL_MINOR[c.o.sig]} minor` : c.g.mode ? "" : `, in ${rxNice(c.o.sig)}` : "";
    return `${L && L.n ? `Line ${L.i} of ${L.n}. ` : ""}${RX_READ_HAND[c.h]}${key}.${rxReadLog().log.length < 3 ? " Play it once, straight through, and keep going past a slip." : ""}`;
  }
  // what it was, once it has been played
  function rxReadName(c) {
    const g = c.g, by = g.by && g.by[0] === "@" ? rxUp(g.by.slice(1)) : g.by || "", year = g.year && (g.kind === "p" || by) ? String(g.year) : "";
    const who = by && year ? `${by}, ${year}` : by || (year ? `From ${year}` : ""), what = g.kind === "s" ? g.most ? "The four chords pop songs use most" : "Four chords, the way songs play them" : who;
    return [g.name, `${what ? `${what}. ` : ""}${g.kind === "s" ? "" : `${RX_READ_HAND[c.h]}.`}`.trim()];
  }
  // what a lesson's reading was, by name: the ones that went best, and how many others
  function rxReadSum(l) {
    const named = l.filter(x => x.name).sort((a, b) => b.ok / b.n - a.ok / a.n), show = named.slice(0, named.length === 4 && l.length === 4 ? 4 : 3).map(x => x.name), more = l.length - show.length;
    return !show.length ? `You read ${more === 1 ? "a row of chords" : `${more} rows of chords`}.` : `You read ${more ? `${show.join(", ")} and ${more} more line${more === 1 ? "" : "s"}` : rxAndList(show)}.`;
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
    const short = result.res.length - 1 - last >= 2, stops = result.res.slice(0, last + 1).filter(r => r.pause).length, at = (r) => `bar ${Math.max(1, r.bar - (p.up ? 1 : 0))}`, speed = `at about ${bpm} beats a minute`;
    const wrong = [], lost = [];
    result.res.slice(0, last + 1).forEach((r, i) => r.notes.forEach((n, j) => { if (n.ok) return; const name = ev[i].notes[j].name; if (n.wrong != null && !/n/.test(name)) wrong.push(`${nice(n.wrong, name)} for ${name} in ${at(r)}`); else lost.push([at(r), name, n.hand]); }));
    const one = result.right === result.total ? `<b>All ${result.total} notes</b>, ${stops ? "" : "without stopping, "}${speed}.` : `<b>${result.right} of ${result.total} notes</b>${last >= 3 ? `, ${speed}` : ""}.`;
    const more = []; if (short) more.push(`You got as far as ${at(result.res[last])}.`);
    if (wrong.length) more.push(`You played ${rxAndList([...new Set(wrong)].slice(0, 3))}.`);
    if (lost.length) {   // by the bar: “C and E in bar 1”; the same note in both hands is “either C”
      const bars = [...new Set(lost.map(l => l[0]))].map(b => { const own = lost.filter(l => l[0] === b); return `${rxAndList([...new Set(own.map(l => l[1]))].map(x => new Set(own.filter(l => l[1] === x).map(l => l[2])).size > 1 ? `either ${x}` : x))} in ${b}`; });
      more.push(`Reflex didn’t hear ${lost.length > 4 ? `${lost.length} of them, marked in red` : rxAndList(bars)}.`);
    }
    if (stops) more.push(`You stopped ${rxTimes(stops)}. Slower is fine if it keeps going.`);
    const amber = result.res.some(r => r.found && (r.pause || r.timingOff)), gray = result.res.some(r => r.notes.some(n => n.unsure)), red = result.res.slice(0, last + 1).some(r => r.notes.some(n => !n.ok));
    const k = (c, t) => `<span class="rx-k"><span style="color:var(--${c})">■</span> ${t}</span>`, key = amber || gray || red ? `<p class="rx-take-key">${[k("ok", "right"), amber && k("hm", "late, early or after a stop"), red && k("no", "missed"), gray && k("wait", "hidden by another note")].filter(Boolean).join(" ")}</p>` : "";
    return `<p class="rx-take-head">${one}</p>${more.length ? `<p>${more.join(" ")}</p>` : ""}${key}`;
  }
  /* What a line changes. Only the first time through counts. It moves how hard the next one is, and it is kept, so that Stats can say how
     well you read. A slip in the middle of a line is mostly the hand or the hurry, so a note is taken for forgotten only when it was missed at
     least twice in one lesson's reading and at least half the times it came. Then it is asked alone again tomorrow. Nothing past the place where
     you stopped is counted as missed. */
  function rxReadLost(L) {
    const m = rxM(), l = Object.keys(L.miss).filter(id => { const [n, of] = L.miss[id]; return m.items[id] && n >= 2 && n >= of / 2; });
    l.forEach(id => rxAskSoon(m.items[id], Date.now() + RX_NEXT_DUE_H[1] * 3600000)); return l;
  }
  function rxReadMark(result) {
    const L = rxRead, c = L && L.cur; if (!c || c.marked) return; c.marked = true;
    const rd = rxReadLog(), today = rxMemToday(), lv = rd.lv, got = result.right / Math.max(1, result.total), stops = result.res.filter(r => r.pause).length, quick = rd.log.filter(x => x.h === c.h).length < 3 ? 2 : 1, was = lv[c.h];
    if (got >= 0.95 && stops <= 1) lv[c.h] = Math.max(was, c.d) + (got === 1 && !stops ? 0.5 : 0.35) * quick;
    else if (got >= 0.85) lv[c.h] = was + 0.1;
    else if (got >= 0.7) lv[c.h] = Math.min(was, c.d + 0.3) - 0.2;
    else lv[c.h] = Math.min(was, c.d) - 0.5;
    lv[c.h] = Math.round(100 * Math.max(0.8, Math.min(10, lv[c.h]))) / 100;
    rd.seen[`${c.g.id}|${c.h}`] = rxDayNo(today);
    rd.log.push({ d: today, id: c.g.id, h: c.h, n: result.total, ok: result.right, bpm: Math.round(result.bpm), lv: Math.round(10 * c.d) / 10, stops }); if (rd.log.length > 240) rd.log = rd.log.slice(-240);
    L.done.push({ name: c.g.kind === "s" ? "" : c.g.name, n: result.total, ok: result.right });
    if (L.lesson) {
      const m = rxM(), ks = (KEY_SIGS[rxTake.piece.ks] || KEY_SIGS.C).alter; let last = result.res.length - 1; while (last > 0 && !result.res[last].found) last--;
      result.res.slice(0, last + 1).forEach((r, i) => r.notes.forEach((n, j) => {
        if (n.unsure || n.masked) return;
        const e = rxTake.events[i].notes[j], p = rxPosForKey(`${e.hand === "t" ? "treble" : "bass"}:${e.at}`); if (!p) return;
        const up = n.midi - p.naturalMidi, id = up && (ks[p.letter] || 0) === up && m.items["ksr:" + rxTake.piece.ks] ? "ksr:" + rxTake.piece.ks : up && m.items[`acc:${p.id}:${up > 0 ? "#" : "b"}`] ? `acc:${p.id}:${up > 0 ? "#" : "b"}` : "note:" + p.id, st = m.items[id]; if (!st) return;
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
  // the next line comes by itself, since your hands are on the keys: after a moment when it went well, later when there is something to look at.
  // Playing puts it off, and touching the page stops it.
  let rxReadTick = null;
  function rxReadWait(sec) {
    rxReadStay(); const go = document.getElementById("rxTakeGo"); if (!go) return;
    let left = sec, last = performance.now(); go.classList.add("is-next");
    // someone is playing when it is well above how quiet the room was a moment ago, so a fan or a street outside doesn't hold it up
    const hush = rxTake && rxTake.hush != null ? rxTake.hush : -45, level = () => micActive && rxmLastDebug ? 20 * Math.log10((rxmLastDebug.rms || 0) + 1e-9) : -120;
    rxReadTick = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000; last = now;
      if (document.hidden) return;
      if (now < ignoreMicUntilTs) left = Math.max(left, 4); else if (level() > hush) left = Math.max(left, Math.min(sec, 4)); else left -= dt;
      go.style.setProperty("--left", Math.max(0, left / sec).toFixed(3));
      if (left <= 0) { rxReadStay(); go.click(); }
    }, 100);
  }
  function rxReadStay() { clearInterval(rxReadTick); rxReadTick = null; const go = document.getElementById("rxTakeGo"); if (go) { go.classList.remove("is-next"); go.style.removeProperty("--left"); } }
  // reading on its own, from Memorize: one line after another until you close it
  function rxOpenRead() { rxMem.from = "practice"; rxOpenStage("read"); rxMicOn(); rxReadStart({ onClose: () => rxCloseStage() }); }
  // how you've read lately: the share of notes right the first time through
  function rxReadStat() { const l = ((rxTeacher().read || {}).log || []).slice(-24), n = l.reduce((a, x) => a + x.n, 0); return l.length >= 3 ? { lines: ((rxTeacher().read || {}).log || []).length, pct: Math.round(100 * l.reduce((a, x) => a + x.ok, 0) / n) } : null; }
