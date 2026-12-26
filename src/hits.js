  /* =====================================================================
     IN SONGS
     Once a chord has been learned it is met again in songs, a different one every time: four chords the way the song has them, in whichever key
     you know all of them, with the title over them. Half are written out on the staff and half are names, as on a lead sheet.
     Doing the same thing again in a new setting carries further than doing it again in the same one (Butler and others 2017), and nobody
     has to play the same chord twelve times to nobody's tune. A song you have played stays away for a month.
     ===================================================================== */
  const RX_HIT_REST = 30;   // days before a song comes round again
  const RX_HIT_STEP = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];   // which letter so many half steps above the key note is written with
  const RX_HIT_KEYS = { "": ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"], m: ["A", "E", "B", "F#", "C#", "G#", "Eb", "Bb", "F", "C", "G", "D"] };
  const rxPcOf = (root) => (LETTER_SEMI[root[0]] + (root[1] === "#" ? 1 : root[1] === "b" ? 11 : 0)) % 12;
  // a chord with its seventh left off
  const rxPlain = (name) => { const [, root, kind] = name.match(/^([A-G][#b]?)(.*)$/); return root + ({ 7: "", maj7: "", m7: "m", dim7: "dim" }[kind] != null ? { 7: "", maj7: "", m7: "m", dim7: "dim" }[kind] : kind); };
  let rxHitList = null;
  function rxHits() {
    if (rxHitList) return rxHitList;
    return rxHitList = RX_HITS.split("\n").map((ln, i) => {
      const [t, by, y, w, rows] = ln.split("|");
      return { i, t, by, y, w: Number(w), key: `${t}|${by}`, rows: rows.split(";").map(r => rxHitKeys(r.trim().split(" ").map(x => { const m = x.match(/^(\d+):?(.*)$/); return [Number(m[1]), m[2]]; }))) };
    });
  }
  // a row in every key in which its chords are written the way they are taught
  function rxHitKeys(row) {
    const minor = row.some(([up, k]) => !up && /^m(?!aj)/.test(k)), out = [];
    RX_HIT_KEYS[minor ? "m" : ""].forEach(root => {
      const L = RX_LETTERS.indexOf(root[0]), pc = rxPcOf(root), l = row.map(([up, kind]) => {
        const letter = RX_LETTERS[(L + RX_HIT_STEP[up]) % 7], a = ((pc + up - LETTER_SEMI[letter] + 18) % 12) - 6; if (Math.abs(a) > 1) return null;
        const name = letter + (a === 1 ? "#" : a === -1 ? "b" : "") + kind; return RX_GROUP_OF["chy:" + name] ? name : RX_GROUP_OF["chy:" + rxPlain(name)] ? rxPlain(name) : null;
      });
      if (l.every(Boolean)) out.push(l);
    });
    return out;
  }
  // the ways one row can be played with the chords in names: sevenths where they are known, plain chords where they aren't
  function rxHitWays(keys, names) {
    return keys.map(l => l.map(x => names.has(x) ? x : rxPlain(x))).filter(l => l.every(x => names.has(x)) && new Set(l).size >= 3 && !l.some((x, i) => i && x === l[i - 1]));
  }
  function rxHitLog() { const t = rxTeacher(); return t.songs || (t.songs = {}); }
  function rxHitPlayed(key) { const log = rxHitLog(), now = rxDayNo(rxMemToday()); log[key] = now; Object.keys(log).forEach(k => { if (now - log[k] > 2 * RX_HIT_REST) delete log[k]; }); }
  // the chords whose names, and whose look on the page, have been met
  function rxHitKnow(more) {
    const has = (f) => new Set(Object.keys(rxM().items).concat(rxSureIds(), more || []).filter(id => rxFacet(id) === f).map(rxKey));
    return { names: has("chy"), read: has("chs"), low: new Set(Object.keys(rxM().items).concat(rxSureIds(), more || []).filter(id => /^note:[A-G]3$/.test(id)).map(id => rxKey(id)[0])) };
  }
  /* n rows for one day. The chords that are new today come first, and what has been in a row already makes room for what hasn't. No row comes
     twice, and the songs nearly everyone knows come more often. The same day gives the same songs, so Today can name them. */
  function rxPickHits(n, more, salt) {
    if (!(n > 0)) return [];
    const know = rxHitKnow(more), fresh = new Set((more || []).filter(id => /^ch[ys]:/.test(id)).map(rxKey)), log = rxHitLog(), now = rxDayNo(rxMemToday()), out = [], had = {}, rows = new Set(), songs = new Set();
    let seed = now * 7919 + (salt || 0) * 104729 + know.names.size * 31 + 17; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; rnd(); rnd();
    let pool = [];
    const reads = {}, page1 = (l) => { const at = l.join(); return at in reads ? reads[at] : (reads[at] = l.every(c => know.read.has(c)) && rxRowFits(l)); };
    const fill = (rest) => { pool = []; rxHits().forEach(h => { if (songs.has(h.key) || (log[h.key] != null && now - log[h.key] < rest)) return; h.rows.forEach(keys => { const ways = rxHitWays(keys, know.names); ways.forEach(l => pool.push({ h, l, at: l.join(), page: page1(l), w: (h.w === 2 ? 3 : 1) / Math.sqrt(ways.length) })); }); }); };
    fill(RX_HIT_REST);
    for (let k = 0; k < n; k++) {
      if (!pool.some(x => !rows.has(x.at) && !songs.has(x.h.key))) { fill(3); if (!pool.some(x => !rows.has(x.at) && !songs.has(x.h.key))) break; }
      // on the staff and by name in turn, wherever the chords can be read and their sharps and flats have room
      const free = pool.filter(x => !rows.has(x.at) && !songs.has(x.h.key)), staff = k % 2 === 0 && free.some(x => x.page);
      const list = (staff ? free.filter(x => x.page) : free).map(x => {
        const set = [...new Set(x.l)], news = set.filter(c => fresh.has(c) && !had[c]).length, some = set.filter(c => fresh.has(c)).length, times = set.reduce((a, c) => a + (had[c] || 0), 0);
        return { x, w: x.w * (1 + 6 * news) * (1 + 0.5 * some) / (1 + 0.5 * times) };
      });
      let r = rnd() * list.reduce((a, q) => a + q.w, 0), got = list[list.length - 1].x; for (const q of list) if ((r -= q.w) <= 0) { got = q.x; break; }
      rows.add(got.at); songs.add(got.h.key); [...new Set(got.l)].forEach(c => { had[c] = (had[c] || 0) + 1; });
      const page = staff || !got.l.every(c => know.names.has(c)), low = page && k % 4 === 2 && got.l.every(c => know.low.has(c[0]));
      out.push({ id: page ? `row:s|${low ? "b" : ""}|${got.at}` : `row:c|${k % 4 === 1 ? "r" : "l"}|${got.at}`, hit: [got.h.t, got.h.by, got.h.y] });
    }
    return out;
  }
  // “Stand by Me,” “Zombie” and 6 more
  function rxHitSay(hits, n) {
    const t = hits.map(h => h.hit[0]), k = Math.min(n || 2, t.length), more = t.length - k, q = (x, comma) => `“${x}${comma ? "," : ""}”`;
    if (!t.length) return "";
    if (!more) return t.length === 1 ? q(t[0]) : t.length === 2 ? `${q(t[0])} and ${q(t[1])}` : t.map((x, i) => i === t.length - 1 ? `and ${q(x)}` : q(x, true)).join(" ");
    return `${t.slice(0, k).map((x, i) => q(x, i < k - 1)).join(" ")} and ${more} more`;
  }
  // every song there is a row for with the chords you know, the ones everyone knows first
  function rxHitsNow() {
    const know = rxHitKnow(), out = [];
    rxHits().forEach(h => { const ways = h.rows.flatMap(keys => rxHitWays(keys, know.names)); if (ways.length) out.push({ h, l: ways[0], n: ways.length }); });
    return out.sort((a, b) => b.h.w - a.h.w || (a.h.t.replace(/^(The|A|\W+) ?/, "") < b.h.t.replace(/^(The|A|\W+) ?/, "") ? -1 : 1));
  }
