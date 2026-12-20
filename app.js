"use strict";
/* Stützpunkt (früher „100 × 100“) – Grundgerüst: Daten, Liegestütze, Zählen, Timer, Einstellungen, Sicherung.
   Alles bleibt im Speicher dieses Handys (localStorage). */

/* ================= Hilfen ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const pad = n => String(n).padStart(2, "0");
const isoLokal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const heuteIso = () => isoLokal(new Date());
const TAG_MS = 86400000;
const zuMs = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const ausMs = ms => new Date(ms).toISOString().slice(0, 10);
const plusTage = (iso, n) => ausMs(zuMs(iso) + n * TAG_MS);
const tageZwischen = (a, b) => Math.round((zuMs(b) - zuMs(a)) / TAG_MS);
const tausender = n => Math.round(n).toLocaleString("de-DE");
const zahlDe = (n, st = 1) => Number(n).toLocaleString("de-DE", { maximumFractionDigits: st });
const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MON = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const datumDe = iso => { const d = new Date(zuMs(iso)); return `${WT[d.getUTCDay()]}, ${d.getUTCDate()}. ${MON[d.getUTCMonth()]}`; };
const datumLang = iso => { const d = new Date(zuMs(iso)); return `${d.getUTCDate()}. ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const jetztZeit = () => { const j = new Date(); return `${heuteIso()}T${pad(j.getHours())}:${pad(j.getMinutes())}:${pad(j.getSeconds())}`; };
const neueId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const zahl = (v, min = 0, max = 1e6) => { const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0; };
function laden(k, std) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : std; } catch { return std; } }
function merken(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
const RENDER = [];
const APP_VERSION = "2026.12.20-3";
let REV = 0; const MEMO = new Map();                    // Zwischenspeicher für Auswertungen, gilt bis zur nächsten Änderung
function gemerkt(name, fn) {
  return (d, ...rest) => {
    if (d !== D) return fn(d, ...rest);
    const k = `${name}|${REV}|${heuteIso()}|${rest.join("|")}`;
    if (!MEMO.has(k)) { if (MEMO.size > 300) MEMO.clear(); MEMO.set(k, fn(d, ...rest)); }
    return MEMO.get(k);
  };
}
function breite(svg, h) { const w = Math.max(240, Math.round(svg.clientWidth || svg.parentElement?.clientWidth || 520)); svg.setAttribute("viewBox", `0 0 ${w} ${h}`); return w; }                                    // Zeichenfunktionen der einzelnen Bereiche

/* ================= Daten ================= */
const ARTEN = [["normal", "Normal"], ["eng", "Eng"], ["weit", "Weit"], ["erhoeht", "Füße erhöht"],
  ["langsam", "Langsam"], ["handrelease", "Hand-Release"], ["knie", "Auf Knien"]];
const ARTNAME = Object.fromEntries(ARTEN);
const SATZ_FELDER = ["art", "plan", "quelle", "sauber", "tempo"];
const VARIANTEN = {
  1: ["Langsam", "3 Sekunden runter, zügig hoch. Macht jeden Liegestütz schwerer."],
  2: ["Normal", "Saubere Technik, Ellbogen schräg nach hinten."],
  3: ["Eng", "Hände nah zusammen unter der Brust, mehr Trizeps."],
  4: ["Füße erhöht", "Füße auf Stuhl oder Bett, mehr obere Brust und Schultern."],
  5: ["Normal", "An Trainingstagen die 100 lieber früh am Tag schaffen."],
  6: ["Hand-Release", "Unten kurz die Hände abheben, dann hoch. Ehrlicher geht kein Liegestütz."],
  0: ["Locker", "Über den Tag verteilen, kleine Sätze."],
};
// Name und XP einer Übung: feste Übungen (EXTRA) oder aus dem Übungsplan (uebungen.js)
const uebungInfo = typ => EXTRA[typ] || (typeof KATALOG_UEBUNGEN !== "undefined" ? KATALOG_UEBUNGEN[typ] : null) || null;
const EXTRA = {
  kniebeuge: { name: "Kniebeugen", einheit: "", kamera: true, xp: 0.5 },
  situp: { name: "Sit-ups", einheit: "", kamera: true, xp: 0.5 },
  plank: { name: "Plank", einheit: "s", kamera: false, xp: 0.1 },
  klimmzug: { name: "Klimmzüge", einheit: "", kamera: false, xp: 1.5, satz: true },
  rudern: { name: "Rudern (Tisch)", einheit: "", kamera: false, xp: 0.7, satz: true },
};
const KATALOG = [
  ["tage", 1, "Tag 1", "Der erste Tag ist geschafft. Der schwerste Schritt."],
  ["tage", 7, "Erste Woche", "7 Tage. Ab jetzt wird es Routine."],
  ["tage", 14, "Zwei Wochen", "14 Tage am Ball."],
  ["tage", 21, "21 Tage", "Die berühmten 21 Tage – aber dranbleiben, die Forschung sagt eher 66."],
  ["tage", 30, "Ein Monat", "30 Tage. Die meisten hören hier auf. Du nicht."],
  ["tage", 50, "Halbzeit", "50 von 100. Ab jetzt geht es bergab."],
  ["tage", 66, "Gewohnheit", "66 Tage: so lange dauert es im Schnitt, bis etwas automatisch läuft."],
  ["tage", 75, "Dreiviertel", "Noch 25 Tage."],
  ["tage", 90, "Endspurt", "Die letzten 10 Tage."],
  ["tage", 100, "100 Tage", "Challenge geschafft. 100 Tage, 100 Liegestütze."],
  ["gesamt", 1000, "1.000", "Die ersten tausend Liegestütze."],
  ["gesamt", 2500, "2.500", "Ein Viertel der 10.000."],
  ["gesamt", 5000, "5.000", "Die Hälfte von 10.000."],
  ["gesamt", 7500, "7.500", "Dreiviertel."],
  ["gesamt", 10000, "10.000", "Zehntausend Liegestütze."],
  ["serie", 7, "Serie 7", "Eine Woche ohne Lücke."],
  ["serie", 30, "Serie 30", "Ein Monat ohne Lücke."],
  ["serie", 66, "Serie 66", "66 Tage ohne Lücke."],
  ["serie", 100, "Serie 100", "100 Tage am Stück. Perfekt."],
  ["satz", 30, "30 am Stück", "30 Liegestütze in einem Satz."],
  ["satz", 40, "40 am Stück", "40 Liegestütze in einem Satz."],
  ["satz", 50, "50 am Stück", "50 Liegestütze in einem Satz."],
  ["satz", 75, "75 am Stück", "75 Liegestütze in einem Satz."],
  ["satz", 100, "100 am Stück", "Alle 100 in einem einzigen Satz."],
].map(([art, schwelle, titel, text]) => ({ art, schwelle, titel, text }));

function leereDaten() {
  return {
    version: 2,
    einstellungen: {
      start: heuteIso(), ziel: 100, tage: 100, grund: "",
      plaene: [{ wenn: "Aufstehen", n: 20, ab: "" }, { wenn: "Mittagspause", n: 20, ab: "11:00" }, { wenn: "Feierabend", n: 30, ab: "16:00" }, { wenn: "Vor dem Schlafen", n: 30, ab: "21:00" }],
      kcalZiel: 0, eiweissZiel: 0, khZiel: 0, fettZiel: 0, makroAuto: true, fettAnteil: 30, trinkZiel: 2000, schritteZiel: 0, rechner: {}, uebungsplan: [],
    },
    tage: {}, uebungen: {}, tests: [], essen: {}, gerichte: [], koerper: {}, schlaf: {}, schritte: {}, workouts: [], einkauf: [], termine: [], todos: [], kopf: "",
    meta: { erstellt: new Date().toISOString(), letzteSicherung: null },
  };
}
/* Tagesziele: kcal, Eiweiß, Kohlenhydrate, Fett. Automatisch: Fett als Anteil der kcal (DGE-Richtwert 30 %),
   Kohlenhydrate = was übrig bleibt (so machen es MacroFactor und Cronometer mit „Ratios“). */
function zieleJetzt(e = D.einstellungen) {
  const kcal = e.kcalZiel || 0, eiweiss = e.eiweissZiel || 0;
  if (e.makroAuto !== false && kcal) {
    const fett = Math.round(kcal * (e.fettAnteil || 30) / 100 / 9);
    return { kcal, eiweiss, fett, kh: Math.max(0, Math.round((kcal - eiweiss * 4 - fett * 9) / 4)) };
  }
  return { kcal, eiweiss, kh: e.khZiel || 0, fett: e.fettZiel || 0 };
}
function ergaenzen(d) {                               // ältere Stände auf den neuesten Aufbau bringen
  const leer = leereDaten();
  for (const k of Object.keys(leer)) if (d[k] == null) d[k] = leer[k];
  for (const k of Object.keys(leer.einstellungen)) if (d.einstellungen[k] == null) d.einstellungen[k] = leer.einstellungen[k];
  d.version = 2;
  return d;
}
const HATTE_DATEN = localStorage.getItem("lz_daten") != null;
let D = ergaenzen(laden("lz_daten", null) || leereDaten());
const GERAET_STANDARD = { ansage: "10", vibration: true, strenge: "normal", tempo: "normal", toene: "normal", autoPause: 0, autoSpeichern: 6,
  kameraStart: "user", wach: true, akzent: "gelb", schrift: "normal", startseite: "start", kachelnAus: [], tabEssen: true, tabKoerper: true, rangZeigen: true,
  thema: "glut", animationen: true, feiern: true, spiel: true, pausenTon: "piep", ansageLaut: "normal", schnellSatz: "5-10-20", pausenSatz: "normal",
  striche: true, vergleichZeigen: true, hinweisZeigen: true, wochenstreifen: true, wasser: "250-500", rezeptIdee: true, googleKalender: true };
let geraet = Object.assign({}, GERAET_STANDARD, laden("lz_geraet", {}));
if (!geraet.glutGesetzt) { geraet.glutGesetzt = true; if (laden("lz_geraet", null)) { if (geraet.thema === "tafel") geraet.thema = "glut"; if (geraet.akzent === "gelb") geraet.akzent = "orange"; } else geraet.akzent = "orange"; merken("lz_geraet", geraet); }   // Look wie im Planer-Video
if (!geraet.mitStart) { if (geraet.startseite === "heute") geraet.startseite = "start"; geraet.mitStart = true; merken("lz_geraet", geraet); }   // neue Startseite einmalig als Start setzen
/* Darstellung anwenden: Farbe, Schriftgröße, ausgeblendete Bereiche */
const AKZENTE = { gelb: ["#f0c33c", "#2a2205"], gruen: ["#7fd18b", "#0f2613"], blau: ["#72b8f0", "#0b1d2c"], orange: ["#f29a4a", "#2b1505"], pink: ["#f291bd", "#2b0b1a"] };
const AKZENTE_GLUT = { gelb: ["#ffc53d", "#1d1402"], gruen: ["#5fe08a", "#04150a"], blau: ["#5cb8ff", "#03111d"], orange: ["#ff7a2e", "#1c0a02"], pink: ["#ff6fae", "#1d0510"] };
const AKZENTE_HELL = { gelb: ["#d99b00", "#1f1500"], gruen: ["#2e9a4e", "#ffffff"], blau: ["#2b7bd0", "#ffffff"], orange: ["#e0711a", "#ffffff"], pink: ["#d23f7c", "#ffffff"] };
const PAUSEN_SAETZE = { kurz: [30, 45, 60, 90], normal: [60, 90, 120, 180], lang: [120, 180, 240, 300] };
const hellModus = matchMedia("(prefers-color-scheme: light)");
hellModus.addEventListener?.("change", () => { if (geraet.thema === "system") darstellungAnwenden(); });
function darstellungAnwenden() {
  const w = document.documentElement, b = document.body;
  const thema = geraet.thema === "system" ? (hellModus.matches ? "hell" : "glut") : (geraet.thema || "glut");
  w.dataset.thema = thema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", { hell: "#f3f0e7", schwarz: "#000000", glut: "#0c0a09" }[thema] || "#1f2e2b");
  const [f, t] = (thema === "hell" ? AKZENTE_HELL : thema === "glut" ? AKZENTE_GLUT : AKZENTE)[geraet.akzent] || AKZENTE.gelb;
  w.classList.toggle("ruhig", geraet.animationen === false);
  b.classList.toggle("schlicht", geraet.spiel === false);
  b.classList.toggle("ohne-striche", geraet.striche === false);
  b.classList.toggle("ohne-vergleich", geraet.vergleichZeigen === false);
  b.classList.toggle("ohne-hinweis", geraet.hinweisZeigen === false);
  b.classList.toggle("ohne-woche", geraet.wochenstreifen === false);
  const sn = String(geraet.schnellSatz || "5-10-20").split("-");
  $$(".schnell [data-plus]").forEach((x, i) => { if (sn[i]) { x.dataset.plus = sn[i]; x.textContent = "+" + sn[i]; } });
  const ps = PAUSEN_SAETZE[geraet.pausenSatz] || PAUSEN_SAETZE.normal;
  $$("#pausen [data-pause]").forEach((x, i) => { x.dataset.pause = ps[i]; x.textContent = `${Math.floor(ps[i] / 60)}:${String(ps[i] % 60).padStart(2, "0")}`; });
  const wa = String(geraet.wasser || "250-500").split("-");
  $$("[data-wasser]").forEach((x, i) => { if (wa[i]) { x.dataset.wasser = wa[i]; x.innerHTML = `<b>+${wa[i]}</b>ml Wasser`; } });
  w.style.setProperty("--band", f); w.style.setProperty("--band-text", t);
  w.style.zoom = { normal: "", gross: "1.12", sehrgross: "1.25" }[geraet.schrift] || "";
  const zeigen = { essen: geraet.tabEssen !== false, koerper: geraet.tabKoerper !== false };
  for (const [k, an] of Object.entries(zeigen)) { const b = document.querySelector(`nav button[data-tab="${k}"]`); if (b) b.hidden = !an; }
  if (document.body.dataset.tab && zeigen[document.body.dataset.tab] === false) tab("heute");
}
let speicherVoll = false;

