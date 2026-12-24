/* The trial copy keeps nothing offline. This worker is here so that the live page's worker leaves the copy alone. */
const BUILD = "20261224-153335";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
