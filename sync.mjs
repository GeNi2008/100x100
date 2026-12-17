/* Abgleich zwischen Geräten über das eigene Google-Konto (Firebase).
   Prinzip: Jede Änderung (aktion) wird als kleiner Eintrag gespeichert („ops“). Alle Geräte hören live mit und spielen
   Grundstand + Einträge in derselben Reihenfolge (Serverzeit) ab – dadurch haben alle immer denselben Stand,
   auch wenn ein Gerät offline war. Viele alte Einträge werden ab und zu zu einem neuen Grundstand zusammengefasst.
   Daten liegen unter nutzer/{uid}/…; die Sicherheitsregeln erlauben nur dem angemeldeten Konto den Zugriff. */
const FB = "https://www.gstatic.com/firebasejs/13.4.0/";
const ZUSAMMENFASSEN_AB = window.FIREBASE_EMULATOR?.ab || 150;          // so viele bestätigte Einträge, dann neuer Grundstand
const SPIELRAUM = window.FIREBASE_EMULATOR?.spielraum ?? 120000;        // nur Einträge zusammenfassen, die älter als 2 Minuten sind

let F = null, app, auth, db, nutzer = null, abmelder = [];
let basis = null;                                 // { daten, bis }
const ops = new Map();                            // id → { id, a, c, g, t }
let angewendet = [];                              // Reihenfolge, in der D gerade entstanden ist
let neuAufbauen = true;                           // nach neuem Grundstand: D komplett neu berechnen
const warte = [];                                 // Änderungen zwischen Anmeldung und erstem Grundstand
let status = { an: false, zustand: "aus", email: "", zuletzt: 0, fehler: "" };
let kalenderStand = null;
const geraet = (() => { let g = localStorage.getItem("lz_geraet_id"); if (!g) { g = Math.random().toString(36).slice(2, 10); localStorage.setItem("lz_geraet_id", g); } return g; })();

const fehlerText = e => /permission|PERMISSION_DENIED/i.test((e?.code || "") + (e?.message || "")) ? "Dieses Google-Konto ist für Stützpunkt nicht freigeschaltet." : (e?.code || e?.message || String(e));
function melde(z) { Object.assign(status, z); window.dispatchEvent(new CustomEvent("lz-sync", { detail: status })); }
const kopie = o => JSON.parse(JSON.stringify(o));
const vergleiche = (x, y) => (x.t ?? 9e15) - (y.t ?? 9e15) || x.c - y.c || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

// gzip + base64, damit auch große Datenmengen in ein Dokument passen (max. 1 MB)
async function packen(obj) {
  const strom = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(strom).arrayBuffer());
  let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
async function entpacken(b64) {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const strom = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(strom).text());
}

async function laden() {
  if (F) return F;
  const [a, au, fs] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js")]);
  F = { ...a, ...au, ...fs };
  app = F.initializeApp(window.FIREBASE_KONFIG);
  auth = F.getAuth(app);                                          // merkt sich die Anmeldung von selbst (IndexedDB)
  if (window.FIREBASE_EMULATOR) F.connectAuthEmulator(auth, "http://" + window.FIREBASE_EMULATOR.auth, { disableWarnings: true });
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch { db = F.getFirestore(app); }
  if (window.FIREBASE_EMULATOR) {                                  // nur für Tests auf dem eigenen Rechner
    const [h, p] = window.FIREBASE_EMULATOR.firestore.split(":"); F.connectFirestoreEmulator(db, h, +p);
  }
  return F;
}
const pfad = (...p) => [db, "nutzer", nutzer.uid, ...p];

/* ---------- Stand berechnen: Grundstand + Einträge in fester Reihenfolge */
function geordnet() {
  const bis = basis?.bis ?? -1;
  return [...ops.values()].filter(o => o.t == null || o.t > bis).sort(vergleiche);
}
function berechnen() {
  if (!basis) return;
  const liste = geordnet();
  const praefix = !neuAufbauen && angewendet.length <= liste.length && angewendet.every((id, i) => liste[i].id === id);
  if (praefix) {
    const neu = liste.slice(angewendet.length);
    if (!neu.length) return;
    const d = window.lzDaten();
    for (const o of neu) { try { window.wendeAn(d, o.a); } catch (e) { console.warn("Eintrag übersprungen", e); } }
    angewendet = liste.map(o => o.id);
    window.syncUebernehmen(d, false);
  } else {
    const d = window.ergaenzen(kopie(basis.daten));
    for (const o of liste) { try { window.wendeAn(d, o.a); } catch (e) { console.warn("Eintrag übersprungen", e); } }
    angewendet = liste.map(o => o.id); neuAufbauen = false;
    window.syncUebernehmen(d, true);
  }
}

