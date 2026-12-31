/* solo.mjs APP.JS FROM TO [train|test] OUT: one note or chord on its own, straight into the second listener: a noise or a word before it, the right key or a wrong one, looked at twice */
import fs from "node:fs"; import * as S from "./synth.mjs"; const { U, rnd, pick, norm } = S;
const [, , F0, A0, B0, SPLIT, OUT] = process.argv, A = Number(A0), B = Number(B0), test = SPLIT !== "train";
const TRAIN = ["salamander", "kawai-up", "kawai-gr", "steinway-b", "knight-up", "tonejs", "musyngkite", "fatboy", "jclive", "generaluser", "chaos", "aspirin", "generaluser-b", "jclive-e"], TEST = process.env.TESTP ? process.env.TESTP.split(",") : ["splendid", "yamaha-up", "iowa", "fluidr3_gm", "sblive"];
const get = (f) => { const t = fs.readFileSync(f, "utf8"), a = t.indexOf("  function rxLineListener(EAR) {"), b = t.indexOf("  /*@@EAR@@*/"); return (0, eval)("(" + t.slice(a, b) + ")")(JSON.parse(fs.readFileSync(f.replace("app.js", "ear.json"), "utf8"))); };
const L = get(F0), NZ = S.sounds(test), things = NZ.filter(q => q.kind !== "word"), words = NZ.filter(q => q.kind === "word"), CH = [[0, 4, 7], [0, 3, 7], [0, 4, 7, 10], [0, 3, 7, 10], [0, 3, 6]], out = [];
for (let c = A; c < B; c++) {
  S.seed(c * 13 + (test ? 3e6 : 0)); const digital = rnd() < .4, o = { piano: pick(test ? TEST : TRAIN), seed: c + (test ? 4e6 : 0), rt: U(.2, .75), far: rnd(), hall: digital ? { rt: U(1.2, 2.8), wet: U(-24, -11) } : null, mic: pick(["phone", "phone", "laptop"]), level: U(-38, -16), room: U(-74, -54), hum: U(-95, -68), cents: digital ? 0 : 9 * norm(), press: U(-34, -12) }; S.setup(o, 6.6);
  const jobs = [0, 1].map(side => {
    S.side(side); const one = rnd() < .6, any = !one && rnd() < .7, chord = pick(CH), root = Math.floor(U(48, 68)), pc = root % 12; let asked = one ? [Math.floor(U(36, 85))] : chord.map(q => root + q), keys = [], played, v = U(.25, .85), t1 = U(2.6, 4.4), slip = rnd() < .5, bad = null;
    played = asked.slice(); if (any && rnd() < .5) { const inv = Math.floor(rnd() * played.length); for (let k = 0; k < inv; k++) played.push(played.shift() + 12); const sh = pick([0, 0, -12]); played = played.map(m => m + sh); if (played[0] < 36) played = played.map(m => m + 12); }
    if (slip) { const h = Math.floor(rnd() * played.length), g = played[h]; bad = g; for (let k = 0; k < 9 && played.includes(bad); k++) bad = g + pick(played.length > 1 ? [1, -1, 2, -2] : [1, -1, 2, -2, 3, -3, 4, -5, 5, 12, -12]); played[h] = Math.max(34, Math.min(95, bad)); bad = played[h]; }
    // what the last question left in the air
    const p0 = one ? [Math.floor(U(40, 80))] : pick(CH).map(q => q + Math.floor(U(45, 65))); if (rnd() < .8) p0.forEach(m => keys.push({ midi: m, on: .12, off: U(.4, 1.6), vel: v }));
    played.forEach((m, x) => keys.push({ midi: m, on: t1 + (x ? .012 * Math.abs(norm()) : 0), off: t1 + U(.35, 1.8), vel: Math.max(.05, Math.min(.98, v + .1 * norm())) })); S.play(keys); const nz = [];
    for (let k = 0, n = pick([0, 1, 1, 2, 2, 3]); k < n; k++) { const t = U(.9, t1 - .25), lv = o.level + U(-20, -3), r = rnd(); if (r < .2) { S.knock(t, lv); nz.push(t); } else if (r < .7) { let a = t; for (let w = 0, m = 1 + Math.floor(rnd() * 3); w < m && a < t1 - .3; w++) { const q = pick(words); S.recorded(a, q, lv); nz.push(a); a += q.len / 48000 + U(.02, .2); } } else { S.recorded(t, pick(things), lv); nz.push(t); } }
    return { c, side, piano: o.piano, level: o.level, room: o.room, asked, any, played, slip, bad, t1, nz, v };
  });
  jobs.forEach((j, side) => { const x = S.take(side), en = []; for (let i = 0; i + 1024 < x.length; i += 1024) { let s = 0; for (let k = i; k < i + 1024; k++) s += x[k] * x[k]; en.push(10 * Math.log10(s / 1024 + 1e-13)); } en.sort((a, b) => a - b); const still = en[Math.floor(en.length * .1)], usual = o.level + U(-3, 3) - 3, spec = [{ notes: j.any ? j.asked.map(m => m) : j.asked, any: j.any, bass: false }], looks = [];
    const cuts = []; j.nz.forEach(t => { if (t + .5 < j.t1) cuts.push([t + .48, "noise", t]); }); cuts.push([j.t1 + .47, j.slip ? "wrong" : "right", j.t1], [j.t1 + 1.12, j.slip ? "wrong" : "right", j.t1]);
    cuts.forEach(([cut, truth, at]) => { const on = j.nz.filter(t => t < cut - .3).concat(j.t1 < cut - .3 ? [j.t1 + .02] : []).sort((a, b) => a - b), T0 = .55, r = L.row(x.subarray(Math.round(T0 * 48000), Math.round(cut * 48000)), 48000, spec, { count: on.length + 1, tune: rnd() < .5 ? o.cents : undefined, still, usual: rnd() < .7 ? usual : null, on: on.map(t => t - T0) }), q = r.cols[0] || {}, near = q.t != null && Math.abs(q.t + T0 - j.t1) < .15;
      looks.push({ cut: +(cut - at).toFixed(2), truth: truth === "noise" ? "noise" : q.t == null || near ? truth : "noise", want: truth, hits: r.hits, st: q.st || "", low: q.low, key: q.key, meant: q.meant, bad: q.bad, clear: q.clear, told: q.told, name: q.name, keys: q.keys }); });
    out.push(Object.assign(j, { looks })); });
}
fs.writeFileSync(OUT, out.map(q => JSON.stringify(q)).join("\n") + "\n");
