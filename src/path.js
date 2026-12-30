  /* =====================================================================
     THE PROGRAM
     What there is to learn, in the order it comes, and how far along you are: seventeen sets of chords and ten of notes, one of each a day. Each
     set has one idea that holds for all of it. The order of the chords is the order music uses them in, and what a set brings is counted in songs:
     how many of the songs in hits-data.js can be played with the chords up to there.
     ===================================================================== */
  const RX_SONGS_ALL = 739;   // the hit songs the order of the chords was counted in (McGill Billboard)
  const rxHitCounts = {};
  function rxHitCount(names) {
    const has = names instanceof Set ? names : new Set(names), key = [...has].sort().join(); if (key in rxHitCounts) return rxHitCounts[key];
    return rxHitCounts[key] = rxHits().filter(h => h.rows.some(keys => rxHitWays(keys, has).length)).length;
  }
  // the chords you can play from their names: learned, or known before they were taught
  function rxChordsKnown() { return Object.keys(rxM().items).concat(rxSureIds()).filter(id => rxFacet(id) === "chy").map(rxKey); }
  function rxSongsSay(ids) {
    const add = [...new Set(ids.filter(id => rxFacet(id) === "chy").map(rxKey))], had = rxChordsKnown().filter(c => !add.includes(c)); if (!add.length) return "";
    const a = rxHitCount(had), b = rxHitCount(had.concat(add)), it = add.length === 1 ? "it" : "them";
    return b - a < 3 ? "" : a ? `With ${it} you have the main chords of ${b} songs, up from ${a}.` : `They alone are the main chords of ${b} songs.`;
  }

  // how well a chord is known, from its name and on the page
  const rxIdStage = (id) => rxSure(id) ? 3 : rxShown(id), rxNameStage = (k) => rxIdStage("chy:" + k), rxPageStage = (k) => rxIdStage("chs:" + k);
  // how many chords have been met: one number, or two while the names are ahead of the page
  function rxChordsMet() { const l = rxTrackItems("chords"), n = (f) => l.filter(id => rxFacet(id) === f && rxIdStage(id)).length; return [n("chy"), n("chs")]; }
  function rxProgram() {
    const seen = [], chords = RX_GROUPS.filter(g => /^CS/.test(g.id)).map(g => {
      const names = g.items.map(rxKey), ids = names.flatMap(k => ["chy:" + k, "chs:" + k]); seen.push(...names);
      return { kind: "chords", g, names, ids, left: ids.filter(rxUnmet), songs: rxHitCount(seen) };
    }), notes = RX_GROUPS.filter(g => g.track === "notes").map(g => ({ kind: "notes", g, ids: g.items, left: g.items.filter(rxUnmet) }));
    [chords, notes].forEach(l => { const at = l.findIndex(x => x.left.length); l.forEach((x, i) => { x.n = i + 1; x.now = i === at; x.done = at < 0 || i < at; }); l.at = at < 0 ? l.length : at + 1; });
    return { chords, notes };
  }
  /* When it will all have been met, at the rate you have been going, and when the last of it can be memorized: a day, a week and four weeks
     after that. In the first days there is no rate yet, so it says what a lesson a day would do. */
  function rxProgramWhen(p) {
    let days = 0, half = 0; p.chords.forEach(x => { if (!x.left.length) return; if (x.left.length < x.ids.length) { if (++half % 2) days++; } else days++; });
    const sets = p.notes.reduce((a, x) => a + (!x.left.length ? 0 : x.left.length > 5 ? 2 : 1), 0), need = Math.max(days, sets); if (!need) return "";
    const today = rxDayNo(rxMemToday()), on = [...new Set((state.guidedHistory || []).filter(h => h && !h.only && h.memory).map(h => rxDayNo(h.date)))].filter(d => d <= today), first = on.length ? Math.min(...on) : today, span = Math.min(21, today - first + 1);
    const rate = span < 5 ? 1 : Math.max(0.15, on.filter(d => today - d < span).length / span), at = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString("en-US", { month: "long", day: "numeric" }); }, last = Math.ceil(need / rate);
    return `${rate > 0.93 ? "At a lesson a day" : "At the rate you’ve been going"} you’ll have met all of it by <b>${at(last)}</b>. A thing counts as memorized once it has lasted a day, then a week, then four weeks, so the last of it gets there around <b>${at(last + 36)}</b>.`;
  }

  // a chord in whole notes, engraved, its sharps and flats in as many columns as keep them apart
  function rxWhole(x, y, g, ss, marks, c) {
    const ledger = (q) => `<path d="M${muN(x - 1.25 * g)} ${muN(muY(y, g, q))}h${muN(2.5 * g)}" stroke="${muV("staff2")}" stroke-width="1.5"/>`, at = []; let o = "";
    ss.map((s, i) => [s, marks[i]]).sort((p, q) => q[0] - p[0]).forEach(([s, a], i) => {
      if (!i) for (let q = 10; q <= s; q += 2) o += ledger(q);
      if (i === ss.length - 1) for (let q = -2; q >= s; q -= 2) o += ledger(q);
      o += rxG("noteheadWhole", x - 0.84 * g, muY(y, g, s), g / 10, muV(c));
      if (!a) return;
      let k = 0; while (at[k] != null && at[k] - s < 6) k++;
      at[k] = s; o += rxG(a === "b" ? "flat" : "sharp", x - (2.1 + 1.12 * k) * g, muY(y, g, s), g / 10, muV(c));
    });
    return o;
  }
  /* ---------- a set, written out ----------
     Its chords or its notes as they stand on the staff, with their names under them in the colour of how well they are known. */
  function rxSetStaff(cols, low, W) {
    const g = 9, all = cols.flatMap(c => c.at), up = Math.max(0, Math.max(...all) - 8) * g / 2 + 1.6 * g, down = Math.max(0, -Math.min(...all)) * g / 2 + 1.5 * g, y = up + 4 * g, H = y + down + 21, x0 = 4.4 * g, dx = Math.min(76, (W - x0 - 6) / cols.length);
    let b = muLines(y, g, 0, W, "staff", 1.3) + rxG(low ? "fClef" : "gClef", 4, y - (low ? 3 : 1) * g, g / 10, muV("clef"));
    cols.forEach((c, i) => { const x = x0 + dx * (i + 0.5); b += rxWhole(x, y, g, c.at, c.marks, c.k ? MU_K[c.k] : "wait") + muSym(x, H - 5, c.name, 17, c.nk ? MU_K[c.nk] : "mute"); });
    return muSvg(W, H, b, ` role="img" aria-label="${rxEsc(cols.map(c => c.name).join(", "))}"`);
  }
  function rxSetPicture(x, W) {
    if (x.kind === "chords") return rxSetStaff(x.names.map(k => ({ at: RX_CHORD[k].tones.map(t => (t[1] - 4) * 7 + RX_LETTERS.indexOf(t[0]) - 2), marks: RX_CHORD[k].tones.map(t => t[2] === 1 ? "#" : t[2] === -1 ? "b" : ""), name: RX_CHORD[k].symbol, k: rxPageStage(k), nk: rxNameStage(k) })), false, W);
    return ["treble", "bass"].map(clef => { const l = x.ids.map(id => [id, POS_BY_ID[rxKey(id)]]).filter(q => q[1].clef === clef); return l.length ? rxSetStaff(l.map(([id, q]) => ({ at: [q.d + (clef === "bass" ? 10 : -2)], marks: [""], name: q.letter, k: rxIdStage(id), nk: rxIdStage(id) })), clef === "bass", W) : ""; }).join("");
  }
  let rxSetOpen = "";   // the set whose card is open
  function rxProgramHtml() {
    const p = rxProgram(), W = Math.max(200, Math.min(680, document.documentElement.clientWidth) - 2 * rxGut() - 44), when = rxProgramWhen(p), [byName, onPage] = rxChordsMet();
    if (rxSetOpen === "") { const now = p.chords.find(x => x.now) || p.notes.find(x => x.now); rxSetOpen = now ? now.g.id : "-"; }
    const row = (x) => {
      const open = rxSetOpen === x.g.id, names = x.names ? x.names.map(k => `<em style="color:var(--${rxNameStage(k) ? MU_K[rxNameStage(k)] : "mute"})">${rxSymHtml(RX_CHORD[k].symbol)}</em>`).join("") : rxEsc(x.g.title), learned = !x.left.length;
      const say = x.kind === "chords" ? x.songs > (x.n > 1 ? p.chords[x.n - 2].songs : 0) ? `${x.songs} songs` : "" : "";
      return `<li class="${x.now ? "is-now" : x.done ? "is-done" : ""}${open ? " is-open" : ""}"><button type="button" class="pr-h" data-set="${x.g.id}" aria-expanded="${open}"><i>${x.done ? `<svg><use href="#i-check"/></svg>` : x.n}</i><b${x.names ? "" : ' class="is-words"'}>${names}</b><span>${say}</span></button>${open ? `<div class="pr-in">${rxSetPicture(x, W)}<p>${rxEsc(x.g.say)}</p><button type="button" class="btn-white" data-go="${learned ? "test" : "learn"}" data-of="${x.g.id}">${learned ? "Go over them" : x.kind === "chords" && !x.left.some(id => rxFacet(id) === "chy") ? "Learn them on the page" : "Learn them now"}</button></div>` : ""}</li>`;
    };
    const part = (title, l, count) => `<section class="prog"><h2>${title}<span>${count}</span></h2><ol>${l.map(row).join("")}</ol></section>`;
    return `<header class="tp-head"><button type="button" class="icon-btn" data-do="back" aria-label="Back"><svg><use href="#i-prev"/></svg></button><h1>The program</h1></header>
      <p class="tp-say pr-lead">A set of chords and a set of notes in each lesson, in the order music uses them. ${when}</p><div class="keyline">${RX_KEYLINE}</div>
      ${part("Chords", p.chords, byName === onPage ? `<b>${byName}</b> of 52` : `<b>${byName}</b> by name, <b>${onPage}</b> on the page`)}${part("Notes", p.notes, `<b>${p.notes.reduce((a, x) => a + x.ids.length - x.left.length, 0)}</b> of 44`)}
      <section class="prog"><h2>Beside them</h2><p class="pr-more">From the third day, one other kind of thing at a time: ${rxHasRhythm() ? "rhythm, " : ""}scales, chords turned upside down, sharps and flats, key signatures and intervals. All of them are under Memorize.</p></section>`;
  }
  // “Chords: step 3 of 17. Notes: step 3 of 10.”
  function rxProgramSay(kind) {
    const p = rxProgram(), [n, page] = rxChordsMet(), a = (l, w) => l.some(x => x.left.length) ? `${w}: step ${l.at} of ${l.length}` : `${w}: all met`, c = n > page + 3 ? `Chords: ${n} by name, ${page} on the page` : a(p.chords, "Chords");
    return kind ? c : `${c}. ${a(p.notes, "Notes")}.`;
  }
  function rxProgramDo(e) {
    const h = e.target.closest("[data-set]"), go = e.target.closest("[data-go]");
    if (h) { const y = h.getBoundingClientRect().top; rxSetOpen = rxSetOpen === h.dataset.set ? "-" : h.dataset.set; rxEl("howBox").innerHTML = rxProgramHtml(); const n = rxEl("howBox").querySelector(`[data-set="${h.dataset.set}"]`); if (n) { window.scrollBy(0, n.getBoundingClientRect().top - y); n.focus({ preventScroll: true }); } return true; }
    if (go) {
      const p = rxProgram(), x = p.chords.concat(p.notes).find(q => q.g.id === go.dataset.of), learn = go.dataset.go === "learn", ids = learn ? x.left.slice(0, 8) : x.ids.filter(id => rxSt(id)); if (!ids.length) return true;
      rxMem.from = "how"; rxStartOnly(x.kind, learn ? "learn" : "test", ids, x.kind === "chords" ? rxAndList(x.names.map(k => RX_CHORD[k].symbol)) : x.g.title); return true;
    }
    return false;
  }

  /* ---------- songs with the chords you know ---------- */
  let rxSongsAll = false;
  function rxSongsHtml() {
    const l = rxHitsNow(), show = rxSongsAll ? l : l.slice(0, 40), next = rxNextChordIds(null), more = next.length ? rxSongsSay(next) : "";
    const row = (x) => `<li><button type="button" data-song="${x.h.i}"><b>${rxEsc(x.h.t)}</b><span>${rxEsc(x.h.by)}, ${x.h.y}</span><em>${x.l.map(k => rxSymHtml(RX_CHORD[k].symbol)).join("<s></s>")}</em></button></li>`;
    return `<header class="tp-head"><button type="button" class="icon-btn" data-do="back" aria-label="Back"><svg><use href="#i-prev"/></svg></button><h1>Songs</h1><p><b>${l.length}</b> of ${rxHits().length}</p></header>
      <p class="tp-say pr-lead">${l.length ? "Four chords from each, in a key where you know them all. Tap one to play it." : "Songs come once you know three chords."}${more ? ` ${rxEsc(more.replace("them", rxAndList([...new Set(next.map(rxKey))].map(k => RX_CHORD[k].symbol))))}` : ""}</p>
      ${l.length > 3 ? `<button type="button" class="btn-main" data-do="ten">Play ten, one after another</button>` : ""}<ul class="songs">${show.map(row).join("")}</ul>${l.length > show.length ? `<button type="button" class="link songs-all" data-do="allsongs">See all ${l.length}</button>` : ""}`;
  }
  // one song, each of its rows on the staff and then by name, in two or three keys
  function rxStartSong(i) {
    const h = rxHits()[i], know = rxHitKnow(), rows = []; if (!h) return;
    const ways = h.rows.map(keys => rxHitWays(keys, know.names)), n = Math.max(...ways.map(w => w.length));
    for (let k = 0; k < Math.min(3, n) && rows.length < 6; k++) ways.forEach(w => { const l = w[k]; if (!l || rows.length >= 6) return; const hit = [h.t, h.by, h.y]; if (l.every(c => know.read.has(c))) rows.push({ id: `row:s||${l.join()}`, hit }); if (rows.length < 6) rows.push({ id: `row:c|${rows.length % 4 < 2 ? "r" : "l"}|${l.join()}`, hit }); });
    rxMem.from = "how"; rxStartOnly("chords", "row", [], `“${h.t}”`, false, rows);
  }
  let rxTens = 0;
  function rxStartTen() { rxMem.from = rxMem.from || "how"; const rows = rxPickHits(10, [], 1000 + ++rxTens); if (rows.length) rxStartOnly("chords", "row", [], "Songs", false, rows); }

  /* ---------- what to work on now ----------
     The top of Memorize: the chords that come next and what they bring, and what has been missed and not yet put right. */
  function rxTrouble() {
    const m = rxM(), today = rxMemToday();
    return Object.keys(m.items).filter(id => RX_GROUP_OF[id] && !rxIsRh(id) && m.items[id].fails && m.items[id].over !== today && (m.items[id].stage || 1) === 1).sort((a, b) => m.items[b].fails - m.items[a].fails || (m.items[a].lastSeen || 0) - (m.items[b].lastSeen || 0)).slice(0, 8);
  }
  function rxNextChords() { return rxNextChordIds(null); }
  function rxNextHtml() {
    const next = rxNextChords(), names = [...new Set(next.map(rxKey))], slip = rxTrouble(), page = next.length && !next.some(id => rxFacet(id) === "chy"), say = page ? "You know their names. Now on the page." : rxSongsSay(next);
    if (!next.length && !slip.length) return "";
    return `<div class="next">${next.length ? `<div class="next-in"><h2>${names.length === 1 ? "Your next chord" : "Your next chords"}</h2><p class="next-ch${names.length > 4 ? " is-many" : ""}">${names.map(k => `<b>${rxSymHtml(RX_CHORD[k].symbol)}</b>`).join("")}</p>${say ? `<p>${rxEsc(say)}</p>` : ""}<button type="button" class="btn-main" data-next="learn">Learn ${names.length === 1 ? "it" : "them"} now</button></div>` : ""}
      ${slip.length ? `<button type="button" class="row row-btn" data-next="slip"><span><b>Trouble spot${slip.length === 1 ? "" : "s"}: ${rxEsc(rxNames4(slip))}</b><small>Missed last time. Go over ${slip.length === 1 ? "it" : "them"} now.</small></span><svg class="chev"><use href="#i-next"/></svg></button>` : ""}</div>`;
  }
  // the first few by name, and how many more
  function rxNames4(ids) { const n = [...new Set(ids.map(id => rxFacet(id) === "note" ? rxPosName(id) : rxShortLabel(id)))]; return n.length > 4 ? `${n.slice(0, 3).join(", ")} and ${n.length - 3} more` : rxAndList(n); }
  function rxNextDo(what) {
    rxMem.from = "practice"; rxPicked.clear();
    if (what === "learn") rxStartOnly("chords", "learn", rxNextChords());
    else { const ids = rxTrouble(); if (ids.length) rxStartOnly(RX_GROUP_OF[ids[0]].track, "test", ids, "Trouble spots"); }
  }

  /* ---------- the plan, drawn ---------- */
  function rxPlanHtml(p, head) {
    return `<div class="plan">${head ? `<h3>${head}</h3>` : ""}<ol>${rxPlanRows(p).map(([k, name, what, mins]) => `<li data-part="${k}"><b>${name}</b> <span>${mins} min</span><p>${rxEsc(what)}</p></li>`).join("")}</ol></div>`;
  }

  /* ---------- how a lesson works ----------
     One screen: what it does, and the study behind each part. */
  const RX_HOW = [
    ["Notes and chords come in lines, not one at a time.", "After a school year of lessons, beginners who had met new notes in short patterns read better at sight than those taught one note at a time, 39 points to 26.", "MacKnight 1975", "https://doi.org/10.2307/3345200"],
    ["Chords are learned on the page, as shapes.", "Of seven tests, the one that best told how well a pianist reads at sight was remembering chords seen for a moment. So each chord is learned from its name and on the staff on the same day.", "Waters, Townsend and Underwood 1998", "https://doi.org/10.1111/j.2044-8295.1998.tb02676.x"],
    ["First the pattern, then the music.", "Beginners who drilled patterns before they read improved in pitch, rhythm and flow. Those who only read improved in pitch alone.", "Pike and Carter 2010", "https://doi.org/10.1177/0255761410373886"],
    ["A new thing is asked two or three times, then left until tomorrow.", "Going over something again once you’ve got it helps for about a week. By four weeks almost nothing is left of the extra.", "Rohrer and others 2005", "https://doi.org/10.1002/acp.1083"],
    ["After that you meet it in songs, a different one every time.", "Practicing with different examples carried over to new ones better than practicing with the same one, in four experiments out of four.", "Butler and others 2017", "https://doi.org/10.1037/xap0000142"],
    ["It comes back the next day, and after that just before you’d forget it.", "FSRS, the scheduler in Anki, picks the day from your own answers. In a study, right once in each of three sessions beat right three times in one, 68% to 26% a week later.", "Rawson and Dunlosky 2022", "https://doi.org/10.1177/09637214221100484"],
    ["Old and new are mixed.", "Pianists played melodies faster two days later when they had practiced them in mixed order, though one at a time felt better to them.", "Abushanab and Bishara 2013", "https://doi.org/10.3758/s13421-013-0311-z"],
    ["The chords come in the order music uses them.", `Counted in ${RX_SONGS_ALL} hit songs and 607 piano pieces. The first nine chords are enough for about half of the songs.`, "McGill Billboard and DCML", "https://ddmal.music.mcgill.ca/research/The_McGill_Billboard_Project_(Chord_Analysis_Dataset)/"],
    ["Every lesson ends with music you haven’t seen.", "Practice explained nearly half of the difference between pianists in how well they read at sight.", "Meinz and Hambrick 2010", "https://doi.org/10.1177/0956797610373933"]
  ];
  function rxHowHtml() {
    return `<header class="tp-head"><button type="button" class="icon-btn" data-do="back" aria-label="Back"><svg><use href="#i-prev"/></svg></button><h1>How a lesson works</h1></header>
      <ol class="how">${RX_HOW.map(([a, b, who, url]) => `<li><b>${a}</b><p>${b} <a href="${url}" target="_blank" rel="noopener">${who}</a></p></li>`).join("")}</ol>
      <p class="tp-say how-not">It hears which keys you play${rxHasRhythm() ? " and when" : ""}. It can’t see your hands, so fingering, posture${rxHasRhythm() ? "" : ", rhythm"} and tone are for you and a teacher.</p>`;
  }

  /* ---------- the pages behind a page ---------- */
  let rxLeaf = "how";
  function rxOpenLeaf(name, from) { rxLeaf = name; rxHowFrom = from; if (name === "program") rxSetOpen = ""; if (name === "songs") rxSongsAll = false; rxGo("how"); }
  function rxLeafHtml() { return rxLeaf === "program" ? rxProgramHtml() : rxLeaf === "songs" ? rxSongsHtml() : rxHowHtml(); }
  function rxLeafTap(e) {
    const b = e.target.closest("[data-do]"), song = e.target.closest("[data-song]");
    if (b && b.dataset.do === "back") { rxGo(rxHowFrom); return; }
    if (b && b.dataset.do === "ten") { rxMem.from = "how"; rxStartTen(); return; }
    if (b && b.dataset.do === "allsongs") { rxSongsAll = true; rxEl("howBox").innerHTML = rxSongsHtml(); return; }
    if (song) { rxStartSong(Number(song.dataset.song)); return; }
    rxProgramDo(e);
  }
