  /* =====================================================================
     WHAT DO YOU KNOW ALREADY?
     Two minutes of quick questions before the first lesson, so that nobody is taught what they know. Each kind of thing is a ladder, from what
     nearly everyone knows to what fewer do, and the ladders take turns. Two misses end a ladder, so a beginner is through in a minute. Nothing
     is asked twice, and nothing has to be put right: a miss, “I don’t know” or a few seconds without an answer, and the next one comes. After
     three in a row with nothing heard and nothing pressed it stops and waits, since there may be nobody there.
       right and quick   you knew it. It counts as learned, and is asked again in a week or so
       right but slow    it comes back tomorrow, to get quicker
       anything else     it is taught when its turn comes
     A ladder climbed to the top without a slip says the rest of its kind is known as well, and lessons ask those a few at a time to be sure.
     ===================================================================== */
  const RX_QUIZ = [
    { key: "treble", w: 1.5, ids: "note:G4 note:E4 note:C5 note:F5 note:A4 note:D5", all: (id) => rxOnStaves(id) && POS_BY_ID[rxKey(id)].clef === "treble" },
    { key: "bass", w: 1.5, ids: "note:F3 note:C3 note:A3 note:G2 note:E3 note:B2", all: (id) => rxOnStaves(id) && POS_BY_ID[rxKey(id)].clef === "bass" },
    { key: "major", w: 1.1, ids: "chy:C chy:G chy:F chy:D chy:Bb chy:E", all: (id) => rxFacet(id) === "chy" && rxChordKind(rxKey(id)) === "" },
    { key: "minor", w: 1, after: ["major", 2], ids: "chy:Am chy:Em chy:Gm chy:Bm", all: (id) => rxFacet(id) === "chy" && rxChordKind(rxKey(id)) === "m" },
    // on the page as well: four of them played from the staff say that the rest can be read in the same way
    { key: "page", w: 0.9, after: ["treble", 3], ids: "chs:C chs:G chs:Am chs:D", all: (id) => rxFacet(id) === "chs" && /^m?$/.test(rxChordKind(rxKey(id))) },
    { key: "seventh", w: 0.8, after: ["major", 4], ids: "chy:G7 chy:C7 chy:E7", all: (id) => rxFacet(id) === "chy" && rxChordKind(rxKey(id)) === "7" },
    { key: "above", w: 0.8, after: ["treble", 5], ids: "note:A5 note:C6", all: (id) => id === "note:A5" || id === "note:B5" || id === "note:C6" },
    { key: "below", w: 0.8, after: ["bass", 5], ids: "note:E2 note:C2", all: (id) => id === "note:E2" || id === "note:D2" || id === "note:C2" },
    { key: "signs", w: 0.8, after: ["treble", 5], ids: "ks:G ks:F ks:D ks:Bb ks:Eb", all: (id) => rxFacet(id) === "ks" },
    // these take longer, so they come last and one miss is enough
    { key: "scale", late: true, once: true, ids: "sc:C sc:C|l sc:F" },
    { key: "beat", late: true, once: true, ids: "rh:1|q_q_h rh:6|8_8_q_h rh:7|qd_8_h rh:8|8_q_8_h" }
  ];
  const RX_QUIZ_SEC = { note: 7, chy: 9, chs: 9, ks: 10, sc: 9, rh: 16 };   // how long a question waits for an answer, or for the next note of one
  const rxQuizIds = (l) => l.ids.split(" ").map(x => x.replace(/_/g, " ")).filter(id => RX_GROUP_OF[id]);
  // the ladders as they stand for this record: what is on it already isn't asked, and counts as known if it has held overnight
  function rxQuizSet() {
    return RX_QUIZ.map((l, i) => { const ids = rxQuizIds(l); return { i, ids: ids.filter(id => !rxSt(id)), n: 0, miss: 0, slow: 0, hit: ids.filter(id => rxPeak(id) >= 2).length, all: ids.length }; });
  }
  // asked for once, before the first lesson that comes after there was such a thing, if there is enough it could tell
  function rxQuizDue() { return !rxM().check && rxQuizSet().reduce((a, l) => a + l.ids.length, 0) >= 8; }
  function rxStartQuiz() {
    activeMode = "daily"; customWeakPoolIds = null; duelState = null;
    syncVisibleSubbar();
    guidedStage = 7; guidedStageStep = 0; guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
    resetSprintMetrics(); rxResetLessonRuntime();
    rxMemReset(false, { tr: "quiz" });
    const s = rxMem.s; delete s.only; s.phase = "warm"; s.quiz = { ladders: rxQuizSet(), knew: [], slow: [], no: [], miss: [] };
    rxOpenStage("lesson");
    markGuidedActivity();
    rxMicOn();
    dealPrompt();
  }
  function rxQuizOpen(q, l) {
    const d = RX_QUIZ[l.i], need = d.after && q.ladders[RX_QUIZ.findIndex(x => x.key === d.after[0])];
    return l.n < l.ids.length && l.miss < (d.once ? 1 : 2) && (!need || need.hit >= d.after[1]);
  }
  function rxQuizPick(s) {
    const q = s.quiz, open = q.ladders.filter(l => rxQuizOpen(q, l)), early = open.filter(l => !RX_QUIZ[l.i].late), from = early.length ? early : open.slice(0, 1);
    if (!from.length) { rxRhythmBeat(false); return null; }
    // the one that has had the smallest share of the questions so far, and not the same ladder twice running while there is another
    const rest = from.length > 1 ? from.filter(l => l.i !== q.last) : from, l = rest.reduce((a, b) => b.n / RX_QUIZ[b.i].w < a.n / RX_QUIZ[a.i].w ? b : a);
    q.last = l.i; q.at = l.i;
    return { id: l.ids[l.n++], kind: "quiz" };
  }
  const rxQuizzing = () => { const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.quiz && rxMem.s.cur; return !!c && c.kind === "quiz" && !c.done; };
  function rxQuizMark(s, c, ok, fast, meet) {
    const q = s.quiz, l = q.ladders[q.at], m = rxM(); if (!c.clock) q.idle = 0;
    if (fast) { meet(2, RX_NEXT_DUE_H[2] + 24 * Math.floor(Math.random() * 4)); const st = m.items[c.id]; st.peak = 2; st.knew = 1; q.knew.push(c.id); l.hit++; }
    else if (ok) { meet(1, RX_NEXT_DUE_H[1]); q.slow.push(c.id); l.hit++; l.slow++; }
    else { (c.gaveUp ? q.no : q.miss).push(c.id); l.miss++; }
  }
  // a miss, or no answer: what it was is shown for a moment, and the next one comes
  function rxQuizNo(gaveUp, byClock) {
    if (!rxQuizzing() || advancingTimer) return;
    const s = rxMem.s, c = s.cur, now = performance.now(), f = rxFacet(c.id), say = f === "rh" || f === "sc" ? "" : rxAnswerText(c.id, currentCols, currentCols.length - 1, c.pick)[0];
    c.done = true; c.gaveUp = !!gaveUp; c.clock = !!byClock; rxMem.heard = gaveUp ? rxMem.heard : Date.now();
    s.n++; guidedStageStep++; s.undo = null;
    s.log.push({ id: c.id, kind: "quiz", phase: c.phase, ok: false, fast: false, rt: 0, sec: Math.min(90, (now - (s.askedAt || c.dealt || now)) / 1000) }); s.askedAt = now;
    rxQuizMark(s, c, false, false); saveState(); rxLessonKeep();
    rxAns = { kind: "reveal", all: true };
    setVerdict("show", say ? `That was ${say}` : "On to the next", null, "");
    renderVexFlowScore(); updateHudAndStrips();
    advancingTimer = setTimeout(() => { advancingTimer = null; rxMemNext(); }, say ? 1000 : 600);
  }
  /* The wait for an answer. It starts again with every right note, stands still while the page is hidden or a sound is playing, and drains the
     button that says you don't know, so it is plain that nothing has to be pressed. */
  let rxQuizTick = null;
  function rxQuizClock() {
    clearInterval(rxQuizTick); let left = null, was = "", t = performance.now(), full = 1;
    const mine = rxMem.s; let still = false;
    rxQuizTick = setInterval(() => {
      const now = performance.now(), dt = now - t; t = now;
      if (rxMem.s !== mine || !mine.quiz || rxPlaying !== "lesson" || mine.ending) { clearInterval(rxQuizTick); rxQuizDrain(0); return; }
      const c = mine.cur; if (!c || c.kind !== "quiz" || c.done) { rxQuizDrain(0); return; }
      const key = `${mine.n}|${activeColIdx}|${currentCols.reduce((a, q) => a + q.notes.filter(n => n.solved).length, 0)}`;
      if (key !== was) { was = key; still = false; full = left = (RX_QUIZ_SEC[rxFacet(c.id)] || 8) * 1000; }
      if (still || document.hidden || now < ignoreMicUntilTs) return;
      left -= Math.min(dt, 400); rxQuizDrain(1 - Math.max(0, left) / full);
      if (left > 0) return;
      if ((mine.quiz.idle = (mine.quiz.idle || 0) + 1) < 3) { rxQuizNo(true, true); return; }
      still = true; rxQuizDrain(0); setVerdict("neutral", "Still there?", null, "Play it, or press “I don’t know.”");
    }, 120);
  }
  function rxQuizDrain(f) { const b = rxEl("revealBtn"); if (b) { b.classList.toggle("is-wait", rxQuizzing()); b.style.setProperty("--gone", f.toFixed(3)); } }

  function rxQuizFinish(s) {
    const q = s.quiz, m = rxM(); s.ending = true; clearInterval(rxQuizTick); rxQuizDrain(0); rxUndoSync();
    const no = {}; q.no.forEach(id => { no[id] = 1; });
    // the kinds of which nothing at all was known
    const none = {}; q.ladders.forEach(l => { if (!l.hit && l.n) none[rxFamily(l.ids[0])] = 1; });
    m.check = { d: rxMemToday(), no, none, n: q.knew.length + q.slow.length + q.no.length + q.miss.length, got: q.knew.length + q.slow.length };
    // a ladder climbed to the top without a miss: the rest of its kind is asked, not taught
    q.ladders.forEach(l => { const d = RX_QUIZ[l.i]; if (d.all && l.hit >= l.all) rxMarkSure(Object.keys(RX_GROUP_OF).filter(d.all)); });
    // a rhythm played right says the ones before it on the ladder are known
    const beat = Math.max(0, ...q.knew.concat(q.slow).filter(rxIsRh).map(id => parseInt(rxKey(id), 10))); if (beat) rxMarkSure(RX_GROUPS.filter(g => g.track === "rhythm").flatMap(g => g.items).filter(id => { const k = parseInt(rxKey(id), 10); return k <= beat && k !== 11; }));
    saveState(); rxLessonDrop();
    const known = q.knew.length, some = Object.keys(m.items).filter(id => RX_GROUP_OF[id]).length > known + q.slow.length, sure = rxSureIds().length, plan = rxMakePlan(rxLessonOver()), lists = [];
    if (known) lists.push(["You know these", q.knew, "t3"]);
    if (q.slow.length) lists.push(["Right, but slowly", q.slow, "t1"]);
    const sub = !known && !q.slow.length ? some ? "Lessons go on from where you are." : "Then we start from the beginning." : `${known ? `Lessons won’t teach ${known === 1 ? "it" : "them"}.` : ""}${sure ? ` They’ll check ${sure === 1 ? "one more thing" : `${sure} more things`} you probably know, a few at a time.` : ""}${!known ? "They come back tomorrow, to get quicker." : ""}`.trim();
    showStageOverlay("", known ? some ? `You know ${known} more` : `You already know ${known}` : q.slow.length ? "A good start" : some ? "None of those yet" : "Everything is new", sub, () => { rxMem.s = null; rxStartLesson(); }, "Later", () => rxCloseStage(), [], rxPlanHtml(plan, "Your lesson") + rxTagLists(lists));
    document.getElementById("ovPrimaryBtn").textContent = `Start, ${plan.mins} minute${plan.mins === 1 ? "" : "s"}`;
    rxFinishLine(q.knew.concat(q.slow).slice(0, 14).map(id => ({ id, c: MU_K[rxShown(id)] })), true);
    rxMem.s = null;
  }
  function rxQuizSkip() { rxM().check = { d: rxMemToday(), no: {}, n: 0, skip: 1 }; saveState(); rxLessonDrop(); if (rxMem.s && rxMem.s.quiz) rxMem.s = null; rxRenderPage("today"); }
