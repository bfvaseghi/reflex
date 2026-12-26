  /* =====================================================================
     IN A ROW
     Music is read in groups, from left to right, so what you know comes back in short rows: notes that move the way a tune does, and
     chords in the orders songs and piano pieces put them in. Children who met new notes in short patterns read better at sight than
     children who met them one at a time (MacKnight 1975).
     Nothing in a row is new, no row comes twice in a lesson, and being met in one doesn't count as being asked, any more than meeting
     it in a piece does. A slip brings the one you missed back to be asked alone.
     A row's id says what is in it: row:n|G|D4,F4,A4 for notes in a key, row:c|r|C,G/1,Am,F for chords by name, and row:s||C,F,G,C for
     chords written on the staff. After a slash is the note at the bottom: 1 the third, 2 the fifth.
     ===================================================================== */
  /* How often each row of four chords comes up, in tenths of a percent of all the rows of four in a collection: the average of 739 hit
     songs (the McGill Billboard set, 1958 to 1991) and 607 piano pieces (the DCML scores). Only rows with three different chords or
     more are counted. V is played as V7 about half the time. The loops of newer pop came too late for that set, so they are put in
     beside its commonest: C G Am F is the most used row of four in Hooktheory's collection. The rows under near keep the hand still,
     with the next chord turned to lie close to the last. */
  const RX_ROWS = {
    major: [[21, "I IV V I"], [18, "V I IV V"], [15, "IV V I IV"], [14, "I ii V I"], [13, "V I IV I"], [11, "I V I IV"], [10, "V I ii V"], [10, "I IV I V"], [9, "IV V I V"], [8, "IV I V I"], [8, "ii V I V"], [7, "I V IV I"], [7, "IV I V IV"],
      [6, "ii V I IV"], [6, "I bVII IV I"], [6, "V IV V I"], [6, "IV ii V I"], [6, "IV I bVII IV"], [5, "V I V IV"], [5, "vi ii V I"], [5, "V IV I IV"], [5, "vi IV V I"], [5, "I V IV V"], [5, "I V I ii"], [5, "I vi IV V"], [4, "V I vi IV"],
      [4, "V I viio I"], [4, "I IV ii V"], [4, "IV V I vi"], [3, "I IV V IV"], [3, "I vi ii V"], [3, "ii V I vi"], [3, "V I I7 IV"], [15, "I V vi IV"], [10, "vi IV I V"], [8, "IV V vi I"], [6, "IV I V vi"]],
    minor: [[17, "i bVI bVII i"], [17, "bVI bVII i bVI"], [16, "bVII i bVI bVII"], [8, "i iv V i"], [7, "i bVI V i"], [6, "i iio V i"], [6, "V i iv V"], [5, "V i viio i"], [5, "bVI bVII i bVII"], [4, "i bVII bVI V"], [4, "V i iio V"], [4, "i V i iv"], [4, "iv V i iv"]],
    near: [[10, "I V/1 vi IV"], [10, "I IV/2 I V/1"], [8, "I I/1 IV V"], [6, "IV I/1 ii V"]]
  };
  const RX_DEG = { I: [0, ""], I7: [0, "7"], ii: [2, "m"], IV: [5, ""], V: [7, ""], V7: [7, "7"], vi: [9, "m"], bVII: [10, ""], viio: [11, "dim"], i: [0, "m"], iio: [2, "dim"], iv: [5, "m"], bVI: [8, ""] };
  // the keys, the easy ones more often; each only where its chords are spelled as they are taught
  const RX_ROW_KEYS = { major: [["C", 4], ["G", 4], ["F", 3.4], ["D", 3], ["A", 2.2], ["Bb", 2.2], ["E", 1.7], ["Eb", 1.6], ["Ab", 1.1], ["B", 0.8]], minor: [["A", 4], ["E", 3.2], ["D", 3.2], ["B", 2], ["G", 2], ["C", 1.6], ["F#", 1.2], ["C#", 1], ["F", 0.9]] };
  const RX_ROOTS = { "": ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"], m: ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"] };
  /* A song most people know for each row, so that a row is never just four names. Each of these has the row in it at least three times in the
     McGill set (“You Can Call Me Al” 72 times), in whatever key and with any sevenths left off. */
  const RX_ROW_SONG = { "I IV V I": "When Will I Be Loved", "V I IV V": "Do You Love Me", "IV V I IV": "I Got My Mind Set on You", "I ii V I": "Be My Baby", "V I ii V": "Be My Baby", "V I IV I": "And She Was", "I V I IV": "Back in the High Life Again", "I IV I V": "Cecilia",
    "IV V I V": "There She Goes", "IV I V I": "Teach Your Children", "ii V I V": "Karma Chameleon", "I V IV I": "Bad Moon Rising", "IV I V IV": "Bad Moon Rising", "ii V I IV": "Lyin’ Eyes", "I bVII IV I": "Sweet Home Alabama", "IV I bVII IV": "Sweet Home Alabama", "V IV V I": "You Can Call Me Al",
    "V I V IV": "You Can Call Me Al", "I V IV V": "You Can Call Me Al", "IV ii V I": "All Through the Night", "vi ii V I": "Come and Get Your Love", "ii V I vi": "Come and Get Your Love", "V IV I IV": "The Joker", "I IV V IV": "The Joker", "vi IV V I": "Stand by Me", "I vi IV V": "Stand by Me",
    "V I vi IV": "Stand by Me", "IV V I vi": "Stand by Me", "I V vi IV": "With or Without You", "vi IV I V": "With or Without You", "IV I V vi": "With or Without You", "I vi ii V": "Breaking Up Is Hard to Do", "I IV ii V": "Rescue Me", "IV I ii V": "I Want You Back",
    "i bVI bVII i": "Running Up That Hill", "bVI bVII i bVI": "Running Up That Hill", "bVII i bVI bVII": "Running Up That Hill", "i iv V i": "I Put a Spell on You", "V i iv V": "I Put a Spell on You", "i V i iv": "I Put a Spell on You", "iv V i iv": "I Put a Spell on You", "i bVI V i": "The Thrill Is Gone",
    "bVI bVII i bVII": "Beat It", "i bVII bVI V": "Happy Together" };
  // four chords by what matters here: how far each is from the first, and whether it is major, minor or diminished
  const rxRowShape = (l) => l.map(([pc, k]) => `${((pc - l[0][0]) % 12 + 12) % 12}${k}`).join(" ");
  let rxRowSongs = null;
  function rxRowSong(chords) {
    const third = (k) => /^dim/.test(k) ? "d" : /^m(?!aj)/.test(k) ? "m" : "";
    if (!rxRowSongs) rxRowSongs = new Map(Object.entries(RX_ROW_SONG).map(([row, song]) => [rxRowShape(row.split(" ").map(d => [RX_DEG[d][0], third(RX_DEG[d][1])])), song]));
    return rxRowSongs.get(rxRowShape(chords.map(c => { const [, L, a, k] = c.split("/")[0].match(/^([A-G])([#b]?)(.*)$/); return [LETTER_SEMI[L] + (a === "#" ? 1 : a === "b" ? -1 : 0), third(k)]; }))) || "";
  }
  // a chord by its place in a key: V7 in G is D7
  function rxDegree(root, deg) { const [d, turn] = deg.split("/"), [up, kind] = RX_DEG[d], pc = (((LETTER_SEMI[root[0]] + (root[1] === "#" ? 1 : root[1] === "b" ? -1 : 0) + up) % 12) + 12) % 12; return RX_ROOTS[/^(m|dim)$/.test(kind) ? "m" : ""][pc] + kind + (turn ? "/" + turn : ""); }
  function rxTrying() { const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur; return !!c && c.kind === "try" && !c.done; }
  // the things in a row, a column at a time
  function rxRowIds(id) {
    const [kind, how, list] = rxKey(id).split("|"), l = list.split(",");
    if (kind === "n") return l.map(x => { const [p, a] = x.split(":"); if (a) return ["acc:" + x]; return ["note:" + p].concat((KEY_SIGS[how] || KEY_SIGS.C).alter[POS_BY_ID[p].letter] ? ["ksr:" + how] : []); });
    if (kind === "s") return l.map(x => ["chs:" + x]);
    return l.map(x => { const [c, n] = x.split("/"); return [n ? `inv:${c}|${n}` : "chy:" + c]; });
  }
  // needs work: still new, slow, or stumbled over today
  function rxShaky(id) {
    const st = rxSt(id), s = rxMem.s; if (!st) return false;
    if ((st.stage || 1) === 1 || st.fails || (s && s.halt && s.halt[id])) return true;
    const med = st.rts && st.rts.length ? rxPct(st.rts, 0.5) : 0, lim = rxFastLimit(id, [rxItemMid(id)]);
    return isFinite(lim) && med > lim * 0.95;
  }
  // what may stand in a row now: anything met and played right on its own since it was shown, except what is still to be asked cold
  function rxRowReady(s) {
    const items = rxM().items, busy = new Set([].concat(s.tests || [], (s.only && s.only.queue) || []));
    const all = Object.keys(items).filter(id => { const st = items[id]; return RX_GROUP_OF[id] && !busy.has(id) && ((st.stage || 1) >= 2 || (st.rts || []).length >= 2); }), free = all.filter(id => !rxIsDue(items[id]));
    return s.only && s.only.mode === "row" && free.length < 8 ? all : free;   // rows you asked for are not held up by what is due
  }
  function rxDraw(list) { const sum = list.reduce((a, x) => a + x.w, 0); if (!(sum > 0)) return null; let r = Math.random() * sum; for (const x of list) if ((r -= x.w) <= 0) return x; return list[list.length - 1]; }

  /* ---------- a row of notes ----------
     It walks: mostly to the next line or space or the one after, now and then a leap, and never the same key twice running. What
     needs work comes up more often. In a key, the notes the signature changes come up more often too. */
  const RX_WALK = [0, 5, 4, 2, 1.6, 0.9, 0.5];
  function rxNoteRow(s) {
    const ready = rxRowReady(s), of = (f) => ready.filter(id => rxFacet(id) === f), pos = of("note").map(id => POS_BY_ID[rxKey(id)]).filter(Boolean), on = (c) => pos.filter(p => p.clef === c);
    const can = [["treble", on("treble"), 4], ["bass", on("bass"), 4], ["both", pos, 2]].filter(([, l]) => l.length >= 4 && new Set(l.map(p => p.naturalMidi)).size >= 3);
    if (!can.length) return null;
    const keys = of("ksr").map(rxKey), accs = of("acc"), ks = keys.length && Math.random() < 0.35 ? keys[Math.floor(Math.random() * keys.length)] : "C", alt = KEY_SIGS[ks].alter || {};
    const wide = (document.documentElement.clientWidth || 393) >= 640, all = pos.length, len = (all < 8 ? 4 : all < 14 ? 5 : 6) + (wide && all >= 14 ? 2 : 0);
    const [where, pool] = rxDraw(can.map(c => ({ w: c[2], c }))).c, shaky = new Set(pool.filter(p => rxShaky("note:" + p.id)).map(p => p.id)), sound = (p) => p.naturalMidi + (alt[p.letter] || 0);
    const row = [], out = []; let way = 0, mark = accs.length >= 2 && ks === "C" && Math.random() < 0.4 ? 1 + Math.floor(Math.random() * (len - 1)) : -1, held = null;
    for (let i = 0; i < len; i++) {
      const last = row[i - 1], far = row[i - 2];
      const next = pool.filter(p => (!last || sound(p) !== sound(last)) && !(held && p.letter === held.letter && p.octave === held.octave)).map(p => {
        const need = (shaky.has(p.id) ? 2.4 : 1) * (alt[p.letter] ? 1.8 : 1); if (!last) return { p, w: need };
        const d = p.d - last.d, gap = Math.abs(sound(p) - sound(last));
        // an octave or a twelfth apart, the second note hides inside the first and no microphone can be sure of it
        return { p, w: need * (RX_WALK[Math.abs(d)] || 0.02) * ([12, 19, 24].includes(gap) ? 0.01 : 1) * (far && p.id === far.id ? 0.3 : 1) * (way && Math.sign(d) === way ? 1.25 : 1) };
      });
      const got = rxDraw(next); if (!got) return null;
      let p = got.p, put = p.id;
      if (i === mark) {
        // one written sharp or flat, on a line or space the row has not used and does not use again
        const near = accs.map(id => ({ id, p: POS_BY_ID[rxKey(id).split(":")[0]] })).filter(x => x.p && (where === "both" || x.p.clef === where) && Math.abs(x.p.d - last.d) <= 4 && !row.some(q => q.letter === x.p.letter && q.octave === x.p.octave)).map(x => ({ x, w: rxShaky(x.id) ? 2.4 : 1 })), a = rxDraw(near);
        if (a) { const up = rxKey(a.x.id).endsWith("#") ? 1 : -1; if (a.x.p.naturalMidi + up !== sound(last)) { p = a.x.p; put = rxKey(a.x.id); held = p; } }
      }
      way = last ? Math.sign(p.d - last.d) : 0; row.push(p); out.push(put);
    }
    return `row:n|${ks}|${out.join(",")}`;
  }

  /* ---------- a row of chords ----------
     Every row of the table that can be made from the chords you know, in every key, weighed by how common it is and by how many of
     its chords need work. */
  function rxChordRow(s) {
    const ready = rxRowReady(s), names = new Set(ready.filter(id => rxFacet(id) === "chy").map(rxKey)), turned = new Set(ready.filter(id => rxFacet(id) === "inv").map(id => rxKey(id).replace("|", "/"))), read = new Set(ready.filter(id => rxFacet(id) === "chs").map(rxKey));
    const seen = s.rowSeen || (s.rowSeen = {}), had = s.rowHas || {}, fresh = new Set(s.introduced || []), list = [], weak = {}, shaky = (id) => id in weak ? weak[id] : (weak[id] = rxShaky(id));
    const add = (kind, root, pat, w, has) => {
      if (/V(?= |$)/.test(pat.replace(/IV/g, "4")) && !/\//.test(pat)) { [["V", 0.5], ["V7", 0.5]].forEach(([v, k]) => put(kind, root, pat.replace(/(^| )V(?= |$)/g, "$1" + v), w * k, has)); } else put(kind, root, pat, w, has);
    };
    const put = (kind, root, pat, w, has) => {
      const l = pat.split(" ").map(d => rxDegree(root, d)); if (!l.every(has) || !rxRowFits(l.map(c => c.split("/")[0]))) return;
      const ids = l.map(c => kind === "s" ? "chs:" + c : /\//.test(c) ? "inv:" + c.replace("/", "|") : "chy:" + c), id = `${kind}|${l.join()}`;
      if (seen[id] && !s.only) return;   // a lesson never plays the same row twice
      // the ones that are new today first, then the shaky ones; and what has been in a row already makes room for what hasn't
      const need = ids.filter(shaky).length, news = new Set(ids.filter(x => fresh.has(x) && !had[x])).size, times = ids.reduce((a, x) => a + (had[x] || 0), 0);
      list.push({ kind, l, id, w: w * (1 + 1.5 * need) * (1 + 8 * news) / (1 + 0.6 * times) * (seen[id] ? 0.02 : 1) });
    };
    ["major", "minor"].forEach(mode => RX_ROW_KEYS[mode].forEach(([root, k]) => {
      RX_ROWS[mode].forEach(([w, pat]) => { add("c", root, pat, w * k, c => names.has(c)); add("s", root, pat, w * k * 0.7, c => read.has(c)); });
      if (mode === "major") RX_ROWS.near.forEach(([w, pat]) => add("c", root, pat, w * k * 2.5, c => names.has(c) || turned.has(c)));
    }));
    const got = rxDraw(list); if (!got) return null;
    return `row:${got.kind}|${got.kind === "s" ? "" : got.l.some(c => /\//.test(c)) || s.rowHand !== "r" ? "r" : "l"}|${got.l.join()}`;
  }

  function rxRowPick(s, b) {
    if (b === "rhythm") return null;
    let id = null; for (let k = 0; k < 4 && (!id || id === s.lastRow); k++) id = b === "read" ? rxNoteRow(s) : rxChordRow(s);
    return id && id !== s.lastRow ? { id, kind: "row", block: b } : null;
  }

  /* ---------- on the page ---------- */
  function rxRowCols(id, pk) {
    const [kind, how, list] = rxKey(id).split("|"), l = list.split(",");
    if (kind === "n") {
      rxMemKs = how;
      return l.map(x => {
        const [p, a] = x.split(":"), pos = POS_BY_ID[p], up = a === "#" ? 1 : -1;
        return { clef: pos.clef, duration: "q", rxRow: true, guidedSubCue: "", notes: [a ? tupleToStaveNoteItem(pos.clef, rxNoteTuple(pos.letter, pos.octave, up, pos.naturalMidi + up), null) : buildSingleNoteItem(pos, how, false, null)] };
      });
    }
    if (kind === "s") return l.map(c => Object.assign(rxBuild("chs:" + c, false, { clef: how === "b" ? "bass" : "treble" })[0], { rxRow: true, rxTell: RX_CHORD[c].symbol }));
    pk.hand = how;
    return l.map(x => { const [c, n] = x.split("/"), col = rxBuild(n ? `inv:${c}|${n}` : "chy:" + c, false, { hand: how })[0]; return Object.assign(col, { duration: "w", rxRow: true, rxName: n ? rxShortLabel(`inv:${c}|${n}`) : RX_CHORD[c].symbol }); });
  }
  // a column of a row is done: how long it took, and whether it was right the first time
  function rxRowMark(now, clean) {
    const c = rxMem.s && rxMem.s.cur; if (!c || c.kind !== "row" || c.done) return;
    c.marks = c.marks || []; c.marks.push({ ok: clean, ms: now - (c.markAt || Math.max(c.dealt || 0, c.t0 || 0)), got: c.slip }); c.markAt = now; c.slip = null;
  }
  /* What a row changes. Something right in it has been practised, unless it is waiting for its own test, which it goes on waiting for.
     Something missed is asked alone a few questions later, and again tomorrow if it had been passed. What has held a week is waiting
     out its four, and being asked alone would start them again. One slip in passing can be the hand, so it only comes round in the next
     rows; a second slip in the same lesson is taken at its word. */
  function rxRowDone(s, c, soon) {
    const m = rxM(), now = Date.now(), next = now + RX_NEXT_DUE_H[1] * 3600000, ids = rxRowIds(c.id), missed = [];
    ids.forEach((l, i) => {
      const mk = c.marks[i] || { ok: false, ms: 0 };
      // a note the key signature changes: played without the sharp or flat, it is the key that slipped; any other key, the note
      if (!mk.ok && l.length > 1) { const p = POS_BY_ID[rxKey(l[0])]; l = mk.got != null && (mk.got - p.naturalMidi) % 12 ? [l[0]] : [l[1]]; }
      l.forEach(id => {
        const st = m.items[id]; if (!st) return;
        if (mk.ok) {
          if (!rxResting(id)) { st.lastSeen = now; if ((st.stage || 1) === 1) st.due = Math.max(st.due || 0, next); }
          if (mk.ms > 1.6 * (rxFastLimit(id, [rxItemMid(id)]) - RX_RT_PAD)) s.halt[id] = 1;   // found, but only after a stop
        } else {
          s.halt[id] = 1; s.slips[id] = (s.slips[id] || 0) + 1;
          if ((st.stage || 1) >= 3 && s.slips[id] < 2) return;
          missed.push(id); soon(id, 3 + missed.length);
          if ((st.stage || 1) >= 2) rxAskSoon(st, next);
        }
      });
    });
    return [...new Set(missed)];
  }
  // what was played instead: “You played A for G and left out E.”
  function rxRowSlips(c) {
    const scale = c.kind !== "row", [kind, how, list] = scale ? ["scale", getCurrentKeySigId(), ""] : rxKey(c.id).split("|"), l = list.split(","), flats = (KEY_SIGS[how] || KEY_SIGS.C).type === "flat", wrong = [], out = [];
    c.marks.forEach((m, i) => {
      if (m.ok) return;
      const col = currentCols[i];
      if (scale) {   // in a scale for both hands, which hand it was
        const n = m.got == null ? col.notes[0] : col.notes.reduce((a, b) => Math.abs(b.midi - m.got) < Math.abs(a.midi - m.got) ? b : a), name = rxNoteName(n);
        if (m.got == null) { if (m.out) out.push(name); } else wrong.push(`${rxWrongName(m.got, name, flats)} for ${name}${col.notes.length > 1 ? ` in the ${n === col.notes[0] ? "left" : "right"} hand` : ""}`);
        return;
      }
      const asked = kind === "n" ? rxNoteName(col.notes[0]) : kind === "s" ? RX_CHORD[l[i]].symbol : col.rxName;
      if (m.out) { out.push(asked); return; }
      if (m.got == null) return;
      if (kind === "n") { const got = rxWrongName(m.got, asked, flats); wrong.push(got === asked ? `${asked} in another octave` : `${got} for ${asked}`); return; }
      const said = m.keys && m.keys.length > 2 ? rxKeysSaid(col, m.keys) : null, got = said && said.known ? rxNice(said.known.symbol || said.said) : rxWrongName(m.got, rxNoteName(col.notes[0]), flats);
      wrong.push(said && said.known ? got === asked ? "" : `${got} for ${asked}` : `${got} in ${asked}`);
    });
    const w = wrong.filter(Boolean); if (!w.length && !out.length) return "";
    if (w.length + out.length > 2) return "";
    return `You ${[w.length ? `played ${rxAndList(w)}` : "", out.length ? `left out ${rxAndList(out)}` : ""].filter(Boolean).join(" and ")}.`;
  }
  function rxRowSay(c, missed) {
    const kind = rxKey(c.id)[0], n = c.marks.length, right = c.marks.filter(x => x.ok).length, sec = c.marks.reduce((a, x) => a + x.ms, 0) / 1000 / n, what = kind === "n" ? "a note" : "a chord";
    // the names of chords are on the page already; the names of notes aren't
    if (right === n) return kind === "n" ? [currentCols.map(q => rxNoteName(q.notes[0])).join(" "), `${sec.toFixed(1)} s ${what}`] : [`${sec.toFixed(1)} s ${what}`, ""];
    const names = [...new Set(missed.map(id => rxFacet(id) === "ksr" ? `the key of ${rxNice(rxKey(id))}` : rxFacet(id) === "note" ? rxPosName(id) : rxShortLabel(id).replace(/ (chord|on the staff)$/, "")))], slips = rxRowSlips(c), up = (t) => t[0].toUpperCase() + t.slice(1);
    const back = !names.length ? "" : names.length === 1 && slips && !/ and /.test(slips) && !/^the key/.test(names[0]) ? "It comes back in a moment." : up(`${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} come` : `${names[0]} comes`} back in a moment.`);
    return [`${right} of ${n}`, [slips, back].filter(Boolean).join(" ") || `${sec.toFixed(1)} s ${what}`];
  }

  /* ---------- chords by name ---------- */
  function muSym(x, y, name, size, c) {
    const part = (p) => { const m = p.match(/^([A-G])([♯♭]?)(maj|dim|m)?(.*)$/); if (!m) return rxEsc(p); let o = m[1], dy = 0; const add = (t, k, up) => { o += `<tspan font-size="${muN(size * k)}" dy="${muN(dy - up * size)}" dx="${muN(size * 0.03)}">${t}</tspan>`; dy = up * size; }; if (m[2]) add(m[2], 0.52, 0.36); if (m[3]) add(m[3], m[3] === "m" ? 0.64 : 0.46, 0); if (m[4]) add(rxEsc(m[4]), 0.52, 0.36); return o + (dy ? `<tspan dy="${muN(dy)}">&#8203;</tspan>` : ""); };
    return `<text x="${muN(x)}" y="${muN(y)}" font-size="${muN(size)}" font-weight="600" text-anchor="middle" letter-spacing="-.02em" fill="${muV(c)}">${name.split("/").map(part).join(`<tspan font-weight="300">/</tspan>`)}</text>`;
  }
  /* Chords in a row have their names over the staff, as on a lead sheet. Asked by name, the names are there from the start and each chord is written
     under its name as it is played; asked on the staff, the chords are there and each gets its name as it is played. One size for the row, as large
     as leaves air between any two names. */
  const RX_NAME_Y = 37;   // the line the names stand on, in the drawing's units: over the highest flat a chord has
  function rxRowNames(svg, xs, right) {
    const cols = currentCols, asked = !!cols[0].rxName, told = (c, i) => c.notes.every(q => q.solved) || (i === activeColIdx && !!rxAns), g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "row-names"); g.setAttribute("stroke", "none"); svg.appendChild(g);
    const tone = (c, i) => c.notes.every(q => q.solved) ? c.rxMiss ? "no" : "ok" : i !== activeColIdx ? "wait" : asked ? "ink" : "blue";
    const draw = (size, at) => { g.innerHTML = cols.map((c, i) => muSym(at[i], RX_NAME_Y, c.rxName || c.rxTell, size, tone(c, i))).join(""); return [...g.children].map(t => t.getBBox().width); };
    const w = draw(25, xs), size = 25 * Math.min(1, ...xs.slice(1).map((x, i) => (x - xs[i]) / ((w[i] + w[i + 1]) / 2 + 8)));
    draw(size, xs.map((x, i) => Math.min(x, right - 4 - w[i] * size / 50)));   // the last of them stays on the page
    if (!asked) [...g.children].forEach((t, i) => { if (!told(cols[i], i)) t.remove(); });
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", cols.map((c, i) => `${asked || told(c, i) ? c.rxName || c.rxTell : "A chord"}${c.notes.every(q => q.solved) ? c.rxMiss ? ", missed" : ", played" : i === activeColIdx ? ", now" : ""}`).join("; "));
  }
