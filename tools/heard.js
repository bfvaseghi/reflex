/* Plays a sound that was misheard into the page again, with the same questions up at the same moments, and says what the page makes of it now. Run inside
   the page's own script, so that it can reach everything there. */
window.__heard = async (url, info) => {
  const VC = window.__VC, b = await (await fetch(url)).arrayBuffer(), v = new DataView(b), SR = v.getUint32(24, true), pcm = new Int16Array(b.slice(44)); let at = 0, port = null;
  /* ---- a microphone that gives this sound, 512 samples at a time, as the page's own recorder does ---- */
  const set = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} };
  const node = () => ({ connect() {}, disconnect() {}, gain: Object.assign({}, set), frequency: Object.assign({}, set), Q: Object.assign({}, set), threshold: Object.assign({}, set), knee: Object.assign({}, set), ratio: Object.assign({}, set), attack: Object.assign({}, set), release: Object.assign({}, set), playbackRate: Object.assign({}, set), start() {}, stop() {}, port: {}, type: "" });
  const ctx = { sampleRate: SR, state: "running", get currentTime() { return at / SR; }, destination: {}, resume: async () => {}, close: async () => {}, audioWorklet: { addModule: async () => {} },
    createAnalyser: () => Object.assign(node(), { fftSize: 8192, frequencyBinCount: 4096, getFloatFrequencyData() {}, getFloatTimeDomainData() {} }), createBuffer: (c, n) => { const l = Array.from({ length: c }, () => new Float32Array(n)); return { getChannelData: (i) => l[i], sampleRate: SR, length: n }; } };
  ["createGain", "createBiquadFilter", "createConvolver", "createDynamicsCompressor", "createBufferSource", "createOscillator", "createMediaStreamSource", "createScriptProcessor"].forEach(k => { ctx[k] = node; });
  window.AudioContext = window.webkitAudioContext = function () { return ctx; }; window.AudioWorkletNode = function () { const n = node(); port = n.port; return n; };
  const track = { stop() {}, getSettings: () => ({ sampleRate: SR, echoCancellation: false, noiseSuppression: false, autoGainControl: false }), label: "the saved sound", applyConstraints: async () => {} };
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }), enumerateDevices: async () => [], addEventListener() {} }, configurable: true });
  const breath = async (n) => { for (let k = 0; k < (n || 10); k++) await null; };
  /* ---- the page as it was set ---- */
  audioCtx = null; workletLoadedOnCtx = false; rxlBeside = false; playReferencePitches = async () => {}; hearCurrentPrompt = async () => {};
  state.micProfile = info.settings.piano; micSensIdx = info.settings.sensitivity; tuningA4Hz = info.settings.a4; state.rhythmOn = false; if (!rxM().check) rxM().check = { d: rxMemToday(), no: {}, n: 0, skip: 1 };
  rxRowTune = info.tune.closer; rxmTuneCents = info.tune.quick || 0; if (typeof rxOwnMake === "function") { rxKeys = Object.assign({}, info.tune.keys); rxOwnMake(); } rxLoudKeys.length = 0; if (info.usual != null) for (let k = 0; k < 6; k++) rxLoudKeys.push(info.usual);
  /* ---- the questions, one after another, each when it came ---- */
  const asked = info.happened.filter(q => q.what === "asked"); if (!asked.length) return { error: "no question goes with this sound" };
  asked.forEach(q => { const ids = q.id.startsWith("row:") ? [].concat(...rxRowIds(q.id)) : [q.id]; if (q.kind !== "study") ids.forEach(id => { if (RX_GROUP_OF[id] && !rxM().items[id]) rxMeet(id, 2); }); });
  let next = 0, over = null;
  const settle = () => { if (typeof rxCardEnd === "function") rxCardEnd(true); const q = asked[Math.max(0, next - 1)]; ignoreMicUntilTs = performance.now() + (q.deaf == null ? 350 : q.deaf); };   // the card at the start of a step is left out, but not the time it takes
  rxMemPick = () => { const q = asked[next]; if (!q) { over = over == null ? at / SR : over; return { id: "note:C4_RH", kind: "warm" }; } next++; return { id: q.id, kind: ["row", "study", "warm"].includes(q.kind) ? q.kind : "test", hand: q.hand, as: {} }; };
  rxMem.s = null; rxStartLesson(); await startMicrophoneStream(null); await breath(40); settle();
  if (info.room != null) { rxmFloor = Math.pow(10, info.room / 20); rxmFloorSeeded = true; }
  VC.adv(Math.max(420, Math.min(1500, -asked[0].at * 1000))); await breath(); rxSawLog.length = 0; const t0 = performance.now();
  const N = pcm.length; for (; at + 512 <= N; at += 512) {
    const t = at / SR;
    if (asked[next] && asked[next].at <= t && next) { rxMem.s.cur.done = true; dealPrompt(); settle(); await breath(); }   // then it had gone on by now, and what was played next was meant for the next question
    const x = new Float32Array(512); for (let i = 0; i < 512; i++) x[i] = pcm[at + i] / 32767;
    VC.adv(512 / SR * 1000); if (port && port.onmessage) port.onmessage({ data: { samples: x, bgPitch: null } }); await breath();
  }
  const sec = (t) => Math.round((t - t0)) / 1000, c = rxMem.s && rxMem.s.cur, look = rxRow && rxRow.last;
  return { reflex: APP_BUILD_VERSION, over, happened: rxSawLog.map(q => { const o = Object.assign({}, q, { at: sec(q.t) }); delete o.t; return o; }), end: c && over == null ? { id: c.id, step: activeColIdx, of: currentCols.length, unheard: rxUnheard(), closer: rxLookSay(look), struck: look && look.struck } : null, errors: window.__ERR.slice(0, 4) };
};