function speichern() {
  if (!merken("lz_daten", D)) { speicherVoll = true; toast("Speichern ging nicht – Handyspeicher voll?"); }
  if (navigator.storage?.persist && !laden("lz_persist", false)) navigator.storage.persist().then(ok => merken("lz_persist", ok)).catch(() => {});
}

/* Alle Änderungen laufen über aktion(): anwenden, speichern, neu zeichnen. */
function wendeAn(d, a) {
  const tag = (feld, datum) => (d[feld][datum] = d[feld][datum] || (feld === "tage" ? {} : []));
  switch (a.typ) {
    case "satz": {
      const t = tag("tage", a.datum); t.saetze = t.saetze || [];
      const s = { id: a.id, n: a.n, zeit: a.zeit };
      for (const f of SATZ_FELDER) if (a[f] != null && a[f] !== "") s[f] = a[f];
      t.saetze.push(s); t.saetze.sort((x, y) => (x.zeit || "").localeCompare(y.zeit || ""));
      break;
    }
    case "satzAendern": for (const t of Object.values(d.tage)) { const x = (t.saetze || []).find(y => y.id === a.id); if (x) { x.n = a.n; break; } } break;
    case "uebung": { const u = { id: a.id, typ: a.uebung, n: a.n, zeit: a.zeit, quelle: a.quelle || "" }; if (a.kg) u.kg = a.kg; tag("uebungen", a.datum).push(u); break; }
    case "test": d.tests.push({ id: a.id, datum: a.datum, n: a.n }); d.tests.sort((x, y) => x.datum.localeCompare(y.datum)); break;
    case "essen": tag("essen", a.datum).push(a.eintrag); tag("essen", a.datum).sort((x, y) => (x.zeit || "").localeCompare(y.zeit || "")); break;
    case "essenAendern": for (const l of Object.values(d.essen)) { const x = l.find(e => e.id === a.id); if (x) { Object.assign(x, a.werte); break; } } break;
    case "gericht": d.gerichte = d.gerichte.filter(g => g.id !== a.gericht.id); d.gerichte.push(a.gericht); break;
    case "einkauf": d.einkauf = a.liste; break;
    // Planer: Termine, To-dos, „Kopf frei“ – ganze Einträge ersetzen, damit der Abgleich zwischen Geräten einfach bleibt
    case "termin": d.termine = d.termine.filter(x => x.id !== a.termin.id); d.termine.push(a.termin); break;
    case "terminWeg": d.termine = d.termine.filter(x => x.id !== a.id); break;
    case "todo": { const i = d.todos.findIndex(x => x.id === a.todo.id); if (i >= 0) d.todos[i] = a.todo; else d.todos.push(a.todo); break; }
    case "todoWeg": d.todos = d.todos.filter(x => x.id !== a.id); break;
    case "kopf": d.kopf = a.text; break;
    case "loeschen": loescheAusDaten(d, a.id); break;
    case "pause": {
      const t = tag("tage", a.datum); t.saetze = t.saetze || [];
      if (a.wert) t.pause = true; else { delete t.pause; if (!t.saetze.length) delete d.tage[a.datum]; }
      break;
    }
    case "einstellungen": Object.assign(d.einstellungen, a.werte); break;
    case "workout": d.workouts.push(a.workout); d.workouts.sort((x, y) => (x.zeit || "").localeCompare(y.zeit || "")); break;
    case "mehrere": for (const x of a.liste) wendeAn(d, x); break;
    case "koerper": case "schlaf": {
      const alt = d[a.typ][a.datum] || {}, neu = Object.assign({}, alt, a.werte);
      for (const [k, v] of Object.entries(neu)) if (v === null || v === "") delete neu[k];
      if (Object.keys(neu).length) d[a.typ][a.datum] = neu; else delete d[a.typ][a.datum];
      break;
    }
    case "schritte": if (a.n > 0) { d.schritte[a.datum] = a.n; (d.schrittQuelle = d.schrittQuelle || {})[a.datum] = "hand"; } else delete d.schritte[a.datum]; break;
    case "import": {                                  // Samsung Health / Health Connect: eigene Einträge von Hand bleiben
      const q = a.quelle || "samsung";
      for (const [datum, h] of Object.entries(a.schlaf || {})) {
        const alt = d.schlaf[datum] || {};
        if (!alt.stunden || alt.quelle !== "hand") d.schlaf[datum] = Object.assign({}, alt, { stunden: h, quelle: q });
      }
      for (const [datum, n] of Object.entries(a.schritte || {})) if (!d.schritte[datum] || (d.schrittQuelle || {})[datum] !== "hand") {
        d.schritte[datum] = n; (d.schrittQuelle = d.schrittQuelle || {})[datum] = q;
      }
      break;
    }
  }
}
function loescheAusDaten(d, id) {                     // gibt [bereich, datum, objekt] zurück
  for (const [datum, t] of Object.entries(d.tage)) {
    const i = (t.saetze || []).findIndex(s => s.id === id);
    if (i >= 0) { const [o] = t.saetze.splice(i, 1); if (!t.saetze.length && !t.pause) delete d.tage[datum]; return ["satz", datum, o]; }
  }
  for (const bereich of ["uebungen", "essen"]) for (const [datum, liste] of Object.entries(d[bereich])) {
    const i = liste.findIndex(s => s.id === id);
    if (i >= 0) { const [o] = liste.splice(i, 1); if (!liste.length) delete d[bereich][datum]; return [bereich, datum, o]; }
  }
  let i = d.tests.findIndex(t => t.id === id); if (i >= 0) return ["test", null, d.tests.splice(i, 1)[0]];
  i = d.gerichte.findIndex(g => g.id === id); if (i >= 0) return ["gericht", null, d.gerichte.splice(i, 1)[0]];
  i = d.workouts.findIndex(w => w.id === id); if (i >= 0) return ["workout", null, d.workouts.splice(i, 1)[0]];
  return null;
}
function schnappschuss() {
  return { a: auswertung(D), xp: xpAuswertung(D), q: typeof questsJetzt === "function" ? questsJetzt().filter(q => q.fertig).map(q => q.id) : [],
    b: typeof abzeichen === "function" ? Object.keys(abzeichen(D)) : [] };
}
function aktion(a) {
  const vorher = schnappschuss();
  wendeAn(D, a); REV++;
  speichern();
  if (window.LZSync?.aktiv()) window.LZSync.senden(a);           // an die anderen Geräte (Google-Konto)
  zeichne(vorher);
}
/* Abgleich (sync.mjs) braucht Zugriff auf die Daten */
window.lzDaten = () => D;
window.syncUebernehmen = (d, neu) => {                 // Stand von anderen Geräten übernehmen (ohne Feier-Effekte)
  D = d; REV++; speichern(); if (neu) gezeichnet = -1;
  zeichne();
};
window.syncFrage = (konto, hier) => new Promise(fertig => {
  const d = $("#d-syncfrage");
  const zeile = u => `${tausender(u.liegestuetze)} Liegestütze an ${u.tage} Tagen · ${u.essen} Essens-Einträge · ${u.planer} Termine/To-dos`;
  const mehrHier = hier.liegestuetze + hier.essen * 10 > konto.liegestuetze + konto.essen * 10;
  $("#sf-vergleich").innerHTML = `<li${mehrHier ? "" : ' class="mehr"'}><b>Im Konto:</b> ${zeile(konto)}${mehrHier ? "" : " <i>– mehr</i>"}</li><li${mehrHier ? ' class="mehr"' : ""}><b>Auf diesem Gerät:</b> ${zeile(hier)}${mehrHier ? " <i>– mehr</i>" : ""}</li>`;
  $("#sf-server").classList.toggle("haupt", !mehrHier); $("#sf-hochladen").classList.toggle("haupt", mehrHier);
  $("#sf-hochladen").onclick = () => { if (confirm("Wirklich die Daten im Konto durch die von diesem Gerät ersetzen? Die anderen Geräte bekommen dann auch diese Daten.")) { d.close(); fertig("hochladen"); } };
  $("#sf-server").onclick = () => { if (mehrHier && !confirm("Auf diesem Gerät ist mehr gespeichert. Trotzdem die Daten aus dem Konto nehmen? (Die Daten von hier werden als Sicherung gemerkt.)")) return; merken("lz_daten_vor_abgleich", D); d.close(); fertig("server"); };
  $("#sf-abbruch").onclick = () => { d.close(); fertig("abbruch"); };
  oeffne("#d-syncfrage");
});
function loeschenMitRueckgaengig(id, text) {
  const kopie = JSON.parse(JSON.stringify(D));
  const gefunden = loescheAusDaten(kopie, id);
  if (!gefunden) return;
  aktion({ typ: "loeschen", id });
  const [bereich, datum, o] = gefunden;
  toast(text || "Gelöscht", () => {
    if (bereich === "satz") aktion(Object.assign({ typ: "satz", datum }, o));
    else if (bereich === "uebungen") aktion({ typ: "uebung", datum, id: o.id, uebung: o.typ, n: o.n, zeit: o.zeit, quelle: o.quelle, kg: o.kg });
    else if (bereich === "essen") aktion({ typ: "essen", datum, eintrag: o });
    else if (bereich === "test") aktion(Object.assign({ typ: "test" }, o));
    else if (bereich === "gericht") aktion({ typ: "gericht", gericht: o });
    else if (bereich === "workout") aktion({ typ: "workout", workout: o });
  });
}

/* ================= Auswertung Liegestütze ================= */
// Joker (wie der „Streak Freeze“ bei Duolingo): alle 7 geschafften Tage am Stück gibt es einen, höchstens 2 auf Vorrat.
// Fehlt ein Tag, rettet ein Joker automatisch die Serie. Für die 100 Tage zählt der Tag trotzdem nicht.
const JOKER_ALLE = 7, JOKER_MAX = 2;
// Gewohnheitsstärke wie bei Loop Habit Tracker: exponentielle Glättung, Halbwertszeit 13 Tage
const GEWOHNHEIT_M = 0.5 ** (1 / 13);
const auswertung = gemerkt("a", auswertungRoh);
function auswertungRoh(d, heute = heuteIso()) {
  const e = d.einstellungen, ziel = e.ziel, dauer = e.tage, start = e.start;
  const info = iso => { const t = d.tage[iso] || {}, s = t.saetze || [];
    const summe = s.reduce((x, y) => x + y.n, 0);
    return { datum: iso, summe, saetze: s, bester: s.reduce((x, y) => Math.max(x, y.n), 0), pause: !!t.pause, geschafft: summe >= ziel }; };
  const liste = []; let lauf = 0, besteSerie = 0, joker = 0, jokerGenutzt = 0, gew = 0;
  for (let i = start; i <= heute; i = plusTage(i, 1)) {
    const x = info(i); x.nr = tageZwischen(start, i) + 1;
    if (x.geschafft) {
      lauf++; besteSerie = Math.max(besteSerie, lauf);
      if (lauf % JOKER_ALLE === 0 && joker < JOKER_MAX) { joker++; x.jokerNeu = true; }
    } else if (x.pause || i === heute) { /* zählt nicht gegen die Serie */ }
    else if (joker > 0) { joker--; jokerGenutzt++; x.joker = true; }
    else { x.abbruch = lauf > 0; lauf = 0; }
    if (!(x.pause || (i === heute && !x.geschafft))) gew = gew * GEWOHNHEIT_M + Math.min(1, x.summe / ziel) * (1 - GEWOHNHEIT_M);
    x.gewohnheit = gew; x.serieBisher = lauf; liste.push(x);
  }
  const serie = lauf;
  const geschafft = liste.filter(x => x.geschafft).length;
  const h = info(heute), gestern = plusTage(heute, -1), g = info(gestern);
  const alle = Object.values(d.tage).flatMap(t => (t.saetze || []).map(s => s.n));
  const rest = Math.max(0, dauer - geschafft);
  let ab = (h.geschafft || heute < start) ? plusTage(heute, 1) : heute; if (ab < start) ab = start;
  const gx = liste.find(x => x.datum === gestern);
  return { liste, heute: h, heuteIso: heute, tagNr: tageZwischen(start, heute) + 1, start, ziel, dauer, geschafft, serie, besteSerie,
    joker, jokerGenutzt, gesternJoker: !!gx?.joker, gewohnheit: gew,
    gesamt: alle.reduce((x, y) => x + y, 0), zielGesamt: ziel * dauer, besterSatz: Math.max(0, ...alle),
    verpasst: liste.filter(x => !x.geschafft && !x.pause && x.datum !== heute).length,
    gesternVerpasst: gestern >= start && !g.geschafft && !g.pause,
    ende: rest ? plusTage(ab, rest - 1) : null, geplantesEnde: plusTage(start, dauer - 1), info };
}

