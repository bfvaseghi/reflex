  /* =====================================================================
     IN A ROW
     Music is read in groups, from left to right, so nearly everything in a lesson is asked in rows: notes that move the way a tune does, and
     chords in the orders songs and piano pieces put them in. Children who met new notes in short patterns read better at sight than
     children who met them one at a time (MacKnight 1975).
     Each place in a row is heard, timed and marked by itself. Those that are being asked go on the record as if they had been asked alone;
     the rest are there to make a line of it, and count for no more than meeting them in a piece does.
     A row's id says what is in it: row:n|G|D4,F4,A4 for notes in a key, row:c|r|C,G/1,Am,F for chords by name, and row:s||C,F,G,C for
     chords written on the staff, in the treble, or with a b in the bass. After a slash is the note at the bottom: 1 the third, 2 the fifth.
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
    return l.map(x => { const [c, n] = x.split("/"); return [n ? `${kind === "s" ? "ivs" : "inv"}:${c}|${n}` : `${kind === "s" ? "chs" : "chy"}:${c}`]; });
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
    const items = rxM().items;
    const all = Object.keys(items).filter(id => { const st = items[id]; return RX_GROUP_OF[id] && ((st.stage || 1) >= 2 || (st.rts || []).length >= 2); }), free = all.filter(id => !rxIsDue(items[id]));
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

  /* ---------- rows that ask ----------
     want is a list of what to ask and how each counts: a test that is due, something of today's, a miss coming back. Out come rows with a place for
     each, filled up where they are short with what you know already. Notes are put in an order a tune might have, chords in the order of a song wherever
     there is one with those chords in it, and otherwise with chords of the same key. What has no place in a line, such as a scale, comes back alone. */
  const RX_ROW_KIND = { note: "n", acc: "n", ksr: "n", chy: "c", inv: "c", chs: "s", ivs: "s" };
  const rxRowKind = (id) => RX_ROW_KIND[rxFacet(id)] || "", rxWord = (id) => rxKey(id).replace("|", "/");
  function rxAskRows(want, o) {
    o = o || {}; const by = { n: [], c: [], s: [], "": [] }; want.forEach(w => by[rxRowKind(w.id)].push(w));
    const asked = new Set(want.map(w => w.id));
    return { n: rxNoteAsks(by.n, asked, o), c: rxChordAsks("c", by.c, asked, o), s: rxChordAsks("s", by.s, asked, o), one: by[""].map(w => ({ k: w.as, id: w.id })) };
  }
  // what you know and are not waiting to be asked, or have been asked by then (s.had). Being there to fill a row counts for no more than meeting it in a song does
  function rxSpare(kind, but, s) { const items = rxM().items, had = new Set((s && s.had) || []); return Object.keys(items).filter(id => RX_GROUP_OF[id] && rxRowKind(id) === kind && !but.has(id) && (had.has(id) || !rxIsDue(items[id])) && ((items[id].stage || 1) >= 2 || (items[id].rts || []).length)); }

  /* An order that reads like a line of music: small leaps mostly, up and down, no stretch that could be counted off key by key, and never an octave
     from the note before, where the second note hides inside the first and no microphone can be sure of it. */
  const RX_LEAP = [40, 1.7, 0.2, 0, 0.3, 0.6, 1.4, 4, 3.4, 3.6];
  function rxTune(l) {
    const cost = (q) => {
      let c = 0;
      for (let i = 1; i < q.length; i++) {
        const d = q[i].d - q[i - 1].d, far = Math.abs(d); c += far < RX_LEAP.length ? RX_LEAP[far] : 3.6 + (far - 9) * 0.25;
        if ([0, 12, 19, 24].includes(Math.abs(q[i].midi - q[i - 1].midi))) c += 25;
        if (i > 1) { const was = q[i - 1].d - q[i - 2].d; if (Math.sign(d) === Math.sign(was)) c += far === 1 && Math.abs(was) === 1 ? 3 : i > 2 && Math.sign(q[i - 2].d - q[i - 3].d) === Math.sign(d) ? 1.5 : 0; }
      }
      return c + Math.random() * 1.2;
    };
    let best = null; for (let k = 0; k < (l.length < 5 ? 40 : 260); k++) { const q = rxMix(l), c = cost(q); if (!best || c < best.c) best = { c, q }; }
    return best ? best.q : l;
  }
  function rxNoteAsks(want, asked, o) {
    if (!want.length) return [];
    const wide = rxRoomHere() > 300, room = rxRoomHere() - 48, most = wide ? 8 : 6, out = [], at = (id) => { const [p, a] = rxKey(id).split(":"), pos = POS_BY_ID[p]; return pos ? { id, w: rxKey(id), p: pos, d: pos.d, place: pos.letter + pos.octave, a: a ? 1 : 0, midi: pos.naturalMidi + (a === "#" ? 1 : a ? -1 : 0) } : null; };
    const wideOf = (l, marks) => RX_ROW_ENDS + (l.length - 1) * (l.length > 6 ? 6 : 15) + l.reduce((a, x) => a + 13 + (x.a ? 16.1 : 0), 0) + (marks ? marks * 11 + 6 : 0) <= room;
    const spare = rxSpare("n", asked, o.s).filter(id => rxFacet(id) === "note" && rxInView(id, o.s)).map(at).filter(Boolean), used = {};
    // something known on the same staff that the row hasn't got, near the rest of it, and not the same one every time
    const fill = (l, n, ok, marks) => {
      while (l.length < n) {
        const mid = l.length ? l.reduce((a, x) => a + x.d, 0) / l.length : 4, can = spare.filter(x => !l.some(y => y.place === x.place) && (!l.length || l.some(y => y.p.clef === x.p.clef)) && (!ok || ok(x)));
        const got = rxDraw(can.map(x => ({ x, w: (rxShaky(x.id) ? 2.2 : rxResting(x.id) ? 0.5 : 1) / (1 + (used[x.id] || 0)) / (1 + Math.max(0, Math.abs(x.d - mid) - 5) * 0.6) }))); if (!got || !wideOf(l.concat(got.x), marks)) break;
        used[got.x.id] = (used[got.x.id] || 0) + 1; l.push(got.x);
      }
      // with nothing else to put there, what is asked comes round a second time
      const own = l.slice(); for (let k = 0; l.length < Math.min(n, 4) && own.length > 1; k++) l.push(Object.assign({}, own[k % own.length], { again: 1 }));
      return l;
    };
    const put = (l, ks) => { const as = {}; l.forEach(x => (x.as || []).forEach(([id, how]) => { as[id] = how; })); out.push({ k: "line", id: `row:n|${ks || "C"}|${rxTune(l).map(x => x.w).join()}`, as }); };
    const plain = want.filter(w => rxFacet(w.id) !== "ksr").map(w => Object.assign(at(w.id), { as: [[w.id, w.as]] })).filter(x => x.p);
    // reading in a key: its signature, and among the notes one or two that it changes
    want.filter(w => rxFacet(w.id) === "ksr").forEach(w => {
      const ks = rxKey(w.id), alt = KEY_SIGS[ks].alter, marks = Object.keys(alt).length, by = ["treble", "bass"].map(c => spare.filter(x => x.p.clef === c && alt[x.p.letter])), pick = by[0].length && (by[1].length < 2 || Math.random() < 0.6) ? by[0] : by[1];
      if (!pick.length) { out.push({ k: w.as, id: w.id }); return; }
      const l = rxMix(pick).slice(0, marks > 3 ? 2 : 1).map((x, i) => Object.assign({}, x, { midi: x.midi + alt[x.p.letter], as: i ? [] : [[w.id, w.as]] }));
      for (let i = plain.length - 1; i >= 0 && l.length < 4; i--) { const x = plain[i]; if (!x.a && x.p.clef === l[0].p.clef && !alt[x.p.letter]) l.push(plain.splice(i, 1)[0]); }
      put(fill(l, 5, x => !alt[x.p.letter], marks), ks);
    });
    // the rest by staves; a few from each go together
    const parts = ["treble", "bass"].map(c => plain.filter(x => x.p.clef === c)), few = parts[0].length && parts[1].length && parts[0].length + parts[1].length <= most && Math.min(parts[0].length, parts[1].length) < 3;
    const sets = (few ? [plain] : parts).filter(l => l.length).map(l => {
      const rows = Array.from({ length: Math.ceil(l.length / most) }, () => []);
      rxMix(l).sort((a, b) => b.a - a.a).forEach(x => { let r = rows.filter(q => q.length < most && !q.some(y => y.place === x.place) && wideOf(q.concat(x))).sort((a, b) => a.length - b.length || a.filter(y => y.a).length - b.filter(y => y.a).length)[0]; if (!r) rows.push(r = []); r.push(x); });
      return rows;
    });
    // one or two with too little else known on their staff to make a line of join a line on the other staff
    sets.forEach((rows, i) => {
      const r = rows[0], to = sets[1 - i]; if (!to || rows.length !== 1 || r.length > 2 || r.length + spare.filter(x => x.p.clef === r[0].p.clef && !r.some(y => y.place === x.place)).length > 3) return;
      const q = to.filter(z => z.length && z.length + r.length <= most && wideOf(z.concat(r))).sort((a, b) => a.length - b.length)[0]; if (q) { q.push(...r); rows.length = 0; }
    });
    sets.flat().forEach(r => put(fill(r, spare.length > 8 ? 5 : 4)));
    return out;
  }

  // every row of four that can be made of these, from the songs and from the table, as [words, weight]
  function rxRowsOf(words) {
    const names = new Set(words.filter(w => !/\//.test(w))), all = new Set(words), out = [];
    rxHits().forEach(h => h.rows.forEach(keys => rxHitWays(keys, names).forEach(l => out.push([l, h.w]))));
    ["major", "minor", "near"].forEach(mode => RX_ROW_KEYS[mode === "near" ? "major" : mode].forEach(([root]) => RX_ROWS[mode].forEach(([w, pat]) => {
      const l = pat.split(" ").map(d => rxDegree(root, d)); if (l.every(x => all.has(x)) && new Set(l).size > 2) out.push([l, w / 5]);
    })));
    return out;
  }
  // four that go together, for chords that no song on the list has side by side: as many of one key as there are
  const rxScaleOf = (k) => new Set([0, 2, 4, 5, 7, 9, 11].map(x => (x + k) % 12));
  function rxMadeRow(ask, spare, fits, n) {
    const tones = (w) => RX_CHORD[w.split("/")[0]].tones.map(t => t[3] % 12), inKey = (w, k) => { const sc = rxScaleOf(k); return tones(w).every(t => sc.has(t)); };
    let home = 0, top = -1; for (let k = 0; k < 12; k++) { const v = ask.filter(w => inKey(w, k)).length + Math.random() * 0.5 + (spare.some(w => inKey(w, k)) ? 0.3 : 0); if (v > top) { top = v; home = k; } }
    const near = (l) => rxMix(l).sort((a, b) => inKey(b, home) - inKey(a, home)), l = near(ask).slice(0, n); let more = near(spare.filter(w => !l.includes(w)));
    while (l.length < n && more.length) { const w = more.shift(); if (fits(l.concat(w))) l.push(w); }
    if (l.length < n) near(ask.filter(w => !l.includes(w))).forEach(w => { if (l.length < n) l.push(w); });
    for (let k = 0; l.length < Math.min(4, n) && l.length > 1; k++) l.push(l[k]);   // nothing else to put there: one comes round again
    while (l.length > 3 && !fits(l)) l.pop();
    // no chord twice running, nor two built on the same note if it can be helped
    let best = null; for (let k = 0; k < 40; k++) { const q = rxMix(l), c = q.reduce((a, w, i) => a + (i && w === q[i - 1] ? 9 : i && w.match(/^[A-G][#b]?/)[0] === q[i - 1].match(/^[A-G][#b]?/)[0] ? 2 : 0), 0) + (q[0] === q[q.length - 1] ? 0 : Math.random() * 0.5); if (!best || c < best.c) best = { c, q }; }
    return best.q;
  }
  /* o.side: a hand or a staff to put them on. o.same: the one they were on last, for one that was missed; otherwise the other one, so that both take their
     turn. o.s: the lesson they are for. */
  function rxChordAsks(kind, want, asked, o) {
    if (!want.length) return [];
    const left = new Map(want.map(w => [rxWord(w.id), w])), spare = rxSpare(kind, asked, o.s).map(rxWord), fits = rxRowFits, out = [], used = {}, made = o.s ? o.s.made || (o.s.made = {}) : {};
    const cand = rxRowsOf([...left.keys(), ...spare]).filter(([l]) => l.some(w => left.has(w)) && fits(l));
    while (left.size) {
      // the last four or fewer go together, whether or not a song has them; before that a row from a song has to take care of three
      const words = [...left.keys()], need = left.size <= 4 ? left.size : 3; let best = null;
      cand.forEach(([l, w]) => { const hit = new Set(l.filter(x => left.has(x))).size; if (hit < need) return; const v = hit * 10 + Math.min(4, w) + Math.random() * 4 - l.reduce((a, x) => a + (left.has(x) ? 0 : used[x] || 0), 0) * 2 - 8 * (made[l.join()] || 0); if (!best || v > best.v) best = { v, l }; });
      // no row comes a second time in a lesson if there is another way to put it
      let l = best ? best.l : null; for (let k = 0; k < 6 && (!l || (made[l.join()] && k)); k++) l = rxMadeRow(words, spare, fits, 4);
      const as = {}, ids = [];
      l.forEach(w => { const q = left.get(w); if (q) { as[q.id] = q.as; ids.push(q.id); left.delete(w); } used[w] = (used[w] || 0) + 1; });
      if (!ids.length) break;
      made[l.join()] = (made[l.join()] || 0) + 1;
      out.push({ k: "line", id: `row:${kind}|${rxRowSide(kind, ids, l, o)}|${l.join()}`, as });
    }
    return out;
  }
  const rxLowMet = (w) => { const p = rxPosForKey(`bass:${rxWordTones(w)[0][0]}3`); return !!p && !!rxSt("note:" + p.id); };
  // the hand a row of names is for, or the staff a row of chords stands on
  let rxSideTurn = 0;
  function rxRowSide(kind, ids, words, o) {
    const sts = ids.map(id => rxSt(id) || {}), turn = rxSideTurn++ % 2;
    if (kind === "c") {
      if (words.some(w => /\//.test(w))) return "r";
      if (o.side) return o.side;
      const r = sts.filter(st => st.h === "r").length, l = sts.filter(st => st.h === "l").length; return (r === l ? turn : r > l !== !!o.same) ? "l" : "r";
    }
    // the bass staff once the bottom notes have been met there; and what is new today is met on the treble staff first
    if (o.side === "" || !words.every(rxLowMet)) return "";
    if (o.side) return o.side;
    if (sts.some(st => !st.stage)) return "";
    const t = sts.filter(st => st.c === "treble").length, b = sts.filter(st => st.c === "bass").length; return (t === b ? turn : t > b !== !!o.same) ? "b" : "";
  }
  // whether a note can be put in without the page having to be drawn smaller than the rest of the lesson
  function rxInView(id, s) { const v = (s && s.view) || RX_LESSON_VIEW, p = POS_BY_ID[rxKey(id).split(":")[0]], y = p && rxNoteY(p); return !!p && y - 13 >= v[0] && y + 13 <= v[1]; }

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
        const note = a ? tupleToStaveNoteItem(pos.clef, rxNoteTuple(pos.letter, pos.octave, up, pos.naturalMidi + up), null) : buildSingleNoteItem(pos, how, false, null);
        return { clef: pos.clef, duration: "q", rxRow: true, rxTell: rxNoteName(note), guidedSubCue: "", notes: [note] };
      });
    }
    if (kind === "s") {
      pk.clef = how === "b" ? "bass" : "treble";
      return l.map(x => {
        const [c, n] = x.split("/"), at = n ? `ivs:${c}|${n}` : "chs:" + c, col = rxBuild(at, false, { clef: pk.clef })[0];
        // while it is being taught any octave will do, and it says what gives it away
        const show = pk.kind === "study" ? { rxAnyOctave: true, rxBass: !!n, guidedSubCue: n ? rxGapSay(c) : l.some(y => y.startsWith(c + "/")) ? `${rxNice(c.match(/^[A-G][#b]?/)[0])} at the bottom, the way you know it.` : rxSpotSay(c) } : {};
        return Object.assign(col, { rxRow: true, rxTell: n ? rxShortLabel(at) : RX_CHORD[c].symbol }, show);
      });
    }
    pk.hand = how;
    return l.map(x => { const [c, n] = x.split("/"), col = rxBuild(n ? `inv:${c}|${n}` : "chy:" + c, false, { hand: how })[0]; return Object.assign(col, { duration: "w", rxRow: true, rxName: n ? rxShortLabel(`inv:${c}|${n}`) : RX_CHORD[c].symbol }); });
  }
  // a column of a row is done: how long it took, and whether it was right the first time
  function rxRowMark(now, clean) {
    const c = rxMem.s && rxMem.s.cur; if (!c || c.kind !== "row" || c.done) return;
    c.marks = c.marks || []; c.marks.push({ ok: clean, ms: now - (c.markAt || Math.max(c.dealt || 0, c.t0 || 0)), got: c.slip }); c.markAt = now; c.slip = null;
  }
  /* What a row changes. A place that was asked for in earnest is marked just as if it had been asked alone (rxMark), with the time from the note before it.
     Anything else that was right in it has been practised, unless it is waiting for its own test, which it goes on waiting for; and anything else that was
     missed is asked a little later, and again tomorrow if it had been passed. What has held a week is waiting out its four, and being asked would start them
     again. One slip in passing can be the hand, so it only comes round in the next rows; a second slip in the same lesson is taken at its word. */
  const RX_ROW_LOOK = 1200;   // the first one waits while you look the row over, so that much of its time isn't counted
  function rxRowDone(s, c) {
    const m = rxM(), now = Date.now(), next = now + RX_NEXT_DUE_H[1] * 3600000, as = c.pick.as || {}, had = new Set(), missed = []; c.gone = []; c.rts = [];   // gone: memorized with this answer; rts: how long each note took that was right
    rxRowIds(c.id).forEach((l, i) => {
      const mk = c.marks[i] || { ok: false, ms: 0 }, taps = c.tap && currentCols[i] ? RX_HOP * (currentCols[i].notes.length - 1) : 0, ms = Math.max(150, mk.ms - taps - (i ? 0 : RX_ROW_LOOK)), rt = ms + RX_RT_PAD;
      if (mk.skip) { l.forEach(id => { if (!had.has(id) && as[id]) { had.add(id); rxRowSkipped(s, id, as[id]); } }); return; }
      if (mk.ok && i && rxFacet(l[0]) === "note") c.rts.push(Math.round(rt));
      // a note the key signature changes: played without the sharp or flat, it is the key that slipped; any other key, the note
      if (!mk.ok && l.length > 1) { const p = POS_BY_ID[rxKey(l[0])]; l = mk.got != null && (mk.got - p.naturalMidi) % 12 ? [l[0]] : [l[1]]; }
      l.forEach(id => {
        const how = had.has(id) ? "" : as[id] || "", st = m.items[id], mid = [rxItemMid(id)];
        if (!mk.ok || ms > 1.6 * (rxFastLimit(id, mid) - RX_RT_PAD)) s.halt[id] = 1;   // missed, or found but only after a stop
        if (how) {
          had.add(id); const was = st ? st.stage || 1 : 0, x = { id, ok: mk.ok, fast: mk.ok && rt <= (how === "exam" ? rxFastLimit(id, mid) : rxTestLimit(id, mid, was || 1) + (how === "sure" ? 500 : 0)), rt, wrong: mk.got == null ? [] : [mk.got] };
          if (how === "ask") x.step = { last: true, misses: 0 };
          if (how === "again") { const k = s.steps.findIndex(y => y.id === id); x.step = k < 0 ? { again: true, misses: 0 } : s.steps.splice(k, 1)[0]; }
          rxMark(s, x.step ? "step" : how, x);
          const now4 = m.items[id]; if (!now4) return;
          if (c.pick.hand && /^(chy|inv):/.test(id)) now4.h = c.pick.hand;
          if (c.pick.clef && /^(chs|ivs):/.test(id)) now4.c = c.pick.clef;
          if (mk.ok) rxMemRecordRt(id, mid, rt); else { missed.push(id); rxLogMix(id, rxRowHeard(c, i)); }
          if (was < 4 && (now4.stage || 1) === 4) c.gone.push(id);
        } else if (st && mk.ok) {
          if (!rxResting(id)) { st.lastSeen = now; if ((st.stage || 1) === 1) st.due = Math.max(st.due || 0, next); }
        } else if (st) {
          s.slips[id] = (s.slips[id] || 0) + 1;
          if ((st.stage || 1) >= 3 && s.slips[id] < 2) return;
          missed.push(id); rxSoon(s, id, 3 + missed.length);
          if ((st.stage || 1) >= 2) rxAskSoon(st, next);
        }
      });
    });
    return [...new Set(missed)];
  }
  // a place that was misheard: a test in it stays due, and in an exam or a test you asked for it comes back at the end. Anything else is asked again soon
  function rxRowSkipped(s, id, how) {
    if (how === "exam") s.exam.queue.push({ k: "exam", id });
    else if (s.only && (how === "own" || how === "test")) s.only.queue.push({ k: "own", id });
    else if (how === "ask" || how === "again") { s.steps = s.steps.filter(x => x.id !== id); rxSoon(s, id, 3); }
  }
  // what was heard in a place where something else belonged: a chord by its name, or the key
  function rxRowHeard(c, i) {
    const mk = c.marks[i], col = currentCols[i], said = mk && mk.keys && mk.keys.length > 2 && col ? rxKeysSaid(col, mk.keys) : null;
    return said && said.known ? said.known.symbol || said.said : mk ? mk.got : null;
  }
  // what was played instead: “You played A for G and left out E.”
  function rxRowSlips(c) {
    const scale = c.kind !== "row", [kind, how, list] = scale ? ["scale", getCurrentKeySigId(), ""] : rxKey(c.id).split("|"), l = list.split(","), flats = (KEY_SIGS[how] || KEY_SIGS.C).type === "flat", wrong = [], out = [];
    c.marks.forEach((m, i) => {
      if (m.ok || m.skip) return;
      const col = currentCols[i];
      if (scale) {   // in a scale for both hands, which hand it was
        const n = m.got == null ? col.notes[0] : col.notes.reduce((a, b) => Math.abs(b.midi - m.got) < Math.abs(a.midi - m.got) ? b : a), name = rxNoteName(n);
        if (m.got == null) { if (m.out) out.push(name); } else wrong.push(`${rxWrongName(m.got, name, flats)} for ${name}${col.notes.length > 1 ? ` in the ${n === col.notes[0] ? "left" : "right"} hand` : ""}`);
        return;
      }
      const asked = kind === "n" ? rxNoteName(col.notes[0]) : col.rxTell || col.rxName;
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
  // a line or a scale that has been played to the end, and the first place in it that was missed
  function rxLineOver() {
    const c = rxPlaying === "lesson" && !rxMemRhythm && rxMem.s && rxMem.s.cur; if (!c || !c.done || currentCols.length < 3 || !currentCols.every(q => q.notes.every(n => n.solved))) return null;
    return { study: c.kind === "study", miss: c.kind === "study" ? -1 : (c.marks || []).findIndex((x, i) => x && !x.ok && !x.skip && !!currentCols[i]) };
  }
  const rxRowName = (id) => rxFacet(id) === "ksr" ? `the key of ${rxNice(rxKey(id))}` : rxFacet(id) === "note" ? rxPosName(id) : rxShortLabel(id).replace(/ (chord|on the staff)$/, "");
  function rxRowSay(s, c, missed) {
    const n = c.marks.filter(x => !x.skip).length, right = c.marks.filter(x => x.ok).length; if (right === n) return ["Right", ""];
    const names = [...new Set(missed.map(rxRowName))], slips = rxRowSlips(c), up = (t) => t[0].toUpperCase() + t.slice(1), when = missed.some(id => s.steps.some(x => x.id === id)) ? "in a moment" : "tomorrow";
    const back = !names.length ? "" : names.length === 1 && slips && !/ and /.test(slips) && !/^the key/.test(names[0]) ? `It comes back ${when}.` : up(`${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} come` : `${names[0]} comes`} back ${when}.`);
    return [`${right} of ${n}`, [slips, back].filter(Boolean).join(" ")];
  }

  /* ---------- chords by name ---------- */
  function muSym(x, y, name, size, c) {
    const part = (p) => { const m = p.match(/^([A-G])([♯♭]?)(maj|dim|m)?(.*)$/); if (!m) return rxEsc(p); let o = m[1], dy = 0; const add = (t, k, up) => { o += `<tspan font-size="${muN(size * k)}" dy="${muN(dy - up * size)}" dx="${muN(size * 0.03)}">${t}</tspan>`; dy = up * size; }; if (m[2]) add(m[2], 0.52, 0.36); if (m[3]) add(m[3], m[3] === "m" ? 0.64 : 0.46, 0); if (m[4]) add(rxEsc(m[4]), 0.52, 0.36); return o + (dy ? `<tspan dy="${muN(dy)}">&#8203;</tspan>` : ""); };
    return `<text x="${muN(x)}" y="${muN(y)}" font-size="${muN(size)}" font-weight="600" text-anchor="middle" letter-spacing="-.02em" fill="${muV(c)}">${name.split("/").map(part).join(`<tspan font-weight="300">/</tspan>`)}</text>`;
  }
  /* What is in a row has its name over the staff, as on a lead sheet. Asked by name, the names are there from the start and each chord is written
     under its name as it is played; asked on the staff, the notes or chords are there and each gets its name as it is played. On a page that teaches
     both are there from the start. One size for the row, as large as leaves air between any two names. */
  const rxShowing = () => { const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur; return !!c && c.kind === "study" && rxFacet(c.id) === "row"; };   // a page that teaches
  const RX_NAME_Y = 37;   // the line the names stand on, in the drawing's units: over the highest flat a chord has
  function rxRowNames(svg, xs, right) {
    const cols = currentCols, asked = !!cols[0].rxName, show = rxShowing(), told = (c, i) => show || c.notes.every(q => q.solved) || (i === activeColIdx && !!rxAns), g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "row-names"); g.setAttribute("stroke", "none"); svg.appendChild(g);
    const tone = (c, i) => c.notes.every(q => q.solved) ? c.rxMiss ? "no" : "ok" : show ? i === activeColIdx ? "new" : "ink" : i !== activeColIdx ? "wait" : asked ? "ink" : "blue";
    const draw = (size, at) => { g.innerHTML = cols.map((c, i) => muSym(at[i], RX_NAME_Y, c.rxName || c.rxTell, size, tone(c, i))).join(""); return [...g.children].map(t => t.getBBox().width); };
    const w = draw(25, xs), size = 25 * Math.min(1, ...xs.slice(1).map((x, i) => (x - xs[i]) / ((w[i] + w[i + 1]) / 2 + 8)));
    draw(size, xs.map((x, i) => Math.min(x, right - 4 - w[i] * size / 50)));   // the last of them stays on the page
    if (!asked) [...g.children].forEach((t, i) => { if (!told(cols[i], i)) t.remove(); });
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", cols.map((c, i) => `${asked || told(c, i) ? c.rxName || c.rxTell : c.notes.length > 1 ? "A chord" : "A note"}${c.notes.every(q => q.solved) ? c.rxMiss ? ", missed" : ", played" : i === activeColIdx ? ", now" : ""}`).join("; "));
  }