/* ---------- eigene Änderung senden (wird von aktion() aufgerufen, nachdem D schon geändert ist) */
function senden(a) {
  if (!nutzer) return;
  if (!basis) { warte.push(kopie(a)); return; }
  if (JSON.stringify(a).length > 700000) { neuerStand(window.lzDaten()).catch(e => melde({ fehler: "Senden: " + e.message })); return; }   // riesige Änderung (Import): gleich neuer Grundstand
  const id = Date.now().toString(36) + "-" + geraet + "-" + Math.random().toString(36).slice(2, 7);
  const o = { id, a: kopie(a), c: Date.now(), g: geraet, t: null };
  ops.set(id, o);
  // D enthält die Änderung schon: nur dann als angewendet merken, wenn sie wirklich die letzte in der Reihenfolge ist
  const liste = geordnet();
  if (!neuAufbauen && liste[liste.length - 1]?.id === id && angewendet.every((x, i) => liste[i]?.id === x) && angewendet.length === liste.length - 1) angewendet.push(id);
  else berechnen();
  F.setDoc(F.doc(...pfad("ops", id)), { a: JSON.stringify(a), c: o.c, g: geraet, t: F.serverTimestamp() })
    .catch(e => melde({ zustand: "fehler", fehler: fehlerText(e) }));
  melde({ zustand: navigator.onLine ? "sendet" : "offline" });
}

/* ---------- neuer Grundstand (Sicherung geladen oder „dieses Gerät hochladen“) */
async function neuerStand(daten) {
  if (!nutzer) return;
  const z = await packen(daten);
  if (z.length > 1000000) throw new Error("zu groß");
  await F.setDoc(F.doc(...pfad("stand", "aktuell")), { z, bis: F.serverTimestamp(), geraet, zeit: Date.now(), v: 1 });
}

/* ---------- alte Einträge zusammenfassen (nur online, per Transaktion, damit zwei Geräte sich nicht stören) */
let fasstZusammen = false;
async function zusammenfassen() {
  if (fasstZusammen || !navigator.onLine || !basis) return;
  const enthalten = [...ops.values()].filter(o => o.t != null && o.t <= basis.bis - 1000);   // stecken schon im Grundstand
  if (enthalten.length >= 20) {
    fasstZusammen = true;
    try { for (let i = 0; i < enthalten.length; i += 400) { const b = F.writeBatch(db); enthalten.slice(i, i + 400).forEach(o => b.delete(F.doc(...pfad("ops", o.id)))); await b.commit(); } }
    catch (e) { console.warn("Aufräumen", e); } finally { fasstZusammen = false; }
  }
  const bestaetigt = [...ops.values()].filter(o => o.t != null && o.t > basis.bis);
  if (bestaetigt.length < ZUSAMMENFASSEN_AB) return;
  fasstZusammen = true;
  try {
    const T = Math.max(...bestaetigt.map(o => o.t)) - SPIELRAUM;
    const teil = bestaetigt.filter(o => o.t <= T).sort(vergleiche);
    if (teil.length < 50) return;
    const d = window.ergaenzen(kopie(basis.daten));
    for (const o of teil) { try { window.wendeAn(d, o.a); } catch {} }
    const z = await packen(d), alteBis = basis.bis, ref = F.doc(...pfad("stand", "aktuell"));
    const ok = await F.runTransaction(db, async tx => {
      const s = await tx.get(ref);
      if (!s.exists() || s.data().bis?.toMillis() !== alteBis) return false;
      tx.set(ref, { z, bis: F.Timestamp.fromMillis(T), geraet, zeit: Date.now(), v: 1 });
      return true;
    });
    if (!ok) return;
    for (let i = 0; i < teil.length; i += 400) {
      const b = F.writeBatch(db);
      teil.slice(i, i + 400).forEach(o => b.delete(F.doc(...pfad("ops", o.id))));
      await b.commit();
    }
  } catch (e) { console.warn("Zusammenfassen", e); } finally { fasstZusammen = false; }
}

