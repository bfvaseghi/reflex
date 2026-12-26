  /* =====================================================================
     DRAWN AS MUSIC
     Outside a lesson every picture is made of the same few strokes: five lines, heads, stems, beams and piano keys. They are
     drawn bold here; the notes you read in a lesson are engraved by VexFlow. g is the space between two lines, y the bottom
     line, s the steps up from it. Colours are the names in styles.css, so day and night need nothing in here.
     ===================================================================== */
  const muN = (v) => +(+v).toFixed(2), muV = (c) => `var(--${c})`, muY = (y, g, s) => y - s * g / 2;
  const MU_K = ["later", "new", "new", "blue", "ok"];   // to come, learning, held overnight, held a week, memorized
  const MU_X = 0.56;                                    // how far a stem stands from the middle of its head
  function muSvg(w, h, body, more) { return `<svg width="${muN(w)}" height="${muN(h)}" viewBox="0 0 ${muN(w)} ${muN(h)}" fill="none"${more || ' aria-hidden="true"'}>${body}</svg>`; }
  function muText(x, y, s, size, o) {
    const t = o || {};
    const as = `x="${muN(x)}" y="${muN(y)}" font-size="${muN(size)}" font-weight="${t.w || 650}" text-anchor="${t.a || "middle"}"${t.ls ? ` letter-spacing="${t.ls}"` : ""}`;
    return `${t.halo ? `<text ${as} class="halo" aria-hidden="true">${s}</text>` : ""}<text ${as} fill="${muV(t.c || "ink")}">${s}</text>`;   // halo: clear ground under a name that stands on the staff
  }
  function muLines(y, g, x0, x1, c, w) { return `<path d="${[0, 1, 2, 3, 4].map(i => `M${muN(x0)} ${muN(y - i * g)}H${muN(x1)}`).join("")}" stroke="${muV(c || "staff")}" stroke-width="${w || 1.5}"/>`; }
  function muHead(x, y, g, c, open) {
    return open ? `<ellipse cx="${muN(x)}" cy="${muN(y)}" rx="${muN(g * 0.55)}" ry="${muN(g * 0.37)}" transform="rotate(-24 ${muN(x)} ${muN(y)})" stroke="${muV(c)}" stroke-width="${muN(g * 0.21)}"/>`
      : `<ellipse cx="${muN(x)}" cy="${muN(y)}" rx="${muN(g * 0.66)}" ry="${muN(g * 0.48)}" transform="rotate(-24 ${muN(x)} ${muN(y)})" fill="${muV(c)}"/>`;
  }
  const muW = (g) => Math.max(1.9, g * 0.19);
  function muStem(x, y0, y1, g, c) { return `<path d="M${muN(x)} ${muN(y0)}V${muN(y1)}" stroke="${muV(c)}" stroke-width="${muN(muW(g))}" stroke-linecap="round"/>`; }
  function muLedger(x, y, g, s) {
    let o = "";
    for (let q = -2; q >= s; q -= 2) o += `M${muN(x - g)} ${muN(muY(y, g, q))}h${muN(2 * g)}`;
    for (let q = 10; q <= s; q += 2) o += `M${muN(x - g)} ${muN(muY(y, g, q))}h${muN(2 * g)}`;
    return o ? `<path d="${o}" stroke="${muV("staff")}" stroke-width="1.5"/>` : "";
  }
  // one note: its stem goes up from the right of the head, or down from the left
  function muNote(x, y, g, s, c, o) {
    const t = o || {}, cy = muY(y, g, s), up = t.up != null ? t.up : s < 4, L = (t.len || 3.1) * g;
    return muLedger(x, y, g, s) + (t.stem === false ? "" : up ? muStem(x + MU_X * g, cy - 0.12 * g, cy - L, g, c) : muStem(x - MU_X * g, cy + 0.12 * g, cy + L, g, c)) + muHead(x, cy, g, c, t.open)
      + (t.dot ? `<circle cx="${muN(x + 1.15 * g)}" cy="${muN(cy - (s % 2 ? 0 : 0.5 * g))}" r="${muN(0.17 * g)}" fill="${muV(c)}"/>` : "") + (t.flag ? muFlag(x + (up ? 1 : -1) * MU_X * g, up ? cy - L : cy + L, g, c, up) : "");
  }
  function muFlag(x, y, g, c, up) { const k = up ? 1 : -1; return `<path d="M${muN(x)} ${muN(y + k * 0.1 * g)}q${muN(0.12 * g)} ${muN(k * 0.7 * g)} ${muN(0.62 * g)} ${muN(k * 1.05 * g)}t${muN(0.1 * g)} ${muN(k * 1.25 * g)}" stroke="${muV(c)}" stroke-width="${muN(0.26 * g)}" stroke-linecap="round"/>`; }
  function muChord(x, y, g, ss, c, o) {
    const t = o || {}, l = ss.slice().sort((a, b) => a - b), lo = l[0], hi = l[l.length - 1], up = t.up != null ? t.up : (lo + hi) / 2 < 4;
    let last = -9, off = false;
    const heads = l.map(s => { off = s - last === 1 && !off; last = s; return muLedger(x, y, g, s) + muHead(x + (off ? 1.15 * g : 0), muY(y, g, s), g, c, t.open); }).join("");
    return (t.stem === false ? "" : up ? muStem(x + MU_X * g, muY(y, g, lo) - 0.12 * g, muY(y, g, hi) - (t.len || 2.8) * g, g, c) : muStem(x - MU_X * g, muY(y, g, hi) + 0.12 * g, muY(y, g, lo) + (t.len || 2.8) * g, g, c)) + heads;
  }
  // notes joined by a beam: [x, step] for each; two: a second beam, for sixteenths
  function muBeam(pts, y, g, c, o) {
    const t = o || {}, up = t.up != null ? t.up : pts.reduce((a, p) => a + p[1], 0) / pts.length < 4, k = up ? 1 : -1, n = pts.length - 1;
    const xs = pts.map(p => p[0] + k * MU_X * g), ys = pts.map(p => muY(y, g, p[1])), slope = Math.max(-0.9 * g, Math.min(0.9 * g, (ys[n] - ys[0]) * 0.4));
    const base = up ? Math.min(...ys.map((v, i) => v - 2.6 * g - slope * i / n)) : Math.max(...ys.map((v, i) => v + 2.6 * g - slope * i / n));
    const at = (i) => base + slope * (xs[i] - xs[0]) / (xs[n] - xs[0]), bw = g * 0.48, sh = k * (bw - muW(g)) / 2;
    const bar = (d) => `<path d="M${muN(xs[0])} ${muN(at(0) + sh + d)}L${muN(xs[n])} ${muN(at(n) + sh + d)}" stroke="${muV(c)}" stroke-width="${muN(bw)}" stroke-linecap="round"/>`;
    return pts.map((p, i) => muLedger(p[0], y, g, p[1]) + muStem(xs[i], ys[i] - k * 0.12 * g, at(i), g, c) + muHead(p[0], ys[i], g, c)).join("") + bar(0) + (t.two ? bar(k * bw * 1.55) : "")
      + (t.three ? muText((pts[0][0] + pts[n][0]) / 2 + k * MU_X * g, (at(0) + at(n)) / 2 - k * 0.6 * g + (up ? 0 : 0.8 * g), "3", g * 1.15, { c, w: 700 }) : "");
  }
  function muSharp(x, y, g, c) {
    return `<path d="M${muN(x - 0.23 * g)} ${muN(y - 1.12 * g)}v${muN(2.36 * g)}M${muN(x + 0.23 * g)} ${muN(y - 1.24 * g)}v${muN(2.36 * g)}" stroke="${muV(c)}" stroke-width="${muN(g * 0.17)}" stroke-linecap="round"/><path d="M${muN(x - 0.5 * g)} ${muN(y - 0.28 * g)}l${muN(g)} ${muN(-0.32 * g)}M${muN(x - 0.5 * g)} ${muN(y + 0.6 * g)}l${muN(g)} ${muN(-0.32 * g)}" stroke="${muV(c)}" stroke-width="${muN(g * 0.32)}" stroke-linecap="round"/>`;
  }
  function muFlat(x, y, g, c) { return `<path d="M${muN(x - 0.32 * g)} ${muN(y - 1.75 * g)}V${muN(y + 0.62 * g)}C${muN(x + 0.2 * g)} ${muN(y + 0.3 * g)} ${muN(x + 0.5 * g)} ${muN(y - 0.02 * g)} ${muN(x + 0.44 * g)} ${muN(y - 0.3 * g)}C${muN(x + 0.36 * g)} ${muN(y - 0.62 * g)} ${muN(x - 0.08 * g)} ${muN(y - 0.52 * g)} ${muN(x - 0.32 * g)} ${muN(y - 0.18 * g)}" stroke="${muV(c)}" stroke-width="${muN(g * 0.22)}" stroke-linecap="round" stroke-linejoin="round"/>`; }
  const muMark = (a, x, y, g, c) => (a === "b" ? muFlat : muSharp)(x, y, g, c);

  /* ---------- one thing to learn, drawn small ----------
     The note where it stands, the chord as it is stacked, the rhythm as it is written. Returns its width and how to draw it.
     narrow: there is little room, so a scale is its first two notes. */
  function muThing(id, narrow) {
    const f = rxFacet(id), key = rxKey(id), step = (p) => p.clef === "treble" ? p.d - 2 : p.d + 10, tone = (t) => (t[1] - 4) * 7 + RX_LETTERS.indexOf(t[0]) - 2;
    const fit = (l) => { let d = 0; while (Math.min(...l) + d < -2) d += 7; while (Math.max(...l) + d > 10) d -= 7; return l.map(s => s + d); };
    const note = (s, a) => ({ w: a ? 2.7 : 1.5, draw: (x, y, g, c) => (a ? muMark(a, x + 0.5 * g, muY(y, g, s), g * 0.95, c) : "") + muNote(x + (a ? 1.95 : 0.75) * g, y, g, s, c) });
    const chord = (l) => ({ w: 1.6, draw: (x, y, g, c) => muChord(x + 0.8 * g, y, g, l, c) });
    const run = (l, o) => ({ w: 1.5 + 1.65 * (l.length - 1), draw: (x, y, g, c) => muBeam(l.map((s, i) => [x + (0.75 + 1.65 * i) * g, s]), y, g, c, o) });
    if (f === "note" && POS_BY_ID[key]) return note(fit([step(POS_BY_ID[key])])[0]);
    if (f === "acc") { const [p, a] = key.split(":"); if (POS_BY_ID[p]) return note(fit([step(POS_BY_ID[p])])[0], a); }
    if ((f === "chs" || f === "chy") && RX_CHORD[key]) return chord(fit(RX_CHORD[key].tones.map(tone)));
    if (f === "inv" || f === "ivs") { const [c, n] = key.split("|"); if (RX_CHORD[c]) { const l = RX_CHORD[c].tones.map(tone); for (let i = 0; i < Number(n); i++) l.push(l.shift() + 7); return chord(fit(l)); } }
    if (f === "rd" || f === "inm") { const n = f === "rd" ? Number(key) : RX_INT[key][1], l = [1, Math.max(2, n)]; return { w: n === 2 ? 2.7 : 1.6, draw: (x, y, g, c) => muChord(x + 0.8 * g, y, g, l, c, { stem: false }) }; }
    if (f === "ear") {
      if (key === "maj" || key === "min") return chord([1, 3, 5]);
      const n = Math.max(1, Math.round(Math.abs(Number(key)) * 7 / 12)), l = Number(key) < 0 ? [1 + n, 1] : [1, 1 + n];
      return { w: 3.4, draw: (x, y, g, c) => l.map((s, i) => muHead(x + (0.8 + 1.8 * i) * g, muY(y, g, s), g, c)).join("") };
    }
    if (f === "sc") { const lo = fit([RX_LETTERS.indexOf(key[0]) - 2])[0]; return run(narrow ? [lo, lo + 1] : [lo, lo + 1, lo + 2, lo + 3]); }
    if (/^ks/.test(f)) {
      const ks = KEY_SIGS[f === "ksm" ? RX_MINOR_OF[key] : key], l = ks && ks.trebleD ? ks.trebleD.slice(0, 4).map(d => d - 2) : [];
      if (l.length) return { w: 0.4 + 1.1 * l.length, draw: (x, y, g, c) => l.map((s, i) => muMark(ks.type === "flat" ? "b" : "#", x + (0.66 + 1.1 * i) * g, muY(y, g, s), g * 0.95, c)).join("") };
    }
    if (f === "rh") return muBeat(key.split("|")[1].split(" "));
    return note(3);
  }
  // the start of a rhythm, about two beats of it
  function muBeat(p) {
    const parts = []; let at = 0, w = 0;
    for (let i = 0; i < p.length && at < 2 && parts.length < 3; i++) {
      const d = p[i], small = /^(8|16|3)$/.test(d); let j = i;
      if (small) { while (j + 1 < p.length && p[j + 1] === d && at + (j + 1 - i) * RX_BEATS[d] < 0.99) j++; }
      const n = j - i + 1, x = w;
      if (/r$/.test(d)) { parts.push((X, y, g, c) => rxG(d === "hr" ? "restHalf" : d === "8r" ? "rest8th" : "restQuarter", X + (x + 0.2) * g, y - 2 * g, g / 10, muV(c))); w += 1.7; }
      else if (n > 1) { const gap = d === "8" ? 1.75 : 1.5; parts.push((X, y, g, c) => muBeam(Array.from({ length: n }, (_, k) => [X + (x + 0.75 + gap * k) * g, 3]), y, g, c, { up: true, two: d === "16", three: d === "3" })); w += 1.5 + gap * (n - 1) + 0.6; }
      else { parts.push((X, y, g, c) => muNote(X + (x + 0.75) * g, y, g, 3, c, { up: true, open: /^[hw]/.test(d), stem: d !== "w", dot: /d$/.test(d), flag: /^(8|16)$/.test(d) })); w += /d$/.test(d) ? 2.4 : /^(8|16)$/.test(d) ? 2.2 : 2.05; }
      at += n * (RX_BEATS[d] || 1); i = j;
    }
    return { w: Math.max(1.5, w - 0.55), draw: (x, y, g, c) => parts.map(q => q(x, y, g, c)).join("") };
  }

  /* ---------- a topic as a line of music ----------
     Each topic has its own notation. The line is as long as the page is wide, and it is coloured as far as you've got:
     memorized first, then what has held a week, then what you're learning, then what is still to come. */
  const MU_ROW = {   // how much room one takes, in spaces, and how the i-th is drawn
    notes: [2.9, (i, x, y, g, c) => muNote(x, y, g, [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1][i % 14], c, { len: 2.7 })],
    chords: [3.4, (i, x, y, g, c) => muChord(x, y, g, [[0, 2, 4], [1, 3, 5], [2, 4, 6], [1, 3, 5], [0, 2, 4], [-1, 1, 3]][i % 6], c, { up: true })],
    accidentals: [3.4, (i, x, y, g, c) => { const s = [5, 3, 6, 2, 4, 5, 3, 6, 2, 4][i % 10]; return muMark(i % 2 ? "b" : "#", x - 0.95 * g, muY(y, g, s), g * 0.92, c) + muHead(x + 0.55 * g, muY(y, g, s), g, c); }],
    intervals: [3.4, (i, x, y, g, c) => muChord(x, y, g, [[2, 4], [2, 5], [1, 5], [1, 6], [1, 7], [0, 7], [2, 4], [2, 5], [1, 5], [1, 6]][i % 10], c, { stem: false })],
    keys: [6.8, (i, x, y, g, c) => { const n = 1 + i % 5, f = i % 2, l = f ? [4, 7, 3, 6, 2] : [8, 5, 9, 6, 3]; return l.slice(0, n).map((s, j) => muMark(f ? "b" : "#", x + (j - (n - 1) / 2) * 1.1 * g, muY(y, g, s), g * 0.86, c)).join(""); }]
  };
  // so many of N in each colour, by the largest remainder, and at least one wherever there is any
  function muShare(ids, N) {
    const n = [0, 0, 0, 0, 0]; ids.forEach(id => n[rxShown(id)]++);
    const by = { ok: n[4], blue: n[3], new: n[2] + n[1], later: n[0] }, out = {}, tot = ids.length; let left = N;
    const rem = Object.keys(by).map(k => { const v = by[k] / tot * N; out[k] = by[k] ? Math.max(1, Math.floor(v)) : 0; left -= out[k]; return [k, v - Math.floor(v)]; }).filter(([k]) => by[k]).sort((a, b) => b[1] - a[1]);
    for (let i = 0; left > 0 && rem.length; i++, left--) out[rem[i % rem.length][0]]++;
    while (left < 0) { const k = Object.keys(out).sort((a, b) => out[b] - out[a])[0]; out[k]--; left++; }
    return ["ok", "blue", "new", "later"].flatMap(k => Array(out[k]).fill(k));
  }
  function muTrack(tr, W, g, o) {
    const t = o || {}, pad = t.pad != null ? t.pad : 20, up = (t.up != null ? t.up : 4.2) * g, y = up + 4 * g, H = y + (t.down != null ? t.down : 2.4) * g, room = W - 2 * pad;
    let b = muLines(y, g, 0, W, "staff", g > 11 ? 1.5 : 1.25);
    if (tr === "rhythm" || tr === "scales") {
      // groups of four: a bar of rhythm, or a run up and then down
      const per = tr === "rhythm" ? 11.6 : 9.4, n = Math.max(2, Math.round(room / (per * g))), dx = room / n / 4, cs = muShare(rxTrackItems(tr), n * (tr === "rhythm" ? 3 : 1));
      for (let i = 0; i < n; i++) {
        const X = (j) => pad + (i * 4 + j + 0.5) * dx;
        if (tr === "rhythm") b += muNote(X(0), y, g, 3, cs[i * 3], { len: 2.7, up: true }) + muBeam([[X(1), 3], [X(2), 3]], y, g, cs[i * 3 + 1], { up: true }) + muNote(X(3), y, g, 3, cs[i * 3 + 2], { len: 2.7, up: true, open: true });
        else b += muBeam([0, 1, 2, 3].map(j => [X(j), i % 2 ? 7 - j : 1 + j]), y, g, cs[i]);
      }
    } else {
      const [per, draw] = MU_ROW[tr], n = Math.max(5, Math.floor(room / (per * g))), dx = room / n, cs = muShare(rxTrackItems(tr), n);
      for (let i = 0; i < n; i++) b += draw(i, pad + (i + 0.5) * dx, y, g, cs[i]);
    }
    return muSvg(W, H, b);
  }

  /* ---------- piano keys ---------- */
  function muKeyShape(x, w, h, r) { return `M${muN(x)} 0h${muN(w)}v${muN(h - r)}a${r} ${r} 0 0 1-${r} ${r}h${muN(2 * r - w)}a${r} ${r} 0 0 1-${r}-${r}z`; }
  // the five black keys of an octave standing on seven white ones, each ww wide
  function muBlacks(x0, ww, H, part, whites) {
    const bw = ww * 0.58, bh = H * (part || 0.5), r = Math.min(9, bw * 0.24), in_ = Math.max(6, bh * 0.07);
    return [0, 1, 3, 4, 5].filter(i => i + 1 < (whites || 7)).map(i => { const x = x0 + (i + 1) * ww - bw / 2; return `<path d="${muKeyShape(x - 1.5, bw + 3, bh + 4, r + 1)}" fill="${muV("bkey")}" opacity=".15"/><path d="${muKeyShape(x, bw, bh, r)}" fill="${muV("bkey")}"/><path d="${muKeyShape(x + bw * 0.15, bw * 0.7, bh - in_, r * 0.66)}" fill="${muV("bkey2")}"/>`; }).join("");
  }
  // the part of the screen under the home bar: the keys run on beneath it, and their names stand clear
  function muFoot() { const e = document.getElementById("safeFoot"); return e ? e.offsetHeight : 0; }