/* ================= Level und Punkte ================= */
const RAENGE = [[1, "Anfänger"], [5, "Durchzieher"], [10, "Maschine"], [15, "Eisern"], [20, "Legende"], [30, "Unaufhaltsam"]];
const levelSchwelle = n => 50 * n * (n - 1);           // Level 2 ab 100 XP, Level 3 ab 300, Level 10 ab 4.500 …
const xpAuswertung = gemerkt("xp", xpRoh);
function xpRoh(d) {
  const a = auswertung(d); let xp = 0;
  for (const t of Object.values(d.tage)) xp += (t.saetze || []).reduce((s, x) => s + x.n, 0);
  for (const x of a.liste) if (x.geschafft) xp += 50 + 3 * Math.min(x.serieBisher, 10);
  for (const liste of Object.values(d.uebungen)) for (const u of liste) xp += u.n * (uebungInfo(u.typ)?.xp || 0);
  xp += d.tests.length * 25;
  for (const [datum, liste] of Object.entries(d.essen)) {
    xp += Math.min(liste.filter(e => e.art !== "trinken").length, 5) * 4;
    const ml = liste.filter(e => e.art === "trinken").reduce((s, e) => s + (e.menge || 0), 0);
    if (d.einstellungen.trinkZiel && ml >= d.einstellungen.trinkZiel) xp += 15;
  }
  xp += Object.keys(d.koerper).length * 5 + Object.keys(d.schlaf).length * 5;
  if (d === D && typeof ringeXp === "function") xp += ringeXp() + questXp() + abzeichenXp();
  xp = Math.floor(xp);
  let level = 1; while (xp >= levelSchwelle(level + 1)) level++;
  const rang = RAENGE.filter(r => level >= r[0]).pop()[1];
  return { xp, level, rang, von: levelSchwelle(level), bis: levelSchwelle(level + 1) };
}

/* ================= Strichliste ================= */
const STRICH = (() => {                                 // 100 Kreidestriche, leicht krumm, immer gleich
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
  const out = [];
  for (let g = 0; g < 20; g++) {
    const gx = (g % 5) * 68 + 6, gy = Math.floor(g / 5) * 64 + 6;
    for (let k = 0; k < 4; k++) {
      const x = gx + 7 + k * 12 + r() * 2.5, y1 = gy + 3 + r() * 4, y2 = gy + 50 + r() * 4, b = r() * 4;
      out.push(`M${x.toFixed(1)} ${y1.toFixed(1)} Q${(x + b).toFixed(1)} ${((y1 + y2) / 2).toFixed(1)} ${(x + r() * 3).toFixed(1)} ${y2.toFixed(1)}`);
    }
    const a = [gx + r() * 3, gy + 43 + r() * 4], z = [gx + 58 + r() * 3, gy + 10 + r() * 4];
    out.push(`M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${((a[0] + z[0]) / 2).toFixed(1)} ${((a[1] + z[1]) / 2 + r() * 8).toFixed(1)} ${z[0].toFixed(1)} ${z[1].toFixed(1)}`);
  }
  return out;
})();
let gezeichnet = -1;
function zeichneStriche(n, fertig, animieren) {
  const svg = $("#striche");
  if (n === gezeichnet && svg.dataset.fertig === String(!!fertig) && svg.firstChild) return;
  svg.dataset.fertig = String(!!fertig);
  const neu = animieren && gezeichnet >= 0 ? gezeichnet : n;
  let html = `<defs><filter id="kreide" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter></defs><g fill="none" stroke-linecap="round" stroke-width="4.4" filter="url(#kreide)">`;
  const voll = Math.min(n, 100);
  STRICH.forEach((p, i) => {
    if (i < voll) html += `<path pathLength="1" d="${p}"${i >= neu ? ` class="s neu" style="animation-delay:${Math.min(i - neu, 40) * 26}ms"` : ' class="s"'}/>`;
    else html += `<path class="geist" d="${p}"/>`;
  });
  svg.innerHTML = html + "</g>";
  svg.classList.toggle("fertig", !!fertig);
  gezeichnet = n;
}

/* ================= Zeichnen ================= */
function zeichne(vorher) {
  for (const f of RENDER) { try { f(vorher); } catch (e) { console.error(e); } }
}
RENDER.push(function zeichneTraining(vorher) {
  const a = auswertung(D), e = D.einstellungen, h = a.heute, x = xpAuswertung(D);
  const vorTag = a.tagNr < 1;
  $("#tagnr").innerHTML = vorTag ? `Start<small>${datumDe(a.start)}</small>` : `Tag ${a.tagNr}<small>von ${a.dauer}</small>`;
  const sEl = $("#serie"); sEl.innerHTML = `🔥 ${a.serie}${a.joker ? `<small class="joker">❄${a.joker}</small>` : ""}`; sEl.classList.toggle("aus", a.serie === 0);
  sEl.title = `${a.serie} Tage am Stück geschafft (Rekord ${a.besteSerie})${a.joker ? `, ${a.joker} Joker` : ""}`;
  $("#lvl").textContent = `Lv ${x.level}`;

  zeichneStriche(h.summe, h.geschafft, !!vorher);
  const z = $("#zahl"); z.textContent = h.summe; z.classList.toggle("fertig", h.geschafft);
  $("#zahlrest").textContent = h.geschafft ? (h.summe > a.ziel ? `geschafft, ${h.summe - a.ziel} extra` : "geschafft") : `von ${a.ziel}, noch ${a.ziel - h.summe}`;
  const kr = $("#kringel");
  if (h.geschafft && !kr.classList.contains("an")) kr.classList.toggle("still", !(vorher && !vorher.a.heute.geschafft));
  kr.classList.toggle("an", h.geschafft);

  // Gegen dich selbst von gestern (wie die „Ghost“-Läufe bei Strava)
  const gestern = plusTage(a.heuteIso, -1), uhrJetzt = jetztZeit().slice(11);
  const gesternBis = (D.tage[gestern]?.saetze || []).filter(s => (s.zeit || "").slice(11) <= uhrJetzt).reduce((x, s) => x + s.n, 0);
  const vg = $("#vergleich");
  if (!vorTag && !h.geschafft && a.info(gestern).summe > 0) {
    const d = h.summe - gesternBis;
    vg.innerHTML = `Gestern um diese Zeit: <b>${gesternBis}</b>${d > 0 ? ` – du bist <b>${d} voraus</b>` : d < 0 ? ` – noch ${-d} bis dahin` : gesternBis ? " – genau gleich" : ""}`;
  } else vg.textContent = "";

  const hw = $("#hinweis"); hw.className = "";
  if (h.pause && !h.geschafft) hw.innerHTML = "Heute ist als <b>Pause</b> markiert. Gute Besserung – die Serie läuft weiter.";
  else if (h.geschafft) hw.innerHTML = a.geschafft >= a.dauer ? "<b>Challenge geschafft.</b> 100 Tage. Respekt." : `Morgen ist Tag ${a.tagNr + 1}. Noch ${a.dauer - a.geschafft} Tage bis zum Ziel.`;
  else if (a.gesternJoker && a.tagNr > 1) hw.innerHTML = `Gestern hat gefehlt – <b>ein Joker hat deine Serie gerettet</b> ❄. Heute einfach normal weitermachen.`;
  else if (a.gesternVerpasst && a.tagNr > 1) { hw.className = "warn"; hw.textContent = "Gestern hat gefehlt. Heute nicht zweimal hintereinander – einfach normal weitermachen."; }
  else if (e.grund) hw.innerHTML = `Dein Grund: <b>${esc(e.grund)}</b>`;
  else if (vorTag) hw.textContent = `Die Challenge startet am ${datumLang(a.start)}.`;
  else hw.textContent = h.summe ? "Weiter so. Jeder Satz ist ein Strich." : "Noch nichts eingetragen. Der erste Satz ist der schwerste.";

  const PLAN_WANN = { jetzt: () => "jetzt dran", spaeter: x => x.uhr ? `ab ${x.uhr}` : "später", verpasst: () => "verpasst – nachholen", erledigt: () => "" };
  const planL = planStatus(h.saetze);
  $("#plaene").innerHTML = planL.map(x => { const teil = x.gemacht > 0 && !x.erledigt ? `${x.gemacht} von ${x.p.n} · ` : "";
    return `<button class="plan ${x.status}" data-plan="${x.i}" aria-label="${esc(x.p.wenn)}: ${x.erledigt ? `${x.p.n} Liegestütze, erledigt` : `${teil}noch ${x.offen}, ${PLAN_WANN[x.status](x)}`}">
    <span class="wenn">${esc(x.p.wenn)}</span><span class="n">+${x.erledigt ? x.p.n : x.offen}</span>${x.status !== "erledigt" ? `<span class="wann">${teil}${PLAN_WANN[x.status](x)}</span>` : ""}${teil ? `<span class="plan-balken" style="width:${Math.round(x.gemacht / x.p.n * 100)}%"></span>` : ""}</button>`; }).join("");
  $$("#plaene [data-plan]").forEach(b => b.onclick = () => { const x = planL.find(y => y.i === +b.dataset.plan); neuerSatz(x.erledigt ? x.p.n : x.offen, { plan: x.p.wenn }); });

  const v = VARIANTEN[new Date().getDay()];
  $("#variante").innerHTML = `<b>Variante heute: ${v[0]}.</b> ${v[1]}`;

  // Max-Test
  const letzter = D.tests[D.tests.length - 1], faellig = !letzter || tageZwischen(letzter.datum, heuteIso()) >= (D.einstellungen.testAbstand || 14);
  const zielTest = letzter ? Math.ceil(letzter.n * 1.1) : null;
  $("#maxtest").innerHTML = `<b>Max-Test${faellig ? " fällig" : ""}.</b> ${letzter
    ? `Letzter: ${letzter.n} am Stück (${datumDe(letzter.datum)}). Ziel beim nächsten: ${zielTest}.${faellig ? "" : ` Nächster ab ${datumDe(plusTage(letzter.datum, 14))}.`}`
    : "Ein Satz, so viele wie sauber gehen. Daraus rechnet die App deine Satzgröße."}
    <span style="display:flex;gap:14px;margin-top:6px"><button class="textknopf" id="test-kamera">Mit Kamera testen</button><button class="textknopf" id="test-nase">Mit Nase testen</button></span>`;
  $("#test-kamera").onclick = () => kameraAuf("liegestuetz", { test: true });
  $("#test-nase").onclick = () => zaehlerAuf({ test: true });

  // Weitere Übungen
  const heuteU = D.uebungen[heuteIso()] || [];
  $("#uebungen").innerHTML = Object.entries(EXTRA).map(([k, u]) => {
    const n = heuteU.filter(x => x.typ === k).reduce((s, x) => s + x.n, 0);
    const anz = k === "plank" ? uhr(n) : n;
    return `<div class="uebung"><span class="name">${u.name}<small>${k === "plank" ? "Zeit heute" : "heute"}</small></span>
      <span class="zahl">${anz}</span>
      <span style="display:flex;gap:6px">${u.kamera ? `<button class="gelb" data-kamera="${k}">Kamera</button><button data-plus-u="${k}">+10</button>` : u.satz ? `<button class="gelb" data-satz-u="${k}">Satz eintragen</button>` : `<button class="gelb" data-plank>Timer</button>`}</span></div>`;
  }).join("");
  $$("[data-kamera]").forEach(b => b.onclick = () => kameraAuf(b.dataset.kamera));
  $$("[data-plus-u]").forEach(b => b.onclick = () => uebungSpeichern(b.dataset.plusU, 10, "hand"));
  $$("[data-plank]").forEach(b => b.onclick = plankAuf);
  $$("[data-satz-u]").forEach(b => b.onclick = () => {                // Klimmzüge, Rudern: ein Satz = ein Eintrag (zählt für den Bestwert)
    const k = b.dataset.satzU, n = parseInt(prompt(`Wie viele ${EXTRA[k].name} am Stück?`, "") || "", 10);
    if (n >= 1 && n <= 500) uebungSpeichern(k, n, "hand"); else if (n) toast("Bitte eine Zahl zwischen 1 und 500");
  });

  zeigeSaetze($("#heute-saetze"), h.saetze, "Noch kein Satz. Tipp oben auf einen Plan oder lass die Kamera zählen.");
  $("#btn-pause-heute").textContent = h.pause ? "Pause für heute aufheben" : "Heute krank oder verletzt?";

  const bs = Math.max(letzter ? letzter.n : 0, a.besterSatz), satz = Math.max(5, Math.round(bs * (D.einstellungen.satzAnteil || 50) / 100));
  $("#tipp-satz").innerHTML = bs ? `Dein bester Wert: <b>${bs}</b> am Stück. Gute Satzgröße für den Alltag: etwa <b>${satz}</b>, also rund ${Math.ceil(a.ziel / satz)} Sätze am Tag.`
    : "Mach einen Max-Test (Training → Max-Test). Danach schlägt dir die App hier eine passende Satzgröße vor.";
  $("#tipp-varianten").innerHTML = [1, 2, 3, 4, 5, 6, 0].map(t => `<li><b>${WT[t]}: ${VARIANTEN[t][0]}</b> – ${VARIANTEN[t][1]}</li>`).join("");

  statusZeile();
  if (vorher) feiern(vorher, a, x);
});
const uhr = s => `${Math.floor(s / 60)}:${pad(Math.round(s % 60))}`;

