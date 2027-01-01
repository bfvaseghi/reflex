  /* =====================================================================
     WHAT THE MICROPHONE GOT WRONG
     “Misheard” throws out a question that was misheard. It also keeps the half minute of sound before the tap, with what was asked and what Reflex
     made of it, so that the listening can be put right from the very piano it went wrong on. The sounds stay in this browser, in a store of their
     own, until they are sent or deleted: eight at the most, and none for longer than a month. One file holds them all, and it is made for Claude.
     ===================================================================== */
  const RX_SND = { name: "reflex_misheard" + (RX_TRIAL ? "_trial" : ""), most: 8, days: 30 };
  // ats: when each was kept, the oldest first. file: made before it is asked for, because a phone opens its share sheet only right after a tap
  const rxSnd = { db: null, ats: [], file: null, how: "", wait: false, busy: false, late: false, soon: 0 };
  function rxSndSent() { try { return Number(localStorage.getItem(RX_SND.name + "_sent")) || 0; } catch (_) { return 0; } }
  function rxSndFresh() { const t = rxSndSent(); return rxSnd.ats.filter(a => a > t); }

  /* ---------- the store ---------- */
  function rxSndOpen() {
    return rxSnd.db || (rxSnd.db = new Promise((ok, no) => {
      const q = indexedDB.open(RX_SND.name, 1);
      q.onupgradeneeded = () => q.result.createObjectStore("sounds", { keyPath: "at" });
      q.onsuccess = () => { const db = q.result; db.onclose = () => { rxSnd.db = null; }; db.onversionchange = () => { rxSnd.db = null; db.close(); }; ok(db); };
      q.onerror = () => no(q.error);
    }));
  }
  // one piece of work on it. A phone may have closed the store while the page was away, so it is opened afresh once
  async function rxSndDo(mode, work, again) {
    try {
      const db = await rxSndOpen();
      return await new Promise((ok, no) => { const t = db.transaction("sounds", mode), q = work(t.objectStore("sounds")); t.oncomplete = () => ok(q ? q.result : undefined); t.onerror = t.onabort = () => no(t.error); });
    } catch (e) { rxSnd.db = null; if (again) throw e; return rxSndDo(mode, work, true); }
  }
  const rxSndDrop = (ats) => rxSndDo("readwrite", o => { ats.forEach(a => o.delete(a)); });
  // when the page opens: what is there, less what has had its time. What was sent goes the day after, in case it has to be sent again
  async function rxSndLoad() {
    try {
      const now = Date.now(), sent = rxSndSent(), all = (await rxSndDo("readonly", o => o.getAllKeys()) || []).sort((a, b) => a - b), old = all.filter(a => a < now - RX_SND.days * 864e5 || (a <= sent && sent < now - 864e5));
      if (old.length) await rxSndDrop(old);
      rxSnd.ats = all.filter(a => !old.includes(a)); if (rxView === "settings" && !rxPlaying) rxSndRow();
    } catch (_) {}
  }

  /* ---------- what goes with a sound ---------- */
  // the last things that happened: what was asked, what was heard, what was made of it
  const rxSawLog = [];
  function rxSaw(what, more) { if (rxPlaying !== "lesson") return; rxSawLog.push(Object.assign({ t: performance.now(), what }, more)); if (rxSawLog.length > 600) rxSawLog.splice(0, 200); }
  function rxSawQuestion() {
    const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur; if (!c) return;
    rxSaw("asked", { id: c.id, kind: c.kind, hand: c.pick.hand, keys: currentCols.map(q => q.rxRest ? [] : q.notes.map(n => n.midi)), any: currentCols.some(q => q.rxAnyOctave) || undefined, deaf: Math.max(0, Math.round(ignoreMicUntilTs - performance.now())) });   // deaf: for how long nothing is listened to at first, in milliseconds
  }
  function rxSawAnswer(c) { const s = rxMem.s, l = s && s.log[s.log.length - 1]; rxSaw("answer", Object.assign({ id: c.id, kind: c.kind, wrong: c.wrong.slice(), marks: c.marks, closer: rxLookSay(rxRow && rxRow.last, (t) => t) }, l && l.id === c.id ? { ok: l.ok, fast: l.fast, ms: l.rt } : null)); }
  const rxLookSay = (r, sec) => r && r.cols ? r.cols.map(q => ({ st: q.st, at: q.at && sec ? sec(q.at) : undefined, low: q.low, key: q.key, clear: q.clear, keys: q.keys, bad: q.bad && q.bad.length ? q.bad : undefined })) : undefined;
  // the last half minute as the microphone gave it, or null if nothing is listening
  function rxSndNow() {
    const d = rxmDiag, end = d.at || 0; if (!micActive || !d.rec || !audioCtx || performance.now() - end > 1500) return null;
    const sr = audioCtx.sampleRate, L = d.rec.length, n = Math.min(d.run || 0, L), a = d.recPos - n; if (n < sr) return null;
    const x = new Int16Array(n); if (a >= 0) x.set(d.rec.subarray(a, d.recPos)); else { x.set(d.rec.subarray(L + a)); x.set(d.rec.subarray(0, d.recPos), -a); }
    const from = end - n / sr * 1000, sec = (t) => Math.round(t - from) / 1000, late = (l) => l.filter(q => q.t >= from).map(q => { const o = Object.assign({ at: sec(q.t) }, q); delete o.t; if (o.closer) o.closer = o.closer.map(k => k.at ? Object.assign({}, k, { at: sec(k.at) }) : k); return o; }), s = rxMem.s, c = s && s.cur, was = rxSawLog.filter(q => q.t < from && q.what === "asked").pop();   // was: the question that was up when the sound begins
    return { at: Date.now(), sr, sound: x.buffer, from, info: {
      reflex: APP_BUILD_VERSION, copy: RX_TRIAL ? "trial" : "live", tapped: new Date().toString(), seconds: Math.round(n / sr * 100) / 100, rate: sr, why: "",
      question: c ? { id: c.id, kind: c.kind, since: sec(c.dealt), at: activeColIdx, done: c.done, wrong: c.wrong.slice() } : null, before: s && s.undo ? { id: s.undo.id, kind: s.undo.kind } : null,
      happened: (was ? [Object.assign({}, was, { at: sec(was.t), t: undefined })] : []).concat(late(rxSawLog)), closer: rxLookSay(rxRow && rxRow.last, sec), quick: late(rxmDiag.log),
      mic: d.mic, settings: { piano: state.micProfile, sensitivity: micSensIdx, a4: tuningA4Hz }, tune: { quick: rxmTuneCents, closer: rxRowTune, keys: rxKeys }, room: rxRoomNow(), usual: rxLoudAsRule(), frame: Math.round(rxmFrameMs), screen: `${innerWidth} by ${innerHeight}`, device: navigator.userAgent
    } };
  }
  // why: what the tap was taken to mean
  async function rxSndKeep(x, why) {
    const s = rxMem.s; if (!x || !s) return false; x.info.why = why;
    const put = () => rxSndDo("readwrite", o => o.put({ at: x.at, sr: x.sr, sound: x.sound, info: x.info }));
    try { await put(); } catch (_) {
      try { await rxSndDrop(rxSnd.ats); rxSnd.ats = []; await put(); } catch (_) { return false; }   // no room: the older ones make way
    }
    rxSnd.ats.push(x.at); rxSnd.file = null; s.sounds = (s.sounds || 0) + 1; rxLessonKeep();
    const over = rxSnd.ats.splice(0, Math.max(0, rxSnd.ats.length - RX_SND.most)); if (over.length) rxSndDrop(over).catch(() => {});
    return true;
  }

  /* ---------- the button ----------
     A wrong note on the page is what was misheard. If nothing has been said of the question on the page, it is still the one that is meant when you have
     played part of it, or when a key was struck since it came up and nothing came of it. Otherwise it is the answer before it. */
  const RX_STRUCK = 2;   // the odds, as the closer listener gives them, from which a sound counts as a key here: 98 keys in 100 are above it, and 6 noises in 100
  const rxStruckIn = (r) => !!r && (r.struck || []).some(h => h[2] > RX_STRUCK);
  function rxUnheard() {
    const s = rxMem.s, c = s && s.cur; if (rxPlaying !== "lesson" || !micActive || !c || c.done || c.kind === "quiz" || rxMemRhythm || !currentCols.length) return false;
    if (c.kind === "warm") return !!c.struck || (rxWarm.c === c && rxWarm.tries > 0);   // something was played, and the lesson hasn't begun
    return !!c.struck || activeColIdx > currentCols.findIndex(q => !q.rxRest) || currentCols.some(q => !q.rxGiven && q.notes.some(n => n.solved)) || (rxRowHere() && rxStruckIn(rxRow.last));
  }
  // the sound since the question came up, eight seconds of it at the most, gone over once more for a key that was let go by
  async function rxListenBack(c, x) {
    const cols = currentCols.filter(q => !q.rxRest && q.notes.length).map(q => ({ notes: q.notes.map(n => n.midi), any: !!q.rxAnyOctave, bass: !!q.rxBass })); if (!x || c.kind === "quiz" || rxMemRhythm || !cols.length) return false;
    const all = new Int16Array(x.sound), a = Math.max(0, all.length - 8 * x.sr, Math.round((Math.max(c.dealt + 300, c.t0 || 0) - x.from) / 1000 * x.sr)); if (all.length - a < 0.45 * x.sr) return false;
    const part = new Float32Array(all.length - a); for (let i = 0; i < part.length; i++) part[i] = all[a + i] / 32767;
    return rxStruckIn(await Promise.race([rxlRow(part, x.sr, cols, { tune: rxTuneNow(), own: rxOwnT, give: rxGiveT, still: rxRoomNow(), usual: rxLoudAsRule() }), new Promise(ok => setTimeout(ok, 1200))]));
  }
  async function rxMisheard() {
    const s = rxMem.s, c = s && s.cur; if (rxPlaying !== "lesson" || !s || s.ending || rxSnd.wait) return;
    if (rxUndoLeft() <= 0) { rxToast("That’s as many as one lesson allows."); return; }
    const x = rxSndNow();
    if (c && c.kind === "warm" && !c.done) c.struck = true;   // whoever says at the opening step that it was misheard goes on to the first question
    if (c && !c.done && !c.wrong.length && !rxUnheard()) {
      rxSnd.wait = true; try { if (await rxListenBack(c, x)) c.struck = true; } catch (_) {} rxSnd.wait = false;
      if (rxMem.s !== s || s.cur !== c || c.done) return;   // it was heard after all
    }
    const why = rxMemUndo();
    if (!why) { rxToast(c && c.kind === "warm" ? "Play middle C to begin." : "There’s no answer to take back."); return; }
    const say = rxEl("verdictText").textContent, kept = await rxSndKeep(x, why);
    if (rxPlaying === "lesson" && rxMem.s === s && rxEl("verdictText").textContent === say) rxEl("sayMore").textContent = !kept ? rxMisheardTip(s) : s.undos === 2 ? "Sound saved. “Piano and room” in Settings may help." : "The sound is saved.";
    if (kept && overlayState) rxSndCard();
  }

  /* ---------- the file ---------- */
  const rxCrcs = [];
  function rxCrc(b) {
    if (!rxCrcs.length) for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; rxCrcs[n] = c >>> 0; }
    let c = -1; for (let i = 0; i < b.length; i++) c = rxCrcs[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0;
  }
  // a plain zip with nothing in it squeezed, put together with a breath after every sound, so that the page stays quick. files: [name, bytes, when]
  async function rxZip(files) {
    const text = new TextEncoder(), parts = [], list = []; let at = 0;
    for (const [name, b, when] of files) {
      const n = text.encode(name), d = new Date(when || Date.now()), crc = rxCrc(b), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
      const h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
      [[h, 0x04034b50, 4], [c, 0x02014b50, 6]].forEach(([v, mark, o]) => {   // the same twice: before the bytes, and in the list at the end
        v.setUint32(0, mark, true); v.setUint16(4, 20, true); v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, day, true);
        v.setUint32(o + 10, crc, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, n.length, true);
      });
      c.setUint32(42, at, true); parts.push(h.buffer, n, b); list.push(c.buffer, n); at += 30 + n.length + b.length;
      if (b.length > 1e6) await new Promise(ok => setTimeout(ok));
    }
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, list.reduce((a, x) => a + x.byteLength, 0), true); e.setUint32(16, at, true);
    return new Blob(parts.concat(list, [e.buffer]), { type: "application/zip" });
  }
  function rxWav(x) {
    const d = new Int16Array(x.sound), b = new Uint8Array(44 + d.length * 2), v = new DataView(b.buffer), say = (at, s) => { for (let i = 0; i < s.length; i++) b[at + i] = s.charCodeAt(i); };
    say(0, "RIFF"); v.setUint32(4, 36 + d.length * 2, true); say(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, x.sr, true); v.setUint32(28, x.sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); say(36, "data"); v.setUint32(40, d.length * 2, true);
    b.set(new Uint8Array(d.buffer), 44); return b;
  }
  const rxSndRead = (l) => `Sounds that Reflex misheard. Each was kept when “Misheard” was tapped in a lesson.

Reflex is a piano app: https://bfvaseghi.github.io/reflex/
Its code: https://github.com/bfvaseghi/reflex
MISHEARD.md there says how to play these back through Reflex and how to put the listening right.

${l.map((x, i) => `${i + 1}.wav   the ${Math.round(x.info.seconds)} seconds before the tap, as the microphone gave them (${new Date(x.at).toLocaleString("en-US")})
${i + 1}.json  what was asked, what Reflex heard and how it was set. “at” is in seconds from the start of the sound`).join("\n")}
record.json  the practice record, the same as Settings, Backup file, Save
`;
  async function rxSndMake() {
    const all = (await rxSndDo("readonly", o => o.getAll()) || []).sort((a, b) => a.at - b.at), t = rxSndSent(), fresh = all.filter(x => x.at > t), l = fresh.length ? fresh : all; if (!l.length) return null;
    const text = new TextEncoder(), files = [["README.txt", text.encode(rxSndRead(l))]];
    l.forEach((x, i) => files.push([`${i + 1}.wav`, rxWav(x), x.at], [`${i + 1}.json`, text.encode(JSON.stringify(x.info, null, 1)), x.at]));
    files.push(["record.json", text.encode(JSON.stringify(state))]);
    return new File([await rxZip(files)], `reflex-misheard-${formatLocalISODate(new Date())}.zip`, { type: "application/zip" });
  }
  function rxSndFile(anew) {
    if (anew) rxSnd.file = null; if (rxSnd.file) return rxSnd.file;
    const p = rxSnd.file = { it: null, soon: null }; p.soon = rxSndMake().then(f => p.it = f).catch(() => { if (rxSnd.file === p) rxSnd.file = null; return null; }); return p;
  }
  function rxSndReady() { clearTimeout(rxSnd.soon); rxSnd.soon = setTimeout(() => { if (!rxSnd.busy) rxSndFile(true); }, 400); }
  // a phone hands it to Claude, or to Files, from its share sheet. Anywhere else it is a download
  const rxByHand = () => !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
  async function rxSndSend() {
    if (rxSnd.busy) return; rxSnd.busy = true;
    try {
      const p = rxSndFile(), f = p.it || await p.soon; if (!f) { rxToast("There’s no sound to send."); rxSndLoad(); return; }
      let how = "";
      if (rxByHand() && navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f], title: "What Reflex misheard", text: "Reflex misheard these. Please fix how it listens." }); how = "sent"; }
        catch (e) { if (e && e.name === "AbortError") return; if (e && e.name === "NotAllowedError" && !rxSnd.late) { rxSnd.late = true; rxToast("It’s ready now. Tap once more."); return; } }
      }
      if (!how) {
        const url = URL.createObjectURL(f), a = document.createElement("a"); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); how = "saved";
      }
      rxSnd.late = false; rxSnd.how = how; try { localStorage.setItem(RX_SND.name + "_sent", String(Date.now())); } catch (_) {}
      if (how === "saved") rxToast("It’s in your downloads. Add it to a chat with Claude.");
      if (overlayState) rxSndCard(); rxSndRow();
    } finally { rxSnd.busy = false; }
  }
  async function rxSndClear(quiet) {
    try { await rxSndDo("readwrite", o => o.clear()); rxSnd.ats = []; rxSnd.file = null; if (!quiet) rxToast("Deleted."); } catch (_) { if (!quiet) rxToast("That didn’t work. Try again."); }
    rxSndRow();
  }

  /* ---------- where it is offered: the page that ends a lesson, and Settings ---------- */
  function rxSndCard() {
    const el = rxEl("ovHeard"), s = rxMem.s, n = Math.min((s && s.sounds) || 0, rxSnd.ats.length), on = rxPlaying === "lesson" && n > 0; el.classList.toggle("hidden", !on); if (!on) { el.innerHTML = ""; return; }
    const fresh = rxSndFresh().length > 0, hand = rxByHand();
    el.innerHTML = `<span><b>Misheard ${rxTimes(n)}</b><small>${fresh ? "The sound is saved" : rxSnd.how === "saved" ? "In your downloads" : "Sent"}</small></span><button type="button" class="btn-soft" data-rx-act="sendsound">${fresh ? hand ? "Send to Claude" : "Save for Claude" : hand ? "Send again" : "Save again"}</button>`;
    rxSndReady();
  }
  function rxSndRow() {
    const el = rxEl("soundRow"), n = rxSnd.ats.length, fresh = rxSndFresh().length; el.classList.toggle("hidden", !n); if (!n) return;
    rxEl("soundHelp").textContent = fresh ? `${fresh === 1 ? "One" : fresh} saved on this device` : "Sent. Deleted here tomorrow";
    rxEl("soundSend").textContent = `${rxByHand() ? "Send" : "Save"}${fresh ? "" : " again"}`;
    if (rxView === "settings") rxSndReady();
  }