/* ---------- Verbindung nach der Anmeldung */
// Wie viel steckt in einem Datenstand? (für „leer?“ und für die Frage, welche Daten gelten sollen)
function umfang(d) {
  const saetze = Object.values(d.tage || {}).flatMap(t => t.saetze || []);
  return { tage: Object.values(d.tage || {}).filter(t => (t.saetze || []).length).length, saetze: saetze.length, liegestuetze: saetze.reduce((a, x) => a + (+x.n || 0), 0),
    essen: Object.values(d.essen || {}).reduce((a, l) => a + (l || []).length, 0), koerper: Object.keys(d.koerper || {}).length + (d.tests || []).length,
    planer: (d.todos || []).length + (d.termine || []).length };
}
const istLeer = d => { const u = umfang(d); return !u.saetze && !u.essen && !u.koerper && !u.planer; };
async function kontoStand(s) {                                 // Grundstand + alle Einträge = was gerade im Konto steht
  const d = window.ergaenzen(await entpacken(s.data().z)), bis = s.data().bis?.toMillis?.() ?? 0;
  const q = await F.getDocs(F.collection(...pfad("ops")));
  const liste = q.docs.map(x => ({ id: x.id, ...x.data() })).map(x => ({ id: x.id, a: JSON.parse(x.a), c: x.c || 0, t: x.t?.toMillis?.() ?? null }))
    .filter(o => o.t == null || o.t > bis).sort(vergleiche);
  for (const o of liste) { try { window.wendeAn(d, o.a); } catch {} }
  return d;
}
async function verbinden() {
  abmelder.forEach(f => f()); abmelder = []; ops.clear(); angewendet = []; basis = null; neuAufbauen = true;
  melde({ an: true, zustand: "verbindet", email: nutzer.email || "" });
  const ref = F.doc(...pfad("stand", "aktuell"));
  let s;
  try { s = await F.getDoc(ref); } catch (e) { s = await F.getDocFromCache(ref).catch(() => null); }
  const vorher = localStorage.getItem("lz_sync_uid");
  if (!s || !s.exists()) {
    await neuerStand(window.lzDaten());                                   // erstes Gerät: eigene Daten hochladen
  } else if (vorher !== nutzer.uid && !istLeer(window.lzDaten())) {
    const konto = await kontoStand(s);
    if (istLeer(konto)) await neuerStand(window.lzDaten());     // im Konto ist noch nichts Echtes: Daten von hier nehmen, ohne zu fragen
    else {
      const wahl = await window.syncFrage(umfang(konto), umfang(window.lzDaten()));   // „server“ oder „hochladen“
      if (wahl === "hochladen") await neuerStand(window.lzDaten());
      else if (wahl !== "server") { await abmelden(); return; }
    }
  }
  localStorage.setItem("lz_sync_uid", nutzer.uid);
  // Grundstand live
  abmelder.push(F.onSnapshot(ref, async snap => {
    if (!snap.exists()) return;
    const d = snap.data({ serverTimestamps: "estimate" });
    const bis = d.bis?.toMillis?.() ?? Date.now();
    if (basis && basis.bis === bis && basis.zeit === d.zeit) return;
    basis = { daten: await entpacken(d.z), bis, zeit: d.zeit };
    angewendet = []; neuAufbauen = true;
    berechnen();
    while (warte.length) senden(warte.shift());
    melde({ zustand: "live", zuletzt: Date.now() });
  }, e => melde({ zustand: "fehler", fehler: fehlerText(e) })));
  // Einträge live
  abmelder.push(F.onSnapshot(F.collection(...pfad("ops")), { includeMetadataChanges: true }, snap => {
    for (const ch of snap.docChanges()) {
      if (ch.type === "removed") { ops.delete(ch.doc.id); continue; }
      const x = ch.doc.data({ serverTimestamps: "none" });
      let a; try { a = JSON.parse(x.a); } catch { continue; }
      ops.set(ch.doc.id, { id: ch.doc.id, a, c: x.c || 0, g: x.g || "", t: x.t?.toMillis?.() ?? null });
    }
    berechnen();
    const wartet = snap.metadata.hasPendingWrites;
    melde({ zustand: !navigator.onLine ? "offline" : wartet ? "sendet" : "live", zuletzt: wartet ? status.zuletzt : Date.now() });
    setTimeout(zusammenfassen, 5000);
  }, e => melde({ zustand: "fehler", fehler: fehlerText(e) })));
  if (kalenderNachAnmeldung) { kalenderNachAnmeldung = false; kalenderHolen().then(st => window.kalenderGeholt?.(st), e => window.kalenderGeholt?.(null, e)); }
  // Google-Termine (werden von einem Gerät geholt und hier für alle gespeichert)
  abmelder.push(F.onSnapshot(F.doc(...pfad("kalender", "google")), snap => {
    kalenderStand = snap.exists() ? snap.data() : null;
    window.dispatchEvent(new CustomEvent("lz-kalender", { detail: kalenderStand }));
  }, () => {}));
}