function zeigeSaetze(ul, saetze, leerText) {
  if (!saetze.length) { ul.innerHTML = `<li class="leer">${leerText}</li>`; return; }
  ul.innerHTML = saetze.map(s => {
    const was = [s.plan, s.art && s.art !== "normal" ? ARTNAME[s.art] || s.art : "", s.quelle === "kamera" ? "Kamera" : "",
      s.sauber != null ? `${s.sauber}/${s.n} gerade` : "", s.tempo ? `${zahlDe(s.tempo)} s/Wdh.` : ""].filter(Boolean).join(", ");
    return `<li><span class="uhr">${(s.zeit || "").slice(11, 16) || "–"}</span><button class="n" data-satz-aendern="${esc(s.id)}" aria-label="Satz mit ${s.n} ändern">${s.n}</button><span class="was">${esc(was)}</span>
      <button class="weg" data-weg="${esc(s.id)}" aria-label="Satz mit ${s.n} löschen">×</button></li>`;
  }).join("");
  ul.querySelectorAll("[data-weg]").forEach(b => b.onclick = () => { const s = saetze.find(x => x.id === b.dataset.weg); loeschenMitRueckgaengig(s.id, `Satz mit ${s.n} gelöscht`); });
  ul.querySelectorAll("[data-satz-aendern]").forEach(b => b.onclick = () => {
    const s = saetze.find(x => x.id === b.dataset.satzAendern), n = parseInt(prompt("Wie viele waren es wirklich?", s.n) || "", 10);
    if (n >= 1 && n <= 1000 && n !== s.n) { const alt = s.n; aktion({ typ: "satzAendern", id: s.id, n }); toast(`Satz geändert: ${alt} → ${n}`, () => aktion({ typ: "satzAendern", id: s.id, n: alt })); }
  });
}

function statusZeile() {
  const v = $("#verbindung"), l = D.meta.letzteSicherung, hatDaten = Object.keys(D.tage).length + Object.keys(D.essen).length > 3;
  const tage = l ? tageZwischen(l.slice(0, 10), heuteIso()) : null;
  v.className = "";
  if (speicherVoll) { v.className = "offline"; v.textContent = "Handyspeicher voll – bitte Sicherung machen."; }
  else if (hatDaten && (tage == null || tage >= 7)) { v.className = "offline"; v.innerHTML = `<button class="textknopf" id="sich-hinweis" style="padding:0;color:inherit">${l ? `Letzte Sicherung vor ${tage} Tagen` : "Noch keine Sicherung"} – jetzt sichern</button>`; $("#sich-hinweis").onclick = sicherungSpeichern; }
  else v.textContent = "";
}

/* ================= Eintragen ================= */
function neuerSatz(n, extra = {}) {
  const datum = extra.datum || heuteIso();
  const a = { typ: "satz", id: neueId(), datum, n, zeit: datum === heuteIso() ? jetztZeit() : `${datum}T12:00:00` };
  for (const f of SATZ_FELDER) if (extra[f] != null && extra[f] !== "") a[f] = extra[f];
  const planVorher = datum === heuteIso() ? planStatus() : [];
  aktion(a);
  if (extra.test) aktion({ typ: "test", id: neueId(), datum, n });
  vibrieren(30);
  const planFertig = planVorher.length ? planStatus().filter(x => x.erledigt && !planVorher[x.i]?.erledigt).map(x => x.p.wenn) : [];
  if (!extra.still) toast(`${n} eingetragen${planFertig.length ? ` · ${planFertig.join(", ")} ✓` : ""}`, () => aktion({ typ: "loeschen", id: a.id }));
  if (!extra.still && !extra.test && geraet.autoPause > 0) pauseStart(geraet.autoPause);   // wie bei Hevy und Strong: Pause startet von selbst
  return a.id;
}
function uebungSpeichern(typ, n, quelle) {
  const id = neueId();
  aktion({ typ: "uebung", id, datum: heuteIso(), uebung: typ, n, zeit: jetztZeit(), quelle });
  toast(`${EXTRA[typ].name}: ${typ === "plank" ? uhr(n) : n} eingetragen`, () => aktion({ typ: "loeschen", id }));
}
document.addEventListener("click", e => { const b = e.target.closest("[data-plus]"); if (b) neuerSatz(+b.dataset.plus); });

