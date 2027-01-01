/* Reflex offline cache. The page itself is fetched fresh whenever you are online,
   so a new version shows up right away; the saved copy is used only when offline. */
const VERSION = "reflex-10.10-20270101-122431";
const BUILD = "20270101-122431";
const CORE = ["./", "index.html", "vexflow-4.2.2.js", "tonal-5.0.0.min.js", "tonejs-midi-2.0.28.js", "ts-fsrs-5.4.2.js", "pitchy-4.1.0.js", "piano.bin", "jost-var.woff2", "reflex-score-400.woff2", "reflex-score-700.woff2", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (event) => {
  // "reload" goes past the browser's own cache, which can still hold the version before this one
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith("reflex-") || k === "rx-piano-samples-v1") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // an open page asks this file which version is the live one, so the answer always comes from the site
  if (url.origin === self.location.origin && url.pathname.endsWith("/sw.js")) return;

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
});
