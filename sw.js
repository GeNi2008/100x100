// 100 × 100: App ohne Internet bereithalten. Große Dateien (Erkennung, Scanner) werden beim ersten Gebrauch gespeichert.
const CACHE = "100x100-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "essen.js", "koerper.js", "verlauf.js", "kamera.js", "zaehllogik.mjs",
  "manifest.json", "icon-192.png", "icon-512.png", "badge-96.png",
  "fonts/big-shoulders-display-latin-800-normal.woff2", "fonts/barlow-latin-400-normal.woff2", "fonts/barlow-latin-600-normal.woff2"];
const GROSS = /\/(mp|zx)\//;

self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "100x100-gross").map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;          // Open Food Facts, Gemini: immer live
  if (GROSS.test(u.pathname)) {                                                      // Erkennung/Scanner: einmal laden, dann aus dem Speicher
    e.respondWith(caches.open("100x100-gross").then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  e.respondWith(fetch(e.request).then(r => {                                         // App selbst: erst Netz (Updates), sonst Speicher
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
