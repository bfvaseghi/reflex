  /* =====================================================================
     MEMORIZE WHAT YOU PICK
     The daily lesson decides everything. Here you decide: pick a topic, then learn the next few things in it,
     be tested on what you have, or tap any of them and take just those. All of it writes to the same record under the same
     rules, so whatever is learned here the lesson carries on with.
     ===================================================================== */
  const RX_TOPIC_N = { notes: 4, rhythm: 3, chords: 3, scales: 2, accidentals: 4, intervals: 3, keys: 3 };
  let rxTopic = "notes", rxPicked = new Set();
  function rxOpenTopic(tr) { if (tr === "pieces") { rxOpenDrill("pieces"); return; } rxTopic = tr; rxPicked.clear(); const at = rxView === "practice" ? window.scrollY : 0; rxGo("topic"); rxFromTopic = at; }

  // what a thing is built from has to be met first: a sharp needs its note, a position needs its chord
  function rxTopicReady(id) {
    const f = rxFacet(id), key = rxKey(id);
    if (f === "acc") return !!rxSt("note:" + key.split(":")[0]);
    if (f === "inv") return !!rxSt("chy:" + key.split("|")[0]);
    if (f === "ivs") return !!rxSt("chs:" + key.split("|")[0]);
    if (f === "ksr") return !!rxSt("ks:" + key);
    if (f === "sc" && /\|b$/.test(key)) return !!rxSt("sc:" + key.slice(0, -2)) && !!rxSt(`sc:${key.slice(0, -2)}|l`);
    return true;
  }
  // the next few in the order the program teaches them: of the chords the next set, by name and on the page together, and of the notes the next set
  function rxTopicNext(tr) {
    if (tr === "chords") { const l = rxNextChordIds(null); if (l.length) return l; }
    if (tr === "notes") { const l = rxNextNoteIds(null); if (l.length) return l; }
    const all = rxTrackItems(tr).filter(id => !rxSt(id) && rxTopicReady(id)); if (!all.length) return [];
    if (tr === "chords") return rxWithTwins(all.filter(id => rxFacet(id) === rxFacet(all[0])).slice(0, 3));
    const g = RX_GROUP_OF[all[0]]; return all.filter(id => RX_GROUP_OF[id] === g).slice(0, tr === "accidentals" ? 5 : RX_TOPIC_N[tr]);
  }
  // a chord is learned both ways at once, so picking it one way brings the other
  function rxWithTwins(ids) { return [...new Set(ids.flatMap(id => [id, rxTwin(id)].filter(x => x && !rxSt(x) && rxTopicReady(x))))]; }

  /* ---------- names short enough for a small key ---------- */
  function rxChipLabel(id) {
    const f = rxFacet(id), key = rxKey(id);
    if (f === "rh") return rxRhythmGlyphs(key.split("|")[1]);
    if (f === "chs" || f === "chy") return rxEsc((RX_CHORD[key] || {}).symbol || key);
    if (f === "inv" || f === "ivs") return rxEsc(rxShortLabel(id));
    if (f === "ear") return key === "maj" ? "Major" : key === "min" ? "Minor" : rxEsc(rxUp(RX_EAR_NAME[String(Math.abs(Number(key)))].replace(/^an? /, "")));
    if (f === "inm") return rxEsc(rxUp(RX_INT[key][2]));
    if (f === "rd") return rxEsc(rxUp(RX_SIZE_NAME[key]));
    if (f === "ks" || f === "ksr") return rxEsc(rxNice(key));
    if (f === "ksm") return rxEsc(rxNice(key));
    if (f === "sc") { const p = rxScaleParts(key); return `${rxNice(p.k.replace(/m_harm$/, ""))}m ${p.h === "b" ? "both" : p.h === "l" ? "left" : "right"}`; }
    return rxEsc(rxShortLabel(id));
  }
  function rxUp(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function rxChip(id, cls) { const st = rxShown(id); return `<button type="button" class="${cls || "tag"} t${st}${rxPicked.has(id) ? " is-pick" : ""}" data-id="${rxEsc(id)}" aria-pressed="${rxPicked.has(id)}" aria-label="${rxEsc(rxLabel(id))}: ${RX_STAGE_NAME[st]}">${rxChipLabel(id)}</button>`; }

  /* ---------- the map of a topic ---------- */
  function rxTopicMap(tr) {
    const G = (f) => RX_GROUPS.filter(g => g.track === tr && (!f || f(g))).flatMap(g => g.items), part = (t, body, full) => `<section${full ? ' class="is-full"' : ""}><h2 class="tp-sub">${t}</h2>${body}</section>`;
    const grid = (ids) => `<div class="grid-ch">${ids.map(id => rxChip(id, "sq")).join("")}</div>`, tags = (ids) => `<div class="tags">${ids.map(id => rxChip(id)).join("")}</div>`;
    const roots = ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"], minors = ["Am", "Em", "Bm", "F#m", "C#m", "G#m", "Ebm", "Bbm", "Fm", "Cm", "Gm", "Dm"], sevens = roots.map(r => r + "7");
    const more = ["Am7", "Em7", "Dm7", "Gm7", "Bm7"], majs = ["Cmaj7", "Fmaj7", "Gmaj7"], dims = ["Bdim", "F#dim", "C#dim", "G#dim", "Edim"], dim7s = ["Bdim7", "F#dim7", "C#dim7"];
    const have = (f, l) => l.map(k => `${f}:${k}`).filter(id => RX_GROUP_OF[id]);
    if (tr === "notes") return `<div id="tpStaff" class="map-staff"></div>`;
    if (tr === "chords") return part("Major", grid(have("chy", roots))) + part("Minor", grid(have("chy", minors))) + part("Sevenths", grid(have("chy", sevens)))
      + part("Minor and major sevenths", tags(have("chy", more.concat(majs)))) + part("Diminished", tags(have("chy", dims.concat(dim7s))))
      + part("Inversions", tags(G(g => rxFacet(g.items[0]) === "inv"))) + part("Inversions on the page", tags(G(g => rxFacet(g.items[0]) === "ivs"))) + part("On the page", grid(have("chs", roots.concat(minors, sevens))) + tags(have("chs", more.concat(majs, dims, dim7s))), true) + part("By ear", tags(G(g => rxFacet(g.items[0]) === "ear")));
    if (tr === "intervals") return part("Read from the staff", tags(["2", "3", "4", "5", "6", "7", "8"].map(k => "rd:" + k))) + part("Played above a note", tags(["m2", "M2", "m3", "M3", "P4", "TT", "P5", "m6", "M6", "m7", "M7", "P8"].map(k => "inm:" + k)))
      + part("By ear, going up", tags(G(g => /^ear:\+/.test(g.items[0])).sort((a, b) => Number(rxKey(a)) - Number(rxKey(b))))) + part("By ear, going down", tags(G(g => /^ear:-/.test(g.items[0]))));
    if (tr === "scales") return `<section>${rxScaleRing()}</section>` + part("Harmonic minors", tags(G(g => /_harm/.test(g.items[0]))));
    if (tr === "keys") return part("Major", grid(have("ks", RX_FIFTHS))) + part("Minor", grid(RX_FIFTHS.map(k => "ksm:" + (RX_MIN_OF_FIFTH[k] || "")).filter(id => RX_GROUP_OF[id]))) + part("Reading notes in the key", grid(have("ksr", RX_FIFTHS)));
    return RX_GROUPS.filter(g => g.track === tr).map(g => part(rxEsc(g.title), tags(g.items))).join("");
  }
  const RX_MIN_OF_FIFTH = {};
  Object.keys(RX_MINOR_OF).forEach(m => { RX_MIN_OF_FIFTH[RX_MINOR_OF[m]] = m; });
  const RX_FREE = {   // the open practice pages that go with a topic
    notes: [["notes", "Sight reading"], ["landmarks", "Seven landmark notes"]], accidentals: [], scales: [["scales", "Scale practice"]], keys: [], chords: [["chords", "Chord practice"]], intervals: [], rhythm: []
  };
  function rxFreeSay(mode) {
    const text = (id) => { const s = rxEl(id); return s && s.selectedIndex >= 0 && s.options[s.selectedIndex] ? s.options[s.selectedIndex].textContent : ""; };
    if (mode === "notes") return `${text("notesRangePreset")}${state.notesScope === "both" ? "" : `, ${state.notesScope}`}`;
    if (mode === "scales") return `${rxTidy((SCALE_SPECS[state.scaleKey] || SCALE_SPECS.C).name)}, ${RX_HAND_WORD[state.scaleHand]}`;
    if (mode === "chords") return `${text("chordPackSelect")}, ${state.chordHand === "both" ? "both hands" : RX_HAND_WORD[state.chordHand]}`;
    return "A one-page reference";
  }
  /* What has held a week is left alone until its four weeks are up, because that wait is what shows it is memorized.
     "Test me" goes round those; tapping one asks for it anyway, and says what that costs. */
  // whether there is enough here to make a row from
  function rxTopicRows(tr) { const s = { only: { mode: "row" }, rowSeen: {}, halt: {} }; return tr === "notes" ? !!rxNoteRow(s) : tr === "chords" && !!rxChordRow(s); }
  function rxTopicTest(tr) { return rxTrackItems(tr).filter(id => rxSt(id) && !rxWaiting(id)); }
  function rxWaitSay(tr) {
    const w = rxTrackItems(tr).filter(rxWaiting); if (!w.length) return "";
    return `${w.length === 1 ? "One is" : `${w.length} are`} waiting for ${w.length === 1 ? "its" : "their"} four-week test, ${w.length === 1 ? "" : "the first "}${rxWhen(Math.min(...w.map(id => rxSt(id).due)))}.`;
  }
  // how many of a topic have been met, out of how many; a chord is one chord, by name and on the page
  function rxTrackCount(tr) {
    if (tr !== "chords") { const ids = rxTrackItems(tr); return [ids.filter(id => rxSt(id)).length, ids.length]; }
    const l = RX_GROUPS.filter(g => /^CS/.test(g.id)).flatMap(g => g.items).map(rxKey); return [l.filter(k => rxSt("chy:" + k) || rxSt("chs:" + k)).length, l.length];
  }
  function rxRenderTopic() {
    const tr = rxTopic, ids = rxTrackItems(tr), met = ids.filter(id => rxSt(id)).length, test = rxTopicTest(tr).length, line = rxExamLine(tr), wait = rxWaitSay(tr), next = rxTopicNext(tr), names = rxNames(next), W = document.documentElement.clientWidth;
    const say = next.length ? (names ? `<b>Next:</b> ${rxEsc(names)}.` : `<b>Next:</b> ${next.length} new patterns.`) : met === ids.length ? "You’ve learned them all." : "What’s left is built on things you haven’t met yet.";
    const rows = rxTopicRows(tr), go = `<div class="tp-go${next.length && test && rows ? " is-3" : ""}">${next.length ? `<button type="button" class="btn-main" data-do="learn">Learn ${next.length} new</button>` : ""}${test ? `<button type="button" class="${next.length ? "btn-white" : "btn-main"}" data-do="test">Test me</button>` : ""}${rows ? `<button type="button" class="btn-white" data-do="row">In a row</button>` : ""}</div>
      <p class="tp-say">${say} ${next.length ? "Or tap the ones you want." : "Tap any to go over it."}</p>`, more = [line && met ? line : "", wait].filter(Boolean).join(" ");
    const map = `<div class="tp-map${W >= 900 && tr !== "notes" ? " tp-wide" : ""}" id="tpMap">${rxTopicMap(tr)}</div>`, groups = RX_GROUPS.filter(g => g.track === tr);
    rxEl("topicBox").innerHTML = `<header class="tp-head"><button type="button" class="icon-btn" data-do="back" aria-label="Back to Memorize"><svg><use href="#i-prev"/></svg></button><h1>${rxEsc(RX_TRACK_NAME[tr])}</h1><p><b>${rxTrackCount(tr)[0]}</b> of ${rxTrackCount(tr)[1]}</p></header>
      ${tr === "notes" ? map + go : `<div class="tp-line">${muTrack(tr, W, W >= 900 ? 15 : 12.5, { pad: rxGut(), up: 3.9, down: 1.9 })}</div>` + go + (tr === "chords" ? `<button type="button" class="row row-btn tp-prog" data-do="path"><span><b>The order they come in</b><small>${rxEsc(rxProgramSay("chords"))}</small></span><svg class="chev"><use href="#i-next"/></svg></button>` : "") + map}
      <div class="keyline tp-key">${RX_KEYLINE}</div>${more ? `<p class="tp-say tp-wait">${rxEsc(more)}</p>` : ""}
      ${groups.length > 1 ? `<details class="tp-more"><summary>See every group</summary>${tr === "rhythm" ? rxRhythmLines(groups) : rxGroupLines(groups)}</details>` : ""}
      ${RX_FREE[tr].length ? `<div class="rows">${RX_FREE[tr].map(([mode, t]) => `<button type="button" class="row row-btn" data-free="${mode}"><span><b>${t}</b><small>${rxEsc(rxFreeSay(mode))}</small></span><svg class="chev"><use href="#i-next"/></svg></button>`).join("")}</div>` : ""}`;
    if (tr === "notes") rxStaffPicture(rxEl("tpStaff"));
    rxRingPicks(); rxPickBar();
  }
  function rxRhythmLines(groups) {
    return `<div class="lines">${groups.map(g => { const met = g.items.some(id => rxSt(id)); return `<div class="line${met ? "" : " is-off"}"><span class="line-r"><span class="line-g">${rxRhythmGlyphs(rxKey(g.items[/\|w$/.test(g.items[0]) ? 1 : 0]).split("|")[1])}</span><span>${rxEsc(g.title)}</span></span>${rxStageBar(g.items)}</div>`; }).join("")}</div>`;
  }
  // a slice of the ring that is picked gets the same outline as a picked key: white, then blue
  function rxRingPicks() {
    const svg = document.querySelector("#tpMap .ring svg"); if (!svg) return;
    svg.querySelectorAll(".pk").forEach(e => e.remove());
    svg.querySelectorAll("path[data-id]").forEach(p => { if (rxPicked.has(p.dataset.id)) ["pk pk-a", "pk pk-b"].forEach(c => { const q = p.cloneNode(false); ["data-id", "fill", "stroke", "stroke-width"].forEach(a => q.removeAttribute(a)); q.setAttribute("class", c); svg.appendChild(q); }); });
  }

  /* ---------- learn, or be tested ---------- */
  // "D, A and E, from the staff": the names once, and once what is being asked of them
  const RX_ASKED = { chs: ", on the page", ivs: ", on the page", chy: "", inm: " above a note", ear: ", by ear", rd: ", on the staff", ks: " major", ksm: "", ksr: ", reading in the key" };
  function rxNames(ids) {
    const f = rxFacet(ids[0] || ""), one = ids.every(id => rxFacet(id) === f);
    if (!ids.length || f === "rh") return "";
    if (f === "sc") { const p = ids.map(id => rxScaleParts(rxKey(id))), key = p[0].k; if (p.length > 1 && p.every(x => x.k === key)) return `${p[0].name}, each hand`; return p.map(x => `${x.name}, ${RX_HAND[x.h]}`).join(", then "); }
    const name = (id) => rxFacet(id) === "note" ? rxPosName(id) : one && RX_ASKED[f] != null ? rxChipText(id) : rxShortLabel(id), all = ids.map(name), n = all.filter((t, i) => all.indexOf(t) === i).map(t => rxFacet(ids[all.indexOf(t)]) === "note" && all.lastIndexOf(t) > all.indexOf(t) ? `${t} in both clefs` : t);
    return (n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0]) + (one ? RX_ASKED[f] || "" : "");
  }
  function rxChipText(id) { const t = document.createElement("i"); t.innerHTML = rxChipLabel(id); return /^(inm|ear|rd)$/.test(rxFacet(id)) ? lc(t.textContent) : t.textContent; }
  function rxPosName(id) { const p = POS_BY_ID[rxKey(id)]; return /C4_/.test(id) ? "middle C" : `${p.letter}${p.octave}`; }
  // what is picked, and what can be done with it, in a bar over the tabs
  function rxPickBar() {
    const bar = rxEl("pickBar"), pick = [...rxPicked]; bar.classList.toggle("hidden", !pick.length); rxKeepGo(); if (!pick.length) return;
    const go = pick.filter(id => !rxSt(id) && rxTopicReady(id)), known = pick.filter(id => rxSt(id)), one = pick.length === 1 ? pick[0] : "", st = one && rxSt(one);
    const wait = pick.filter(rxWaiting).length, over = "Testing now starts its four weeks again.";
    const more = one ? st ? rxUp(rxHowItGoes(one)) + (wait ? ` ${over}` : "") : rxTopicReady(one) ? "Not met yet." : "Something it’s built from comes first." : wait ? `${wait === pick.length ? "They are" : wait === 1 ? "One is" : `${wait} are`} waiting for a four-week test. Testing now starts it again.` : "";
    bar.innerHTML = `<div class="pick-in"><p><b>${rxEsc(one ? rxUp(rxLabel(one)) : `${pick.length} picked`)}</b>${more ? `<span>${rxEsc(more)}</span>` : ""}</p><div>${go.length ? `<button type="button" class="btn-main" data-do="learn">${one ? "Learn it" : `Learn ${go.length}`}</button>` : ""}${known.length ? `<button type="button" class="${go.length ? "btn-white" : "btn-main"}" data-do="test">${one ? "Test me on it" : go.length ? `Test ${known.length}` : `Test me on ${known.length}`}</button>` : ""}<button type="button" class="btn-white" data-do="clear">Clear</button></div></div>`;
  }
  function rxTopicTap(id) {
    const on = !rxPicked.has(id); if (on) rxPicked.add(id); else rxPicked.delete(id);
    document.querySelectorAll(`#tpMap button[data-id="${CSS.escape(id)}"], #tpMap rect[data-note="${CSS.escape(id)}"]`).forEach(b => { b.classList.toggle("is-pick", on); if (b.tagName === "BUTTON") b.setAttribute("aria-pressed", on); });
    if (on) rxHearItem(id);
    rxRingPicks(); rxPickBar();
    // the bar never covers what was just tapped
    const el = document.querySelector(`#tpMap [data-id="${CSS.escape(id)}"], #tpMap rect[data-note="${CSS.escape(id)}"]`), bar = rxEl("pickBar");
    if (on && el && !bar.classList.contains("hidden")) { const under = el.getBoundingClientRect().bottom + 14 - bar.getBoundingClientRect().top; if (under > 0) window.scrollBy({ top: under, behavior: "smooth" }); }
  }
  function rxBindMemorize() {
    rxEl("pagePractice").addEventListener("click", e => { const b = e.target.closest("[data-topic]"); if (b) rxOpenTopic(b.dataset.topic); });
    rxEl("topicBox").addEventListener("click", e => {
      const go = e.target.closest("[data-do]"), free = e.target.closest("[data-free]"), k = e.target.closest("#tpMap [data-id], #tpMap [data-note]");
      if (go) rxTopicDo(go.dataset.do);
      else if (free) { rxMem.from = "topic"; if (free.dataset.free === "landmarks") rxEl("landmarksGuideBtn").click(); else rxOpenDrill(free.dataset.free); }
      else if (k) rxTopicTap(k.dataset.id || k.dataset.note);
    });
    rxEl("pickBar").addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b) rxTopicDo(b.dataset.do); });
  }
  // what it sounds like
  function rxHearItem(id) {
    try {
      const f = rxFacet(id), key = rxKey(id);
      if (f === "note") playReferencePitches([POS_BY_ID[key].naturalMidi], false, 0.9, 0.7);
      else if (f === "acc") { const [p, a] = key.split(":"); playReferencePitches([POS_BY_ID[p].naturalMidi + (a === "#" ? 1 : -1)], false, 0.9, 0.7); }
      else if (f === "chy" || f === "chs") playReferencePitches(RX_CHORD[key].tones.map(t => t[3]), true, 0.9, 0.7);
      else if (f === "inm") playReferencePitches([60, 60 + RX_INT[key][0]], true, 0.9, 0.7);
    } catch (_) {}
  }
  function rxTopicDo(act) {
    const tr = rxTopic, pick = [...rxPicked];
    if (act === "back") { rxGo("practice"); return; }
    if (act === "path") { rxOpenLeaf("program", "topic"); return; }
    if (act === "clear") { rxPicked.clear(); rxRenderTopic(); return; }
    if (act === "row") { rxMem.from = "topic"; rxPicked.clear(); rxStartOnly(tr, "row", []); return; }
    const ids = act === "learn" ? (pick.length ? rxWithTwins(pick.filter(id => !rxSt(id) && rxTopicReady(id))) : rxTopicNext(tr)) : pick.length ? pick.filter(id => rxSt(id)) : rxTopicTest(tr);
    if (ids.length) { rxMem.from = "topic"; rxPicked.clear(); rxStartOnly(tr, act, ids, "", act === "learn" && !pick.length); }
  }

  /* ---------- a session on just that ----------
     Learn: the same as in the day's lesson. Each new thing is shown, then asked for without help, and then met on the page in among a few you
     know already. Rhythms are asked for first, and shown only if they aren't known.
     Test me: everything you have here, the ones most likely to have slipped first. A miss comes back a few questions later.
     In a row: ten rows of what you know. */
  const RX_ONLY_CAP = { scales: 12, rhythm: 10, chords: 30, notes: 50 }, RX_ONLY_ROWS = 10;
  function rxSeenToday(st) { return !!st.lastSeen && formatLocalISODate(new Date(st.lastSeen)) === rxMemToday(); }
  // things already known that stand on the page, for new ones to be mixed with
  function rxOldPage(but, n) {
    const items = rxM().items, l = Object.keys(items).filter(id => /^(chs|note|ivs):/.test(id) && RX_GROUP_OF[id] && !but.includes(id) && !rxResting(id) && !rxIsDue(items[id]));
    return rxMix(l.filter(id => !rxIsRh(id))).sort((a, b) => /^ch/.test(b) - /^ch/.test(a)).slice(0, n);
  }
  function rxStartOnly(tr, mode, ids, name, more, rows) {
    const s = rxMem.s;
    // a daily lesson left half done is put aside and picked up again afterwards
    if (s && !s.only) rxMem.kept = !rxMemStale() && !rxLessonShut(s) && s.n > 0 ? { s, sec: guidedStageSec.slice(), step: guidedStageStep } : null;
    let queue = [], rest = [];
    if (mode === "test") {
      const now = Date.now(), risk = ids.map(id => [id, rxRecall(id, now)]).sort((a, b) => a[1] - b[1]).map(x => x[0]), cap = RX_ONLY_CAP[tr] || 40;
      queue = risk.slice(0, cap); rest = risk.slice(cap);
      for (let i = 0; i < queue.length; i += 6) { const six = queue.slice(i, i + 6).sort(() => Math.random() - 0.5); queue.splice(i, six.length, ...six); }
    }
    activeMode = "daily"; customWeakPoolIds = null; duelState = null;
    syncVisibleSubbar();
    guidedStage = 7; guidedStageStep = 0; guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
    resetSprintMetrics(); rxResetLessonRuntime(); rxAllowance();
    const beat = tr === "rhythm", learn = mode === "learn" && beat ? ids.slice() : [], want = mode === "learn" ? ids.length : 0, nRows = rows ? rows.length : mode === "row" ? RX_ONLY_ROWS : 0;
    rxMemReset(false, { tr, mode, ids, name: name || "", learn, want, fresh: [], knew: [], rows: nRows, rowsDone: 0, songs: rows || null, queue, rest, n: queue.length, got: [], slow: [], miss: [], total: want * 3 + queue.length + nRows });
    rxMem.s.block = beat ? "" : rxBlockOf(rxTrackItems(tr)[0]);
    if (mode === "learn" && !beat) {
      const s2 = rxMem.s, page = ids.filter(id => RX_PAGE.test(id)); s2.learn = rxLearnScript(ids); s2.spot = page.length ? rxSpotScript(page, [], rxOldPage(ids, Math.min(6, page.length + 1))) : [];
      s2.only.len = s2.only.total = s2.learn.length + s2.spot.length;
    }
    rxOpenStage("lesson");
    markGuidedActivity();
    rxMicOn();
    dealPrompt();
  }
  function rxOnlyLeave() {
    const k = rxMem.kept; rxMem.kept = null; rxRhythmBeat(false);
    if (!k) { rxMem.s = null; return; }
    if (!k.s.quiz) rxDayTidy(k.s);   // what was just learned or tested is no longer waiting in the lesson
    rxMem.s = k.s; guidedStageSec = k.sec; guidedStageStep = k.step;
  }
  function rxOnlyDone(s) {
    const o = s.only; if (s.ending) return 1;
    if (o.mode === "learn" && o.tr !== "rhythm") return Math.max(0, Math.min(0.98, 1 - (s.learn.length + s.spot.length + s.steps.length + (s.cur && !s.cur.done ? 1 : 0)) / Math.max(1, o.len + s.steps.length)));
    const c = s.cur && !s.cur.done ? s.cur.kind : "", left = Math.min(o.learn.length, Math.max(0, o.want - o.fresh.length)) * 3 + Math.max(0, o.rows - o.rowsDone) + o.queue.length + s.steps.length + (c === "study" ? 3 : c === "own" || c === "test" ? 1 : 0);
    return Math.max(0, Math.min(0.98, 1 - left / Math.max(o.total, left, 1)));
  }
  // something you already know, to go between a new thing's returns
  function rxOnlySpacer(s) {
    const tr = s.only.tr, busy = new Set(s.steps.map(x => x.id)), items = rxM().items;
    const from = (ids) => ids.filter(id => items[id] && !busy.has(id) && rxNoteOk(id));
    let ids = from(rxTrackItems(tr));
    // a scale takes a while to play, so between scales it is mostly single notes
    if (tr !== "rhythm" && (ids.length < 3 || tr === "scales" && Math.random() < 0.7)) { const notes = from(rxTrackItems("notes")); if (notes.length) ids = tr === "scales" ? notes : ids.concat(notes); }
    const free = ids.filter(id => !rxResting(id)), but = ids.filter(id => !rxWaiting(id)); if (free.length || but.length) ids = free.length ? free : but;
    if (!ids.length) return null;
    const id = ids[Math.floor(Math.random() * ids.length)];
    return { id, kind: "drill", drill: { id, run: 0, reps: 0, spacer: true } };
  }
  function rxOnlyPick(s) {
    const o = s.only;
    // middle C first, to be sure it can hear you; not again if it heard you a moment ago
    if (!o.begun) { o.begun = true; if (!((rxHearing() || state.showTestStrip) && Date.now() - (rxMem.heard || 0) < 120000)) return { id: "note:C4_RH", kind: "warm" }; }
    if (o.tr === "rhythm" && s.block !== "rhythm") { s.block = "rhythm"; rxRhythmBeat(true); }
    s.drill = [];
    if (s.teach) { const id = s.teach; s.teach = ""; if (!rxSt(id)) return { id, kind: "study" }; }
    const step = (x) => ({ id: x.id, kind: "step", step: x });
    const due = s.steps.filter(x => x.at <= s.n && x.id !== s.lastId), midSet = s.learn[0] && s.learn[0].k === "card" && s.lastKind === "study";
    if (due.length && !midSet) return step(due[Math.floor(Math.random() * due.length)]);
    for (const from of ["learn", "spot"]) { const p = rxScriptPick(s, from); if (p) return p; }
    if (o.learn.length && o.fresh.length < o.want && new Set(s.steps.map(x => x.id)).size < 5) {
      // a family you turn out to know is gone through first
      const k = Math.max(0, o.learn.findIndex(id => (s.hot[rxFamily(id)] || 0) >= 2));
      return rxNewPick(o.learn.splice(k, 1)[0]);
    }
    if (o.songs && o.songs.length) { const e = o.songs.shift(); return { id: e.id, kind: "row", block: "play", hit: e.hit, hand: rxKey(e.id).split("|")[1] }; }
    if (!o.songs && o.rowsDone < o.rows) { s.rows = {}; const r = rxRowPick(s, s.block); if (r) return r; o.rows = o.rowsDone; }
    if (o.queue.length) {
      const k = o.queue.slice(0, 4).findIndex(rxNoteOk), id = o.queue.splice(Math.max(0, k), 1)[0], st = rxSt(id);
      return { id, kind: rxIsDue(st) ? "test" : "own" };
    }
    if (!s.steps.length) return null;
    const next = s.steps.slice().sort((x, y) => x.at - y.at), other = next.find(x => x.id !== s.lastId);
    if (!other || other.at > s.n + 1) { const sp = rxOnlySpacer(s); if (sp) return sp; }
    return step(other || next[0]);
  }
  function rxOnlyFinish(s) {
    const o = s.only, log = s.log.filter(x => x.kind !== "warm"), sec = rxMemSessionSec(), mins = Math.max(1, Math.round(sec / 60)), name = o.name || RX_TRACK_NAME[o.tr];
    s.ending = true; rxUndoSync();
    if (!Array.isArray(state.guidedHistory)) state.guidedHistory = [];
    if (log.length) state.guidedHistory.push({ date: rxMemToday(), only: o.tr, notesAnswered: log.length, cleanPct: Math.round(100 * log.filter(x => x.ok).length / log.length), medianSec: null, memory: 2 });
    if (state.guidedHistory.length > RX_HISTORY_KEEP) state.guidedHistory = state.guidedHistory.slice(-RX_HISTORY_KEEP);
    saveState();
    const lists = [], uniq = (l) => [...new Set(l)], next = o.name ? [] : rxTopicNext(o.tr), stats = [];
    let title, sub = "", again = null, go = null;
    if (o.mode === "learn") {
      title = o.fresh.length ? `${o.fresh.length} learned` : o.knew.length === 1 ? "You knew it" : `You knew all ${o.knew.length}`;
      sub = o.fresh.length ? "They come back tomorrow, after a week, and after four." : "Asked again in a week, to be sure.";
      if (o.fresh.length) lists.push(["New", uniq(o.fresh), "t1"]);
      if (o.knew.length) { if (o.fresh.length) stats.push([o.knew.length, "you knew"]); lists.push(["You knew already", uniq(o.knew), "t3"]); }
      if (next.length) { again = `Learn ${next.length} more`; go = () => rxStartOnly(o.tr, "learn", next, "", true); }
    } else if (o.mode === "row") {
      const rows = log.filter(x => x.kind === "row"), clean = rows.filter(x => x.ok).length;
      title = `${clean} of ${rows.length}`; sub = rows.length ? clean === rows.length ? "Every row right the first time." : "rows right the first time" : "";
      if (o.name) { again = "Ten songs"; go = rxStartTen; } else { again = `${RX_ONLY_ROWS} more`; go = () => rxStartOnly(o.tr, "row", []); }
    } else {
      const all = o.got.length + o.slow.length + o.miss.length;
      title = `${o.got.length} of ${all}`; sub = o.got.length === all ? "Every one, straight away." : "";
      if (o.slow.length) stats.push([o.slow.length, "right, but slow"]);
      if (o.miss.length) { stats.push([o.miss.length, "missed"]); lists.push(["Missed", uniq(o.miss), "is-no"]); }
      if (o.slow.length) lists.push(["Slow", uniq(o.slow), "t1"]);
      if (o.rest.length) { again = `Test ${Math.min(o.rest.length, RX_ONLY_CAP[o.tr] || 40)} more`; go = () => rxStartOnly(o.tr, "test", o.rest); }
      else if (next.length) { again = `Learn ${next.length} new`; go = () => rxStartOnly(o.tr, "learn", next, "", true); }
    }
    stats.push([mins, mins === 1 ? "minute" : "minutes"]);
    showStageOverlay(name, title, sub, () => rxCloseStage(), again, go, stats, rxTagLists(lists));
    document.getElementById("ovPrimaryBtn").textContent = "Done";
    rxFinishLine(o.mode === "row" ? [] : o.mode === "learn" ? uniq(o.fresh.concat(o.knew)).map(id => ({ id, c: MU_K[rxShown(id)] })) : uniq(o.miss).map(id => ({ id, c: "no" })).concat(uniq(o.got.concat(o.slow)).filter(id => !o.miss.includes(id)).map(id => ({ id, c: MU_K[rxShown(id)] }))));
  }
