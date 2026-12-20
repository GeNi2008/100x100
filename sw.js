// Stützpunkt (früher 100 × 100): App ohne Internet bereithalten. Große Dateien (Erkennung, Scanner) werden beim ersten Gebrauch gespeichert.
// Bei jedem Update: V hier, in index.html, app.js (APP_VERSION), kamera.js und version.json gleich setzen.
const V = "2026.12.20-1", CACHE = "100x100-" + V;
const SHELL = ["./", "index.html", ...["style.css", "app.js", "essen.js", "einkauf.js", "rezepte.js", "koerper.js", "lebensmittel.js", "verlauf.js", "raenge.js", "uebungen.js", "motivation.js", "workout.js", "ansicht.js", "planer.js", "firebase-konfig.js", "sync.mjs", "kamera.js", "zaehllogik.mjs"].map(f => `${f}?v=${V}`),
  "manifest.json", "icon-192.png", "icon-512.png", "badge-96.png",
  "fonts/big-shoulders-display-latin-800-normal.woff2", "fonts/barlow-latin-400-normal.woff2", "fonts/barlow-latin-600-normal.woff2"];
const GROSS = /\/(mp|zx)\//;

self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(x => new Request(x, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "100x100-gross" && k !== "100x100-rezepte").map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method === "GET" && u.origin === "https://www.gstatic.com" && u.pathname.startsWith("/firebasejs/")) {   // Firebase (Abgleich): feste Version, einmal laden
    e.respondWith(caches.open("100x100-gross").then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  if (e.request.method !== "GET" || u.origin !== location.origin) return;          // Open Food Facts, Gemini, Google: immer live
  if (u.pathname.endsWith(".apk")) return;                                            // Android-App direkt laden, nicht speichern
  if (GROSS.test(u.pathname)) {                                                      // Erkennung/Scanner: einmal laden, dann aus dem Speicher
    e.respondWith(caches.open("100x100-gross").then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  if (u.pathname.includes("/rezepte/")) {                                            // Rezeptsammlung: versioniert, daher aus dem Speicher
    e.respondWith(caches.open("100x100-rezepte").then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => {
      if (n.ok) { c.put(e.request, n.clone()); c.keys().then(ks => ks.filter(k => { const a = new URL(k.url); return a.pathname === u.pathname && a.search !== u.search; }).forEach(k => c.delete(k))); }
      return n; }))));
    return;
  }
  // Immer beim Server nachfragen (sonst hält der Browser alte Dateien bis zu 10 Minuten fest)
  const netz = e.request.mode === "navigate" ? fetch(u.href, { cache: "no-cache" }).then(r => r.redirected ? fetch(e.request) : r) : fetch(e.request, { cache: "no-cache" });
  e.respondWith(netz.then(r => {                                                     // App selbst: erst Netz (Updates), sonst Speicher
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
