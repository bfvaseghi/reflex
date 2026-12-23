  /* =====================================================================
     THE SCREENS (version 8)
     Today, Practice, Progress and Settings are pages. The staff is one stage that the lesson and every practice page
     share; while it is up, nothing else is on the screen.
     ===================================================================== */
  // clefs, noteheads, flags and rests as engraved in Bravura (OFL), one staff space to ten units
  const RXG = {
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
    rxView = view;
    document.body.dataset.view = view;
    document.querySelectorAll("#tabs [data-tab]").forEach(b => { const on = b.dataset.tab === view; b.classList.toggle("is-on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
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
    if (view === "today") rxRenderToday();
    else if (view === "practice") rxRenderPractice();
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
    const back = rxPlaying === "drill" ? "practice" : "today";
    rxPlaying = ""; rxAns = null; ghostNote = null;
    document.body.classList.remove("is-playing", "is-lesson", "is-drill");
    rxEl("stage").hidden = true;
    rxEl("stageOverlay").classList.add("hidden");
    rxMicPark();
    rxGo(back);
  }
  function rxStartLesson() {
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
    document.querySelectorAll("#modeNav .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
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
    rxEl("tdStaff").addEventListener("click", () => rxGo("progress"));
    // a click leaves a button focused, and the space bar would then press it again instead of showing the answer
    rxEl("stage").addEventListener("click", e => { const b = e.target.closest("button"); if (b && e.detail > 0) b.blur(); });
    window.addEventListener("resize", () => { if (!rxPlaying) rxRenderPage(rxView); });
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
  // whole octaves, from C to C: at least two, and enough to hold every note of the question
  function rxKeyRange(midis) {
    const lo = Math.min(...midis), hi = Math.max(...midis);
    let a = Math.floor(lo / 12) * 12, b = Math.ceil(hi / 12) * 12;
    if (b - a <= 12) {
      const mid = (lo + hi) / 2;
      a = [a - 12, a].sort((x, y) => Math.abs(x + 12 - mid) - Math.abs(y + 12 - mid))[0];
      b = a + 24;
    }
    a = Math.max(24, a); b = Math.min(96, Math.max(b, a + 24));
    return [a, b];
  }
  function rxKeysSvg(range, marks, tap) {
    // the drawing is always as tall on the page, however many octaves it holds, so the panel never changes height
    const [lo, hi] = range, W = 24, k = (hi - lo) / 24, H = 104 * k, BW = 15, BH = 64 * k;
    let x = 0, whites = "", blacks = "", labels = "";
    const wide = (hi - lo) <= 24, fin = `style="font-size:${Math.min(21, 15 * k).toFixed(1)}px"`;
    for (let m = lo; m <= hi; m++) {
      const mk = marks.get(m);
      if (rxIsWhite(m)) {
        whites += `<rect class="k-hit" data-midi="${m}" x="${x + 0.75}" y="0" width="${W - 1.5}" height="${H}" rx="4" fill="${mk ? mk.fill : "#fff"}" stroke="#BCC6E4" stroke-width="1"/>`;
        if (mk) {
          if (mk.fg) labels += `<text class="k-fin" ${fin} x="${x + W / 2}" y="${H - (wide ? 27 : 14)}" text-anchor="middle" fill="${mk.ink}">${mk.fg}</text>`;
          if (mk.name && wide) labels += `<text class="k-lab" x="${x + W / 2}" y="${H - 9}" text-anchor="middle" fill="${mk.ink}">${mk.name}</text>`;
        } else if (m === 60) labels += `<circle cx="${x + W / 2}" cy="${H - 12}" r="3" fill="#9AA6D0"/>`;
        x += W;
      } else {
        const bx = x - BW / 2;
        blacks += `<rect class="k-hit" data-midi="${m}" x="${bx}" y="0" width="${BW}" height="${BH}" rx="3" fill="${mk ? mk.fill : "#2A2733"}"${mk ? ' stroke="#fff" stroke-width="1.5"' : ""}/>`;
        if (mk && mk.fg) labels += `<text class="k-fin" ${fin} x="${x}" y="${BH - (wide ? 24 : 12)}" text-anchor="middle" fill="${mk.ink}">${mk.fg}</text>`;
        if (mk && mk.name && wide) labels += `<text class="k-lab" x="${x}" y="${BH - 9}" text-anchor="middle" fill="${mk.ink}" textLength="${mk.name.length > 1 ? 12.5 : 7}" lengthAdjust="spacingAndGlyphs">${mk.name}</text>`;
      }
    }
    return `<svg viewBox="0 0 ${x} ${(H + 1).toFixed(1)}" class="${tap ? "is-tap" : ""}" role="img" aria-label="${marks.size ? "The keys to play" : "Piano keys"}">${whites}${blacks}<g pointer-events="none">${labels}</g></svg>`;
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
    const lit = (n, fill, ink) => marks.set(n.midi, { fill, ink: ink || "#fff", name: rxNoteName(n), fg: n.fg || n.finger || null });
    const given = currentCols.find(c => c.rxGiven);
    if (given) given.notes.forEach(n => lit(n, RX_K[1], RX_INK));
    if (rxAns && rxAns.kind === "study" && currentCols.length > 1) currentCols.forEach((c, i) => { if (i !== activeColIdx && !c.rxGiven) c.notes.forEach(n => lit(n, n.solved ? "#BFE3CC" : RX_K[1], RX_INK)); });
    if (rxAns && rxAns.kind !== "warm") {
      if (rxAns.all && rxAns.kind === "reveal") currentCols.slice(activeColIdx + 1).forEach(c => c.notes.forEach(n => lit(n, RX_K[1], RX_INK)));
      col.notes.forEach(n => lit(n, n.solved ? RX_OK : RX_BLUE));
      if (!col.notes.every(n => n.solved)) rxHeardKeys().forEach(m => { if (!col.notes.some(n => n.midi === m)) marks.set(m, { fill: RX_NO, ink: "#fff", name: (Array.isArray(rxAns.heard) && rxHeardNames[((m % 12) + 12) % 12]) || formatMidiNoteName(m, (KEY_SIGS[getCurrentKeySigId()] || KEY_SIGS.C).type === "flat").replace(/-?\d+$/, "").replace("#", "♯").replace("b", "♭") }); });
    } else if (col.notes.length > 1) col.notes.filter(n => n.solved).forEach(n => lit(n, RX_OK));   // the part of a chord heard so far
    return marks;
  }
  function rxPanel() {
    const box = rxEl("panelKeys"); if (!box || !rxPlaying) return;
    rxToolSync();
    if (!currentCols.length) { box.innerHTML = ""; return; }
    if (rxPlaying === "lesson" && rxMemRhythm) {
      if (rxAns && rxAns.rhythm) { box.innerHTML = rxAns.rhythm; return; }
      const kind = rxTapping() ? "tap" : "beat";
      if (box.dataset.kind !== kind || !box.firstElementChild || box.firstElementChild.dataset.beats !== String(rxBeatsShown())) {
        box.innerHTML = kind === "tap" ? `<button type="button" class="tap-pad" data-midi="67" data-beats="${rxBeatsShown()}">Tap the rhythm here</button>` : rxBeatsHtml();
      }
      box.dataset.kind = kind;
      return;
    }
    box.dataset.kind = "";
    let midis = currentCols.flatMap(c => c.isLookaheadCol ? [] : c.notes.map(n => n.midi));
    midis.push(...rxHeardKeys().filter(m => Math.abs(m - midis[0]) <= 24));
    if (Math.max(...midis) - Math.min(...midis) > 43) midis = (currentCols[activeColIdx] || currentCols[0]).notes.map(n => n.midi);
    box.innerHTML = rxKeysSvg(rxKeyRange(midis), rxKeyMarks(), rxTapping());
  }
  function rxToolSync() {
    const s = rxMem.s, c = rxPlaying === "lesson" && s && s.cur, k = c ? c.kind : "";
    rxEl("revealBtn").classList.toggle("hidden", k === "warm" || k === "study" || !!(c && rxMemRhythm));
    rxEl("hearBtn").classList.toggle("hidden", k === "warm");
    // the big microphone button is for the first question only; after that the small one at the top does
    rxEl("mainMicCta").classList.toggle("hidden", rxHearing() || !!state.showTestStrip || sprintTotalCount > 0);
    rxEl("revealBtn").textContent = rxAns && (rxAns.kind === "reveal" || rxAns.kind === "miss") && currentCols.length > 2 ? "Show all" : "Show me";
  }

  /* ---------- a chord asked for by name ---------- */
  function rxAskHtml() {
    const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur;
    if (!c || c.kind === "study" || c.done || rxAns) return "";
    const f = rxFacet(c.id), key = rxKey(c.id);
    if (f === "chy") return `<b>${rxEsc((RX_CHORD[key] || {}).symbol || key)}</b><span>${RX_HAND[c.pick.hand || "r"]}</span>`;
    if (f === "inv") return `<b>${rxEsc(rxShortLabel(c.id))}</b><span>right hand</span>`;
    return "";
  }

  /* ---------- how far through ---------- */
  function rxLessonBar() {
    const el = rxEl("stProg"), s = rxMem.s; if (!el || !s) return;
    let parts, done;
    if (s.exam && (s.phase === "exam" || s.phase === "warm") && !s.block) { parts = [1]; done = s.exam.done / Math.max(1, s.exam.n); }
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
  function rxBeatsHtml() {
    const n = rxBeatsShown();
    return `<div class="beats" data-beats="${n}">${Array.from({ length: n }, (_, i) => `<i class="${i === 0 || (rxCompound && i === 3) ? "is-strong" : ""}"></i>`).join("")}</div>`;
  }
  // called on every click of the beat: the dots count along, and count in first
  function rxBeatShow(k, countIn) {
    const row = document.querySelector("#panelKeys .beats"); if (!row) return;
    const n = row.children.length;
    Array.from(row.children).forEach((d, i) => { d.classList.toggle("is-now", i === ((k % n) + n) % n); d.classList.toggle("is-in", !!countIn); });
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
    RX_BLOCKS.forEach(b => { fresh[b] = Math.min(Math.max(0, rxBlockCap(b) - (used[b] || 0)), ahead.filter(id => rxBlockOf(id) === b).length); });
    const news = RX_BLOCKS.reduce((a, b) => a + fresh[b], 0);
    // seconds a question takes, from your own last lessons once there are some
    const each = Object.assign({ read: 3.4, play: 6, rhythm: 10 }, rxTeacher().pace || {}), budget = rxLessonMins() * 60, need = {};
    let again = 0;
    RX_BLOCKS.forEach(b => {
      // whatever is held overnight today joins the speed work as well as what is free already
      const d = due.filter(id => rxBlockOf(id) === b), pool = rxSpeedPool(b).length + d.filter(id => rxStage(id) === 1).length + fresh[b];
      need[b] = d.length * each[b] * 1.4 + fresh[b] * each[b] * 6 + (pool >= RX_SPEED_MIN[b] ? pool * RX_SPEED_CAP[b] * each[b] * 0.8 : 0);
      if (b !== "rhythm" && pool >= RX_SPEED_MIN[b]) again += pool * 4 * each[b];
    });
    const run = rxKnownPositions(2).length >= 8 ? 90 : 0, exam = ex ? (ex === "final" ? RX_FINAL_N : rxTrackItems(ex).length) * (ex === "rhythm" || ex === "scales" ? 9 : 4) : 0;
    const live = RX_BLOCKS.filter(b => need[b] > 0), tot = live.reduce((a, b) => a + RX_BLOCK_SHARE[b], 0) || 1;
    const sec = Math.min(rxMemBudgetSec(), Math.max(60, live.reduce((a, b) => a + Math.min(need[b], rxMemBudgetSec() * RX_BLOCK_SHARE[b] * 1.6), 0) + again));
    const total = Math.min(budget, sec + run) + exam;
    return { ex, due: due.length, news, sec, mins: total >= budget * 0.8 ? Math.max(rxLessonMins(), Math.round(total / 60)) : Math.max(2, Math.round(total / 60)), short: total < budget * 0.8, parts: live.map(b => Math.round(100 * RX_BLOCK_SHARE[b] / tot) / 100) };
  }
  /* The staff you are filling in: every note Reflex teaches, low to high on each staff. White is still to come; blue
     deepens as a note holds overnight, for a week, and is memorized. */
  function rxStaffPicture(el, big) {
    const w = Math.max(300, Math.min(900, el.clientWidth || 350)), sp = w < 420 ? 7.6 : w < 600 ? 9.5 : w < 760 ? 11.5 : 12.6, half = sp / 2;
    const notes = RX_GROUPS.filter(g => g.track === "notes").flatMap(g => g.items).map(id => ({ id, p: POS_BY_ID[rxKey(id)] })).filter(x => x.p);
    const tre = notes.filter(x => x.p.clef === "treble").sort((a, b) => a.p.d - b.p.d), bas = notes.filter(x => x.p.clef === "bass").sort((a, b) => a.p.d - b.p.d);
    const nh = 1.02 * sp / 10, top = (Math.max(...tre.map(x => x.p.d)) - 10) * half + sp * 0.9;
    const yT = top + 10 * half;                                          // where middle C would sit on the treble side
    const gap = (2 - Math.min(...tre.map(x => x.p.d))) * half + (Math.max(...bas.map(x => x.p.d)) + 2) * half + sp * 0.4;
    const yB = yT - 2 * half + gap - 2 * half;                            // and on the bass side
    const h = yB + (-Math.min(...bas.map(x => x.p.d))) * half + sp;
    const line = "#9FAAD2", x0 = 1, x1 = w - 1, clefW = sp * 4.2;
    let s = "";
    [[yT, [2, 4, 6, 8, 10]], [yB, [-10, -8, -6, -4, -2]]].forEach(([y, ds]) => ds.forEach(d => { s += `<line x1="${x0}" x2="${x1}" y1="${(y - d * half).toFixed(1)}" y2="${(y - d * half).toFixed(1)}" stroke="${line}" stroke-width="1"/>`; }));
    s += `<line x1="${x0}" x2="${x0}" y1="${(yT - 10 * half).toFixed(1)}" y2="${(yB + 10 * half).toFixed(1)}" stroke="${line}" stroke-width="1.6"/>`;
    s += rxG("gClef", sp * 0.6, yT - 4 * half, sp / 10, RX_INK) + rxG("fClef", sp * 0.7, yB + 4 * half, sp / 10, RX_INK);
    const plot = (list, y0, lo, hi) => {
      const dx = (x1 - clefW - sp * 1.7) / (list.length - 1), lw = Math.max(1, Math.min(sp * 0.35, (dx - sp * 1.25 - 3) / 2));
      list.forEach((n, i) => {
        const cx = clefW + i * dx, cy = y0 - n.p.d * half, st = rxStage(n.id);
        for (let d = lo - 2; d >= n.p.d; d -= 2) s += `<line x1="${(cx - lw).toFixed(1)}" x2="${(cx + sp * 1.25 + lw).toFixed(1)}" y1="${(y0 - d * half).toFixed(1)}" y2="${(y0 - d * half).toFixed(1)}" stroke="${line}"/>`;
        for (let d = hi + 2; d <= n.p.d; d += 2) s += `<line x1="${(cx - lw).toFixed(1)}" x2="${(cx + sp * 1.25 + lw).toFixed(1)}" y1="${(y0 - d * half).toFixed(1)}" y2="${(y0 - d * half).toFixed(1)}" stroke="${line}"/>`;
        s += rxG("noteheadBlack", cx, cy, nh, RX_K[st], st ? ` data-note="${n.id}"` : ` data-note="${n.id}" stroke="#93A5DF" stroke-width="${(1.3 / nh).toFixed(2)}"`);
        if (big) s += `<rect data-note="${n.id}" x="${(cx - dx * 0.2).toFixed(1)}" y="${(cy - sp * 1.6).toFixed(1)}" width="${Math.max(dx, 12).toFixed(1)}" height="${(sp * 3.2).toFixed(1)}" fill="transparent"/>`;
      });
    };
    plot(tre, yT, 2, 10); plot(bas, yB, -10, -2);
    el.innerHTML = `<svg viewBox="0 0 ${w} ${Math.ceil(h)}" role="img" aria-label="The ${notes.length} notes on the staff, coloured by how well you know them">${s}</svg>`;
  }
  function rxNoteCounts() {
    const ids = rxTrackItems("notes");
    return { all: ids.length, known: ids.filter(id => rxStage(id) === 4).length, way: ids.filter(id => rxStage(id) >= 1 && rxStage(id) <= 3).length };
  }
  function rxRenderToday() {
    const d = new Date(), s = rxMem.s, now = Date.now();
    const going = !!(s && !rxMemStale() && !s.ending && s.n > 0);
    const done = !going && Array.isArray(state.guidedHistory) && state.guidedHistory.some(h => h && h.date === rxMemToday());
    const plan = rxPlanToday(), c = rxNoteCounts();
    rxEl("tdDay").textContent = d.toLocaleDateString("en-US", { weekday: "long" });
    rxEl("tdMins").textContent = done ? "" : going ? `${Math.max(1, Math.round((s.planSec || rxMemBudgetSec()) / 60 - rxMemSessionSec() / 60))} minutes left` : plan.short ? `about ${plan.mins} minutes` : `${plan.mins} minutes`;
    rxStaffPicture(rxEl("tdStaff"));
    rxEl("tdKnown").innerHTML = c.known ? `<b>${c.known} of ${c.all}</b> notes memorized${c.way ? `, <b>${c.way}</b> on the way` : ""}` : c.way ? `<b>${c.way} of ${c.all}</b> notes on the way. One is memorized after a four-week break.` : `${c.all} notes to learn by heart`;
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
  // sample progress is three weeks of lessons, moved in time so that the last of them was yesterday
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
    const today = formatLocalISODate(d);
    return Array.from({ length: 7 }, (_, i) => {
      const x = new Date(mon); x.setDate(mon.getDate() + i);
      const iso = formatLocalISODate(x), min = (log[iso] || 0) / 60, goal = Number(state.dailySessionMins) || rxWeekMins(x), f = Math.min(1, min / goal), C = 2 * Math.PI * 16;
      return `<div class="wk${iso === today ? " is-today" : iso > today ? " is-later" : ""}"><span>${x.toLocaleDateString("en-US", { weekday: "short" })}</span>`
        + `<svg viewBox="0 0 38 38" role="img" aria-label="${Math.round(min)} minutes"><circle class="tr" cx="19" cy="19" r="16"/>${f > 0.01 ? `<circle class="ar" cx="19" cy="19" r="16" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 19 19)"/>` : ""}<text x="19" y="23.6">${iso > today ? "" : Math.round(min)}</text></svg></div>`;
    }).join("");
  }

  /* ---------- Practice ---------- */
  // a piece goes by the name it has in the list
  function rxPieceName(id) {
    const o = Array.from(rxEl("pieceSelect").options).find(x => x.value === id), p = BEGINNER_PIECES[id] || {};
    return o ? o.textContent.replace(/ \(\d+ Bars\)$/, "") : String(p.name || "Piece").replace(/^\d+\.\s*/, "");
  }
  function rxRenderPractice() {
    const L = "#9FAAD2", stave = (y) => [0, 1, 2, 3, 4].map(k => `<line x1="0" x2="132" y1="${y + k * 9}" y2="${y + k * 9}" stroke="${L}"/>`).join("");
    const pic = (id, body) => { rxEl(id).innerHTML = `<svg viewBox="0 0 132 74" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${body}</svg>`; };
    const stem = (x, y, len) => `<rect x="${x + 10}" y="${y - len}" width="1.6" height="${len}" fill="${RX_INK}"/>`;
    pic("picNotes", stave(18) + rxG("gClef", 4, 45, 0.9, RX_INK) + rxG("noteheadWhole", 72, 40.5, 0.95, RX_BLUE));
    pic("picScales", stave(18) + [0, 1, 2, 3, 4, 5, 6, 7].map(k => rxG("noteheadBlack", 4 + k * 15.6, 58.5 - k * 4.5, 0.9, k === 3 ? RX_BLUE : RX_INK)).join("") + `<line x1="0" x2="16" y1="63" y2="63" stroke="none"/>`);
    pic("picChords", stave(18) + [[14, 54], [56, 49.5], [98, 45]].map(([x, y], i) => [0, 9, 18].map(o => rxG("noteheadBlack", x, y - o, 0.95, i === 1 ? RX_BLUE : RX_INK)).join("") + `<rect x="${x + 10.4}" y="${y - 44}" width="1.6" height="43" fill="${i === 1 ? RX_BLUE : RX_INK}"/>`).join(""));
    pic("picPieces", stave(18) + `<line x1="66" x2="66" y1="18" y2="54" stroke="${L}" stroke-width="1.4"/>` + [[6, 45, 1], [36, 36, 1], [76, 40.5, 0], [106, 49.5, 1]].map(([x, y, f]) => rxG(f ? "noteheadBlack" : "noteheadHalf", x, y, 0.95, RX_INK) + stem(x, y, 30)).join(""));
    const text = (id) => { const s = rxEl(id); return s && s.selectedIndex >= 0 && s.options[s.selectedIndex] ? s.options[s.selectedIndex].textContent : ""; };
    rxEl("subNameNotes").textContent = `${text("notesRangePreset")}${state.notesScope === "both" ? "" : `, ${state.notesScope}`}`;
    rxEl("subNameScales").textContent = `${rxTidy((SCALE_SPECS[state.scaleKey] || SCALE_SPECS.C).name)}, ${RX_HAND_WORD[state.scaleHand]}`;
    rxEl("subNameChords").textContent = `${text("chordPackSelect")}, ${state.chordHand === "both" ? "both hands" : RX_HAND_WORD[state.chordHand]}`;
    rxEl("subNamePieces").textContent = rxPieceName(state.pieceId);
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
        s += `<path d="M${pt(r0, a0)}L${pt(r1, a0)}A${r1} ${r1} 0 0 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z" fill="${st ? RX_K[st] : "#fff"}"${st ? "" : ' stroke="#C5D0F5" stroke-width="1.2"'}><title>${rxEsc(rxLabel(`sc:${k}${h}`))}: ${RX_STAGE_NAME[st]}</title></path>`;
      });
      const [x, y] = pt(145, i * A).split(" ");
      s += `<text x="${x}" y="${Number(y) + 5}">${rxNice(k)}</text>`;
    });
    s += `<text x="${cx}" y="${cy - 14}" class="ring-in">together</text><text x="${cx}" y="${cy + 5}" class="ring-in">right</text><text x="${cx}" y="${cy + 24}" class="ring-in">left</text>`;
    return `<div class="ring"><svg viewBox="-8 -8 316 316">${s}</svg></div>`;
  }
  function rxSpeedLine() {
    const h = (state.guidedHistory || []).filter(x => x && Number(x.medianSec) > 0 && x.memory).slice(-16);
    if (h.length < 3) return "";
    const v = h.map(x => Math.max(0.2, x.medianSec - RX_RT_PAD / 1000)), hi = Math.max(...v) * 1.08, lo = Math.min(...v) * 0.9, W = 300, H = 62;
    const X = (i) => 6 + i * (W - 12) / (v.length - 1), Y = (t) => H - 6 - (t - lo) / Math.max(0.05, hi - lo) * (H - 12);
    return `<div class="spd"><div><b>${v[v.length - 1].toFixed(1)} s</b><span>a typical note, last lesson</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Seconds a note, lesson by lesson: from ${v[0].toFixed(1)} to ${v[v.length - 1].toFixed(1)}"><polyline points="${v.map((t, i) => `${X(i).toFixed(1)},${Y(t).toFixed(1)}`).join(" ")}" fill="none" stroke="${RX_BLUE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(v.length - 1)}" cy="${Y(v[v.length - 1])}" r="5" fill="${RX_BLUE}"/></svg></div>`;
  }
  // one line on where a track's exams stand, and nothing until there is something to say
  function rxExamLine(tr) {
    const m = rxM(), e = rxExam(tr), t = rxTrackState(tr), day = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (m.cert[tr]) return `Certified ${day(m.cert[tr])}`;
    if (e.passes.length >= 2) return "Both exams passed. Certified once everything is memorized.";
    if (e.passes.length === 1) return rxExamWaitDays(tr) ? `Exam passed ${day(e.passes[0])}. The second opens in ${rxExamWaitDays(tr)} days.` : "The second exam is ready.";
    if (!t.open) { const gs = RX_TRACK_OPENS[tr].map(g => RX_GROUPS.find(x => x.id === g)); return `Opens once ${gs.length > 3 ? "the notes and sharps it uses have" : "the notes on both staves have"} held a week.`; }
    return t.held === t.tot ? "The exam is ready." : "";
  }
  function rxHead(tr) { const t = rxTrackState(tr); return `<div class="pg-h"><h2>${rxEsc(RX_TRACK_NAME[tr])}</h2><span>${t.mem} of ${t.tot} memorized</span></div>`; }
  function rxRenderProgress() {
    const box = rxEl("practicePlanProgressBox"), m = rxM();
    const all = RX_TRACKS.flatMap(rxTrackItems), known = all.filter(id => rxStage(id) === 4).length, way = all.filter(id => rxStage(id) >= 1 && rxStage(id) <= 3).length;
    const log = rxTeacher().practiceLog || {}; let wk = 0; { const x = new Date(); for (let k = 0; k < 7; k++) { wk += log[formatLocalISODate(x)] || 0; x.setDate(x.getDate() - 1); } }
    const G = (tr, f) => RX_GROUPS.filter(g => g.track === tr && (!f || f(g)));
    const chordSq = (id, label) => { const st = rxStage(id); return `<span class="sq t${st}" title="${rxEsc(rxLabel(id))}: ${RX_STAGE_NAME[st]}">${rxEsc(label)}</span>`; };
    const roots = ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"], minors = ["Am", "Em", "Bm", "F#m", "C#m", "G#m", "Ebm", "Bbm", "Fm", "Cm", "Gm", "Dm"], sevens = ["C7", "G7", "D7", "A7", "E7", "B7", "F#7", "Db7", "Ab7", "Eb7", "Bb7", "F7"];
    const row = (list) => `<div class="grid-ch">${list.filter(k => RX_CHORD[k]).map(k => chordSq("chy:" + k, RX_CHORD[k].symbol)).join("")}</div>`;
    const more = (label, body) => `<details class="pg-more"><summary>${label}</summary>${body}</details>`;
    const exam = (tr) => { const x = rxExamLine(tr); return x ? `<p class="pg-pick">${rxEsc(x)}</p>` : ""; };
    const simple = (tr) => `<section class="pg">${rxHead(tr)}${exam(tr)}${rxStageBar(rxTrackItems(tr)).replace('class="bar"', 'class="bar bar-big"')}${more("See every group", rxGroupLines(G(tr)))}</section>`;
    const f = rxExam("final"), certs = RX_TRACKS.filter(tr => m.cert[tr]).length;
    box.innerHTML = `
      <div class="pg-sum"><div><b>${known}</b>of ${all.length} memorized</div><div><b>${way}</b>on the way</div><div><b>${Math.round(wk / 60)}</b>minutes in 7 days</div></div>
      <div class="pg-key"><span><i style="background:#fff;box-shadow:inset 0 0 0 1.5px #93A5DF"></i>to come</span><span><i style="background:${RX_K[1]}"></i>learning</span><span><i style="background:${RX_K[2]}"></i>held overnight</span><span><i style="background:${RX_K[3]}"></i>held a week</span><span><i style="background:${RX_K[4]}"></i>memorized</span></div>
      <section class="pg pg-first">${rxHead("notes")}${exam("notes")}<div id="pgStaff" class="pg-staff"></div><p class="pg-pick" id="pgPick">Tap a note to see how it’s going.</p>${rxSpeedLine()}${more("See every group", rxGroupLines(G("notes")))}</section>
      <div class="pg-two">
        <section class="pg">${rxHead("scales")}${exam("scales")}${rxScaleRing()}<p class="pg-sub">Harmonic minors</p><div class="grid-ch">${["Am_harm", "Em_harm", "Dm_harm", "Cm_harm"].map(k => { const ids = [`sc:${k}`, `sc:${k}|l`, `sc:${k}|b`], st = Math.min(...ids.map(rxStage)); return `<span class="sq t${st}" title="Right, left and together: ${ids.map(x => RX_STAGE_NAME[rxStage(x)]).join(", ")}">${k[0]}m</span>`; }).join("")}</div></section>
        <section class="pg">${rxHead("chords")}${exam("chords")}<p class="pg-sub">Major</p>${row(roots)}<p class="pg-sub">Minor</p>${row(minors)}<p class="pg-sub">Sevenths</p>${row(sevens)}${more("On the staff, inversions, and by ear", rxGroupLines(G("chords", g => rxFacet(g.items[0]) !== "chy")))}</section>
      </div>
      <section class="pg">${rxHead("rhythm")}${exam("rhythm")}<div class="lines">${G("rhythm").map(g => { const met = g.items.some(id => rxSt(id)); return `<div class="line${met ? "" : " is-off"}"><span class="line-r"><span class="line-g">${rxRhythmGlyphs(rxKey(g.items[/\|w$/.test(g.items[0]) ? 1 : 0]).split("|")[1])}</span><span>${rxEsc(g.title)}</span></span>${rxStageBar(g.items)}</div>`; }).join("")}</div></section>
      <div class="pg-three">${["accidentals", "intervals", "keys"].map(simple).join("")}</div>
      <section class="pg"><div class="pg-h"><h2>Finishing</h2><span>${certs} of ${RX_TRACKS.length} tracks certified</span></div><p>Each track ends with an exam on everything in it, taken cold, and passed twice a week apart at ${Math.round(RX_EXAM_PASS * 100)}%. Once all ${RX_TRACKS.length} are certified there is one final: ${RX_FINAL_N} mixed questions and a page to read.${f.passes.length ? ` You’ve passed it ${f.passes.length === 1 ? "once" : "twice"}.` : ""}</p></section>`;
    rxStaffPicture(rxEl("pgStaff"), true);
    rxEl("pgStaff").addEventListener("click", e => { const n = e.target.closest("[data-note]"); if (n) rxPickNote(n.dataset.note); });
  }
  function rxPickNote(id) {
    const st = rxSt(id), p = POS_BY_ID[rxKey(id)], name = /C4_/.test(id) ? "Middle C" : `${p.letter}${p.octave}`;
    playReferencePitches([p.naturalMidi], false, 0.9, 0.7);
    if (!st) { rxEl("pgPick").innerHTML = `<b>${name}</b>, ${rxEsc(rxPosWhere(p))}. Still to come.`; return; }
    const rt = st.rts && st.rts.length ? Math.max(0.1, (rxPct(st.rts, 0.5) - RX_RT_PAD) / 1000).toFixed(1) : null;
    rxEl("pgPick").innerHTML = `<b>${name}</b>, ${rxEsc(RX_STAGE_NAME[st.stage || 1])}${rt ? `, about ${rt} s` : ""}. Next review ${st.due && st.due > Date.now() ? rxWhen(st.due) : "in your next lesson"}.`;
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
    if (Array.isArray(o.guidedHistory)) { const key = (h) => [h.date, h.notesAnswered, h.cleanPct, h.medianSec].join(); const have = new Set((mine.guidedHistory || []).map(key)); mine.guidedHistory = (mine.guidedHistory || []).concat(o.guidedHistory.filter(h => h && !have.has(key(h)))).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-120); }
    if (o.importedPieces) mine.importedPieces = Object.assign({}, o.importedPieces, mine.importedPieces);
    if (o.guidedCompleted) mine.guidedCompleted = Object.assign({}, o.guidedCompleted, mine.guidedCompleted);
    mine.unlockedCount = Math.max(mine.unlockedCount || 3, o.unlockedCount || 3);
    const t = mine.teacher || (mine.teacher = {}), u = o.teacher || {};
    if (u.practiceLog) { t.practiceLog = t.practiceLog || {}; Object.keys(u.practiceLog).forEach(d => { t.practiceLog[d] = Math.max(t.practiceLog[d] || 0, u.practiceLog[d] || 0); }); }
    if (u.takes) { t.takes = t.takes || {}; Object.keys(u.takes).forEach(k => { if (!t.takes[k] || t.takes[k].length < u.takes[k].length) t.takes[k] = u.takes[k]; }); }
    Object.keys(u).forEach(k => { if (t[k] === undefined && k !== "mem2") t[k] = u[k]; });
    if (!u.mem2) return;
    if (!t.mem2) { t.mem2 = u.mem2; return; }
    const m = t.mem2, n = u.mem2, at = (x) => Math.max(x.lastSeen || 0, x.intro || 0);
    m.items = m.items || {};
    Object.keys(n.items || {}).forEach(id => {
      const a = m.items[id], b = n.items[id], w = newer(a, b, at);
      m.items[id] = w;
      if (a && b) w.peak = Math.max(a.peak || a.stage || 1, b.peak || b.stage || 1);
    });
    if (n.daily && (!m.daily || String(n.daily.date) > String(m.daily.date) || (n.daily.date === m.daily.date && (n.daily.newCount || 0) > (m.daily.newCount || 0)))) m.daily = n.daily;
    m.exams = m.exams || {};
    Object.keys(n.exams || {}).forEach(tr => {
      const a = m.exams[tr] || { attempts: [], passes: [] }, b = n.exams[tr], uniq = (l, key) => { const s = new Set(); return l.filter(x => !s.has(key(x)) && s.add(key(x))); };
      m.exams[tr] = { attempts: uniq((a.attempts || []).concat(b.attempts || []), x => x.d).sort((x, y) => x.d.localeCompare(y.d)).slice(-20), passes: uniq((a.passes || []).concat(b.passes || []), x => x).sort() };
    });
    ["cert", "opened", "openedTracks", "conf"].forEach(k => { if (n[k]) m[k] = Object.assign({}, n[k], m[k]); });
    if (n.grad && !m.grad) m.grad = n.grad;
  }