let toastTimer;
function toast(text, rueckgaengig, knopfText = "Rückgängig") {
  const t = $("#toast"), k = $("#toast-knopf");
  $("#toast-text").textContent = text; k.hidden = !rueckgaengig; k.textContent = knopfText;
  k.onclick = () => { t.classList.remove("an"); rueckgaengig && rueckgaengig(); };
  t.classList.add("an"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("an"), 4500);
}
/* ================= Android-App (window.HundertApp) ================= */
const NATIV = window.HundertApp || null;
const nativWarte = {};
window.hundertAntwort = (id, daten) => { const f = nativWarte[id]; delete nativWarte[id]; if (f) f(daten); };
function nativ(methode, ...args) {                       // Aufruf mit Antwort per Rückruf, höchstens 60 s warten
  return new Promise(res => {
    if (!NATIV?.[methode]) return res({ fehler: "nicht da" });
    const id = neueId(); nativWarte[id] = res;
    try { NATIV[methode](id, ...args); } catch (e) { delete nativWarte[id]; return res({ fehler: String(e) }); }
    setTimeout(() => { if (nativWarte[id]) { delete nativWarte[id]; res({ fehler: "keine Antwort" }); } }, 60000);
  });
}
function vibrieren(muster) { if (geraet.vibration && navigator.vibrate) navigator.vibrate(muster); }
function sag(text) {
  if (geraet.ansage === "aus") return;
  const rate = { langsam: 0.95, normal: 1.15, schnell: 1.4 }[geraet.tempo] || 1.15;
  if (NATIV?.sprechen) { try { NATIV.sprechen(String(text)); } catch {} return; }
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; u.rate = rate; u.volume = geraet.ansageLaut === "leise" ? 0.5 : 1;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
let audio;
function piep(dauer = .18, hz = 880) {
  const laut = { aus: 0, leise: .08, normal: .25, laut: .6 }[geraet.toene] ?? .25; if (!laut) return;
  try { audio = audio || new AudioContext(); const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = hz; o.connect(g); g.connect(audio.destination); g.gain.setValueAtTime(laut, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + dauer); o.start(); o.stop(audio.currentTime + dauer); } catch {}
}
// Ton am Ende der Pause (wie bei Hevy wählbar)
function pausenTon(art = geraet.pausenTon) {
  const t = { piep: [[.4, 990]], doppel: [[.15, 990, 0], [.15, 990, .22]], gong: [[1.4, 392], [1.4, 196, .02]], fanfare: [[.14, 523, 0], [.14, 659, .16], [.4, 784, .32]] }[art] || [[.4, 990]];
  for (const [d, hz, ab = 0] of t) setTimeout(() => piep(d, hz), ab * 1000);
}
function oeffne(id) { const d = $(id); if (!d.open) d.showModal(); }

/* ---------- Andere Zahl / Nachtragen */
let nz = 20, nart = "normal";
function zahlBogen(datum) {
  nz = Math.max(5, nz); nart = "normal"; $("#d-zahl").returnValue = "";
  $("#nzahl").textContent = nz;
  const d = $("#nzahl-datum"); d.value = datum || heuteIso(); d.max = heuteIso();
  $("#nzahl-titel").textContent = datum && datum !== heuteIso() ? "Satz nachtragen" : "Satz eintragen";
  $("#arten").innerHTML = ARTEN.map(([k, n]) => `<button type="button" data-art="${k}" aria-pressed="${k === nart}">${n}</button>`).join("");
  $$("#arten button").forEach(b => b.onclick = () => { nart = b.dataset.art; $$("#arten button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
  oeffne("#d-zahl");
}
$$(".zaehlwerk [data-d]").forEach(b => b.onclick = () => { nz = Math.min(1000, Math.max(1, nz + +b.dataset.d)); $("#nzahl").textContent = nz; });
$("#btn-andere").onclick = () => zahlBogen();
$("#d-zahl").addEventListener("close", () => {
  if ($("#d-zahl").returnValue !== "ok") return;
  const datum = $("#nzahl-datum").value || heuteIso();
  if (datum > heuteIso()) return toast("Für die Zukunft kann man nichts eintragen");
  neuerSatz(nz, { art: nart, datum });
  if ($("#d-tag").open) tagOeffnen(datum);
});

/* ---------- Tag-Ansicht */
let offenerTag = null;
function tagOeffnen(iso) {
  offenerTag = iso;
  const a = auswertung(D), x = a.info(iso);
  $("#dt-titel").textContent = `Tag ${tageZwischen(a.start, iso) + 1}: ${datumDe(iso)}`;
  $("#dt-text").textContent = x.geschafft ? `${x.summe} Liegestütze, geschafft.` : x.pause ? "Pause (krank oder verletzt)." : `${x.summe} von ${a.ziel}.`;
  zeigeSaetze($("#dt-saetze"), x.saetze, "Keine Sätze an diesem Tag.");
  $$("#dt-saetze [data-weg]").forEach(b => { const alt = b.onclick; b.onclick = () => { alt(); tagOeffnen(iso); }; });
  $("#dt-pause").checked = x.pause;
  oeffne("#d-tag");
}
$("#dt-pause").onchange = e => { aktion({ typ: "pause", datum: offenerTag, wert: e.target.checked }); tagOeffnen(offenerTag); };
$("#dt-zu").onclick = () => $("#d-tag").close();
$("#dt-nachtragen").onclick = () => zahlBogen(offenerTag);
$("#btn-pause-heute").onclick = () => {
  const h = auswertung(D).heute;
  aktion({ typ: "pause", datum: heuteIso(), wert: !h.pause });
  toast(h.pause ? "Pause aufgehoben" : "Heute ist Pause. Gute Besserung!");
};

/* ================= Feiern ================= */
function feiern(vor, a, x) {
  if (geraet.feiern === false) return;
  const erfolge = [];
  if (a.besterSatz > vor.a.besterSatz && vor.a.besterSatz > 0) { erfolge.push(`🏅 Neuer Rekord: ${a.besterSatz} am Stück`); vibrieren([40, 40, 120]); }
  if (x.level > vor.xp.level) { erfolge.push(`⬆️ Level ${x.level} – ${x.rang}`); vibrieren([60, 40, 60]); }
  if (a.heuteIso === vor.a.heuteIso && a.joker > vor.a.joker && a.heute.jokerNeu) erfolge.push("❄ Joker verdient – rettet deine Serie, wenn mal ein Tag fehlt");
  if (typeof questsJetzt === "function") for (const q of questsJetzt()) if (q.fertig && !vor.q.includes(q.id)) erfolge.push(`✅ Quest geschafft: ${q.titel} (+${QUEST_XP} XP)`);
  for (const id of typeof abzeichen === "function" ? Object.keys(abzeichen(D)).filter(id => !vor.b.includes(id)) : []) {
    const z = ABZEICHEN.find(b => b.id === id); if (z) erfolge.push(`${z.icon} Abzeichen: ${z.name} (+${ABZEICHEN_XP} XP)`);
  }
  if (!vor.a.heute.geschafft && a.heute.geschafft && a.heuteIso === vor.a.heuteIso) {
    const w = o => ({ tage: o.geschafft, gesamt: o.gesamt, serie: o.besteSerie, satz: o.besterSatz });
    const neueMs = KATALOG.filter(m => w(vor.a)[m.art] < m.schwelle && w(a)[m.art] >= m.schwelle);
    $("#feier-titel").textContent = `Tag ${a.tagNr} geschafft`;
    let t = `🔥 ${a.serie} ${a.serie === 1 ? "Tag" : "Tage"} am Stück. ${tausender(a.gesamt)} Liegestütze insgesamt.`;
    if (neueMs.length) t += ` Neuer Meilenstein: ${neueMs.map(m => m.titel).join(", ")}. ${neueMs[neueMs.length - 1].text}`;
    $("#feier-text").textContent = t;
    $("#feier-liste").innerHTML = erfolge.map(e => `<li>${esc(e)}</li>`).join("");
    vibrieren([80, 60, 80, 60, 200]);
    setTimeout(() => oeffne("#d-feier"), 900);
  } else if (erfolge.length) erfolgZeigen(erfolge);
}
let erfolgListe = [], erfolgTimer = null;
function erfolgZeigen(liste) {                           // Erfolge nacheinander oben einblenden, ohne die Rückgängig-Meldung zu verdrängen
  if (geraet.feiern === false) return;
  erfolgListe.push(...liste); if (erfolgTimer) return;
  const weiter = () => {
    const el = $("#erfolg"), t = erfolgListe.shift();
    if (!t) { erfolgTimer = null; el.classList.remove("an"); return; }
    el.textContent = t; el.classList.remove("an"); void el.offsetWidth; el.classList.add("an");
    erfolgTimer = setTimeout(weiter, 3400);
  };
  weiter();
}
$("#feier-zu").onclick = () => $("#d-feier").close();
$("#feier-teilen").onclick = () => teilen();
async function teilen(text) {
  if (!text) { const a = auswertung(D);
    text = `Tag ${a.tagNr} von ${a.dauer}: ${a.heute.summe} Liegestütze${a.heute.geschafft ? " ✅" : ""}\n🔥 ${a.serie} Tage am Stück, ${tausender(a.gesamt)} insgesamt. #100x100`; }
  if (NATIV?.teilen) { NATIV.teilen(text); return; }
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Text kopiert"); } } catch {}
}

/* ================= Zählen mit der Nase ================= */
let zn = 0, zletzt = 0, wakeLock = null, zbasis = 0, zTest = false;
async function wachHalten(an) {
  if (an && geraet.wach === false) return;
  if (NATIV?.wach) { try { NATIV.wach(!!an); } catch {} return; }
  try { if (an && !wakeLock) wakeLock = await navigator.wakeLock?.request("screen"); else if (!an && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch {}
}
function zaehlerAuf(opt = {}) {
  zTest = !!opt.test; zbasis = auswertung(D).heute.summe; zn = laden("lz_laufend", 0) || 0;
  zAnzeigen(); $("#zaehler").classList.add("an"); wachHalten(true);
  history.pushState({ overlay: 1 }, "");
}
function zaehlerZu(speichern) {
  if (speichern && zn > 0) neuerSatz(zn, { test: zTest, art: zTest ? "normal" : undefined });
  zn = 0; merken("lz_laufend", 0);
  $("#zaehler").classList.remove("an"); wachHalten(false);
  if (history.state?.overlay) history.back();
}
function zAnzeigen() {
  $("#zgross").textContent = zn;
  const rest = auswertung(D).ziel - zbasis - zn;
  $("#zinfo").textContent = zTest ? "Max-Test: so viele wie sauber gehen" : zn === 0 ? "Los geht's" : rest > 0 ? `noch ${rest} für heute` : rest === 0 ? "Das sind die 100 für heute!" : `${-rest} extra`;
  $("#z-speichern").textContent = zn ? `Speichern (${zn})` : "Speichern";
}
$("#tippflaeche").addEventListener("pointerdown", e => {
  if (!e.isPrimary) return;
  const t = performance.now(); if (t - zletzt < 380) return; zletzt = t;
  zn++; merken("lz_laufend", zn); zAnzeigen();
  const ring = $("#zring"); ring.classList.remove("puls"); void ring.offsetWidth; ring.classList.add("puls");
  vibrieren(zn % 10 === 0 ? 120 : 25);
  const gesamt = zbasis + zn, ziel = auswertung(D).ziel;
  if (!zTest && gesamt === ziel && zbasis < ziel) sag(`${zn}. Das sind die ${ziel} für heute!`);
  else if (geraet.ansage === "1" || (geraet.ansage === "10" && zn % 10 === 0)) sag(String(zn));
});
$("#zaehler").addEventListener("contextmenu", e => e.preventDefault());
$("#z-minus").onclick = () => { zn = Math.max(0, zn - 1); merken("lz_laufend", zn); zAnzeigen(); };
$("#z-abbrechen").onclick = () => { if (zn && !confirm(`${zn} Liegestütze verwerfen?`)) return; zaehlerZu(false); };
$("#z-speichern").onclick = () => zaehlerZu(true);
$("#btn-nase").onclick = () => zaehlerAuf();

/* ================= Kamera zählt mit (lädt die Erkennung erst bei Bedarf) ================= */
window.LZ = {
  satz: (n, extra) => neuerSatz(n, extra), uebung: (typ, n) => uebungSpeichern(typ, n, "kamera"),
  heuteSumme: () => auswertung(D).heute.summe, ziel: () => D.einstellungen.ziel,
  get geraet() { return geraet; }, sag, vibrieren, toast, wachHalten, piep,
};
async function kameraAuf(uebung = "liegestuetz", opt = {}) {
  if (!navigator.mediaDevices?.getUserMedia) return toast("Dieser Browser kann nicht auf die Kamera zugreifen.");
  history.pushState({ overlay: 1 }, "");
  try { const m = await import(`./kamera.js?v=${APP_VERSION}`); await m.oeffne(uebung, opt); }
  catch (e) { console.error(e); toast("Kamera-Zählen konnte nicht starten."); $("#kamera").classList.remove("an"); }
}
$("#btn-kamera").onclick = () => kameraAuf("liegestuetz");
window.addEventListener("popstate", () => {
  if ($("#zaehler").classList.contains("an")) zaehlerZu(true);
  if ($("#kamera").classList.contains("an")) $("#k-fertig").click();
  if ($("#scanner").classList.contains("an")) $("#s-zu").click();
});

/* ================= Pausen-Timer und Plank ================= */
let pausenEnde = 0, pausenTimer = null;
function pauseStart(sek) {
  pausenEnde = Date.now() + sek * 1000; clearInterval(pausenTimer); $("#pausenbar").classList.add("an");
  const tick = () => {
    const rest = Math.max(0, Math.round((pausenEnde - Date.now()) / 1000));
    $("#pausen-text").textContent = `Pause ${uhr(rest)}`;
    if (rest === 3 || rest === 2 || rest === 1) piep(.08, 660);
    if (rest <= 0) { clearInterval(pausenTimer); pausenTon(); vibrieren([200, 100, 200]); sag("Pause vorbei. Nächster Satz!"); $("#pausen-text").textContent = "Los geht's!"; setTimeout(() => $("#pausenbar").classList.remove("an"), 4000); }
  };
  tick(); pausenTimer = setInterval(tick, 1000);
}
$$("#pausen [data-pause]").forEach(b => b.onclick = () => pauseStart(+b.dataset.pause));
$("#pausen-stopp").onclick = () => { clearInterval(pausenTimer); $("#pausenbar").classList.remove("an"); };

let plankStart = 0, plankTimer = null;
function plankAuf() { plankStart = 0; $("#plank-zeit").textContent = "0:00"; $("#plank-los").textContent = "Start"; oeffne("#d-plank"); }
$("#plank-los").onclick = () => {
  if (!plankStart) {
    plankStart = Date.now() + 3000; $("#plank-los").textContent = "Fertig"; wachHalten(true); sag("Drei. Zwei. Eins.");
    plankTimer = setInterval(() => {
      const s = (Date.now() - plankStart) / 1000;
      $("#plank-zeit").textContent = s < 0 ? `${Math.ceil(-s)}` : uhr(Math.floor(s));
      if (s >= 0 && Math.floor(s) > 0 && Math.floor(s) % 30 === 0 && Math.floor(s * 10) % 10 === 0) sag(`${Math.floor(s)} Sekunden`);
    }, 100);
  } else {
    clearInterval(plankTimer); wachHalten(false);
    const s = Math.max(0, Math.round((Date.now() - plankStart) / 1000)); plankStart = 0;
    $("#d-plank").close(); if (s >= 5) uebungSpeichern("plank", s, "timer");
  }
};
$("#plank-zu").onclick = () => { clearInterval(plankTimer); plankStart = 0; wachHalten(false); $("#d-plank").close(); };

/* ================= Wenn-Dann-Pläne nach Uhrzeit =================
   Jeder Plan kann eine Uhrzeit haben, ab der er dran ist (Mittagspause ab 11:00 …). Ist die Zeit erreicht,
   springt „Als Nächstes“ zum neuen Plan, auch wenn der vorherige noch offen ist – der bleibt als „verpasst“ antippbar.
   Ein Plan ohne Uhrzeit gilt ab dem Plan davor (der erste ab Tagesbeginn).
   Jeder Satz zählt automatisch zum Plan, in dessen Zeit er eingetragen wurde (Kamera, Nase, +5 …). Was über das Ziel
   hinausgeht, füllt zuerst verpasste Pläne davor auf (nachholen), dann die nächsten (vorarbeiten). */
const PLAN_AB_STANDARD = { "Aufstehen": "", "Mittagspause": "11:00", "Feierabend": "16:00", "Vor dem Schlafen": "21:00" };
const planAb = p => typeof p.ab === "string" ? p.ab : (PLAN_AB_STANDARD[p.wenn] ?? "");
const minutenVon = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); return m ? Math.min(1439, +m[1] * 60 + +m[2]) : null; };
function planStatus(saetze = D.tage[heuteIso()]?.saetze || [], jetzt = new Date()) {
  const nun = jetzt.getHours() * 60 + jetzt.getMinutes();
  let vorher = 0;
  const l = (D.einstellungen.plaene || []).map((p, i) => {
    const m = minutenVon(planAb(p)), ab = m == null ? vorher : m; vorher = Math.max(vorher, ab);
    return { p, i, ab, uhr: m == null ? "" : planAb(p), gemacht: 0 };
  });
  // Sätze der Reihe nach auf die Pläne verteilen
  const zeitMin = s => { const z = /T(\d{2}):(\d{2})/.exec(s.zeit || ""); return z ? +z[1] * 60 + +z[2] : 0; };
  for (const s of [...saetze].sort((a, b) => (a.zeit || "").localeCompare(b.zeit || ""))) {
    if (!l.length || s.test) continue;
    let t = l.findIndex(x => x.p.wenn === s.plan);
    if (t < 0) { const m = zeitMin(s); t = 0; l.forEach((x, j) => { if (x.ab <= m && x.ab >= l[t].ab) t = j; }); }
    let n = s.n || 0;
    for (const j of [t, ...l.map((_, j) => j).filter(j => j < t), ...l.map((_, j) => j).filter(j => j > t)]) {
      if (n <= 0) break;
      const dazu = Math.min(n, l[j].p.n - l[j].gemacht); if (dazu > 0) { l[j].gemacht += dazu; n -= dazu; }
    }
  }
  const aktiv = Math.max(0, ...l.filter(x => x.ab <= nun).map(x => x.ab));
  for (const x of l) {
    x.offen = Math.max(0, x.p.n - x.gemacht); x.erledigt = x.offen === 0;
    x.status = x.erledigt ? "erledigt" : x.ab > nun ? "spaeter" : x.ab < aktiv ? "verpasst" : "jetzt";
  }
  return l;
}
// Was „Als Nächstes“ zeigt: der Plan von jetzt, sonst der nächste spätere, sonst ein verpasster zum Nachholen
function naechsterPlan(saetze, summe, ziel) {
  const l = planStatus(saetze), verpasst = l.filter(x => x.status === "verpasst");
  const x = l.find(y => y.status === "jetzt") || l.find(y => y.status === "spaeter") || verpasst[0];
  if (!x) return null;
  const nochGeplant = l.filter(y => y.status === "jetzt" || y.status === "spaeter").reduce((s, y) => s + y.offen, 0);
  const fehlt = Math.max(0, (ziel || 0) - (summe || 0) - nochGeplant);
  return Object.assign({}, x, { verpasst: verpasst.filter(y => y !== x), fehlt });
}
const planSignatur = () => planStatus().map(x => x.status).join();

/* ================= Einstellungen ================= */
function planZeile(p = { wenn: "", n: 20, ab: "" }) {
  const z = document.createElement("div"); z.className = "planzeile";
  z.innerHTML = `<input class="p-wenn" maxlength="40" placeholder="Wenn …" value="${esc(p.wenn)}" aria-label="Wenn">
    <button class="icon-btn" aria-label="Plan entfernen">×</button>
    <label class="p-feld">ab<input class="p-ab" type="time" value="${esc(planAb(p))}" aria-label="ab Uhrzeit (leer = gleich nach dem Plan davor)"></label>
    <label class="p-feld">Anzahl<input class="p-n" type="number" min="1" max="1000" inputmode="numeric" value="${p.n}"></label>`;
  z.querySelector("button").onclick = () => z.remove();
  $("#e-plaene").appendChild(z);
}
$("#e-plan-neu").onclick = () => planZeile();
$("#btn-einst").onclick = () => {
  const e = D.einstellungen, r = e.rechner || {};
  $("#e-start").value = e.start; $("#e-ziel").value = e.ziel; $("#e-tage").value = e.tage; $("#e-grund").value = e.grund || "";
  $("#e-plaene").innerHTML = ""; (e.plaene || []).forEach(planZeile);
  $("#e-ansage").value = geraet.ansage; $("#e-vibration").checked = geraet.vibration; $("#e-strenge").value = geraet.strenge;
  for (const [id, k] of EINST_AUSWAHL) $("#e-" + id).value = String(geraet[k]);
  for (const [id, k] of EINST_HAKEN) $("#e-" + id).checked = geraet[k] !== false;
  $("#e-kacheln").innerHTML = (typeof KACHELN !== "undefined" ? KACHELN : []).map(k => `<label><input type="checkbox" data-kachel="${k.id}"${(geraet.kachelnAus || []).includes(k.id) ? "" : " checked"}> ${k.ic} ${k.titel}</label>`).join("");
  $("#e-version").textContent = `Version ${APP_VERSION}`;
  einstMenue();
  $("#e-satzanteil").value = String(e.satzAnteil || 50); $("#e-testabstand").value = String(e.testAbstand || 14);
  $("#e-kcal").value = e.kcalZiel || ""; $("#e-eiweiss").value = e.eiweissZiel || ""; $("#e-trinken").value = e.trinkZiel || ""; $("#e-schritte").value = e.schritteZiel || "";
  $("#e-kh").value = e.khZiel || ""; $("#e-fett").value = e.fettZiel || ""; $("#e-makroauto").checked = e.makroAuto !== false; $("#e-fettanteil").value = String(e.fettAnteil || 30);
  makroFormular();
  const letztesGewicht = Object.entries(D.koerper).filter(([, k]) => k.gewicht).sort().pop();
  $("#r-gewicht").value = letztesGewicht ? letztesGewicht[1].gewicht : (r.gewicht || ""); $("#r-groesse").value = r.groesse || ""; $("#r-alter").value = r.alter || "";
  $("#r-geschlecht").value = r.geschlecht || "m"; $("#r-aktiv").value = r.aktiv || "1.725"; $("#r-ziel").value = r.ziel || "0"; $("#r-eiweiss").value = r.eiweiss || "1.6"; $("#r-ergebnis").textContent = "";
  $("#e-ki-status").textContent = laden("lz_gemini_key", "") ? "Gemini-Schlüssel ist eingetragen." : "Noch kein Schlüssel – Foto und Beschreiben brauchen einen.";
  $("#e-sicherung").textContent = D.meta.letzteSicherung ? `Letzte Sicherung: ${datumLang(D.meta.letzteSicherung.slice(0, 10))}` : "Noch keine Sicherung gemacht.";
  oeffne("#d-einst");
};
$("#r-rechnen").onclick = () => {
  const g = zahl($("#r-gewicht").value, 0, 300), h = zahl($("#r-groesse").value, 0, 250), al = zahl($("#r-alter").value, 0, 120);
  if (!g || !h || !al) return toast("Gewicht, Größe und Alter eintragen");
  const grund = 10 * g + 6.25 * h - 5 * al + ($("#r-geschlecht").value === "m" ? 5 : -161);
  const proKg = +$("#r-eiweiss").value || 1.6;
  const kcal = Math.round((grund * +$("#r-aktiv").value + +$("#r-ziel").value) / 10) * 10, eiweiss = Math.round(g * proKg);
  $("#e-kcal").value = kcal; $("#e-eiweiss").value = eiweiss; $("#e-makroauto").checked = true; makroFormular();
  const z = zieleAusFormular();
  $("#r-ergebnis").innerHTML = `${tausender(kcal)} kcal <small>${eiweiss} g Eiweiß (${zahlDe(proKg)} g pro kg) · ${z.kh} g Kohlenhydrate · ${z.fett} g Fett</small>`;
};
// Ziele aus dem Formular (für die Vorschau beim Tippen)
function zieleAusFormular() {
  const n = id => Math.max(0, parseInt($(id).value, 10) || 0);
  return zieleJetzt({ kcalZiel: n("#e-kcal"), eiweissZiel: n("#e-eiweiss"), khZiel: n("#e-kh"), fettZiel: n("#e-fett"), makroAuto: $("#e-makroauto").checked, fettAnteil: +$("#e-fettanteil").value });
}
function makroFormular() {
  const auto = $("#e-makroauto").checked, z = zieleAusFormular();
  $("#zeile-fettanteil").hidden = !auto;
  for (const id of ["#e-kh", "#e-fett"]) { $(id).disabled = auto; $(id).closest("label").classList.toggle("aus", auto); }
  if (auto) { $("#e-kh").value = z.kcal ? z.kh : ""; $("#e-fett").value = z.kcal ? z.fett : ""; }
  const box = $("#e-makrobild"), summe = z.eiweiss * 4 + z.kh * 4 + z.fett * 9;
  if (!summe) { box.innerHTML = ""; return; }
  const teile = [["Eiweiß", z.eiweiss * 4, "#e8604a"], ["Kohlenhydrate", z.kh * 4, "#86b9dc"], ["Fett", z.fett * 9, "#9fd39a"]];
  const abw = z.kcal ? summe - z.kcal : 0;
  box.innerHTML = `<div class="stapel">${teile.map(([, k, c]) => `<b style="flex:${k};background:${c}"></b>`).join("")}</div>
    <div class="legende">${teile.map(([n, k, c]) => `<span><i style="background:${c}"></i>${n} ${Math.round(k / summe * 100)} %</span>`).join("")}</div>
    ${Math.abs(abw) > Math.max(80, z.kcal * .05) ? `<p class="warn">Eiweiß, Kohlenhydrate und Fett ergeben ${tausender(summe)} kcal – ${abw > 0 ? "mehr" : "weniger"} als dein kcal-Ziel (${tausender(z.kcal)}).</p>` : ""}
    ${z.eiweiss && !z.kcal ? "" : !z.eiweiss && z.kcal ? `<p class="warn">Tipp: ein Eiweißziel setzen (1,6–2,0 g pro kg Körpergewicht beim Muskelaufbau).</p>` : ""}`;
}
for (const id of ["#e-kcal", "#e-eiweiss", "#e-kh", "#e-fett"]) $(id).addEventListener("input", makroFormular);
for (const id of ["#e-makroauto", "#e-fettanteil"]) $(id).addEventListener("change", makroFormular);
$("#e-abbruch").onclick = () => $("#d-einst").close();
// Einstellungen als Menü: erst die Bereiche mit Kurzfassung, antippen öffnet den Bereich
const EINST_AUSWAHL = [["ansage", "ansage"], ["strenge", "strenge"], ["tempo", "tempo"], ["toene", "toene"], ["autopause", "autoPause"], ["autospeichern", "autoSpeichern"],
  ["kamerastart", "kameraStart"], ["akzent", "akzent"], ["schrift", "schrift"], ["startseite", "startseite"], ["thema", "thema"], ["pausenton", "pausenTon"],
  ["ansagelaut", "ansageLaut"], ["schnellsatz", "schnellSatz"], ["pausensatz", "pausenSatz"], ["wasser", "wasser"]];
const EINST_HAKEN = [["vibration", "vibration"], ["wach", "wach"], ["tab-essen", "tabEssen"], ["tab-koerper", "tabKoerper"], ["rang", "rangZeigen"], ["animationen", "animationen"],
  ["feiern", "feiern"], ["spiel", "spiel"], ["striche", "striche"], ["vergleichzeigen", "vergleichZeigen"], ["hinweiszeigen", "hinweisZeigen"], ["wochenstreifen", "wochenstreifen"], ["rezeptidee", "rezeptIdee"], ["googlekal", "googleKalender"]];
const auswahlText = id => { const o = $("#e-" + id); return o?.selectedOptions?.[0]?.textContent.replace(" (Standard)", "") || ""; };
const EINST_SEITEN = [
  ["konto", "☁️", "Konto und Abgleich", () => { const s = window.LZSync?.status?.(); return s?.an ? `angemeldet: ${s.email}` : "PC und Handy über dein Google-Konto verbinden"; }],
  ["challenge", "🎯", "Challenge", () => `${$("#e-ziel").value} pro Tag · ${$("#e-tage").value} Tage · ${$$(".planzeile").length} Pläne`],
  ["training", "💪", "Training", () => `Pause nach Satz: ${auswahlText("autopause")} · Satzgröße ${$("#e-satzanteil").value} % · Max-Test alle ${$("#e-testabstand").value} Tage`],
  ["kamera", "📷", "Kamera und Zählen", () => `Strenge ${auswahlText("strenge")} · speichern nach ${auswahlText("autospeichern")}`],
  ["toene", "🔊", "Töne und Ansagen", () => `Ansage ${auswahlText("ansage")} · Töne ${auswahlText("toene")} · ${auswahlText("pausenton")}`],
  ["darstellung", "🎨", "Darstellung", () => `${auswahlText("thema")} · ${auswahlText("akzent")} · Schrift ${auswahlText("schrift")}`],
  ["startseite", "🧩", "Seiten anpassen", () => { const weg = EINST_HAKEN.filter(([id]) => ["tab-essen", "tab-koerper", "rang", "striche", "vergleichzeigen", "hinweiszeigen", "wochenstreifen", "rezeptidee"].includes(id) && !$("#e-" + id).checked).length;
    const kw = $$("#e-kacheln [data-kachel]").filter(x => !x.checked).length + weg;
    return `Beim Öffnen: ${auswahlText("startseite")}${kw ? ` · ${kw} ausgeblendet` : " · alles sichtbar"}`; }],
  ["essen", "🍽️", "Essen und Trinken", () => `${$("#e-kcal").value ? `${tausender(+$("#e-kcal").value)} kcal${$("#e-eiweiss").value ? `, ${$("#e-eiweiss").value} g Eiweiß` : ""}` : "kein kcal-Ziel"} · Trinken ${$("#e-trinken").value ? zahlDe(+$("#e-trinken").value / 1000) + " L" : "–"} · Wasser ${auswahlText("wasser")}`],
  ["ki", "🤖", "KI für Fotos", () => laden("lz_gemini_key", "") ? "Gemini-Schlüssel eingetragen" : "noch kein Schlüssel"],
  ["daten", "💾", "Daten und Sicherung", () => D.meta.letzteSicherung ? `letzte Sicherung ${datumLang(D.meta.letzteSicherung.slice(0, 10))}` : "noch keine Sicherung"],
  ["info", "ℹ️", "Über die App", () => `Version ${APP_VERSION}`],
];
function einstMenue() {
  $("#e-titel").textContent = "Einstellungen"; $("#e-zurueck").hidden = true; $("#e-menue").hidden = false;
  $$(".einst-seite").forEach(x => x.hidden = true);
  $("#e-menue").innerHTML = EINST_SEITEN.map(([id, ic, name, info]) => `<li><button type="button" data-seite="${id}"><span class="ic" aria-hidden="true">${ic}</span><span class="t">${name}<small>${esc(info())}</small></span><span class="pf" aria-hidden="true">›</span></button></li>`).join("");
  $$("#e-menue [data-seite]").forEach(b => b.onclick = () => einstSeite(b.dataset.seite));
}
function einstSeite(id) {
  const x = EINST_SEITEN.find(e => e[0] === id);
  if (id === "konto") kontoZeichnen();
  $("#e-titel").textContent = x[2]; $("#e-zurueck").hidden = false; $("#e-menue").hidden = true;
  $$(".einst-seite").forEach(el => el.hidden = el.dataset.seite !== id);
  $("#d-einst .bogen").scrollTop = 0;
}
$("#e-zurueck").onclick = einstMenue;
$("#e-ton-test").onclick = () => pausenTon($("#e-pausenton").value);
$("#e-neues").onclick = () => { $("#d-einst").close(); neuigkeitenZeigen(NEUIGKEITEN); };
$("#e-speichern").onclick = () => {
  const ganz = (id, min, max, std) => { const v = parseInt($(id).value, 10); return v >= min && v <= max ? v : std; };
  const e = D.einstellungen;
  const plaene = $$(".planzeile").map(z => ({ wenn: z.querySelector(".p-wenn").value.trim(), n: parseInt(z.querySelector(".p-n").value, 10), ab: minutenVon(z.querySelector(".p-ab").value) == null ? "" : z.querySelector(".p-ab").value }))
    .filter(p => p.wenn && p.n >= 1 && p.n <= 1000);
  aktion({ typ: "einstellungen", werte: {
    start: $("#e-start").value || e.start, ziel: ganz("#e-ziel", 1, 1000, e.ziel), tage: ganz("#e-tage", 1, 1000, e.tage),
    grund: $("#e-grund").value.trim().slice(0, 200), plaene,
    satzAnteil: ganz("#e-satzanteil", 30, 70, 50), testAbstand: ganz("#e-testabstand", 7, 28, 14),
    kcalZiel: ganz("#e-kcal", 0, 10000, 0), eiweissZiel: ganz("#e-eiweiss", 0, 500, 0), trinkZiel: ganz("#e-trinken", 0, 8000, 0), schritteZiel: ganz("#e-schritte", 0, 100000, 0),
    makroAuto: $("#e-makroauto").checked, fettAnteil: +$("#e-fettanteil").value || 30,
    khZiel: $("#e-makroauto").checked ? e.khZiel : ganz("#e-kh", 0, 1500, 0), fettZiel: $("#e-makroauto").checked ? e.fettZiel : ganz("#e-fett", 0, 500, 0),
    rechner: { gewicht: $("#r-gewicht").value, groesse: $("#r-groesse").value, alter: $("#r-alter").value, geschlecht: $("#r-geschlecht").value, aktiv: $("#r-aktiv").value, ziel: $("#r-ziel").value, eiweiss: $("#r-eiweiss").value },
  } });
  for (const [id, k] of EINST_AUSWAHL) geraet[k] = typeof GERAET_STANDARD[k] === "number" ? +$("#e-" + id).value : $("#e-" + id).value;
  for (const [id, k] of EINST_HAKEN) geraet[k] = $("#e-" + id).checked;
  geraet.kachelnAus = $$("#e-kacheln [data-kachel]").filter(x => !x.checked).map(x => x.dataset.kachel);
  if (geraet.startseite === "essen" && !geraet.tabEssen || geraet.startseite === "koerper" && !geraet.tabKoerper) geraet.startseite = "heute";
  merken("lz_geraet", geraet); darstellungAnwenden(); zeichne();
  $("#d-einst").close(); toast("Gespeichert");
};
$("#e-ki").onclick = () => { $("#d-einst").close(); kiSchluesselBogen(); };

/* ================= Sicherung und Export ================= */
function datei(inhalt, name, typ) {
  if (NATIV?.speichern) { const ok = NATIV.speichern(name, typ, String(inhalt)); toast(ok ? `${name} liegt in Downloads` : "Speichern hat nicht geklappt"); return null; }
  const blob = new Blob([inhalt], { type: typ }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  return blob;
}
async function sicherungSpeichern() {
  D.meta.letzteSicherung = new Date().toISOString(); speichern();
  const inhalt = JSON.stringify({ app: "100x100", gesichert: D.meta.letzteSicherung, daten: D }), name = `100x100-Sicherung-${heuteIso()}.json`;
  const f = new File([inhalt], name, { type: "application/json" });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: name }); toast("Sicherung geteilt"); zeichne(); return; } } catch (e) { if (e.name === "AbortError") return; }
  datei(inhalt, name, "application/json"); if (!NATIV) toast("Sicherung gespeichert (Downloads)"); zeichne();
}
$("#e-backup").onclick = sicherungSpeichern;
$("#e-restore").onclick = () => $("#e-restore-datei").click();
$("#e-restore-datei").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const j = JSON.parse(await f.text()), d = j.daten || j;
    if (!d.einstellungen || !d.tage) throw new Error();
    if (!confirm(`Sicherung vom ${j.gesichert ? datumLang(j.gesichert.slice(0, 10)) : "unbekannt"} laden? Die Daten auf diesem Handy werden ersetzt.`)) return;
    D = ergaenzen(d); REV++; speichern(); gezeichnet = -1; zeichne(); $("#d-einst").close(); toast("Sicherung geladen");
    if (window.LZSync?.aktiv()) window.LZSync.neuerStand(D).catch(() => toast("Sicherung geladen – aber nicht ins Konto übertragen"));
  } catch { toast("Das ist keine gültige Sicherung."); }
};
$("#e-csv").onclick = () => {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const zeilen = [["Datum", "Uhrzeit", "Bereich", "Was", "Menge", "Einheit", "kcal", "Eiweiß", "KH", "Fett", "Info"]];
  for (const [d, t] of Object.entries(D.tage)) for (const s of t.saetze || []) zeilen.push([d, (s.zeit || "").slice(11, 16), "Liegestütze", ARTNAME[s.art] || "Normal", s.n, "", "", "", "", "", [s.plan, s.quelle].filter(Boolean).join(" ")]);
  for (const [d, l] of Object.entries(D.uebungen)) for (const u of l) zeilen.push([d, (u.zeit || "").slice(11, 16), "Übung", uebungInfo(u.typ)?.name || u.typ, u.n, u.typ === "plank" ? "s" : "", "", "", "", "", [u.kg ? `${zahlDe(u.kg)} kg` : "", u.quelle].filter(Boolean).join(" ")]);
  for (const t of D.tests) zeilen.push([t.datum, "", "Max-Test", "Liegestütze", t.n, "", "", "", "", "", ""]);
  for (const [d, l] of Object.entries(D.essen)) for (const x of l) zeilen.push([d, (x.zeit || "").slice(11, 16), x.art === "trinken" ? "Trinken" : "Essen", x.name, x.menge, x.einheit, x.kcal, x.eiweiss, x.kh, x.fett, x.mahlzeit || ""]);
  for (const [d, k] of Object.entries(D.koerper)) zeilen.push([d, "", "Körper", "Gewicht", k.gewicht ?? "", "kg", "", "", "", "", ["brust", "bauch", "arm"].filter(m => k[m]).map(m => `${m} ${k[m]} cm`).join(", ")]);
  for (const [d, s] of Object.entries(D.schlaf)) zeilen.push([d, "", "Schlaf", "Schlaf", s.stunden ?? "", "h", "", "", "", "", `Qualität ${s.qualitaet ?? "-"}, Energie ${s.energie ?? "-"}`]);
  for (const [d, n] of Object.entries(D.schritte)) zeilen.push([d, "", "Schritte", "Schritte", n, "", "", "", "", "", ""]);
  zeilen.sort((a, b) => (a[0] === "Datum" ? -1 : b[0] === "Datum" ? 1 : (a[0] + a[1]).localeCompare(b[0] + b[1])));
  datei("﻿" + zeilen.map(z => z.map(q).join(";")).join("\r\n"), `100x100-${heuteIso()}.csv`, "text/csv"); toast("Tabelle gespeichert (Downloads)");
};
$("#e-md").onclick = () => { datei(obsidianText(), "Fortschritt (100 Liegestütze).md", "text/markdown"); toast("Notiz gespeichert – in den Vault-Ordner Projekte/100 Liegestütze legen"); };
function obsidianText() {
  const a = auswertung(D), x = xpAuswertung(D);
  const zeilen = ["---", "tags: [projekt, sport, liegestütze, automatisch]", `aktualisiert: ${heuteIso()}`, "---", "# 📈 Fortschritt (100 Liegestütze)", "",
    "> [!info] Aus der App Stützpunkt (100 Liegestütze) exportiert. Beim nächsten Export einfach ersetzen.", "",
    "| Fortschritt | |", "|---|---|",
    `| **Tag** | ${a.tagNr} von ${a.dauer} |`, `| **Geschafft** | ${a.geschafft} Tage |`, `| **Serie** | 🔥 ${a.serie} (Rekord ${a.besteSerie}) |`,
    `| **Gesamt** | ${tausender(a.gesamt)} von ${tausender(a.zielGesamt)} |`, `| **Bester Satz** | ${a.besterSatz || "–"} |`, `| **Level** | ${x.level} (${x.rang}, ${tausender(x.xp)} XP) |`,
    `| **Körper-Rang** | ${typeof rangAuswertung === "function" ? rangAuswertung(D).gesamt.text : "–"} |`,
    `| **Gewohnheit** | ${Math.round(a.gewohnheit * 100)} % |`, `| **Joker** | ${a.joker} übrig, ${a.jokerGenutzt}× genutzt |`,
    `| **Abzeichen** | ${typeof abzeichen === "function" ? ABZEICHEN.filter(z => abzeichen(D)[z.id]).map(z => `${z.icon} ${z.name}`).join(", ") || "noch keine" : "–"} |`,
    `| **Ziel erreicht** | ${a.ende ? datumLang(a.ende) : "geschafft 🏆"} |`, "",
    "Gehört zu [[100 Liegestütze]].", "", "## Tage", "| Tag | Datum | Liegestütze | Sätze | kcal | Schlaf | Gewicht |", "|---|---|---|---|---|---|---|"];
  for (const i of [...a.liste].reverse()) {
    const kcal = (D.essen[i.datum] || []).reduce((s, e) => s + (e.kcal || 0), 0);
    zeilen.push(`| ${i.nr} | ${datumDe(i.datum)} | ${i.summe}${i.geschafft ? " ✅" : i.pause ? " ⏸️" : ""} | ${i.saetze.length} | ${kcal ? tausender(kcal) : ""} | ${D.schlaf[i.datum]?.stunden ? zahlDe(D.schlaf[i.datum].stunden) + " h" : ""} | ${D.koerper[i.datum]?.gewicht ? zahlDe(D.koerper[i.datum].gewicht) + " kg" : ""} |`);
  }
  zeilen.push("", "---", "← [[100 Liegestütze]] · [[Übersicht]]", "");
  return zeilen.join("\n");
}

