  /* =====================================================================
     WHICH CHORDS, AND WHY THOSE
     Chords are taught in the order music uses them. What that buys is counted in songs: how many of 739 hit songs you could play with the
     chords you know, each song moved to whichever key suits you best, and its sevenths and other extras played as plain chords.
     The songs are the McGill Billboard set (Burgoyne, Wild and Fujinaga 2011): a sample of the American charts from 1958 to 1991 with its chords
     written down by ear. Here each is only the chords it uses: twelve bits for the major ones, twelve for the minor, twelve for the
     diminished, in base 36, with *n for n songs that use the same.
     ===================================================================== */
  const RX_SONG_SETS = "35s 2wao 9zlds*4 9zojk a2eio a2hog b9y4g baark bk4qo ckav4 u1la8 ua3uo wjhmo wjksg 1dxyww*2 1dzdhc*4 1e97gg*2 1f8bnk*2 1ygtmo 34g8p0 34g8pc 3m7g8w 4q5qm8 4r21og 5trh1c 5trtog 5tsvls*4 5u3280 5v0f7k*2 5v1ts0 5vmwao 5yx2bk 601mgw 95mlmo*4 95my9s*2 95y6tc*2 96vwg0*2 976scg 9s6l1c adn340 bdjcow*3 bdjfuo bdm5ts bduoe8 c03c3k c03c74 cht1xc ciffuo d5jfuo dmp1xc dmpekg dmqt4w dn21og funk74 gxbkzk oa0gzk qzev40 trdclc v0t9c0 10whzwg*61 10whzwi*2 10wi328 10wicjk 10wjegw*30 10wjeh4 10wjhmo*2 10wjr40 10wp0qo 10xqy2o*13 10xqy9s 10xraps 10xrapu 10xscn4*17 10xwwzk 1108xkw 111hslc*2 111j75s*5 112qqrk*7 112r3eo 112s5c0*15 112s5c8 112s8hs*2 112xrls 115a1og 115ln9c 11gh6o0 11gil8g 121po8w 12kfk74 134eqyo 134eu4g 134g5j4 134g8ow 134gi68 134q2o0 134qc5c 135np4w 135pgck 13aowe8 13odxq8 148iqrk 149nh8g 15ccwlc*2 15cd98g 15dkg74 15dlzi8 15hbaps 15hcpa8*2 15ilngg*3 15im03k 15ir9q8 15julmo 16hkbgi 17qiubk 19s505c*23 19s505d 19s53b4 19s5csg*6 19s5cu8 19s6eps*3 19s6rcw 19s7ta8 19s9khs*2 19sg8ow 19sgohs 19tdybk*10 19teayo*4 19tfcw0*5 19tfg1s 19tfpj4*6 19tfpky 19tgrgg 19th43k*2 19ti60w 19ti62o 19tiio0 19tscn4 19x4su8*2 19x67eo*2 19x6k1s 19ydr0g 19yf5kw*8 19yf5z4 1a0x1xc 1ac4mps 1addhq8 1aw3dog*2 1awem80 1awf20w 1axgjk0 1c01r7k*3 1c1b20w*2 1c1c3yg 1c1dybk 1c1m134 1c1np4w 1c1nsb4 1c2jnk0 1c6bwn4 1ck0xz4 1d404qo 1d41vy8 1d592ww*4 1d5962o 1d59fk0*8 1d59fls 1d59h4w 1d5ahhc 1d5au4g 1d5bw1s 1d5dn9c 1d5dnb4 1d5ko3m 1dalvd4 1e7zwu8 1e97gg0*3 1e97ghs 1e97t34*2 1e98v0g*4 1e997nk*6 1e997og 1e9998g 1e9a9mo 1e9am80 1e9c0sg 1eczpj4 1ee7ls0 1ee8npc 1gfx3pc 1ja054w 1jrqdxc 1n9vny8 1nsrp4w 1rjf0n4 1snde68 1trn3gg 1uwdhhc 1uwnnr4 1y759ts 1ydff9c 28qpudc 28tce80 28tj2io 29w8em8 2aeqayo 2ag7y0w 2ayphq8 2ayphqc 2aypr7k 2b17aww*4 2b17e68 2b1ijgg 2bin6rk 2bmo7y8 2jucf7k 2jud474 2juzl6o 2jwub5s 2jwuef4 2l0z0cw 2ocnwgg 2qkimtc 2qkl9mo 2qkl9q8 2ssfaps 2sshekg 325n0n4 32phzpc*3 32td1xc 32ya4n4 32ycum8 38t95a8 38t9etc 39m36yo 39xlhc0 39yggzk 39yhse8 39yi51c*2 39zs8aq 3ah9fkg 3aifx8g 3aiitkw 3ajrmdg 3b7fym8 3b7zmkg 3fia32c 3kgw7wg 3r8bke8 3ssr280 3tcf0g0*2 3tcka2o 3texyps 3tg5uyo 3th3x8g 3woa51c 3wvrytc 3xh08hs 3xsbeys 53ejlz4*15 53el0jk*4 53ep88w 53epekg 53eqmtc*3 53fsk5c 53fsp34 53ftyps 53jjeo0*4 53jkt8g*2 53jkt8i 53jp0xs*2 53jp79c 53jqfi8*2 53jqfpc 53jun7k*2 53k1o1s 53kscu8 53ktreo*3 53ktrsw 53ktukg 53ku41s 53kycjk 53kzdog*2 53kzk00 53kzzsw 53l3lds 53lam80 53yof0g 55mgjcw 58ecav4 5a2lji8 5a3k7wg 5a3kb28 5a79nuo 5amaghs 5ca6m80*4 5ca6yv4 5ca80sg*2 5ca8dfk*3 5cai7eo 5cbfke8*6 5cbfkg0 5cbfx1c*5 5cbgyyo*4 5cbhbt4 5cbhd6o 5cbherk 5cbsk7c 5cf6eww*2 5cf7thc*2 5cfcdts 5cgfd34 5cgfd4w 5cggrnk 5cgh4ao*2 5cgmdxc 5cgmwxs 5cgv5z4 5cgxz40 5d0fyf4 5eodyww 5f3udq8 5l60nb4 5latlhc 5lautq8 5lautqa 5lav6dc 5lb0g00 5lb0g76 5lbbojk 5lc3rwg 5lc9e80 5lvxji8 5lwu6f4 5u1gzcw 5u2pkw0 5u2rc3k 5u32kn4 5u6hu67 5u6i6m8 5u7wef4 5un4934 5uqll34 5us6tq8 6dgo7i8 6e18zr4 757jls0 757tfr4 75bagn4 7djeg3k 7dkhs00 7e4w2e0 7e5oie0 7mytm9s 7rigs1s 7w27pq8 akejbpc aouctts aoufmyo aoufwg0 aouo2dc aouof0g aouqvi8 aouxa80 aow0vsw aowuq68 aowutc0 aowvfgg aowxjb4*2 aowxjpc aowyxvk aox12io aox8rv8 aox8v10 aox97nk*3 aoxvc3k aoyf9j4 apypou8 aq1qwhs atcr4tc atcrtvk atd2l1e aulv3ic b7pzcow b7qu60w b7r5r7k b7siayo*2 b7tcbuo b7un4eg b7yoxz4 bb203k0 bc5epz4 bc70nwg bph6wow bph6ycy bph9a0w bph9d6o bpifv9c bpq2gw0 brq1a80 btwrda8 btz6mtc doo816o dqsii4g dszhji8 dt1owmo esk6h34 fa7xpts fa80yrk fa8un0g fa8vs74 fac1wqo fj7edu8 frywuf4 fryzqps frz7qbk fs1eqrk*2 fs2sfmd vk8sbbk vk8un0w vk8vncw vkbinep";
  const RX_SONGS_ALL = 739;
  let rxSongSets = null, rxSongsHad = {};
  function rxSongsOpen(names) {
    const key = [...names].sort().join(); if (key in rxSongsHad) return rxSongsHad[key];
    if (!rxSongSets) rxSongSets = RX_SONG_SETS.split(" ").map(x => { const [v, n] = x.split("*"), k = parseInt(v, 36); return [Math.floor(k / 16777216), Math.floor(k / 4096) % 4096, k % 4096, Number(n) || 1]; });
    const know = [0, 0, 0]; names.forEach(c => { const m = c.match(/^([A-G])([#b]?)(.*)$/), q = m[3], t = q === "" ? 0 : q === "m" ? 1 : q === "dim" ? 2 : -1; if (t >= 0) know[t] |= 1 << ((LETTER_SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? 11 : 0)) % 12); });
    const turn = (b, u) => ((b << u) | (b >> (12 - u))) & 4095, no = know.map(b => ~b & 4095); let sum = 0;
    for (const [M, m, d, n] of rxSongSets) for (let u = 0; u < 12; u++) if (!(turn(M, u) & no[0]) && !(turn(m, u) & no[1]) && !(turn(d, u) & no[2])) { sum += n; break; }
    return rxSongsHad[key] = sum;
  }
  // the chords you can play from their names: learned, or known before they were taught
  function rxChordsKnown() { return Object.keys(rxM().items).concat(rxSureIds()).filter(id => rxFacet(id) === "chy").map(rxKey); }
  // what a set of new chords would open: “from 178 to 393 of 739 hit songs”
  function rxSongsSay(ids, plan) {
    const add = ids.filter(id => rxFacet(id) === "chy").map(rxKey), had = rxChordsKnown().filter(c => !add.includes(c)); if (!add.length) return "";
    const a = rxSongsOpen(had), b = rxSongsOpen(had.concat(add));
    const one = add.length === 1, all = plan ? `the new chord${one ? "" : "s"}` : one ? "it" : "them";   // in a plan there are notes and scales beside them
    return b - a < 5 ? "" : a ? `With ${all} you could play ${b} of ${RX_SONGS_ALL} hit songs, up from ${a}.` : `${plan ? rxUp(all) : one ? "That one" : "Those"} alone ${one ? "is" : "are"} enough for ${b} of ${RX_SONGS_ALL} hit songs.`;
  }

  /* ---------- the way through the chords ----------
     The sets in order, with a tick for each that is known, where you are, and what each one brings. */
  function rxPathSteps() {
    const seen = [];
    return RX_GROUPS.filter(g => /^CS/.test(g.id)).map(g => {
      const names = g.items.map(rxKey); seen.push(...names);
      return { g, names, met: g.items.filter(id => rxSt(id) || rxSure(id)).length, songs: rxSongsOpen(seen), held: g.items.every(id => rxGotTo(id, 2)) };
    });
  }
  function rxPathHtml() {
    const steps = rxPathSteps(), at = steps.findIndex(x => x.met < x.names.length), now = at < 0 ? steps.length : at, from = Math.max(0, Math.min(now - 2, steps.length - 6)), show = rxPathAll ? steps : steps.slice(from, from + 6);
    const row = (x) => { const k = steps.indexOf(x), was = k ? steps[k - 1].songs : 0, cls = k === now ? "is-now" : k < now ? "is-done" : ""; return `<li class="${cls}"><i>${k < now ? `<svg><use href="#i-check"/></svg>` : k + 1}</i><b>${x.names.map(n => rxSymHtml(RX_CHORD[n].symbol)).join("<s></s>")}</b><span>${x.songs > was ? `${x.songs} songs` : ""}</span></li>`; };
    return `<section class="path"><h2 class="tp-sub">In the order music uses them</h2><ol>${show.map(row).join("")}</ol>${steps.length > show.length ? `<button type="button" class="link" data-do="path">See all ${steps.length} steps</button>` : ""}
      <p class="tp-say">The songs are out of ${RX_SONGS_ALL} from the American charts, 1958 to 1991, each in its easiest key and with plain chords.</p></section>`;
  }
  let rxPathAll = false;

  /* ---------- what to work on now ----------
     The top of Memorize: the chords that come next and what they bring, and what has been missed and not yet put right. */
  function rxTrouble() {
    const m = rxM(), today = rxMemToday();
    return Object.keys(m.items).filter(id => RX_GROUP_OF[id] && !rxIsRh(id) && m.items[id].fails && m.items[id].over !== today && (m.items[id].stage || 1) === 1).sort((a, b) => m.items[b].fails - m.items[a].fails || (m.items[a].lastSeen || 0) - (m.items[b].lastSeen || 0)).slice(0, 8);
  }
  function rxNextChords() { return RX_GROUPS.filter(g => /^CS/.test(g.id)).map(g => g.items.filter(id => !rxSt(id) && !rxSure(id))).find(l => l.length) || []; }
  function rxNextHtml() {
    const next = rxNextChords(), slip = rxTrouble(), say = rxSongsSay(next), set = (l) => l.map(id => `<b>${rxSymHtml(RX_CHORD[rxKey(id)].symbol)}</b>`).join("");
    if (!next.length && !slip.length) return "";
    return `<div class="next">${next.length ? `<div class="next-in"><h2>${next.length === 1 ? "Your next chord" : "Your next chords"}</h2><p class="next-ch">${set(next)}</p>${say ? `<p>${rxEsc(say)}</p>` : ""}<button type="button" class="btn-main" data-next="learn">Learn ${next.length === 1 ? "it" : "them"} now</button></div>` : ""}
      ${slip.length ? `<button type="button" class="row row-btn" data-next="slip"><span><b>Trouble spot${slip.length === 1 ? "" : "s"}: ${rxEsc(rxNames4(slip))}</b><small>Missed last time. Go over ${slip.length === 1 ? "it" : "them"} now.</small></span><svg class="chev"><use href="#i-next"/></svg></button>` : ""}</div>`;
  }
  // the first few by name, and how many more
  function rxNames4(ids) { const n = [...new Set(ids.map(id => rxFacet(id) === "note" ? rxPosName(id) : rxShortLabel(id)))]; return n.length > 4 ? `${n.slice(0, 3).join(", ")} and ${n.length - 3} more` : rxAndList(n); }
  function rxNextDo(what) {
    rxMem.from = "practice"; rxPicked.clear();
    if (what === "learn") rxStartOnly("chords", "learn", rxNextChords(), "", false);
    else { const ids = rxTrouble(); if (ids.length) rxStartOnly(RX_GROUP_OF[ids[0]].track, "test", ids, "Trouble spots"); }
  }

  /* ---------- the plan, drawn ---------- */
  function rxPlanHtml(p, head) {
    const rows = rxPlanRows(p), why = p.songs || "";
    return `<div class="plan">${head ? `<h3>${head}</h3>` : ""}<ol>${rows.map(([k, name, what, mins]) => `<li data-part="${k}"><b>${name}</b> <span>${mins} min</span><p>${rxEsc(what)}${k === "fresh" && why ? ` <em>${rxEsc(why)}</em>` : ""}</p></li>`).join("")}</ol></div>`;
  }

  /* ---------- how a lesson works ----------
     One screen: what it does, and the study behind each part. */
  const RX_HOW = [
    ["It finds out what you know.", "The first time, a two-minute check. After that, anything you could work out is asked before it’s shown. A try beforehand helps even when it’s wrong.", "Richland, Kornell and Kao 2009", "https://doi.org/10.1037/a0016496"],
    ["New things are asked twice, then left until tomorrow.", "Going over something again once you’ve got it helps for about a week. By four weeks the extra is gone.", "Rohrer and others 2005", "https://doi.org/10.1002/acp.1083"],
    ["They come back the next day, and after that just before you’d forget them.", "FSRS, the scheduler in Anki, picks the day from your own answers. In a study, right once in each of three sessions beat right three times in one, 68% to 26% a week later.", "Rawson and Dunlosky 2022", "https://doi.org/10.1177/09637214221100484"],
    ["Everything is mixed.", "Pianists played melodies faster two days later when they had practiced them in mixed order, though one at a time felt better to them.", "Abushanab and Bishara 2013", "https://doi.org/10.3758/s13421-013-0311-z"],
    ["Many things a few times, not a few things many times.", "One big stack of cards beat four small ones for nine people in ten, in the same amount of time.", "Kornell 2009", "https://doi.org/10.1002/acp.1537"],
    ["The chords come in the order music uses them.", `Counted in ${RX_SONGS_ALL} hit songs and 607 piano pieces. The first nine chords are enough for about half of the songs.`, "McGill Billboard and DCML", "https://ddmal.music.mcgill.ca/research/The_McGill_Billboard_Project_(Chord_Analysis_Dataset)/"],
    ["Every lesson ends with music you haven’t seen.", "Practice explained nearly half of the difference between pianists in how well they read at sight.", "Meinz and Hambrick 2010", "https://doi.org/10.1177/0956797610373933"]
  ];
  function rxHowHtml() {
    return `<header class="tp-head"><button type="button" class="icon-btn" data-do="back" aria-label="Back"><svg><use href="#i-prev"/></svg></button><h1>How a lesson works</h1></header>
      <ol class="how">${RX_HOW.map(([a, b, who, url]) => `<li><b>${a}</b><p>${b} <a href="${url}" target="_blank" rel="noopener">${who}</a></p></li>`).join("")}</ol>
      <p class="tp-say how-not">It hears which keys you play and when. It can’t see your hands, so fingering, posture and tone are for you and a teacher.</p>`;
  }
