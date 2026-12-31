/* material.mjs OUT FROM TO [train|test|more] [SHARE OF PIECES] [SHARE OF LOW NOTES]: practice material for the ear. Made-up takes at recorded pianos, with noises among them; every attack that is found
   becomes a handful of questions: was this key struck here? */
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import * as S from "./synth.mjs"; import { OLD } from "./old.mjs";
const [, , OUT, A0, B0, SPLIT] = process.argv, test = SPLIT === "test", LOWS = Number(process.argv[7] || 0), { U, rnd, pick, norm } = S;
export const TRAIN = ["salamander", "kawai-up", "kawai-gr", "steinway-b", "knight-up", "tonejs", "musyngkite", "fatboy", "jclive", "generaluser", "chaos", "aspirin", "generaluser-b", "jclive-e"], TEST = ["splendid", "yamaha-up", "iowa", "fluidr3_gm", "sblive"];
const was = (f) => execFileSync("git", ["show", "d391cb1^:src/" + f], { encoding: "utf8", maxBuffer: 1 << 28 });   // the sources of 10.1, whose listening the hard questions are picked with
const src = (t) => { const a = t.indexOf("  function rxLineListener(EAR) {"), b = t.indexOf("  /*@@EAR@@*/"); return t.slice(a, b); };
let code = src(was("app.js")).replace(/return \{ analyze,( keys,)? row, fft \};/, fs.readFileSync(new URL("looks.js", import.meta.url), "utf8") + `\n    return { ${OLD}, looks, signs, rather };`);
const L = (0, eval)(`(${code})`)(JSON.parse(was("ear.json")));
const NZ = S.sounds(test), words = NZ.filter(q => q.kind === "word"), things = NZ.filter(q => q.kind !== "word"), byKind = {}; things.forEach(q => (byKind[q.kind] = byKind[q.kind] || []).push(q)); const kinds = Object.keys(byKind);
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12], MIN = [0, 2, 3, 5, 7, 8, 11, 12], CH = [[0, 4, 7], [0, 3, 7], [0, 4, 7, 10], [0, 3, 6], [0, 4, 7, 11], [0, 3, 7, 10], [0, 3, 6, 9], [3, 7, 12], [4, 7, 12], [7, 12, 16], [7, 12, 15], [0, 7], [0, 12], [0, 4], [0, 3], [0, 5], [0, 9]];
const MUSIC = Number(process.argv[6] || 0), MODE = [[0, 2, 4, 5, 7, 9, 11], [0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 11]];
// two hands at a piece: a tune above, single notes, fifths, chords or a broken chord below, held as they are written
function piece(sec) {
  const out = [], sc = pick(MODE), deg = (d, o) => o + 12 * Math.floor(d / 7) + sc[((d % 7) + 7) % 7], P = U(.3, .95), tonic = Math.floor(U(53, 65)), low = tonic - pick([12, 19, 24, 24, 17]), v = U(.15, .85), below = pick(["one", "chord", "chord", "broken", "fifth", "none"]), slip = () => rnd() < .1 ? pick([1, -1, 2, -2, 12]) : 0; let t = U(.4, 1.8), d = Math.floor(U(0, 8)), root = 0, n = 0; const at = new Map();
  const add = (tt, m, len, soft) => { const k = Math.round(tt * 40); if (!at.has(k)) at.set(k, []); const l = at.get(k); if (m >= 26 && m <= 96 && !l.some(q => q.midi === m)) l.push({ midi: m, on: tt + .012 * Math.abs(norm()) + (rnd() < .1 ? U(0, .04) : 0), off: tt + Math.max(.1, len * U(.7, 1.05)), vel: Math.max(.03, Math.min(.98, v + .12 * norm() - (soft ? .1 : 0))) }); };
  let beat = 0; while (t + beat * P < sec - .6) { const len = pick([1, 1, 1, .5, .5, 2, 1.5]), tt = t + beat * P; if (rnd() > .06) { d = Math.max(-3, Math.min(13, d + pick([-2, -1, -1, 1, 1, 2, 0, 3, -3, 4]))); add(tt, deg(d, tonic) + slip(), len * P); if (rnd() < .12) add(tt, deg(d - 2, tonic) + slip(), len * P); if (rnd() < .06) add(tt, deg(d - 7, tonic), len * P); } beat += len; n++; }
  if (below !== "none") for (let b = 0; t + b * P < sec - .6; b += 2) { root = pick([0, 3, 4, 5, 1]); const tt = t + b * P, l = below === "one" ? [0] : below === "fifth" ? [0, 4] : [0, 2, 4]; if (below === "broken") l.forEach((q, i) => add(tt + i * P * 2 / 3, deg(root + q, low) + slip(), P * U(.7, 2), true)); else l.forEach(q => add(tt, deg(root + q, low) + slip(), 2 * P, true)); }
  [...at.keys()].sort((a, b) => a - b).forEach(k => { const keys = at.get(k); out.push({ t: Math.min(...keys.map(q => q.on)), keys }); }); return out;
}
function line(sec) {   // what is played: [{ t, keys }]
  if (rnd() < MUSIC) return piece(sec);
  const out = [], pace = U(.2, 1.1), legato = U(-.08, .1), v0 = U(.12, .9), kind = rnd(); let t = U(.5, 2.2);
  const put = (keys, end, roll) => { out.push({ t, keys: keys.map((m, i) => ({ midi: m, on: t + (i ? (roll || 0) * i + .012 * Math.abs(norm()) : 0), off: end, vel: Math.max(.03, Math.min(.98, v0 + .12 * norm())) })) }); };
  if (kind < .36 || kind >= .82) { const both = kind < .16 ? pick([12, 12, 12, 24]) : 0, one = kind >= .82; const deep = rnd() < LOWS; let base = both ? Math.floor(deep ? U(28, 45) : U(38, 60)) : Math.floor(deep ? U(28, 48) : U(36, 78)), i = 0, up = rnd() < .75, sc = pick([MAJ, MAJ, MIN]); const M = one ? 99 : pick([8, 8, 8, 15]);
    while (t < sec - .8 && i < M) { const st = one ? Math.floor(U(-10, 14)) : sc[up ? i % 7 : 7 - i % 8] + (up ? 12 * Math.floor(i / 7) : 0); let ks = both ? [base + st, base + st + both] : [base + st]; if (rnd() < .1) ks = ks.slice(), ks[Math.floor(rnd() * ks.length)] += pick([1, -1, 2, -2]); if (i > 0 && rnd() < .05) i--; ks = ks.map(m => m > 96 ? m - 12 * Math.ceil((m - 96) / 12) : m < 26 ? m + 12 * Math.ceil((26 - m) / 12) : m); const step = pace * (1 + .15 * norm()); put(ks, t + step * U(.6, 1) + legato + .05); t += Math.max(.16, step); i++; }
  } else { while (t < sec - .9) { const root = Math.floor(rnd() < LOWS ? U(28, 52) : U(36, 74)), c = pick(CH); let ks = c.map(q => root + q); if (rnd() < .22) { const j = Math.floor(rnd() * ks.length); ks[j] += pick([1, -1, 2, -2]); ks = [...new Set(ks)]; } if (rnd() < .12) ks = ks.filter(() => rnd() < .7); if (ks.length && rnd() < .12) ks.push(ks[ks.length - 1] + pick([3, 5, 9])); if (!ks.length) continue; ks = [...new Set(ks.map(m => Math.min(96, m)))]; const step = Math.max(.35, pace * U(.9, 2)); put(ks, t + step * U(.5, 1.05), rnd() < .3 ? U(.01, .05) : 0); if (rnd() < .2) { t += step; put(ks, t + step * U(.5, 1)); } t += step; } }
  return out;
}
const PF = [], PM = [], F = [], Y = [], M = []; let pdim = 0, ptotal = 0; let clips = 0; const fdF = fs.openSync(OUT + ".f32", "w"), fdY = fs.openSync(OUT + ".y", "w"), pdF = fs.openSync(OUT + ".p.f32", "w"), pdY = fs.openSync(OUT + ".p.y", "w"); let dim = 0, total = 0; const save = () => { if (!F.length) return; const a = new Float32Array(F.length * dim); F.forEach((v, i) => a.set(v, i * dim)); fs.writeSync(fdF, Buffer.from(a.buffer)); fs.writeSync(fdY, Buffer.from(new Float32Array(M.flat()).buffer)); total += F.length; F.length = M.length = 0; if (!PF.length) return; const b = new Float32Array(PF.length * pdim); PF.forEach((v, i) => b.set(v, i * pdim)); fs.writeSync(pdF, Buffer.from(b.buffer)); fs.writeSync(pdY, Buffer.from(new Float32Array(PM.flat()).buffer)); ptotal += PF.length; PF.length = PM.length = 0; };
for (let c = Number(A0); c < Number(B0); c++) {
  S.seed(c * 31 + (test ? 5e6 : 0)); const piano = pick(test ? TEST : SPLIT === "more" ? TEST.concat("old-fb") : TRAIN), digital = rnd() < .35, sec = 8.4;
  const o = { piano, seed: c + (test ? 7e6 : 0), rt: U(.15, .85), far: rnd(), hall: digital ? { rt: U(1, 3), wet: U(-26, -9) } : null, mic: pick(["phone", "phone", "laptop", "wide"]), level: U(-42, -12), room: U(-78, -50), hum: U(-98, -62), cents: digital ? U(-3, 3) : 11 * norm(), press: U(-36, -8), thud: U(-44, -22) }; o.cents = Math.max(-38, Math.min(38, o.cents)); if (rnd() < .2) o.agc = { much: U(.3, .85), up: U(.3, 2.2), down: U(.008, .08) }; if (rnd() < .07) o.hot = U(2, 8);
  S.setup(o, sec);
  const takes = [0, 1].map(k => {
    S.side(k); const l = line(sec), none = rnd() < .12; if (none) l.length = Math.min(l.length, 2); S.play(l.flatMap(q => q.keys)); const nz = [];
    const talk = rnd() < .3; for (let n = Math.floor(talk ? U(4, 9) : U(1, 5.5)); n > 0; n--) { const t = U(.2, sec - .6), r = talk ? (rnd() < .75 ? .4 : rnd()) : rnd(), lev = o.level + U(-30, 0); if (r < .3) S.knock(t, lev), nz.push([t, "knock"]); else if (r < .5) { S.recorded(t, pick(words), lev); nz.push([t, "word"]); } else if (r < .6) { S.hum(t, U(.15, 1), lev); nz.push([t, "hum"]); } else { const kd = pick(kinds); S.recorded(t, pick(byKind[kd]), lev); nz.push([t, kd]); } }
    if (rnd() < .3) { const t = U(.2, sec - 1), m = Math.floor(U(36, 84)); S.play([{ midi: m, on: t, off: t + U(.05, .3), vel: .02, db: U(-16, -8) }]); l.push({ t, soft: true, keys: [{ midi: m, on: t }] }); }   // a key brushed by the hand: neither a note nor a noise
    return { l, nz };
  });
  takes.forEach(({ l, nz }, k) => {
    const x = L.even(S.take(k), 48000), sr = 22050, played = l.filter(q => !q.soft), heard = L.attacks(x, sr, Math.max(2, Math.min(12, Math.round(played.length * U(.8, 1.4))))); if (!heard) return;
    const hits = heard.hits, tune = o.cents + 4 * norm(), end = heard.end, keys = l.flatMap(q => q.keys.map(z => Object.assign({ soft: q.soft }, z)));
    // how loud the room is, from its quietest tenth
    const en = []; for (let i = 0; i + 1024 < x.length; i += 1024) { let s = 0; for (let j = i; j < i + 1024; j++) s += x[j] * x[j]; en.push(10 * Math.log10(s / 1024 + 1e-13)); } en.sort((a, b) => a - b); const still = en[Math.floor(en.length * .1)] + U(-3, 3) + (rnd() < .15 ? U(4, 18) : 0);
    hits.forEach((h, j) => { let n = j + 1; while (hits[n] && hits[n].t - h.t < .17) n++; const room0 = Math.min(hits[n] ? hits[n].t - h.t : .6, end - h.t - .01) - .02, room = rnd() < .45 ? Math.max(.1, Math.min(room0, U(.09, .4))) : room0; h.room = room; if (room < .095) { h.no = true; return; } const t = h.t + U(-.008, .012); Object.assign(h, L.peaksAt(x, sr, t, room)); h.pk = h.out; h.lk = L.looks(x, sr, t, room); });
    const near = (h, a, b) => keys.filter(q => q.on - h.t > a && q.on - h.t < b), S0 = hits.map(h => near(h, -.045, .085)); const lv = hits.filter((h, j) => !h.no && S0[j].some(q => !q.soft)).map(h => h.lk[1].all).sort((a, b) => a - b), usual0 = lv.length ? lv[lv.length >> 1] + 3 * norm() : null;
    hits.forEach((h, j) => {
      if (h.no) return; const here = S0[j], edge = near(h, -.16, .2).filter(q => !here.includes(q)); if (here.some(q => q.soft) || edge.length) return;   // too close to call, or a brushed key
      const on = [...new Set(here.map(q => q.midi))].sort((a, b) => a - b), before = keys.filter(q => !q.soft && q.on < h.t - .1).sort((a, b) => b.on - a.on), blind = rnd() < .25, w0 = before.length ? before.filter(q => before[0].on - q.on < .09).map(q => q.midi) : [], was = new Set(blind ? [] : w0), ring = blind ? [] : [...new Set(before.filter(q => h.t - q.on < 3).map(q => q.midi))], usual = rnd() < .35 ? null : usual0;
      const ask = (m, others, y, how) => { const v = L.signs(h, m, others, tune, was, ring, still, usual); if (!dim) dim = v.length; if (v.some(z => !Number.isFinite(z))) throw new Error("not a number " + v.findIndex(z => !Number.isFinite(z))); const old = L.weighUp(L.EARS.there, v.slice(0, 70)); F.push(v); M.push([y, how, c * 2 + k, j, m, on.length, old, h.room, others.length]); };
      const rank = (others, has, n) => { const r = []; for (let m = 26; m <= 98; m++) { if (has.includes(m) || others.includes(m)) continue; const y = L.weighUp(L.EARS.there, L.clues(h, m, null, others, tune, was, ring), -9); r.push([y, m]); } r.sort((a, b) => b[0] - a[0]); return r.slice(0, n).map(q => q[1]); };
      // was it k rather than m? how: 1 m was right, 2 k was struck in its place, 3 something else was, 4 nothing was
      const askp = (m, k3, others, y, how) => { const v = L.rather(h, m, k3, others, tune, was, ring, still, usual); if (!pdim) pdim = v.length; if (v.some(z => !Number.isFinite(z))) throw new Error("pair: not a number " + v.findIndex(z => !Number.isFinite(z))); PF.push(v); PM.push([y, how, c * 2 + k, j, m, on.length, L.weighUp(L.EARS.pair, v.slice(0, 140)), h.room, k3 - m]); };
      const rankp = (m, others, not, n) => { const r = []; for (let q = m - 12; q <= m + 12; q++) { if (q === m || q < 26 || q > 98 || others.includes(q) || not.includes(q)) continue; r.push([L.weighUp(L.EARS.pair, L.clues(h, m, q, others, tune, was, ring), -9), q]); } r.sort((a, b) => b[0] - a[0]); return r.slice(0, n).map(q => q[1]); };
      if (on.length) {
        on.forEach(m => { const o2 = on.filter(q => q !== m); rankp(m, o2, [], on.length > 2 ? 2 : 3).forEach(q => askp(m, q, o2, 0, 1)); const q = m + pick([1, -1, 2, -2, 12, -12, 5, 7, -5, -7]); if (q >= 26 && q <= 98 && !on.includes(q)) askp(m, q, o2, 0, 1); });
        for (let n = on.length > 1 ? 2 : 1; n > 0; n--) { const k3 = pick(on), o2 = on.filter(q => q !== k3), d = rnd(), m = k3 + (d < .36 ? pick([1, -1]) : d < .72 ? pick([2, -2]) : d < .86 ? pick([3, -3, 4, -4, 5, -5, 7, -7]) : pick([12, -12])); if (m < 26 || m > 98 || on.includes(m)) continue; askp(m, k3, o2, 1, 2); rankp(m, o2, [k3], 2).forEach(q => askp(m, q, o2, 0, 3)); }
        if (rnd() < .5) { const m = pick(on) + pick([3, 4, -3, -4, 5, 7, 12, -12]); if (m >= 26 && m <= 98 && !on.includes(m)) rankp(m, on, [], 2).forEach(q => askp(m, q, on, 0, 4)); }
        on.forEach(m => ask(m, on.filter(q => q !== m), 1, 1));
        if (on.length > 1 && rnd() < .3) { const m = pick(on), rest = on.filter(q => q !== m), swap = pick(rest); ask(m, rest.map(q => q === swap ? q + pick([1, -1, 2, -2, 12]) : q).filter(q => q !== m), 1, 2); }   // rightly asked for beside a wrong neighbour
        if (on.length > 1) { const m = pick(on), some = on.filter(q => q !== m && rnd() < .4); if (some.length < on.length - 1) ask(m, some, 1, 8); const less = on.filter(() => rnd() < .5), q = rank(less, on, 2); q.forEach(k2 => ask(k2, less, 0, 9)); }   // with only part of the chord known yet
        rank(on, on, on.length > 1 ? 3 : 4).forEach(m => ask(m, on, 0, 3));
        const m = pick(on), rest = on.filter(q => q !== m), used = new Set(); for (let n = 0; n < 3; n++) { const k2 = m + pick([1, -1, 2, -2, 3, -3, 12, -12, 12, -12, 7, -7, 5, -5, 19, -19, 24]); if (k2 < 26 || k2 > 98 || on.includes(k2) || used.has(k2)) continue; used.add(k2); ask(k2, rest, 0, 4); }
      } else {
        const l0 = rank([], [], 5); l0.forEach(m => ask(m, [], 0, 5)); ring.slice(0, 2).forEach(m => { if (!l0.includes(m)) ask(m, [], 0, 6); }); if (rnd() < .3) { const r = Math.floor(U(40, 70)); ask(r, [r + 4, r + 7], 0, 7); ask(r + 7, [r, r + 4], 0, 7); }
      }
    });
  });
  if (++clips % 20 === 0) save();
}
save(); fs.writeFileSync(OUT + ".json", JSON.stringify({ dim, total, pdim, ptotal, meta: 9 })); console.log(OUT, "clips", clips, "questions", total, "dim", dim);