/* ================= Neue Version ================= */
const NEUIGKEITEN = [
  ["🧮", "Sätze zählen automatisch zum Plan", "Jeder Satz – mit Kamera, Nase oder +5/+10/+20 – zählt jetzt zum Wenn-Dann-Plan, in dessen Zeit du ihn machst. Der Knopf zeigt, wie viele noch fehlen (z. B. „12 von 20“). Was drüber ist, holt zuerst verpasste Pläne nach.", "2026.12.20-3"],
  ["⏰", "Wenn-Dann-Pläne nach Uhrzeit", "„Als Nächstes“ springt ab Mittag zur Mittagspause, ab 16 Uhr zum Feierabend und ab 21 Uhr zu „Vor dem Schlafen“ – auch wenn der Plan davor noch offen ist. Verpasste Pläne bleiben antippbar. Uhrzeiten änderst du unter ⚙ → Challenge → Wenn-Dann-Pläne.", "2026.12.20-2"],
  ["🏋️", "Übungsplan mit Hantelübungen", "Training → Weitere Übungen → „Übungen auswählen“: Hantel-, Band- und Ausgleichsübungen mit Anleitung. Sätze, Wiederholungen, Gewicht und Tage festlegen, dann jeden Satz abhaken. Zählt für XP und den Körper-Rang – gut für Rücken und hintere Schulter, die bei Liegestützen fast nichts abbekommen.", "2026.12.20-1"],
  ["☁️", "PC und Handy immer gleich", "⚙ → Konto und Abgleich → „Mit Google anmelden“, am besten zuerst auf dem Handy (da sind deine Daten), dann am PC. Danach ist alles überall sofort gleich, auch offline Eingetragenes wird nachgeholt. In der Woche holt ⟳ deine Google-Termine.", "2026.12.17-3"],
  ["📷", "Kamera zählt wieder", "Seit dem Planer-Update startete „Kamera zählt“ nicht mehr (ein Teil der Anzeige war versehentlich umbenannt). Ist repariert.", "2026.12.17-2"],
  ["🗓️", "Stützpunkt ist jetzt auch dein Planer", "Start → Heute: Top 3, To-dos, „Kopf frei“ und deine Termine von heute. Start → Woche: Kalender mit Zeitraster. Tipp einfach „Zahnarzt Di 16 Uhr“ oder „Gym Mo Mi Fr 7 Uhr“ – die App versteht das. Termine ziehen zum Verschieben.", "2026.12.17-1"],
  ["🔥", "Neuer Look „Glut“", "Fast schwarz mit orangem Leuchten, wie im Planer-Video. Die alten Looks (Tafel, Papier, Schwarz) gibt es weiter unter ⚙ → Darstellung.", "2026.12.17-1"],
  ["🖥️", "Für den PC gemacht", "Auf großen Bildschirmen: Menü oben, Start in drei Spalten, die ganze Woche auf einen Blick. In Edge oder Chrome unter Windows über „App installieren“ wie ein eigenes Programm.", "2026.12.17-1"],
  ["💪", "Die App heißt jetzt Stützpunkt", "Liegestütz + Stützpunkt: deine Basis für Training, Essen und Schlaf. Deine Daten und die Adresse bleiben gleich. Auf dem Startbildschirm ändert sich der Name von selbst oder nach erneutem Hinzufügen.", "2026.12.16-3"],
  ["📸", "Bilder bei den Rezepten", "Fast jedes Rezept hat jetzt ein Foto aus dem Koch-Wiki: das eigene Foto, ein Beispielbild eines ähnlichen Gerichts oder ein Foto der Hauptzutat. Was es ist, steht am Bild.", "2026.12.16-3"],
  ["🛒", "Einkaufswagen", "Im Rezept siehst du gleich die Zutaten. Häkchen setzen, „In den Einkaufswagen“ tippen. Der Einkaufswagen sortiert nach Gängen im Supermarkt, fasst gleiche Zutaten zusammen, lässt sich abhaken und teilen. Salz, Öl & Co. sind als Vorrat erst mal abgewählt.", "2026.12.16-3"],
  ["📚", "Über 6.200 Rezepte", "Essen → Rezepte: Jetzt sind über 6.200 Rezepte aus dem Koch-Wiki und dem Wikibooks-Kochbuch dabei. Die App schlägt die vor, die zu deinem Rest passen. Neu ist die Suche nach Gericht oder Zutat, z. B. „Hähnchen Reis“ oder „Linsen“. Bei jedem Rezept steht die Quelle.", "2026.12.16-2"],
  ["🎯", "Ziel für Eiweiß, Kohlenhydrate und Fett", "Unter ⚙ → Essen und Trinken stellst du kcal und Eiweiß ein, Kohlenhydrate und Fett rechnet die App aus (Fett 30 % nach DGE) – oder du trägst alles selbst ein. Auf der Essen-Seite siehst du, wie viel noch fehlt.", "2026.12.16-1"],
  ["👨‍🍳", "Rezepte, die zu deinem Rest passen", "Essen → Rezepte: 37 einfache Gerichte, sortiert danach, was heute noch fehlt – mit passender Portion, Einkaufsliste und „Gegessen – eintragen“. Mit Gemini-Schlüssel erfindet die KI auch Gerichte aus dem, was du da hast.", "2026.12.16-1"],
  ["🔤", "Schrift im KI-Feld lesbar", "Beim Beschreiben mit KI war die Schrift dunkel auf dunklem Grund. Jetzt ist sie hell (bzw. dunkel im hellen Thema).", "2026.12.16-1"],
  ["🏠", "Neue Startseite", "Beim Öffnen siehst du jetzt eine Übersicht: heutiger Stand, Kamera-Knopf, Wochenstreifen, was als Nächstes dran ist und Kacheln zu allen Bereichen. Kacheln lassen sich unter ⚙ → Seiten anpassen abwählen.", "2026.12.15-7"],
  ["🧭", "Weniger Unter-Reiter", "Unter-Reiter gibt es nur noch, wo die Seite sonst sehr lang wäre (Training und Verlauf). Essen und Körper sind wieder eine Seite, die Tipps erreichst du über die Startseite.", "2026.12.15-7"],
  ["🧭", "Übersichtlicher", "Jede Seite hat oben Unter-Reiter – keine endlos langen Seiten mehr. Tipps klappen auf, die Einstellungen sind nach Themen sortiert.", "2026.12.15-6"],
  ["🎨", "Neues Aussehen und mehr Einstellungen", "Hell, dunkel oder schwarz, Wochenstreifen, Kalorien-Ring und Symbole unten. Unter ⚙ lassen sich jetzt auch Spiel-Elemente, Animationen, Kreidestriche, Schnellknöpfe, Pausenzeiten, Pausenton und Wasser-Knöpfe einstellen.", "2026.12.15-6"],
  ["✏️", "Sätze ändern", "Zahl eines Satzes unter „Heute eingetragen“ antippen, um sie zu korrigieren. Bei der Kamera gibt es jetzt auch +1, falls sie einen verpasst.", "2026.12.15-6"],
  ["⚙️", "Mehr Einstellungen", "Pause-Timer startet auf Wunsch nach jedem Satz, Farbe und Schriftgröße, Startseite, Bereiche ausblenden, Töne und Sprechtempo, Kamera-Optionen, Max-Test-Abstand und Satzgröße.", "2026.12.15-5"],
  ["🏅", "Körper-Rang mit Muskel-Figur", "Unter Verlauf: Jeder Muskel hat einen Rang von Holz bis Titan – aus deinem besten Satz und wie viel du pro Woche trainierst. Muskel antippen zeigt, was bis zum nächsten Rang fehlt.", "2026.12.15-4"],
  ["🧗", "Klimmzüge und Rudern", "Neu unter Training → Übungen – für Rücken und Bizeps, die bei Liegestützen fast nichts abbekommen.", "2026.12.15-4"],
  ["🍽️", "Kalorien-Vorschläge beim Eintippen", "Schreib z. B. „Flasche Cola“ oder „2 Brezeln“ – die App schlägt Menge und Kalorien vor. Antippen übernimmt alles.", "2026.12.15-3"],
  ["✏️", "Einträge ändern und Kalorien nachtragen", "Tipp einen Essens-Eintrag an, um ihn zu ändern. Einträge ohne Kalorien zeigt die App oben mit Vorschlag zum Übernehmen.", "2026.12.15-3"],
  ["🤖", "Android-App mit Health Connect", "Unter ⚙ gibt es 100 × 100 als App – sie holt Schlaf und Schritte automatisch aus Samsung Health.", "2026.12.14-4"],
  ["📱", "Kamera zählt jetzt auch von vorne", "Handy ca. 1 m vor den Kopf auf den Boden stellen – die App erkennt selbst, ob sie von vorne oder von der Seite filmt.", "2026.12.14-3"],
  ["❄", "Joker für deine Serie", "Alle 7 geschafften Tage am Stück bekommst du einen Joker (höchstens 2). Fehlt mal ein Tag, rettet er automatisch deine Serie.", "2026.12.14-2"],
  ["⭕", "Tagesringe", "Liegestütze, Trinken und Eiweiß als Ringe auf der Startseite. Alle zu: +10 XP.", "2026.12.14-2"],
  ["✅", "Wochen-Quests", "Jeden Montag drei neue Aufgaben, je 50 XP.", "2026.12.14-2"],
  ["🏅", "Abzeichen", "19 Stück zum Sammeln – vom Frühaufsteher bis zur perfekten Woche.", "2026.12.14-2"],
  ["⏱️", "Workouts", "EMOM (jede Minute ein Satz) und „100 auf Zeit“ mit Pausenregel.", "2026.12.14-2"],
  ["📏", "Kamera achtet auf die Haltung", "Sagt Bescheid, wenn die Hüfte durchhängt oder der Po zu hoch ist, und misst dein Tempo.", "2026.12.14-2"],
  ["😴", "Tagesform", "Aus Schlaf und Energie – zeigt, ob heute ein guter Tag für den Max-Test ist.", "2026.12.14-2"],
  ["🔍", "Lebensmittel suchen", "Nach Namen bei Open Food Facts und in deinen eigenen Einträgen.", "2026.12.14-2"],
  ["⚖️", "Trendgewicht und echter Verbrauch", "Glättet die Schwankungen der Waage und rechnet aus deinen Daten aus, wie viel du wirklich verbrauchst.", "2026.12.14-2"],
  ["📊", "Bestwerte, Erkenntnisse, Gewohnheit", "Deine Rekorde, was deine Daten verraten und wie fest die Gewohnheit schon sitzt.", "2026.12.14-2"],
];
// Versionen vergleichen: "2026.12.17-4" → [2026, 12, 16, 3]
const versionTeile = v => String(v || "").split(/[.-]/).map(Number);
function versionNeuer(a, b) {
  const x = versionTeile(a), y = versionTeile(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
  return false;
}
// Nur zeigen, was seit der zuletzt gesehenen Version dazugekommen ist
const neuSeit = gesehen => NEUIGKEITEN.filter(n => !gesehen || versionNeuer(n[3], gesehen));
function neuigkeitenZeigen(liste) {
  $("#neu-liste").innerHTML = liste.map(([i, t, x]) => `<li><span class="ic">${i}</span><span><b>${esc(t)}</b>${esc(x)}</span></li>`).join("");
  oeffne("#d-neu"); merken("lz_version", APP_VERSION);
}
$("#neu-zu").onclick = () => $("#d-neu").close();
let updateGeprueft = 0;
async function updatePruefen() {                          // Neue Version auf dem Server? Dann Hinweis zum Neuladen.
  if (Date.now() - updateGeprueft < 60000) return; updateGeprueft = Date.now();
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" }); if (!r.ok) return;
    const j = await r.json(); $("#update").hidden = !(j.version && j.version !== APP_VERSION);
  } catch {}
}
$("#update").onclick = () => location.reload();

