/* Reflex offline cache. The page itself is fetched fresh whenever you are online,
   so a new version shows up right away; the saved copy is used only when offline. */
const VERSION = "reflex-7.3.1-20261211-233500";
const BUILD = "20261211-233500";
const SAMPLES = "rx-piano-samples-v1";
const CORE = ["./", "index.html", "vexflow-4.2.2.js", "tonal-5.0.0.min.js", "tone-14.8.49.js", "tonejs-midi-2.0.28.js", "ts-fsrs-5.4.2.js", "pitchy-4.1.0.js", "cormorant-garamond-500.woff2", "cormorant-garamond-600.woff2", "cormorant-garamond-500-italic.woff2", "instrument-sans-400.woff2", "instrument-sans-500.woff2", "instrument-sans-600.woff2", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("reflex-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    const isPage = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
    if (isPage) {
      event.respondWith(
        fetch(req.url, { cache: "no-store" }).then((res) => {
          if (res.ok && res.type === "basic" && !res.redirected) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put("index.html", copy));
          }
          return res;
        }).catch(() => caches.open(VERSION).then((c) => c.match("index.html")))
      );
      return;
    }
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  if (url.hostname === "tonejs.github.io") {
    event.respondWith(
      caches.open(SAMPLES).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) c.put(req, res.clone());
        return res;
      })))
    );
  }
});
