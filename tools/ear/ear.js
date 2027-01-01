/* A made-up pianist at a recorded piano, in a made-up room, in front of the page's own microphone code. Time only moves when it is told to, so an
   evening of playing takes minutes. The page hears exactly what it would hear: 512 samples at a time, through startMicrophoneStream and on. */
(() => {
  const VC = window.__VC, SR = window.__EARSR || 48000, LO = 33, HI = 96, LEN = Math.round(4.5 * 48000), LG = 18, N = 1 << LG, H = N >> 1;
  const cs = new Float64Array(H), sn = new Float64Array(H), rev = new Uint32Array(N); for (let i = 0; i < H; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); } for (let i = 0; i < N; i++) { let r = 0; for (let b = 0, v = i; b < LG; b++, v >>= 1) r = (r << 1) | (v & 1); rev[i] = r >>> 0; }
  function fft(re, im, inv) {
    for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    const sg = inv ? 1 : -1;
    for (let len = 2; len <= N; len <<= 1) { const h = len >> 1, st = N / len; for (let i = 0; i < N; i += len) for (let k = 0, q = 0; k < h; k++, q += st) { const wr = cs[q], wi = sg * sn[q], a = i + k, b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } }
    if (inv) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
  }
  let sd = 1; const seed = (s) => { sd = (s * 2654435761) | 0; for (let k = 0; k < 5; k++) rnd(); }, rnd = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()), U = (a, b) => a + (b - a) * rnd(), pick = (l) => l[Math.floor(rnd() * l.length)], db = (d) => Math.pow(10, d / 20);
  const E = window.__EAR = { t: 0, log: [], U, rnd, seed, pick, norm };
  /* ---- the piano ---- */
  let bank = null, bankOf = "", meta = null;
  let nz = null, NZ = null; E.piano = async (name) => { if (!nz) { NZ = (await (await fetch("/bank/noise.json")).json()).filter(q => q.test); nz = new Int16Array(await (await fetch("/bank/noise.i16")).arrayBuffer()); } if (bankOf === name) return; meta = await (await fetch(`/bank/${name}.json`)).json(); bank = new Int16Array(await (await fetch(`/bank/${name}.i16`)).arrayBuffer()); bankOf = name; };
  /* ---- the room and the microphone, as one long echo ---- */
  let irR = null, irI = null, C = null;
  const biq = (x, type, f, q, g) => { f = Math.min(f, 0.45 * SR); const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, (g || 0) / 40); let b0, b1, b2, a0, a1, a2;
    if (type === "hp") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; x[i] = v; } return x; };
  const MIC = { phone: () => ({ hp: U(60, 110), hq: .7, lp: 15000 }), laptop: () => ({ hp: U(110, 190), hq: .8, lp: 13000 }), wide: () => ({ hp: 30, hq: .7, lp: 18000 }) };
  /* o: piano, rt (how long the room rings, in seconds), far (0: at the music stand, 1: across the room), hall: a digital piano's own reverb { rt, wet }, mic, level: how loud the
     playing reaches the microphone (dB), room: how loud the room itself is (dB), hum, cents: the piano's tuning, pedal */
  E.setup = async (o) => {
    seed(o.seed || 1); C = Object.assign({ piano: "splendid", rt: 0.4, far: .3, hall: null, mic: "phone", level: -26, room: -62, hum: -80, cents: 0 }, o); await E.piano(C.piano);
    const h = new Float32Array(N); let L = Math.min(N * .55, Math.round(SR * Math.max(C.rt * 1.1, 0.12))) | 0; h[8] = 1;
    for (let k = 0; k < 9; k++) { const at = Math.round(SR * U(.002, .034)); h[8 + at] += (rnd() < .5 ? -1 : 1) * (.25 + .5 * C.far) * Math.exp(-at / SR / .03); }
    const bands = [[1.35, 300, "lp"], [1, 1500, "bp"], [.6, 4000, "hp"]], dir = .30 + 1.25 * C.far;   // the tail against what comes straight
    for (const [k, f, ty] of bands) { const x = new Float32Array(L); for (let i = 200; i < L; i++) x[i] = norm() * Math.exp(-6.9 * i / SR / (C.rt * k)) * Math.min(1, (i - 200) / 400); if (ty === "lp") biq(x, "lp", 400, .7); else if (ty === "hp") biq(x, "hp", 3000, .7); else { biq(x, "hp", 400, .7); biq(x, "lp", 3000, .7); } let e = 0; for (let i = 0; i < L; i++) e += x[i] * x[i]; const g = dir * (ty === "hp" ? .5 : .62) / Math.sqrt(e + 1e-9) * .8; for (let i = 0; i < L; i++) h[8 + i] += g * x[i]; }
    if (C.hall) { const M = Math.min(N * .5, Math.round(SR * C.hall.rt * 1.05)) | 0, x = new Float32Array(M); for (let i = 900; i < M; i++) x[i] = norm() * Math.exp(-6.9 * i / SR / C.hall.rt) * Math.min(1, (i - 900) / 2400); biq(x, "lp", 5200, .6); biq(x, "hp", 160, .6); let e = 0; for (let i = 0; i < M; i++) e += x[i] * x[i]; const g = db(C.hall.wet) / Math.sqrt(e + 1e-9); for (let i = 0; i < M; i++) h[8 + i] += g * x[i]; biq(h, "hp", 65, .7); }
    const m = MIC[C.mic](); biq(h, "hp", m.hp, m.hq); if (C.mic === "laptop") biq(h, "hp", m.hp * .8, .7); biq(h, "lp", m.lp, .7); for (let k = 0; k < 5; k++) biq(h, "pk", 120 * Math.pow(60, rnd()), U(1.2, 5), norm() * 3.2);
    let e = 0; for (let i = 0; i < N; i++) e += h[i] * h[i]; const g = 1 / Math.sqrt(e); irR = new Float32Array(N); irI = new Float32Array(N); for (let i = 0; i < N; i++) irR[i] = h[i] * g; fft(irR, irI, false);
    off = {}; if (C.uneven) { const w = [0, 1, 2].map(() => [U(3, 9), U(0, 6.3), norm() * .5]); for (let k = 21; k <= 108; k++) off[k] = C.uneven * (norm() * .75 + w.reduce((a, [l, p, g]) => a + g * Math.sin(k / l + p), 0)); }   // uneven: how far the keys stand from each other, in cents
    strings = {}; if (C.unison) for (let k = 21; k <= 108; k++) { const n = k < 34 ? 1 : k < 46 ? 2 : 3; strings[k] = Array.from({ length: n }, (_, i) => [i ? norm() * C.unison : 0, U(.6, 1)]); const s = Math.sqrt(strings[k].reduce((a, q) => a + q[1] * q[1], 0)); strings[k].forEach(q => q[1] /= s); }
    mix.fill(0); E.gain = db(C.level + 24);   // the recordings stand at -24
    ns = [0, 0, 0, 0, 0, 0, 0]; E.C = C;
  };
  E.stands = (m) => C.cents + (off[m] || 0);   // how far key m stands from 440, in cents
  /* ---- what is on its way to the microphone ---- */
  const RN = 1 << 20, mix = new Float32Array(RN); let ns = [0, 0, 0, 0, 0, 0, 0], at = 0;   // at: samples taken so far
  const A = new Float32Array(N), B = new Float32Array(N);
  let off = {}, strings = {};
  function dry(x, start, q) {   // one key, from its strike to well past its release
    const lay = Math.min(meta.layers - 1, Math.floor(q.vel * meta.layers)), k = Math.max(LO, Math.min(HI, q.midi)), from = (lay * (HI - LO + 1) + k - LO) * meta.len, g = db(-13 + 15 * q.vel) * E.gain / 32767, r = 48000 / SR * Math.pow(2, (C.cents + (q.cents || 0) + (off[q.midi] || 0)) / 1200 + (q.midi - k) / 12);
    const hold = Math.max(.03, q.off - q.on) * SR, tau = (q.midi >= 90 ? 1.2 : .045 + .075 * Math.max(0, Math.min(1, (72 - q.midi) / 36))) * SR, n = Math.min(N - start - 1, Math.floor((meta.len - 3) / r), Math.floor(hold + 7 * tau));
    for (const [c, u] of strings[q.midi] || [[0, 1]]) { const rs = r * Math.pow(2, c / 1200), m = Math.min(n, Math.floor((meta.len - 3) / rs)); for (let i = 0; i < m; i++) { const p = i * rs, j = p | 0, f = p - j; let v = (bank[from + j] * (1 - f) + bank[from + j + 1] * f) * g * u; if (i > hold) v *= Math.exp(-(i - hold) / tau); if (n - i < 2400) v *= (n - i) / 2400; x[start + i] += v; } }
    if (C.press) { const M = 3600, u = g * 32767 * .25 * db(C.press + U(-7, 7)), lo = U(.02, .09), ta = U(400, 1200), s = start + Math.round(U(0, .006) * SR); let y = 0, z = 0; for (let i = 0; i < M; i++) { y += lo * (norm() - y); z += .5 * lo * (y - z); x[s + i] += u * 7 * z * Math.exp(-i / ta); } }   // the finger and the key bed
    // the damper falling, and the key coming up: a small thud
    if (C.thud !== 0 && q.midi < 90) { const s = start + Math.round(hold), M = Math.min(3600, N - s - 1); let y = 0; const u = g * 32767 * db((C.thud || -34) + U(-6, 5)) * .25; for (let i = 0; i < M; i++) { y += .06 * (norm() - y); x[s + i] += u * 6 * y * Math.exp(-i / 700); } }
  }
  // keys: [{ midi, on, off, vel }], in seconds of the evening
  E.play = (keys) => {
    keys = keys.slice().sort((p, q) => p.on - q.on);
    for (let i = 0; i < keys.length; i += 2) {
      const a = keys[i], b = keys[i + 1] && keys[i + 1].on - a.on < 1.2 ? keys[i + 1] : null; if (!b && keys[i + 1]) i--; const base = Math.round(a.on * SR) - 64;
      A.fill(0); B.fill(0); dry(A, 64, a); if (b) dry(B, 64 + Math.round((b.on - a.on) * SR), b); fft(A, B, false);
      for (let k = 0; k < N; k++) { const r = A[k] * irR[k] - B[k] * irI[k]; B[k] = A[k] * irI[k] + B[k] * irR[k]; A[k] = r; }
      fft(A, B, true); const w = Math.max(0, at - base); for (let k = w; k < N; k++) mix[(base + k) & (RN - 1)] += A[k] + B[k];
    }
  };
  // anything else that makes a sound, given as its samples before the room gets them
  E.sound = (t, x) => { A.fill(0); B.fill(0); for (let i = 0; i < Math.min(x.length, N * .6); i++) A[i] = x[i]; fft(A, B, false); for (let k = 0; k < N; k++) { const r = A[k] * irR[k] - B[k] * irI[k]; B[k] = A[k] * irI[k] + B[k] * irR[k]; A[k] = r; } fft(A, B, true); const base = Math.round(t * SR), w = Math.max(0, at - base); for (let k = w; k < N; k++) mix[(base + k) & (RN - 1)] += A[k]; };
  // a recorded sound of the house, or a word: kind is a function that says which will do
  E.recorded = (t, lev, kind) => { const l = NZ.filter(q => kind(q.kind)), q = pick(l), g = db(lev + 20) / 32767, x = new Float32Array(q.len); for (let i = 0; i < q.len; i++) x[i] = nz[q.at + i] * g; E.sound(t, x); return [q.kind, q.len / SR]; };
  // a knock: a finger on the wood, the lid, a key touched down silently
  E.knock = (t, lev) => { const n = 9600, x = new Float32Array(n), f = [U(90, 180), U(180, 420), U(420, 1100)], g = db(lev), d = [U(.015, .05), U(.01, .03), U(.004, .015)]; for (let i = 0; i < n; i++) { let v = 0; for (let k = 0; k < 3; k++) v += Math.sin(2 * Math.PI * f[k] * i / SR + k) * Math.exp(-i / SR / d[k]) * [1, .7, .4][k]; x[i] = g * (v * .5 + norm() * .3 * Math.exp(-i / 240)); } E.sound(t, x); };
  // a word or a hum: a buzzing source through three resonances, its pitch sliding
  E.voice = (t, sec, lev, hum) => { const n = Math.round(sec * SR), x = new Float32Array(n), g = db(lev), f0 = U(95, 140), sl = U(-.25, .15); let ph = 0; for (let i = 0; i < n; i++) { const f = f0 * (1 + sl * i / n + .012 * Math.sin(2 * Math.PI * 5 * i / SR)); ph += f / SR; if (ph >= 1) ph -= 1; x[i] = (ph < .1 ? 1 - ph * 10 : 0) - .05 + norm() * .02; }
    const F = hum ? [[250, 2], [900, 3], [2200, 6]] : pick([[[700, 6], [1150, 9], [2500, 12]], [[320, 5], [2100, 14], [2800, 14]], [[480, 5], [900, 9], [2400, 12]]]), y = new Float32Array(n); F.forEach(([f, q], k) => { const z = x.slice(); biq(z, "lp", f, q); biq(z, "hp", f * .5, .7); for (let i = 0; i < n; i++) y[i] += z[i] * [1, .5, .25][k]; }); let e = 0; for (let i = 0; i < n; i++) e += y[i] * y[i]; const u = g / Math.sqrt(e / n + 1e-9); for (let i = 0; i < n; i++) y[i] *= u * Math.min(1, i / 2400, (n - i) / 3600); E.sound(t, y); };
  /* ---- the microphone ---- */
  let port = null; const lvl = () => db(C.room);
  const node = () => ({ connect() {}, disconnect() {}, gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 0 }, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, playbackRate: { value: 1 }, start() {}, stop() {}, port: {}, type: "" });
  const ctx = { sampleRate: SR, state: "running", get currentTime() { return E.t; }, destination: {}, resume: async () => {}, close: async () => {}, audioWorklet: { addModule: async () => {} }, createGain: node, createBiquadFilter: node, createConvolver: node, createDynamicsCompressor: node, createBufferSource: node, createOscillator: node, createMediaStreamSource: node, createScriptProcessor: node,
    createAnalyser: () => Object.assign(node(), { fftSize: 8192, frequencyBinCount: 4096, getFloatFrequencyData() {}, getFloatTimeDomainData() {} }), createBuffer: (c, n) => { const l = Array.from({ length: c }, () => new Float32Array(n)); return { getChannelData: (i) => l[i], sampleRate: SR, length: n }; } };
  window.AudioContext = window.webkitAudioContext = function () { return ctx; }; window.AudioWorkletNode = function () { const n = node(); port = n.port; return n; };
  const track = { stop() {}, getSettings: () => ({ sampleRate: SR, echoCancellation: false, noiseSuppression: false, autoGainControl: false }), label: "made-up", applyConstraints: async () => {} };
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }), enumerateDevices: async () => [], addEventListener() {} }, configurable: true });
  const flush = async () => { for (let k = 0; k < 8; k++) await null; };
  E.rec = null;   // set to [] to keep what the microphone heard
  E.step = async () => {
    const x = new Float32Array(512), g = lvl();
    for (let i = 0; i < 512; i++) {
      const w = norm() * .5; ns[0] = .99765 * ns[0] + w * .099046; ns[1] = .963 * ns[1] + w * .2965164; ns[2] = .57 * ns[2] + w * 1.0526913; const pk = (ns[0] + ns[1] + ns[2] + w * .1848) * .55, p = (at + i) & (RN - 1);
      const v = mix[p] + g * pk + db(C.hum) * Math.sin(2 * Math.PI * 120 * (at + i) / SR); mix[p] = 0; x[i] = v > 1 ? 1 : v < -1 ? -1 : v;
    }
    at += 512; E.t = at / SR; if (E.rec) E.rec.push(x.slice()); VC.adv(512 / SR * 1000); if (port && port.onmessage) port.onmessage({ data: { samples: x, bgPitch: null } }); await flush();
  };
  E.wait = async (sec) => { const end = E.t + sec; while (E.t < end) await E.step(); };
})();
