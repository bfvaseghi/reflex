  /* =====================================================================
     WHEN A THING COMES BACK
     FSRS decides (version 6, the memory model in Anki; open-spaced-repetition, MIT). For each thing it keeps a stability, which is the days until
     the chance of getting it right has slipped to nine in ten, and a difficulty from 1 to 10. Both are worked out from the record itself: how it
     went on the day it was learned, and every cold answer since, with the days in between. It is asked again on the day its chance is down to RX_KEEP.

     What an answer counts as:
       missed                        Again
       right, but slow               Hard
       right and quick               Good
       known before it was taught    Easy

     The wait FSRS gives may be cut short:
       new, or just missed    the next day. What comes after it in the program waits for that check, and it is where FSRS learns the most
       right, but slow        every few days until it comes quickly. FSRS is about remembering, and this is about speed
       not memorized yet      a week at most, and then four weeks, so that the tests "memorized" rests on come as soon as they can count. This is also the
                              one place where a wait may grow: what FSRS would ask after three weeks is given the whole four
       memorized              a year at most
     ===================================================================== */
  const RX_KEEP = 0.9, RX_KEEP_LEAST = 0.8, RX_KEEP_STEP = 0.02, RX_ROOM_N = 4, RX_MOST_D = { 1: 1, 2: 7, 3: 28, 4: 365 }, RX_SLOW_D = { 1: 3, 2: 3, 3: 7, 4: 14 }, RX_NIGHT = 10 * 3600000;
  // the standard settings, worked out from some 700 million answers in Anki
  const RX_W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];

  /* ---------- the model ---------- */
  const rxCurve = (w) => Math.pow(0.9, -1 / w[20]) - 1;
  // the chance of recall so many days after an answer, and the days until it is down to keep
  const rxChance = (w, days, s) => Math.pow(1 + rxCurve(w) * days / s, -w[20]);
  const rxDaysTo = (w, s, keep) => s * (Math.pow(keep, -1 / w[20]) - 1) / rxCurve(w);
  // one more answer on a memory [stability, difficulty]. days: since the last one. g: 1 Again, 2 Hard, 3 Good, 4 Easy. With no memory yet it is the first
  function rxAfter(w, mem, days, g) {
    const lie = (x, a, b) => Math.max(a, Math.min(b, x));
    if (!mem) return [Math.max(0.1, w[g - 1]), lie(w[4] - Math.exp((g - 1) * w[5]) + 1, 1, 10)];
    const s = mem[0], d = mem[1]; let n;
    if (days < 1) { const k = Math.pow(s, -w[19]) * Math.exp(w[17] * (g - 3 + w[18])); n = s * (g > 1 ? Math.max(1, k) : k); }
    else {
      const gone = 1 - rxChance(w, days, s);
      n = g === 1 ? Math.min(w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(gone * w[14]), s / Math.exp(w[17] * w[18]))
        : s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(gone * w[10]) - 1) * (g === 2 ? w[15] : g === 4 ? w[16] : 1));
    }
    return [lie(n, 0.001, 36500), lie(w[7] * (w[4] - Math.exp(3 * w[5]) + 1) + (1 - w[7]) * (d - w[6] * (g - 3) * (10 - d) / 9), 1, 10)];
  }

  /* ---------- a record, as FSRS sees it ---------- */
  const rxSettings = (m) => { const f = (m || rxM()).fit; return f && f.w && f.w.length === 21 ? f.w : RX_W; };
  /* Nine in ten is the aim, as in Anki, and FSRS leaves that to whoever uses it: a lower aim is fewer reviews. When three of the last four lessons had more
     due than they could hold, it settles for a little less, down to eight in ten, so that new things still get their turn. With room to spare it goes up. */
  const rxKeep = () => ((state.teacher || {}).mem2 || {}).keep || RX_KEEP;
  function rxKeepRoom(over) {
    const m = rxM(), was = rxKeep(), l = m.full = (m.full || []).concat(over ? 1 : 0).slice(-RX_ROOM_N), n = l.reduce((a, x) => a + x, 0); if (l.length < RX_ROOM_N) return;
    const now = Math.round(100 * (n >= RX_ROOM_N - 1 ? Math.max(RX_KEEP_LEAST, was - RX_KEEP_STEP) : n === 0 ? Math.min(RX_KEEP, was + RX_KEEP_STEP) : was)) / 100;
    if (now !== was) { m.keep = now; m.full = []; rxReplan(m); }
  }
  // the number of a day, counted by the calendar, so clocks that change don't matter. The 1 keeps it in step with the numbers already on file for tunes and songs
  const rxDayNo = (d) => Date.parse(d + "T00:00:00Z") / 86400000 + 1;
  const rxShiftDay = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return formatLocalISODate(x); };
  // a day begins at four in the morning here: early enough for any lesson, and clear of the hour that clocks change
  const rxDawn = (d) => new Date(d + "T04:00:00").getTime(), rxIsoOf = (ts) => formatLocalISODate(new Date(ts));
  const rxGrade = (t) => !t.ok ? 1 : t.slow ? 2 : 3;
  // how it went the day it was learned: whether it could be played from memory the first time it was asked. Older records don't say, and count as if it could
  const rxFirstGrade = (st) => st.first || (st.knew ? 4 : 3);
  // the memory a record adds up to, [stability, difficulty], and the day of its last answer. upto: as it stood on that day
  function rxMemory(st, upto, w) {
    w = w || rxSettings(); const tests = st.tests || [], base = st.base && (!upto || st.base.d <= upto) ? st.base : null, first = base ? base.d : st.introDay || (tests[0] && tests[0].d) || (st.intro ? rxIsoOf(st.intro) : "");
    if (!first || (upto && first > upto)) return null;
    let mem = base ? [base.v.stability, base.v.difficulty] : rxAfter(w, null, 0, rxFirstGrade(st)), day = first;
    for (const t of tests) { if (upto && t.d > upto) break; mem = rxAfter(w, mem, Math.max(0, rxDayNo(t.d) - rxDayNo(day)), rxGrade(t)); day = t.d; }
    return { mem, day };
  }
  // the oldest test on a long record, folded into the memory it leaves behind
  function rxFoldTest(st, w) {
    w = w || rxSettings(); const t = st.tests.shift(), a = st.base ? [st.base.v.stability, st.base.v.difficulty] : rxAfter(w, null, 0, rxFirstGrade(st)), from = st.base ? st.base.d : st.introDay || t.d;
    const [s, d] = rxAfter(w, a, Math.max(0, rxDayNo(t.d) - rxDayNo(from)), rxGrade(t)), r = (x) => Math.round(x * 1000) / 1000;
    st.base = { d: t.d, v: { difficulty: r(d), stability: Math.max(0.001, r(s)) } };
  }
  // the days a thing would last, going by its tests up to a given date (today when none is given)
  function rxLasts(id, upto) { const st = rxSt(id), q = st && rxMemory(st, upto); return q ? q.mem[0] : 0; }
  // the chance of recalling it this minute
  function rxRecall(id, now) {
    const st = rxSt(id), q = st && rxMemory(st); if (!q) return 0;
    return rxChance(rxSettings(), Math.max(0, ((now || Date.now()) - Math.max(rxDawn(q.day) + 14 * 3600000, st.intro || 0)) / 86400000), q.mem[0]);
  }
  // the last day it was asked in earnest
  function rxAskedDay(st) { const t = (st.tests || []).slice(-1)[0]; return [t && t.d, st.base && st.base.d, st.introDay, st.at ? rxIsoOf(st.at) : ""].reduce((a, d) => d && d > a ? d : a, ""); }

  /* ---------- the day it is asked next ---------- */
  function rxWaitDays(st, id, w) {
    const k = st.stage || 1, q = rxMemory(st, "", w), t = (st.tests || []).slice(-1)[0]; if (k === 1 || !q) return 1;
    // what was known before it was taught comes back a week to ten days on, not all of it on one day
    if (st.knew && !t && !st.base) return 7 + [...String(id || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
    const fsrs = Math.max(1, Math.round(rxDaysTo(w, q.mem[0], rxKeep()))), most = t && t.ok && t.slow ? RX_SLOW_D[k] : st.lasted ? 7 : RX_MOST_D[k];
    return Math.min(most, k === 3 && fsrs >= 21 ? 28 : fsrs);   // three weeks or more is made the whole four: the chance is a point or two lower for it, and the test can count
  }
  // soon: a day it was brought forward to; later: one it was put off to, so that not too much comes on one day
  function rxSetDue(st, id, w) {
    let due = rxDawn(rxShiftDay(rxAskedDay(st) || rxMemToday(), rxWaitDays(st, id, w || rxSettings())));
    if (st.later) due = Math.max(due, rxDawn(st.later)); if (st.soon) due = Math.min(due, rxDawn(st.soon));
    st.due = due;
  }
  // a slip in passing on something already learned: it is asked tomorrow, or in the next lesson, whatever day it had
  function rxAskSoon(st, days) { const d = rxShiftDay(rxMemToday(), days == null ? 1 : days); if (st.due && st.due <= rxDawn(d)) return; st.soon = d; st.due = rxDawn(d); }
  /* A review belongs to its day, so a lesson in the morning asks for the same things as one in the evening. What it does need is a night since it was
     last seen. */
  function rxIsDue(st, now) {
    now = now || Date.now(); if (!st || !st.due || st.introDay === rxMemToday()) return false;
    const end = new Date(now); end.setHours(24, 0, 0, 0);
    return st.due < end.getTime() && now - Math.max(st.lastSeen || 0, st.intro || 0) >= RX_NIGHT;
  }
  // waiting out its four weeks: the next test is the one that can show it is memorized
  function rxWaiting(id) { const st = rxSt(id); return !!st && st.stage === 3 && !st.lasted && !rxIsDue(st) && rxDayNo(rxIsoOf(st.due)) - rxDayNo(rxAskedDay(st)) >= 28; }
  /* What is about to be tested is left out of practice, so that the test measures a real gap: the last five days before the tests of the first week, and
     the last four weeks before those after it. */
  const RX_REST_D = { 2: 5, 3: 28, 4: 28 };
  function rxResting(id) { const st = rxSt(id), d = st && !st.lasted && RX_REST_D[st.stage || 1]; return !!(d && st.due && st.due - Date.now() < d * 86400000); }

  /* ---------- what a cold answer changes ----------
     Whoever asked: the lesson, an exam or you. It goes on the record, FSRS sets the next day, and the thing may move up a stage:
       held overnight    right on a later day, quick or slow
       held a week       right and quick, six days or more after that
       memorized         right and quick four weeks after the last time it was asked, and for the notes on the staves usually as quick as a sight-reader
     One that has lasted its four weeks and lacks only the speed is asked every week until it has it. A miss sends it back to learning. */
  function rxAnswered(st, id, x) {
    const before = st.stage || 1, now = Date.now(), last = rxAskedDay(st);
    rxLogTest(st, x);
    const days = last ? rxDayNo(rxMemToday()) - rxDayNo(last) : 0, night = days >= 1 && now - Math.max(st.lastSeen || 0, st.intro || 0) >= RX_NIGHT;
    delete st.soon; delete st.later; delete st.back; st.lastSeen = now;
    if (!x.ok) { st.stage = 1; st.at = now; st.fails = (st.fails || 0) + 1; delete st.lasted; }
    else {
      st.fails = 0;
      if (before === 1) { if (night) { st.stage = 2; st.at = now; } }
      else if (before === 2) { if (x.fast && rxDayNo(rxMemToday()) - rxDayNo(rxIsoOf(st.at || st.intro || now)) >= 6) { st.stage = 3; st.at = now; } }
      else {
        if (before === 3 && days >= 28) st.lasted = 1;
        if (before === 3 && x.fast && st.lasted && rxTypical(st, x.rt) <= rxSightAim(id)) { st.stage = 4; delete st.lasted; }
        st.at = now;
      }
      st.peak = Math.max(st.peak || 0, st.stage || 1);
    }
    rxSetDue(st, id);
    return (st.stage || 1) - before;
  }
  // the same outside a test: only the first answer of a day is a cold one, and what follows it that day is practice
  function rxAnsweredCold(st, id, x) { if (rxSeenToday(st)) { st.lastSeen = Date.now(); return false; } rxAnswered(st, id, x); return true; }
  // the first time it is asked for from memory, on the day it was learned
  function rxFirstTry(st, ok) { if (!st.first && !st.knew && st.introDay === rxMemToday()) st.first = ok ? 3 : 1; }
  // something new is on the record. first: how it went if it was asked before it was shown (2 right but slow, 1 missed)
  function rxMeet(id, stage, first) {
    const now = Date.now(), st = rxM().items[id] = { stage, at: now, intro: now, introDay: rxMemToday(), lastSeen: now, fails: 0, due: 0 };
    if (stage === 2) { st.peak = 2; st.knew = 1; } else if (first) st.first = first;
    rxSetDue(st, id); return st;
  }
  // the first day it could count as memorized, if every test from here goes well: 0 once it is
  function rxSoonest(st, id) {
    if ((st.stage || 1) === 4) return 0;
    const w = rxSettings(), today = rxMemToday(), q = JSON.parse(JSON.stringify(st)); let day = rxIsoOf(q.due); if (day < today) day = today;
    for (let k = 0; k < 40; k++) {
      const days = rxDayNo(day) - rxDayNo(rxAskedDay(q)), was = q.stage || 1; q.tests = (q.tests || []).concat([{ d: day, ok: true }]); delete q.soon;
      if (was === 1) { q.stage = 2; q.at = rxDawn(day); } else if (was === 2) { if (rxDayNo(day) - rxDayNo(rxIsoOf(q.at || q.intro)) >= 6) { q.stage = 3; q.at = rxDawn(day); } } else { if (days >= 28 || q.lasted) return rxDawn(day); q.at = rxDawn(day); }
      day = rxShiftDay(day, rxWaitDays(q, id, w));
    }
    return rxDawn(day);
  }

  /* ---------- a record that comes from before FSRS, or from another device ----------
     Every day is worked out afresh from the answers. What has been learned, and how well, stays as it is. Some of it may turn out to have come due already
     though it had a later day before. That comes so many a day, in the order a full lesson takes: what is still likeliest to be remembered first. */
  const RX_PLANNED = 1, RX_A_DAY = 8;
  function rxReplan(m) {
    const w = rxSettings(m), today = rxMemToday(), dawn = rxDawn(today), items = m.items || {}, over = [];
    Object.keys(items).forEach(id => {
      const st = items[id], was = st.due || 0; while ((st.tests || []).length > RX_TESTS_KEPT) rxFoldTest(st, w); if (st.back) { if (!st.soon && was) st.soon = rxIsoOf(was); delete st.back; }
      rxSetDue(st, id, w); const q = rxMemory(st, "", w);
      if (q && (st.stage || 1) > 1 && !st.soon && st.due <= dawn && was >= dawn + 86400000) over.push([id, rxChance(w, Math.max(0, rxDayNo(today) - rxDayNo(q.day)), q.mem[0])]);
    });
    over.sort((a, b) => b[1] - a[1]).forEach(([id], i) => { if (i >= RX_A_DAY) { items[id].later = rxShiftDay(today, Math.floor(i / RX_A_DAY)); rxSetDue(items[id], id, w); } });
    m.sched = RX_PLANNED;
  }

  /* ---------- settings of your own ----------
     The standard settings are those of the usual person with the usual flash card. Once there are enough answers here they are fitted to this record, as
     Optimize does in Anki: out of all settings, those that make the answers there have been likeliest, held near the standard ones by the allowance the
     official optimizer gives each of them. They have to prove themselves first. Settings fitted to the older four fifths of the answers must foretell the
     newest fifth better than the standard ones do; if they don't, the standard ones stay. It is done a little at a time, between lessons. */
  const RX_FIT_LEAST = 200, RX_FIT_MORE = 1.4;
  // how far each may move: the four first stabilities by a factor, the rest by so much
  const RX_W_ROOM = [1, 1, 1, 1, 0.57, 0.28, 0.6, 0.12, 0.39, 0.18, 0.33, 0.3, 0.09, 0.16, 0.57, 0.25, 1.03, 0, 0, 0, 0.27];
  const RX_W_LIE = [[0.001, 100], [0.001, 100], [0.001, 100], [0.001, 100], [1, 10], [0.001, 4], [0.001, 4], [0.001, 0.75], [0, 4.5], [0, 0.8], [0.001, 3.5], [0.001, 5], [0.001, 0.25], [0.001, 0.9], [0, 4], [0, 1], [1, 6], [0, 2], [0, 2], [0.01, 0.8], [0.1, 0.8]];
  const rxFitW = (x) => { const w = RX_W.map((v, i) => Math.max(RX_W_LIE[i][0], Math.min(RX_W_LIE[i][1], i < 4 ? v * Math.exp(RX_W_ROOM[i] * x[i]) : v + RX_W_ROOM[i] * x[i]))); for (let i = 1; i < 4; i++) w[i] = Math.max(w[i], w[i - 1]); return w; };
  // every record as the days between its answers and how they went; day: when, to tell the older from the newer
  function rxFitData(m) {
    return Object.keys(m.items || {}).filter(id => RX_GROUP_OF[id]).map(id => { const st = m.items[id]; let last = st.base ? st.base.d : st.introDay || (st.tests && st.tests[0] && st.tests[0].d); return { base: st.base ? [st.base.v.stability, st.base.v.difficulty] : null, first: rxFirstGrade(st), l: (st.tests || []).map(t => { const n = Math.max(0, rxDayNo(t.d) - rxDayNo(last)); last = t.d; return [n, rxGrade(t), rxDayNo(t.d)]; }) }; }).filter(q => q.l.length);
  }
  const rxFitCount = (data) => data.reduce((a, q) => a + q.l.filter(t => t[0] > 0).length, 0);
  // how surprising the answers from one day up to another are under these settings: the sum of their log losses
  function rxSurprise(w, data, from, to) {
    let sum = 0;
    for (const q of data) {
      let mem = q.base || rxAfter(w, null, 0, q.first);
      for (const [n, g, day] of q.l) {
        if (day > to) break;
        if (n > 0 && day >= from) { const p = Math.max(1e-4, Math.min(1 - 1e-4, rxChance(w, n, mem[0]))); sum -= Math.log(g > 1 ? p : 1 - p); }
        mem = rxAfter(w, mem, n, g);
      }
    }
    return sum;
  }
  // downhill from the standard settings (BFGS), a step for each call of go(); done() once it is flat
  function rxFitting(data, to) {
    const free = RX_W_ROOM.map((r, i) => r ? i : -1).filter(i => i >= 0), N = free.length, full = (y) => { const x = new Array(21).fill(0); free.forEach((i, k) => { x[i] = y[k]; }); return x; };
    const cost = (y) => rxSurprise(rxFitW(full(y)), data, -1, to) + y.reduce((a, v) => a + v * v, 0), slope = (y, f) => y.map((v, k) => { const z = y.slice(); z[k] = v + 1e-3; return (cost(z) - f) / 1e-3; });
    let y = new Array(N).fill(0), f = cost(y), g = slope(y, f), H = y.map((_, i) => y.map((__, j) => i === j ? 0.2 : 0)), n = 0, over = false;
    return {
      go() {
        if (over) return true;
        const mul = (v) => H.map(r => r.reduce((a, h, j) => a + h * v[j], 0)); let p = mul(g).map(v => -v), down = p.reduce((a, v, i) => a + v * g[i], 0);
        if (down >= 0) { H = H.map((r, i) => r.map((_, j) => i === j ? 0.2 : 0)); p = g.map(v => -0.2 * v); down = p.reduce((a, v, i) => a + v * g[i], 0); }
        const far = Math.max(...p.map(Math.abs)); let t = far > 1 ? 1 / far : 1, z = null, fz = f;
        for (let k = 0; k < 12; k++, t /= 2) { z = y.map((v, i) => v + t * p[i]); fz = cost(z); if (fz <= f + 1e-4 * t * down) break; z = null; }
        if (!z || ++n > 40 || f - fz < 1e-3) { if (z) { y = z; f = fz; } return over = true; }
        const gz = slope(z, fz), s = z.map((v, i) => v - y[i]), q = gz.map((v, i) => v - g[i]), sq = s.reduce((a, v, i) => a + v * q[i], 0);
        if (sq > 1e-9) { const Hq = mul(q), qHq = q.reduce((a, v, i) => a + v * Hq[i], 0); H = H.map((r, i) => r.map((h, j) => h + (1 + qHq / sq) * s[i] * s[j] / sq - (Hq[i] * s[j] + s[i] * Hq[j]) / sq)); }
        y = z; f = fz; g = gz; return false;
      },
      w: () => rxFitW(full(y)).map(v => Math.round(v * 10000) / 10000)
    };
  }
  /* Settings for this record, or null if there is too little to go by or the standard ones do as well. Worked through in small steps: call it until it
     says it is done. */
  function rxFitJob(m) {
    const data = rxFitData(m), n = rxFitCount(data), days = data.flatMap(q => q.l.filter(t => t[0] > 0).map(t => t[2])).sort((a, b) => a - b), cut = days[Math.floor(0.8 * days.length)] - 1; let at = 0, run = null, res = null;
    return {
      n, step() {
        if (at === 0) { if (n < RX_FIT_LEAST || !(cut > days[0])) { at = 9; res = { n, w: null }; } else { run = rxFitting(data, cut); at = 1; } }
        else if (at === 1) { if (run.go()) { const own = rxSurprise(run.w(), data, cut + 1, 1e9), std = rxSurprise(RX_W, data, cut + 1, 1e9), of = days.filter(d => d > cut).length; if (std - own > 0.002 * of) { run = rxFitting(data, 1e9); at = 2; } else { at = 9; res = { n, w: null }; } } }
        else if (at === 2) { if (run.go()) { at = 9; res = { n, w: run.w() }; } }
        return at === 9;
      }, result: () => res
    };
  }
  let rxFitNow = null;
  // looks now and then whether there are enough new answers to fit the settings again, and does it while nothing is being played
  function rxFitSoon() {
    if (rxFitNow || rxPlaying || state.sample) return; const m = rxM(), had = m.fit || {}, job = rxFitJob(m); if (job.n < RX_FIT_LEAST || job.n < RX_FIT_MORE * (had.n || 0)) return;
    rxFitNow = job; const turn = () => {
      if (rxFitNow !== job) return; if (rxPlaying) { rxFitNow = null; return; }   // a lesson has begun: another time
      let over = false; try { over = job.step(); } catch (e) { console.error(e); rxFitNow = null; return; }
      if (!over) { setTimeout(turn, 30); return; }
      rxFitNow = null; const r = job.result(), now = rxM(); now.fit = Object.assign({ n: r.n, d: rxMemToday() }, r.w ? { w: r.w } : null); rxReplan(now); saveState(); if (!rxPlaying && (rxView === "today" || rxView === "progress")) rxRenderPage(rxView);
    };
    setTimeout(turn, 1500);
  }
