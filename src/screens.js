  /* =====================================================================
     THE SCREENS (version 9)
     Today, Memorize, Stats and Settings are pages. The staff is one stage that the lesson and every practice page
     share; while it is up, nothing else is on the screen. The pictures on the pages are drawn by draw.js.
     ===================================================================== */
  // clefs, noteheads, flags and rests as engraved in Bravura (OFL), one staff space to ten units
  const RXG = {
    sharp: "M9.5-4.7C9.8-4.8 10-5.2 10-5.4L10-8.2C10-8.4 9.8-8.6 9.7-8.6C9.6-8.6 9.6-8.6 9.5-8.5C9.5-8.5 8.7-8.2 8.5-8.2C8.2-8.2 7.9-8.4 7.9-8.7L7.9-13.6C7.9-13.8 7.7-14 7.4-14C7-14 6.7-13.8 6.7-13.6L6.7-8.4C6.7-8 6.6-7.4 6.2-7.2C5.7-6.9 4.4-6.4 3.7-6.2C3.3-6.2 3.2-6.7 3.2-7L3.2-11.8C3.2-12 2.9-12.2 2.6-12.2C2.2-12.2 2-12 2-11.8L2-6.4C2-5.8 1.8-5.4 1.5-5.3C1.3-5.2 0.5-4.9 0.5-4.9C0.2-4.8 0-4.5 0-4.2L0-1.4C0-1.2 0.1-1 0.4-1L0.4-1.1C0.5-1.1 1.1-1.3 1.4-1.5L1.4-1.5C1.8-1.5 2-1.1 2-0.8L2 3.2C2 3.6 1.8 4 1.6 4.1C1.3 4.2 0.5 4.5 0.5 4.5C0.2 4.6 0 4.9 0 5.2L0 8C0 8.2 0.1 8.4 0.4 8.4L0.4 8.3C0.5 8.3 1 8.1 1.4 8C1.4 7.9 1.5 7.9 1.5 7.9C1.8 7.9 2 8.4 2 8.6L2 13.5C2 13.7 2.2 13.9 2.5 13.9C2.9 13.9 3.2 13.7 3.2 13.5L3.2 7.9C3.2 7.4 3.4 7.1 3.6 7L6 6C6 6 6.1 6 6.1 6L6.2 6C6.5 6 6.7 6.5 6.7 6.7L6.7 11.7C6.7 12 7 12.2 7.2 12.2C7.7 12.2 7.9 12 7.9 11.7L7.9 6C7.9 5.7 8.1 5.2 8.4 5.1C8.6 5 9.5 4.7 9.5 4.7C9.8 4.6 10 4.2 10 4L10 1.2C10 1 9.8 0.8 9.7 0.8C9.6 0.8 9.6 0.8 9.5 0.9L8.4 1.3C8.2 1.3 7.9 1 7.9 0.6L7.9-3.2C7.9-3.4 8.1-4.2 8.4-4.3ZM6.7 1.8C6.5 2.6 4.6 3.4 3.7 3.4C3.4 3.4 3.2 3.3 3.2 3.2C3.1 3 3.1 2.2 3.1 1.2C3.1-0 3.1-1.4 3.2-1.8C3.3-2.4 5.1-3.3 6.1-3.3C6.4-3.3 6.6-3.2 6.7-3C6.8-2.8 6.9-1.8 6.9-0.8C6.9 0.3 6.8 1.4 6.7 1.8Z",
    flat: "M0.5 6.8C0.6 7 0.7 7 0.8 7C1 7 1.1 6.9 1.1 6.9C2.3 6.2 3.2 5.2 4.2 4.5C7.8 2 9-0.4 9-2.3C9-4.6 7.3-6 5.4-6.1C4.8-6.1 3.8-5.8 3.2-5.4C3-5.2 2.6-4.9 2.4-4.9C2.3-4.9 2.2-4.9 2.2-4.9C1.9-5 1.7-5.3 1.7-5.6C1.8-6.5 2-16.1 2-16.9C2-17.3 1.6-17.6 1.2-17.6C0.7-17.6 0-17.2 0-16.4C0-16.4 0.2 6.4 0.5 6.8ZM1.9 3.2C1.9 3.2 1.8 0.8 1.8-0.8C1.8-1.4 1.8-1.9 1.8-2C2.1-2.8 3.7-4 4.6-4C5.8-4 6.3-2.7 6.3-1.7C6.3 0.5 4.4 2.6 2.7 3.7C2.6 3.8 2.4 3.8 2.3 3.8C2 3.8 1.9 3.4 1.9 3.2Z",
    gClef: "M15.6-17.2C15.5-17.7 15.6-17.7 15.8-18C20.3-22.2 23.7-27.4 23.7-33.8C23.7-37.4 22.7-41 21-43.5C20.4-44.4 19.3-45.5 18.9-45.5C18.3-45.5 17-44.5 16.2-43.5C13.1-40.1 12.1-35 12.1-30.6C12.1-28.3 12.4-25.5 12.7-23.8C12.8-23.4 12.8-23.3 12.3-22.8C6.3-17.9 0-12 0-3.6C0 3.6 4.9 10.5 15.1 10.5C16 10.5 17.1 10.4 18 10.2C18.4 10.1 18.5 10.1 18.6 10.6C19.1 13.4 19.7 17 19.7 18.9C19.7 25.1 15.6 25.8 13.1 25.8C10.9 25.8 9.8 25.1 9.8 24.6C9.8 24.3 10.2 24.2 11.1 23.9C12.4 23.5 13.9 22.4 13.9 20C13.9 17.7 12.4 15.8 9.9 15.8C7.1 15.8 5.5 18 5.5 20.5C5.5 23.2 7.1 27.3 13.4 27.3C16.1 27.3 21.5 26 21.5 19C21.5 16.6 20.8 12.7 20.3 10.1C20.2 9.6 20.3 9.7 20.9 9.4C25.1 7.7 27.8 4.2 27.8-0.5C27.8-5.8 23.9-10.5 17.8-10.5C16.8-10.5 16.8-10.5 16.6-11.2M19.5-39.1C20.9-39.1 22-38 22-35.7C22-31.1 18-27.4 14.8-24.5C14.5-24.2 14.3-24.3 14.2-24.9C14.1-25.9 14-27.3 14-28.7C14-35.1 17-39.1 19.5-39.1M15-10.9C15.1-10.1 15.1-10.1 14.3-9.9C10.7-8.6 8.3-5.4 8.3-1.8C8.3 1.9 10.3 4.5 13.1 5.5C13.5 5.6 13.9 5.8 14.2 5.8C14.5 5.8 14.7 5.6 14.7 5.3C14.7 5 14.4 4.9 14.1 4.8C12.4 4 11.1 2.2 11.1 0.3C11.1-2 12.7-3.8 15.3-4.5C15.9-4.7 16-4.6 16.1-4.2L18.2 8.2C18.3 8.6 18.2 8.6 17.6 8.8C16.9 8.9 16.1 9 15.3 9C8 9 3.3 4.9 3.3-0.8C3.3-3.3 3.7-6.6 7.2-10.5C9.7-13.2 11.6-14.8 13.5-16.3C13.9-16.7 14-16.6 14.1-16.2M17.8-4.3C17.7-4.8 17.8-4.9 18.3-4.8C21.7-4.5 24.4-1.7 24.4 1.9C24.4 4.5 22.8 6.6 20.5 7.8C20 8 20 8 19.9 7.5",
    fClef: "M10.5-10.9C3.2-10.9 0-5.6 0-1.6C0 1.7 1.7 4.5 5.1 4.5C7.7 4.5 9.5 2.7 9.5 0.2C9.5-2.5 7.5-4.1 5.5-4.1C4.4-4.1 4-3.9 3.5-3.9C2.9-3.9 2.8-4.2 2.8-4.6C2.8-6.2 5.3-9.3 9.5-9.3C13.9-9.3 15.8-5 15.8 1.5C15.8 13.1 10.1 19.6 0.4 25.1C0 25.3-0.2 25.5-0.2 25.8C-0.2 26.1 0 26.3 0.3 26.3C0.5 26.3 0.8 26.3 1 26.1C11.2 21.1 22 13.8 22 1.2C22-6 17.6-10.9 10.5-10.9M26.1-7.5C24.8-7.5 23.8-6.5 23.8-5.2C23.8-3.9 24.8-2.9 26.1-2.9C27.4-2.9 28.4-3.9 28.4-5.2C28.4-6.5 27.4-7.5 26.1-7.5M26.1 2.9C24.9 2.9 23.9 3.9 23.9 5.2C23.9 6.5 24.9 7.4 26.1 7.4C27.4 7.4 28.4 6.5 28.4 5.2C28.4 3.9 27.4 2.9 26.1 2.9",
    noteheadBlack: "M4 5.2C7.7 5.2 12.2 1.8 12.2-1.7C12.2-3.9 10.6-5.2 8.2-5.2C3.7-5.2 0-1.8 0 1.7C0 3.9 1.8 5.2 4 5.2",
    noteheadHalf: "M4 5.2C10.9 5.2 12.2-0.4 12.2-1.7C12.2-3.9 10.5-5.2 8.1-5.2C2-5.2 0-0.4 0 1.7C0 3.9 1.7 5.2 4 5.2M3.1 3.6C2.2 3.6 1.7 3.1 1.4 2.7C1.3 2.4 1.2 2.1 1.2 1.8C1.2-0.2 7.2-3.5 9.2-3.5C10-3.5 10.4-3.1 10.7-2.6C10.8-2.4 10.9-2.1 10.9-1.8C10.9 0 5.1 3.6 3.1 3.6",
    noteheadWhole: "M9-5.2C3.5-5.2 0-2.9 0-0.1C0 2.7 2.4 5.2 8.6 5.2C15.3 5.2 17.5 2.8 17.5-0.1C17.5-3 12.8-5.2 9-5.2M4.6-2.6C5.1-4.1 6.6-4.3 7.9-4.3C10.7-4.3 13-1.2 13 1.3C13 2.6 12.5 3.7 11.1 4.1C10.7 4.2 10.3 4.2 9.8 4.2C8.3 4.2 6.8 3.2 5.9 2.1C5.1 1.1 4.5-0.3 4.5-1.6C4.5-2 4.5-2.3 4.6-2.6",
    flag8thUp: "M9.9 32.8C9.9 32.8 10.9 28.8 10.9 25.6C10.9 20.4 8.8 15.5 6.2 11.4C4.1 8.1 2.3 4.5 1.7 0.5C1.5-0.1 1.2-0.4 0.8-0.4C0.3-0.4 0-0.3 0 0.3L0 10.2C2.7 10.7 6.7 16.3 8.2 19.8C8.8 21.2 9.2 23.6 9.2 26C9.2 27.9 8.9 29.9 8.2 31.7C8.1 32 8 32.2 8 32.3C8 33 8.5 33.4 8.7 33.6C9 33.7 9.7 33.5 9.9 32.8",
    flag16thUp: "M11.3 33C11.4 32.8 11.6 30.4 11.6 28.5L11.6 27.5C11.6 25.8 11.1 24.1 10.4 22.5C10.4 22.4 10.3 22.3 10.3 22.2C10.3 22.1 10.3 22 10.4 21.9C10.5 21.7 11.4 19.2 11.4 16.6C11.4 16.1 11.4 15.6 11.3 15.1C10.9 12.3 9.8 11.1 6.8 7.9C4.5 5.5 2.2 4.8 1.5 0.5C1.4 0 1-0.1 0.7-0.1C0.5-0.1 0 0 0 0.3L0 16.4L0.2 16.4C2.8 16.5 5.7 16.6 8.6 22.4C9.5 24.4 9.9 26.4 9.9 28.6C9.9 29.8 9.8 31 9.6 32.3C9.5 32.4 9.5 32.5 9.5 32.6C9.5 33.2 9.9 33.7 10.5 33.7C10.7 33.7 11 33.6 11.3 33M8.7 19C8 18 7.3 17.2 6.4 16.2C4.5 13.9 2.6 12.9 1.7 9.5C1.7 9.5 1.7 9.4 1.7 9.4C1.7 9.2 1.9 9 2.2 9L2.6 9C5.1 9 7.3 11.3 8.7 13.4C9.4 14.4 9.8 15.7 9.8 17C9.8 17.3 9.8 17.6 9.8 17.9C9.7 18.2 9.7 18.6 9.5 19C9.4 19.1 9.2 19.2 9 19.2C8.8 19.2 8.8 19.2 8.7 19",
    restQuarter: "M3.2 1.6C3.9 2.4 4.5 3.2 5 4.1C5.1 4.2 5.3 4.5 5.3 4.6C5.3 4.7 5.3 4.8 5.2 4.8C5.2 5 5 5 4.8 5C4.6 5 4.3 4.9 4.1 4.9C4.1 4.9 4 4.9 3.9 4.9L3.6 4.8C1.4 4.8 0 6.7 0 8.8C0 10.8 1.8 12.8 4.8 15.2C5.2 15.4 5.6 15.6 5.9 15.6C6.2 15.6 6.5 15.5 6.6 15.3C6.6 15.2 6.6 15.1 6.6 15C6.6 14.6 6.3 14.3 6 14C5.4 14 5 12.9 4.9 12.5C4.8 12.2 4.7 11.8 4.7 11.4C4.7 9.7 5.6 8.4 7.3 8.4C8.6 8.4 9.9 8.9 10.6 9.1L10.7 9.2C10.8 9.2 10.9 9.2 11 9.2C11.1 9.2 11.2 9.2 11.2 9C11.2 8.6 10.1 7.2 9.7 6.7C8.1 4.8 6.8 3.2 6.8 0.9C6.8 0.9 6.8 0.8 6.8 0.8L6.9 0.5C6.9 0.5 6.9 0.4 6.9 0.4C7-2 8.5-4 9.6-5.7C9.7-5.9 9.7-6.1 9.7-6.3C9.7-6.8 9.6-7.1 9.6-7.1C9.6-7.1 3.5-14.4 2.7-15.1C2.5-15.3 2.2-15.5 2-15.5C1.6-15.5 1.2-15.2 1.2-14.6C1.2-14.4 1.2-14.2 1.3-13.9C1.5-13.5 3.9-11.4 3.9-8.4C3.9-6.9 3.2-5.1 1.4-3.1C1-2.7 0.8-2.2 0.8-1.9C0.8-1.3 1.2-0.9 1.2-0.9",
    rest8th: "M5.6-4.4C5.6-6 4.3-7.2 2.8-7.2C1.2-7.2 0-6 0-4.4C0-3.6 0.5-2.8 1.1-2.3C1.8-1.9 2.6-1.6 3.4-1.6C3.9-1.6 4.5-1.7 5-1.9C5.6-2.1 5.9-2.2 6.5-2.5C6.6-2.6 6.6-2.6 6.7-2.6C6.9-2.6 6.9-2.4 6.9-2.2C6.9-2.1 6.9-1.9 6.9-1.7C6.7-1.1 3.7 7.1 3 9.9C3 10.4 3.9 10.4 4.2 10.4C4.6 10.4 5.2 10.3 5.6 10C5.8 9.9 9.8-4.6 9.8-4.6C10-5.4 10.2-6 10.3-6.2C10.3-6.7 9.8-6.9 9.7-6.9C9.7-6.9 9.5-6.9 9.3-6.8C9-6.5 6.9-4 5.6-4",
    restHalf: "M11.7-1L11.7-4.8C11.7-5.4 11.2-5.9 10.6-5.9L1.1-5.9C0.5-5.9 0-5.4 0-4.8L0-1C0-0.4 0.5 0.1 1.1 0.1L10.6 0.1C11.2 0.1 11.7-0.4 11.7-1"
  };
  function rxG(name, x, y, k, fill, extra) { return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})" fill="${fill}"${extra || ""} d="${RXG[name]}"/>`; }
  const RX_K = MU_K.map(muV);   // how well something is known: to come, learning, held overnight, held a week, memorized
  function rxEl(id) { return document.getElementById(id); }

  /* ---------- pages ---------- */
  function rxGo(view) {
    rxRhythmSync();   // the record may have been brought in from another device
    if (view !== "topic" || rxView !== "topic") rxPicked.clear();
    rxView = view;
    document.body.dataset.view = view;
    const tab = view === "topic" ? "practice" : view === "how" ? (rxHowFrom === "topic" ? "practice" : rxHowFrom) : view, back = view === "practice" && rxFromTopic ? rxFromTopic : 0; rxFromTopic = 0;
    document.querySelectorAll("#tabs [data-tab]").forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle("is-on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    document.querySelectorAll("#pages [data-page]").forEach(p => { p.hidden = p.dataset.page !== view; });
    // off the stage nothing that is heard counts; on Today, middle C starts the lesson if the microphone is still on
    overlayState = { onPrimary: () => { if (rxView === "today") rxGoOn(); else rxGo(rxView); }, onSecondary: null };
    rxRenderPage(view);
    window.scrollTo(0, back);
  }
  let rxHowFrom = "today", rxFromTopic = 0;   // where Memorize was scrolled to when a topic was opened, so coming back lands there
  function rxRenderPage(view) {
    if (view !== "topic") rxEl("pickBar").classList.add("hidden");
    if (view === "today") rxRenderToday();
    else if (view === "practice") rxRenderPractice();
    else if (view === "topic") rxRenderTopic();
    else if (view === "progress") rxRenderProgress();
    else if (view === "settings") rxRenderSettings();
    else if (view === "how") rxEl("howBox").innerHTML = rxLeafHtml();
    rxKeepGo();
  }
  function rxSheetOpen() { return ["optSheet", "landmarksGuideModal", "fullSheetModal"].some(id => !rxEl(id).classList.contains("hidden")); }
  function rxEscape() {
    for (const id of ["fullSheetModal", "landmarksGuideModal", "optSheet"]) if (!rxEl(id).classList.contains("hidden")) { rxEl(id).classList.add("hidden"); return; }
    if (rxTake) { rxCloseTake(); return; }
    if (rxPlaying) rxCloseStage();
  }
  let rxToastTimer = null;
  function rxToast(msg) {
    let t = rxEl("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("is-up");
    clearTimeout(rxToastTimer);
    rxToastTimer = setTimeout(() => t.classList.remove("is-up"), 4200);
  }

  /* ---------- the stage ---------- */
  function rxOpenStage(kind) {
    rxPlaying = kind;
    document.body.classList.add("is-playing");
    document.body.classList.toggle("is-lesson", kind === "lesson");
    document.body.classList.toggle("is-drill", kind === "drill");
    rxEl("stage").hidden = false;
    rxEl("stOptions").classList.toggle("hidden", kind !== "drill");
    rxEl("pulseBtn").classList.toggle("hidden", !(kind === "drill" && (activeMode === "scales" || activeMode === "pieces")));
    hideStageOverlay();
    rxMicSync();
    rxUndoSync();   // nothing has been heard yet, so nothing can have been misheard
  }
  function rxCloseStage() {
    rxRowShut(); rxCardEnd(true);
    if (rxTake) { rxTake.onClose = () => {}; rxRead = null; rxCloseTake(); }
    if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; }
    rxRhythmBeat(false);
    for (let k = 0; pulsePresetIdx !== 0 && k < 4; k++) cycleTempoPulse();
    if (duelState) duelState = null;
    rxEl("optSheet").classList.add("hidden");
    const only = rxPlaying === "lesson" && rxMem.s && rxMem.s.only, back = only || rxPlaying === "drill" || rxPlaying === "read" ? rxMem.from || "practice" : "today";
    if (only) rxOnlyLeave();
    rxMem.from = "";
    rxPlaying = ""; rxAns = null; ghostNote = null;
    document.body.classList.remove("is-playing", "is-lesson", "is-drill");
    rxEl("stage").hidden = true;
    rxEl("stageOverlay").classList.add("hidden");
    rxMicPark();
    rxGo(back);
    rxFitSoon();
  }
  const rxLessonOver = () => Array.isArray(state.guidedHistory) && state.guidedHistory.some(h => h && !h.only && h.date === rxMemToday());
  // the blue button: the day's lesson until it is over, and from then on music to read, for as long as you like
  function rxGoOn() { if (rxLessonNow().done && rxReadReady() && !rxQuizDue()) rxOpenRead(); else rxStartLesson(); }
  function rxStartLesson() {
    if (rxMem.s && rxMem.s.only) rxOnlyLeave();
    // once the day's lesson is over, whether or not the page has been closed since, this is extra practice
    if (rxMem.s && rxMem.s.quiz && rxMem.s.ending) rxMem.s = null;
    if (rxMem.s && rxMem.s.quiz) rxMem.s.quiz.idle = 0;
    if (!rxLessonNow().going && rxQuizDue()) { rxStartQuiz(); return; }
    if (rxMem.s ? rxLessonShut(rxMem.s) && rxMem.s.date === rxMemToday() : rxLessonOver()) { activeMode = "daily"; syncVisibleSubbar(); rxMemPractice(); rxMicOn(); return; }
    activeMode = "daily"; customWeakPoolIds = null; duelState = null;
    syncVisibleSubbar();
    if (!rxMem.s || rxMemStale()) {
      // a new day: the clock starts from nothing, whatever yesterday's page was left holding
      guidedStage = 7; guidedStageStep = 0;
      guidedStageDone = [false, false, false, false, false, false, false, false];
      guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
      resetSprintMetrics(); rxResetLessonRuntime();
      rxMemReset();
    }
    rxMem.s.shown = "";   // coming back to a lesson, the card says which step you are in
    rxOpenStage("lesson");
    markGuidedActivity();
    rxMicOn();
    dealPrompt();
  }
  function rxOpenDrill(mode, opts) {
    activeMode = mode; duelState = null;
    customWeakPoolIds = (opts && opts.only) || null;
    resetSprintMetrics();
    syncVisibleSubbar();
    rxOpenStage("drill");
    rxMicOn();
    if (mode === "scales") startScaleSession(); else dealPrompt();
  }

  /* ---------- the microphone ---------- */
  let rxParkTimer = null;
  function rxHearing() { return micActive || !!(midiAccess && midiAccess.inputs && midiAccess.inputs.size > 0); }
  function rxTapping() { return !!state.showTestStrip || !rxHearing(); }
  const rxBigKeys = () => !!state.showTestStrip || (rxMicNo && !rxHearing());   // the keys on the screen are the ones being played
  function rxMicOn() {
    clearTimeout(rxParkTimer);
    ensureAudioContext();
    if (!rxHearing() && !state.showTestStrip) { setVerdict("neutral", "Starting the microphone", null, ""); startMicrophoneStream(selectedMicDeviceId || null); }
  }
  // off the stage the microphone waits a minute and a half, so moving between pages doesn't ask for it again, then turns off
  function rxMicPark() { clearTimeout(rxParkTimer); rxParkTimer = setTimeout(() => { if (micActive && !rxPlaying) toggleMicrophone(); }, 90000); }
  function rxMicSync() {
    const b = rxEl("micBtn");
    b.classList.toggle("is-on", micActive);
    b.setAttribute("aria-label", micActive ? "Microphone on. Tap to turn it off." : "Turn on the microphone");
    rxPanel();
  }

  function rxBindScreens() {
    rxEl("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) rxGo(b.dataset.tab); });
    ["tdStart", "keepGo"].forEach(id => rxEl(id).addEventListener("click", () => rxGoOn()));
    rxEl("tdAlso").addEventListener("click", () => { const l = rxLessonNow(); if (l.quiz || (!l.going && rxQuizDue())) rxQuizSkip(); else if (l.done) rxStartLesson(); else rxOpenRead(); });
    [["tdHow", "how", "today"], ["howBtn", "how", "settings"], ["tdProg", "program", "today"], ["progBtn", "program", "practice"], ["songsBtn", "songs", "practice"]].forEach(([id, name, from]) => rxEl(id).addEventListener("click", () => rxOpenLeaf(name, from)));
    rxEl("quizBtn").addEventListener("click", () => { if (rxMem.s && !rxMem.s.quiz) { rxToast("Finish today’s lesson first."); return; } rxStartQuiz(); });
    rxEl("howBox").addEventListener("click", rxLeafTap);
    rxEl("memNext").addEventListener("click", e => { const b = e.target.closest("[data-next]"); if (b) rxNextDo(b.dataset.next); });
    rxEl("stTabs").addEventListener("click", e => { const b = e.target.closest("[data-st]"); if (b) { rxStTab = b.dataset.st; rxRenderStats(); } });
    rxEl("lookSelect").addEventListener("change", e => { try { if (e.target.value) localStorage.setItem("reflex_look", e.target.value); else localStorage.removeItem("reflex_look"); } catch (_) {} window.rxLook(); rxRenderSettings(); });
    rxEl("stClose").addEventListener("click", () => { if (rxTake && rxTake.line) rxCloseTake(); else rxCloseStage(); });   // the reading is over when you say so
    [["rdAgain", rxReadAgain], ["rdHear", rxReadHear], ["rdNext", rxReadPress]].forEach(([id, f]) => rxEl(id).addEventListener("click", f));
    rxEl("rdKeys").addEventListener("pointerdown", e => { const k = e.target.closest("[data-midi]"); if (!k) return; e.preventDefault(); handleDetectedPitch(Number(k.dataset.midi), "test"); });
    rxEl("stepCard").addEventListener("click", () => rxCardEnd());
    rxEl("micBtn").addEventListener("click", () => toggleMicrophone());
    rxEl("stOptions").addEventListener("click", () => { rxOptionStrips(); rxEl("optSheet").classList.remove("hidden"); });
    rxEl("optDone").addEventListener("click", () => rxEl("optSheet").classList.add("hidden"));
    rxEl("optSheet").addEventListener("pointerdown", e => { if (e.target === rxEl("optSheet")) rxEl("optSheet").classList.add("hidden"); });
    rxEl("weakBtn").addEventListener("click", () => rxPracticeLearning());
    rxEl("readBtn").addEventListener("click", () => rxOpenRead());
    // a button that has nothing to do at the moment says why, and does not come and go
    ["revealBtn", "hearBtn"].forEach(id => rxEl(id).addEventListener("click", (e) => {
      if (rxPlaying !== "lesson" || !rxEl(id).classList.contains("hidden")) return; e.stopImmediatePropagation(); const c = rxMem.s && rxMem.s.cur, k = c ? c.kind : "";
      rxToast(k === "warm" ? "Play middle C to begin." : id === "hearBtn" ? "This one isn’t played for you." : rxMemRhythm ? "Press Listen to hear how it goes." : "The answer is on the page.");
    }, true));
    rxEl("panelKeys").addEventListener("pointerdown", e => {
      const k = e.target.closest("[data-midi]"); if (!k || !rxTapping()) return;
      e.preventDefault();
      handleDetectedPitch(Number(k.dataset.midi), "test");
    });
    rxEl("tdWeek").addEventListener("pointerdown", e => { const k = e.target.closest("[data-day]"); if (k) rxDayTap(k); });
    rxEl("statsBox").addEventListener("click", e => { const k = e.target.closest("[data-track]"); if (k) rxOpenTopic(k.dataset.track); });
    rxBindMemorize();
    // a click leaves a button focused, and the space bar would then press it again instead of showing the answer
    rxEl("stage").addEventListener("click", e => { const b = e.target.closest("button"); if (b && e.detail > 0) b.blur(); });
    window.addEventListener("resize", () => { if (rxPlaying) { rxPanel(); if (rxTakeOn) rxTakeFit(); } else rxRenderPage(rxView); });
    // back after a while, it opens where the day's button is; a lesson from another day that was still on the screen is put away
    let gone = 0;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { gone = Date.now(); return; }
      if (rxPlaying === "lesson" && rxMem.s && rxMemStale()) rxCloseStage();
      else if (!rxPlaying && rxView !== "today" && gone && Date.now() - gone > 20 * 60000) rxGo("today");
      else if (!rxPlaying) rxRenderPage(rxView);
    });
  }

  /* ---------- the panel under the staff ---------- */
  function rxQuiet() {
    if (rxAns && rxAns.kind === "study") { const [a, b] = rxAnswerNow(); setVerdict("show", a, null, b); return; }
    const say = rxNextSay || rxIdleText(); rxNextSay = "";
    setVerdict("neutral", say, null, "");
  }
  const RX_WHITE = [0, 2, 4, 5, 7, 9, 11];
  function rxIsWhite(m) { return RX_WHITE.includes(((m % 12) + 12) % 12); }
  /* One keyboard from the first question to the last, so a key is always in the same place, as it is on the piano: the four octaves of the two
     staves, from the C below the bass to the C above the treble, and a fifth where there is room. A lesson that asks for notes further out has a few
     keys more, and has them from the start. */
  function rxKeySpan(midis) {
    const far = rxPlaying === "lesson" ? rxSteady().slice(3) : [], all = midis.concat(far), wide = (rxEl("panelKeys").clientWidth || 390) >= 1000;
    const lo = Math.min(36, ...all), hi = Math.max(wide ? 96 : 84, ...all); return [rxIsWhite(lo) ? lo : lo - 1, rxIsWhite(hi) ? hi : hi + 1];
  }
  // Where the keys are tapped with a finger they have to be large, so a phone shows two octaves of them, whole ones, moved to where the question is.
  function rxKeyRange(midis) {
    const wide = Math.max(2, Math.min(5, Math.floor((rxEl("panelKeys").clientWidth || 390) / 266)));
    const lo = Math.min(...midis), hi = Math.max(...midis);
    if (wide > 2) {
      let a = wide === 3 ? 48 : 36;
      while (lo < a && a > 24) a -= 12;
      while (hi > a + 12 * wide) a += 12;
      if (lo >= a) return [a, a + 12 * wide];
    }
    let a = Math.floor(lo / 12) * 12, b = Math.ceil(hi / 12) * 12;
    if (b - a <= 12) {
      const mid = (lo + hi) / 2;
      a = [a - 12, a].sort((x, y) => Math.abs(x + 12 - mid) - Math.abs(y + 12 - mid))[0];
      b = a + 24;
    }
    if (b - a > 24 && hi - lo <= 24) { a = rxIsWhite(lo) ? lo : lo - 1; b = rxIsWhite(hi) ? hi : hi + 1; while (b - a < 24) b++; if (!rxIsWhite(b)) b++; return [a, b]; }
    a = Math.max(24, a); b = Math.min(96, Math.max(b, a + 24));
    return [a, b];
  }
  const rxKeyShape = muKeyShape;   // a key's outline, square at the back and rounded at the front
  /* The keyboard fills its box to the edges, in screen pixels, so it is sharp at any size. It is built once for a size and
     a range; after that only the keys that change are touched, so a key really goes down and comes back up. */
  function rxKeysSvg([lo, hi], W, H, tap) {
    let n = 0; for (let m = lo; m <= hi; m++) if (rxIsWhite(m)) n++;
    const foot = muFoot() * 0.85, ww = W / n, gap = ww < 30 ? 1.7 : 2.4, r = Math.min(11, ww * 0.25), lip = 5, bw = ww * (ww < 30 ? 0.62 : 0.58), bh = (H - foot) * 0.6, br = Math.min(7, bw * 0.26);
    const size = Math.max(12.5, Math.min(17, ww * 0.5)), fr = Math.max(8.6, Math.min(14, ww * 0.37)), bs = Math.max(11.5, Math.min(14, bw * 0.62)), bfr = Math.max(8, Math.min(11.5, bw * 0.47));
    // when answers are tapped each key is a button with a name, for VoiceOver and anything else that presses by name
    const as = (m) => tap ? ` role="button" aria-label="${m === 60 ? "middle C" : rxNice(formatMidiNoteName(m, false))}"` : "";
    // on narrow keys a letter stands on a round tag of its own, as wide as two of them
    const thin = ww < 22, tag = (m, at, w, y, s, r, more) => `<g transform="translate(${at.toFixed(2)} 0)"><g class="tag" data-for="${m}" data-x="${(w / 2).toFixed(2)}" data-y="${y.toFixed(1)}" data-s="${s.toFixed(1)}" data-r="${r.toFixed(1)}"${more || ""}></g></g>`;
    let x = 0, whites = "", blacks = "", tags = "";
    for (let m = lo; m <= hi; m++) {
      if (rxIsWhite(m)) {
        const w = ww - gap;
        whites += `<g class="w" data-midi="${m}"${as(m)} transform="translate(${(x + gap / 2).toFixed(2)} 0)"><path class="edge" d="${rxKeyShape(0, w, H, r)}"/><path class="face" d="${rxKeyShape(0, w, H - lip, r)}" style="--dn:${((H - lip * 0.3) / (H - lip)).toFixed(4)}"/>`
          + (m === 60 ? `<circle class="mid" cx="${(w / 2).toFixed(1)}" cy="${(H - lip - 13 - foot).toFixed(1)}" r="${thin ? 2.6 : 3}"/>` : "") + "</g>";
        tags += thin ? tag(m, x + gap / 2, w, H - lip - 16 - foot, 15.5, 12, ` data-thin="1"`) : tag(m, x + gap / 2, w, H - lip - size * 0.72 - foot, size, fr);
        x += ww;
      } else {
        blacks += `<g class="b" data-midi="${m}"${as(m)} transform="translate(${(x - bw / 2).toFixed(2)} 0)"><path class="cast" d="${rxKeyShape(-1.4, bw + 2.8, bh + 3.5, br + 1)}"/><path class="edge" d="${rxKeyShape(0, bw, bh, br)}"/><path class="face" d="${rxKeyShape(bw * 0.16, bw * 0.68, bh - Math.max(7, bh * 0.07), br * 0.62)}" style="--dn:1.03"/>`
          + "</g>";
        tags += thin ? tag(m, x - bw / 2, bw, bh - 14, 13.5, 11.5, ` data-thin="2"`) : tag(m, x - bw / 2, bw, bh - Math.max(7, bh * 0.075) - bs * 0.62, bs, bfr, ` data-w="${(bw - 1.5).toFixed(1)}"`);
      }
    }
    return `<svg class="kb${tap ? " is-tap" : ""}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="${tap ? "group" : "img"}">${whites}${blacks}${tags}</svg>`;
  }
  // the letter on its tag with the finger over it; set side by side, the letter alone, and on a black key its sharp or flat under it
  function rxThinTag(mk, x, y, size, r, black, close) {
    const n = mk.name || "", two = n.length > 1;
    if (close) return black ? [...n].map((c, i) => `<text class="nm" x="${x}" y="${(y - 1 + i * 9.5).toFixed(1)}" font-size="10.5">${c}</text>`).join("") + (mk.fg ? `<text class="fg" x="${x}" y="${(y - 14).toFixed(1)}" font-size="10.5">${mk.fg}</text>` : "")
      : `<text class="nm" x="${x}" y="${(y + 9).toFixed(1)}" font-size="12.5">${n}</text>` + (mk.fg ? `<text class="fg" x="${x}" y="${(y - 6).toFixed(1)}" font-size="11">${mk.fg}</text>` : "");
    return `<circle class="bd" cx="${x}" cy="${y}" r="${r}"/>` + (n ? `<text class="nm" x="${x}" y="${(y + size * 0.355).toFixed(1)}" font-size="${two ? size * 0.92 : size}">${n}</text>` : "")
      + (mk.fg ? `<text class="fg" x="${x}" y="${(y - r - 3.5).toFixed(1)}" font-size="${black ? 11.5 : 13}">${mk.fg}</text>` : "");
  }
  function rxKeysDraw(box, range, marks, tap) {
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    const sig = [range, W, H, tap].join("|");
    if (box.dataset.sig !== sig || !box.firstElementChild || !box.firstElementChild.classList.contains("kb")) { box.innerHTML = rxKeysSvg(range, W, H, tap); box.dataset.sig = sig; }
    const svg = box.firstElementChild;
    svg.setAttribute("aria-label", marks.size ? `Keys: ${[...marks].filter(([m]) => m >= range[0] && m <= range[1]).map(([, k]) => k.name).join(", ")}` : "Piano keys");
    // names side by side, as in a scale, have no room for tags and are set small
    const ww = W / Math.max(1, svg.querySelectorAll(".w").length), lit = [...marks.keys()].filter(m => m >= range[0] && m <= range[1]).sort((a, b) => a - b), close = lit.some((m, i) => lit.slice(i + 1).some(n => rxIsWhite(n) === rxIsWhite(m) && (n - m) * ww * 7 / 12 < 23));
    svg.querySelectorAll("[data-midi]").forEach(k => {
      const mk = marks.get(Number(k.dataset.midi)), is = mk ? [mk.tone, mk.name || "", mk.fg || "", close ? 1 : ""].join("|") : "";
      if ((k.dataset.is || "") === is) return;
      k.dataset.is = is; k.dataset.tone = mk ? mk.tone : "";
      k.classList.toggle("is-down", !!mk && mk.tone !== "pale" && mk.tone !== "soon");
      const t = svg.querySelector(`.tag[data-for="${k.dataset.midi}"]`), d = t.dataset, x = d.x, y = Number(d.y), size = Number(d.s), r = Number(d.r);
      d.tone = k.dataset.tone; t.classList.toggle("is-down", !!d.w === false && k.classList.contains("is-down") && k.classList.contains("w"));
      if (!mk) { t.innerHTML = ""; return; }
      if (d.thin) { t.innerHTML = rxThinTag(mk, Number(x), y, size, r, d.thin === "2", close); return; }
      const fit = d.w && mk.name && mk.name.length > 1 ? ` textLength="${Math.min(Number(d.w), size * 1.12).toFixed(1)}" lengthAdjust="spacingAndGlyphs"` : "", cy = y - size * 0.92 - r;
      t.innerHTML = (mk.name ? `<text class="nm" x="${x}" y="${y}" font-size="${size}"${fit}>${mk.name}</text>` : "")
        + (mk.fg ? `<circle class="fd" cx="${x}" cy="${cy.toFixed(1)}" r="${r}"/><text class="fn" x="${x}" y="${(cy + r * 0.5).toFixed(1)}" font-size="${(r * 1.42).toFixed(1)}">${mk.fg}</text>` : "");
    });
  }
  // which keys to light: blue for the answer, green once played, red for a wrong one, pale for the rest of a new shape
  // the wrong key, or keys, just played (a chord played in another octave is shown where the chord is written)
  function rxHeardKeys() {
    if (!rxAns || rxAns.heard == null) return [];
    if (!Array.isArray(rxAns.heard)) return [rxAns.heard];
    const col = currentCols[activeColIdx], lo = col.notes[0].midi - 3;
    return rxAns.heard.map(m => col.rxAnyOctave ? lo + ((((m - lo) % 12) + 12) % 12) : m);
  }
  function rxKeyMarks() {
    const marks = new Map(), col = currentCols[activeColIdx];
    if (!col || rxCard) return marks;   // under the card at the start of a step the keys are at rest
    if (rxPlaying === "lesson" && rxMemRhythm) { const c = rxMem.s && rxMem.s.cur; marks.set(67, { tone: c && c.kind === "study" && !c.done ? "new" : "blue", name: "G", fg: null }); return marks; }   // a rhythm is played on one key, and it stays lit
    const lit = (n, tone) => marks.set(n.midi, { tone, name: rxNoteName(n), fg: n.fg || n.finger || null });
    // a line that is over: the keys rest if all of it was right, and otherwise show how the place that was missed goes. New notes stay lit together
    const over = rxLineOver();
    if (over) {
      if (over.miss >= 0) currentCols[over.miss].notes.forEach(n => lit(n, "blue"));
      else if (over.study) (col.notes.length > 1 ? [col] : currentCols).forEach(c => c.notes.forEach(n => lit(n, "ok")));
      return marks;
    }
    const given = currentCols.find(c => c.rxGiven);
    if (given) given.notes.forEach(n => lit(n, "pale"));
    const study = !!rxAns && (rxAns.kind === "study" || rxTrying());   // something new is purple; an answer shown is blue
    if (study && currentCols.length > 1 && !(rxShowing() && currentCols[0].notes.length > 1)) currentCols.forEach((c, i) => { if (i !== activeColIdx && !c.rxGiven) c.notes.forEach(n => lit(n, n.solved ? "done" : "soon")); });
    if (rxAns && rxAns.kind !== "warm") {
      if (rxAns.all && rxAns.kind === "reveal") currentCols.slice(activeColIdx + 1).forEach(c => c.notes.forEach(n => lit(n, "pale")));
      col.notes.forEach(n => lit(n, n.solved ? "ok" : study ? "new" : "blue"));
      if (!col.notes.every(n => n.solved)) rxHeardKeys().forEach(m => { if (!col.notes.some(n => n.midi === m)) marks.set(m, { tone: "no", name: (Array.isArray(rxAns.heard) && rxHeardNames[((m % 12) + 12) % 12]) || formatMidiNoteName(m, rxFlatsHere()).replace(/-?\d+$/, "").replace("#", "♯").replace("b", "♭") }); });
    } else if (col.notes.length > 1 && !(rxPlaying === "lesson" && currentCols.length > 1 && col.notes.every(n => n.solved))) col.notes.filter(n => n.solved).forEach(n => lit(n, "ok"));   // the part of a chord heard so far. In a row the page itself turns green, and the keys stay at rest instead of flashing after every chord
    return marks;
  }
  function rxPanel() {
    const box = rxEl("panelKeys"); if (!box || !rxPlaying) return;
    document.body.classList.toggle("is-tapping", rxBigKeys()); rxToolSync();
    if (!currentCols.length) { box.innerHTML = ""; box.dataset.sig = ""; return; }
    const c = rxPlaying === "lesson" && rxMemRhythm && rxMem.s && rxMem.s.cur;
    document.body.classList.toggle("is-beat", !!c && !c.done); if (c && !c.done) rxBeatRow();
    if (c && rxBigKeys()) {
      if (box.dataset.kind !== "tap" || !box.firstElementChild) { box.dataset.sig = ""; box.classList.add("is-rhythm"); box.innerHTML = `<button type="button" class="tap-pad" data-midi="67"><span>Tap the rhythm here</span></button>`; }
      box.dataset.kind = "tap"; return;
    }
    box.dataset.kind = ""; box.classList.remove("is-rhythm");
    let midis = currentCols.flatMap(c => c.isLookaheadCol || (c.rxRest && !c.rxGiven) ? [] : c.notes.map(n => n.midi)); if (!midis.length) midis = [60];
    if (!rxBigKeys()) { rxKeysDraw(box, rxKeySpan(midis), rxKeyMarks(), rxTapping()); return; }
    midis.push(...rxHeardKeys().filter(m => Math.abs(m - midis[0]) <= 24));
    if (Math.max(...midis) - Math.min(...midis) > 43) midis = (currentCols[activeColIdx] || currentCols[0]).notes.map(n => n.midi);
    rxKeysDraw(box, rxKeyRange(midis), rxKeyMarks(), true);
  }
  function rxToolSync() {
    const s = rxMem.s, c = rxPlaying === "lesson" && s && s.cur, k = c ? c.kind : "";
    rxEl("revealBtn").classList.toggle("hidden", k === "warm" || k === "study" || !!(c && rxMemRhythm && k !== "quiz"));
    rxEl("hearBtn").classList.toggle("hidden", k === "warm" || k === "quiz");
    // the big microphone button is for the first question only; after that the small one at the top does
    rxEl("mainMicCta").classList.toggle("hidden", rxHearing() || !!state.showTestStrip || sprintTotalCount > 0);
    rxEl("revealBtn").lastElementChild.textContent = k === "quiz" ? "I don’t know" : rxAns && (rxAns.kind === "reveal" || rxAns.kind === "miss") && currentCols.length > 2 ? "Show all" : "Show me";
  }

  /* ---------- a chord asked for by name ---------- */
  function rxAskedByName() { const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur; return !!c && c.kind !== "study" && /^(chy|inv):/.test(c.id); }
  function rxAskHtml() {
    if (!rxAskedByName()) return ""; const c = rxMem.s.cur, f = rxFacet(c.id);
    return `<b class="${c.kind === "try" ? "is-new" : ""}">${rxSymHtml(f === "inv" ? rxShortLabel(c.id) : (RX_CHORD[rxKey(c.id)] || {}).symbol || rxKey(c.id))}</b>`;
  }
  // the name takes the room there is between the words at the top and the staff. foot: from the top of the stage to the line it stands on
  function rxAskPlace(el, stage, foot) {
    const st = rxEl("stage").getBoundingClientRect(), box = stage.getBoundingClientRect(), cue = rxEl("scaleRuleHeader"), low = box.top + foot, under = (x) => x.getBoundingClientRect().bottom + 7;
    let over = under(cue.textContent ? cue : rxEl("hudContextBadge")); if (cue.textContent && low - over < 30) { cue.classList.add("hidden"); over = under(rxEl("hudContextBadge")); }   // on a very short screen the name comes first
    const H = low - over, t = el.textContent, long = t.replace(/[♯♭7]/g, "").length + (t.match(/[♯♭7]/g) || []).length * 0.5;
    Object.assign(el.style, { left: `${box.left - st.left}px`, width: `${box.width}px`, top: `${over - st.top}px`, height: `${H}px` });
    el.style.setProperty("--ask", `${Math.round(Math.max(30, Math.min(104, H / 0.74, box.width * 0.84 / Math.max(1, long * 0.62))))}px`);
  }
  // a chord's name set as a lead sheet sets it: the letter large, its sharp or flat and any 7 raised, the m, maj or dim small beside it
  function rxSymHtml(name) {
    return String(name).split("/").map(p => { const m = p.match(/^([A-G])([♯♭]?)(maj|dim|m)?(.*)$/); return m ? `${m[1]}${m[2] ? `<sup class="ac">${m[2]}</sup>` : ""}${m[3] ? `<sub${m[3] === "m" ? "" : ' class="w"'}>${m[3]}</sub>` : ""}${m[4] ? `<sup>${rxEsc(m[4])}</sup>` : ""}` : rxEsc(p); }).join("<i>/</i>");
  }

  /* ---------- the card at the start of a step ----------
     It lies over the page between the bar at the top and the keys, stays for as long as it takes to read, and goes by itself. A tap on it, or a
     key from a cable, goes straight on. Nothing is listened to while it is up. */
  let rxCard = null;
  function rxStepCard(s, pk) {
    if (!s || s.only || s.quiz || !s.plan || !s.part || s.ending || pk.kind === "warm" || (s.exam && s.phase === "exam") || s.shown === s.part) return 0;
    s.shown = s.part; return rxCardShow(rxStepSay(s, s.part));
  }
  function rxCardShow(x) {
    const el = rxEl("stepCard"), st = rxEl("stage").getBoundingClientRect(), top = document.querySelector("#stage .st-top").getBoundingClientRect().bottom, foot = rxEl("felt").getBoundingClientRect().top, ms = rxStepMs(x);
    rxCardEnd(true);
    el.innerHTML = `<span class="step-n">Step ${x.at} of ${x.of}</span><b>${rxEsc(x.name)}</b>${x.what ? `<span class="step-w">${rxEsc(x.what)}</span>` : ""}<span class="step-y">${rxEsc(x.say)}</span>`;
    el.style.top = `${Math.round(top - st.top)}px`; el.style.height = `${Math.round(foot - top)}px`; el.hidden = false; el.classList.remove("is-out");
    rxCard = { then: [], timer: setTimeout(() => rxCardEnd(), ms) }; return ms;
  }
  // when it has gone; at once if there is none
  function rxAfterCard(fn) { if (rxCard) rxCard.then.push(fn); else fn(); }
  function rxCardEnd(drop) {
    const c = rxCard, el = rxEl("stepCard"); if (!c) return; rxCard = null; clearTimeout(c.timer);
    if (drop) { el.hidden = true; return; }
    el.classList.add("is-out"); setTimeout(() => { if (!rxCard) el.hidden = true; }, 180);
    ignoreMicUntilTs = performance.now() + 350; if (rxMem.s && rxMem.s.cur && !rxMem.s.cur.done) rxMem.s.cur.t0 = ignoreMicUntilTs;
    if (rxPlaying === "lesson") rxPanel();
    c.then.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }

  /* ---------- how far through ---------- */
  // the name of the part you are in and where you are in it, over a bar with a stretch for each part
  function rxLessonBar() {
    const el = rxEl("stProg"), s = rxMem.s; if (!el || !s) return;
    let parts = [1], done = [0];
    if (s.only) done = [rxOnlyDone(s)];
    else if (s.quiz) {   // asked, out of asked and still to ask. A ladder that opens later adds to what is left, but the bar never goes back
      const L = s.quiz.ladders, now = s.cur && s.cur.kind === "quiz" && !s.cur.done ? 1 : 0, had = L.reduce((a, l) => a + l.n, 0) - now, left = L.reduce((a, l) => a + (rxQuizOpen(s.quiz, l) ? l.ids.length - l.n : 0), 0) + now;
      done = [s.ending ? 1 : Math.max(s.barAt || 0, had / Math.max(1, had + left))]; s.barAt = done[0];
    }
    else if (s.plan) {
      const f = rxDayDone(s), live = ["exam", "back", "fresh", "spot", "songs", "rhythm", "read"].filter(k => s.plan.sec[k] > 0);
      parts = live.map(k => Math.max(0.08, s.plan.sec[k] / Math.max(1, s.plan.total))); done = live.map(k => rxLessonShut(s) && s.runDone ? 1 : f[k]);
    }
    const [name, count] = rxPlaying === "lesson" ? rxPartNow(s) : ["", ""], sig = parts.map(p => p.toFixed(2)).join();
    if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.innerHTML = `<p></p><div aria-hidden="true">${parts.map(p => `<span style="flex:${p.toFixed(3)}"><i></i></span>`).join("")}</div>`; }
    const say = name ? `<b>${rxEsc(name)}</b> ${count}` : ""; if (el.firstElementChild.innerHTML !== say) el.firstElementChild.innerHTML = say;
    el.classList.toggle("is-new", s.part === "fresh");
    Array.from(el.lastElementChild.children).forEach((sp, i) => { sp.firstElementChild.style.width = `${Math.round(100 * Math.max(0, Math.min(1, done[i])))}%`; });
  }

  /* ---------- rhythm ---------- */
  function rxBeatsShown() { return rxCompound ? 6 : rxAccentEvery(); }
  /* The beats of the bar are counted where the words are, a number to a beat, and light up as they sound. Under them it says whose turn it is. */
  function rxBeatRow() {
    const el = rxEl("beatRow"), n = rxBeatsShown(); if (el.childElementCount !== n) el.innerHTML = Array.from({ length: n }, (_, i) => `<i>${i + 1}</i>`).join("");
    rxBeatSay();
  }
  function rxBeatSay() {
    const c = rxMem.s && rxMem.s.cur, el = rxEl("sayMore"); if (!c || c.done || !rxMemRhythm || rxPlaying !== "lesson") return;
    const say = activeColIdx > 0 ? "" : pulseCountInLeft > 0 || !lastPulseTickTs ? "Counting in" : rxSound.busy > performance.now() ? "Listen" : c.kind === "study" ? "Your turn. Start on any 1." : "Start on any 1."; if (el.textContent !== say) el.textContent = say;
  }
  // called on every click of the beat
  function rxBeatShow(k, countIn) {
    const l = rxEl("beatRow").children, n = l.length; if (!n || !document.body.classList.contains("is-beat")) return;
    for (let i = 0; i < n; i++) l[i].className = i === ((k % n) + n) % n ? countIn ? "is-in" : "is-on" : "";
    rxBeatSay();
  }
  /* Where each note fell against where it belonged, written under the note itself: right on the beat it turns green, and otherwise it says which way
     it was off. */
  function rxRhythmMark(pattern, times, ok) {
    currentCols.forEach(c => { c.rxCount = ""; c.rxMiss = false; }); let first = null; if (ok || !times || times.length < 2) return "";
    const beats = [], cols = []; let at = 0;
    pattern.forEach((d, i) => { if (!/r$/.test(d)) { beats.push(at); cols.push(i); } at += RX_BEATS[d] || 1; }); beats.push(at); cols.push(pattern.length);
    const n = Math.min(beats.length, times.length), bpm = PULSE_PRESETS[pulsePresetIdx].bpm, click = bpm > 0 ? 60000 / bpm : 0, own = (times[n - 1] - times[0]) / Math.max(0.5, beats[n - 1]), beat = click && Math.abs(own - click) / click <= 0.16 ? click : own;
    for (let i = 1; i < n; i++) { const off = (times[i] - times[0]) / beat - beats[i]; if (Math.abs(off) > 0.2) { currentCols[cols[i]].rxMiss = true; currentCols[cols[i]].rxCount = off > 0 ? "late" : "early"; first = first || [i, off]; } }
    const by = first && Math.abs(first[1]); return first ? `${first[0] === n - 1 && n === beats.length ? "The last note" : `Note ${first[0] + 1}`} came ${by >= 0.75 ? "about a beat" : by >= 0.38 ? "half a beat" : "a little"} ${first[1] > 0 ? "late" : "early"}.` : "";
  }
  function rxRhythmGlyphs(pattern) {
    const k = 0.62; let x = 2, s = "";
    pattern.split(" ").forEach(d => {
      const rest = /r$/.test(d), base = d.replace(/r$/, "");
      if (rest) { s += rxG(base === "h" ? "restHalf" : base === "8" ? "rest8th" : "restQuarter", x, 14, k, "currentColor"); x += 13; return; }
      const open = base === "w" || base[0] === "h";
      s += rxG(base === "w" ? "noteheadWhole" : open ? "noteheadHalf" : "noteheadBlack", x, 20, k, "currentColor");
      if (base !== "w") {
        s += `<rect x="${x + 6.6}" y="2" width="1.1" height="17" fill="currentColor"/>`;
        if (base === "8" || base === "3") s += rxG("flag8thUp", x + 6.8, 2, k * 0.8, "currentColor");
        if (base === "16") s += rxG("flag16thUp", x + 6.8, 2, k * 0.8, "currentColor");
      }
      if (/d$/.test(base)) s += `<circle cx="${x + 11.5}" cy="18.4" r="1.3" fill="currentColor"/>`;
      if (base === "3") s += `<text x="${x + 4}" y="31" font-size="8" font-weight="600" text-anchor="middle" fill="currentColor">3</text>`;
      x += base === "w" ? 17 : /d$/.test(base) ? 19 : base === "8" || base === "16" || base === "3" ? 16 : 14;
    });
    return `<svg class="r-note" width="${Math.round(x + 2)}" height="${/(^| )3/.test(pattern) ? 32 : 26}" viewBox="0 0 ${Math.round(x + 2)} ${/(^| )3/.test(pattern) ? 32 : 26}" aria-hidden="true">${s}</svg>`;
  }
  function rxTag(id, cls) {
    const rh = rxFacet(id) === "rh";
    return `<span class="tag ${cls}" title="${rxEsc(rxLabel(id))}">${rh ? rxRhythmGlyphs(rxKey(id).split("|")[1]) : rxEsc(rxShortLabel(id))}</span>`;
  }
  // a chord known both ways, or missed both ways, is one thing in a list
  function rxOnce(ids) { const has = new Set(ids); return ids.filter(id => !(/^(chs|ivs):/.test(id) && has.has(rxTwin(id)))); }
  function rxTagLists(lists) {
    if (!lists.length) return "";
    lists = lists.map(([label, ids, cls]) => [label, rxOnce(ids), cls]);
    return `<div class="lists">${lists.map(([label, ids, cls]) => `<div><h3>${rxEsc(label)}</h3><div class="tags">${ids.slice(0, 24).map(id => rxTag(id, cls)).join("")}${ids.length > 24 ? `<span class="tag t0">and ${ids.length - 24} more</span>` : ""}</div></div>`).join("")}</div>`;
  }

  /* ---------- Today ---------- */
  // a lesson begun before midnight is finished as the same lesson
  // over: its questions are done, and there is nothing left to read in it
  const rxLessonShut = (s) => !!s.ending && !(s.reading && !s.reading.over);
  function rxMemStale() { const s = rxMem.s; return !s || (s.date !== rxMemToday() && rxLessonShut(s)) || rxLessonOld(s); }
  const rxPlanToday = () => rxMakePlan(false);
  /* A white key to a topic. Each fills from its front edge: green for what is memorized, blue for what is on the way. */
  const RX_KEY_NAME = { notes: "Notes", rhythm: "Rhythm", chords: "Chords", scales: "Scales", accidentals: "♯ and ♭", intervals: "Intervals", keys: "Keys" };
  function rxTopicKeys(W, H) {
    const n = RX_TRACKS.length, ww = W / n, w = ww - 2.4, h = H - 5, r = Math.min(14, ww * 0.2), size = Math.max(10.6, Math.min(17, ww * 0.236)), under = Math.round(size * 1.95);
    const keys = RX_TRACKS.map((tr, i) => {
      const ids = rxTrackItems(tr), mem = ids.filter(id => rxStage(id) === 4).length, met = ids.filter(id => rxStage(id)).length, x = i * ww + 1.2, hm = mem / ids.length * h, hl = met / ids.length * h;
      return `<g data-track="${tr}" class="tk"><title>${RX_TRACK_NAME[tr]}: ${mem} of ${ids.length} memorized, ${met} learned</title><clipPath id="tk${i}"><path d="${muKeyShape(x, w, h, r)}"/></clipPath><path d="${muKeyShape(x, w, h, r)}" fill="${muV("wkey")}"/><g clip-path="url(#tk${i})"><rect x="${muN(x)}" y="${muN(h - hl)}" width="${muN(w)}" height="${muN(hl)}" fill="${muV("way")}"/><rect x="${muN(x)}" y="${muN(h - hm)}" width="${muN(w)}" height="${muN(hm)}" fill="${muV("ok-b")}"/></g><rect x="${muN(x)}" y="${H}" width="${muN(w)}" height="${under}" fill="transparent"/>${muText(x + w / 2, H + size * 1.3, RX_KEY_NAME[tr], size, { w: 600 })}</g>`;
    }).join("");
    return muSvg(W, H + under, `<rect width="${W}" height="${H}" fill="${muV("wedge")}"/>${keys}<g pointer-events="none">${muBlacks(0, ww, H, 0.47, n)}</g>`, ` role="img" aria-label="${RX_TRACKS.map(tr => `${RX_TRACK_NAME[tr]}: ${rxTrackItems(tr).filter(id => rxStage(id) === 4).length} of ${rxTrackItems(tr).length} memorized`).join(". ")}"`);
  }
  /* A page of music, the way it is printed: as many bars to a line as fit, spaced by how much is in them, eighth notes
     joined by beams, the time signature once at the start and a bar number at the head of each line.
     A line for one hand has only that hand's staff. Chords are named over the bar where the piece names them.
     opt: size on a phone, staff "t" or "b" for one hand, now (the bar you are on), onBar(i) when one is tapped, color(k, column) for the marks after a take.
     fit: a line to be read. It is set in two rows on a phone, more if they are full, and in one where there is room, in the size fit.most unless it holds
     more than that leaves room for; and its staves stand in the same places on every page, whatever is written on them. */
  // Those places, worked out for a full page on this screen of the height H: where the first staff begins, and how far it is from one to the next.
  // The staves of two hands take every other step
  function rxReadPlaces(H, most, narrow) {
    const rows = (unit, top) => Math.max(1, Math.min(top, Math.floor(H / (unit * most)))), one = rows(96, narrow ? 4 : 2), two = rows(190, narrow ? 2 : 1), step = Math.floor(Math.min(H / one, 104 * most));
    const left = Math.min(H - (one - 1) * step - 40 * most, H - (two - 1) * 2 * step - 134 * most);   // what a full page leaves over
    return { first: Math.round(Math.min(left / 2 + Math.min(6, left / 20), left - 26 * most)), step };
  }
  function rxEngrave(box, piece, idxs, opt) {
    const VF = window.Vex && window.Vex.Flow; box.innerHTML = ""; if (!VF || !idxs.length) return;
    const fit = opt.fit, one = opt.staff || "", gap = one ? 0 : 94, L = fit ? one ? 7 : 20 : one ? 3 : 15, R = fit ? 7 : 3, tail = fit ? 8 : 20, W = Math.max(280, box.clientWidth || 340);
    let k = fit ? 1 : W < 560 ? opt.size || 0.72 : W < 900 ? Math.max(0.9, (opt.size || 0) * 1.05) : 1, width = W / k;
    const m = rxMeterOf(piece), ks = KEY_SIGS[piece.ks] || KEY_SIGS.C, vexKs = ks.vex && ks.vex !== "C" && ks.vex !== "Am" ? ks.vex : null;
    const head = 46 + ((ks.trebleD && ks.trebleD.length) || 0) * 11, soft = VF.Voice.Mode.SOFT, last = piece.bars.length - 1;
    // where the first note of a bar can stand: after the clef, the key and the time at the head of a row, and just past the barline elsewhere
    const start = (dress) => Math.max(...(one ? [one] : ["t", "b"]).map(h => { const v = new VF.Stave(0, 0, 500); dress(v, h === "t" ? "treble" : "bass"); return v.getNoteStartX(); })), plain = 9;
    const front = (ts) => start((v, clef) => { v.addClef(clef); if (vexKs) v.addKeySignature(vexKs); if (ts) v.addTimeSignature(m.ts); });
    const held = {};   // the colour of the last note of each hand, for one held on into the next bar
    const bars = idxs.map((bi, n) => {
      const cols = rxMarkBar(buildSinglePieceBarCols(piece.bars[bi], false), piece, bi), fingers = [];
      const rs = rxStaffTickables(VF, cols, (clef, notes, col, cIdx, dur) => {
        const sn = new VF.StaveNote({ clef, keys: notes.map(x => x.key), duration: dur, auto_stem: true }), c = opt.color && opt.color(n, col.rxCi != null ? col.rxCi : cIdx);
        notes.forEach((x, i) => { if (x.explicitAcc) sn.addModifier(new VF.Accidental(x.explicitAcc), i); });
        rxDots(VF, sn, dur);
        // a note alone, or a chord missed whole, is that colour from head to stem
        const owns = c ? notes.map(x => c.of(x.midi)) : [], all = owns.length && owns.every(o => o && o === owns[0]) ? owns[0] : "", main = all || (c ? c.main : RX_INK); sn.setStyle({ fillStyle: main, strokeStyle: main });
        if (!all) owns.forEach((own, i) => { if (own) sn.setKeyStyle(i, { fillStyle: own, strokeStyle: own }); });
        if (notes.length === 1 && notes[0].finger) fingers.push({ sn, clef, finger: notes[0].finger, color: RX_REST });
        return sn;
      });
      if (one) rs.segs.forEach(g => { g.hush = g.hush.filter(h => h === one); });
      const evs = rxLined(piece.bars[bi]);
      ["t", "b"].forEach(h => {
        const l = rs[h]; let i = 0; while (n && evs[h] && evs[h][i] && evs[h][i].h && l[i] && l[i].setStyle) l[i++].setStyle(held[h] || { fillStyle: RX_INK, strokeStyle: RX_INK });
        const z = l[l.length - 1], st = z && z.getStyle && z.getStyle(); held[h] = st && st.fillStyle !== RX_REST ? st : null;
      });
      const voice = (list) => new VF.Voice({ num_beats: 4, beat_value: 4 }).setMode(soft).addTickables(list), vs = (one ? [rs[one]] : [rs.t, rs.b]).map(voice), fmt = new VF.Formatter();
      vs.forEach(v => fmt.joinVoices([v]));
      const many = Math.max(new Set(cols.map(c => c.rxAt)).size, ...(one ? [one] : ["t", "b"]).map(h => rs[h].length)), min = fit ? fmt.preCalculateMinTotalWidth(vs) : 0;   // need: with air between the notes; least: as close as they still read well
      return { bi, rs, vs, cols, fmt, fingers, names: piece.bars[bi].names, least: plain + tail + Math.max(26, 17 * many, min + 2), need: fit ? plain + tail + Math.max(30, 20 * many, min + 6) : Math.max(38 + 25 * new Set(cols.map(c => c.rxAt)).size, fmt.preCalculateMinTotalWidth(vs) * 1.06 + 26) };
    });
    // lines: as few as will hold the bars, and among those the split that fills them most evenly
    const N = bars.length, leadOf = (i) => fit ? front(bars[i].bi === 0 && m.ts) - plain : head + (bars[i].bi === 0 && m.ts ? 24 : 0), row = (i, e) => { const own = bars.slice(i, e), lead = leadOf(i); return { bars: own, lead, sum: lead + own.reduce((t, x) => t + x.need, 0), least: lead + own.reduce((t, x) => t + x.least, 0) }; }; let lines = [], first = 0, step = 0, up = 0;
    if (fit) {
      const over = bars.some(b => b.names) ? 26 : 0, unit = (one ? 96 : 190) + over, memo = {};   // how much height a row takes, with room for notes on two ledger lines, and for names over it
      const share = (i, r) => {   // the bars from i on in r rows, the fullest of them as light as can be
        if (r === 1) return [row(i, N).sum, [N]]; const key = i + "," + r; if (memo[key]) return memo[key]; let b = null;
        for (let j = i + 1; j <= N - r + 1; j++) { const rest = share(j, r - 1), top = Math.max(row(i, j).sum, rest[0]) + (piece.up && !i && j === 1 ? 60 : 0); if (!b || top < b[0] - 1e-6) b = [top, [j, ...rest[1]]]; }
        return memo[key] = b;
      };
      const from = W < 560 && N > 1 ? 2 : 1, tries = [...new Set([from, 2, 3, 4, 1])].filter(r => r <= N); let pick = null;
      // as few rows as hold it in full size, and otherwise as many as make it largest
      tries.forEach(r => { const ends = share(0, r)[1], w = Math.max(...ends.map((e, x) => row(x ? ends[x - 1] : 0, e).least)), q = Math.min(fit.most, W / (w + L + R), fit.H / (r * unit)); if (!pick || (pick.q < 0.985 * fit.most && q > pick.q * 1.03)) pick = { q, ends }; });
      k = pick.q > 0.97 * fit.most ? Math.min(fit.most, pick.q) : Math.floor(20 * pick.q) / 20 || pick.q; width = W / k;
      pick.ends.forEach((e, x, l) => lines.push(row(x ? l[x - 1] : 0, e)));
      const at = rxReadPlaces(fit.H, fit.most, W < 560), deep = (one ? 40 : 134) * k, more = lines.length - 1, under = 26 * k; first = at.first; step = Math.max(at.step * (one ? 1 : 2), Math.ceil(unit * k));
      // a page with more on it than that begins higher, and then its rows close up
      if (first + more * step + deep + under > fit.H) { first = Math.max(Math.round((26 + over) * k), Math.floor(fit.H - more * step - deep - under)); step = Math.min(step, Math.floor((fit.H - first - deep - under) / Math.max(1, more))); }
      up = Math.round((step - deep + over * k) / 2);   // how far a row reaches over its staff
    }
    const room = width - L - R, best = [[0, 0, -1]];
    for (let e = 1; !fit && e <= N; e++) {
      let sum = 0, top = null;
      for (let i = e - 1; i >= 0 && e - i <= 8; i--) {
        sum += bars[i].need; const all = sum + leadOf(i); if (all > room && i < e - 1) break;
        const c = [best[i][0] + 1, best[i][1] + Math.pow(Math.max(0, 1 - all / room), 2) + (piece.up && e === 1 && N > 1 ? 9 : 0), i];   // an upbeat isn't left on a line of its own
        if (!top || c[0] < top[0] || (c[0] === top[0] && c[1] < top[1])) top = c;
      }
      best[e] = top;
    }
    for (let e = N; !fit && e > 0; e = best[e][2]) lines.unshift(row(best[e][2], e));
    const loose = (fit && W < 560 ? 2.4 : 1.45) * Math.min(...lines.map(l => (room - l.lead) / (l.sum - l.lead))), full = !fit ? 0 : Math.min(room, Math.max(...lines.map(l => l.lead + (l.sum - l.lead) * Math.min(loose, W < 560 ? 9 : 1.9))));
    lines.forEach((l, ln) => {
      const div = document.createElement("div"); div.className = "page-line"; if (fit && !ln) div.style.marginTop = `${first - up}px`; box.appendChild(div);
      const rend = new VF.Renderer(div, VF.Renderer.Backends.SVG); rend.resize(width, 260);
      const ctx = rend.getContext(), natural = l.sum - l.lead, spread = fit ? Math.min(loose, (full - l.lead) / natural) :  l.sum < room * 0.5 ? 1.5 : (room - l.lead) / natural;
      let x = L; const at = [], said = [], open = [];   // open: notes held over a barline
      l.bars.forEach((b, i) => {
        b.rs.ties = b.rs.ties.filter(([p, q]) => { if (p && q) return true; open.push({ i, h: b.rs.t.includes(p || q) ? "t" : "b", p, q }); return false; });
        const w = (fit && spread < 1 ? b.least + (b.need - b.least) * Math.max(0, (full - l.least) / Math.max(1, l.sum - l.least)) : b.need * spread) + (i ? 0 : l.lead), o = { fill_style: RX_LINE }, make = (y) => { const v = new VF.Stave(x, y, w, o); v.setDefaultLedgerLineStyle({ strokeStyle: RX_LINE, lineWidth: 1.4 }); return v; }, T = make(26), B = one ? T : make(26 + gap), staves = one ? [[one === "t" ? "treble" : "bass", T]] : [["treble", T], ["bass", B]];
        if (!i) staves.forEach(([clef, v]) => { v.addClef(clef); if (vexKs) v.addKeySignature(vexKs); if (b.bi === 0 && m.ts) v.addTimeSignature(m.ts); });
        ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK);
        staves.forEach(([, v]) => v.setContext(ctx).draw());
        const join = (kind) => new VF.StaveConnector(T, B).setType(VF.StaveConnector.type[kind]).setContext(ctx).draw();
        if (!i && !one) { ctx.setFillStyle(RX_CLEF); ctx.setStrokeStyle(RX_CLEF); join("BRACE"); join("SINGLE_LEFT"); ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK); }
        ctx.setFillStyle(RX_CLEF); ctx.setStrokeStyle(RX_CLEF); join(b.bi === last && !piece.more ? "BOLD_DOUBLE_RIGHT" : "SINGLE_RIGHT"); ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK);
        const from = fit && i ? x + plain : Math.max(...staves.map(([, v]) => v.getNoteStartX())) + (i ? 4 : 0); staves.forEach(([, v]) => v.setNoteStartX(from));
        b.fmt.format(b.vs, Math.max(20, x + w - from - tail));
        b.vs.forEach((v, j) => v.draw(ctx, staves[j][1]));
        rxDrawStaffExtras(VF, ctx, b.rs, T, B, !opt.color ? null : (own) => { const cs = own.map(c => { const r = opt.color(idxs.indexOf(b.bi), c); return r ? r.main : RX_INK; }); return opt.beam ? opt.beam(idxs.indexOf(b.bi), own) : cs.every(c => c === cs[0]) ? cs[0] : RX_INK; });
        rxDrawFingers(ctx, b.fingers, 12.5);
        (b.names || []).forEach(([when, name]) => { const c = b.cols.findIndex(q => q.rxAt >= when - 1e-6), sn = c >= 0 && (b.rs.byCol[c].t || b.rs.byCol[c].b); if (sn) said.push([sn.getAbsoluteX() - 2, name]); });
        at.push({ bi: b.bi, x: i ? x : L, w });
        x += w;
      });
      open.forEach(o => {
        if (o.done) return;
        const on = o.p && open.find(z => z.q && z.i === o.i + 1 && z.h === o.h); if (on) on.done = true;
        rxDrawTie(VF, ctx, o.p, on ? on.q : o.q);
      });
      const svg = div.querySelector("svg"), ns = "http://www.w3.org/2000/svg";
      svg.querySelectorAll("rect").forEach(r => { if (Number(r.getAttribute("width")) <= 2 && Number(r.getAttribute("height")) > 38) r.setAttribute("fill", RX_CLEF); });   // every barline in one colour, the clef's
      let top = fit ? 58 : 20, high = top, bot = 26 + (one ? 84 : gap + 84);   // the staff begins at 66; a page of a piece leaves more room between its lines
      try { svg.querySelectorAll("path,rect,text").forEach(el => { const q = el.getBBox(); if (q.width || q.height) { top = Math.min(top, q.y); bot = Math.max(bot, q.y + q.height); if (said.some(([nx]) => q.x < nx + 40 && q.x + q.width > nx - 4)) high = Math.min(high, q.y); } }); } catch (_) { high = top; }
      // the names of the chords stand on one level, over everything in the line that one of them would touch
      if (said.length) { const y = Math.min((fit ? high : top) - 7, 50); said.forEach(([nx, name]) => { const g = document.createElementNS(ns, "g"); g.setAttribute("stroke", "none"); g.innerHTML = muSym(nx, y, name, 21, "blue").replace('text-anchor="middle"', 'text-anchor="start"'); svg.appendChild(g); }); top = Math.min(top, y - 19); }
      const h = fit ? step / k : Math.ceil(bot - Math.floor(top - 14) + 6), y0 = fit ? 66 - up / k : Math.floor(top - 14), num = document.createElementNS(ns, "text");
      // a line of a few bars needs no number until its second row, and an upbeat isn't counted
      if (!fit || l !== lines[0]) { num.setAttribute("x", L + 1); num.setAttribute("y", fit ? 54 : y0 + 11); num.setAttribute("class", "page-num"); num.setAttribute("stroke", "none"); num.textContent = l.bars[0].bi + (piece.up ? 0 : 1); svg.appendChild(num); }
      if (opt.onBar) at.forEach(b => {
        const r = document.createElementNS(ns, "rect"), now = b.bi === opt.now;
        Object.entries({ x: b.x + 1.5, y: y0 + 16, width: b.w - 3, height: h - 18, rx: 10, class: "page-bar" + (now ? " is-now" : ""), role: "button", tabindex: 0, "aria-label": `Bar ${b.bi + 1}${now ? ", where you are" : ""}` }).forEach(([a, v]) => r.setAttribute(a, v));
        r.addEventListener("click", () => opt.onBar(b.bi));
        r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opt.onBar(b.bi); } });
        svg.insertBefore(r, svg.firstChild);
      });
      svg.setAttribute("viewBox", `${fit ? ((L + full + R - width) / 2).toFixed(1) : 0} ${y0} ${width.toFixed(1)} ${h}`); svg.removeAttribute("width"); svg.removeAttribute("height"); svg.style.width = "100%"; svg.style.height = fit ? `${step}px` : "auto";
    });
    // notes far under the last staff would run off a low screen: then, and only then, the page begins higher, as far as the highest note lets it
    if (fit) {
      const B = box.getBoundingClientRect(); let low = B.bottom, high = B.bottom; box.querySelectorAll(".vf-stavenote,.vf-beam,.page-line text").forEach(e => { const b = e.getBoundingClientRect(); if (b.height) { low = Math.max(low, b.bottom); high = Math.min(high, b.top); } });
      const by = Math.min(Math.ceil(low - B.bottom), Math.floor(high - B.top)); if (by > 1) box.firstElementChild.style.marginTop = `${first - up - by}px`;
    }
    return { rows: lines.map(l => l.bars.length), size: k };
  }
  /* Every note Reflex teaches, low to high on each staff, in the colour of how well it is known. The staff runs off both
     sides of the screen. Beyond it, each ledger line runs on for as long as there are notes that need it. */
  function rxStaffPicture(el) {
    const w = Math.max(300, el.clientWidth || 393), sp = Math.max(8.4, Math.min(15, w / 44)), half = sp / 2, pad = Math.max(12, Math.min(44, w * 0.034));
    const notes = RX_GROUPS.filter(g => g.track === "notes").flatMap(g => g.items).map(id => ({ id, p: POS_BY_ID[rxKey(id)] })).filter(x => x.p);
    const on = (clef) => notes.filter(x => x.p.clef === clef).sort((a, b) => a.p.d - b.p.d), tre = on("treble"), bas = on("bass");
    const top = tre[tre.length - 1].p.d, low = tre[0].p.d, high = bas[bas.length - 1].p.d, deep = bas[0].p.d;
    const yT = (top + 2) * half, yB = yT - low * half + high * half + sp * 2.6, h = yB - deep * half + sp;   // where middle C sits on each side
    const x0 = pad + sp * 4.2, nw = 1.18 * sp, f = (v) => v.toFixed(1), hits = [];
    let lines = "", heads = "";
    const line = (x1, x2, y, c) => { lines += `<path d="M${f(x1)} ${f(y)}H${f(x2)}" stroke="${muV(c)}" stroke-width="1.4"/>`; };
    const plot = (list, y0, lo, hi) => {
      for (let d = lo; d <= hi; d += 2) line(0, w, y0 - d * half, "staff2");
      const dx = (w - x0 - nw - pad) / (list.length - 1), X = (i) => x0 + i * dx;
      for (let d = lo - 2; d >= list[0].p.d; d -= 2) { let k = 0; while (k < list.length && list[k].p.d <= d) k++; line(X(0) - 4, X(k - 1) + nw + 4, y0 - d * half, "staff"); }
      for (let d = hi + 2; d <= list[list.length - 1].p.d; d += 2) { const k = list.findIndex(n => n.p.d >= d); line(X(k) - 4, X(list.length - 1) + nw + 4, y0 - d * half, "staff"); }
      list.forEach((n, i) => {
        const x = X(i), y = y0 - n.p.d * half, st = rxShown(n.id);
        heads += `<g data-note="${n.id}">${muHead(x + nw / 2, y, sp, MU_K[st])}</g>`;
        hits.push(`<rect class="hit${rxPicked.has(n.id) ? " is-pick" : ""}" data-note="${n.id}" x="${f(x + nw / 2 - dx / 2)}" y="${f(y - sp * 1.8)}" width="${f(dx)}" height="${f(sp * 3.6)}" rx="${f(dx / 2)}"/>`);
      });
    };
    plot(tre, yT, 2, 10); plot(bas, yB, -10, -2);
    el.innerHTML = `<svg viewBox="0 0 ${w} ${Math.ceil(h)}" fill="none" role="img" aria-label="The ${notes.length} notes on the staff, coloured by how well you know them">${lines}${rxG("gClef", pad, yT - 4 * half, sp / 10, muV("clef"))}${rxG("fClef", pad + sp * 0.1, yB + 4 * half, sp / 10, muV("clef"))}${heads}${hits.join("")}</svg>`;
  }
  function rxCounts() {
    const ids = RX_TRACKS.flatMap(rxTrackItems);
    return { all: ids.length, known: ids.filter(id => rxStage(id) === 4).length, met: ids.filter(id => rxStage(id) >= 1).length };
  }
  // today's lesson as a line of music: what is due and what is new, a little of each kind, running off both sides of the page
  function rxTodayLine(list) {
    const el = rxEl("tdMusic"), W = el.clientWidth || 393, dot = rxEl("tdStart").firstElementChild.offsetWidth || 112, g = W < 560 ? dot * 0.18 : W < 1000 ? 22 : 26, H = g * 12, y = H / 2 + 2 * g, R = dot / 2 + (rxEl("tdStart").classList.contains("is-part") ? 14 : 0);
    let b = muLines(y, g, 0, W, "staff", 1.6), right = W / 2 + R + 0.95 * g, left = W / 2 - R - 0.95 * g;
    const fade = (x) => Math.max(0.42, Math.min(1, 1.12 - 0.72 * (Math.abs(x - W / 2) - R) / (W / 2 - R)));
    for (let i = 0; i < list.length && (right < W + g || left > -g); i++) {
      const t = muThing(list[i].id, W < 560), toRight = left <= -g ? true : right >= W + g ? false : i % 2 === 0, x = toRight ? right : left - t.w * g;
      if (toRight) right += (t.w + (W < 560 ? 0.95 : 1.5)) * g; else left -= (t.w + (W < 560 ? 0.95 : 1.5)) * g;
      b += `<g opacity="${fade(x + t.w * g / 2).toFixed(2)}">${t.draw(x, y, g, list[i].c)}</g>`;
    }
    el.innerHTML = muSvg(W, H, b);
    el.firstElementChild.style.top = `calc(50% - ${muN(H / 2)}px)`;
  }
  // the same order all day, another tomorrow; no two of a kind together while there is a choice, and something new early on
  function rxByTurns(ids, mix) {
    const kind = (id) => { const f = rxFacet(id); return /^(chy|chs|inv|ivs)$/.test(f) ? "ch" : f === "rd" || f === "inm" || f === "ear" ? "in" : /^ks/.test(f) ? "ks" : f; }, by = {};
    ids.forEach(id => { (by[kind(id)] = by[kind(id)] || []).push(id); });
    const ks = mix ? mix(Object.keys(by)) : Object.keys(by), out = [];
    while (ks.some(k => by[k].length)) ks.forEach(k => { if (by[k].length) out.push(by[k].shift()); });
    return out;
  }
  function rxTodayList(due, fresh) {
    due = rxOnce(due); fresh = rxOnce(fresh);
    let seed = 0; for (const ch of rxMemToday()) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, mix = (l) => l.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const turn = (ids) => rxByTurns(mix(ids), mix);
    const a = turn(due).map(id => ({ id, c: "blue" })), n = turn(fresh).map(id => ({ id, c: "new" })), out = [];
    while (a.length || n.length) { out.push(...a.splice(0, 2)); if (n.length) out.push(n.shift()); }
    return out;
  }
  // the day's lesson: under way, over, or still to come, and the minutes left of one that is under way
  function rxLessonNow() {
    const s = rxMem.s, going = !!(s && !s.only && !rxMemStale() && !rxLessonShut(s) && s.n > 0 && !s.practice), done = !going && rxLessonOver();
    // what is left of a lesson left partway, part by part
    const sec = !going ? 0 : s.quiz ? 60 : rxDayLeft(s), left = going ? Math.max(1, Math.round(sec / 60)) : 0;
    return { going, done, left, quiz: going && !!s.quiz, part: !going ? 0 : s.quiz ? 0.3 : Math.max(0.03, 1 - sec / Math.max(sec, s.plan.total)) };
  }
  // its button is on every page, so there is never a page to find first. Once the lesson is over it goes on to reading
  function rxKeepGo() {
    const b = rxEl("keepGo"), on = rxView !== "today" && !rxPlaying && rxEl("pickBar").classList.contains("hidden"), l = on ? rxLessonNow() : null, show = !!l && (!l.done || rxReadReady());
    b.classList.toggle("hidden", !show); document.body.classList.toggle("has-keep", show);
    if (show) b.lastElementChild.innerHTML = l.done && !rxQuizDue() ? "Keep reading" : l.going ? `Continue <span>${l.left} min left</span>` : "Today’s lesson";
  }
  function rxRenderToday() {
    const d = new Date(), now = Date.now(), today = rxMemToday(), m = rxM(), { going, done, left, part, quiz } = rxLessonNow(), ask = !going && rxQuizDue(), check = ask || quiz, some = rxHasProgress();
    const plan = check ? null : going ? rxMem.s.plan : done ? null : rxPlanToday(), big = rxEl("tdBig"), go = rxEl("tdStart"), n = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`, played = Math.round(((rxTeacher().practiceLog || {})[today] || 0) / 60);
    big.textContent = ask ? some ? "What else do you know?" : "What do you know already?" : done ? "Done for today" : n(going ? left : plan.mins, "minute");
    big.classList.toggle("is-words", done || ask);
    const reads = rxReadReady(), lines = ((rxReadLog().days || {})[today] || [])[1] || 0, chords = plan ? [...new Set(plan.fresh.filter(id => /^ch[ys]:/.test(id)).map(id => RX_CHORD[rxKey(id)].symbol))] : [];
    rxEl("tdWork").innerHTML = ask ? some ? "Two minutes of quick questions on what Reflex hasn’t asked you yet, so lessons skip what you know." : "Two minutes of quick questions, so lessons skip what you know." : quiz ? "left of the check" : done ? [played ? n(played, "minute") : "", lines ? `${n(lines, "line")} read` : ""].filter(Boolean).join(", ") : going ? "left in today’s lesson"
      : plan.ex ? `Today: the ${rxExamName(plan.ex)}` : chords.length ? `<span class="c-new">Today: ${rxEsc(rxAndList(chords))}</span>` : plan.fresh.length + plan.freshRh.length ? `<span class="c-new">${plan.fresh.length + plan.freshRh.length} new</span>` : plan.due ? `<span class="c-blue">${plan.due} to bring back</span>` : "Nothing due. Rows of chords, then music to read.";
    rxEl("tdGo").textContent = going ? "Continue" : ask ? "Start" : done ? reads ? "Keep reading" : "Practice more" : "Start";
    rxEl("tdIcon").setAttribute("href", done && !ask && !reads ? "#i-check" : "#i-play");
    // the other thing to do: read without doing the lesson first, or, once it is over, more of the notes and chords
    rxEl("tdAlso").textContent = check ? "Skip the check" : done ? "More notes and chords" : "Just read"; rxEl("tdAlso").classList.toggle("hidden", !reads && !check);
    go.classList.toggle("is-done", done && !ask && !reads); go.classList.toggle("is-part", going);
    go.style.setProperty("--f", going ? Math.max(0.02, Math.min(0.98, part)).toFixed(3) : 0);
    // the line of music: what the lesson holds, or, once it is over, what you played today in the colour it has now
    const seen = Object.keys(m.items).filter(id => RX_GROUP_OF[id] && m.items[id].lastSeen && formatLocalISODate(new Date(m.items[id].lastSeen)) === today), back = plan ? plan.back.concat(plan.rh) : [], fresh = plan ? plan.fresh.concat(plan.freshRh) : [];
    // on a day with nothing due the line holds some of the chords and notes the lesson will put in rows
    const rows = back.length + fresh.length || !plan ? [] : Object.keys(m.items).filter(id => RX_GROUP_OF[id] && /^(chy|chs|note):/.test(id)).sort((x, y) => (m.items[x].lastSeen || 0) - (m.items[y].lastSeen || 0)).slice(0, 24);
    rxTodayLine(check ? rxTodayList(RX_QUIZ.flatMap(l => rxQuizIds(l).slice(0, 2)), []) : done || rows.length ? rxTodayList(done ? seen : rows, []).map(x => ({ id: x.id, c: MU_K[rxShown(x.id)] })) : rxTodayList(back, fresh));
    // the plan, part by part, with the parts that are over ticked off; or, once it is over, what tomorrow brings
    rxEl("tdProgSub").textContent = rxProgramSay(); rxEl("tdProg").classList.toggle("hidden", check && !some);
    rxEl("tdPlan").innerHTML = check ? `<div class="plan"><ol><li><b>First, the check</b><p>Notes, chords, scales and keys, quickly. What you know isn’t taught.</p></li><li><b>Then your lesson</b><p>Three new chords and a few notes, first from their names, then on the page, then in songs, and music to read.</p></li></ol></div>`
      : done ? (rxTomorrowSay() ? `<p class="td-next">${rxEsc(rxTomorrowSay())}</p>` : "") : rxPlanHtml(plan);
    if (going && plan) { const f = rxMem.s.len ? rxDayDone(rxMem.s) : {}; rxEl("tdPlan").querySelectorAll("li").forEach(li => { const k = li.dataset.part; li.classList.toggle("is-over", f[k] >= 1); }); }
    const ios = /iPhone|iPad/.test(navigator.userAgent), alone = !!navigator.standalone || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    rxEl("tdNote").textContent = ios && !alone && !RX_TRIAL && !rxHasProgress() ? "Do you use Reflex from your Home Screen? Your progress is in there. This page keeps its own, and Settings can copy it across." : "";
    rxWeekKeys(rxEl("tdWeek"), rxEl("tdWeekSum"), d, done && rxDayOver); rxDayOver = false;
    if (RX_TRIAL) rxTrialNote();
  }
  /* ---------- the trial copy ---------- */
  function rxTrialNote() {
    const el = rxEl("tdTrial"); el.classList.remove("hidden");
    el.innerHTML = state.sample ? `Sample progress, to look around with. <button type="button" class="link" data-trial="clear">Clear it</button>`
      : rxHasProgress() ? "A new version to try. Your Reflex hasn’t changed."
      : `A new version to try. <button type="button" class="link" data-trial="sample">Fill it with sample progress</button>`;
    el.onclick = e => { const b = e.target.closest("[data-trial]"); if (b) rxSample(b.dataset.trial === "sample"); };
  }
  // sample progress is eight weeks of lessons with some days missed, moved in time so that the last of them was yesterday
  async function rxSample(on) {
    try {
      rxLessonDrop();
      if (!on) localStorage.removeItem(STORAGE_KEY);
      else {
        const s = await (await fetch("sample.json")).json(), day = 86400000, noon = iso => new Date(iso + "T12:00:00").getTime();
        const k = Math.round((noon(formatLocalISODate(new Date())) - noon(s.lastDay)) / day) - 1;
        const isDay = v => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v), later = v => formatLocalISODate(new Date(noon(v) + k * day));
        const move = v => Array.isArray(v) ? v.map(move) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([q, w]) => [isDay(q) ? later(q) : q, move(w)]))
          : isDay(v) ? later(v) : typeof v === "number" && v > 1.7e12 && v < 2e12 ? v + k * day : v;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign(move(s.state), { sample: true })));
      }
      location.replace(location.pathname);
    } catch (_) { rxToast("The sample couldn’t be loaded. Check the connection and try again."); }
  }
  function rxTrialStart() {
    // The live page's offline worker looks after this address too until the trial has its own, and it would keep this page
    // as its offline copy of the live one. Asking it for the live page puts that right.
    const own = () => { try { navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (_) {} };
    if ("serviceWorker" in navigator) fetch("../index.html", { cache: "no-store" }).then(r => r.text()).then(own, own);
    if (/[?&]sample\b/.test(location.search) && !rxHasProgress()) rxSample(true);
  }
  function rxWhen(ts) {
    const d = new Date(ts), a = new Date(); a.setHours(0, 0, 0, 0);
    const k = Math.floor((d.getTime() - a.getTime()) / 86400000);
    return k <= 0 ? "later today" : k === 1 ? "tomorrow" : k < 7 ? `on ${d.toLocaleDateString("en-US", { weekday: "long" })}` : `on ${d.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;
  }
  /* A week is an octave: seven white keys, Monday to Sunday. A day's key goes down once its lesson is finished or its minutes
     are played, and fills part of the way until then. A wide screen has room for the weeks before this one. just: today's key goes down as you watch. */
  function rxWeekKeys(el, head, d, just) {
    const W = el.clientWidth || 393, H = el.clientHeight || 230, foot = muFoot() * 0.85, n = Math.max(1, Math.min(4, Math.floor(W / 312))), log = rxTeacher().practiceLog || {}, today = formatLocalISODate(d), over = new Set((state.guidedHistory || []).filter(h => h && !h.only).map(h => h.date));
    const ww = W / (7 * n), w = ww - 2.4, r = Math.min(15, ww * 0.22), sz = Math.max(16, Math.min(19, ww * 0.34)), big = Math.max(18, Math.min(27, ww * 0.46)), lip = 5;
    const mon = new Date(d); mon.setHours(12, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) - 7 * (n - 1));
    let keys = "", blacks = "", heads = "";
    for (let k = 0; k < n; k++) {
      let sum = 0, aim = 0; const from = new Date(mon); from.setDate(mon.getDate() + 7 * k);
      for (let i = 0; i < 7; i++) {
        const x = new Date(from); x.setDate(from.getDate() + i);
        const iso = formatLocalISODate(x), min = (log[iso] || 0) / 60, goal = Number(state.dailySessionMins) || rxWeekMins(x), f = Math.min(1, min / goal), full = f >= 0.85 || (over.has(iso) && min >= 1), X = (k * 7 + i) * ww + 1.2, now = iso === today, h = H - (full ? 0 : lip), id = `${el.id}${k}${i}`;
        sum += min; aim += goal;
        const show = Math.round(min), c = full ? "on" : now ? "blue" : iso > today ? "faint" : "mute", base = H - foot;
        keys += `<g data-day="${iso}" data-min="${show}" data-week="${k}" data-midi="${(n === 1 ? 60 : 48 + 12 * Math.min(k, 3)) + RX_WHITE[i]}"${just && now ? ' class="just"' : ""}><title>${x.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}: ${show} minute${show === 1 ? "" : "s"}</title><g class="kf"><path d="${muKeyShape(X, w, h, r)}" fill="${muV(full ? "blue-b" : now ? "blue-p" : "wkey")}"/>`
          + (!full && f > 0.02 ? `<clipPath id="${id}"><path d="${muKeyShape(X, w, h, r)}"/></clipPath><rect clip-path="url(#${id})" x="${muN(X)}" y="${muN(h - Math.max(8, f * h))}" width="${muN(w)}" height="${muN(Math.max(8, f * h))}" fill="${muV("blue-s")}"/>` : "")
          + (show ? muText(X + w / 2, base - lip - sz * 2.1, show, big, { c: full ? "on" : "ink", ls: "-.02em" }) : "") + muText(X + w / 2, base - lip - sz * 0.85, x.toLocaleDateString("en-US", { weekday: "narrow" }), sz, { w: full || now ? 650 : 500, c }) + `</g></g>`;
      }
      blacks += muBlacks(k * 7 * ww, ww, H - foot * 0.6, 0.5);
      const cur = k === n - 1;
      heads += `<div class="wk-h"><b>${cur ? "This week" : from.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</b><span><b>${Math.round(sum)}</b>${cur ? ` of ${aim}` : ""} min</span></div>`;
    }
    el.innerHTML = muSvg(W, H, `<rect width="${W}" height="${H}" fill="${muV("wedge")}"/>${keys}<g pointer-events="none">${blacks}</g>`, ' role="img" aria-label="Minutes played each day, a piano key to a day"');
    if (head) head.innerHTML = heads;
  }
  // a day's key is a piano key too: it sounds, and says its day
  let rxDayTimer = null, rxDayOver = false;   // rxDayOver: a lesson has just ended, so Today shows the day's key going down
  function rxDayTap(k) {
    k.classList.add("is-down"); setTimeout(() => k.classList.remove("is-down"), 160);
    try { playReferencePitches([Number(k.dataset.midi)], false, 0.9, 0.7); } catch (_) {}
    const h = rxEl("tdWeekSum").children[Number(k.dataset.week)], x = new Date(k.dataset.day + "T12:00:00"), min = Number(k.dataset.min); if (!h) return;
    h.innerHTML = `<b>${x.toLocaleDateString("en-US", { weekday: "long" })}</b><span>${k.dataset.day > rxMemToday() ? "to come" : min ? `<b>${min}</b> min` : "no practice"}</span>`;
    clearTimeout(rxDayTimer); rxDayTimer = setTimeout(() => { if (rxView === "today" && !rxPlaying) rxWeekKeys(rxEl("tdWeek"), rxEl("tdWeekSum"), new Date()); }, 2400);
  }

  /* ---------- Practice ---------- */
  // a piece goes by the name it has in the list
  function rxPieceName(id) {
    const o = Array.from(rxEl("pieceSelect").options).find(x => x.value === id), p = BEGINNER_PIECES[id] || {};
    return o ? o.textContent.replace(/ \(\d+ Bars\)$/, "") : String(p.name || "Piece").replace(/^\d+\.\s*/, "");
  }
  // what the colours mean, wherever they are used
  const RX_KEYLINE = `<span class="k-ok"><i></i>memorized</span><span class="k-blue"><i></i>held a week</span><span class="k-new"><i></i>learning</span><span class="k-later"><i></i>to come</span>`;
  function rxGut() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--gut")) || 20; }
  const RX_TOPICS = ["notes", "rhythm", "chords", "scales", "accidentals", "intervals", "keys"];
  function rxRenderPractice() {
    rxEl("memNext").innerHTML = rxNextHtml();
    const W = document.documentElement.clientWidth, wide = W >= 900, g = wide ? Math.max(6.6, Math.min(12, ((window.innerHeight - 128 - rxEl("memNext").offsetHeight) / RX_TOPICS.length - 38) / 7.5)) : W >= 640 ? 10 : 8.6, m = rxM();   // on a computer all of them fit the window
    rxEl("memKey").innerHTML = RX_KEYLINE;
    rxEl("topicCards").innerHTML = RX_TOPICS.map((tr, i) => { const [met, all] = rxTrackCount(tr); return `<button type="button" class="sys" data-topic="${tr}"><span class="sys-h"><b>${rxEsc(RX_TRACK_NAME[tr])}</b><span><b>${met}</b> of ${all}${i ? "" : " learned"}</span></span><span class="sys-pic">${muTrack(tr, W, g, { pad: rxGut(), up: 2, down: 1.5 })}</span></button>`; }).join("");
    rxEl("readBtn").classList.toggle("hidden", !rxReadReady()); const songs = rxHitCount(rxHitKnow().names); rxEl("songsBtn").classList.toggle("hidden", !songs);
    rxEl("songsSub").textContent = `${songs} of them, four chords from each`; rxEl("progSub").textContent = rxProgramSay();
    rxEl("readSub").textContent = "Songs and piano pieces, for as long as you like";
    rxEl("piecesSub").textContent = rxPieceName(state.pieceId);
    const ids = rxLearningNotes(), certs = RX_TRACKS.filter(tr => m.cert[tr]).length, f = rxExam("final");
    rxEl("weakBtn").classList.toggle("hidden", ids.length < 3);
    rxEl("weakSub").textContent = `${ids.length} notes from your lessons`;
    rxEl("finishSub").textContent = certs === RX_TRACKS.length ? `Every topic is certified. ${f.passes.length >= 2 ? "You’ve passed the final twice." : f.passes.length ? "You’ve passed the final once." : `The final is ${RX_FINAL_N} mixed questions and a page to read.`}`
      : `Each topic ends with an exam on everything in it, passed twice a week apart at ${Math.round(RX_EXAM_PASS * 100)}%. ${certs ? `${certs} of ${RX_TRACKS.length} are certified so far.` : `Then there’s one final.`}`;
  }
  function rxLearningNotes() { const m = rxM(); return Object.keys(m.items).filter(id => rxFacet(id) === "note" && (m.items[id].stage || 1) <= 2 && !rxResting(id) && state.noteStats[rxKey(id)]).map(rxKey); }
  function rxPracticeLearning() { state.notesStyle = "single"; document.querySelectorAll("#notesStyleGroup .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.nstyle === "single")); rxOpenDrill("notes", { only: rxLearningNotes() }); }

  /* ---------- Settings ---------- */
  function rxRenderSettings() {
    const t = rxTeacher(), last = t.lastBackup || 0, days = last ? Math.floor((Date.now() - last) / 86400000) : null;
    rxEl("minsHelp").textContent = rxLinkMins ? `Set to ${rxLinkMins} minutes by the link you opened` : Number(state.dailySessionMins) ? `Every day` : `Up to ${rxWeekMins(new Date())} minutes today`;
    rxEl("backupHelp").textContent = days === null ? "Not saved from this device yet" : days === 0 ? "Saved today" : days === 1 ? "Saved yesterday" : `Saved ${days} days ago`;
    rxEl("remHelp").textContent = t.reminderTime ? `Added for ${rxClock(t.reminderTime)}` : "Repeats in your calendar";
    rxEl("rxVersionTag").textContent = APP_BUILD_VERSION; rxSndRow();
    let look = ""; try { look = localStorage.getItem("reflex_look") || ""; } catch (_) {}
    rxEl("lookSelect").value = look; rxEl("lookHelp").textContent = look ? "Always" : `This device is set to ${document.documentElement.dataset.look === "night" ? "dark" : "light"} now`;
  }
  function rxClock(hhmm) { const [h, m] = hhmm.split(":").map(Number), d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }

  /* ---------- the landmark notes ---------- */
  function renderSevenLandmarksChartSvg() {
    const el = rxEl("landmarksSvgChart"); if (!el) return;
    const narrow = (el.clientWidth || 340) < 460, W = narrow ? 350 : 560, sp = narrow ? 12 : 13, half = sp / 2, y0 = 16 + 14 * half, L = muV("staff2"), clef = muV("clef");
    const y = (d) => y0 - d * half;
    let s = "";
    [10, 8, 6, 4, 2, -2, -4, -6, -8, -10].forEach(d => { s += `<line x1="0" x2="${W}" y1="${y(d)}" y2="${y(d)}" stroke="${L}"/>`; });
    s += rxG("gClef", 4, y(4), sp / 10, clef) + rxG("fClef", 5, y(-4), sp / 10, clef);
    const x0 = sp * 4.4, dx = (W - x0 - sp * 1.8) / 6;
    ["C2", "C3", "F3", "C4_RH", "G4", "C5", "C6"].forEach((id, i) => {
      const p = POS_BY_ID[id], x = x0 + i * dx, blue = p.letter === "C", ledgers = p.d === 0 ? [0] : p.d > 10 ? [12, 14] : p.d < -10 ? [-12, -14] : [];
      ledgers.forEach(d => { s += `<line x1="${x - 5}" x2="${x + sp * 1.25 + 4}" y1="${y(d)}" y2="${y(d)}" stroke="${RX_INK}" stroke-width="1.2"/>`; });
      s += rxG("noteheadBlack", x, y(p.d), sp / 10, blue ? RX_BLUE : RX_INK);
      s += `<text x="${x + sp * 0.6}" y="${y(-14) + 32}" text-anchor="middle" font-size="16" font-weight="600" fill="${blue ? RX_BLUE : RX_INK}">${p.letter}${p.octave}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${y(-14) + 42}" style="width:100%;height:auto;stroke:none" role="img" aria-label="Middle C, the Cs above and below it, and the F and G the clefs are named for">${s}</svg>`
      + `<p class="lm-note">The five Cs mirror each other around middle C. F3 sits between the dots of the bass clef, and G4 on the line the treble clef curls around.</p>`;
  }

  /* ---------- Progress ---------- */
  const RX_FIFTHS = ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"];
  function rxStageBar(ids) {
    const n = [0, 0, 0, 0, 0]; ids.forEach(id => n[rxShown(id)]++);
    return `<span class="lbar" role="img" aria-label="${n[4]} of ${ids.length} memorized">${[[n[4], "ok"], [n[3], "blue"], [n[2] + n[1], "new"]].map(([k, c]) => k ? `<i style="flex:0 1 ${100 * k / ids.length}%;background:${muV(c)}"></i>` : "").join("")}</span>`;
  }
  function rxGroupLines(groups) {
    return `<div class="lines">${groups.map(g => { const met = g.items.some(id => rxSt(id)); return `<div class="line${met ? "" : " is-off"}"><span>${rxEsc(g.title)}</span>${rxStageBar(g.items)}</div>`; }).join("")}</div>`;
  }
  // three rings, one slice to a key, in the order of the circle of fifths: left hand inside, right hand, both together
  function rxScaleRing() {
    const cx = 150, cy = 150, rings = [["|l", 56, 80], ["", 82, 106], ["|b", 108, 132]], A = 2 * Math.PI / 12, pad = 0.02;
    const pt = (r, a) => `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`;
    let s = "";
    RX_FIFTHS.forEach((k, i) => {
      const a0 = i * A - A / 2 + pad, a1 = i * A + A / 2 - pad;
      rings.forEach(([h, r0, r1]) => {
        const st = rxShown(`sc:${k}${h}`);
        s += `<path d="M${pt(r0, a0)}L${pt(r1, a0)}A${r1} ${r1} 0 0 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z" data-id="sc:${k}${h}" fill="${st ? RX_K[st] : muV("p1")}"${st ? "" : ` stroke="${muV("later")}" stroke-width="1.4"`}><title>${rxEsc(rxLabel(`sc:${k}${h}`))}: ${RX_STAGE_NAME[st]}</title></path>`;
      });
      const [x, y] = pt(145, i * A).split(" ");
      s += `<text x="${x}" y="${Number(y) + 5}">${rxNice(k)}</text>`;
    });
    s += `<text x="${cx}" y="${cy - 14}" class="ring-in">together</text><text x="${cx}" y="${cy + 5}" class="ring-in">right</text><text x="${cx}" y="${cy + 24}" class="ring-in">left</text>`;
    return `<div class="ring"><svg viewBox="-8 -8 316 316">${s}</svg></div>`;
  }
  // one line on where a track's exams stand, and nothing until there is something to say
  function rxExamLine(tr) {
    const m = rxM(), e = rxExam(tr), t = rxTrackState(tr), day = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (m.cert[tr]) return `Certified ${day(m.cert[tr])}`;
    if (e.passes.length >= 2) return "Both exams passed. Certified once everything is memorized.";
    if (e.passes.length === 1) return rxExamWaitDays(tr) ? `Exam passed ${day(e.passes[0])}. The second opens in ${rxExamWaitDays(tr)} days.` : "The second exam is ready.";
    if (!t.open) { const gs = RX_TRACK_OPENS[tr].map(g => RX_GROUPS.find(x => x.id === g)); return `Opens once ${gs.length > 3 ? "the notes and sharps it uses have" : "the notes on both staves have"} held a week.`; }
    return rxTrackReady(tr) ? "The exam is ready." : "";
  }
  function rxRenderProgress() { rxRenderStats(); }
  // how one thing is going: how long it has held, how fast it comes, when it is asked again
  function rxHowItGoes(id) {
    const st = rxSt(id), rt = st && rxFacet(id) !== "sc" && st.rts && st.rts.length ? Math.max(0.1, (rxPct(st.rts, 0.5) - RX_RT_PAD) / 1000).toFixed(1) : null;
    const next = st ? `Next review ${st.due > Date.now() && !rxIsDue(st) ? rxWhen(st.due) : "in your next lesson"}.` : "";
    if (st && st.lasted) return `held four weeks. It’s memorized once it usually takes ${(rxSightAim(id) / 1000).toFixed(1)} s; now it takes about ${rt}. ${next}`;
    return st ? `${st.knew && st.stage === 2 ? "you knew it already" : RX_STAGE_NAME[st.stage || 1]}${rt ? `, about ${rt} s` : ""}. ${next}` : "";
  }
  /* ---------- carrying progress between the phone and the Mac ----------
     The copy is the whole record, packed small. Bringing one in never erases anything: item by item the one played
     more recently wins, and days, exams and minutes are joined. Settings stay as they are on this device. */
  const RX_CARRY = "REFLEX1:";
  async function rxPack(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    const out = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    let bin = ""; for (let i = 0; i < out.length; i += 8192) bin += String.fromCharCode.apply(null, out.subarray(i, i + 8192));
    return RX_CARRY + btoa(bin);
  }
  async function rxUnpack(text) {
    const t = String(text || "").trim();
    if (t[0] === "{") return JSON.parse(t);
    const k = t.indexOf(RX_CARRY); if (k < 0) throw new Error("not Reflex progress");
    const bin = atob(t.slice(k + RX_CARRY.length).replace(/\s+/g, "")), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  function rxCarryOut() { const { noteStats, scaleStats, chordStats, teacher, guidedHistory, guidedCompleted, importedPieces, confusions, unlockedCount } = state; return { noteStats, scaleStats, chordStats, teacher, guidedHistory, guidedCompleted, importedPieces, confusions, unlockedCount, rx8: true, copiedAt: Date.now() }; }
  async function rxCopyProgress() {
    if (!rxHasProgress()) { rxToast("There’s nothing to copy from this device yet."); return; }
    // Safari only allows a copy that starts inside the tap, so it is handed the promise rather than the finished text
    const text = rxPack(rxCarryOut());
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then(t => new Blob([t], { type: "text/plain" })) })]);
      else await navigator.clipboard.writeText(await text);
      rxToast("Copied. Open Reflex on your other device and choose Paste.");
    } catch (_) {
      rxEl("pasteRow").classList.remove("hidden"); rxEl("pasteBox").value = await text; rxEl("pasteBox").select();
      rxToast("Copy the text in the box, then paste it in Reflex on your other device.");
    }
  }
  async function rxPasteProgress() {
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch (_) {}
    if (!text || !/REFLEX1:|^\s*\{/.test(text)) { rxEl("pasteRow").classList.remove("hidden"); rxEl("pasteBox").value = ""; rxEl("pasteBox").focus(); return; }
    rxTakePasted(text);
  }
  async function rxTakePasted(text) {
    try {
      const theirs = await rxUnpack(text);
      if (!theirs || !theirs.teacher && !theirs.noteStats) throw new Error("empty");
      const before = Object.keys(rxM().items).length;
      rxAddProgress(theirs);
      rxEl("pasteRow").classList.add("hidden"); rxEl("pasteBox").value = "";
      const now = Object.keys(rxM().items).length;
      rxToast(now > before ? `Done. ${now - before} more items are on this device now.` : "Done. This device is up to date.");
    } catch (_) { rxToast("That isn’t progress copied from Reflex."); }
  }
  function rxAddProgress(theirs) {
    rxMergeInto(state, theirs);
    saveState(); loadState();
    rxMem.s = null; rxLessonDrop();
    if (!rxPlaying) rxRenderPage(rxView);
  }
  function rxMergeInto(mine, other) {
    const o = JSON.parse(JSON.stringify(other || {}));
    const newer = (a, b, at) => !a ? b : !b ? a : at(b) > at(a) ? b : a;
    const seen = (x) => x.lastSeen || 0;
    ["noteStats", "chordStats"].forEach(k => { if (!o[k]) return; Object.keys(o[k]).forEach(id => { if (mine[k][id]) mine[k][id] = newer(mine[k][id], o[k][id], seen); }); });
    if (o.scaleStats) Object.keys(o.scaleStats).forEach(k => { const a = mine.scaleStats[k], b = o.scaleStats[k]; if (a && b) ["rh", "lh", "both", "contrary", "bestBpm"].forEach(f => { a[f] = Math.max(a[f] || 0, b[f] || 0); }); });
    if (Array.isArray(o.guidedHistory)) { const key = (h) => [h.date, h.only || "", h.notesAnswered, h.cleanPct, h.medianSec].join(); const have = new Set((mine.guidedHistory || []).map(key)); mine.guidedHistory = (mine.guidedHistory || []).concat(o.guidedHistory.filter(h => h && !have.has(key(h)))).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-RX_HISTORY_KEEP); }
    if (o.importedPieces) mine.importedPieces = Object.assign({}, o.importedPieces, mine.importedPieces);
    if (o.guidedCompleted) mine.guidedCompleted = Object.assign({}, o.guidedCompleted, mine.guidedCompleted);
    mine.unlockedCount = Math.max(mine.unlockedCount || 3, o.unlockedCount || 3);
    const t = mine.teacher || (mine.teacher = {}), u = o.teacher || {};
    if (u.practiceLog) { t.practiceLog = t.practiceLog || {}; Object.keys(u.practiceLog).forEach(d => { t.practiceLog[d] = Math.max(t.practiceLog[d] || 0, u.practiceLog[d] || 0); }); }
    if (u.read && u.read.lv) {
      const a = t.read, b = u.read, end = (r) => ((r.log || []).slice(-1)[0] || {}).d || "";
      if (!a || !a.lv) t.read = b;
      else {
        if (end(b) > end(a)) a.lv = b.lv;
        a.seen = a.seen || {}; Object.keys(b.seen || {}).forEach(k => { a.seen[k] = Math.max(a.seen[k] || 0, b.seen[k]); });
        a.days = a.days || {}; Object.keys(b.days || {}).forEach(d => { if (!a.days[d] || a.days[d][0] < b.days[d][0]) a.days[d] = b.days[d]; });
        const have = new Set((a.log || []).map(x => `${x.d}${x.id}${x.h}`)); a.log = (a.log || []).concat((b.log || []).filter(x => !have.has(`${x.d}${x.id}${x.h}`))).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0).slice(-240);
      }
    }
    if (u.takes) { t.takes = t.takes || {}; Object.keys(u.takes).forEach(k => { if (!t.takes[k] || t.takes[k].length < u.takes[k].length) t.takes[k] = u.takes[k]; }); }
    Object.keys(u).forEach(k => { if (t[k] === undefined && k !== "mem2") t[k] = u[k]; });
    if (!u.mem2) return;
    if (!t.mem2) { t.mem2 = u.mem2; return; }
    const m = t.mem2, n = u.mem2, at = (x) => Math.max(x.lastSeen || 0, x.intro || 0);
    m.items = m.items || {};
    Object.keys(n.items || {}).forEach(id => {
      const a = m.items[id], b = n.items[id], w = newer(a, b, at);
      m.items[id] = w;
      if (!a || !b) return;
      w.peak = Math.max(a.peak || a.stage || 1, b.peak || b.stage || 1);
      // both devices' tests, one to a day
      const days = {}; (w === a ? b : a).tests?.forEach(x => { days[x.d] = x; }); (w.tests || []).forEach(x => { days[x.d] = x; });
      w.tests = Object.keys(days).sort().filter(d => !w.base || d > w.base.d).map(d => days[d]);
      const o = w === a ? b : a; if (!w.first && !w.knew && o.first) w.first = o.first;
    });
    if (n.fit && !((m.fit || {}).n >= n.fit.n)) m.fit = n.fit;
    if (n.keep && !m.keep) m.keep = n.keep;
    if (m.sched != null) m.sched = 0;   // the answers of both together say when each thing comes back (rxReplan)
    if (n.daily && (!m.daily || String(n.daily.date) > String(m.daily.date) || (n.daily.date === m.daily.date && (n.daily.newCount || 0) > (m.daily.newCount || 0)))) m.daily = n.daily;
    m.exams = m.exams || {};
    Object.keys(n.exams || {}).forEach(tr => {
      const a = m.exams[tr] || { attempts: [], passes: [] }, b = n.exams[tr], uniq = (l, key) => { const s = new Set(); return l.filter(x => !s.has(key(x)) && s.add(key(x))); };
      m.exams[tr] = { attempts: uniq((a.attempts || []).concat(b.attempts || []), x => x.d).sort((x, y) => x.d.localeCompare(y.d)).slice(-20), passes: uniq((a.passes || []).concat(b.passes || []), x => x).sort() };
    });
    ["cert", "opened", "openedTracks", "conf", "surely"].forEach(k => { if (n[k]) m[k] = Object.assign({}, n[k], m[k]); });
    if (n.check && (!m.check || (m.check.skip && !n.check.skip))) m.check = n.check;
    if (n.mix) { m.mix = m.mix || {}; Object.keys(n.mix).forEach(k => { const a = m.mix[k], b = n.mix[k]; m.mix[k] = !a ? b : { n: Math.max(a.n, b.n), d: a.d > b.d ? a.d : b.d }; }); }
    if (n.grad && !m.grad) m.grad = n.grad;
  }
