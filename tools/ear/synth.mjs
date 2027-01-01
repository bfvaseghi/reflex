/* The same piano, room and microphone as in ear.js, for making practice material outside the page. */
import fs from "node:fs"; import os from "node:os"; const HOME = process.env.REFLEX_EAR || os.homedir() + "/reflex-ear";
const BANK = HOME + "/bank/", LG = 19, N = 1 << LG, H = N >> 1, LO = 33, HI = 96;
export const SR = 48000;
const cs = new Float64Array(H), sn = new Float64Array(H), rev = new Uint32Array(N); for (let i = 0; i < H; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); } for (let i = 0; i < N; i++) { let r = 0; for (let b = 0, v = i; b < LG; b++, v >>= 1) r = (r << 1) | (v & 1); rev[i] = r >>> 0; }
function fft(re, im, inv) {
  for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const sg = inv ? 1 : -1; for (let len = 2; len <= N; len <<= 1) { const h = len >> 1, st = N / len; for (let i = 0; i < N; i += len) for (let k = 0, q = 0; k < h; k++, q += st) { const wr = cs[q], wi = sg * sn[q], a = i + k, b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } }
  if (inv) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
}
let sd = 1; export const rnd = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const seed = (s) => { sd = (s * 2654435761) | 0; for (let k = 0; k < 5; k++) rnd(); }, norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()), U = (a, b) => a + (b - a) * rnd(), pick = (l) => l[Math.floor(rnd() * l.length)], db = (d) => Math.pow(10, d / 20);
const i16 = (f) => { const b = fs.readFileSync(f); return new Int16Array(b.buffer, b.byteOffset, b.byteLength >> 1); };
const banks = new Map(); let bank, meta; const noise = i16(BANK + "noise.i16"), NOISE = JSON.parse(fs.readFileSync(BANK + "noise.json", "utf8"));
export const sounds = (test) => NOISE.filter(q => q.test === test);
const biq = (x, type, f, q, g) => { const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, (g || 0) / 40); let b0, b1, b2, a0, a1, a2;
  if (type === "hp") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; x[i] = v; } return x; };