/* ---------- Anmelden / Abmelden */
/* Eigene Google-Weiterleitung: Manche Browser (z. B. der in der Claude-App) öffnen keine Anmelde-Fenster, und Firebases
   eigene Weiterleitung scheitert, weil Browser den Speicher fremder Seiten trennen. Darum direkt zu Google und mit dem
   Zugriffs-Token (#access_token=…) zurück auf diese Seite; index.html hebt die Antwort auf, bevor die App die Adresse liest. */
const AUSGESPERRT = ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported", "auth/internal-error"];
function googleUmleitung(scope, extra = {}) {
  if (!window.GOOGLE_CLIENT_ID) throw new Error("kein Google-Client");
  const st = Math.random().toString(36).slice(2) + Date.now().toString(36);
  sessionStorage.setItem("lz_oauth_state", st); localStorage.setItem("lz_sync_umleitung", "1");
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  const werte = { client_id: window.GOOGLE_CLIENT_ID, redirect_uri: new URL("./", location.href).href, response_type: "token", scope, include_granted_scopes: "true", state: st, ...extra };
  for (const [k, v] of Object.entries(werte)) u.searchParams.set(k, v);
  location.assign(u.href);
  return new Promise(() => {});                                   // Seite wird verlassen
}
let kalenderNachAnmeldung = false;
async function umleitungAuswerten() {
  const antwort = sessionStorage.getItem("lz_oauth"); if (!antwort) return;
  sessionStorage.removeItem("lz_oauth");
  const p = new URLSearchParams(antwort), st = sessionStorage.getItem("lz_oauth_state");
  sessionStorage.removeItem("lz_oauth_state");
  if (!st || p.get("state") !== st) return melde({ zustand: "fehler", fehler: "Anmeldung nicht erkannt – bitte nochmal" });
  if (p.get("error")) return melde({ zustand: p.get("error") === "access_denied" ? "aus" : "fehler", fehler: p.get("error") === "access_denied" ? "" : "Google: " + p.get("error") });
  const token = p.get("access_token");
  if ((p.get("scope") || "").includes("calendar")) {
    sessionStorage.setItem("lz_gtoken", token); sessionStorage.setItem("lz_gtoken_bis", String(Date.now() + (+p.get("expires_in") || 3600) * 1000 - 120000));
    kalenderNachAnmeldung = true;
  }
  if (!auth.currentUser) await F.signInWithCredential(auth, F.GoogleAuthProvider.credential(null, token));
}
let beobachtet = null;
function beobachten() {                                          // Firebase laden und auf An-/Abmeldung hören (nur einmal)
  return beobachtet ||= (async () => {
    await laden();
    F.onAuthStateChanged(auth, async u => {
      nutzer = u;
      if (u) { try { await verbinden(); } catch (e) { melde({ zustand: "fehler", fehler: fehlerText(e) }); } }
      else { abmelder.forEach(f => f()); abmelder = []; basis = null; melde({ an: false, zustand: "abgemeldet", email: "" }); }
    });
    try { await umleitungAuswerten(); } catch (e) { melde({ zustand: "fehler", fehler: fehlerText(e) }); }
  })();
}
async function start() {
  if (!window.FIREBASE_KONFIG) { melde({ zustand: "nicht eingerichtet" }); return; }
  // Firebase (gut 1 MB) nur laden, wenn dieses Gerät angemeldet ist oder gerade von der Google-Anmeldung zurückkommt
  if (!localStorage.getItem("lz_sync_uid") && !localStorage.getItem("lz_sync_umleitung") && !sessionStorage.getItem("lz_oauth")) { melde({ zustand: "aus" }); return; }
  localStorage.removeItem("lz_sync_umleitung");
  await beobachten();
}
function anbieter(kalender) {
  const p = new F.GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  if (kalender) p.addScope("https://www.googleapis.com/auth/calendar.readonly");
  return p;
}
async function anmelden() {
  await beobachten();
  try { await F.signInWithPopup(auth, anbieter(false)); }
  catch (e) {
    if (AUSGESPERRT.includes(e.code)) return googleUmleitung("openid email profile", { prompt: "select_account" });
    if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") throw e;
  }
}
async function abmelden() {
  abmelder.forEach(f => f()); abmelder = [];
  localStorage.removeItem("lz_sync_uid");
  if (auth) await F.signOut(auth);
}