/* ================= Navigation und Start ================= */
function tab(t) {
  document.body.dataset.tab = t;
  $$("nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
  zeichne();
  if (location.hash !== "#" + t) history.replaceState(history.state, "", "#" + t);
  window.scrollTo(0, 0);
}
$$("nav button").forEach(b => b.onclick = () => tab(b.dataset.tab));
$("#lvl").onclick = () => tab("tage");
let groesseTimer;
window.addEventListener("resize", () => { clearTimeout(groesseTimer); groesseTimer = setTimeout(() => zeichne(), 250); });
function start() {
  darstellungAnwenden();
  const h = location.hash.slice(1);
  if (["start", "heute", "essen", "koerper", "tage", "tipps"].includes(h)) tab(h);
  else tab(["heute", "essen", "koerper", "tage"].includes(geraet.startseite) ? geraet.startseite : "start");
  zeichne();
  let letzterTag = heuteIso(), letzterPlan = planSignatur();
  setInterval(() => {   // neuer Tag oder ein Wenn-Dann-Plan ist jetzt dran → neu zeichnen
    if (heuteIso() !== letzterTag) { letzterTag = heuteIso(); letzterPlan = planSignatur(); gezeichnet = -1; zeichne(); }
    else if (planSignatur() !== letzterPlan) { letzterPlan = planSignatur(); zeichne(); }
  }, 30000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { gezeichnet = -1; zeichne(); updatePruefen(); } });
  setTimeout(updatePruefen, 4000);
  $("#e-android").hidden = !!NATIV || !/Android/i.test(navigator.userAgent);
  const gesehen = laden("lz_version", null);
  const kannteApp = HATTE_DATEN || !!navigator.serviceWorker?.controller;   // schon mal geöffnet (alter Service Worker aktiv)?
  if (gesehen !== APP_VERSION) {
    const neu = kannteApp ? neuSeit(gesehen) : [];
    if (neu.length) setTimeout(() => neuigkeitenZeigen(neu), 600); else merken("lz_version", APP_VERSION);
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  const p = new URLSearchParams(location.search).get("aktion");
  if (p === "kamera") kameraAuf("liegestuetz");
  if (p === "nase") zaehlerAuf();
  if (p === "scan") setTimeout(() => window.scannerAuf?.(), 300);
  if (p === "woche") { tab("start"); unterZeigen("p-start", "woche"); }
}
