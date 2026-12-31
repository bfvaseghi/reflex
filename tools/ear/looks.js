    /* How an attack goes on. A string starts at once, stays on its pitch and dies away slowly. A knock is gone in a moment, and a voice swells and
       slides. So besides the one long look at which overtones are there, each attack gets six short ones: one just before it, and the rest over the
       third of a second after it, as far as there is room before the next. */
    const SN = 2048, SAT = [-0.11, 0.005, 0.065, 0.125, 0.195, 0.265], sRe = new Float32Array(SN), sIm = new Float32Array(SN), sWin = Float32Array.from({ length: SN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / SN)), BANDS = [90, 300, 900, 2500, 6000];
    function looks(x, sr, t, room) {
      const hz = sr / SN;
      return SAT.map((s, n) => {
        const a = Math.round((t + s) * sr); if (n > 1 && (s + SN / sr > room + 0.03 || a + SN > x.length)) return null;
        for (let i = 0; i < SN; i++) { sRe[i] = (x[a + i] || 0) * sWin[i]; sIm[i] = 0; } fft(sRe, sIm);
        const m = new Float32Array(SN / 2), e = [0, 0, 0, 0], g = (4 / SN) * (4 / SN); let b = 0;
        for (let i = 1; i < SN / 2; i++) { const p = g * (sRe[i] * sRe[i] + sIm[i] * sIm[i]) + 1e-14; m[i] = 10 * Math.log10(p); while (b < 4 && i * hz >= BANDS[b + 1]) b++; if (b < 4 && i * hz >= BANDS[b]) e[b] += p; }
        const all = e[0] + e[1] + e[2] + e[3]; return { m, e: e.map(v => 10 * Math.log10(v + 1e-13)), all: 10 * Math.log10(all + 1e-13), hz };
      });
    }
    // the loudest point of a look near this pitch, and where exactly it lies
    function spot(k, f) { const c = f / k.hz, r = Math.max(0.7, c * 0.012), lo = Math.max(2, Math.floor(c - r)), hi = Math.min(k.m.length - 2, Math.ceil(c + r)), m = k.m; let i = lo; for (let j = lo; j <= hi; j++) if (m[j] > m[i]) i = j; const d = m[i - 1] - 2 * m[i] + m[i + 1]; return [m[i], i + (d < 0 ? Math.max(-0.6, Math.min(0.6, 0.5 * (m[i - 1] - m[i + 1]) / d)) : 0)]; }
    const cut = (v, a, b) => v < a ? a : v > b ? b : v;
    // of each of a key's first eight overtones: how fast it came, how it went on, and whether it stayed where it was
    function course(h, m, tune) {
      if (!h.crs || h.crs.tune !== tune) h.crs = { tune, by: new Map() }; let r = h.crs.by.get(m); if (r) return r; r = [];
      const k = h.lk, mid = k[3] || k[2], last = k[5] || k[4] || (k[3] ? k[3] : k[2]);
      for (let q = 1; q <= 8; q++) {
        const f = tone(m, q, tune); if (f > 5200) { r.push(0, 0, 0, 0); continue; } const [l0] = spot(k[0], f), [l1, p1] = spot(k[1], f);
        if (!mid) { r.push(cut((l1 - l0) / 30, -0.4, 1.3), 0, 0, 0); continue; } const [l2, p2] = spot(mid, f), [l3, p3] = last === mid ? [l2, p2] : spot(last, f);
        r.push(cut((l1 - l0) / 30, -0.4, 1.3), cut((l2 - l1) / 20, -1.5, 0.7), cut((l3 - l2) / 20, -1.5, 0.7), cut(Math.abs((last === mid ? p2 : p3) - p1), 0, 1.5));
      }
      h.crs.by.set(m, r); return r;
    }
    /* Everything that bears on whether key m was struck at attack h, beside the others of the moment. still: how loud the room is when nobody plays; usual: how
       loud a key is as a rule here, or null while that isn't known. */
    function signs(h, m, others, tune, was, ring, still, usual) {
      const v = clues(h, m, null, others, tune, was, ring), k = h.lk, a = k[1], b = k[3] || k[2], c = k[5] || k[4], own = tones16(m, tune).concat(...others.map(o => tones16(o, tune))), old = ring.filter(q => q !== m && !others.includes(q)).flatMap(q => tones16(q, tune));
      for (const z of course(h, m, tune)) v.push(z);
      let all = 0, got = 0, rung = 0, left = 0; h.pk.forEach(p => { if (p.rise <= 3) return; all += p.e; if (lie(p.f, own) > 0) got += p.e; else if (lie(p.f, old) > 0) rung += p.e; else if (p.e > left) left = p.e; });
      v.push(cut((a.all - still) / 50, -0.2, 1.4), cut((a.all - k[0].all) / 30, -0.4, 1.4), usual == null ? 0 : cut((a.all - usual) / 20, -2, 1), usual == null ? 1 : 0, all ? got / all : 0, all ? rung / all : 0, left, b ? 1 : 0, c ? 1 : 0);
      for (let n = 0; n < 4; n++) v.push(cut((a.e[n] - k[0].e[n]) / 30, -0.4, 1.4), b ? cut((b.e[n] - a.e[n]) / 20, -2, 0.7) : 0, b && c ? cut((c.e[n] - b.e[n]) / 20, -2, 0.7) : 0);
      return v;
    }
    // was key k struck rather than m? both of them, side by side
    function rather(h, m, k, others, tune, was, ring, still, usual) {
      const v = clues(h, m, k, others, tune, was, ring), l = h.lk, a = l[1], b = l[3] || l[2], c = l[5] || l[4], om = tones16(m, tune), ok = tones16(k, tune), rest = others.flatMap(o => tones16(o, tune)); for (const z of course(h, m, tune)) v.push(z); for (const z of course(h, k, tune)) v.push(z);
      // of what is new, how much only the one explains, how much only the other, how much both, how much the rest of the chord, and what is left
      const w = [0, 0, 0, 0, 0]; let all = 0; h.pk.forEach(p => { if (p.rise <= 3) return; all += p.e; const x = lie(p.f, om) > 0, y = lie(p.f, ok) > 0; w[x && y ? 2 : x ? 0 : y ? 1 : lie(p.f, rest) > 0 ? 3 : 4] += p.e; }); for (const z of w) v.push(all ? z / all : 0);
      v.push(cut((a.all - still) / 50, -0.2, 1.4), cut((a.all - l[0].all) / 30, -0.4, 1.4), usual == null ? 0 : cut((a.all - usual) / 20, -2, 1), b ? 1 : 0, c ? 1 : 0); return v;
    }
