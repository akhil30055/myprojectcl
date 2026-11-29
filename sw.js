/* Offline support. Bump VERSION whenever you want to force-refresh the saved copy. */
const VERSION = "chilav-v4";
const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
const LOCAL = ["./", "index.html", "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(LOCAL.map(u => c.add(u).catch(() => {})));
    try { await c.put(XLSX_URL, await fetch(new Request(XLSX_URL, { mode: "no-cors" }))); } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Excel library: saved copy first
  if (req.url === XLSX_URL) {
    e.respondWith(caches.match(XLSX_URL).then(r => r || fetch(req).then(n => { const cp = n.clone(); caches.open(VERSION).then(c => c.put(XLSX_URL, cp)); return n; })));
    return;
  }
  if (url.origin !== location.origin) return;
  // Own files: newest from network when online, saved copy when offline
  e.respondWith((async () => {
    try {
      const n = await fetch(req, { cache: "no-cache" });
      if (n.ok) { const cp = n.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
      return n;
    } catch (_) {
      const r = await caches.match(req, { ignoreSearch: true });
      if (r) return r;
      if (req.mode === "navigate") return (await caches.match("index.html")) || (await caches.match("./"));
      return Response.error();
    }
  })());
});