/* ---------- Google Kalender: Termine lesen (nur lesen) und für alle Geräte speichern */
async function kalenderHolen() {
  if (!nutzer) throw new Error("nicht angemeldet");
  let token = sessionStorage.getItem("lz_gtoken"), ablauf = +sessionStorage.getItem("lz_gtoken_bis") || 0;
  if (!token || ablauf < Date.now() + 60000) {
    let r;
    try { r = await F.reauthenticateWithPopup(nutzer, anbieter(true)); }
    catch (e) { if (AUSGESPERRT.includes(e.code)) return googleUmleitung("https://www.googleapis.com/auth/calendar.readonly", { login_hint: nutzer.email || "" }); throw e; }
    token = F.GoogleAuthProvider.credentialFromResult(r)?.accessToken;
    if (!token) throw new Error("kein Zugriff");
    sessionStorage.setItem("lz_gtoken", token); sessionStorage.setItem("lz_gtoken_bis", String(Date.now() + 50 * 60000));
  }
  const holen = async url => { const a = await fetch(url, { headers: { Authorization: "Bearer " + token } });
    if (a.status === 401) { sessionStorage.removeItem("lz_gtoken"); throw new Error("abgelaufen"); }
    if (!a.ok) { const t = await a.text(); throw new Error(a.status + " " + (t.match(/"message":\s*"([^"]+)/)?.[1] || "")); } return a.json(); };
  const liste = await holen("https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=50");
  const von = new Date(); von.setDate(von.getDate() - 14); von.setHours(0, 0, 0, 0);
  const bis = new Date(); bis.setDate(bis.getDate() + 56);
  const termine = [];
  for (const k of (liste.items || []).filter(k => k.selected !== false && !k.hidden)) {
    const u = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(k.id)}/events?singleEvents=true&orderBy=startTime&maxResults=400&timeMin=${von.toISOString()}&timeMax=${bis.toISOString()}`;
    try {
      const e = await holen(u);
      for (const x of e.items || []) {
        if (x.status === "cancelled") continue;
        termine.push({ id: x.id, kal: k.primary ? "Mein Kalender" : (k.summaryOverride || k.summary || ""), farbe: k.backgroundColor || "#4285f4", titel: x.summary || "(ohne Titel)",
          start: x.start?.dateTime || x.start?.date, ende: x.end?.dateTime || x.end?.date, ganz: !x.start?.dateTime, ort: x.location || "", link: x.htmlLink || "" });
      }
    } catch (e) { console.warn("Kalender", k.summary, e); }
  }
  const stand = { zeit: Date.now(), von: von.toISOString(), bis: bis.toISOString(), kalender: (liste.items || []).length, termine };
  await F.setDoc(F.doc(...pfad("kalender", "google")), stand);
  return stand;
}

const testAnmelden = window.FIREBASE_EMULATOR ? async (email) => { await beobachten(); return F.signInWithCredential(auth, F.GoogleAuthProvider.credential(JSON.stringify({ sub: "test-" + email, email, email_verified: true }))); } : undefined;
window.LZSync = { vorladen: () => window.FIREBASE_KONFIG && beobachten().catch(() => {}), testAnmelden, zusammenfassen: () => zusammenfassen(), ops: () => ops.size, start, anmelden, abmelden, senden, neuerStand, kalenderHolen, status: () => status, kalender: () => kalenderStand, aktiv: () => !!nutzer };
start().catch(e => melde({ zustand: "fehler", fehler: e.message }));
