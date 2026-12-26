  /* =====================================================================
     THE DAY'S LESSON
     Always the same steps in the same order, and each is over when its list is:
       warm up       what is due, all kinds mixed, each asked once
       learn         three chords and a set of notes. Each is shown first, with what gives it away, and then asked for without help
       on the page   the same chords and notes where they stand on the staff, mixed with older ones: see it, play it
       in songs      the chords in the order real songs have them, a different song every time
       read          lines of music you haven't seen, for the time that is left
     On the days rhythm has a turn it comes before the reading.

     What it rests on:
     - Of seven tests, the one that best told how well pianists read at sight was seeing chords for a moment and remembering them (Waters,
       Townsend and Underwood 1998). So a chord is learned as a shape on the page on the day it is learned from its name.
     - Once a thing has been right a time or two, going over it again the same day does next to nothing for a month from now (Rohrer and
       others 2005; Vaughn, Dunlosky and Rawson 2016). Coming back to it on other days does (Rawson and Dunlosky 2022). So a new chord is asked
       for by itself twice, once from its name and once from the page, and is met after that in songs.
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
  const rxCardSec = () => rxPace().card || 8;
  // seconds a set takes: a card for each chord or for a whole set of notes, and then each thing asked for
  function rxNewSecs(ids) {
    const p = rxPace(), names = new Set(ids.filter(id => /^(chy|chs|inv|ivs):/.test(id)).map(rxKey)), notes = ids.filter(id => /^(note|acc):/.test(id)), rest = ids.filter(id => !/^(chy|chs|inv|ivs|note|acc):/.test(id));
    return names.size * rxCardSec() + ids.filter(id => /^(chy|inv):/.test(id)).length * p.play + ids.filter(id => /^(chs|ivs):/.test(id)).length * p.read * 1.3 + (notes.length ? rxCardSec() + notes.length * 2 * p.read : 0) + rest.reduce((a, id) => a + 3 * p[rxBlockOf(id)] + 3, 0);
  }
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
      let ids = turned ? unmet.slice(0, 3).flatMap(id => [id, rxTwin(id)].filter(x => x && rxUnmet(x))) : unmet.slice(0, unmet.length <= l.n + 1 && !rxIsRh(unmet[0]) ? unmet.length : l.n);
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
    const now = Date.now(), T = (more ? Math.min(8, rxLessonMins()) : rxLessonMins()) * 60, pace = rxPace(), ex = more ? null : rxExamToday(), inExam = new Set(ex && ex !== "final" ? rxTrackItems(ex) : []);
    const cost = (ids, k) => ids.reduce((a, id) => a + pace[rxBlockOf(id)], 0) * (k || 1), due = rxDueIds(now).filter(id => RX_GROUP_OF[id] && !inExam.has(id));
    const exam = ex ? (ex === "final" ? RX_FINAL_N : rxTrackItems(ex).length) * (ex === "rhythm" || ex === "scales" ? 9 : 4) : 0;
    const room = Math.max(0.3 * T, T - exam), reads = rxReadReady(), fine = !ex && rxLoad(true).ok, spare = RX_DAY_MOST - rxNewToday();
    const tRead = ex === "final" ? 90 : reads ? Math.max(76, 0.33 * room) : 0, tSongs = 0.2 * room, tBack = room - tRead - tSongs - (fine ? 0.2 * room : 0);
    // what is due, and when that is more than there is time for, whatever is likeliest to slip; the rest waits a day
    let back = due; const again = 1.2;
    if (cost(due, again) > tBack) {
      const risk = due.map(id => [id, rxRecall(id, now)]).sort((a, b) => a[1] - b[1]).map(x => x[0]); let sec = 0;
      back = risk.filter(id => (sec += cost([id], again)) <= tBack);
    }
    const late = due.length - back.length, off = ex ? [] : rxSureIds().slice(0, 12); while (off.length && cost(back, again) + cost(off) > tBack) off.pop();
    const want = T >= 900 ? 20 : 15, most = !fine ? 0 : Math.min(spare, late > 10 ? 0 : late || due.length > 40 ? 6 : due.length > 28 ? 11 : want);
    const fresh = most > 0 ? rxFreshPick(most, room - tRead - tSongs - cost(back, again) - cost(off), new Set(back)) : [];
    const rh = (l) => l.filter(rxIsRh), one = (l) => l.filter(id => !rxIsRh(id)), page = (l) => l.filter(id => RX_PAGE.test(id));
    // of what is due and stands on the page, the chords and some of the notes wait for “On the page”, so that what is new there comes mixed with what isn't
    const stand = page(one(back)), chords = stand.filter(id => /^(chs|ivs):/.test(id)).slice(0, 8), other = stand.filter(id => !chords.includes(id) && !/^(chs|ivs):/.test(id));
    let held = chords.concat(other.slice(0, Math.max(0, Math.min(8 - chords.length, Math.floor(other.length / 2))))); if (!page(fresh).length && held.length < 4) held = [];
    // a few songs with three chords, more with more
    const known = new Set(Object.keys(rxM().items).concat(rxSureIds(), fresh).filter(id => /^chy:/.test(id))).size, rowSec = Object.assign({ read: 8, play: 11 }, rxTeacher().rowPace || {});
    const songs = ex === "final" || known < 3 ? [] : rxPickHits(Math.max(2, Math.min(known < 6 ? 4 : known < 9 ? 6 : known < 15 ? 8 : 10, Math.round(tSongs / rowSec.play))), fresh, more ? 1 + ((state.guidedHistory || []).length % 50) : 0);
    const p = { more: !!more, ex, due: due.length, late, wait: !fine && !ex, back: one(back).filter(id => !held.includes(id)), off: one(off), held, fresh: one(fresh), rh: rh(back).concat(rh(off)), freshRh: rh(fresh), hits: songs, lines: 0 };
    const spot = page(p.fresh);
    p.sec = { exam, back: cost(p.back, again) + cost(p.off), fresh: Math.max(0, rxNewSecs(p.fresh) - spot.length * pace.read * 1.1), spot: (spot.length + held.length) * pace.read * 1.25, songs: songs.length * rowSec.play, rhythm: cost(p.rh, again) + rxNewSecs(p.freshRh), read: 0 };
    if (!spot.length && !held.length) p.sec.spot = 0;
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
  // notes shown in order, and then as a line in another order, long enough to be worth reading
  function rxNoteScript(ids) {
    const put = (id) => rxFacet(id) === "acc" ? rxKey(id) : rxKey(id), row = (l) => `row:n|C|${l.map(put).join()}`, same = (a, b) => a.join() === b.join();
    let turn = rxMix(ids); for (let k = 0; k < 12 && ids.length > 2 && (same(turn, ids) || same(turn, ids.slice().reverse())); k++) turn = rxMix(ids);
    while (turn.length < Math.min(5, ids.length + 2)) { const more = ids.filter(id => id !== turn[turn.length - 1] && id !== turn[turn.length - 2]); turn.push((more.length ? more : ids.filter(id => id !== turn[turn.length - 1]))[Math.floor(Math.random() * Math.max(1, more.length))] || ids[0]); }
    return [{ k: "card", id: row(ids), meets: ids }].concat(ids.length > 1 ? [{ k: "row", id: row(turn) }] : []);
  }
  function rxLearnScript(ids) {
    const out = [], has = new Set(ids), three = (l) => { const o = []; for (let i = 0; i < l.length; i += l.length - i === 4 ? 4 : 3) o.push(l.slice(i, i + (l.length - i === 4 ? 4 : 3))); return o; };
    // shown one after another, and then each asked for with nothing to look at. The last one shown is not the first one asked
    const teach = (l, show, ask) => three(l).forEach(set => { set.forEach(x => out.push(Object.assign({ k: "card" }, show(x)))); let q = rxMix(set); if (q.length > 1 && q[0] === set[set.length - 1]) q = q.slice(1).concat(q[0]); q.forEach(x => ask(x) && out.push(ask(x))); });
    [["chy", "chs"], ["inv", "ivs"]].forEach(([name, page]) => {
      const keys = [...new Set(ids.filter(id => rxFacet(id) === name || rxFacet(id) === page).map(rxKey))]; if (!keys.length) return;
      teach(keys, k => { const l = [`${name}:${k}`, `${page}:${k}`].filter(id => has.has(id)); return { id: l[0], meets: l }; }, k => ({ k: "ask", id: has.has(`${name}:${k}`) ? `${name}:${k}` : `${page}:${k}`, last: has.has(`${name}:${k}`) }));
    });
    const notes = ids.filter(id => rxFacet(id) === "note"), accs = ids.filter(id => rxFacet(id) === "acc"); [notes, accs].forEach(l => { if (l.length) out.push(...rxNoteScript(l)); });
    // the rest, a kind at a time
    const rest = ids.filter(id => !/^(chy|chs|inv|ivs|note|acc|rh):/.test(id)), kinds = [...new Set(rest.map(rxFacet))];
    kinds.forEach(f => teach(rest.filter(id => rxFacet(id) === f), id => ({ id, meets: [id] }), id => ({ k: "ask", id, last: !RX_PAGE.test(id) })));
    return out;
  }
  // new things on the page once each, in among older ones, chords and notes by turns
  function rxSpotScript(fresh, held, old) {
    const how = {}; fresh.forEach(id => { how[id] = "ask"; }); (held || []).forEach(id => { how[id] = "due"; }); (old || []).forEach(id => { how[id] = "old"; });
    const l = rxSpread(Object.keys(how)), near = (a, b) => { if (!a || !b || rxFacet(a) !== "note" || rxFacet(b) !== "note") return false; const p = POS_BY_ID[rxKey(a)], q = POS_BY_ID[rxKey(b)]; return p && q && p.clef === q.clef && Math.abs(p.d - q.d) <= 1; };
    for (let i = 1; i < l.length - 1; i++) if (near(l[i - 1], l[i])) [l[i], l[i + 1]] = [l[i + 1], l[i]];
    return l.map(id => ({ k: how[id], id, last: true }));
  }
  function rxDaySet(s, plan) {
    Object.assign(s, { plan, part: "back", tests: rxSpread(plan.back), offs: rxSpread(plan.off), learn: rxLearnScript(plan.fresh), spot: rxSpotScript(plan.fresh.filter(id => RX_PAGE.test(id)), plan.held), songs: plan.hits.slice(), rhythm: plan.rh.slice(), freshRh: plan.freshRh.slice(), run: 0, shown: "" });
    s.songs0 = rxHitCount(rxHitKnow().names);
    s.len = { back: s.tests.length + s.offs.length, fresh: s.learn.length, spot: s.spot.length, songs: s.songs.length };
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
  // the next entry of a script, passing over any that has nothing to stand on: a card already met, or a question whose card never came
  function rxScriptPick(s, from) {
    while (s[from] && s[from].length) {
      const e = s[from].shift(), base = { id: e.id, from, e };
      if (e.k === "card") { const meets = e.meets.filter(id => !rxSt(id)); if (meets.length) return Object.assign(base, { kind: "study", meets }); continue; }
      if (e.k === "row") { if (rxRowIds(e.id).flat().every(id => rxSt(id))) return Object.assign(base, { kind: "row", block: rxBlockOf(e.id), learn: true }); continue; }
      if (!rxSt(e.id)) continue;
      if (e.k === "due") { if (rxIsDue(rxSt(e.id))) return Object.assign(base, { kind: "test" }); continue; }
      if (e.k === "old") return Object.assign(base, { kind: "drill", drill: { id: e.id, run: 0, reps: 0, spacer: true } });
      return Object.assign(base, { kind: "step", step: { id: e.id, at: 0, last: !!e.last, misses: 0 } });
    }
    return null;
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
      const rhythm = s.part === "rhythm", steps = s.steps.filter(x => rxIsRh(x.id) === rhythm).sort((a, b) => a.at - b.at), last = (s.recent || []).slice(rhythm ? -1 : -3), ready = steps.filter(x => x.at <= s.n && !last.includes(x.id));
      if (s.part === "back") {
        if (ready.length) return rxStep(ready[0]);
        if (s.tests.length + s.offs.length) return rxNextBack(s);
      } else if (s.part === "fresh" || s.part === "spot") {
        // but not in between the cards of one set
        const list = s.part === "fresh" ? s.learn : s.spot, midSet = s.part === "fresh" && list[0] && list[0].k === "card" && s.lastKind === "study";
        if (ready.length && !midSet) return rxStep(ready[0]);
        const p = rxScriptPick(s, s.part === "fresh" ? "learn" : "spot"); if (p) return p;
      } else if (s.part === "songs") {
        // a question alone between one song and the next, at most
        if (ready.length && s.run < 1) { s.run++; return rxStep(ready[0]); }
        const r = rxSongPick(s); if (r) { s.run = 0; return r; }
        // whatever is still waiting for its turn is asked now, if anything has come since; otherwise it has had enough for one day
        const next = steps.find(x => !last.slice(-2).includes(x.id)); if (next) return rxStep(next);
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
    s.tests = (s.tests || []).filter(id => items[id] && due.has(id)); s.rhythm = (s.rhythm || []).filter(id => items[id] ? due.has(id) : rxSure(id));
    s.offs = (s.offs || []).filter(rxSure); s.freshRh = (s.freshRh || []).filter(id => !items[id]);
    const coming = new Set((s.learn || []).filter(e => e.k === "card").flatMap(e => e.meets));
    s.learn = (s.learn || []).filter(e => e.k === "card" ? e.meets.some(id => !items[id]) : rxFacet(e.id) === "row" || items[e.id] || coming.has(e.id));
    s.spot = (s.spot || []).filter(e => e.k === "due" ? items[e.id] && due.has(e.id) : items[e.id] || coming.has(e.id)); s.songs = s.songs || [];
    ["steps", "drill"].forEach(l => { s[l] = (s[l] || []).filter(x => items[x.id]); });
  }

  /* ---------- how far along ---------- */
  const rxPartLeft = (s, k) => k === "back" ? s.tests.length + s.offs.length : k === "fresh" ? s.learn.length : k === "spot" ? s.spot.length : k === "songs" ? s.songs.length : 0;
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
    const say = { back: "What you learned before, while it’s due.", fresh: rxFreshIdea(ids), spot: p.held.length && ids.some(id => RX_PAGE.test(id)) ? "Play what you see. Today’s are mixed in with older ones." : "Play what you see.", songs: "Four chords from each song, written out or by name.", rhythm: "Play it on G, with the beat.", read: "Music you haven’t seen. Keep going, even past a slip." }[part];
    const what = part === "fresh" ? rxFreshNames(ids) : part === "songs" ? (chords.length ? `With ${rxAndList(chords.map(k => RX_CHORD[k].symbol))}` : "") : "";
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
  function rxAgoSay(ts) { const d = rxDayNo(rxMemToday()) - rxDayNo(formatLocalISODate(new Date(ts))); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 7 ? new Date(ts).toLocaleDateString("en-US", { weekday: "long" }) : d < 12 ? "a week ago" : d < 24 ? `${Math.round(d / 7)} weeks ago` : d < 46 ? "four weeks ago" : "two months ago"; }
  // worked out once, when the question comes: answering it changes the record it goes by
  function rxWhy() { const c = rxMem.s && rxMem.s.cur; return !c || rxPlaying !== "lesson" ? "" : c.why != null ? c.why : c.why = c.done ? "" : rxWhyNow(rxMem.s, c); }
  function rxWhyNow(s, c) {
    if (/^(chy|inv):/.test(c.id) && c.kind === "step") return "";   // the line over the name says it
    const st = rxSt(c.id);
    if (c.kind === "study" && rxFacet(c.id) === "row") { const l = [...new Set(rxRowIds(c.id).flat().map(id => (RX_GROUP_OF[id] || {}).tip))].filter(Boolean); return l.length === 1 ? l[0] : ""; }
    if (c.kind === "step") return c.pick.step.again ? "You missed this one earlier" : c.pick.from === "learn" ? "Now without help" : "";
    if (c.kind === "quiz") return s.log.filter(q => q.kind === "quiz").length < 2 ? "Play it if you know it. If you don’t, just wait." : "";
    if (c.kind === "row") return rxRowWhy(c);
    if (c.kind === "try" && c.pick.sure) return "You may know this one already";
    return "";
  }
  function rxRowWhy(c) {
    if (c.pick.hit) return `${c.pick.hit[1]}, ${c.pick.hit[2]}`;
    const s = rxMem.s, [kind, , list] = rxKey(c.id).split("|"); if (kind === "n") return c.pick.learn ? "Now without help, in another order" : "Read them as one line";
    const song = rxRowSong(list.split(",")), fresh = [...new Set(list.split(",").map(x => x.split("/")[0]))].filter(x => (s.introduced || []).includes((kind === "s" ? "chs:" : "chy:") + x)).map(x => RX_CHORD[x].symbol);
    return song ? `As in “${song}”` : fresh.length ? `With ${rxAndList(fresh)}, new today` : "";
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
