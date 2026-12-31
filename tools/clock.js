/* A clock that only moves when it is told to, so that what happens in the page depends on nothing but the sound. Loaded before anything in the page. */
(() => {
  const RealDate = Date; let T = window.__START || RealDate.now(), P = 0, q = [], seq = 1;
  class VDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
  window.Date = VDate; performance.now = () => P;
  window.setTimeout = (f, ms, ...a) => { const id = seq++; q.push({ id, at: P + Math.max(0, Number(ms) || 0), f: () => f(...a) }); return id; };
  window.setInterval = (f, ms, ...a) => { const id = seq++, every = Math.max(4, Number(ms) || 0); q.push({ id, at: P + every, every, f: () => f(...a) }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { const i = q.findIndex(x => x.id === id); if (i >= 0) q.splice(i, 1); };
  window.requestAnimationFrame = (f) => window.setTimeout(() => f(P), 16); window.cancelAnimationFrame = window.clearTimeout;
  window.__ERR = [];
  window.addEventListener("error", (e) => window.__ERR.push(String(e.message)));
  window.addEventListener("unhandledrejection", (e) => window.__ERR.push("promise: " + String(e.reason && e.reason.stack || e.reason)));
  window.__VC = {
    adv(ms) {
      const end = P + ms; let guard = 0;
      while (guard++ < 200000) {
        let n = null; for (const x of q) if (x.at <= end && (!n || x.at < n.at || (x.at === n.at && x.id < n.id))) n = x; if (!n) break;
        const step = Math.max(0, n.at - P); T += step; P += step;
        if (n.every) n.at = P + n.every; else q.splice(q.indexOf(n), 1);
        try { n.f(); } catch (e) { window.__ERR.push(String(e && e.stack || e)); }
      }
      T += end - P; P = end;
    }
  };
})();
