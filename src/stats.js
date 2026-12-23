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
  // the oldest test on a long record, folded into the memory it leaves behind
  function rxFoldTest(st) {
    const t = st.tests.shift(), F = rxModel(); if (!F) return;
    try {
      const a = st.base || { d: st.introDay || t.d, v: F.next_state(null, 0, 3) }, v = F.next_state(a.v, Math.max(0, rxDayNo(t.d) - rxDayNo(a.d)), rxGrade(t));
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
      mem = base ? base.v : F.next_state(null, 0, 3); last = rxDayNo(base ? base.d : first);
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
      try { if (F && !mem) mem = F.next_state(null, 0, 3); } catch (_) {}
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
    return { all, learned: ids.length, mem: ids.filter(id => rxStage(id) === 4).length, wait: ids.filter(rxWaiting).length, first: soon.length ? dayOf(soon[0]) : "", last: soon.length ? dayOf(soon[soon.length - 1]) : "", right, lean, weeks, keep, note: speed(["note"]), chord: speed(["chy", "chs"]), past, ahead, pace, left, done, wk, mix, tests: log.length };
  }

  /* ---------- the Stats page ----------
     One plain picture to a box, the answer in large figures, and under it, where there is one, what a study found. */
  const RX_STUDIES = [
    ["Bahrick and Phelps, Journal of Experimental Psychology: Learning, Memory, and Cognition, 1987", "https://www.gwern.net/doc/psychology/spaced-repetition/1987-bahrick.pdf", "a month between tests"],
    ["Rawson and Dunlosky, Journal of Experimental Psychology: General, 2011", "https://doi.org/10.1037/a0023956", "how many times is enough"],
    ["Karpicke and Roediger, Science, 2008", "https://pubmed.ncbi.nlm.nih.gov/18276894/", "testing yourself"],
    ["Bahrick and others, Psychological Science, 1993", "https://www.psychologicalscience.org/journals/psychological-science/j.1467-9280.1993.tb00571.x/", "spacing over months"],
    ["Grégoire, Perruchet and Poulin-Charronnat, Quarterly Journal of Experimental Psychology, 2014", "https://sc22231b1184e2bd1.jimcontent.com/download/version/1726342391/module/9918016721/name/LG_PP_&_BPC_QJEP.pdf", "how fast musicians name notes"],
    ["Simmons, Journal of Research in Music Education, 2012", "https://doi.org/10.1177/0022429411424798", "a day between practices"],
    ["FSRS, the memory model in Anki", "https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm.md", "how long things last"]
  ];
  const rxDates = (l, last) => l.map((d, i) => i === l.length - 1 ? last : i && d.slice(0, 7) === l[i - 1].slice(0, 7) ? String(Number(d.slice(8))) : rxDate(d));
  const rxDate = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("en-US", o || { month: "short", day: "numeric" });
  function rxSpanText(days) {   // [figure, unit]
    if (days < 21) return [Math.max(1, Math.round(days)), Math.round(days) <= 1 ? "day" : "days"];
    if (days < 60) return [Math.round(days / 7), "weeks"];
    if (days < 700) return [Math.round(days / 30.4), "months"];
    return [Math.round(days / 365 * 2) / 2, "years"];
  }
  // a ring: what is memorized in blue, what you've learned in pale, the rest still white
  function rxRing(mem, learned, n) {
    const r = 50, C = 2 * Math.PI * r, arc = (f, c) => f > 0.002 ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${c}" stroke-width="15" stroke-linecap="round" stroke-dasharray="${(C * Math.min(1, f)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>` : "";
    return `<svg class="ring-now" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${r}" fill="none" stroke="#fff" stroke-width="15"/>${arc(learned, RX_K[1])}${arc(mem, RX_K[3])}${n ? `<text x="60" y="63" class="rn-n">${n}</text><text x="60" y="80" class="rn-t">learned</text>` : ""}</svg>`;
  }
  // columns: [{v, top, foot, on}], the figure on each cap and its day or date underneath
  function rxCols(list, tall) {
    const hi = Math.max(1, ...list.map(x => x.v));
    return `<div class="cols">${list.map(x => `<div class="col-1${x.on ? " is-on" : ""}"><b>${x.top}</b><i style="height:${Math.max(x.v ? 5 : 2, Math.round((tall || 88) * x.v / hi))}px"></i><span>${x.foot}</span></div>`).join("")}</div>`;
  }
  const rxMeterRow = (name, f, val) => `<div class="mt"><span>${name}</span><i><em style="width:${(100 * Math.max(0, Math.min(1, f))).toFixed(1)}%"></em></i><b>${val}</b></div>`;
  // seconds a note, lesson by lesson, against the time trained musicians take
  const RX_PRO_SEC = 0.74;
  function rxSpeedPlot(past) {
    const p = past.slice(-60), W = 340, H = 132, L = 6, R = 40, top = Math.max(...p.map(x => x.s), RX_PRO_SEC * 1.5), Y = (s) => 14 + (H - 34) * (1 - (Math.min(s, top) - 0.3) / Math.max(0.2, top - 0.3)), X = (i) => L + (W - L - R) * (p.length > 1 ? i / (p.length - 1) : 1);
    const last = p[p.length - 1], y = Y(RX_PRO_SEC), ly = Y(last.s);
    return `<svg class="spd-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="From ${p[0].s.toFixed(1)} seconds a note to ${last.s.toFixed(1)}. Trained musicians: ${RX_PRO_SEC}.">
      <line x1="${L}" x2="${W}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#625E69" stroke-width="1.5" stroke-dasharray="6 4"/>
      <polyline points="${p.map((x, i) => `${X(i).toFixed(1)},${Y(x.s).toFixed(1)}`).join(" ")}" fill="none" stroke="${RX_K[3]}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${X(p.length - 1).toFixed(1)}" cy="${ly.toFixed(1)}" r="6" fill="${RX_K[3]}" stroke="#E6EDFE" stroke-width="2"/>
      ${p.length > 3 && p[1].s < p[0].s * 0.92 ? `<text x="${(X(0) + 9).toFixed(1)}" y="${(Y(p[0].s) + 4).toFixed(1)}">${p[0].s.toFixed(1)} s</text>` : `<text x="${L}" y="${(Y(Math.max(...p.slice(0, 6).map(x => x.s))) - 8).toFixed(1)}">${p[0].s.toFixed(1)} s</text>`}
      <text x="${L}" y="${H - 1}">${rxDate(p[0].d)}</text><text x="${W - R}" y="${H - 1}" text-anchor="end">${rxDate(last.d)}</text></svg>
      <p class="bx-key"><i></i>trained musicians, ${RX_PRO_SEC} s</p>`;
  }
  // the note asked for and the one played, side by side on their staff
  function rxMixPic(id, midi) {
    const f = rxFacet(id), [pid, a] = f === "acc" ? rxKey(id).split(":") : [rxKey(id), ""], p = POS_BY_ID[pid], sp = 8, half = sp / 2; if (!p) return "";
    const top = p.clef === "treble" ? 10 : -2, name = formatMidiNoteName(midi, a === "b"), oct = Number((name.match(/-?\d+$/) || ["4"])[0]), d = (oct - 4) * 7 + RX_LETTERS.indexOf(name[0]), sign = (name.match(/[#b♯♭]/) || [""])[0];
    if (Math.abs(d - p.d) > 11) return "";
    const y0 = Math.max(14, (Math.max(p.d, d) - top) * half + 10), y = (k) => y0 + (top - k) * half, h = Math.max(y(top - 8) + 14, y(Math.min(p.d, d)) + 10, y0 + 46);
    const led = (x, k) => { let s = ""; for (let q = top - 10; q >= k; q -= 2) s += `<line x1="${x - 3}" x2="${x + 13}" y1="${y(q)}" y2="${y(q)}"/>`; for (let q = top + 2; q <= k; q += 2) s += `<line x1="${x - 3}" x2="${x + 13}" y1="${y(q)}" y2="${y(q)}"/>`; return s; };
    const mark = (s, x, k, c) => s ? `<text x="${x - 3}" y="${y(k) + 6}" text-anchor="end" class="mix-acc" fill="${c}">${/[#♯]/.test(s) ? "♯" : "♭"}</text>` : "";
    return `<svg class="mix-pic" viewBox="0 0 116 ${h}" style="height:${h}px" aria-hidden="true"><g stroke="#8F9BC4" stroke-width="1">${[0, 1, 2, 3, 4].map(k => `<line x1="0" x2="116" y1="${y0 + k * sp}" y2="${y0 + k * sp}"/>`).join("")}${led(50, p.d)}${led(90, d)}</g>${rxG(p.clef === "treble" ? "gClef" : "fClef", 4, p.clef === "treble" ? y(4) : y(-4), sp / 10, RX_INK)}${rxG("noteheadBlack", 50, y(p.d), sp / 10, RX_INK)}${mark(a, 50, p.d, RX_INK)}${rxG("noteheadBlack", 90, y(d), sp / 10, RX_NO)}${mark(sign, 90, d, RX_NO)}</svg>`;
  }
  function rxMixRow(x) {
    const midi = Number(x.heard), num = x.heard !== "" && !isNaN(midi), f = rxFacet(x.id), pic = num && (f === "note" || f === "acc") ? rxMixPic(x.id, midi) : "", flat = f === "acc" && /:b$/.test(x.id);
    const as = num ? formatMidiNoteName(midi, flat).replace("#", "♯").replace(/([A-G])b/, "$1♭") : x.heard, name = f === "note" ? rxPosName(x.id) : f === "chy" || f === "chs" ? (RX_CHORD[rxKey(x.id)] || {}).name : rxShortLabel(x.id);
    return `<li${pic ? "" : ' class="no-pic"'}>${pic}<span><b>${rxEsc(rxUp(name || ""))}</b><br>played as ${rxEsc(as)}</span><em>${x.n === 1 ? "once" : x.n === 2 ? "twice" : `${x.n} times`}</em></li>`;
  }
  function rxRenderStats() {
    const s = rxStatNumbers(), box = rxEl("statsBox"), bx = (title, body, cls) => `<section class="bx${cls ? " " + cls : ""}"><h2>${title}</h2>${body}</section>`, study = (t) => `<p class="bx-study">${t}</p>`;
    const big = (n, unit, say) => `<p class="bx-big"><b>${n}</b>${unit ? ` <span>${unit}</span>` : ""}</p>${say ? `<p class="bx-say">${say}</p>` : ""}`;
    if (!s.learned) { box.innerHTML = `<section class="bx bx-now"><div><h2>Nothing to count yet</h2><p class="bx-say">After your first lesson this page shows how much you’d remember, how long it lasts and how fast you are.</p></div>${rxRing(0, 0)}</section>`; return; }
    const out = [], days = s.weeks.length ? s.weeks[s.weeks.length - 1].days : 0, [dn, du] = rxSpanText(days), right = Math.round(s.right), today = rxMemToday(), full = { month: "long", day: "numeric" };
    const wait = s.mem === s.all ? "Every one of them." : `${s.wait ? `${s.wait}${s.mem ? " more" : ""} ${s.wait === 1 ? "is" : "are"} waiting for ${s.wait === 1 ? "its" : "their"} four-week test. ` : ""}${s.first ? `The ${s.mem ? "next" : "first"} can count ${s.first <= today ? "today" : `on ${rxDate(s.first, full)}`}.` : "A new one can count five weeks after you learn it."}`;
    out.push(`<section class="bx bx-now"><div><h2>Memorized</h2>${big(s.mem, `of ${s.all}`, wait)}</div>${rxRing(s.mem / s.all, s.learned / s.all, s.learned)}${study("Something counts once it’s right and fast after four weeks without it. In one study, words practiced a month apart lasted best over eight years.")}</section>`);
    out.push(bx("Right now", big(right, `of ${s.learned}`, "would come back to you if you were asked") + `<div class="mt-1"><em style="width:${(100 * s.right / s.learned).toFixed(1)}%"></em></div>` + study("Worked out from your own answers, with the memory model Anki uses.")));
    const kept = s.keep.filter((k, i) => k.n >= 4 || i < 3);
    out.push(bx("What stays", `<div class="mts">${kept.map(k => rxMeterRow(k.name, k.n >= 4 ? k.ok / k.n : 0, k.n >= 4 ? `${Math.round(100 * k.ok / k.n)}%` : "not yet")).join("")}</div>` + study("In a 2008 study, people who kept testing themselves had 80% a week later. Those who stopped had about 35%.")));
    out.push(bx("How long it lasts", big(dn, du, "before a typical one starts to slip, if you stopped") + (s.weeks.length > 1 ? rxCols(s.weeks.map((w, i) => { return { v: w.days, top: w.days < 400 ? `${Math.round(w.days)}d` : `${(w.days / 365).toFixed(1)}y`, foot: rxDates(s.weeks.map(x => x.d), "now")[i], on: i === s.weeks.length - 1 }; })) : "")));
    if (s.note != null && s.past.length > 1) out.push(bx("Speed", big(s.note.toFixed(1), "s", "to play a note you see") + rxSpeedPlot(s.past) + study("They had 12 years of training, and said the note’s name aloud.")));
    const mix = s.mix.slice(0, 3).map(rxMixRow).join("");
    out.push(bx("Mix-ups", mix ? `<ul class="mix">${mix}</ul>` + (s.mix.length > 1 ? `<button type="button" class="btn-soft" data-mix="1">Practice these</button>` : "") : `<p class="bx-say">When you play one thing for another, the pair shows here.</p>`));
    const total = s.ahead.reduce((a, x) => a + x.n, 0);
    out.push(bx("Coming back this week", rxCols(s.ahead.map((x, i) => ({ v: x.n, top: x.n || "", foot: i ? new Date(x.d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" }) : "today", on: !i }))) + study("In one long study, 13 reviews two months apart held as well as 26 two weeks apart.")));
    // a new thing takes a day, a week and four weeks to count, so the last is memorized 36 days after it is learned at the soonest
    const all = (d, say) => `<p class="bx-big bx-date"><b${/^J/.test(d) ? ' class="is-j"' : ""}>${d}</b></p><p class="bx-say">${say}</p>`;
    out.push(bx(`All ${s.all}`, s.mem === s.all ? all("Done", "Every one of them is memorized.") : !s.left ? all(rxDate(s.last, full), "when the last could be memorized. You’ve learned every one.")
      : s.done ? all(rxDate(s.done, full), `when you’d have learned them all, at your ${String(Math.round(s.pace * 10) / 10)} a day. The last could be memorized by ${rxDate(rxShiftDay(s.done, 36), full)}.`) : all("No date yet", "Learn a few new ones and this works out when you’d have them all.")));
    const sum = s.wk.reduce((a, w) => a + w.min, 0), dys = s.wk.reduce((a, w) => a + w.days, 0);
    out.push(bx("Time", big(sum >= 100 ? Math.round(sum / 6) / 10 : sum, sum >= 100 ? "hours" : "minutes", `over ${dys} days${s.wk.length > 1 ? ", in minutes a week" : ""}`) + (s.wk.length > 1 ? rxCols(s.wk.map((w, i) => ({ v: w.min, top: w.min || "", foot: rxDates(s.wk.map(x => x.d), "now")[i], on: i === s.wk.length - 1 }))) : "") + study("Musicians in a 2012 study made fewer mistakes with a day between practices than with hours.")));
    box.innerHTML = `<div class="bxs">${out.join("")}</div><div class="bx-src"><h2>The studies</h2>${RX_STUDIES.map(([n, u, t]) => `<a href="${rxEsc(u)}" target="_blank" rel="noopener">${rxEsc(n)}</a><span>${t}</span>`).join("")}</div>`;
    const go = box.querySelector("[data-mix]"); if (go) go.onclick = () => { rxMem.from = "progress"; rxStartOnly(RX_GROUP_OF[s.mix[0].id].track, "test", [...new Set(s.mix.slice(0, 12).map(x => x.id))], "Mix-ups"); };
  }
