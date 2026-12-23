  /* =====================================================================
     THE SCREENS (version 8)
     Today, Practice, Progress and Settings are pages. The staff is one stage that the lesson and every practice page
     share; while it is up, nothing else is on the screen.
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
  const RX_K = ["#FFFFFF", "#A9BDF4", "#6D8DEB", "#2B50D8", "#1B2C6B"];   // how well something is known, lightest to darkest
  function rxEl(id) { return document.getElementById(id); }

  /* ---------- pages ---------- */
  function rxGo(view) {
    if (view !== "topic" || rxView !== "topic") rxPicked.clear();
    rxView = view;
    document.body.dataset.view = view;
    const tab = view === "topic" ? "practice" : view;
    document.querySelectorAll("#tabs [data-tab]").forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle("is-on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    document.querySelectorAll("#pages [data-page]").forEach(p => { p.hidden = p.dataset.page !== view; });
    // off the stage nothing that is heard counts; on Today, middle C starts the lesson if the microphone is still on
    overlayState = { onPrimary: () => { if (rxView === "today") rxStartLesson(); else rxGo(rxView); }, onSecondary: null };
    rxRenderPage(view);
    rxThemeColor();
    window.scrollTo(0, 0);
  }
  function rxThemeColor() {
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = !rxPlaying && rxView === "today" ? "#E8EDFB" : "#FFFFFF";
  }
  function rxRenderPage(view) {
    if (view !== "topic") rxEl("pickBar").classList.add("hidden");
    if (view === "today") rxRenderToday();
    else if (view === "practice") rxRenderPractice();
    else if (view === "topic") rxRenderTopic();
    else if (view === "progress") rxRenderProgress();
    else if (view === "settings") rxRenderSettings();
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
    rxThemeColor();
    rxMicSync();
  }
  function rxCloseStage() {
    if (rxTake) { rxTake.onClose = () => {}; rxCloseTake(); }
    if (advancingTimer) { clearTimeout(advancingTimer); advancingTimer = null; }
    rxRhythmBeat(false);
    for (let k = 0; pulsePresetIdx !== 0 && k < 4; k++) cycleTempoPulse();
    if (duelState) duelState = null;
    rxEl("optSheet").classList.add("hidden");
    const only = rxPlaying === "lesson" && rxMem.s && rxMem.s.only, back = only || rxPlaying === "drill" ? rxMem.from || "practice" : "today";
    if (only) rxOnlyLeave();
    rxMem.from = "";
    rxPlaying = ""; rxAns = null; ghostNote = null;
    document.body.classList.remove("is-playing", "is-lesson", "is-drill");
    rxEl("stage").hidden = true;
    rxEl("stageOverlay").classList.add("hidden");
    rxMicPark();
    rxGo(back);
  }
  function rxStartLesson() {
    if (rxMem.s && rxMem.s.only) rxOnlyLeave();
    if (rxMem.s && rxMem.s.ending && rxMem.s.date === rxMemToday()) { activeMode = "daily"; syncVisibleSubbar(); rxMemPractice(); rxMicOn(); return; }
    activeMode = "daily"; customWeakPoolIds = null; duelState = null;
    syncVisibleSubbar();
    if (!rxMem.s || rxMemStale()) {
      // a new day: the clock starts from nothing, whatever yesterday's page was left holding
      guidedStage = 7; guidedStageStep = 0;
      guidedStageDone = [false, false, false, false, false, false, false, false];
      guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
      resetSprintMetrics(); rxResetLessonRuntime();
      const plan = rxPlanToday();
      rxMemReset();
      rxMem.s.planSec = plan.sec; rxMem.s.parts = plan.parts;
    }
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
    rxEl("tdStart").addEventListener("click", () => rxStartLesson());
    rxEl("pgSeg").addEventListener("click", e => { const b = e.target.closest("[data-pg]"); if (b) { rxPg = b.dataset.pg; rxRenderProgress(); } });
    rxEl("stClose").addEventListener("click", () => rxCloseStage());
    rxEl("micBtn").addEventListener("click", () => toggleMicrophone());
    rxEl("stOptions").addEventListener("click", () => { rxOptionStrips(); rxEl("optSheet").classList.remove("hidden"); });
    rxEl("optDone").addEventListener("click", () => rxEl("optSheet").classList.add("hidden"));
    rxEl("optSheet").addEventListener("pointerdown", e => { if (e.target === rxEl("optSheet")) rxEl("optSheet").classList.add("hidden"); });
    rxEl("weakBtn").addEventListener("click", () => rxPracticeLearning());
    rxEl("panelKeys").addEventListener("pointerdown", e => {
      const k = e.target.closest("[data-midi]"); if (!k || !rxTapping()) return;
      e.preventDefault();
      handleDetectedPitch(Number(k.dataset.midi), "test");
    });
    rxEl("tdOctave").addEventListener("click", e => { const k = e.target.closest("[data-track]"); if (k) rxOpenTopic(k.dataset.track); });
    rxBindMemorize();
    // a click leaves a button focused, and the space bar would then press it again instead of showing the answer
    rxEl("stage").addEventListener("click", e => { const b = e.target.closest("button"); if (b && e.detail > 0) b.blur(); });
    window.addEventListener("resize", () => { if (rxPlaying) rxPanel(); else rxRenderPage(rxView); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !rxPlaying) rxRenderPage(rxView); });
  }

  /* ---------- the panel under the staff ---------- */
  function rxQuiet() {
    if (rxAns && rxAns.kind === "study") { const [a, b] = rxAnswerNow(); setVerdict("show", a, null, b); return; }
    const say = rxNextSay || rxIdleText(); rxNextSay = "";
    setVerdict("neutral", say, null, "");
  }
  const RX_WHITE = [0, 2, 4, 5, 7, 9, 11];
  function rxIsWhite(m) { return RX_WHITE.includes(((m % 12) + 12) % 12); }
  // Whole octaves, from C to C. A phone shows two, moved to where the question is; a wider screen shows up to five, and
  // those stay put, so a key is always in the same place.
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
  // a key's outline, square at the back and rounded at the front
  function rxKeyShape(x, w, h, r) { return `M${x.toFixed(2)} 0h${w.toFixed(2)}v${(h - r).toFixed(2)}a${r} ${r} 0 0 1-${r} ${r}h${(2 * r - w).toFixed(2)}a${r} ${r} 0 0 1-${r}-${r}z`; }
  /* The keyboard fills its box to the edges, in screen pixels, so it is sharp at any size. It is built once for a size and
     a range; after that only the keys that change are touched, so a key really goes down and comes back up. */
  function rxKeysSvg([lo, hi], W, H, tap) {
    let n = 0; for (let m = lo; m <= hi; m++) if (rxIsWhite(m)) n++;
    const ww = W / n, gap = ww < 30 ? 1.6 : 2.4, r = Math.min(9, ww * 0.2), lip = Math.max(5, Math.min(9, H * 0.036)), bw = ww * (ww < 30 ? 0.64 : 0.6), bh = H * 0.615, br = Math.min(6, bw * 0.24);
    const size = Math.max(12.5, Math.min(17, ww * 0.5)), fr = Math.max(8.6, Math.min(14, ww * 0.37)), bs = Math.max(11.5, Math.min(14, bw * 0.62)), bfr = Math.max(8, Math.min(11.5, bw * 0.47));
    let x = 0, whites = "", blacks = "";
    for (let m = lo; m <= hi; m++) {
      if (rxIsWhite(m)) {
        const w = ww - gap;
        whites += `<g class="w" data-midi="${m}" transform="translate(${(x + gap / 2).toFixed(2)} 0)"><path class="edge" d="${rxKeyShape(0, w, H, r)}"/><path class="face" d="${rxKeyShape(0, w, H - lip, r)}" style="--dn:${((H - lip * 0.3) / (H - lip)).toFixed(4)}"/>`
          + (m === 60 ? `<circle class="mid" cx="${(w / 2).toFixed(1)}" cy="${(H - lip - 13).toFixed(1)}" r="3.2"/>` : "")
          + `<g class="tag" data-x="${(w / 2).toFixed(2)}" data-y="${(H - lip - size * 0.72).toFixed(1)}" data-s="${size.toFixed(1)}" data-r="${fr.toFixed(1)}"></g></g>`;
        x += ww;
      } else {
        blacks += `<g class="b" data-midi="${m}" transform="translate(${(x - bw / 2).toFixed(2)} 0)"><path class="cast" d="${rxKeyShape(-1.4, bw + 2.8, bh + 3.5, br + 1)}"/><path class="edge" d="${rxKeyShape(0, bw, bh, br)}"/><path class="face" d="${rxKeyShape(bw * 0.13, bw * 0.74, bh - Math.max(7, bh * 0.075), br * 0.8)}" style="--dn:1.03"/>`
          + `<g class="tag" data-x="${(bw / 2).toFixed(2)}" data-y="${(bh - Math.max(7, bh * 0.075) - bs * 0.62).toFixed(1)}" data-s="${bs.toFixed(1)}" data-r="${bfr.toFixed(1)}" data-w="${(bw - 1.5).toFixed(1)}"></g></g>`;
      }
    }
    return `<svg class="kb${tap ? " is-tap" : ""}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"><defs><linearGradient id="kbShade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1B2A6B" stop-opacity=".30"/><stop offset="1" stop-color="#1B2A6B" stop-opacity="0"/></linearGradient></defs>${whites}<rect class="shade" width="${W}" height="${Math.min(16, H * 0.09).toFixed(1)}" fill="url(#kbShade)"/>${blacks}</svg>`;
  }
  function rxKeysDraw(box, range, marks, tap) {
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    const sig = [range, W, H, tap].join("|");
    if (box.dataset.sig !== sig || !box.firstElementChild || !box.firstElementChild.classList.contains("kb")) { box.innerHTML = rxKeysSvg(range, W, H, tap); box.dataset.sig = sig; }
    const svg = box.firstElementChild;
    svg.setAttribute("aria-label", marks.size ? `Keys: ${[...marks].filter(([m]) => m >= range[0] && m <= range[1]).map(([, k]) => k.name).join(", ")}` : "Piano keys");
    svg.querySelectorAll("[data-midi]").forEach(k => {
      const mk = marks.get(Number(k.dataset.midi)), is = mk ? [mk.tone, mk.name || "", mk.fg || ""].join("|") : "";
      if ((k.dataset.is || "") === is) return;
      k.dataset.is = is; k.dataset.tone = mk ? mk.tone : "";
      k.classList.toggle("is-down", !!mk && mk.tone !== "pale");
      const t = k.querySelector(".tag"), d = t.dataset, x = d.x, y = Number(d.y), size = Number(d.s), r = Number(d.r);
      if (!mk) { t.innerHTML = ""; return; }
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
    if (!col) return marks;
    const lit = (n, tone) => marks.set(n.midi, { tone, name: rxNoteName(n), fg: n.fg || n.finger || null });
    const given = currentCols.find(c => c.rxGiven);
    if (given) given.notes.forEach(n => lit(n, "pale"));
    if (rxAns && rxAns.kind === "study" && currentCols.length > 1) currentCols.forEach((c, i) => { if (i !== activeColIdx && !c.rxGiven) c.notes.forEach(n => lit(n, n.solved ? "done" : "pale")); });
    if (rxAns && rxAns.kind !== "warm") {
      if (rxAns.all && rxAns.kind === "reveal") currentCols.slice(activeColIdx + 1).forEach(c => c.notes.forEach(n => lit(n, "pale")));
      col.notes.forEach(n => lit(n, n.solved ? "ok" : "blue"));
      if (!col.notes.every(n => n.solved)) rxHeardKeys().forEach(m => { if (!col.notes.some(n => n.midi === m)) marks.set(m, { tone: "no", name: (Array.isArray(rxAns.heard) && rxHeardNames[((m % 12) + 12) % 12]) || formatMidiNoteName(m, (KEY_SIGS[getCurrentKeySigId()] || KEY_SIGS.C).type === "flat").replace(/-?\d+$/, "").replace("#", "♯").replace("b", "♭") }); });
    } else if (col.notes.length > 1) col.notes.filter(n => n.solved).forEach(n => lit(n, "ok"));   // the part of a chord heard so far
    return marks;
  }
  function rxPanel() {
    const box = rxEl("panelKeys"); if (!box || !rxPlaying) return;
    rxToolSync();
    if (!currentCols.length) { box.innerHTML = ""; box.dataset.sig = ""; return; }
    if (rxPlaying === "lesson" && rxMemRhythm) {
      box.dataset.sig = "";
      box.classList.toggle("is-rhythm", !!(rxAns && rxAns.rhythm) || rxTapping());
      if (rxAns && rxAns.rhythm) { box.innerHTML = rxAns.rhythm; box.dataset.kind = "strip"; return; }
      const kind = rxTapping() ? "tap" : "beat";
      if (box.dataset.kind !== kind || !box.firstElementChild || box.firstElementChild.dataset.beats !== String(rxBeatsShown()) || (kind === "beat" && Number(box.firstElementChild.getAttribute("width")) !== box.clientWidth)) {
        box.innerHTML = kind === "tap" ? `<button type="button" class="tap-pad" data-midi="67" data-beats="${rxBeatsShown()}"><span>Tap the rhythm here</span></button>` : rxBeatsHtml();
      }
      box.dataset.kind = kind;
      return;
    }
    box.dataset.kind = ""; box.classList.remove("is-rhythm");
    let midis = currentCols.flatMap(c => c.isLookaheadCol ? [] : c.notes.map(n => n.midi));
    midis.push(...rxHeardKeys().filter(m => Math.abs(m - midis[0]) <= 24));
    if (Math.max(...midis) - Math.min(...midis) > 43) midis = (currentCols[activeColIdx] || currentCols[0]).notes.map(n => n.midi);
    rxKeysDraw(box, rxKeyRange(midis), rxKeyMarks(), rxTapping());
  }
  function rxToolSync() {
    const s = rxMem.s, c = rxPlaying === "lesson" && s && s.cur, k = c ? c.kind : "";
    rxEl("revealBtn").classList.toggle("hidden", k === "warm" || k === "study" || !!(c && rxMemRhythm));
    rxEl("hearBtn").classList.toggle("hidden", k === "warm");
    // the big microphone button is for the first question only; after that the small one at the top does
    rxEl("mainMicCta").classList.toggle("hidden", rxHearing() || !!state.showTestStrip || sprintTotalCount > 0);
    rxEl("revealBtn").lastElementChild.textContent = rxAns && (rxAns.kind === "reveal" || rxAns.kind === "miss") && currentCols.length > 2 ? "Show all" : "Show me";
  }

  /* ---------- a chord asked for by name ---------- */
  function rxAskHtml() {
    const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur;
    if (!c || c.kind === "study" || c.done || rxAns) return "";
    const f = rxFacet(c.id), key = rxKey(c.id);
    if (f === "chy") return `<b>${rxSymHtml((RX_CHORD[key] || {}).symbol || key)}</b><span>${RX_HAND[c.pick.hand || "r"]}</span>`;
    if (f === "inv") return `<b class="is-long">${rxSymHtml(rxShortLabel(c.id))}</b><span>right hand</span>`;
    return "";
  }
  // a chord's name set as a lead sheet sets it: the letter large, its sharp or flat and any 7 raised, the m small beside it
  function rxSymHtml(name) {
    return String(name).split("/").map(p => { const m = p.match(/^([A-G])([♯♭]?)(m?)(.*)$/); return m ? `${m[1]}${m[2] ? `<sup class="ac">${m[2]}</sup>` : ""}${m[3] ? "<sub>m</sub>" : ""}${m[4] ? `<sup>${rxEsc(m[4])}</sup>` : ""}` : rxEsc(p); }).join("<i>/</i>");
  }

  /* ---------- how far through ---------- */
  function rxLessonBar() {
    const el = rxEl("stProg"), s = rxMem.s; if (!el || !s) return;
    let parts, done;
    if (s.only) { parts = [1]; done = rxOnlyDone(s); }
    else if (s.exam && (s.phase === "exam" || s.phase === "warm") && !s.block) { parts = [1]; done = s.exam.done / Math.max(1, s.exam.n); }
    else {
      parts = (s.parts && s.parts.length ? s.parts : [1]);
      done = s.ending || s.runDone ? 1 : Math.min(0.98, Math.max(s.barAt || 0, rxMemSessionSec() / Math.max(60, s.planSec || rxMemBudgetSec())));
      s.barAt = done;
    }
    const sig = parts.join();
    if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.innerHTML = parts.map(p => `<span style="flex:${p}"><i></i></span>`).join(""); }
    let at = 0;
    Array.from(el.children).forEach((sp, i) => { sp.firstElementChild.style.width = `${Math.round(100 * Math.max(0, Math.min(1, (done - at) / parts[i])))}%`; at += parts[i]; });
  }

  /* ---------- rhythm ---------- */
  function rxBeatsShown() { return rxCompound ? 6 : rxAccentEvery(); }
  // the beats of the bar take the keyboard's place: one wide key each, going down with the click
  function rxBeatsHtml() {
    const n = rxBeatsShown(), box = rxEl("panelKeys"), W = box.clientWidth || 390, H = box.clientHeight || 180, w = W / n, r = Math.min(14, w * 0.14), lip = Math.max(6, Math.min(10, H * 0.04)), size = Math.max(26, Math.min(46, H * 0.21));
    const keys = Array.from({ length: n }, (_, i) => `<g class="w" data-beat="${i}" transform="translate(${(i * w + 1.5).toFixed(2)} 0)"><path class="edge" d="${rxKeyShape(0, w - 3, H, r)}"/><path class="face" d="${rxKeyShape(0, w - 3, H - lip, r)}" style="--dn:${((H - lip * 0.3) / (H - lip)).toFixed(4)}"/><text class="bn${i === 0 || (rxCompound && i === 3) ? " is-strong" : ""}" x="${((w - 3) / 2).toFixed(1)}" y="${(H - lip - size * 0.55).toFixed(1)}" font-size="${size.toFixed(1)}">${i + 1}</text></g>`).join("");
    return `<svg class="kb beats" data-beats="${n}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${n} beats"><defs><linearGradient id="kbShade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1B2A6B" stop-opacity=".30"/><stop offset="1" stop-color="#1B2A6B" stop-opacity="0"/></linearGradient></defs>${keys}<rect class="shade" width="${W}" height="${(H * 0.08).toFixed(1)}" fill="url(#kbShade)"/></svg>`;
  }
  // called on every click of the beat: the keys count along, and count in first
  function rxBeatShow(k, countIn) {
    const keys = document.querySelectorAll("#panelKeys [data-beat]"); if (!keys.length) return;
    const n = keys.length;
    keys.forEach((d, i) => { const on = i === ((k % n) + n) % n; d.classList.toggle("is-down", on); d.dataset.tone = on ? (countIn ? "pale" : "blue") : ""; });
  }
  // where each note fell against where it belonged: rings on the beat, dots as played
  function rxRhythmStrip(pattern, times, ok) {
    if (!times || times.length < 2) return "";
    const beats = []; let at = 0;
    pattern.forEach(d => { const b = RX_BEATS[d] || 1; if (!/r$/.test(d)) beats.push(at); at += b; });
    beats.push(at);
    const n = Math.min(beats.length, times.length), click = PULSE_PRESETS[pulsePresetIdx] && PULSE_PRESETS[pulsePresetIdx].bpm > 0 ? 60000 / PULSE_PRESETS[pulsePresetIdx].bpm : 0;
    const own = (times[n - 1] - times[0]) / Math.max(0.5, beats[n - 1]), beat = click && Math.abs(own - click) / click <= 0.16 ? click : own;
    const W = 500, pad = 22, X = (b) => pad + (W - 2 * pad) * b / Math.max(1, at);
    let s = `<line x1="${pad}" x2="${W - pad}" y1="36" y2="36" stroke="#C5D0F5" stroke-width="3" stroke-linecap="round"/>`;
    for (let b = 0; b <= at + 0.01; b++) s += `<line x1="${X(b)}" x2="${X(b)}" y1="24" y2="48" stroke="#C5D0F5" stroke-width="3" stroke-linecap="round"/>`;
    for (let i = 0; i < n; i++) {
      const played = (times[i] - times[0]) / beat, off = Math.abs(played - beats[i]), good = off <= 0.2;
      s += `<circle cx="${X(beats[i])}" cy="36" r="11" fill="#fff" stroke="${RX_K[2]}" stroke-width="3"/>`
        + `<circle cx="${Math.max(8, Math.min(W - 8, X(played)))}" cy="36" r="7" fill="${good ? RX_OK : RX_NO}"/>`;
    }
    return `<svg viewBox="0 0 ${W} 72" class="r-strip" role="img" aria-label="${ok ? "Every note close to its beat" : "Some notes away from their beat"}">${s}</svg>`;
  }
  // a rhythm written small, for lists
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
  function rxTagLists(lists) {
    if (!lists.length) return "";
    return `<div class="lists">${lists.map(([label, ids, cls]) => `<div><h3>${rxEsc(label)}</h3><div class="tags">${ids.slice(0, 24).map(id => rxTag(id, cls)).join("")}${ids.length > 24 ? `<span class="tag t0">and ${ids.length - 24} more</span>` : ""}</div></div>`).join("")}</div>`;
  }

  /* ---------- Today ---------- */
  // a lesson begun before midnight is finished as the same lesson
  function rxMemStale() { const s = rxMem.s; return !s || (s.date !== rxMemToday() && (s.ending || !s.startedAt || Date.now() - s.startedAt > 2 * 3600000)); }
  // what could be new today: the groups open now, and the ones that open once today's reviews are passed
  function rxNewAhead(due) {
    const out = [], will = (id) => rxPeak(id) >= 2 || (rxSt(id) && due.has(id));
    RX_TRACKS.filter(tr => !rxTrackDone(tr) && rxTrackOpen(tr)).forEach(tr => {
      const seen = new Set();
      RX_GROUPS.filter(g => g.track === tr).forEach((g, i, all) => {
        const f = rxFacet(g.items[0]); if (seen.has(f)) return;
        const left = g.items.filter(id => !rxSt(id)); if (!left.length) return;
        seen.add(f);
        const same = all.filter(x => rxFacet(x.items[0]) === f), prev = same[same.indexOf(g) - 1];
        const needs = g.needs.concat(...g.items.map(rxItemNeeds)).every(([id, s]) => rxNeedMet(id, s));
        if (rxGroupOpen(g) || (needs && (!prev || prev.items.every(will)))) out.push(...left);
      });
    });
    return out;
  }
  /* What today holds, and about how long it takes: what is due, what is new, and the speed work that fills the rest.
     Early on there may be too little to fill the time, and the page says so rather than promising more. */
  function rxPlanToday() {
    const m = rxM(), now = Date.now(), today = rxMemToday(), ex = rxExamToday();
    const inExam = ex && ex !== "final" ? new Set(rxTrackItems(ex)) : new Set();
    const due = rxDueIds(now).filter(id => RX_GROUP_OF[id] && !inExam.has(id));
    const used = (m.daily && m.daily.date === today && m.daily.byBlock) || {};
    const fresh = {}, ahead = rxNewAhead(new Set(due));
    RX_BLOCKS.forEach(b => { fresh[b] = Math.min(Math.max(0, rxBlockCap(b, ahead) - (used[b] || 0)), ahead.filter(id => rxBlockOf(id) === b).length); });
    const news = Math.min(RX_BLOCKS.reduce((a, b) => a + fresh[b], 0), Math.max(0, rxDayCap(true) - rxNewToday()));
    const each = rxPace(), budget = rxLessonMins() * 60, need = {};
    let again = 0;
    RX_BLOCKS.forEach(b => {
      // whatever is held overnight today joins the speed work as well as what is free already
      const d = due.filter(id => rxBlockOf(id) === b), pool = rxSpeedPool(b).length + d.filter(id => rxStage(id) === 1).length + fresh[b];
      need[b] = d.length * each[b] * 1.4 + fresh[b] * each[b] * 6 + (pool >= RX_SPEED_MIN[b] ? pool * RX_SPEED_CAP[b] * each[b] * 0.8 : 0);
      if (b !== "rhythm" && pool >= RX_SPEED_MIN[b]) again += pool * 4 * each[b];
    });
    const run = rxKnownPositions(2).length >= 8 ? 90 : 0, exam = ex ? (ex === "final" ? RX_FINAL_N : rxTrackItems(ex).length) * (ex === "rhythm" || ex === "scales" ? 9 : 4) : 0;
    const live = RX_BLOCKS.filter(b => need[b] > 0), tot = live.reduce((a, b) => a + RX_BLOCK_SHARE[b], 0) || 1;
    const sec = Math.min(rxMemBudgetSec(), Math.max(60, live.reduce((a, b) => a + need[b], 0) + again));
    // an exam runs to its end; the rest of the lesson takes whatever time that leaves
    const total = Math.max(exam + (exam ? run : 0), Math.min(budget, exam + sec + run));
    return { ex, due: due.length, news, sec, mins: total >= budget * 0.8 ? Math.max(rxLessonMins(), Math.round(total / 60)) : Math.max(2, Math.round(total / 60)), short: total < budget * 0.8, parts: live.map(b => Math.round(100 * RX_BLOCK_SHARE[b] / tot) / 100) };
  }
  /* The octave you are filling in. Seven tracks, seven white keys: each fills from its front edge as its items are learned,
     darkest where they have held the longest. now: ids moved up in the lesson just finished, shown in green. */
  const RX_KEY_NAME = { notes: "Notes", rhythm: "Rhythm", chords: "Chords", scales: "Scales", accidentals: "Sharps", intervals: "Intervals", keys: "Keys" };
  function rxOctave(el, now) {
    const W = el.clientWidth || 360, H = el.clientHeight || 230, ww = W / 7, gap = ww < 70 ? 2.4 : 3, r = Math.min(13, ww * 0.19), lip = Math.max(6, Math.min(10, H * 0.034)), Hf = H - lip;
    const bw = ww * 0.6, bh = H * 0.56, size = Math.max(12.5, Math.min(17, ww * 0.245)), big = size * 1.6, cap = big * 0.72, foot = Hf - size * 1.75, id = el.id, f = (v) => v.toFixed(1);
    let defs = "", keys = "", sharps = "";
    RX_TRACKS.forEach((tr, i) => {
      const ids = rxTrackItems(tr), n = [0, 0, 0, 0, 0], w = ww - gap, x = i * ww + gap / 2; ids.forEach(q => n[rxStage(q)]++);
      const met = ids.length - n[0], per = foot / ids.length, up = now ? ids.filter(q => now.has(q)).length : 0, base = n[4] ? 4 : n[3] ? 3 : n[2] ? 2 : n[1] ? 1 : 0;
      // the name stands on the foot of the key; the sound fills the key from there up, and the count rides on top of it
      let y = foot, fill = base ? `<rect y="${f(foot)}" width="${f(w)}" height="${f(Hf - foot)}" fill="${RX_K[base]}"/>` : "", dark = base >= 3 ? foot : Hf;
      [4, 3, 2, 1].forEach(k => { if (!n[k]) return; const h = Math.max(3, n[k] * per); y -= h; fill += `<rect y="${f(y)}" width="${f(w)}" height="${f(h + 0.6)}" fill="${RX_K[k]}"/>`; if (k >= 3) dark = y; });
      if (up) fill += `<rect class="up" y="${f(y)}" width="${f(w)}" height="${f(Math.max(4, up * per))}" fill="#1F9D61"/>`;
      const slim = String(met).length * big * 0.6 < ww - bw - 4, lid = slim ? H * 0.08 : bh + 5;   // a slim number fits between the black keys too
      const above = y - size * 0.45 - cap > lid, ny = above ? y - size * 0.45 : Math.min(foot - size * 0.3, Math.max(y + (up ? 3 : 0), slim ? 0 : bh) + cap + size * 0.6);
      const words = (c) => `<text class="ob" x="${f(w / 2)}" y="${f(ny)}" font-size="${f(big)}" fill="${c}">${met || ""}</text><text class="on" x="${f(w / 2)}" y="${f(Hf - size * 0.6)}" font-size="${f(size)}" fill="${c}">${RX_KEY_NAME[tr]}</text>`;
      defs += `<clipPath id="${id}f${i}"><path d="${rxKeyShape(0, w, Hf, r)}"/></clipPath><clipPath id="${id}d${i}"><rect y="${f(dark)}" width="${f(w)}" height="${f(Hf - dark)}"/></clipPath>`;
      keys += `<g data-track="${tr}" transform="translate(${x.toFixed(2)} 0)"><title>${RX_TRACK_NAME[tr]}: ${met} of ${ids.length} so far, ${n[4]} memorized</title><path d="${rxKeyShape(0, w, H, r)}" fill="${["#C3D1F8", "#8FA8EA", "#5272D2", "#1E3CAE", "#121F50"][base]}"/><path d="${rxKeyShape(0, w, Hf, r)}" fill="#fff"/><g clip-path="url(#${id}f${i})"><g class="fill">${fill}</g></g>${words(met ? RX_INK : "#625E69")}${dark < Hf ? `<g clip-path="url(#${id}d${i})">${words("#fff")}</g>` : ""}</g>`;
      if (i !== 2 && i !== 6) sharps += `<g transform="translate(${((i + 1) * ww - bw / 2).toFixed(2)} 0)"><path d="${rxKeyShape(-2, bw + 4, bh + 5, r * 0.7 + 1)}" fill="#1B2A6B" opacity=".16"/><path d="${rxKeyShape(0, bw, bh, r * 0.7)}" fill="#1B2A6B"/><path d="${rxKeyShape(bw * 0.13, bw * 0.74, bh - Math.max(8, bh * 0.07), r * 0.5)}" fill="#34468F"/></g>`;
    });
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${RX_TRACKS.map(tr => `${RX_TRACK_NAME[tr]}: ${rxTrackItems(tr).filter(q => rxStage(q)).length} of ${rxTrackItems(tr).length}`).join(". ")}"><defs>${defs}<linearGradient id="${id}s" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1B2A6B" stop-opacity=".26"/><stop offset="1" stop-color="#1B2A6B" stop-opacity="0"/></linearGradient></defs>${keys}<rect width="${W}" height="${(H * 0.07).toFixed(1)}" fill="url(#${id}s)" pointer-events="none"/><g pointer-events="none">${sharps}</g></svg>`;
  }
  /* A page of music, the way it is printed: as many bars to a line as fit, spaced by how much is in them, eighth notes
     joined by beams, the time signature once at the start and a bar number at the head of each line.
     opt: size on a phone, now (the bar you are on), onBar(i) when one is tapped, color(k, column) for the marks after a take. */
  function rxEngrave(box, piece, idxs, opt) {
    const VF = window.Vex && window.Vex.Flow; box.innerHTML = ""; if (!VF || !idxs.length) return;
    const W = Math.max(280, box.clientWidth || 340), k = W < 560 ? opt.size || 0.72 : W < 900 ? 0.9 : 1, width = W / k, L = 15, gap = 94;
    const m = rxMeterOf(piece), ks = KEY_SIGS[piece.ks] || KEY_SIGS.C, vexKs = ks.vex && ks.vex !== "C" && ks.vex !== "Am" ? ks.vex : null;
    const head = 46 + ((ks.trebleD && ks.trebleD.length) || 0) * 11, soft = VF.Voice.Mode.SOFT, last = piece.bars.length - 1;
    const bars = idxs.map((bi, n) => {
      const cols = rxMarkBar(buildSinglePieceBarCols(piece.bars[bi], false), piece, bi), fingers = [];
      const rs = rxStaffTickables(VF, cols, (clef, notes, col, cIdx, dur) => {
        const sn = new VF.StaveNote({ clef, keys: notes.map(x => x.key), duration: dur, auto_stem: true }), c = opt.color && opt.color(n, col.rxCi != null ? col.rxCi : cIdx);
        notes.forEach((x, i) => { if (x.explicitAcc) sn.addModifier(new VF.Accidental(x.explicitAcc), i); });
        rxDots(VF, sn, dur);
        const main = c ? c.main : RX_INK; sn.setStyle({ fillStyle: main, strokeStyle: main });
        if (c) notes.forEach((x, i) => { const own = c.of(x.midi); if (own) sn.setKeyStyle(i, { fillStyle: own, strokeStyle: own }); });
        if (notes.length === 1 && notes[0].finger) fingers.push({ sn, clef, finger: notes[0].finger, color: "#5F5B69" });
        return sn;
      });
      const voice = (list) => new VF.Voice({ num_beats: 4, beat_value: 4 }).setMode(soft).addTickables(list), tv = voice(rs.t), bv = voice(rs.b), fmt = new VF.Formatter();
      fmt.joinVoices([tv]).joinVoices([bv]);
      return { bi, rs, tv, bv, fmt, fingers, need: Math.max(38 + 25 * new Set(cols.map(c => c.rxAt)).size, fmt.preCalculateMinTotalWidth([tv, bv]) * 1.06 + 26) };
    });
    // lines: as few as will hold the bars, and among those the split that fills them most evenly
    const room = width - L - 3, N = bars.length, leadOf = (i) => head + (bars[i].bi === 0 && m.ts ? 24 : 0), best = [[0, 0, -1]];
    for (let e = 1; e <= N; e++) {
      let sum = 0, top = null;
      for (let i = e - 1; i >= 0 && e - i <= 6; i--) {
        sum += bars[i].need; const all = sum + leadOf(i); if (all > room && i < e - 1) break;
        const c = [best[i][0] + 1, best[i][1] + Math.pow(Math.max(0, 1 - all / room), 2), i];
        if (!top || c[0] < top[0] || (c[0] === top[0] && c[1] < top[1])) top = c;
      }
      best[e] = top;
    }
    const lines = []; for (let e = N; e > 0; e = best[e][2]) { const i = best[e][2], own = bars.slice(i, e), lead = leadOf(i); lines.unshift({ bars: own, lead, sum: lead + own.reduce((t, x) => t + x.need, 0) }); }
    lines.forEach((l) => {
      const div = document.createElement("div"); div.className = "page-line"; box.appendChild(div);
      const rend = new VF.Renderer(div, VF.Renderer.Backends.SVG); rend.resize(width, 260);
      const ctx = rend.getContext(), natural = l.sum - l.lead, spread = l.sum < room * 0.5 ? 1.5 : (room - l.lead) / natural;
      let x = L; const at = [];
      l.bars.forEach((b, i) => {
        const w = b.need * spread + (i ? 0 : l.lead), o = { fill_style: RX_LINE }, T = new VF.Stave(x, 26, w, o), B = new VF.Stave(x, 26 + gap, w, o);
        if (!i) {
          T.addClef("treble"); B.addClef("bass");
          if (vexKs) { T.addKeySignature(vexKs); B.addKeySignature(vexKs); }
          if (b.bi === 0 && m.ts) { T.addTimeSignature(m.ts); B.addTimeSignature(m.ts); }
        }
        ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK);
        T.setContext(ctx).draw(); B.setContext(ctx).draw();
        const join = (kind) => new VF.StaveConnector(T, B).setType(VF.StaveConnector.type[kind]).setContext(ctx).draw();
        if (!i) { join("BRACE"); join("SINGLE_LEFT"); }
        join(b.bi === last ? "BOLD_DOUBLE_RIGHT" : "SINGLE_RIGHT");
        const from = Math.max(T.getNoteStartX(), B.getNoteStartX()) + (i ? 4 : 0); T.setNoteStartX(from); B.setNoteStartX(from);
        b.fmt.format([b.tv, b.bv], Math.max(20, x + w - from - 20));
        b.tv.draw(ctx, T); b.bv.draw(ctx, B);
        rxDrawStaffExtras(VF, ctx, b.rs, T, B, !opt.color ? null : (own) => { const cs = own.map(c => { const r = opt.color(idxs.indexOf(b.bi), c); return r ? r.main : RX_INK; }); return cs.every(c => c === cs[0]) ? cs[0] : RX_INK; });
        rxDrawFingers(ctx, b.fingers, 12.5);
        at.push({ bi: b.bi, x: i ? x : L, w });
        x += w;
      });
      const svg = div.querySelector("svg"), ns = "http://www.w3.org/2000/svg";
      let top = 20, bot = 26 + gap + 84;
      try { svg.querySelectorAll("path,rect,text").forEach(el => { const q = el.getBBox(); if (q.width || q.height) { top = Math.min(top, q.y); bot = Math.max(bot, q.y + q.height); } }); } catch (_) {}
      const y0 = Math.floor(top - 14), h = Math.ceil(bot - y0 + 6), num = document.createElementNS(ns, "text");
      num.setAttribute("x", L + 1); num.setAttribute("y", y0 + 11); num.setAttribute("class", "page-num"); num.textContent = l.bars[0].bi + 1; svg.appendChild(num);
      if (opt.onBar) at.forEach(b => {
        const r = document.createElementNS(ns, "rect"), now = b.bi === opt.now;
        Object.entries({ x: b.x + 1.5, y: y0 + 16, width: b.w - 3, height: h - 18, rx: 10, class: "page-bar" + (now ? " is-now" : ""), role: "button", tabindex: 0, "aria-label": `Bar ${b.bi + 1}${now ? ", where you are" : ""}` }).forEach(([a, v]) => r.setAttribute(a, v));
        r.addEventListener("click", () => opt.onBar(b.bi));
        r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opt.onBar(b.bi); } });
        svg.insertBefore(r, svg.firstChild);
      });
      svg.setAttribute("viewBox", `0 ${y0} ${width.toFixed(1)} ${h}`); svg.removeAttribute("width"); svg.removeAttribute("height"); svg.style.width = "100%"; svg.style.height = "auto";
    });
  }
  /* Every note Reflex teaches, low to high on each staff. White is still to come; blue deepens as a note holds overnight,
     for a week, and once it is memorized. Beyond the staff, each ledger line runs on for as long as there are notes that need it. */
  function rxStaffPicture(el) {
    const w = Math.max(300, Math.min(1000, el.clientWidth || 350)), sp = w < 420 ? 8.4 : w < 600 ? 10 : w < 760 ? 12 : 13.4, half = sp / 2;
    const notes = RX_GROUPS.filter(g => g.track === "notes").flatMap(g => g.items).map(id => ({ id, p: POS_BY_ID[rxKey(id)] })).filter(x => x.p);
    const on = (clef) => notes.filter(x => x.p.clef === clef).sort((a, b) => a.p.d - b.p.d), tre = on("treble"), bas = on("bass");
    const top = tre[tre.length - 1].p.d, low = tre[0].p.d, high = bas[bas.length - 1].p.d, deep = bas[0].p.d;
    const yT = (top + 2) * half, yB = yT - low * half + high * half + sp * 2.6, h = yB - deep * half + sp;   // where middle C sits on each side
    const clefW = sp * 4.1, nw = 1.18 * sp, f = (v) => v.toFixed(1), hits = [];
    let lines = "", heads = "";
    const line = (x1, x2, y, c) => { lines += `<line x1="${f(x1)}" x2="${f(x2)}" y1="${f(y)}" y2="${f(y)}" stroke="${c}"/>`; };
    const plot = (list, y0, lo, hi) => {
      for (let d = lo; d <= hi; d += 2) line(0, w, y0 - d * half, "#A3AFD6");
      const dx = (w - clefW - nw - 2) / (list.length - 1), X = (i) => clefW + i * dx;
      for (let d = lo - 2; d >= list[0].p.d; d -= 2) { let k = 0; while (k < list.length && list[k].p.d <= d) k++; line(X(0) - 3, X(k - 1) + nw + 3, y0 - d * half, "#C6D0EE"); }
      for (let d = hi + 2; d <= list[list.length - 1].p.d; d += 2) { const k = list.findIndex(n => n.p.d >= d); line(X(k) - 3, w, y0 - d * half, "#C6D0EE"); }
      list.forEach((n, i) => {
        const x = X(i), y = y0 - n.p.d * half, st = rxStage(n.id);
        heads += rxG("noteheadBlack", x, y, sp / 10 * 1.04, RX_K[st], st ? ` data-note="${n.id}"` : ` data-note="${n.id}" stroke="#8FA3E2" stroke-width="${(1.25 / sp * 10).toFixed(2)}"`);
        hits.push(`<rect class="hit${rxPicked.has(n.id) ? " is-pick" : ""}" data-note="${n.id}" x="${f(x + nw / 2 - dx / 2)}" y="${f(y - sp * 1.8)}" width="${f(dx)}" height="${f(sp * 3.6)}" rx="${f(dx / 2)}"/>`);
      });
    };
    plot(tre, yT, 2, 10); plot(bas, yB, -10, -2);
    lines += `<line x1=".8" x2=".8" y1="${f(yT - 10 * half)}" y2="${f(yB + 10 * half)}" stroke="#A3AFD6" stroke-width="1.6"/>`;
    el.innerHTML = `<svg viewBox="0 0 ${w} ${Math.ceil(h)}" role="img" aria-label="The ${notes.length} notes on the staff, coloured by how well you know them">${lines}${rxG("gClef", sp * 0.6, yT - 4 * half, sp / 10, RX_INK)}${rxG("fClef", sp * 0.7, yB + 4 * half, sp / 10, RX_INK)}${heads}${hits.join("")}</svg>`;
  }
  function rxCounts() {
    const ids = RX_TRACKS.flatMap(rxTrackItems);
    return { all: ids.length, known: ids.filter(id => rxStage(id) === 4).length, met: ids.filter(id => rxStage(id) >= 1).length };
  }
  function rxRenderToday() {
    const d = new Date(), s = rxMem.s, now = Date.now();
    const going = !!(s && !rxMemStale() && !s.ending && s.n > 0);
    const done = !going && Array.isArray(state.guidedHistory) && state.guidedHistory.some(h => h && !h.only && h.date === rxMemToday());
    const plan = rxPlanToday(), c = rxCounts();
    rxEl("tdDay").textContent = d.toLocaleDateString("en-US", { weekday: "long" });
    rxEl("tdMins").textContent = done ? "" : going ? `${Math.max(1, Math.round((s.planSec || rxMemBudgetSec()) / 60 - rxMemSessionSec() / 60))} minutes left` : plan.short ? `about ${plan.mins} minutes` : `${plan.mins} minutes`;
    rxOctave(rxEl("tdOctave"));
    rxEl("tdBig").textContent = c.met || c.all;
    rxEl("tdKnown").innerHTML = !c.met ? "to learn by heart: notes, rhythm, chords and scales" : c.known ? `of ${c.all} so far, <b>${c.known} memorized</b>` : `of ${c.all} so far. Hold one for four weeks and it’s memorized.`;
    const next = Object.keys(rxM().items).filter(id => RX_GROUP_OF[id]).map(id => rxM().items[id].due || Infinity).filter(t => t > now).sort((a, b) => a - b)[0];
    let work;
    if (done) work = "Done for today";
    else if (plan.ex) work = `Today: the ${rxExamName(plan.ex)}`;
    else work = [plan.due ? `${plan.due} to review` : "", plan.news ? `${plan.news} new` : ""].filter(Boolean).join(", ") || "Nothing due. Speed work only.";
    rxEl("tdWork").textContent = work;
    rxEl("tdStart").textContent = going ? "Continue" : done ? "Practice more" : "Start";
    rxEl("tdStart").classList.toggle("is-soft", done);
    let note = "";
    const ios = /iPhone|iPad/.test(navigator.userAgent), alone = !!navigator.standalone || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (done && next && next < Infinity) note = `Next review ${rxWhen(next)}.`;
    else if (ios && !alone && !RX_TRIAL && !rxHasProgress()) note = "Do you use Reflex from your Home Screen? Your progress is in there. This page keeps its own, and Settings can copy it across.";
    rxEl("tdNote").textContent = note;
    rxEl("tdWeek").innerHTML = rxWeekHtml(d);
    if (RX_TRIAL) rxTrialNote();
  }
  /* ---------- the trial copy ---------- */
  function rxTrialNote() {
    const el = rxEl("tdTrial"); el.classList.remove("hidden");
    el.innerHTML = state.sample ? `This is sample progress, to look around with. <button type="button" class="link" data-trial="clear">Clear it</button>`
      : rxHasProgress() ? "The new Reflex, to try. Your current one hasn’t changed, and it keeps its own record."
      : `The new Reflex, to try. It found no progress in this browser. <button type="button" class="link" data-trial="sample">Look around with sample progress</button>`;
    el.onclick = e => { const b = e.target.closest("[data-trial]"); if (b) rxSample(b.dataset.trial === "sample"); };
  }
  // sample progress is eight weeks of lessons with some days missed, moved in time so that the last of them was yesterday
  async function rxSample(on) {
    try {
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
  // this week, Monday to Sunday: minutes played against that day's length
  function rxWeekHtml(d) {
    const log = rxTeacher().practiceLog || {}, mon = new Date(d); mon.setHours(12, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const today = formatLocalISODate(d); let sum = 0, aim = 0;
    const days = Array.from({ length: 7 }, (_, i) => {
      const x = new Date(mon); x.setDate(mon.getDate() + i);
      const iso = formatLocalISODate(x), min = (log[iso] || 0) / 60, goal = Number(state.dailySessionMins) || rxWeekMins(x), f = Math.min(1, min / goal), C = 2 * Math.PI * 19;
      sum += min; aim += goal;
      return `<svg class="wk${iso === today ? " is-today" : iso > today ? " is-later" : ""}" viewBox="0 0 46 46" role="img" aria-label="${x.toLocaleDateString("en-US", { weekday: "long" })}: ${Math.round(min)} minutes"><circle class="bg" cx="23" cy="23" r="23"/><circle class="tr" cx="23" cy="23" r="19"/>${f > 0.01 ? `<circle class="ar" cx="23" cy="23" r="19" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 23 23)"/>` : ""}<text x="23" y="28.4">${x.toLocaleDateString("en-US", { weekday: "narrow" })}</text></svg>`;
    }).join("");
    rxEl("tdWeekSum").innerHTML = `<b>${Math.round(sum)}</b> of ${aim} min`;
    return days;
  }

  /* ---------- Practice ---------- */
  // a piece goes by the name it has in the list
  function rxPieceName(id) {
    const o = Array.from(rxEl("pieceSelect").options).find(x => x.value === id), p = BEGINNER_PIECES[id] || {};
    return o ? o.textContent.replace(/ \(\d+ Bars\)$/, "") : String(p.name || "Piece").replace(/^\d+\.\s*/, "");
  }
  /* The cards are close-ups of a page of music, each running off the edges of its card. */
  function rxCardPics() {
    const T = 38, y = (d) => T + 40 - (d - 2) * 5, ink = RX_INK, W = 176;
    const page = (extra) => [0, 1, 2, 3, 4].map(k => `<rect x="-60" y="${T + k * 10 - 0.5}" width="300" height="1" fill="#93A2D6"/>`).join("") + (extra || "");
    const pic = (body) => `<svg viewBox="0 0 ${W} 112" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
    const head = (x, d, c, open) => rxG(open ? "noteheadHalf" : "noteheadBlack", x, y(d), 1, c) + (d <= 0 ? `<rect x="${x - 4}" y="${y(0) - 0.6}" width="20" height="1.2" fill="${c}"/>` : "");
    const stem = (x, from, to, c) => `<rect x="${(x - 0.7).toFixed(1)}" y="${Math.min(from, to).toFixed(1)}" width="1.4" height="${Math.abs(to - from).toFixed(1)}" fill="${c}"/>`;
    // notes joined by a beam, stems up: [x, step] for each
    const beamed = (list, c) => {
      const [xa, da] = list[0], [xb, db] = list[list.length - 1], up = Math.min(...list.map(([, d]) => y(d))) - 26, ya = Math.min(y(da) - 30, up + (db > da ? 6 : 0)), yb = Math.min(y(db) - 26, up), at = (x) => ya + (yb - ya) * (x - xa) / (xb - xa);
      return list.map(([x, d]) => head(x, d, c) + stem(x + 11.4, y(d) - 1.6, at(x) + 2, c)).join("") + `<path d="M${xa + 10.7} ${ya}L${xb + 12.1} ${yb}v5L${xa + 10.7} ${ya + 5}z" fill="${c}"/>`;
    };
    const one = (x, d, c, open) => head(x, d, c, open) + (d >= 6 ? stem(x + 0.7, y(d) + 1.6, y(d) + 34, c) : stem(x + 11.4, y(d) - 1.6, y(d) - 34, c));
    const chord = (x, ds, c) => ds.map(d => head(x, d, c)).join("") + stem(x + 11.4, y(ds[0]) - 1.6, y(ds[ds.length - 1]) - 32, c);
    const bar = (x) => `<rect x="${x}" y="${T - 0.5}" width="1.2" height="41" fill="#93A2D6"/>`;
    return {
      notes: pic(page() + rxG("gClef", 14, y(4), 1, ink) + rxG("noteheadWhole", 92, y(5), 1.02, RX_BLUE)),
      scales: pic(page() + beamed([[8, 0], [29, 1], [50, 2], [71, 3]], ink) + beamed([[96, 4], [117, 5], [138, 6], [159, 7]], RX_BLUE)),
      chords: pic(page() + chord(24, [0, 2, 4], ink) + chord(80, [3, 5, 7], RX_BLUE) + chord(136, [4, 6, 8], ink)),
      pieces: pic(page(bar(112)) + one(6, 8, ink) + beamed([[32, 4], [51, 5], [70, 6], [89, 7]], ink) + one(122, 8, RX_BLUE) + one(148, 4, ink)),
      rhythm: pic(page() + one(14, 4, ink) + beamed([[50, 4], [74, 4]], RX_BLUE) + one(108, 4, ink) + one(146, 4, ink, true)),
      accidentals: pic(page() + rxG("sharp", 30, y(6), 1, ink) + rxG("noteheadWhole", 44, y(6), 1.02, ink) + rxG("flat", 104, y(5), 1, RX_BLUE) + rxG("noteheadWhole", 117, y(5), 1.02, RX_BLUE)),
      intervals: pic(page() + chord(24, [2, 4], ink) + chord(80, [2, 6], RX_BLUE) + chord(136, [1, 8], ink)),
      keys: pic(page() + rxG("gClef", 14, y(4), 1, ink) + rxG("sharp", 62, y(10), 1, RX_BLUE) + rxG("sharp", 78, y(7), 1, RX_BLUE) + rxG("sharp", 94, y(11), 1, RX_BLUE))
    };
  }
  function rxRenderPractice() {
    const pics = rxCardPics(), topics = ["notes", "chords", "scales", "rhythm", "accidentals", "intervals", "keys"];
    rxEl("topicCards").innerHTML = topics.map(tr => { const ids = rxTrackItems(tr), met = ids.filter(id => rxSt(id)).length; return `<button type="button" class="card" data-topic="${tr}"><span class="card-pic">${pics[tr]}</span><span class="card-name">${rxEsc(RX_TRACK_NAME[tr])}</span><span class="card-sub">${met ? `${met} of ${ids.length} learned` : `${ids.length} to learn`}</span>${rxStageBar(ids)}</button>`; }).join("")
      + `<button type="button" class="card" data-topic="pieces"><span class="card-pic">${pics.pieces}</span><span class="card-name">Pieces</span><span class="card-sub">${rxEsc(rxPieceName(state.pieceId))}</span></button>`;
    const ids = rxLearningNotes();
    rxEl("weakBtn").classList.toggle("hidden", ids.length < 3);
    rxEl("weakSub").textContent = `${ids.length} notes from your lessons`;
  }
  function rxLearningNotes() { const m = rxM(); return Object.keys(m.items).filter(id => rxFacet(id) === "note" && (m.items[id].stage || 1) <= 2 && !rxResting(id) && state.noteStats[rxKey(id)]).map(rxKey); }
  function rxPracticeLearning() { state.notesStyle = "single"; document.querySelectorAll("#notesStyleGroup .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.nstyle === "single")); rxOpenDrill("notes", { only: rxLearningNotes() }); }

  /* ---------- Settings ---------- */
  function rxRenderSettings() {
    const t = rxTeacher(), last = t.lastBackup || 0, days = last ? Math.floor((Date.now() - last) / 86400000) : null;
    rxEl("minsHelp").textContent = rxLinkMins ? `Set to ${rxLinkMins} minutes by the link you opened` : Number(state.dailySessionMins) ? `Every day` : `Up to ${rxWeekMins(new Date())} minutes today`;
    rxEl("backupHelp").textContent = days === null ? "Not saved from this device yet" : days === 0 ? "Saved today" : days === 1 ? "Saved yesterday" : `Saved ${days} days ago`;
    rxEl("remHelp").textContent = t.reminderTime ? `Added for ${rxClock(t.reminderTime)}` : "Adds a repeating event to your calendar";
    rxEl("rxVersionTag").textContent = APP_BUILD_VERSION;
  }
  function rxClock(hhmm) { const [h, m] = hhmm.split(":").map(Number), d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }

  /* ---------- the landmark notes ---------- */
  function renderSevenLandmarksChartSvg() {
    const el = rxEl("landmarksSvgChart"); if (!el) return;
    const narrow = (el.clientWidth || 340) < 460, W = narrow ? 350 : 560, sp = narrow ? 12 : 13, half = sp / 2, y0 = 16 + 14 * half, L = "#AEB7D6";
    const y = (d) => y0 - d * half;
    let s = "";
    [10, 8, 6, 4, 2, -2, -4, -6, -8, -10].forEach(d => { s += `<line x1="0" x2="${W}" y1="${y(d)}" y2="${y(d)}" stroke="${L}"/>`; });
    s += rxG("gClef", 4, y(4), sp / 10, RX_INK) + rxG("fClef", 5, y(-4), sp / 10, RX_INK);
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
    const n = [0, 0, 0, 0, 0]; ids.forEach(id => n[rxStage(id)]++);
    return `<span class="bar" role="img" aria-label="${n[4]} of ${ids.length} memorized">${[4, 3, 2, 1].map(k => n[k] ? `<i style="width:${100 * n[k] / ids.length}%;background:${RX_K[k]}"></i>` : "").join("")}</span>`;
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
        const st = rxStage(`sc:${k}${h}`);
        s += `<path d="M${pt(r0, a0)}L${pt(r1, a0)}A${r1} ${r1} 0 0 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z" data-id="sc:${k}${h}" fill="${st ? RX_K[st] : "#fff"}"${st ? "" : ' stroke="#C5D0F5" stroke-width="1.2"'}><title>${rxEsc(rxLabel(`sc:${k}${h}`))}: ${RX_STAGE_NAME[st]}</title></path>`;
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
  function rxHead(tr) { const t = rxTrackState(tr); return `<div class="pg-h"><h2>${rxEsc(RX_TRACK_NAME[tr])}</h2><span>${t.mem} of ${t.tot} memorized</span></div>`; }
  let rxPg = "stats";
  function rxRenderProgress() {
    document.querySelectorAll("#pgSeg [data-pg]").forEach(b => { const on = b.dataset.pg === rxPg; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
    rxEl("statsBox").classList.toggle("hidden", rxPg !== "stats"); rxEl("practicePlanProgressBox").classList.toggle("hidden", rxPg === "stats");
    if (rxPg === "stats") rxRenderStats(); else rxRenderKnown();
  }
  function rxRenderKnown() {
    const box = rxEl("practicePlanProgressBox"), m = rxM();
    const all = RX_TRACKS.flatMap(rxTrackItems), known = all.filter(id => rxStage(id) === 4).length, way = all.filter(id => rxStage(id) >= 1 && rxStage(id) <= 3).length;
    const G = (tr, f) => RX_GROUPS.filter(g => g.track === tr && (!f || f(g)));
    const chordSq = (id, label) => { const st = rxStage(id); return `<span class="sq t${st}" title="${rxEsc(rxLabel(id))}: ${RX_STAGE_NAME[st]}">${rxEsc(label)}</span>`; };
    const roots = ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"], minors = ["Am", "Em", "Bm", "F#m", "C#m", "G#m", "Ebm", "Bbm", "Fm", "Cm", "Gm", "Dm"], sevens = ["C7", "G7", "D7", "A7", "E7", "B7", "F#7", "Db7", "Ab7", "Eb7", "Bb7", "F7"];
    const row = (list) => `<div class="grid-ch">${list.filter(k => RX_CHORD[k]).map(k => chordSq("chy:" + k, RX_CHORD[k].symbol)).join("")}</div>`;
    const more = (label, body) => `<details class="pg-more"><summary>${label}</summary>${body}</details>`;
    const exam = (tr) => { const x = rxExamLine(tr); return x ? `<p class="pg-pick">${rxEsc(x)}</p>` : ""; };
    const simple = (tr) => `<section class="pg">${rxHead(tr)}${exam(tr)}${rxStageBar(rxTrackItems(tr)).replace('class="bar"', 'class="bar bar-big"')}${more("See every group", rxGroupLines(G(tr)))}</section>`;
    const f = rxExam("final"), certs = RX_TRACKS.filter(tr => m.cert[tr]).length;
    box.innerHTML = `
      <div class="pg-sum"><div><b>${known}</b>of ${all.length} memorized</div><div><b>${way}</b>on the way</div><div><b>${all.length - known - way}</b>to come</div></div>
      <div class="pg-key"><span><i style="background:#fff;box-shadow:inset 0 0 0 1.5px #93A5DF"></i>to come</span><span><i style="background:${RX_K[1]}"></i>learning</span><span><i style="background:${RX_K[2]}"></i>held overnight</span><span><i style="background:${RX_K[3]}"></i>held a week</span><span><i style="background:${RX_K[4]}"></i>memorized</span></div>
      <section class="pg pg-first">${rxHead("notes")}${exam("notes")}<div id="pgStaff" class="pg-staff"></div><p class="pg-pick" id="pgPick">Tap a note to see how it’s going.</p>${more("See every group", rxGroupLines(G("notes")))}</section>
      <div class="pg-two">
        <section class="pg">${rxHead("scales")}${exam("scales")}${rxScaleRing()}<p class="pg-sub">Harmonic minors</p><div class="grid-ch">${["Am_harm", "Em_harm", "Dm_harm", "Cm_harm"].map(k => { const ids = [`sc:${k}`, `sc:${k}|l`, `sc:${k}|b`], st = Math.min(...ids.map(rxStage)); return `<span class="sq t${st}" title="Right, left and together: ${ids.map(x => RX_STAGE_NAME[rxStage(x)]).join(", ")}">${k[0]}m</span>`; }).join("")}</div></section>
        <section class="pg">${rxHead("chords")}${exam("chords")}<p class="pg-sub">Major</p>${row(roots)}<p class="pg-sub">Minor</p>${row(minors)}<p class="pg-sub">Sevenths</p>${row(sevens)}${more("On the staff, inversions, and by ear", rxGroupLines(G("chords", g => rxFacet(g.items[0]) !== "chy")))}</section>
      </div>
      <section class="pg">${rxHead("rhythm")}${exam("rhythm")}<div class="lines">${G("rhythm").map(g => { const met = g.items.some(id => rxSt(id)); return `<div class="line${met ? "" : " is-off"}"><span class="line-r"><span class="line-g">${rxRhythmGlyphs(rxKey(g.items[/\|w$/.test(g.items[0]) ? 1 : 0]).split("|")[1])}</span><span>${rxEsc(g.title)}</span></span>${rxStageBar(g.items)}</div>`; }).join("")}</div></section>
      <div class="pg-three">${["accidentals", "intervals", "keys"].map(simple).join("")}</div>
      <section class="pg"><div class="pg-h"><h2>Finishing</h2><span>${certs} of ${RX_TRACKS.length} tracks certified</span></div><p>Each track ends with an exam on everything in it, taken cold, and passed twice a week apart at ${Math.round(RX_EXAM_PASS * 100)}%. Once all ${RX_TRACKS.length} are certified there is one final: ${RX_FINAL_N} mixed questions and a page to read.${f.passes.length ? ` You’ve passed it ${f.passes.length === 1 ? "once" : "twice"}.` : ""}</p></section>`;
    rxStaffPicture(rxEl("pgStaff"));
    rxEl("pgStaff").addEventListener("click", e => { const n = e.target.closest("[data-note]"); if (n) rxPickNote(n.dataset.note); });
  }
  // how one thing is going: how long it has held, how fast it comes, when it is asked again
  function rxHowItGoes(id) {
    const st = rxSt(id), rt = st && rxFacet(id) !== "sc" && st.rts && st.rts.length ? Math.max(0.1, (rxPct(st.rts, 0.5) - RX_RT_PAD) / 1000).toFixed(1) : null;
    const next = st ? `Next review ${st.due > Date.now() && !rxIsDue(st) ? rxWhen(st.due) : "in your next lesson"}.` : "";
    if (st && st.lasted) return `held four weeks. It’s memorized once it usually takes ${(rxSightAim(id) / 1000).toFixed(1)} s; now it takes about ${rt}. ${next}`;
    return st ? `${RX_STAGE_NAME[st.stage || 1]}${rt ? `, about ${rt} s` : ""}. ${next}` : "";
  }
  function rxPickNote(id) {
    const st = rxSt(id), p = POS_BY_ID[rxKey(id)], name = /C4_/.test(id) ? "Middle C" : `${p.letter}${p.octave}`;
    playReferencePitches([p.naturalMidi], false, 0.9, 0.7);
    rxEl("pgPick").innerHTML = st ? `<b>${name}</b>, ${rxEsc(rxHowItGoes(id))}` : `<b>${name}</b>, ${rxEsc(rxPosWhere(p))}. Still to come.`;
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
    rxMem.s = null;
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
    if (u.takes) { t.takes = t.takes || {}; Object.keys(u.takes).forEach(k => { if (!t.takes[k] || t.takes[k].length < u.takes[k].length) t.takes[k] = u.takes[k]; }); }
    Object.keys(u).forEach(k => { if (t[k] === undefined && k !== "mem2") t[k] = u[k]; });
    if (!u.mem2) return;
    if (!t.mem2) { t.mem2 = u.mem2; return; }
    const m = rxFourWeeks(t.mem2), n = rxFourWeeks(u.mem2), at = (x) => Math.max(x.lastSeen || 0, x.intro || 0);
    m.items = m.items || {};
    Object.keys(n.items || {}).forEach(id => {
      const a = m.items[id], b = n.items[id], w = newer(a, b, at);
      m.items[id] = w;
      if (!a || !b) return;
      w.peak = Math.max(a.peak || a.stage || 1, b.peak || b.stage || 1);
      // both devices' tests, one to a day
      const days = {}; (w === a ? b : a).tests?.forEach(x => { days[x.d] = x; }); (w.tests || []).forEach(x => { days[x.d] = x; });
      w.tests = Object.keys(days).sort().filter(d => !w.base || d > w.base.d).map(d => days[d]).slice(-16);
    });
    if (n.daily && (!m.daily || String(n.daily.date) > String(m.daily.date) || (n.daily.date === m.daily.date && (n.daily.newCount || 0) > (m.daily.newCount || 0)))) m.daily = n.daily;
    m.exams = m.exams || {};
    Object.keys(n.exams || {}).forEach(tr => {
      const a = m.exams[tr] || { attempts: [], passes: [] }, b = n.exams[tr], uniq = (l, key) => { const s = new Set(); return l.filter(x => !s.has(key(x)) && s.add(key(x))); };
      m.exams[tr] = { attempts: uniq((a.attempts || []).concat(b.attempts || []), x => x.d).sort((x, y) => x.d.localeCompare(y.d)).slice(-20), passes: uniq((a.passes || []).concat(b.passes || []), x => x).sort() };
    });
    ["cert", "opened", "openedTracks", "conf"].forEach(k => { if (n[k]) m[k] = Object.assign({}, n[k], m[k]); });
    if (n.mix) { m.mix = m.mix || {}; Object.keys(n.mix).forEach(k => { const a = m.mix[k], b = n.mix[k]; m.mix[k] = !a ? b : { n: Math.max(a.n, b.n), d: a.d > b.d ? a.d : b.d }; }); }
    if (n.grad && !m.grad) m.grad = n.grad;
  }