const MIC = { phone: () => ({ hp: U(60, 110), hq: .7, lp: 15000 }), laptop: () => ({ hp: U(110, 190), hq: .8, lp: 13000 }), wide: () => ({ hp: 30, hq: .7, lp: 18000 }) };
let C, irR, irI, gain, LEN, X, done, off = {}, strings = {}; const A = new Float32Array(N), B = new Float32Array(N);   // two takes in the same room at once
export const stands = (m) => C.cents + (off[m] || 0);   // how far key m stands from 440, in cents
export const side = (k) => { X = k ? B : A; };
export function setup(o, sec) {
  C = Object.assign({ piano: "splendid", rt: 0.4, far: .3, hall: null, mic: "phone", level: -26, room: -62, hum: -80, cents: 0, thud: -34, press: -26 }, o); seed(C.seed || 1);
  if (!banks.has(C.piano)) { if (banks.size > 3) banks.delete(banks.keys().next().value); banks.set(C.piano, [i16(BANK + C.piano + ".i16"), JSON.parse(fs.readFileSync(BANK + C.piano + ".json", "utf8"))]); } [bank, meta] = banks.get(C.piano);
  const h = new Float32Array(N), L = Math.min(N * .55, Math.round(SR * Math.max(C.rt * 1.1, 0.12))) | 0; h[8] = 1;
  for (let k = 0; k < 9; k++) { const at = Math.round(SR * U(.002, .034)); h[8 + at] += (rnd() < .5 ? -1 : 1) * (.25 + .5 * C.far) * Math.exp(-at / SR / .03); }
  const dir = .30 + 1.25 * C.far;
  for (const [k, ty] of [[1.35, "lp"], [1, "bp"], [.6, "hp"]]) { const x = new Float32Array(L); for (let i = 200; i < L; i++) x[i] = norm() * Math.exp(-6.9 * i / SR / (C.rt * k)) * Math.min(1, (i - 200) / 400); if (ty === "lp") biq(x, "lp", 400, .7); else if (ty === "hp") biq(x, "hp", 3000, .7); else { biq(x, "hp", 400, .7); biq(x, "lp", 3000, .7); } let e = 0; for (let i = 0; i < L; i++) e += x[i] * x[i]; const g = dir * (ty === "hp" ? .5 : .62) / Math.sqrt(e + 1e-9) * .8; for (let i = 0; i < L; i++) h[8 + i] += g * x[i]; }
  if (C.hall) { const M = Math.min(N * .5, Math.round(SR * C.hall.rt * 1.05)) | 0, x = new Float32Array(M); for (let i = 900; i < M; i++) x[i] = norm() * Math.exp(-6.9 * i / SR / C.hall.rt) * Math.min(1, (i - 900) / 2400); biq(x, "lp", 5200, .6); biq(x, "hp", 160, .6); let e = 0; for (let i = 0; i < M; i++) e += x[i] * x[i]; const g = db(C.hall.wet) / Math.sqrt(e + 1e-9); for (let i = 0; i < M; i++) h[8 + i] += g * x[i]; biq(h, "hp", 65, .7); }
  const m = MIC[C.mic](); biq(h, "hp", m.hp, m.hq); if (C.mic === "laptop") biq(h, "hp", m.hp * .8, .7); biq(h, "lp", m.lp, .7); for (let k = 0; k < 5; k++) biq(h, "pk", 120 * Math.pow(60, rnd()), U(1.2, 5), norm() * 3.2);
  let e = 0; for (let i = 0; i < N; i++) e += h[i] * h[i]; const g = 1 / Math.sqrt(e); irR = new Float32Array(N); irI = new Float32Array(N); for (let i = 0; i < N; i++) irR[i] = h[i] * g; fft(irR, irI, false);
  off = {}; if (C.uneven) { const w = [0, 1, 2].map(() => [U(3, 9), U(0, 6.3), norm() * .5]); for (let k = 21; k <= 108; k++) off[k] = C.uneven * (norm() * .75 + w.reduce((a, [l, p, g]) => a + g * Math.sin(k / l + p), 0)); }   // how far each key stands from the rest, in cents
  strings = {}; if (C.unison) for (let k = 21; k <= 108; k++) { const n = k < 34 ? 1 : k < 46 ? 2 : 3; strings[k] = Array.from({ length: n }, (_, i) => [i ? norm() * C.unison : 0, U(.6, 1)]); const s = Math.sqrt(strings[k].reduce((a, q) => a + q[1] * q[1], 0)); strings[k].forEach(q => q[1] /= s); }   // and the strings of a key from each other
  LEN = Math.round(sec * SR); A.fill(0); B.fill(0); X = A; done = false; gain = db(C.level + 24);
}
function through() { fft(A, B, false); for (let k = 0; k < N; k++) { const r = A[k] * irR[k] - B[k] * irI[k]; B[k] = A[k] * irI[k] + B[k] * irR[k]; A[k] = r; } fft(A, B, true); done = true; }
function thump(x, s, u, lo, tau) { const M = Math.min(3600, N - s - 1); let y = 0, z = 0; if (s < 0) return; for (let i = 0; i < M; i++) { y += lo * (norm() - y); z += .5 * lo * (y - z); x[s + i] += u * 7 * z * Math.exp(-i / tau); } }
function dry(x, start, q) {
  const lay = Math.min(meta.layers - 1, Math.floor(q.vel * meta.layers)), k = Math.max(LO, Math.min(HI, q.midi)), from = (lay * (HI - LO + 1) + k - LO) * meta.len, g = db(-13 + 15 * q.vel + (q.db || 0)) * gain / 32767, r = 48000 / SR * Math.pow(2, (C.cents + (q.cents || 0) + (off[q.midi] || 0)) / 1200 + (q.midi - k) / 12);
  const hold = Math.max(.03, q.off - q.on) * SR, tau = (q.midi >= 90 ? 1.2 : .045 + .075 * Math.max(0, Math.min(1, (72 - q.midi) / 36))) * SR, n = Math.min(N - start - 1, Math.floor((meta.len - 3) / r), Math.floor(hold + 7 * tau));
  for (const [c, u] of strings[q.midi] || [[0, 1]]) { const rs = r * Math.pow(2, c / 1200), m = Math.min(n, Math.floor((meta.len - 3) / rs)); for (let i = 0; i < m; i++) { const p = i * rs, j = p | 0, f = p - j; let v = (bank[from + j] * (1 - f) + bank[from + j + 1] * f) * g * u; if (i > hold) v *= Math.exp(-(i - hold) / tau); if (n - i < 2400) v *= (n - i) / 2400; x[start + i] += v; } }
  const u = g * 32767 * .25; if (q.midi < 90) thump(x, start + Math.round(hold), u * db(C.thud + U(-6, 5)), .06, 700); thump(x, start + Math.round(U(0, .006) * SR), u * db(C.press + U(-7, 7)), U(.02, .09), U(400, 1200));
}
export function play(keys) { keys.forEach(q => dry(X, Math.round(q.on * SR), q)); }
// a recorded noise, lev: how loud its loudest tenth of a second is, in dB
export function recorded(t, q, lev) { const g = db(lev + 20) / 32767, o = Math.round(t * SR); for (let i = 0; i < q.len && o + i < N; i++) X[o + i] += noise[q.at + i] * g; }
export function knock(t, lev) { const o = Math.round(t * SR), n = 9600, f = [U(70, 180), U(180, 420), U(420, 1100)], g = db(lev), d = [U(.015, .06), U(.01, .035), U(.004, .015)], w = [U(.4, 1), U(.3, .9), U(.1, .6)]; for (let i = 0; i < n; i++) { let v = 0; for (let k = 0; k < 3; k++) v += w[k] * Math.sin(2 * Math.PI * f[k] * i / SR + k) * Math.exp(-i / SR / d[k]); if (o + i < N) X[o + i] += g * (v * .5 + norm() * .3 * Math.exp(-i / 240)); } }
export function hum(t, sec, lev) { const o = Math.round(t * SR), n = Math.round(sec * SR), g = db(lev), f0 = 85 * Math.pow(4, rnd()), sl = rnd() < .4 ? 0 : U(-.2, .15), vib = U(0, .02), tilt = U(.5, 1.6), nh = 14, ph = Array.from({ length: nh }, () => 6.28 * rnd()), form = [U(280, 750), U(900, 2300)]; let p = 0, e = 0; const y = new Float32Array(n), amp = Array.from({ length: nh }, (_, h) => { const f = f0 * (h + 1); return Math.pow(h + 1, -tilt) * (1 + 2.5 * Math.exp(-(((f - form[0]) / 120) ** 2)) + 1.5 * Math.exp(-(((f - form[1]) / 200) ** 2))); });
  for (let i = 0; i < n; i++) { p += 2 * Math.PI * f0 * (1 + sl * i / n + vib * Math.sin(2 * Math.PI * 5.3 * i / SR)) / SR; let v = 0; for (let h = 0; h < nh; h++) v += amp[h] * Math.sin((h + 1) * p + ph[h]); y[i] = v * Math.min(1, i / (SR * .05), (n - i) / (SR * .08)); e += y[i] * y[i]; } const u = g / Math.sqrt(e / n + 1e-9); for (let i = 0; i < n && o + i < N; i++) X[o + i] += y[i] * u; }
