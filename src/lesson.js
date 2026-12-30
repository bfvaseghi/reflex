  /* =====================================================================
     THE DAY'S LESSON
     Always the same steps in the same order, and each is over when its list is:
       warm up       what is due, in rows: notes in a line, chords by name in the order a song has them
       learn         three chords side by side on one page, in the right hand and then in the left, and a set of notes. Then the same from memory
       on the page   the same chords and notes on the staff and nothing else, in rows with older ones: see it, play it
       in songs      the chords in the order real songs have them, a different song every time
       read          lines of music you haven't seen, for the time that is left
     On the days rhythm has a turn it comes before the reading.

     What it rests on:
     - Children who met new notes in short patterns read better at sight than children who met them one at a time (MacKnight 1975). So whatever can
       stand in a line of music is asked in one, and each place in it is marked by itself (rows.js).
     - Of seven tests, the one that best told how well pianists read at sight was seeing chords for a moment and remembering them (Waters,
       Townsend and Underwood 1998). So a chord is learned as a shape on the page on the day it is learned from its name.
     - Once a thing has been right a time or two, going over it again the same day does next to nothing for a month from now (Rohrer and
       others 2005; Vaughn, Dunlosky and Rawson 2016). Coming back to it on other days does (Rawson and Dunlosky 2022). So a new chord is asked
       for from memory once, and from the page once on each staff, and is met after that in songs.
     - Doing a thing again in a new setting carries further than doing it again in the same one (Butler and others 2017).
     - Beginners who first learned the patterns and then read improved in pitch, rhythm and flow. Those who only read improved in pitch (Pike
       and Carter 2010).
     - Pianists kept melodies better when they practised them in mixed order, though one at a time felt better (Abushanab and Bishara 2013).
     Time that is left over goes to reading, which is new every time, and never to asking the same things again.
     ===================================================================== */
  const RX_PART = { back: "Warm up", fresh: "Learn", spot: "On the page", songs: "In songs", rhythm: "Rhythm", read: "Read" }, RX_PART_ORDER = ["back", "fresh", "spot", "songs", "rhythm"];
  const RX_GAPS = [4, 10];      // how many questions go by before a new rhythm is asked again, and then once more
  const RX_DAY_MOST = 30;       // new things in one day, however many lessons it has. A chord counts twice, once for its name and once for the page
  const RX_PAGE = /^(note|acc|rd|chs|ivs|ks|ksm|ksr):/;   // what is read off the page
  const rxIsRh = (id) => rxFacet(id) === "rh";
  function rxNewToday() { const d = rxM().daily; return d.date === rxMemToday() ? d.newCount || 0 : 0; }
  // the same chord the other way: from its name, or on the page
  function rxTwin(id) { const t = { chy: "chs", chs: "chy", inv: "ivs", ivs: "inv" }[rxFacet(id)], x = t ? `${t}:${rxKey(id)}` : ""; return x && RX_GROUP_OF[x] ? x : ""; }
  const rxUnmet = (id) => !rxSt(id) && !rxSure(id);

  /* ---------- what you know already ----------
     The check at the start, or two of a kind known in a row in a lesson, says that the rest of that kind is probably known as well. Those are
     not taught. A few are asked in each lesson until every one has shown it. */
  function rxSureMap() { const m = rxM(); return m.surely || (m.surely = {}); }
  function rxSure(id) { return !!rxSureMap()[id] && !rxSt(id); }
  function rxSureIds() { return Object.keys(rxSureMap()).filter(id => RX_GROUP_OF[id] && !rxSt(id) && rxTopicReady(id)); }
  // the kind a thing is known by: its family, and for notes whether it is on the staff or beyond it
  function rxSureKin(id) { const g = RX_GROUP_OF[id], out = rxFacet(id) === "note" ? rxOnStaves(id) ? "" : g.id : ""; return Object.keys(RX_GROUP_OF).filter(x => rxFamily(x) === rxFamily(id) && rxTrackOpen(RX_GROUP_OF[x].track) && (rxFacet(x) !== "note" || (rxOnStaves(x) ? "" : RX_GROUP_OF[x].id) === out)); }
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
    // what hasn't been met can't hold up what comes after it: a chord read on the page can wait for its turn while the names go on
    if (prev && (f === "note" || f === "inv" ? !prev.items.every(met) : prev.items.filter(id => rxSt(id) && !rxGotTo(id, 2, due)).length > (prev.items.length >= 3 ? 1 : 0))) return false;
    const needs = [...new Map(g.needs.concat(...g.items.map(rxItemNeeds)).map(n => [n.join(), n])).values()], short = needs.filter(([id, s]) => !rxNeedMet(id, s));
    // the first chords turned upside down don't wait for the one in three that is taking longer
    return !short.length || (f === "inv" && needs.length >= 3 && short.length === 1 && rxGotTo(short[0][0], 2));
  }

  /* ---------- what is new today ----------
     A set of chords and a set of notes, every day, in the order of the program. The other kinds take turns, whichever has waited longest first,
     and there is never more than one or two of them, so that a day has a few names to it. */
  const RX_LANES = [
    { n: 2, gap: 2, of: (g) => g.track === "rhythm" },
    { n: 6, gap: 2, of: (g) => g.track === "chords" && !/^C[SR]/.test(g.id) && rxFacet(g.items[0]) !== "ivs" },
    { n: 2, gap: 3, of: (g) => g.track === "scales" },
    { n: 5, gap: 2, of: (g) => g.track === "accidentals" },
    { n: 3, gap: 2, of: (g) => g.track === "keys" },
    { n: 3, gap: 3, of: (g) => g.track === "intervals" }
  ];
  /* Seconds. For each place in a row that asks, by kind, and on a page that teaches: a guess at first, and your own pace once there is one. */
  function rxLinePace() { return Object.assign({ n: 2, c: 3.8, s: 3.8, card: 3.6 }, rxTeacher().linePace || {}); }
  // what asking for a thing takes: its place in a row and a share of the ones that are there to fill it, or a question to itself
  function rxAskSec(id) { const k = rxRowKind(id); return k ? rxLinePace()[k] * 1.25 : rxPace()[rxBlockOf(id)] * 1.2; }
  const rxFours = (n) => Math.ceil(n / 3) * 4;   // three new chords come in rows of four
  // what is new, shown and played from memory
  function rxLearnSecs(ids) {
    const p = rxPace(), q = rxLinePace(), keys = (re) => new Set(ids.filter(id => re.test(id)).map(rxKey)).size, notes = keys(/^(note|acc):/), rest = ids.filter(id => !rxRowKind(id));
    return (2 * keys(/^ch[ys]:/) + keys(/^(inv|ivs):/)) * q.card + (rxFours(keys(/^chy:/)) + rxFours(keys(/^inv:/))) * q.c + (notes ? notes * q.card + (notes + 1) * q.n : 0) + rest.reduce((a, id) => a + (RX_PAGE.test(id) ? 1.5 : 2.5) * p[rxBlockOf(id)] + 3, 0);
  }
  // and what is new and what is due, read off the page: the new chords twice
  function rxSpotSecs(ids, held) {
    const q = rxLinePace(), page = ids.filter(id => RX_PAGE.test(id)), chords = page.filter(id => rxRowKind(id) === "s");
    return 2 * rxFours(chords.length) * q.s + page.filter(id => !chords.includes(id)).concat(held || []).reduce((a, id) => a + rxAskSec(id), 0);
  }
  const rxNewSecs = (ids) => rxLearnSecs(ids) + rxSpotSecs(ids);
  // the next chords, by name and on the page together. Those known one way already only need the other, so twice as many of them fit
  function rxNextChordIds(due) {
    const out = [], need = (n) => ["chy:" + n, "chs:" + n].filter(rxUnmet); let n = 0;
    for (const g of RX_GROUPS.filter(x => /^CS/.test(x.id))) {
      const names = g.items.map(rxKey).filter(x => need(x).length); if (!names.length) continue;
      const half = names.every(x => need(x).length === 1), page = RX_GROUPS.find(x => x.id === g.id.replace("CS", "CR"));
      if (n && (!half || n + names.length > 6)) break;
      if (![g, page].every(x => !x.items.some(rxUnmet) || rxOpenAhead(x, due))) break;
      names.forEach(x => out.push(...need(x))); n += names.length;
      if (!half) break;
    }
    return out;
  }
  function rxNextNoteIds(due) {
    const g = RX_GROUPS.find(x => x.track === "notes" && x.items.some(rxUnmet)); if (!g || !rxOpenAhead(g, due)) return [];
    const ids = g.items.filter(rxUnmet), k = ids.length <= 5 ? ids.length : ids.length === 6 ? 3 : 4; return ids.slice(0, k);
  }
  function rxFreshPick(most, secs, due) {
    const today = rxDayNo(rxMemToday()), last = (re) => Math.max(-9999, ...Object.keys(rxM().items).filter(id => re.test(id)).map(rxSt).filter(st => st.introDay && !st.knew).map(st => rxDayNo(st.introDay)));
    const out = []; let sec = 0;
    const take = (ids) => { out.push(...ids); sec += rxNewSecs(ids); };
    // on a day with room for only one of the two, it is the one that has waited longer
    const main = [rxNextChordIds(due), rxNextNoteIds(due)], turn = last(/^ch[ys]:/) <= last(/^note:/) ? [0, 1] : [1, 0];
    turn.forEach((k, i) => { const ids = main[k]; if (ids.length && (!out.length || (out.length + ids.length <= most && sec + rxNewSecs(ids) <= 1.1 * secs))) take(ids); });
    const lanes = RX_LANES.map((l, i) => {
      const gs = RX_GROUPS.filter(l.of), days = gs.flatMap(g => g.items).map(rxSt).filter(st => st && st.introDay && !st.knew).map(st => rxDayNo(st.introDay)), was = days.length ? Math.max(...days) : null;
      const g = gs.find(x => x.items.some(rxUnmet) && !rxTrackDone(x.track) && rxOpenAhead(x, due));
      return { l, g, w: was == null ? 3 - i / 10 : (today - was) / l.gap };
    }).filter(x => x.g && x.w >= 1).sort((a, b) => b.w - a.w);
    // the first days are chords and notes and nothing else, and then one other kind at a time comes in beside them
    const notes = Object.keys(rxM().items).filter(id => /^note:/.test(id)).length + rxSureIds().filter(id => /^note:/.test(id)).length, begun = new Set(Object.keys(rxM().items).filter(id => RX_GROUP_OF[id] && !/^(note|chy|chs):/.test(id)).map(rxFacet)).size; let extra = 0;
    if (notes >= 9) lanes.forEach(({ l, g }) => {
      if (extra >= (secs > 260 && begun >= 2 ? 2 : 1)) return;
      const unmet = g.items.filter(rxUnmet), f = rxFacet(unmet[0]), turned = f === "inv";
      // both ways up of one chord at a time, or of two if there is room for them; or the same way up of three
      const pairs = turned && g.items.some(id => /\|2$/.test(id)) && g.items.some(id => /\|1$/.test(id)), roots = [...new Set(unmet.map(id => rxKey(id).split("|")[0]))].slice(0, out.length + 8 <= most ? 2 : 1);
      let ids = turned ? (pairs ? unmet.filter(id => roots.includes(rxKey(id).split("|")[0])) : unmet.slice(0, 3)).flatMap(id => [id, rxTwin(id)].filter(x => x && rxUnmet(x))) : unmet.slice(0, unmet.length <= l.n + 1 && !rxIsRh(unmet[0]) ? unmet.length : l.n);
      if (out.length + ids.length > most + 1 || (out.length && sec + rxNewSecs(ids) > 1.15 * secs)) return;
      take(ids); extra++;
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
  function rxPlanMark(m) { let h = state.rhythmOn ? 5 : 0, n = 0; Object.keys(m.items).forEach(id => { const st = m.items[id]; n++; h = (h * 31 + (st.stage || 1) * 7 + Math.round((st.due || 0) / 60000) + (st.fails || 0)) % 2147483647; }); const d = rxM().daily; return `${n}|${h}|${d.date}${d.newCount}|${Object.keys(m.surely || {}).length}|${m.check ? 1 : 0}|${Object.keys(rxHitLog()).length}|${new Date().getHours()}`; }
  function rxWorkOut(more) {
    const now = Date.now(), T = (more ? Math.min(8, rxLessonMins()) : rxLessonMins()) * 60, ex = more ? null : rxExamToday(), inExam = new Set(ex && ex !== "final" ? rxTrackItems(ex) : []);
    const cost = (ids) => ids.reduce((a, id) => a + rxAskSec(id), 0), due = rxDueIds(now).filter(id => RX_GROUP_OF[id] && !inExam.has(id));
    const exam = ex ? (ex === "final" ? RX_FINAL_N : rxTrackItems(ex).length) * (ex === "rhythm" || ex === "scales" ? 9 : 4) : 0;
    const room = Math.max(0.3 * T, T - exam), reads = rxReadReady(), fine = !ex && rxLoad(true).ok, spare = RX_DAY_MOST - rxNewToday();
    const tRead = ex === "final" ? 90 : reads ? Math.max(76, 0.33 * room) : 0, tSongs = 0.2 * room, tBack = room - tRead - tSongs - (fine ? 0.2 * room : 0);
    // what is due, and when that is more than there is time for, first what is still likeliest to be remembered: a day late costs most there, and what
    // has already slipped loses little by waiting. More of it stays known that way than the other way round
    let back = due;
    if (cost(due) > tBack) {
      const l = due.map(id => [id, rxRecall(id, now)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); let sec = 0;
      back = l.filter(id => (sec += cost([id])) <= tBack);
    }
    const late = due.length - back.length, off = ex ? [] : rxSureIds().slice(0, 12); while (off.length && cost(back) + cost(off) > tBack) off.pop();
    const want = T >= 900 ? 20 : 15, most = !fine ? 0 : Math.min(spare, late > 10 ? 0 : late || due.length > 40 ? 6 : due.length > 28 ? 11 : want);
    const fresh = most > 0 ? rxFreshPick(most, room - tRead - tSongs - cost(back) - cost(off), new Set(back)) : [];
    const rh = (l) => l.filter(rxIsRh), one = (l) => l.filter(id => !rxIsRh(id)), page = (l) => l.filter(id => RX_PAGE.test(id));
    // of what is due and stands on the page, the chords and some of the notes wait for “On the page”, so that what is new there comes mixed with what isn't
    const stand = page(one(back)), chords = stand.filter(id => /^(chs|ivs):/.test(id)).slice(0, 8), other = stand.filter(id => !chords.includes(id) && !/^(chs|ivs):/.test(id));
    let held = chords.concat(other.slice(0, Math.max(0, Math.min(8 - chords.length, Math.floor(other.length / 2))))); if (!page(fresh).length && held.length < 4) held = [];
    // a few songs with three chords, more with more
    const known = new Set(Object.keys(rxM().items).concat(rxSureIds(), fresh).filter(id => /^chy:/.test(id))).size, rowSec = Object.assign({ read: 8, play: 11 }, rxTeacher().rowPace || {});
    const songs = ex === "final" || known < 3 ? [] : rxPickHits(Math.max(2, Math.min(known < 6 ? 4 : known < 9 ? T >= 900 ? 8 : 6 : known < 15 ? T >= 900 ? 13 : 10 : T >= 900 ? 18 : 13, Math.round(tSongs / rowSec.play))), fresh, more ? 1 + ((state.guidedHistory || []).length % 50) : 0);
    const p = { more: !!more, ex, due: due.length, late, wait: !fine && !ex, back: one(back).filter(id => !held.includes(id)), off: one(off), held, fresh: one(fresh), rh: rh(back).concat(rh(off)), freshRh: rh(fresh), hits: songs, lines: 0 };
    p.sec = { exam, back: cost(p.back) + cost(p.off), fresh: p.fresh.length ? rxLearnSecs(p.fresh) : 0, spot: rxSpotSecs(p.fresh, held), songs: songs.length * rowSec.play, rhythm: cost(p.rh) + (p.freshRh.length ? rxLearnSecs(p.freshRh) : 0), read: 0 };
    const spent = Object.values(p.sec).reduce((a, x) => a + x, 0), nNo = Object.keys(rxM().items).concat(fresh).filter(id => /^note:/.test(id)).length;
    if (ex === "final") { if (state.rhythmOn) p.sec.read = 90; else if (reads) p.sec.read = (p.lines = 2) * rxReadSec(); }
    else if (reads || (fresh.some(id => /^note:/.test(id)) && rxReadWith(fresh))) { p.lines = more ? 2 : Math.max(2, Math.min(rxLinesMost(nNo), Math.round(0.5 * T / rxReadSec()), Math.round((T - spent) / rxReadSec()))); p.sec.read = p.lines * rxReadSec(); }
    p.total = spent + p.sec.read; p.mins = Math.max(1, Math.round(p.total / 60));
    p.steps = Object.keys(RX_PART).filter(k => p.sec[k] > 0);
    return p;
  }

  // lines in a lesson, at most: with five notes to read there are only so many tunes before they all sound alike
  function rxLinesMost(notes) { return notes < 8 ? 6 : notes < 14 ? 10 : 24; }

  /* ---------- the script of a lesson ----------
     Written out before it begins, so it is the same lesson from start to finish. An entry is a card that teaches, a question, or a row. */
  const rxMix = (l) => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  // spread through one another as evenly as they go, so no kind comes in a lump
  function rxSpread(ids) {
    const kind = (id) => { const f = rxFacet(id); return /^(chy|chs|inv|ivs)$/.test(f) ? "ch" : /^(rd|inm|ear)$/.test(f) ? "iv" : /^ks/.test(f) ? "ks" : f; }, by = {};
    rxMix(ids).forEach(id => (by[kind(id)] = by[kind(id)] || []).push(id));
    return Object.values(by).flatMap(l => { const at = Math.random(); return l.map((id, i) => [(i + 0.15 + 0.7 * at) / l.length, id]); }).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  // lists put through one another as evenly as they go, each in its own order, so that no two of a kind come in a lump
  const rxWeave = (lists) => lists.filter(l => l.length).flatMap((l, k) => l.map((e, i) => [(i + 0.3 + 0.1 * k) / l.length, e])).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  function rxBackScript(s, plan) {
    const r = rxAskRows(plan.back.map(id => ({ id, as: "test" })).concat(plan.off.map(id => ({ id, as: "sure" }))), { s });
    return rxWeave([r.n, r.c, r.s, rxMix(r.one)]);
  }
  const RX_CARD_WIDE = 296;   // how much room the chords on one page of teaching may take, in the drawing's units, with a letter beside each note
  // threes, or two pairs when there are four; and fewer where they have so many sharps and flats that they would crowd one another
  function rxSets(l, wide) {
    const o = [], n = l.length; for (let i = 0; i < n;) { let k = n - i === 4 ? (wide ? 2 : 4) : Math.min(3, n - i); while (wide && k > 1 && rxChordsWide(l.slice(i, i + k), true) > RX_CARD_WIDE) k--; o.push(l.slice(i, i + k)); i += k; }
    return o;
  }
  /* What is new is shown, and a page later played with nothing to look at: one set, then the next, then the first from memory. That page in between is
     what makes it remembering rather than repeating. */
  function rxLearnScript(s, ids) {
    const has = new Set(ids), sets = [], mine = (f) => ids.filter(id => f.includes(rxFacet(id)));
    [["chy", "chs"], ["inv", "ivs"]].forEach(([name, page]) => {
      const keys = [...new Set(mine([name, page]).map(rxKey))], byWord = {}, both = (c) => keys.includes(c + "|1") && keys.includes(c + "|2"); keys.forEach(k => { byWord[k.replace("|", "/")] = k; });
      // a chord that is learned both ways up is shown beside the way it is known already: C, C/E and C/G
      const three = [...new Set(keys.map(k => k.split("|")[0]))].filter(both);
      three.map(c => [c, c + "/1", c + "/2"]).concat(rxSets(Object.keys(byWord).filter(w => !three.includes(w.split("/")[0])), true)).forEach(words => {
        const set = words.map(w => byWord[w]).filter(Boolean), meets = set.flatMap(k => [`${name}:${k}`, `${page}:${k}`]).filter(id => has.has(id)), named = set.map(k => `${name}:${k}`).filter(id => has.has(id)), show = [{ k: "card", id: `row:s||${words.join()}`, meets }];
        show.push({ k: "card", id: `row:s|b|${words.join()}`, meets, twice: 1 });   // and in the left hand
        sets.push({ show, ask: named.length ? rxChordAsks("c", named.map(id => ({ id, as: "ask" })), has, { s, side: "r" }).map(e => Object.assign(e, { learn: 1 })) : [] });
      });
    });
    // notes are shown in the order they lie on the staff, and asked in another
    [mine(["note"]), mine(["acc"])].forEach(l => { if (l.length) sets.push({ show: [{ k: "card", id: `row:n|C|${l.map(rxKey).join()}`, meets: l }], ask: rxNoteAsks(l.map(id => ({ id, as: "ask" })), has, { s }).map(e => Object.assign(e, { learn: 1 })) }); });
    // the rest, a kind at a time. The last one shown is not the first one asked
    const rest = ids.filter(id => !/^(chy|chs|inv|ivs|note|acc|rh):/.test(id));
    [...new Set(rest.map(rxFacet))].forEach(f => rxSets(rest.filter(id => rxFacet(id) === f)).forEach(set => {
      let q = rxMix(set); if (q.length > 1 && q[0] === set[set.length - 1]) q = q.slice(1).concat(q[0]);
      sets.push({ show: set.map(id => ({ k: "card", id, meets: [id] })), ask: q.map(id => ({ k: "ask", id, last: !RX_PAGE.test(id) })) });
    }));
    return sets.flatMap((x, i) => x.show.concat(i ? sets[i - 1].ask : [])).concat(sets.length ? sets[sets.length - 1].ask : []);
  }
  // new things on the page, in rows with older ones that are due and others you know; and the new chords a second time, on the other staff
  function rxSpotScript(s, fresh, held) {
    const r = rxAskRows(fresh.map(id => ({ id, as: "ask" })).concat((held || []).map(id => ({ id, as: "test" }))), { s }), chords = fresh.filter(id => rxRowKind(id) === "s");
    if (chords.length) {
      const low = chords.filter(id => rxLowMet(rxWord(id)));
      r.s.push(...rxSets(low).flatMap(l => rxChordAsks("s", l.map(id => ({ id, as: "ask" })), new Set(fresh), { s, side: "b" })).filter(e => /^row:s\|b/.test(e.id)));
    }
    r.one.forEach(e => { e.last = true; });
    return rxWeave([r.s, r.n, rxMix(r.one)]);
  }
  function rxDaySet(s, plan) {
    Object.assign(s, { plan, part: "back", songs: plan.hits.slice(), rhythm: plan.rh.slice(), freshRh: plan.freshRh.slice(), run: 0, shown: "", made: Object.fromEntries(plan.hits.map(h => [rxKey(h.id).split("|")[2], 1])) });
    s.had = []; s.back = rxBackScript(s, plan); s.had = plan.back.concat(plan.off); s.learn = rxLearnScript(s, plan.fresh); s.spot = rxSpotScript(s, plan.fresh.filter(id => RX_PAGE.test(id)), plan.held);
    s.songs0 = rxHitCount(rxHitKnow().names);
    s.len = { back: s.back.length, fresh: s.learn.length, spot: s.spot.length, songs: s.songs.length };
  }

  /* ---------- the next question ---------- */
  const rxStep = (x) => ({ id: x.id, kind: "step", step: x });
  function rxNewPick(id, from) {
    const ch = rxM().check || {}, sure = rxSure(id), fam = rxFamily(id);
    // somebody who knew none of a kind at the check is shown the first few of it, not asked
    const cold = (ch.no || {})[id] || ((ch.none || {})[fam] && rxKin(id).filter(x => rxPeak(x) >= 2).length < 3);
    return { id, kind: sure || (!cold && rxCanTry(id)) ? "try" : "study", sure, from };
  }
  /* How each place in a row counts when its turn comes. Something that has been tested since the row was written, or isn't due any longer, is there for
     company. null: there is something in it that hasn't been met after all, or nothing in it is asked. */
  function rxRoles(e) {
    const as = {}; if (!rxRowIds(e.id).flat().every(id => rxSt(id) || (e.as[id] === "sure" && rxSure(id)))) return null;
    Object.entries(e.as).forEach(([id, how]) => { const st = rxSt(id); if (how === "sure" ? !st : how === "test" ? rxIsDue(st) : true) as[id] = how === "own" && rxIsDue(st) ? "test" : how; });
    return Object.keys(as).length ? as : null;
  }
  const rxRowDeal = (e, as) => ({ id: e.id, kind: "row", block: rxBlockOf(e.id), as, learn: !!e.learn });
  // the next entry of a script, passing over any that has nothing to stand on: a card already met, or a question whose card never came
  function rxScriptPick(s, from) {
    while (s[from] && s[from].length) {
      const e = s[from].shift(), base = { id: e.id, from, e }, st = rxSt(e.id);
      if (e.k === "card") {
        const meets = e.meets.filter(id => !rxSt(id));
        // the same chords in the left hand, straight after the right
        if (meets.length || (e.twice && e.meets.some(id => (s.introduced || []).includes(id)))) return Object.assign(base, { kind: "study", meets, twice: !!e.twice });
      } else if (e.k === "line") {
        const as = rxRoles(e); if (as) return Object.assign(base, rxRowDeal(e, as));
        // whatever in it can still be asked goes into another row
        const rest = Object.entries(e.as).filter(([id, how]) => how === "sure" ? rxSure(id) : rxSt(id) && (how !== "test" || rxIsDue(rxSt(id))));
        if (rest.length && rest.length < rxRowIds(e.id).flat().length) { const r = rxAskRows(rest.map(([id, how]) => ({ id, as: how })), { s }); s[from].unshift(...[...r.n, ...r.c, ...r.s].filter(rxRoles)); }
      } else if (e.k === "sure") { if (rxSure(e.id)) return Object.assign(base, { kind: "try", sure: true }); }
      else if (!st) continue;
      else if (e.k === "test") { if (rxIsDue(st)) return Object.assign(base, { kind: "test" }); }
      else return Object.assign(base, { kind: "step", step: { id: e.id, at: 0, last: !!e.last, misses: 0 } });
    }
    return null;
  }
  /* What was missed comes back in a row, with whatever else was missed and otherwise with things you know, so that it has to be told from them. What can't
     stand in a row comes back by itself. */
  function rxAgain(s, x, more) {
    const kind = rxRowKind(x.id); if (!kind) return rxStep(x);
    const set = [x].concat(more.filter(y => y !== x && y.id !== x.id && rxRowKind(y.id) === kind)).slice(0, kind === "n" ? 5 : 4), e = rxAskRows(set.map(y => ({ id: y.id, as: "again" })), { s, same: 1 })[kind][0], as = e && e.k === "line" && rxRoles(e);
    return as ? Object.assign(rxRowDeal(e, as), { again: true }) : rxStep(x);
  }
  function rxSongPick(s) {
    while (s.songs.length) {
      const e = s.songs.shift(); if (!rxRowIds(e.id).flat().every(id => rxSt(id) || rxSure(id))) continue;   // a chord it needs was passed over
      return { id: e.id, kind: "row", block: "play", hit: e.hit, from: "songs", e, hand: rxKey(e.id).split("|")[1] };
    }
    return null;
  }
  function rxDayPick(s) {
    if (s.teach) { const id = s.teach; s.teach = ""; if (!rxSt(id)) return { id, kind: "study" }; }   // tried and not known: now it is shown
    for (let guard = 0; guard < 12 && s.part; guard++) {
      // what was missed comes back a few questions later, whichever step that falls in
      const rhythm = s.part === "rhythm", steps = s.steps.filter(x => rxIsRh(x.id) === rhythm).sort((a, b) => a.at - b.at), last = (s.recent || []).slice(rhythm ? -1 : -3), ready = steps.filter(x => x.at <= s.n && !last.includes(x.id)), again = (x, all) => rxAgain(s, x, all ? steps : steps.filter(y => y.at <= s.n + 1));
      if (s.part === "back" || s.part === "fresh" || s.part === "spot") {
        // but not in between the cards of one set
        const from = { back: "back", fresh: "learn", spot: "spot" }[s.part], list = s[from], midSet = s.part === "fresh" && list[0] && list[0].k === "card" && s.lastKind === "study";
        if (ready.length && !midSet) return again(ready[0]);
        const p = rxScriptPick(s, from); if (p) return p;
      } else if (s.part === "songs") {
        // one row of what was missed between one song and the next, at most
        if (ready.length && s.run < 1) { s.run++; return again(ready[0]); }
        const r = rxSongPick(s); if (r) { s.run = 0; return r; }
        // whatever is still waiting for its turn is asked now, so that nothing missed is left at that
        const next = steps.find(x => !last.slice(-1).includes(x.id)); if (next) return again(next, true);
      } else if (rhythm) {
        if (ready.length) return rxStep(ready[0]);
        const both = s.rhythm.length && s.freshRh.length, open = new Set(steps.map(x => x.id)).size;
        if (s.rhythm.length && (!both || s.log.length % 2 || open >= 2)) { const id = s.rhythm.shift(); return rxSt(id) ? { id, kind: "test" } : rxNewPick(id, "rhythm"); }
        if (s.freshRh.length && open < 3) return rxNewPick(s.freshRh.shift(), "freshRh");
        const next = steps.find(x => x.id !== s.lastId); if (next) return rxStep(next);
      }
      if (s.part === "songs" || rhythm) s.steps = s.steps.filter(x => rxIsRh(x.id) !== rhythm);
      s.part = RX_PART_ORDER[RX_PART_ORDER.indexOf(s.part) + 1] || "";
      if (rhythm) rxRhythmBeat(false);
    }
    return null;
  }

  // a question thrown out before it counted (“Misheard”) goes back to where it came from, after the one that is next there
  function rxPutBack(s, pick, first) {
    const l = pick.from && s[pick.from], x = pick.e || pick.id; if (!Array.isArray(l) || l.includes(x)) return;
    l.splice(first || (pick.e && pick.e.k === "card") ? 0 : 1, 0, x);
  }
  // after time away from a lesson: whatever has been asked or taught since then isn't waiting in it any longer
  function rxDayTidy(s) {
    // a lesson begun while there was still a rhythm step in it goes on without one
    if (!rxHasRhythm() && s.plan) {
      const p = s.plan; s.rhythm = []; s.freshRh = []; p.rh = []; p.freshRh = []; if (p.sec) p.sec.rhythm = 0; if (p.steps) p.steps = p.steps.filter(k => k !== "rhythm");
      s.steps = (s.steps || []).filter(x => !rxIsRh(x.id)); if (s.cur && !s.cur.done && rxIsRh(s.cur.id)) s.cur = null;
    }
    const items = rxM().items, due = new Set(rxDueIds(Date.now()));
    s.rhythm = (s.rhythm || []).filter(id => items[id] ? due.has(id) : rxSure(id)); s.freshRh = (s.freshRh || []).filter(id => !items[id]); s.songs = s.songs || [];
    // rows are looked at again when their turn comes (rxRoles); one with nothing left to ask in it goes now
    const coming = new Set((s.learn || []).filter(e => e.k === "card").flatMap(e => e.meets)), today = (id) => !!items[id] && items[id].introDay === rxMemToday();
    const stands = (e) => e.k === "line" ? Object.entries(e.as).some(([id, how]) => how === "test" ? due.has(id) : how === "sure" ? rxSure(id) : items[id] || coming.has(id)) : e.k === "card" ? e.meets.some(id => !items[id]) || (!!e.twice && e.meets.some(today)) : e.k === "test" ? due.has(e.id) : e.k === "sure" ? rxSure(e.id) : items[e.id] || coming.has(e.id);
    ["back", "learn", "spot"].forEach(k => { s[k] = (s[k] || []).filter(stands); });
    ["steps", "drill"].forEach(l => { s[l] = (s[l] || []).filter(x => items[x.id]); });
  }

  /* ---------- how far along ---------- */
  const rxPartLeft = (s, k) => (s[{ back: "back", fresh: "learn", spot: "spot", songs: "songs" }[k]] || []).length;
  function rxDayDone(s) {
    const p = s.plan, steps = s.steps.filter(x => rxIsRh(x.id)).length, rh = p.rh.length + p.freshRh.length, frac = {}, now = s.cur && !s.cur.done && s.cur.pick && s.cur.pick.from ? 1 : 0;
    ["back", "fresh", "spot", "songs"].forEach(k => { const n = s.len[k]; frac[k] = n ? 1 - Math.min(n, rxPartLeft(s, k) + (s.part === k ? now : 0)) / n : 1; });
    frac.rhythm = rh ? Math.max(0, 1 - (s.rhythm.length + 2 * s.freshRh.length + steps) / (p.rh.length + 2 * p.freshRh.length)) : 1;
    const at = s.part ? RX_PART_ORDER.indexOf(s.part) : 9; RX_PART_ORDER.forEach((k, i) => { frac[k] = i < at ? 1 : i > at ? 0 : Math.max(0, Math.min(1, frac[k])); });
    frac.exam = s.exam ? s.exam.done / Math.max(1, s.exam.n) : 1;
    const L = s.reading; frac.read = L ? L.over ? 1 : (L.i || 0) / Math.max(1, L.n) : 0;
    return frac;
  }
  function rxDayLeft(s) { const f = rxDayDone(s); return Object.keys(s.plan.sec).reduce((a, k) => a + s.plan.sec[k] * (1 - (f[k] == null ? 1 : f[k])), 0); }
  // the name of the step you are in, and which of how many you are at
  function rxPartNow(s) {
    const c = s.cur;
    if (s.only) {
      const o = s.only, name = o.name || RX_TRACK_NAME[o.tr], left = o.mode === "learn" && !rxIsRh(o.ids[0]) ? s.learn.length + s.spot.length : 0;
      if (o.mode === "row") return [name, `${Math.min(o.rows, o.rowsDone + 1)} of ${o.rows}`];
      if (o.mode === "learn") return rxIsRh(o.ids[0]) ? [name, `${Math.max(1, Math.min(o.want, o.fresh.length + (c && !c.done && /^(study|try)$/.test(c.kind) && !rxSt(c.id) ? 1 : 0)))} of ${o.want}`] : [name, `${Math.max(1, Math.min(o.len, o.len - left))} of ${o.len}`];
      return [name, `${Math.max(1, Math.min(o.n, o.n - o.queue.length))} of ${o.n}`];
    }
    if (s.quiz) return ["What you know", ""];
    if (s.reading && !s.reading.over) return [RX_PART.read, rxRead ? `${rxRead.i} of ${rxRead.n}` : `${Math.min(s.reading.n, s.reading.i + 1)} of ${s.reading.n}`];
    if (s.exam && s.phase === "exam") return [rxUp(rxExamName(s.exam.track)), `${Math.min(s.exam.n, s.exam.done + 1)} of ${s.exam.n}`];
    const p = s.plan; if (!p || !s.part || (c && c.kind === "warm")) return ["", ""];
    if (s.part === "rhythm") { const of = p.rh.length + p.freshRh.length; return [RX_PART.rhythm, of ? `${Math.max(1, Math.min(of, of - s.rhythm.length - s.freshRh.length))} of ${of}` : ""]; }
    const of = s.len[s.part]; return [RX_PART[s.part], of ? `${Math.max(1, Math.min(of, of - rxPartLeft(s, s.part)))} of ${of}` : ""];
  }

  /* ---------- the card at the start of each step ----------
     What the step is, what is in it and why, for as long as it takes to read. Nothing has to be pressed. */
  function rxStepSay(s, part) {
    const p = s.plan, at = p.steps.indexOf(part), ids = p.fresh, chords = [...new Set(ids.filter(id => /^ch[ys]:/.test(id)).map(rxKey))];
    const say = { back: "What you learned before, a line at a time.", fresh: rxFreshIdea(ids), spot: p.held.length && ids.some(id => RX_PAGE.test(id)) ? "Play what you see. Today’s are mixed in with older ones." : "Play what you see.", songs: "Four chords from each song, written out or by name.", rhythm: "Play it on G, with the beat.", read: "Music you haven’t seen. Keep going, even past a slip." }[part];
    const what = part === "fresh" ? rxUp(rxFreshNames(ids)) : part === "songs" ? (chords.length ? `With ${rxAndList(chords.map(k => RX_CHORD[k].symbol))}` : "") : "";
    return { at: at + 1, of: p.steps.length, name: RX_PART[part], what, say };
  }
  // how long a card stays: the time it takes to read, and a moment to put your hands back
  const rxStepMs = (x) => Math.max(2200, Math.min(5600, 1100 + 250 * `${x.name} ${x.what} ${x.say}`.split(/\s+/).length));
  // the names of what is new, chords first: “Am, Dm and Em, and the notes A to D”
  function rxFreshNames(ids, all) {
    const chords = [...new Set(ids.filter(id => /^ch[ys]:/.test(id)).map(id => RX_CHORD[rxKey(id)].symbol))], page = chords.length && !ids.some(id => rxFacet(id) === "chy"), notes = rxNotesSay(ids.filter(id => rxFacet(id) === "note")), rest = all ? rxFreshSay(ids.filter(id => !/^(chy|chs|note):/.test(id))) : [];
    const main = [chords.length ? `${rxAndList(chords)}${page ? " on the page" : ""}` : "", notes].filter(Boolean).join(", and ");
    return main && rest.length ? `${main}. Also ${rxAndList(rest.map(lc))}` : main || rxAndList(rest.length ? rest : rxFreshSay(ids));
  }
  // “the notes C to G”, “the bass notes E, F and G”
  function rxNotesSay(ids) {
    if (!ids.length) return ""; const p = ids.map(id => POS_BY_ID[rxKey(id)]).sort((a, b) => a.d - b.d), one = p.every(q => q.clef === p[0].clef), run = one && p.length > 3 && p.every((q, i) => !i || q.d === p[i - 1].d + 1);
    return `the ${one && p[0].clef === "bass" ? "bass " : ""}note${ids.length === 1 ? "" : "s"} ${run ? `${p[0].letter} to ${p[p.length - 1].letter}` : rxAndList(p.map(q => q.letter))}`;
  }
  // the one idea of the day's chords, or of its notes when there are no chords
  function rxFreshIdea(ids) {
    const chord = ids.find(id => /^ch[ys]:/.test(id)), other = ids.find(id => (RX_GROUP_OF[id] || {}).say), g = RX_GROUP_OF[chord || other]; return g ? g.say : "Each one is shown first, and then you play it without help.";
  }

  /* ---------- why this, now ---------- */
  function rxAgoSay(ts) { const d = rxDayNo(rxMemToday()) - rxDayNo(formatLocalISODate(new Date(ts))); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 7 ? new Date(ts).toLocaleDateString("en-US", { weekday: "long" }) : d < 12 ? "a week ago" : d < 24 ? `${Math.round(d / 7)} weeks ago` : d < 46 ? "four weeks ago" : d < 320 ? `${["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][Math.round(d / 30.4) - 2]} months ago` : "a year ago"; }
  // worked out once, when the question comes: answering it changes the record it goes by
  function rxWhy() { const c = rxMem.s && rxMem.s.cur; return !c || rxPlaying !== "lesson" ? "" : c.why != null ? c.why : c.why = c.done ? "" : rxWhyNow(rxMem.s, c); }
  function rxWhyNow(s, c) {
    if (/^(chy|inv):/.test(c.id) && c.kind === "step") return "";   // the line over the name says it
    if (c.kind === "study" && rxFacet(c.id) === "row") { const l = [...new Set(rxRowIds(c.id).flat().map(id => (RX_GROUP_OF[id] || {}).tip))].filter(Boolean); return l.length === 1 ? l[0] : ""; }
    if (c.kind === "step") return c.pick.step.again ? "You missed this one earlier" : c.pick.from === "learn" ? "Now without help" : "";
    if (c.kind === "quiz") return s.log.filter(q => q.kind === "quiz").length < 2 ? "Play it if you know it. If you don’t, just wait." : "";
    if (c.kind === "row") return rxRowWhy(c);
    if (c.kind === "try" && c.pick.sure) return "You may know this one already";
    return "";
  }
  function rxRowWhy(c) {
    const s = rxMem.s, [kind, how, list] = rxKey(c.id).split("|"), hand = kind === "c" ? rxUp(RX_HAND[how]) : "";   // chords asked by name say which hand
    if (c.pick.hit) return `${hand ? `${hand}. ` : ""}${c.pick.hit[1]}, ${c.pick.hit[2]}`;
    if (c.pick.again) return hand || "You missed some of these earlier";
    if (kind === "n") return c.pick.learn ? Object.keys(c.pick.as || {}).length < new Set(list.split(",")).size ? "Mixed with others you know" : "The same notes in another order" : how !== "C" ? "Mind the key signature" : "Read them as one line";
    const song = rxRowSong(list.split(",")), fresh = [...new Set(list.split(",").map(x => x.split("/")[0]))].filter(x => (s.introduced || []).includes((kind === "s" ? "chs:" : "chy:") + x)).map(x => RX_CHORD[x].symbol);
    const say = song ? `As in “${song}”` : fresh.length ? `With ${rxAndList(fresh)} from today` : "";
    return !hand ? say : say ? `${hand}, ${say[0].toLowerCase()}${say.slice(1)}` : hand;
  }

  /* ---------- the plan in words ---------- */
  const RX_KIND_SAY = [["note", /^(note|acc):/], ["chord", /^(chy|chs|inv|ivs):/], ["scale", /^sc:/], ["interval", /^(rd|inm|ear):/], ["key", /^ks[mr]?:/], ["rhythm", /^rh:/]];
  function rxCountSay(ids) { return rxAndList(RX_KIND_SAY.map(([w, re]) => [w, new Set(ids.filter(id => re.test(id)).map(id => /^(chy|chs|inv|ivs):/.test(id) ? rxKey(id) : id)).size]).filter(x => x[1]).map(([w, n]) => `${n} ${w}${n === 1 ? "" : "s"}`)); }
  // the new things by name: “Chords D, A and E”, “The C major scale”
  function rxFreshSay(ids) {
    const by = []; ids.filter(id => !(rxFacet(id) === "chs" && ids.includes("chy:" + rxKey(id))) && !(rxFacet(id) === "ivs" && ids.includes("inv:" + rxKey(id)))).forEach(id => { const f = rxFacet(id), l = by.find(x => x[0] === f); if (l) l[1].push(id); else by.push([f, [id]]); });
    return by.map(([f, l]) => {
      const n = l.length, names = rxAndList([...new Set(l.map(id => f === "note" ? rxPosName(id) : f === "acc" ? rxAccSay(id) : rxChipText(id)))]);
      if (f === "chy") return `${n === 1 ? "Chord" : "Chords"} ${names}`;
      if (f === "note") return n === 1 && names === "middle C" ? "Middle C" : `${n === 1 ? "Note" : "Notes"} ${names}`;
      if (f === "acc") return `${rxKey(l[0]).endsWith("#") ? "Sharps" : "Flats"} ${names}`;
      if (f === "chs" || f === "ivs") return `${names} on the page`;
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
  // the steps of a plan: [which, name, what is in it, minutes]
  function rxPlanRows(p) {
    const rows = [], many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    if (p.ex && p.ex !== "final") rows.push(["exam", rxUp(rxExamName(p.ex)), `${rxTrackItems(p.ex).length} questions on everything in it`, p.sec.exam]);
    if (p.ex === "final") rows.push(["exam", "The final exam", `${RX_FINAL_N} questions from every topic`, p.sec.exam]);
    const wait = p.wait && !p.fresh.length ? ". Nothing new until more of these have settled." : "", page = p.fresh.filter(id => RX_PAGE.test(id));
    if (p.back.length + p.off.length) rows.push(["back", RX_PART.back, (p.back.length ? `${rxUp(rxCountSay(p.back))} from before${p.off.length ? `, and ${p.off.length} you may know already` : ""}` : `${rxUp(rxCountSay(p.off))} you may know already`) + wait, p.sec.back]);
    if (p.fresh.length) rows.push(["fresh", RX_PART.fresh, rxUp(rxFreshNames(p.fresh, true)), p.sec.fresh]);
    if (p.sec.spot > 0) rows.push(["spot", RX_PART.spot, page.length ? p.held.length ? `Spot them on the staff, mixed with ${p.held.length} older ones` : "Spot them on the staff" : `${rxUp(rxCountSay(p.held))} to spot on the staff`, p.sec.spot]);
    if (p.hits.length) rows.push(["songs", RX_PART.songs, rxHitSay(p.hits), p.sec.songs]);
    if (p.rh.length + p.freshRh.length) rows.push(["rhythm", RX_PART.rhythm, [p.rh.length ? `${many(p.rh.length, "pattern")} to bring back` : "", p.freshRh.length ? `${p.rh.length ? "and " : ""}${p.freshRh.length} new` + (p.rh.length ? "" : `: ${lc(RX_GROUP_OF[p.freshRh[0]].title)}`) : ""].filter(Boolean).join(" "), p.sec.rhythm]);
    if (p.ex === "final" && !p.lines) { if (p.sec.read) rows.push(["read", RX_PART.read, "A page to read in time", p.sec.read]); }
    else if (p.lines) rows.push(["read", RX_PART.read, `${many(p.lines, "line")} of music you haven’t seen`, p.sec.read]);
    const mins = rxMinutes(rows.map(r => r[3]), p.mins); rows.forEach((r, i) => { r[3] = mins[i]; });
    return rows;
  }

  /* ---------- tomorrow ---------- */
  function rxTomorrow() {
    const end = new Date(); end.setHours(48, 0, 0, 0); const m = rxM(), ids = Object.keys(m.items).filter(id => RX_GROUP_OF[id] && m.items[id].due && m.items[id].due < end.getTime());
    const next = RX_GROUPS.filter(g => /^CS/.test(g.id)).map(g => g.items.map(rxKey).filter(k => rxUnmet("chy:" + k) || rxUnmet("chs:" + k))).find(l => l.length);
    return { n: ids.length, chords: next ? next.map(k => RX_CHORD[k].symbol) : [] };
  }
  function rxTomorrowSay() {
    const t = rxTomorrow(), a = t.n ? `${t.n} thing${t.n === 1 ? "" : "s"} come${t.n === 1 ? "s" : ""} back` : "", b = t.chords.length ? `${a ? "the next chord" : "The next chord"}${t.chords.length === 1 ? " is" : "s are"} ${rxAndList(t.chords)}` : "";
    return a || b ? `Tomorrow ${[a, b].filter(Boolean).join(", and ")}.`.replace("Tomorrow The", "Tomorrow the") : "";
  }
