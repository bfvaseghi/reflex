  /* =====================================================================
     THE DAY'S LESSON
     Five parts, always in this order. Each is a list of named things, and is over when the list is:
       bring back   what is due, all kinds mixed, each asked once
       new today    a few things that belong together, each shown or tried, then asked twice more with others in between
       in songs     chords in rows that songs use, the new ones first, and notes in a row
       rhythm       patterns that are due and new ones, with the beat
       read         lines of music you haven't seen, for the time that is left

     What it rests on:
     - Once a thing has been right a time or two, going over it again the same day does next to nothing for a month from now (Rohrer and
       others 2005; Vaughn, Dunlosky and Rawson 2016). Coming back to it on other days does (Rawson and Dunlosky 2022). So a new thing is
       asked twice after it is shown, and anything due is asked once.
     - One big pile gone through a few times beats small piles gone through many times over, because more comes in between (Kornell 2009). So
       everything new is learned together, some of what is due is mixed in, and nothing comes back before four others have been asked.
     - Pianists kept melodies better when they practised them in mixed order, though one at a time felt better (Abushanab and Bishara 2013).
     Time that is left over goes to reading, which is new every time, and never to asking the same things again.
     ===================================================================== */
  const RX_PART = { back: "Bring back", fresh: "New today", songs: "In songs", rhythm: "Rhythm", read: "Read" }, RX_PART_ORDER = ["back", "fresh", "songs", "rhythm"];
  const RX_GAPS = [4, 10];      // how many questions go by before a new thing is asked again, and then once more
  const RX_DAY_MOST = 24;       // new things in one day, however many lessons it has
  const rxIsRh = (id) => rxFacet(id) === "rh";
  function rxNewToday() { const d = rxM().daily; return d.date === rxMemToday() ? d.newCount || 0 : 0; }

  /* ---------- what you know already ----------
     The check at the start, or two of a kind known in a row in a lesson, says that the rest of that kind is probably known as well. Those are
     not taught. A few are asked in each lesson until every one has shown it. */
  function rxSureMap() { const m = rxM(); return m.surely || (m.surely = {}); }
  function rxSure(id) { return !!rxSureMap()[id] && !rxSt(id); }
  function rxSureIds() { return Object.keys(rxSureMap()).filter(id => RX_GROUP_OF[id] && !rxSt(id) && rxTopicReady(id)); }
  // the kind a thing is known by: its family, and for notes whether it is on the staff or beyond it
  function rxSureKin(id) { const g = RX_GROUP_OF[id], out = rxFacet(id) === "note" ? /^N[1-4]$/.test(g.id) ? "" : g.id : ""; return Object.keys(RX_GROUP_OF).filter(x => rxFamily(x) === rxFamily(id) && rxTrackOpen(RX_GROUP_OF[x].track) && (rxFacet(x) !== "note" || (/^N[1-4]$/.test(RX_GROUP_OF[x].id) ? "" : RX_GROUP_OF[x].id) === out)); }
  function rxMarkSure(ids) { const map = rxSureMap(), no = (rxM().check || {}).no || {}; ids.forEach(id => { if (RX_GROUP_OF[id] && !rxSt(id) && !no[id]) map[id] = 1; }); }

  /* Whether a thing has got as far as stage s. What was known before it was taught has lasted long enough already; and when due is given, before
     a lesson, what is asked today is taken to pass. */
  function rxGotTo(id, s, due) {
    const st = rxSt(id); if (!st) return s <= 3 && rxSure(id);
    return rxPeak(id) >= s || (s <= 3 && !!st.knew) || (s === 2 && !!due && due.has(id) && !st.fails);
  }
  // a group can start once the one before it is known: all of it, or all but one of three or more, so that one stubborn thing doesn't hold up the
  // rest. Single notes don't lean on one another, so those only have to have been met
  function rxOpenAhead(g, due, out) {
    if (rxGroupOpen(g)) return true;
    if (!rxTrackOpen(g.track)) return false;
    const f = rxFacet(g.items[0]), same = RX_GROUPS.filter(x => x.track === g.track && rxFacet(x.items[0]) === f), prev = same[same.indexOf(g) - 1], met = (id) => !!rxSt(id) || rxSure(id) || (out || []).includes(id);
    if (prev && (f === "note" ? !prev.items.every(met) : prev.items.filter(id => !rxGotTo(id, 2, due)).length > (prev.items.length >= 3 ? 1 : 0))) return false;
    return g.needs.concat(...g.items.map(rxItemNeeds)).every(([id, s]) => rxNeedMet(id, s));
  }

  /* ---------- what is new today ----------
     Things are learned in sets that belong together, so that a day has a few names to it: three chords, four notes, a scale. Chords by name and
     notes come every day; the other kinds take turns, whichever has waited longest first. */
  const RX_LANES = [
    { n: 3, gap: 1, first: 2, of: (g) => /^CS/.test(g.id) },
    { n: 4, gap: 1, first: 1, of: (g) => g.track === "notes" },
    { n: 2, gap: 2, of: (g) => g.track === "rhythm" },
    { n: 3, gap: 2, of: (g) => g.track === "chords" && !/^CS/.test(g.id) },
    { n: 2, gap: 3, of: (g) => g.track === "scales" },
    { n: 3, gap: 2, of: (g) => g.track === "accidentals" },
    { n: 3, gap: 2, of: (g) => g.track === "keys" },
    { n: 3, gap: 3, of: (g) => g.track === "intervals" }
  ];
  const rxNewSec = (id) => 3 * rxPace()[rxBlockOf(id)] + 3;   // shown or tried, then asked twice
  function rxFreshPick(most, secs, due) {
    const today = rxDayNo(rxMemToday()), left = (g) => g.items.filter(id => !rxSt(id) && !rxSure(id));
    const lanes = RX_LANES.map((l, i) => {
      const gs = RX_GROUPS.filter(l.of), days = gs.flatMap(g => g.items).map(rxSt).filter(st => st && st.introDay && !st.knew).map(st => rxDayNo(st.introDay)), last = days.length ? Math.max(...days) : null;
      const g = gs.find(x => left(x).length && !rxTrackDone(x.track) && rxOpenAhead(x, due));
      // chords and notes go before the rest, and whichever of the two has waited longer goes first, so a day with little room takes them by turns
      return { l, g, gs, w: (l.first ? 100 + l.first / 2 : 0) + (last == null ? 3 - i / 10 : (today - last) / l.gap) };
    }).filter(x => x.g && x.w > 0).sort((a, b) => b.w - a.w);
    const out = []; let sec = 0;
    lanes.forEach(({ l, g, gs }) => {
      let ids = left(g);
      // the last note or two of a set go with the first of the next, and a chord left on its own goes with the next three
      const next = l.first && ids.length < l.n && gs.slice(gs.indexOf(g) + 1).find(x => left(x).length), more = next && rxOpenAhead(next, due, ids) ? left(next) : [];
      if (l.first === 1) ids = ids.concat(more.slice(0, l.n - ids.length)); else if (l.first === 2 && ids.length + more.length <= l.n + 1) ids = ids.concat(more);
      let k = ids.length <= l.n + 1 ? ids.length : l.n;
      if (out.length + k > most + 1) k = most - out.length;
      while (k > 0 && out.length && sec + ids.slice(0, k).reduce((a, id) => a + rxNewSec(id), 0) > secs) k--;
      if (k < Math.min(2, ids.length)) return;
      ids.slice(0, k).forEach(id => { out.push(id); sec += rxNewSec(id); });
    });
    return out;
  }

  /* ---------- the plan ----------
     Worked out from the record alone, so what Today says is what the lesson holds. */
  let rxPlanHas = { at: "", plan: null };
  function rxMakePlan(more) {
    const m = rxM(), at = `${more ? 1 : 0}|${rxMemToday()}|${rxLessonMins()}|${rxPlanMark(m)}`;
    if (rxPlanHas.at !== at) rxPlanHas = { at, plan: rxWorkOut(more) };
    return rxPlanHas.plan;
  }
  // changes whenever anything on the record does
  function rxPlanMark(m) { let h = state.rhythmOn ? 5 : 0, n = 0; Object.keys(m.items).forEach(id => { const st = m.items[id]; n++; h = (h * 31 + (st.stage || 1) * 7 + Math.round((st.due || 0) / 60000) + (st.fails || 0)) % 2147483647; }); const d = rxM().daily; return `${n}|${h}|${d.date}${d.newCount}|${Object.keys(m.surely || {}).length}|${m.check ? 1 : 0}|${new Date().getHours()}`; }
  function rxWorkOut(more) {
    const now = Date.now(), T = (more ? Math.min(8, rxLessonMins()) : rxLessonMins()) * 60, pace = rxPace(), ex = more ? null : rxExamToday(), inExam = new Set(ex && ex !== "final" ? rxTrackItems(ex) : []);
    const cost = (ids, k) => ids.reduce((a, id) => a + pace[rxBlockOf(id)], 0) * (k || 1), due = rxDueIds(now).filter(id => RX_GROUP_OF[id] && !inExam.has(id));
    const exam = ex ? (ex === "final" ? RX_FINAL_N : rxTrackItems(ex).length) * (ex === "rhythm" || ex === "scales" ? 9 : 4) : 0;
    const room = Math.max(0.3 * T, T - exam), reads = rxReadReady(), fine = !ex && rxLoad(true).ok, spare = RX_DAY_MOST - rxNewToday();
    const tRead = ex === "final" ? 90 : reads ? Math.max(76, 0.35 * room) : 0, tSongs = 0.17 * room, tBack = room - tRead - tSongs - (fine ? 0.2 * room : 0);
    // what is due, and when that is more than there is time for, first what is still likeliest to be remembered: a day late costs most there, and what
    // has already slipped loses little by waiting. More of it stays known that way than the other way round
    let back = due; const again = 1.2;
    if (cost(due, again) > tBack) {
      const l = due.map(id => [id, rxRecall(id, now)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); let sec = 0;
      back = l.filter(id => (sec += cost([id], again)) <= tBack);
    }
    const late = due.length - back.length, off = ex ? [] : rxSureIds().slice(0, 12); while (off.length && cost(back, again) + cost(off) > tBack) off.pop();
    const want = Math.max(6, Math.min(14, Math.round(T / 60 * 0.85))), most = !fine ? 0 : Math.min(spare, late > 10 ? 0 : late || due.length > 36 ? Math.min(4, want) : due.length > 24 ? Math.round(0.7 * want) : want);
    const fresh = most > 0 ? rxFreshPick(most, room - tRead - tSongs - cost(back, again) - cost(off), new Set(back)) : [];
    // rows: of chords from three chords on, of notes from twelve. The fewer there are to make them from, the fewer rows
    const met = (re) => Object.keys(rxM().items).concat(fresh).filter(id => re.test(id)).length, nCh = met(/^chy:/), nNo = met(/^note:/), rowSec = Object.assign({ read: 8, play: 11 }, rxTeacher().rowPace || {});
    const chords = nCh < 3 ? 0 : Math.min(nCh < 6 ? 2 : nCh < 9 ? 4 : nCh < 15 ? 10 : 14, Math.max(1, Math.round((nNo < 12 ? 1 : 0.7) * tSongs / rowSec.play))), notes = nNo < 12 ? 0 : Math.min(nNo < 20 ? 2 : 4, Math.round((chords ? 0.3 : 1) * tSongs / rowSec.read));
    const rh = (l) => l.filter(rxIsRh), one = (l) => l.filter(id => !rxIsRh(id));
    const p = { more: !!more, ex, due: due.length, late, wait: !fine && !ex, back: one(back), off: one(off), fresh: one(fresh), rh: rh(back).concat(rh(off)), freshRh: rh(fresh), rows: { c: chords, n: notes }, lines: 0 };
    p.sec = { exam, back: cost(p.back, again) + cost(p.off), fresh: p.fresh.reduce((a, id) => a + rxNewSec(id), 0), songs: chords * rowSec.play + notes * rowSec.read, rhythm: cost(p.rh, again) + p.freshRh.reduce((a, id) => a + rxNewSec(id), 0), read: 0 };
    const spent = Object.values(p.sec).reduce((a, x) => a + x, 0);
    if (ex === "final") { if (state.rhythmOn) p.sec.read = 90; else if (reads) p.sec.read = (p.lines = 2) * rxReadSec(); }
    else if (reads || (fresh.some(id => /^note:/.test(id)) && rxReadWith(fresh))) { p.lines = more ? 2 : Math.max(2, Math.min(rxLinesMost(nNo), Math.round(0.5 * T / rxReadSec()), Math.round((T - spent) / rxReadSec()))); p.sec.read = p.lines * rxReadSec(); }
    p.total = spent + p.sec.read; p.mins = Math.max(1, Math.round(p.total / 60));
    p.songs = p.fresh.length ? rxSongsSay(p.fresh, true) : "";   // said once, before the lesson, so it doesn't change halfway through
    return p;
  }

  // lines in a lesson, at most: with five notes to read there are only so many tunes before they all sound alike
  function rxLinesMost(notes) { return notes < 8 ? 6 : notes < 14 ? 10 : 24; }

  /* ---------- a lesson begins ---------- */
  // spread through one another as evenly as they go, so no kind comes in a lump
  function rxSpread(ids) {
    const kind = (id) => { const f = rxFacet(id); return /^(chy|chs|inv)$/.test(f) ? "ch" : /^(rd|inm|ear)$/.test(f) ? "iv" : /^ks/.test(f) ? "ks" : f; }, by = {};
    ids.slice().sort(() => Math.random() - 0.5).forEach(id => (by[kind(id)] = by[kind(id)] || []).push(id));
    return Object.values(by).flatMap(l => { const at = Math.random(); return l.map((id, i) => [(i + 0.15 + 0.7 * at) / l.length, id]); }).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  // the new things in the order they come: the sets side by side, each in its own order, and the chords early enough to be ready for the rows
  function rxSideBySide(ids) {
    const by = {}, named = (id) => /^CS/.test(RX_GROUP_OF[id].id); ids.forEach(id => { const g = RX_GROUP_OF[id].track + (named(id) ? "" : "2"); (by[g] = by[g] || []).push(id); });
    return Object.values(by).flatMap((l, j) => l.map((id, i) => [named(id) ? (i + 0.1) * 0.7 / l.length : (i + 0.3 + j * 0.1) / l.length, id])).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  function rxDaySet(s, plan) {
    Object.assign(s, { plan, part: "back", tests: rxSpread(plan.back), offs: rxSpread(plan.off), fresh: rxSideBySide(plan.fresh), rhythm: plan.rh.slice(), freshRh: plan.freshRh.slice(), rowsC: plan.rows.c, rowsN: plan.rows.n, run: 0 });
    // a third of what is due, eight at most, waits to go between the new things
    s.hold = plan.fresh.length ? Math.min(8, plan.fresh.length, Math.floor((plan.back.length + plan.off.length) / 3)) : 0;
  }

  /* ---------- the next question ---------- */
  const rxStep = (x) => ({ id: x.id, kind: "step", step: x });
  function rxNewPick(id, from) {
    const ch = rxM().check || {}, sure = rxSure(id), fam = rxFamily(id);
    // somebody who knew none of a kind at the check is shown the first few of it, not asked
    const cold = (ch.no || {})[id] || ((ch.none || {})[fam] && rxKin(id).filter(x => rxPeak(x) >= 2).length < 3);
    return { id, kind: sure || (!cold && rxCanTry(id)) ? "try" : "study", sure, from };
  }
  // what is due, and in among it what you probably know
  function rxNextBack(s) {
    const a = s.tests.length, b = s.offs.length, near = (id) => !(rxFacet(id) === "note" && s.lastNote && (() => { const p = POS_BY_ID[rxKey(id)]; return p && p.clef === s.lastNote.clef && Math.abs(p.d - s.lastNote.d) <= 1; })());
    const from = b && Math.random() * (a + b) >= a ? s.offs : s.tests, k = Math.max(0, from.slice(0, 4).findIndex(id => id !== s.lastId && near(id))), id = from.splice(k, 1)[0];
    return from === s.tests ? { id, kind: "test" } : { id, kind: "try", sure: true, from: "offs" };
  }
  function rxDayPick(s) {
    if (s.teach) { const id = s.teach; s.teach = ""; if (!rxSt(id)) return { id, kind: "study" }; }   // tried and not known: now it is shown
    for (let guard = 0; guard < 12 && s.part; guard++) {
      const rhythm = s.part === "rhythm", steps = s.steps.filter(x => rxIsRh(x.id) === rhythm).sort((a, b) => a.at - b.at), last = (s.recent || []).slice(rhythm ? -1 : -3), ready = steps.filter(x => x.at <= s.n && !last.includes(x.id));
      if (s.part === "back") {
        if (ready.length) return rxStep(ready[0]);
        if (s.tests.length + s.offs.length > s.hold) return rxNextBack(s);
      } else if (s.part === "fresh") {
        if (ready.length) return rxStep(ready[0]);
        // five on the go at once, at most
        if (s.fresh.length && new Set(steps.filter(x => !x.last).map(x => x.id)).size < 5) return rxNewPick(s.fresh.shift(), "fresh");
        if (s.tests.length + s.offs.length) return rxNextBack(s);
        if (s.fresh.length) return rxNewPick(s.fresh.shift(), "fresh");
      } else if (s.part === "songs") {
        // up to three answers alone, then a row, for as long as there are both
        const more = s.rowsC + s.rowsN > 0;
        if (ready.length && (s.run < 3 || !more)) { s.run++; return rxStep(ready[0]); }
        const next = steps.find(x => !last.slice(-2).includes(x.id));
        // a row needs its chords to have been right alone, so when there is none to make yet, what is waiting is asked first
        if (more) { const r = rxDayRow(s); if (r) { s.run = 0; return r; } if (!next) s.rowsC = s.rowsN = 0; }
        // whatever is still waiting for its turn is asked now, if anything has come since; otherwise it has had enough for one day
        if (next) return rxStep(next);
      } else if (rhythm) {
        if (ready.length) return rxStep(ready[0]);
        const both = s.rhythm.length && s.freshRh.length, open = new Set(steps.map(x => x.id)).size;
        if (s.rhythm.length && (!both || s.log.length % 2 || open >= 2)) { const id = s.rhythm.shift(); return rxSt(id) ? { id, kind: "test" } : rxNewPick(id, "rhythm"); }
        if (s.freshRh.length && open < 3) return rxNewPick(s.freshRh.shift(), "freshRh");
        const next = steps.find(x => x.id !== s.lastId); if (next) return rxStep(next);
      }
      if (s.part !== "back" && s.part !== "fresh") s.steps = s.steps.filter(x => rxIsRh(x.id) !== rhythm);
      s.part = RX_PART_ORDER[RX_PART_ORDER.indexOf(s.part) + 1] || "";
      if (rhythm) rxRhythmBeat(false);
    }
    return null;
  }
  function rxDayRow(s) {
    const c = s.rowsC && (!s.rowsN || Math.random() * (s.rowsC + s.rowsN) < s.rowsC), first = c ? "play" : "read";
    for (const b of [first, first === "play" ? "read" : "play"]) {
      const left = b === "play" ? "rowsC" : "rowsN"; if (!(s[left] > 0)) continue;
      const r = rxRowPick(s, b); if (r) { s[left]--; return r; }
    }
    return null;
  }

  // a question thrown out before it counted (“Misheard”) goes back to where it came from, after the one that is next there
  function rxPutBack(s, pick, first) {
    if (s.only) return;
    if (pick.kind === "row") { s[rxKey(pick.id)[0] === "n" ? "rowsN" : "rowsC"]++; return; }
    const l = pick.from && s[pick.from]; if (l && !l.includes(pick.id)) l.splice(first ? 0 : 1, 0, pick.id);
  }
  // after time away from a lesson: whatever has been asked or taught since then isn't waiting in it any longer
  function rxDayTidy(s) {
    // a lesson begun while there was still a rhythm step in it goes on without one
    if (!rxHasRhythm() && s.plan) {
      const p = s.plan; s.rhythm = []; s.freshRh = []; p.rh = []; p.freshRh = []; if (p.sec) p.sec.rhythm = 0; if (p.steps) p.steps = p.steps.filter(k => k !== "rhythm");
      s.steps = (s.steps || []).filter(x => !rxIsRh(x.id)); if (s.cur && !s.cur.done && rxIsRh(s.cur.id)) s.cur = null;
    }
    const items = rxM().items, due = new Set(rxDueIds(Date.now()));
    s.tests = (s.tests || []).filter(id => items[id] && due.has(id)); s.rhythm = (s.rhythm || []).filter(id => items[id] ? due.has(id) : rxSure(id));
    s.offs = (s.offs || []).filter(rxSure); ["fresh", "freshRh"].forEach(l => { s[l] = (s[l] || []).filter(id => !items[id]); });
    ["steps", "drill"].forEach(l => { s[l] = (s[l] || []).filter(x => items[x.id]); });
  }

  /* ---------- how far along ---------- */
  function rxDayDone(s) {
    const p = s.plan, steps = (rh) => s.steps.filter(x => rxIsRh(x.id) === rh).length, back = p.back.length + p.off.length, rh = p.rh.length + p.freshRh.length, rows = p.rows.c + p.rows.n;
    const frac = { back: back ? 1 - (s.tests.length + s.offs.length) / back : 1, fresh: p.fresh.length ? Math.max(0, 1 - (3 * s.fresh.length + Math.min(steps(false), 2 * p.fresh.length)) / (3 * p.fresh.length)) : 1,
      songs: rows ? 1 - (s.rowsC + s.rowsN) / rows : 1, rhythm: rh ? Math.max(0, 1 - (s.rhythm.length + 3 * s.freshRh.length + steps(true)) / (p.rh.length + 3 * p.freshRh.length)) : 1 };
    const at = s.part ? RX_PART_ORDER.indexOf(s.part) : 9; RX_PART_ORDER.forEach((k, i) => { frac[k] = i < at ? 1 : i > at ? 0 : Math.max(0, Math.min(1, frac[k])); });
    // the third time round a new thing comes in among the rows, and that part of the bar is full by then
    frac.exam = s.exam ? s.exam.done / Math.max(1, s.exam.n) : 1;
    const L = s.reading; frac.read = L ? L.over ? 1 : (L.i || 0) / Math.max(1, L.n) : 0;
    return frac;
  }
  function rxDayLeft(s) { const f = rxDayDone(s); return Object.keys(s.plan.sec).reduce((a, k) => a + s.plan.sec[k] * (1 - (f[k] == null ? 1 : f[k])), 0); }
  // the name of the part you are in, and which of how many you are at
  function rxPartNow(s) {
    const c = s.cur, live = c && !c.done;
    if (s.only) {
      const o = s.only, name = o.name || RX_TRACK_NAME[o.tr];
      if (o.mode === "row") return [name, `${Math.min(o.rows, o.rowsDone + 1)} of ${o.rows}`];
      if (o.mode === "learn") return [name, `${Math.max(1, Math.min(o.want, o.fresh.length + (live && /^(study|try)$/.test(c.kind) && !rxSt(c.id) ? 1 : 0)))} of ${o.want}`];
      return [name, `${Math.max(1, Math.min(o.n, o.n - o.queue.length))} of ${o.n}`];
    }
    if (s.quiz) return ["What you know", ""];
    if (s.exam && s.phase === "exam") return [rxUp(rxExamName(s.exam.track)), `${Math.min(s.exam.n, s.exam.done + 1)} of ${s.exam.n}`];
    const p = s.plan; if (!p || !s.part || (c && c.kind === "warm")) return ["", ""];
    const n = (of, left) => of ? `${Math.max(1, Math.min(of, of - left))} of ${of}` : "";
    if (s.part === "back") return [RX_PART.back, n(p.back.length + p.off.length, s.tests.length + s.offs.length)];
    if (s.part === "fresh") return [RX_PART.fresh, n(p.fresh.length, s.fresh.length)];
    if (s.part === "songs") return [p.rows.c ? RX_PART.songs : "In a row", n(p.rows.c + p.rows.n, s.rowsC + s.rowsN)];
    return [RX_PART.rhythm, n(p.rh.length + p.freshRh.length, s.rhythm.length + s.freshRh.length)];
  }

  /* ---------- why this, now ---------- */
  function rxAgoSay(ts) { const d = rxDayNo(rxMemToday()) - rxDayNo(formatLocalISODate(new Date(ts))); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 7 ? new Date(ts).toLocaleDateString("en-US", { weekday: "long" }) : d < 12 ? "a week ago" : d < 24 ? `${Math.round(d / 7)} weeks ago` : d < 46 ? "four weeks ago" : d < 320 ? `${["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][Math.round(d / 30.4) - 2]} months ago` : "a year ago"; }
  // worked out once, when the question comes: answering it changes the record it goes by
  function rxWhy() { const c = rxMem.s && rxMem.s.cur; return !c || rxPlaying !== "lesson" ? "" : c.why != null ? c.why : c.why = c.done ? "" : rxWhyNow(rxMem.s, c); }
  function rxWhyNow(s, c) {
    const st = rxSt(c.id);
    if (c.kind === "test" && st) { const ago = rxAgoSay(st.lastSeen || st.intro), on = /^[A-Z]/.test(ago) ? "on " : ""; return st.fails ? `Missed ${on}${ago}` : (st.stage || 1) === 1 ? `You learned this ${on}${ago}` : `You last had this ${on}${ago}`; }
    if (c.kind === "step") return c.pick.step.again ? "You missed this one earlier" : s.introduced.includes(c.id) ? c.pick.step.last ? "Once more, then it waits until tomorrow" : "Again, without help this time" : "";
    if (c.kind === "quiz") return s.log.filter(q => q.kind === "quiz").length < 2 ? "Play it if you know it. If you don’t, just wait." : "";
    if (c.kind === "row") return rxRowWhy(c);
    if (c.kind === "try" && c.pick.sure) return "You may know this one already";
    return "";
  }
  function rxRowWhy(c) {
    const s = rxMem.s, [kind, , list] = rxKey(c.id).split("|"); if (kind === "n") return "Read them as one line";
    const song = rxRowSong(list.split(",")), fresh = [...new Set(list.split(",").map(x => x.split("/")[0]))].filter(x => (s.introduced || []).includes((kind === "s" ? "chs:" : "chy:") + x)).map(x => RX_CHORD[x].symbol);
    return song ? `As in “${song}”` : fresh.length ? `With ${rxAndList(fresh)}, new today` : "";
  }

  /* ---------- the plan in words ---------- */
  const RX_KIND_SAY = [["note", /^(note|acc):/], ["chord", /^(chy|chs|inv):/], ["scale", /^sc:/], ["interval", /^(rd|inm|ear):/], ["key", /^ks[mr]?:/], ["rhythm", /^rh:/]];
  function rxCountSay(ids) { return rxAndList(RX_KIND_SAY.map(([w, re]) => [w, ids.filter(id => re.test(id)).length]).filter(x => x[1]).map(([w, n]) => `${n} ${w}${n === 1 ? "" : "s"}`)); }
  // the new things by name: “Chords D, A and E”, “The C major scale”
  function rxFreshSay(ids) {
    const by = []; ids.forEach(id => { const f = rxFacet(id), l = by.find(x => x[0] === f); if (l) l[1].push(id); else by.push([f, [id]]); });
    return by.map(([f, l]) => {
      const n = l.length, names = rxAndList([...new Set(l.map(id => f === "note" ? rxPosName(id) : f === "acc" ? rxAccSay(id) : rxChipText(id)))]);
      if (f === "chy") return `${n === 1 ? "Chord" : "Chords"} ${names}`;
      if (f === "note") return n === 1 && names === "middle C" ? "Middle C" : `${n === 1 ? "Note" : "Notes"} ${names}`;
      if (f === "acc") return `${rxKey(l[0]).endsWith("#") ? "Sharps" : "Flats"} ${names}`;
      if (f === "chs") return `${names} on the staff`;
      if (f === "inv") return `Inversions ${names}`;
      if (f === "ear") return /^(maj|min)$/.test(rxKey(l[0])) ? "Major and minor by ear" : `${rxUp(names)} by ear`;
      if (f === "rd") return `Reading ${rxAndList(l.map(id => `${RX_SIZE_NAME[rxKey(id)]}s`))}`;
      if (f === "inm") return `Building a ${names}`;
      if (f === "ks") return `${n === 1 ? "The key signature" : "The key signatures"} of ${names}`;
      if (f === "ksm") return `The key ${n === 1 ? "signature" : "signatures"} of ${rxAndList(l.map(id => rxNice(rxKey(id).replace(/m$/, ""))))} minor`;
      if (f === "ksr") return `Reading in ${names}`;
      if (f === "sc") { const ps = l.map(id => rxScaleParts(rxKey(id))), k = [...new Set(ps.map(x => x.name.replace(/ scale$/, "")))]; return `The ${rxAndList(k)} scale${k.length > 1 ? "s" : ""}${k.length === 1 && n === 1 ? `, ${RX_HAND[ps[0].h]}` : ""}`; }
      return `Rhythm: ${lc(RX_GROUP_OF[l[0]].title)}`;
    });
  }
  function rxAccSay(id) { const [p, a] = rxKey(id).split(":"); return POS_BY_ID[p].letter + (a === "#" ? "♯" : "♭"); }
  // whole minutes that add up to the lesson's
  function rxMinutes(secs, total) {
    const raw = secs.map(s => s / 60), out = raw.map(x => Math.max(1, Math.floor(x))); let left = total - out.reduce((a, b) => a + b, 0);
    const by = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; left > 0 && by.length; k = (k + 1) % by.length, left--) out[by[k][1]]++;
    for (let k = by.length - 1, tries = 0; left < 0 && tries < 40; k = (k + by.length - 1) % by.length, tries++) if (out[by[k][1]] > 1) { out[by[k][1]]--; left++; }
    return out;
  }
  // the parts of a plan: [which, name, what is in it, minutes]
  function rxPlanRows(p) {
    const rows = [], many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    if (p.ex && p.ex !== "final") rows.push(["exam", rxUp(rxExamName(p.ex)), `${rxTrackItems(p.ex).length} questions on everything in it`, p.sec.exam]);
    if (p.ex === "final") rows.push(["exam", "The final exam", `${RX_FINAL_N} questions from every topic`, p.sec.exam]);
    const wait = p.wait && !p.fresh.length ? ". Nothing new until more of these have settled." : "";
    if (p.back.length + p.off.length) rows.push(["back", RX_PART.back, (p.back.length ? `${rxUp(rxCountSay(p.back))}${p.off.length ? `, and ${p.off.length} you may know already` : ""}` : `${rxUp(rxCountSay(p.off))} you may know already`) + wait, p.sec.back]);
    if (p.fresh.length) rows.push(["fresh", RX_PART.fresh, `${rxFreshSay(p.fresh).join(". ")}.`, p.sec.fresh]);
    if (p.rows.c + p.rows.n) { const c = p.fresh.filter(id => rxFacet(id) === "chy").map(rxChipText); rows.push(["songs", p.rows.c ? RX_PART.songs : "In a row", p.rows.c ? `${c.length ? rxAndList(c) : "Your chords"} as songs use ${c.length === 1 ? "it" : "them"}${p.rows.n ? ", and notes in a row" : ""}` : "The notes you know, read as lines", p.sec.songs]); }
    if (p.rh.length + p.freshRh.length) rows.push(["rhythm", RX_PART.rhythm, [p.rh.length ? `${many(p.rh.length, "pattern")} to bring back` : "", p.freshRh.length ? `${p.rh.length ? "and " : ""}${p.freshRh.length} new` + (p.rh.length ? "" : `: ${lc(RX_GROUP_OF[p.freshRh[0]].title)}`) : ""].filter(Boolean).join(" "), p.sec.rhythm]);
    if (p.ex === "final" && !p.lines) { if (p.sec.read) rows.push(["read", RX_PART.read, "A page to read in time", p.sec.read]); }
    else if (p.lines) rows.push(["read", RX_PART.read, `${many(p.lines, "line")} of music you haven’t seen`, p.sec.read]);
    const mins = rxMinutes(rows.map(r => r[3]), p.mins); rows.forEach((r, i) => { r[3] = mins[i]; });
    return rows;
  }

  /* ---------- tomorrow ---------- */
  function rxTomorrow() {
    const end = new Date(); end.setHours(48, 0, 0, 0); const m = rxM(), ids = Object.keys(m.items).filter(id => RX_GROUP_OF[id] && m.items[id].due && m.items[id].due < end.getTime());
    const next = RX_GROUPS.filter(g => /^CS/.test(g.id)).find(g => g.items.some(id => !rxSt(id) && !rxSure(id))), chords = next ? next.items.filter(id => !rxSt(id) && !rxSure(id)).map(rxChipText) : [];
    return { n: ids.length, chords };
  }
  function rxTomorrowSay() {
    const t = rxTomorrow(), a = t.n ? `${t.n} thing${t.n === 1 ? "" : "s"} come${t.n === 1 ? "s" : ""} back` : "", b = t.chords.length ? `${a ? "the next chord" : "The next chord"}${t.chords.length === 1 ? " is" : "s are"} ${rxAndList(t.chords)}` : "";
    return a || b ? `Tomorrow ${[a, b].filter(Boolean).join(", and ")}.`.replace("Tomorrow The", "Tomorrow the") : "";
  }