// what the microphone took down, with the room's own noise under it
export function take(k) { if (!done) through(); const mix = k ? B : A, ns = [0, 0, 0], g = db(C.room), hm = db(C.hum), out = new Float32Array(LEN); for (let i = 0; i < LEN; i++) { const w = norm() * .5; ns[0] = .99765 * ns[0] + w * .099046; ns[1] = .963 * ns[1] + w * .2965164; ns[2] = .57 * ns[2] + w * 1.0526913; const v = mix[i] + g * (ns[0] + ns[1] + ns[2] + w * .1848) * .55 + hm * Math.sin(2 * Math.PI * 120 * i / SR); out[i] = v > 1 ? 1 : v < -1 ? -1 : v; }
  // some phones even the loudness out whatever they are asked, and some microphones overload
  if (C.agc) { let e = 1e-4, g2 = 1; const dn = Math.exp(-1 / (C.agc.down * SR)), up = Math.exp(-1 / (C.agc.up * SR)), aim = .12; for (let i = 0; i < LEN; i++) { const a = Math.abs(out[i]); e = a > e ? e * dn + a * (1 - dn) : e * up + a * (1 - up); g2 = Math.min(12, Math.pow(aim / Math.max(e, 1e-3), C.agc.much)); out[i] = Math.max(-1, Math.min(1, out[i] * g2)); } }
  if (C.hot) for (let i = 0; i < LEN; i++) out[i] = Math.tanh(out[i] * C.hot) * .9;
  return out; }
