  /* =====================================================================
     WHAT THE RECORD SAYS
     How long each thing would last is worked out from its own history: every cold test it has had, replayed through FSRS,
     the open memory model that Anki uses (ts-fsrs, MIT). FSRS gives each memory a stability: the days until the chance of
     recalling it falls to nine in ten.
     ===================================================================== */
  const RX_DAY = 86400000;
  let rxFsModel = null;
  function rxModel() { if (!rxFsModel && window.FSRS) { try { rxFsModel = window.FSRS.fsrs(window.FSRS.generatorParameters({ enable_fuzz: false })); } catch (_) {} } return rxFsModel; }
  function rxDayNo(d) { return Math.round(Date.parse(d + "T12:00:00") / RX_DAY); }
  const rxGrade = (t) => !t.ok ? 1 : t.slow ? 2 : 3;
  const rxFirstGrade = (st) => st.knew ? 4 : 3;   // known before it was taught, or learned that day
  // the oldest test on a long record, folded into the memory it leaves behind
  function rxFoldTest(st) {
    const t = st.tests.shift(), F = rxModel(); if (!F) return;
    try {
      const a = st.base || { d: st.introDay || t.d, v: F.next_state(null, 0, rxFirstGrade(st)) }, v = F.next_state(a.v, Math.max(0, rxDayNo(t.d) - rxDayNo(a.d)), rxGrade(t));
      st.base = { d: t.d, v: { difficulty: Math.round(v.difficulty * 1000) / 1000, stability: Math.round(v.stability * 1000) / 1000 } };
    } catch (_) {}
  }
  // the days a thing would last, going by its tests up to a given date (today when none is given)
  function rxLasts(id, upto) {
    const st = rxSt(id); if (!st) return 0;
    const first = st.introDay || (st.tests && st.tests[0] && st.tests[0].d); if (!first || (upto && first > upto)) return 0;
    const F = rxModel(); if (!F) return [0, 2.3, 7, 30, 95][st.stage || 1];
    let mem = null, last = 0;
    try {
      const base = st.base && (!upto || st.base.d <= upto) ? st.base : null;
      mem = base ? base.v : F.next_state(null, 0, rxFirstGrade(st)); last = rxDayNo(base ? base.d : first);
      (st.tests || []).forEach(t => { if (upto && t.d > upto) return; const d = rxDayNo(t.d); mem = F.next_state(mem, Math.max(0, d - last), rxGrade(t)); last = d; });
    } catch (_) {}
    return mem ? mem.stability : 2.3;
  }
  // the chance of recalling it this minute
  function rxRecall(id, now) {
    const st = rxSt(id), F = rxModel(); if (!st) return 0;
    const seen = Math.max(st.lastSeen || 0, st.intro || 0), days = Math.max(0, ((now || Date.now()) - seen) / RX_DAY);
    return F ? F.forgetting_curve(days, rxLasts(id)) : Math.pow(0.9, days / rxLasts(id));
  }

  /* ---------- the numbers behind the Stats page ----------
     Everything is counted from the record itself: every cold test an item has had, with the days it had gone unasked. */
  function rxTestLog() {
    const out = [], m = rxM(), F = rxModel();
    Object.keys(m.items).forEach(id => {
      const st = m.items[id]; if (!RX_GROUP_OF[id]) return;
      let mem = st.base ? st.base.v : null, last = st.base ? st.base.d : st.introDay || (st.tests && st.tests[0] && st.tests[0].d);
      try { if (F && !mem) mem = F.next_state(null, 0, rxFirstGrade(st)); } catch (_) {}
      (st.tests || []).forEach(t => {
        const days = Math.max(0, rxDayNo(t.d) - rxDayNo(last)), gap = t.g != null ? t.g : days;
        let guess = null; try { if (F && mem) { guess = F.forgetting_curve(days, mem.stability); mem = F.next_state(mem, days, rxGrade(t)); } } catch (_) {}
        out.push({ id, d: t.d, ok: !!t.ok, slow: !!t.slow, gap, guess }); last = t.d;
      });
    });
    return out;
  }
  const rxMedian = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return !n ? null : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  // the first day an item could count as memorized, if every test from here goes well
  function rxSoonest(st) {
    const now = Date.now(), D = 86400000, due = Math.max(now, st.due || now), k = st.stage || 1;
    return k === 4 ? 0 : k === 3 ? due + (st.back ? 28 * D : 0) : k === 2 ? Math.max(due, st.back || 0) + 28 * D : due + 35 * D;
  }
  const rxShiftDay = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return formatLocalISODate(x); };
  function rxStatNumbers() {
    const m = rxM(), now = Date.now(), today = rxMemToday(), ids = Object.keys(m.items).filter(id => RX_GROUP_OF[id]), log = rxTestLog(), all = RX_TRACKS.flatMap(rxTrackItems).length;
    // how the model's guesses have compared with what happened, leaning on the model until there are enough answers
    const asked = log.filter(t => t.guess != null && t.gap >= 0.4), mean = asked.length ? asked.reduce((a, t) => a + t.guess, 0) / asked.length : 0.9;
    const lean = ((asked.filter(t => t.ok).length + 20 * mean) / (asked.length + 20)) / mean;
    const right = ids.reduce((a, id) => a + Math.max(0, Math.min(0.995, rxRecall(id, now) * lean)), 0);
    // how long a typical one lasts, at the end of each week so far
    const first = ids.map(id => m.items[id].introDay).filter(Boolean).sort()[0] || today, weeks = [];
    for (let k = 7; k >= 0; k--) { const d = rxShiftDay(today, -7 * k); if (d < first && k) continue; const l = ids.map(id => rxLasts(id, d)).filter(Boolean); if (l.length >= 5) weeks.push({ d, days: Math.exp(l.reduce((a, x) => a + Math.log(x), 0) / l.length), n: l.length }); }
    // what stayed, by how long it had gone unasked
    const keep = [["After a night", 0.4, 3], ["After a week", 3, 14], ["After four weeks", 14, 45], ["After eight weeks", 45, 1e9]].map(([name, a, b]) => { const l = log.filter(t => t.gap >= a && t.gap < b); return { name, n: l.length, ok: l.filter(t => t.ok).length }; });
    // speed: the time each thing usually takes, then the middle one
    const speed = (f) => { const l = ids.filter(id => f.includes(rxFacet(id)) && m.items[id].rts && m.items[id].rts.length).map(id => Math.max(0.1, (rxPct(m.items[id].rts, 0.5) - RX_RT_PAD) / 1000)); return l.length >= 3 ? rxMedian(l) : null; };
    const past = (state.guidedHistory || []).filter(h => h && Number(h.medianSec) > 0 && h.memory).map(h => ({ d: h.date, s: Math.max(0.1, h.medianSec - RX_RT_PAD / 1000) }));
    // what's coming back, day by day; anything overdue is today's
    const ahead = Array.from({ length: 7 }, (_, k) => ({ d: rxShiftDay(today, k), n: 0 }));
    ids.forEach(id => { const due = m.items[id].due; if (!due) return; const d = formatLocalISODate(new Date(due)), k = d <= today ? 0 : ahead.findIndex(x => x.d === d); if (k >= 0) ahead[k].n++; });
    // the pace of the last two weeks, and when that finishes the rest
    const from = rxShiftDay(today, -14), span = Math.max(1, Math.min(14, rxDayNo(today) - rxDayNo(first))), fresh = ids.filter(id => m.items[id].introDay && m.items[id].introDay >= from && m.items[id].introDay < today).length, pace = fresh / span, left = all - ids.length;
    const done = pace > 0.05 && left ? rxShiftDay(today, Math.ceil(left / pace)) : null;
    // minutes and days, week by week from Monday
    const time = rxTeacher().practiceLog || {}, mon = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return formatLocalISODate(x); }, begun = Object.keys(time).sort()[0] || first, wk = [];
    for (let k = 7; k >= 0; k--) { const d = rxShiftDay(mon(today), -7 * k); if (rxShiftDay(d, 6) < begun && k) continue; let sec = 0, days = 0; for (let j = 0; j < 7; j++) { const s = time[rxShiftDay(d, j)] || 0; sec += s; if (s >= 60) days++; } wk.push({ d, min: Math.round(sec / 60), days }); }
    const mix = Object.keys(m.mix || {}).map(k => { const i = k.lastIndexOf(">"); return Object.assign({ id: k.slice(0, i), heard: k.slice(i + 1) }, m.mix[k]); }).filter(x => {
      // a mix-up is settled once the thing has been right three times running since, or twice with a week between, or after two months
      const st = m.items[x.id]; if (!st || !RX_GROUP_OF[x.id] || x.d < rxShiftDay(today, -60)) return false;
      const since = (st.tests || []).filter(t => t.d > x.d), all = (l, n) => l.length === n && l.every(t => t.ok), two = since.slice(-2);
      return !(all(since.slice(-3), 3) || all(two, 2) && two[1].g >= 5);
    }).sort((a, b) => b.n - a.n || (a.d < b.d ? 1 : -1));
    const soon = ids.map(id => rxSoonest(m.items[id])).filter(Boolean).sort((a, b) => a - b), dayOf = (ts) => formatLocalISODate(new Date(ts));
    return { all, learned: ids.length, mem: ids.filter(id => rxStage(id) === 4).length, wait: ids.filter(rxWaiting).length, first: soon.length ? dayOf(soon[0]) : "", last: soon.length ? dayOf(soon[soon.length - 1]) : "", right, lean, weeks, keep, note: speed(["note"]), chord: speed(["chy", "chs"]), read: rxReadStat(), past, ahead, pace, left, done, wk, mix, tests: log.length };
  }

  /* ---------- the Stats page ----------
     Six questions, a page to each: the answer in a sentence, one picture, a few figures, and what a study found. The pictures
     are music too: the five lines are the scale, and each note is a day, a week or a wait. A wide screen shows all seven. */
  const RX_STUDY = {
    month: ["words practiced a month apart", "https://www.gwern.net/doc/psychology/spaced-repetition/1987-bahrick.pdf", "Bahrick and Phelps, Journal of Experimental Psychology: Learning, Memory, and Cognition, 1987"],
    three: ["three spaced returns", "https://doi.org/10.1037/a0023956", "Rawson and Dunlosky, Journal of Experimental Psychology: General, 2011"],
    test: ["a 2008 study", "https://pubmed.ncbi.nlm.nih.gov/18276894/", "Karpicke and Roediger, Science, 2008"],
    years: ["one long study", "https://www.psychologicalscience.org/journals/psychological-science/j.1467-9280.1993.tb00571.x/", "Bahrick and others, Psychological Science, 1993"],
    names: ["said its name aloud", "https://sc22231b1184e2bd1.jimcontent.com/download/version/1726342391/module/9918016721/name/LG_PP_&_BPC_QJEP.pdf", "Grégoire, Perruchet and Poulin-Charronnat, Quarterly Journal of Experimental Psychology, 2014"],
    day: ["a 2012 study", "https://doi.org/10.1177/0022429411424798", "Simmons, Journal of Research in Music Education, 2012"],
    read: ["one study of pianists", "https://doi.org/10.1177/0956797610373933", "Meinz and Hambrick, Psychological Science, 2010"],
    fsrs: ["the memory model in Anki", "https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm.md", "FSRS, the memory model in Anki"]
  };
  const rxStudy = (k) => { const [t, u, n] = RX_STUDY[k]; return `<a href="${rxEsc(u)}" target="_blank" rel="noopener" title="${rxEsc(n)}">${rxEsc(t)}</a>`; };
  const rxDate = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("en-US", o || { month: "short", day: "numeric" });
  function rxSpanText(days) {   // [figure, unit]
    if (days < 21) return [Math.max(1, Math.round(days)), Math.round(days) <= 1 ? "day" : "days"];
    if (days < 60) return [Math.round(days / 7), "weeks"];
    if (days < 700) return [Math.round(days / 30.4), "months"];
    return [Math.round(days / 365 * 2) / 2, "years"];
  }
  const RX_PRO_SEC = 0.74;   // the time trained musicians take to a note
  // notes standing on a scale of five lines: list [{v, top, foot, foot2, c, open}], v from 0 to 4 lines up; the stems hang to the floor
  function rxNotesPic(W, g, list, o) {
    const t = o || {}, pad = t.pad != null ? t.pad : W * 0.06, y = 4 * g + (t.up || 40), floor = y + (t.drop != null ? t.drop : 14), n = list.length, dx = (W - 2 * pad - (t.right || 0)) / n, hg = Math.min(t.head || 22, dx * 0.6), fs = t.size || 16;
    let b = muLines(y, g, 0, W, "staff", 1.4);
    (t.labels || []).forEach(([v, s]) => { b += muText(W - 10, y - v * g - 5, s, 13.5, { a: "end", w: 500, c: "faint" }); });
    if (t.mark) b += `<path d="M0 ${muN(y - t.mark * g)}H${W}" stroke="${muV("ok")}" stroke-width="2.4" stroke-dasharray=".1 8" stroke-linecap="round"/>`;
    list.forEach((q, i) => {
      const x = pad + (i + 0.5) * dx, yh = y - q.v * g, c = q.c || "blue";
      if (!q.none) b += muStem(x - MU_X * hg, yh + 0.1 * hg, Math.max(floor, yh + 0.9 * hg), hg * 1.15, c) + muHead(x, yh, hg, c, q.open);
      else b += `<circle cx="${muN(x)}" cy="${muN(floor - 2)}" r="3" fill="${muV("later")}"/>`;
      if (q.top) b += muText(x + (q.none ? 0 : 1), (q.none ? floor - 12 : yh - 0.72 * hg - 6), q.top, t.topSize || 20, { c: q.none ? "faint" : "ink", w: q.none ? 500 : 650 });
      b += muText(x - (q.none ? 0 : MU_X * hg * 0.6), floor + fs * 1.45, q.foot, fs, { w: q.on ? 650 : 550, c: q.on ? "blue" : q.foot2 ? "ink" : "mute" });
      if (q.foot2) b += muText(x - MU_X * hg * 0.6, floor + fs * 2.65, q.foot2, fs * 0.95, { w: 500, c: "mute" });
    });
    return muSvg(W, floor + fs * (list.some(q => q.foot2) ? 3.1 : 1.9), b, ` role="img" aria-label="${rxEsc(list.map(q => `${q.foot}${q.foot2 ? " " + q.foot2 : ""}: ${q.top || "none"}`).join(", "))}"`);
  }
  // a tune that comes down as you get faster: a note for each week, joined by fours
  function rxSpeedPic(W, weeks, k) {
    const g = 34 * k, step = Math.max(0.25, Math.ceil((Math.max(...weeks.map(w => w.s)) - 0.5) / 4 * 20) / 20), y = 4 * g + 62 * k, Y = (s) => y - (s - 0.5) / step * g, hg = 18, pad = W * 0.045, dx = (W - 2 * pad - 34) / Math.max(4, weeks.length), X = (i) => pad + (i + 0.5) * dx;
    let b = muLines(y, g, 0, W, "staff", 1.4);
    [0, 1, 2, 3, 4].forEach(k => { b += muText(W - 10, y - k * g - 5, `${(0.5 + k * step).toFixed(step * 100 % 10 ? 2 : 1)} s`, 13.5, { a: "end", w: 500, c: "faint" }); });
    b += `<path d="M0 ${muN(Y(RX_PRO_SEC))}H${W}" stroke="${muV("ok")}" stroke-width="2.4" stroke-dasharray=".1 8" stroke-linecap="round"/>`;
    for (let a = 0; a < weeks.length; a += 4) {
      const l = weeks.slice(a, a + 4).map((w, k) => [X(a + k) + MU_X * hg, Y(w.s)]), n = l.length - 1, slope = n ? Math.max(-0.14, Math.min(0.14, (l[n][1] - l[0][1]) / (l[n][0] - l[0][0]))) : 0, base = Math.min(...l.map(([x, v]) => v - 40 * k - slope * (x - l[0][0]))), at = (x) => base + slope * (x - l[0][0]);
      l.forEach(([x, v]) => { b += muStem(x, v - 2, at(x), hg, "blue") + muHead(x - MU_X * hg, v, hg, "blue"); });
      if (n) b += `<path d="M${muN(l[0][0])} ${muN(at(l[0][0]) + 3)}L${muN(l[n][0])} ${muN(at(l[n][0]) + 3)}" stroke="${muV("blue")}" stroke-width="9" stroke-linecap="round"/>`;
    }
    b += muText(X(0) - hg * 0.7, y + 30, rxDate(weeks[0].d), 15.5, { a: "start", w: 500, c: "mute" }) + (weeks.length > 1 ? muText(X(weeks.length - 1) + hg * 0.7, y + 30, "now", 15.5, { a: "end", w: 650, c: "blue" }) : "");
    return muSvg(W, y + 38, b, ` role="img" aria-label="Seconds to play a note, week by week: ${weeks.map(w => w.s.toFixed(1)).join(", ")}. Trained musicians: ${RX_PRO_SEC}."`);
  }
  // four weeks as four bars of music: a note for each day, its stem as tall as the minutes, a dot where nothing was played
  function rxTimePic(W, weeks) {
    const g = 25, y = 4 * g + 16, pad = Math.max(8, W * 0.022), bw = (W - 2 * pad) / weeks.length, dx = (bw - 12) / 7, hg = Math.min(11, dx * 0.82), hi = Math.max(20, ...weeks.flatMap(w => w.days.map(x => x || 0)));
    let b = muLines(y, g, 0, W, "staff", 1.4);
    weeks.forEach((w, k) => {
      const x0 = pad + k * bw;
      if (k) b += `<path d="M${muN(x0)} ${y - 4 * g}V${y}" stroke="${muV("staff2")}" stroke-width="1.8"/>`;
      w.days.forEach((v, i) => {
        const x = x0 + 6 + (i + 0.5) * dx;
        if (v == null) b += `<circle cx="${muN(x)}" cy="${y - 2 * g}" r="1.9" fill="${muV("staff")}"/>`;
        else if (v < 1) b += `<circle cx="${muN(x)}" cy="${y - 2 * g}" r="2.7" fill="${muV("wait")}"/>`;
        else b += muStem(x + MU_X * hg * 0.9, y - 1, y - Math.max(0.34, v / hi * 4) * g, hg * 1.5, "blue") + muHead(x, y, hg, "blue");
      });
      const now = k === weeks.length - 1;
      b += muText(x0 + bw / 2, y + 42, `${w.min} min`, Math.min(20, bw * 0.215), {}) + muText(x0 + bw / 2, y + 63, now ? "This week" : rxDate(w.d), 15, { w: now ? 650 : 500, c: now ? "blue" : "mute" });
    });
    return muSvg(W, y + 72, b, ` role="img" aria-label="Minutes a week: ${weeks.map(w => w.min).join(", ")}"`);
  }
  // the note that was asked for in blue and the one that was played in red, on their own staff
  function rxMixPic(W, id, midi, times) {
    const f = rxFacet(id), [pid, a] = f === "acc" ? rxKey(id).split(":") : [rxKey(id), ""], p = POS_BY_ID[pid], g = 11.5; if (!p) return "";
    const step = p.clef === "treble" ? p.d - 2 : p.d + 10, name = formatMidiNoteName(midi, a === "b"), oct = Number((name.match(/-?\d+$/) || ["4"])[0]), s2 = (oct - 4) * 7 + RX_LETTERS.indexOf(name[0]) + (p.clef === "treble" ? -2 : 10), sign = (name.match(/[#b♯♭]/) || [""])[0];
    if (Math.abs(s2 - step) > 11) return "";
    const y = Math.max(4 * g + 22, muN(Math.max(step, s2) * g / 2 + 14)), H = Math.max(y + 22, y - Math.min(step, s2) * g / 2 + 14), k = Math.min(1.25, W / 393), x1 = 116 * k, x2 = 226 * k, note = (x, s, c, m, label) => (m ? muMark(m === "b" || m === "♭" ? "b" : "#", x - 1.35 * g, muY(y, g, s), g, c) : "") + muLedger(x, y, g, s) + muHead(x, muY(y, g, s), g * 1.25, c) + muText(x + g * 1.35, muY(y, g, s) + 8, label, 23, { a: "start", c, halo: 1 });
    const nice = (x) => rxNice(x.replace(/-?\d+$/, "")), asked = f === "note" ? (/C4_/.test(id) ? "C" : p.letter) : p.letter + (a === "b" ? "♭" : "♯");
    return muSvg(W, H, muLines(y, g, 0, W, "staff", 1.4) + rxG(p.clef === "treble" ? "gClef" : "fClef", 22 * k, p.clef === "treble" ? y - g : y - 3 * g, g / 10, muV("clef")) + note(x1, step, "blue", a, asked) + note(x2, s2, "no", sign, nice(name)) + muText(W - 20 * k, y - 2 * g + 7, times, 17, { a: "end", w: 550, c: "mute", halo: 1 }), ` role="img" aria-label="${rxEsc(`${asked} played as ${nice(name)}, ${times}`)}"`);
  }
  const rxTimes = (n) => n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;
  // a key played by mistake is named with flats where what was asked for has them: E♭, not D♯, in place of the E of C major
  function rxFlatSide(id) {
    const f = rxFacet(id), key = rxKey(id), c = RX_CHORD[key.split("|")[0]];
    return f === "acc" ? /:b$/.test(id) : /^(chy|chs|inv|ivs)$/.test(f) ? !!c && !c.tones.some(t => t[2] > 0) : /^ks/.test(f) && (KEY_SIGS[f === "ksm" ? RX_MINOR_OF[key] : key] || {}).type === "flat";
  }
  function rxMixRow(W, x) {
    const midi = Number(x.heard), num = x.heard !== "" && !isNaN(midi), f = rxFacet(x.id), pic = num && (f === "note" || f === "acc") ? rxMixPic(W, x.id, midi, rxTimes(x.n)) : "", flat = rxFlatSide(x.id);
    if (pic) return `<li class="mix-row">${pic}</li>`;
    const as = num ? formatMidiNoteName(midi, flat).replace("#", "♯").replace(/([A-G])b/, "$1♭") : x.heard, name = f === "note" ? rxPosName(x.id) : f === "chy" || f === "chs" ? (RX_CHORD[rxKey(x.id)] || {}).name : rxShortLabel(x.id);
    return `<li class="mix-row no-pic"><span><b>${rxEsc(rxUp(name || ""))}</b> played as ${rxEsc(as)}</span><em>${rxTimes(x.n)}</em></li>`;
  }
  let rxStTab = "mem";
  const RX_ST_TABS = [["mem", "Memorized"], ["stay", "Staying"], ["spd", "Speed"], ["mix", "Mix-ups"], ["read", "Reading"], ["next", "Ahead"], ["time", "Time"]];
  function rxRenderStats() {
    const box = rxEl("statsBox"), W0 = document.documentElement.clientWidth, wide = W0 >= 900, part = (i) => !wide ? W0 : W0 > 1160 ? i < 4 ? W0 / 4 : W0 / 3 : i < 6 ? W0 / 2 : W0, k = wide ? Math.max(0.66, Math.min(1, (window.innerHeight - 300) / 800)) : 1;   // k: how tall the pictures are drawn
    rxEl("stTabs").innerHTML = RX_ST_TABS.map(([k, t]) => `<button type="button" class="st-tab${k === rxStTab ? " is-on" : ""}" role="tab" aria-selected="${k === rxStTab}" data-st="${k}"><svg><use href="#s-${k}"/></svg><span>${t}</span></button>`).join("");
    let W = Math.floor(part(1));   // how wide the page being drawn is
    const s = rxStatNumbers(), today = rxMemToday(), full = { month: "long", day: "numeric" };
    rxEl("stTabs").classList.toggle("hidden", !s.learned);
    const fig = (c, n, say) => `<div class="fig" style="--c:${muV(c)}"><b>${n}</b>${say}</div>`, figs = (l) => `<div class="sg-figs is-${l.length}">${l.join("")}</div>`, study = (...l) => `<div class="sg-study">${l.map(x => `<p>${x}</p>`).join(" ")}</div>`, cap = (t) => t ? `<p class="sg-cap">${t}</p>` : "";
    const sg = (k, head, pic, rest) => `<section class="sg" data-sg="${k}"><h2><span>${head}</span></h2><div class="sg-pic">${pic}</div>${rest}</section>`;
    if (!s.learned) {
      box.innerHTML = `<section class="sg"><h2><span>Your first lesson starts this page</span></h2><div class="sg-pic">${rxTopicKeys(W0, Math.min(320, Math.max(220, W0 * 0.66)))}</div>${cap("Each key is a topic. It turns blue as you learn what’s in it and green once you’ve memorized it. After a lesson or two this page also shows how much stays with you, how fast you are and what you mix up.")}</section>`;
      return;
    }
    const pages = {
      mem: () => {
        const wait = s.mem === s.all ? "Every one of them." : `${s.wait ? `${s.wait}${s.mem ? " more" : ""} ${s.wait === 1 ? "is" : "are"} waiting for ${s.wait === 1 ? "its" : "their"} four-week test. ` : ""}${s.first ? `The ${s.mem ? "next" : "first"} can count ${s.first <= today ? "today" : `on ${rxDate(s.first, full)}`}.` : "A new one can count five weeks after you learn it."}`;
        return sg("mem", s.mem ? `You’ve memorized ${s.mem} of ${s.all}` : `You’ve learned ${s.learned} of ${s.all}`, rxTopicKeys(W, Math.round(Math.min(300, Math.max(210, W * 0.64)) * (wide ? k * 1.02 : 1))), figs([fig("ok-b", s.mem, "memorized"), fig("way", s.learned - s.mem, "on the way"), fig("edge", s.all - s.learned, "to come")])
          + study(`It counts once it’s right and fast, asked on its own, four weeks after the last time. ${wait}`, `In studies, ${rxStudy("month")} lasted best over eight years, and ${rxStudy("three")} were enough.`));
      },
      stay: () => {
        const NAME = ["a night", "a week", "four weeks", "eight weeks"], kept = s.keep.map((k, i) => Object.assign({ i, pct: k.n ? Math.round(100 * k.ok / k.n) : 0, on: k.n >= 4 }, k)), best = kept.filter(k => k.on).pop(), show = kept.filter(k => k.on || k.i < 3), [dn, du] = rxSpanText(s.weeks.length ? s.weeks[s.weeks.length - 1].days : 0), right = Math.round(s.right);
        const pic = rxNotesPic(W, 38 * k, show.map(k => ({ v: k.on ? Math.max(0, (k.pct - 20) / 20) : 0, none: !k.on, top: k.on ? `${k.pct}%` : "not yet", foot: rxUp(NAME[k.i]), foot2: "later" })), { labels: [[4, "100%"], [2, "60%"], [0, "20%"]], pad: W * 0.03, right: 44, up: 46, topSize: 22, head: 23, size: 16 });
        const grow = s.weeks.length > 2 ? `<p class="sg-sub">How long a typical one lasts</p><div class="sg-pic">${(() => { const hi = Math.max(...s.weeks.map(w => w.days)); return rxNotesPic(W, 17, s.weeks.map((w, i) => ({ v: 4 * w.days / hi, top: w.days < 100 ? String(Math.round(w.days)) : `${Math.round(w.days / 30.4)}mo`, foot: i === s.weeks.length - 1 ? "now" : i % 2 ? "" : rxDate(w.d), on: i === s.weeks.length - 1 })), { up: 34, topSize: 16, head: 14, size: 14, pad: W * 0.035, drop: 10 }); })()}</div>${cap("In days, at the end of each week.")}` : "";
        return sg("stay", best ? `After ${NAME[best.i]} you still get ${best.pct}% right` : "Come back tomorrow to see what stayed", pic, figs([fig("blue-b", right, `of ${s.learned} you’d get right this minute`), fig("blue-b", `${dn} ${du}`, "before a typical one starts to slip")]) + (wide ? "" : grow)
          + study(`In ${rxStudy("test")}, people who kept testing themselves had 80% a week later and those who stopped had about 35%.`, `Right this minute is worked out from your answers by ${rxStudy("fsrs")}.`));
      },
      spd: () => {
        const by = {}, mon = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return formatLocalISODate(x); };
        s.past.forEach(x => { const k = mon(x.d); (by[k] = by[k] || []).push(x.s); });
        const weeks = Object.keys(by).sort().slice(-8).map(d => ({ d, s: rxMedian(by[d]) }));
        if (s.note == null || !weeks.length) return sg("spd", "Your speed shows after a few lessons", rxNotesPic(W, 30, [0, 1, 2, 3].map(() => ({ none: true, v: 0, foot: "" })), {}), cap("It’s the time from seeing a note to playing it."));
        return sg("spd", `You play a note in ${s.note.toFixed(1)} seconds`, rxSpeedPic(W, weeks, k), figs([fig("blue-b", `${s.note.toFixed(1)} s`, "a note"), fig("blue-b", s.chord != null ? `${s.chord.toFixed(1)} s` : "–", "a chord"), fig("ok-b", `${RX_PRO_SEC} s`, "trained musicians")])
          + study(`A note is a week of lessons, and lower is faster. The dotted line is musicians with over 12 years of training, who saw the note and ${rxStudy("names")}.`));
      },
      mix: () => {
        if (!s.mix.length) return sg("mix", "No mix-ups right now", muSvg(W, 150, muLines(100, 15, 0, W, "staff", 1.4) + rxG("gClef", 20, 85, 1.5, muV("clef"))), cap("When you play one thing for another, the pair shows here, and it leaves once you’ve had it right three times running."));
        return sg("mix", s.mix.length === 1 ? "You mix up one pair" : "These are the ones you mix up", `<ul class="mixes">${s.mix.slice(0, wide ? 2 : 3).map(x => rxMixRow(W, x)).join("")}</ul>`, `<div class="sg-act"><button type="button" class="btn-white" data-mix="1">Practice these</button></div>`
          + study("Blue is what was asked and red is what you played. A pair leaves once you’ve had it right three times running."));
      },
      read: () => {
        const r = s.read; if (!r) return sg("read", "Your reading shows after a few lines", rxNotesPic(W, 30, [0, 1, 2, 3].map(() => ({ none: true, v: 0, foot: "" })), {}), cap("It keeps how long you’ve read, how hard the music was and how much of it was right."));
        const time = (sec) => sec < 3570 ? `${Math.max(1, Math.round(sec / 60))}m` : `${Math.round(sec / 360) / 10}h`, h = Math.floor(r.sec / 3600 + 1e-9), m = Math.round(r.sec / 60) - 60 * h, now = r.weeks[r.weeks.length - 1], n = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`;
        const pic = rxNotesPic(W, 34 * k, r.weeks.map((w, i) => ({ v: Math.max(0, Math.min(4.4, (w.hard - 1) / 1.5)), none: !w.lines, top: w.lines ? time(w.sec) : "", foot: w === now ? "now" : r.weeks.length > 5 && i % 2 ? "" : rxDate(w.d), on: w === now })), { up: 44, topSize: 18, head: 20, size: 15, pad: W * 0.035 });
        return sg("read", `You’ve read music for ${h ? `${n(h, "hour")}${m && h < 20 ? ` ${n(m, "minute")}` : ""}` : n(Math.max(1, m), "minute")}`, pic, figs([fig("blue-b", r.lines.toLocaleString("en-US"), r.lines === 1 ? "line" : "lines"), fig("blue-b", `${Math.round(now.sec / 60)} min`, "this week"), fig("ok-b", `${r.pct}%`, "of the notes right lately")])
          + study("A note is a week, and higher is harder music. The bottom line is “Mary Had a Little Lamb” and the top one a Bach minuet with both hands.", `In ${rxStudy("read")}, practice explained nearly half of the difference between strong and weak sight readers.`));
      },
      next: () => {
        const hi = Math.max(1, ...s.ahead.map(x => x.n)), a = s.ahead[0].n, b = s.ahead[1].n;
        const pic = rxNotesPic(W, 32 * (wide ? k * 1.05 : 1), s.ahead.map((x, i) => ({ v: 4 * x.n / hi, none: !x.n, top: x.n ? String(x.n) : "", foot: i ? new Date(x.d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" }) : "Today", on: !i })), { up: 38, head: 19, pad: W * 0.03, size: 15.5 });
        // a new thing takes a day, a week and four weeks to count, so the last is memorized 36 days after it is learned at the soonest
        const when = s.mem === s.all ? [] : !s.left ? [fig("ok-b", rxDate(s.last), "when the last could be memorized. You’ve learned every one.")] : s.done ? [fig("blue-b", rxDate(s.done), `when you’d have learned all ${s.all}, at ${String(Math.round(s.pace * 10) / 10)} a day`), fig("ok-b", rxDate(rxShiftDay(s.done, 36)), "when the last could be memorized")] : [fig("blue-b", "No date yet", "Learn a few new ones and this works out when you’d have them all.")];
        return sg("next", `${a ? `${a} to review today` : "Nothing left to review today"}, ${b ? b : "none"} tomorrow`, pic, (when.length ? figs(when) : "") + study(`Things come back less often as they hold. In ${rxStudy("years")}, 13 reviews two months apart held as well as 26 two weeks apart.`));
      },
      time: () => {
        const log = rxTeacher().practiceLog || {}, mon = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return formatLocalISODate(x); }, first = Object.keys(log).filter(d => log[d] >= 60).sort()[0] || today, weeks = [];
        for (let k = 3; k >= 0; k--) { const d = rxShiftDay(mon(today), -7 * k), days = Array.from({ length: 7 }, (_, j) => { const x = rxShiftDay(d, j); return x > today || x < first ? null : (log[x] || 0) / 60; }); weeks.push({ d, days, min: Math.round(days.reduce((a, v) => a + (v || 0), 0)) }); }
        const span = Math.min(28, rxDayNo(today) - rxDayNo(first) + 1), last = Array.from({ length: span }, (_, k) => (log[rxShiftDay(today, -k)] || 0) / 60), on = last.filter(v => v >= 1).length, all = Object.values(log).reduce((a, v) => a + v, 0) / 60, avg = on ? last.reduce((a, v) => a + v, 0) / on : 0;
        return sg("time", span < 3 ? "You’ve begun" : on === span ? `You’ve played every one of the last ${span} days` : `You’ve played ${on} of the last ${span} days`, rxTimePic(W, weeks), figs([fig("blue-b", all >= 100 ? `${(all / 60).toFixed(1)} h` : `${Math.round(all)} min`, "in all"), fig("blue-b", `${weeks[3].min} min`, "this week"), fig("blue-b", `${Math.round(avg)} min`, "on a day you play")])
          + study(`A note is a day, and its stem is the minutes. In ${rxStudy("day")}, only the musicians who left a day between practices, rather than minutes or hours, made fewer mistakes the next time.`));
      }
    };
    box.innerHTML = wide ? `<div class="sgs">${RX_ST_TABS.map(([k], i) => { W = Math.floor(part(i)); return pages[k](); }).join("")}</div>` : pages[rxStTab]();
    const go = box.querySelector("[data-mix]"); if (go) go.onclick = () => { rxMem.from = "progress"; rxStartOnly(RX_GROUP_OF[s.mix[0].id].track, "test", [...new Set(s.mix.slice(0, 12).map(x => x.id))], "Mix-ups"); };
  }
