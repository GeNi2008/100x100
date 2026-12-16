"use strict";
/* Essen und Trinken: Barcode (Open Food Facts), KI (Google Gemini), von Hand, Mahlzeiten, eigene Gerichte. */

const MAHLZEITEN = [["fruehstueck", "Frühstück"], ["mittag", "Mittagessen"], ["abend", "Abendessen"], ["snack", "Snacks"]];
function mahlzeitJetzt() {
  const j = new Date(), h = j.getHours() + j.getMinutes() / 60;
  return h < 10.5 ? "fruehstueck" : h < 14.5 ? "mittag" : h < 17.5 ? "snack" : h < 21.5 ? "abend" : "snack";
}
const summeVon = (liste, f) => liste.reduce((s, e) => s + (Number(e[f]) || 0), 0);
function tagesWerte(datum) {
  const l = D.essen[datum] || [];
  return { liste: l, kcal: summeVon(l, "kcal"), eiweiss: summeVon(l, "eiweiss"), kh: summeVon(l, "kh"), fett: summeVon(l, "fett"),
    trinken: summeVon(l.filter(e => e.art === "trinken" && e.einheit === "ml"), "menge") };
}
const istWasser = e => e.quelle === "wasser";
const rund = (n, st = 0) => Math.round(n * 10 ** st) / 10 ** st;

/* ================= Anzeige ================= */
RENDER.push(function zeichneEssen() {
  const e = D.einstellungen, w = tagesWerte(heuteIso());
  $("#kcal-zahl").textContent = tausender(w.kcal);
  $("#kcal-rest").textContent = e.kcalZiel ? (w.kcal <= e.kcalZiel ? `von ${tausender(e.kcalZiel)} kcal, noch ${tausender(e.kcalZiel - w.kcal)}` : `von ${tausender(e.kcalZiel)} kcal, ${tausender(w.kcal - e.kcalZiel)} drüber`) : "kcal heute";
  $("#kcal-balken i").style.width = `${e.kcalZiel ? Math.min(100, w.kcal / e.kcalZiel * 100) : 0}%`;
  $("#kcal-balken").hidden = !e.kcalZiel;
  const kc = Math.max(w.kcal, 1), zl = zieleJetzt();
  $("#makros").innerHTML = [["Eiweiß", w.eiweiss, zl.eiweiss, 4, "#e8604a"], ["Kohlenhydr.", w.kh, zl.kh, 4, "#86b9dc"], ["Fett", w.fett, zl.fett, 9, "#9fd39a"]]
    .map(([n, v, z, f, c]) => `<div><dt>${n}</dt><dd>${tausender(v)}<small> g${z ? ` / ${z}` : ""}</small></dd><i class="mbalken"><b style="width:${Math.min(100, z ? v / z * 100 : v * f / kc * 100).toFixed(0)}%;background:${c}"></b></i>${z ? `<small class="noch${v > z * 1.1 ? " drueber" : ""}">${v <= z ? `noch ${tausender(z - v)} g` : `${tausender(v - z)} g drüber`}</small>` : ""}</div>`).join("");
  $("#ziele-link").textContent = zl.kcal ? "Ziele ändern" : "Kalorien- und Nährwertziel setzen";
  zeichneVerbrauch();
  $("#trink-zahl").textContent = `${zahlDe(w.trinken / 1000, 2)} L`;
  $("#trink-rest").textContent = e.trinkZiel ? `von ${zahlDe(e.trinkZiel / 1000, 1)} L getrunken` : "getrunken";
  $("#trink-balken i").style.width = `${e.trinkZiel ? Math.min(100, w.trinken / e.trinkZiel * 100) : 0}%`;

  // Meine Gerichte
  $("#block-gerichte").hidden = !D.gerichte.length;
  $("#gerichte").innerHTML = D.gerichte.map(g => `<button data-gericht="${esc(g.id)}" title="Lange drücken zum Löschen">${g.rezept ? "📖 " : ""}${esc(g.name)} · ${tausender(g.kcal)}</button>`).join("");
  $$("#gerichte [data-gericht]").forEach(b => {
    const g = D.gerichte.find(x => x.id === b.dataset.gericht);
    b.onclick = () => { const rz = g.rezept && typeof rezeptNachName === "function" ? rezeptNachName(g.rezept) : null;
      if (rz) return rezeptOeffnen(rz, g.f || 1);
      eintragBogen({ name: g.name, menge: 1, einheit: "Portion", pro: { kcal: g.kcal, eiweiss: g.eiweiss, kh: g.kh, fett: g.fett },
      schnell: [["½ Portion", .5], ["1 Portion", 1], ["1½", 1.5], ["2 Portionen", 2]], quelle: "gericht", text: g.zutaten?.length ? `Enthält: ${g.zutaten.join(", ")}` : "" }); };
    b.oncontextmenu = ev => { ev.preventDefault(); if (confirm(`Gericht „${g.name}“ löschen?`)) loeschenMitRueckgaengig(g.id, "Gericht gelöscht"); };
  });

  // Zuletzt gegessen (ohne Wasser)
  const gesehen = new Set(), zuletzt = [];
  for (let i = 0; i < 30 && zuletzt.length < 10; i++) {
    for (const x of [...(D.essen[plusTage(heuteIso(), -i)] || [])].reverse()) {
      const k = x.name + "|" + x.einheit; if (istWasser(x) || gesehen.has(k)) continue;
      gesehen.add(k); zuletzt.push(x); if (zuletzt.length >= 10) break;
    }
  }
  $("#block-zuletzt").hidden = !zuletzt.length;
  $("#zuletzt").innerHTML = zuletzt.map((x, i) => `<button data-z="${i}">${esc(x.name)}</button>`).join("");
  $$("#zuletzt [data-z]").forEach(b => b.onclick = () => { const x = zuletzt[+b.dataset.z]; eintragBogen(vorlageAus(x)); });

  // Mahlzeiten
  const gestern = D.essen[plusTage(heuteIso(), -1)] || [];
  $("#mahlzeiten").innerHTML = MAHLZEITEN.map(([k, name]) => {
    const l = w.liste.filter(x => (x.mahlzeit || "snack") === k && !istWasser(x)), gl = gestern.filter(x => (x.mahlzeit || "snack") === k && !istWasser(x));
    return `<div class="mahlzeit"><div class="kopf"><h3>${name}</h3><span class="kc">${l.length ? tausender(summeVon(l, "kcal")) + " kcal" : ""}</span></div>
      <ul class="saetze">${l.length ? l.map(x => `<li><span class="name" role="button" tabindex="0" data-aendern="${esc(x.id)}" title="Antippen zum Ändern">${esc(x.name)}<small>${zahlDe(x.menge)} ${esc(x.einheit)}${x.eiweiss ? ` · ${tausender(x.eiweiss)} g Eiweiß` : ""}</small></span>
        <span class="kc${x.kcal > 0 || OHNE_KCAL_OK.test(normal(x.name)) ? "" : " fehlt"}">${x.kcal > 0 || OHNE_KCAL_OK.test(normal(x.name)) ? tausender(x.kcal || 0) : "?"}</span><button class="weg" data-essen-weg="${esc(x.id)}" aria-label="${esc(x.name)} löschen">×</button></li>`).join("")
        : `<li class="leer">Noch nichts.</li>`}</ul>
      <div class="aktion">${gl.length ? `<button class="textknopf" data-gestern="${k}">Wie gestern (${tausender(summeVon(gl, "kcal"))} kcal)</button>` : ""}
        ${l.length ? `<button class="textknopf" data-als-gericht="${k}">Als Gericht speichern</button>` : ""}</div></div>`;
  }).join("");
  $$("[data-essen-weg]").forEach(b => b.onclick = () => loeschenMitRueckgaengig(b.dataset.essenWeg, "Gelöscht"));
  $$("#mahlzeiten [data-aendern]").forEach(el => { el.onclick = () => eintragAendern(el.dataset.aendern); el.onkeydown = e => { if (e.key === "Enter") eintragAendern(el.dataset.aendern); }; });
  $$("[data-gestern]").forEach(b => b.onclick = () => {
    const k = b.dataset.gestern, l = gestern.filter(x => (x.mahlzeit || "snack") === k && !istWasser(x));
    for (const x of l) aktion({ typ: "essen", datum: heuteIso(), eintrag: Object.assign({}, x, { id: neueId(), zeit: jetztZeit(), mahlzeit: k }) });
    toast(`${l.length} ${l.length === 1 ? "Eintrag" : "Einträge"} von gestern übernommen`);
  });
  $$("[data-als-gericht]").forEach(b => b.onclick = () => {
    const l = w.liste.filter(x => (x.mahlzeit || "snack") === b.dataset.alsGericht && !istWasser(x));
    const name = (prompt("Name für das Gericht?", l.map(x => x.name).slice(0, 3).join(" + ")) || "").trim().slice(0, 60);
    if (!name) return;
    aktion({ typ: "gericht", gericht: { id: neueId(), name, kcal: rund(summeVon(l, "kcal")), eiweiss: rund(summeVon(l, "eiweiss"), 1), kh: rund(summeVon(l, "kh"), 1), fett: rund(summeVon(l, "fett"), 1), zutaten: l.map(x => x.name) } });
    toast(`Gericht „${name}“ gespeichert`);
  });

  zeichneWoche();
});

function zeichneVerbrauch() {                                // echter Verbrauch aus Essen und Gewichtstrend (wie MacroFactor)
  const v = verbrauch(D), e = D.einstellungen, box = $("#verbrauch");
  if (v.kcal) {
    const r = e.rechner || {}, plus = +(r.ziel || 0), vorschlag = Math.round((v.kcal + plus) / 10) * 10;
    const tr = trendGewicht(D), wo = tr?.proWoche;
    box.innerHTML = `<b>Dein echter Verbrauch: ca. ${tausender(v.kcal)} kcal am Tag.</b> Gerechnet aus ${v.essTage} Tagen Essen (Ø ${tausender(v.zufuhr)} kcal) und deinem Gewichtstrend${wo != null ? ` (${wo > 0 ? "+" : ""}${zahlDe(wo, 2)} kg pro Woche)` : ""}. Stimmt nur, wenn du an diesen Tagen alles einträgst.
      ${Math.abs(vorschlag - (e.kcalZiel || 0)) >= 100 ? `<div class="knopfzeile"><button class="textknopf" id="verbrauch-ziel">Ziel auf ${tausender(vorschlag)} kcal setzen${plus ? ` (${plus > 0 ? "+" : ""}${plus} für dein Ziel)` : ""}</button></div>` : ""}`;
    box.hidden = false;
    $("#verbrauch-ziel")?.addEventListener("click", () => {
      const alt = e.kcalZiel; aktion({ typ: "einstellungen", werte: { kcalZiel: vorschlag } });
      toast(`Kalorienziel: ${tausender(vorschlag)} kcal`, () => aktion({ typ: "einstellungen", werte: { kcalZiel: alt } }));
    });
  } else if (v.essTage >= 3) {
    box.innerHTML = `Bald rechnet die App aus, wie viel du <b>wirklich</b> verbrauchst: Dafür braucht sie in 3 Wochen mindestens 10 Tage mit Essen (jetzt ${v.essTage}) und 3 Wiegungen (jetzt ${v.wieg}).`;
    box.hidden = false;
  } else box.hidden = true;
}

function zeichneWoche() {
  const z = D.einstellungen.kcalZiel, tage = [...Array(7)].map((_, i) => plusTage(heuteIso(), i - 6)), werte = tage.map(t => tagesWerte(t));
  const max = Math.max(z || 0, 500, ...werte.map(v => v.kcal)) * 1.1, H = 140, W = breite($("#woche"), H), bw = W / 7;
  let svg = "";
  if (z) { const y = H - 20 - (H - 34) * z / max; svg += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" style="stroke:var(--band)" stroke-dasharray="5 5"/><text x="${W}" y="${y - 4}" fill="#f0c33c" font-size="11" text-anchor="end">Ziel ${tausender(z)}</text>`; }
  werte.forEach((v, i) => {
    const h = (H - 34) * v.kcal / max, x = i * bw + bw * .2;
    svg += `<rect x="${x}" y="${H - 20 - h}" width="${bw * .6}" height="${h}" rx="2" fill="${tage[i] === heuteIso() ? "#eceee4" : "#a9b8b1"}"/>`;
    if (v.kcal) svg += `<text x="${x + bw * .3}" y="${H - 24 - h}" fill="#a9b8b1" font-size="11" text-anchor="middle">${tausender(v.kcal)}</text>`;
    svg += `<text x="${x + bw * .3}" y="${H - 5}" fill="#6f827b" font-size="11" text-anchor="middle">${WT[new Date(zuMs(tage[i])).getUTCDay()]}</text>`;
  });
  $("#woche").innerHTML = svg;
}

/* ================= Eintragen (ein Bogen für alles) ================= */
let vorlage = null, handGeaendert = false;
function vorlageAus(x) {                                     // aus einem alten Eintrag wieder eine Vorlage machen
  const m = Number(x.menge) || 1, pro = {};
  for (const f of ["kcal", "eiweiss", "kh", "fett"]) pro[f] = (Number(x[f]) || 0) / m;
  return { name: x.name, menge: x.menge, einheit: x.einheit, pro, art: x.art, quelle: x.quelle === "barcode" ? "barcode" : "wieder", code: x.code };
}
function bogenFuellen(v) {
  vorlage = v; handGeaendert = false;
  $("#de-titel").textContent = v.titel || (v.art === "trinken" ? "Getränk eintragen" : "Eintragen");
  $("#de-text").textContent = v.text || "";
  $("#de-name").value = v.name || ""; $("#de-menge").value = v.menge ?? ""; $("#de-einheit").value = v.einheit || "g";
  $("#de-mahlzeit").value = v.mahlzeit || mahlzeitJetzt();
  $("#de-trinken").checked = v.art === "trinken";
  $("#de-schnell").innerHTML = (v.schnell || []).filter(s => s[1] > 0).map(([l, m]) => `<button type="button" data-m="${m}">${esc(l)}</button>`).join("");
  $$("#de-schnell [data-m]").forEach(b => b.onclick = () => { $("#de-menge").value = b.dataset.m; rechne(); });
  if (v.pro) rechne(); else for (const f of ["kcal", "eiweiss", "kh", "fett"]) $("#de-" + f).value = v[f] ?? "";
}
function eintragBogen(v) {
  bogenFuellen(v);
  $("#d-essen").returnValue = "";
  vorschlaegeLeeren();
  oeffne("#d-essen");
  if (!v.name) setTimeout(() => $("#de-name").focus(), 50);
  else if (v.vorschlagen) vorschlaegeZeigen(v.name);
}
// Vorschlag übernehmen: Werte und Menge ins offene Fenster, Mahlzeit und „ändern“ bleiben
function vorschlagUebernehmen(v) {
  const m = $("#de-mahlzeit").value, alt = vorlage || {};
  bogenFuellen(Object.assign({}, v, { mahlzeit: m, bearbeiten: alt.bearbeiten, titel: $("#de-titel").textContent,
    art: v.art || (alt.art === "trinken" ? "trinken" : undefined) }));
  vorschlaegeLeeren();
}
function rechne() {
  if (!vorlage?.pro || handGeaendert) return;
  const m = zahl($("#de-menge").value, 0, 100000);
  for (const f of ["kcal", "eiweiss", "kh", "fett"]) { const v = vorlage.pro[f]; $("#de-" + f).value = v == null || Number.isNaN(v) ? "" : rund(v * m, f === "kcal" ? 0 : 1); }
}
$("#de-menge").addEventListener("input", rechne);
for (const f of ["kcal", "eiweiss", "kh", "fett"]) $("#de-" + f).addEventListener("input", () => { handGeaendert = true; });
$("#de-einheit").addEventListener("change", () => { if ($("#de-einheit").value === "ml") $("#de-trinken").checked = true; });
$("#d-essen").addEventListener("close", () => {
  if ($("#d-essen").returnValue !== "ok" || !vorlage) return;
  const name = $("#de-name").value.trim().slice(0, 80);
  if (!name) return toast("Bitte einen Namen eingeben");
  const eintrag = { id: neueId(), zeit: jetztZeit(), mahlzeit: $("#de-mahlzeit").value, art: $("#de-trinken").checked ? "trinken" : "essen", name,
    menge: zahl($("#de-menge").value, 0, 100000), einheit: $("#de-einheit").value,
    kcal: rund(zahl($("#de-kcal").value, 0, 20000)), eiweiss: rund(zahl($("#de-eiweiss").value, 0, 2000), 1),
    kh: rund(zahl($("#de-kh").value, 0, 2000), 1), fett: rund(zahl($("#de-fett").value, 0, 2000), 1), quelle: vorlage.quelle || "hand" };
  if (vorlage.code) eintrag.code = vorlage.code;
  if (vorlage.bearbeiten) {                                  // bestehenden Eintrag ändern (Datum und Uhrzeit bleiben)
    const werte = Object.assign({}, eintrag); delete werte.id; delete werte.zeit;
    aktion({ typ: "essenAendern", id: vorlage.bearbeiten.id, werte });
    return toast(`${name} geändert`);
  }
  aktion({ typ: "essen", datum: heuteIso(), eintrag });
  vibrieren(25);
  toast(`${name} eingetragen`, () => aktion({ typ: "loeschen", id: eintrag.id }));
});
$("#btn-hand").onclick = () => eintragBogen({ name: "", menge: 100, einheit: "g", quelle: "hand" });
$("#btn-getraenk").onclick = () => eintragBogen({ titel: "Getränk eintragen", name: "", menge: 330, einheit: "ml", art: "trinken", quelle: "hand",
  text: "Tipp: Flaschen und Dosen gehen auch mit dem Barcode-Scanner.", schnell: [["0,2 L", 200], ["0,33 L", 330], ["0,5 L", 500], ["1 L", 1000]] });
$$("[data-wasser]").forEach(b => b.onclick = () => {
  const ml = +b.dataset.wasser, eintrag = { id: neueId(), zeit: jetztZeit(), mahlzeit: mahlzeitJetzt(), art: "trinken", name: "Wasser", menge: ml, einheit: "ml", kcal: 0, eiweiss: 0, kh: 0, fett: 0, quelle: "wasser" };
  aktion({ typ: "essen", datum: heuteIso(), eintrag }); vibrieren(20);
  toast(`${ml} ml Wasser`, () => aktion({ typ: "loeschen", id: eintrag.id }));
});

/* ================= Barcode: Kamera + Open Food Facts ================= */
let scanStream = null, scanLauf = false, detector = null, zxLeser = null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function skriptLaden(src) { return new Promise((ok, fehler) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fehler; document.head.appendChild(s); }); }
async function scannerAuf() {
  $("#scanner").classList.add("an"); $("#s-code").value = ""; $("#s-status").textContent = "Kamera startet …";
  history.pushState({ overlay: 1 }, "");
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch { $("#s-status").textContent = "Keine Kamera erlaubt – Nummer unter dem Strichcode eintippen."; return; }
  const v = $("#s-video"); v.srcObject = scanStream; await v.play().catch(() => {});
  if (!detector && "BarcodeDetector" in window) {
    try { const f = await BarcodeDetector.getSupportedFormats(); const w = ["ean_13", "ean_8", "upc_a", "upc_e"].filter(x => f.includes(x)); if (w.length) detector = new BarcodeDetector({ formats: w }); } catch {}
  }
  if (!detector && !zxLeser) {
    try {
      if (!window.ZXing) await skriptLaden("zx/zxing.min.js");
      const hints = new Map(); hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E]);
      hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
      zxLeser = new ZXing.MultiFormatReader(); zxLeser.setHints(hints);
    } catch { $("#s-status").textContent = "Scanner konnte nicht laden – Nummer eintippen."; return; }
  }
  $("#s-status").textContent = "Strichcode in den Rahmen halten";
  scanLauf = true; scanSchleife();
}
async function scanSchleife() {
  const v = $("#s-video"), c = document.createElement("canvas"), ctx = c.getContext("2d", { willReadFrequently: true });
  while (scanLauf) {
    let code = null;
    if (v.readyState >= 2 && v.videoWidth) {
      try {
        if (detector) { const r = await detector.detect(v); if (r.length) code = r[0].rawValue; }
        else {
          const w = v.videoWidth, h = v.videoHeight, cw = Math.round(w * .84), ch = Math.round(h * .5);
          c.width = cw; c.height = ch; ctx.drawImage(v, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
          try { code = zxLeser.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch {}
        }
      } catch {}
    }
    if (code && /^\d{8,14}$/.test(code)) { vibrieren(60); piep(.12, 1200); scannerZu(); produktSuchen(code); return; }
    await sleep(detector ? 150 : 90);
  }
}
function scannerZu() {
  scanLauf = false; scanStream?.getTracks().forEach(t => t.stop()); scanStream = null;
  $("#scanner").classList.remove("an");
  if (history.state?.overlay) history.back();
}
window.scannerAuf = scannerAuf;
$("#btn-scan").onclick = scannerAuf;
$("#s-zu").onclick = scannerZu;
$("#s-suchen").onclick = () => { const c = $("#s-code").value.replace(/\D/g, ""); if (c.length < 8) return toast("Die Nummer hat 8 oder 13 Ziffern"); scannerZu(); produktSuchen(c); };
$("#s-code").addEventListener("keydown", e => { if (e.key === "Enter") $("#s-suchen").click(); });

function produktNormal(p) {
  const n = p.nutriments || {};
  const kcal = n["energy-kcal_100g"] ?? (n["energy_100g"] != null ? n["energy_100g"] / 4.184 : null);
  const menge = String(p.quantity || "");
  const fluessig = p.product_quantity_unit === "ml" || /\d\s*(ml|cl|l)\b/i.test(menge);
  const marke = String(Array.isArray(p.brands) ? p.brands[0] || "" : p.brands || "").split(",")[0].replace(/^[a-z]{2}:/, "").trim();
  return { name: String(p.product_name_de || p.product_name || p.generic_name || "").trim(), marke: marke && marke[0].toUpperCase() + marke.slice(1),
    kcal, eiweiss: n.proteins_100g ?? null, kh: n.carbohydrates_100g ?? null, fett: n.fat_100g ?? null, zucker: n.sugars_100g ?? null,
    portion: Number(p.serving_quantity) || 0, packung: Number(p.product_quantity) || 0, fluessig, menge, nutri: p.nutriscore_grade || "" };
}
async function produktSuchen(code) {
  const cache = laden("lz_produkte", {});
  let p = cache[code] && Date.now() - cache[code].t < 60 * TAG_MS ? cache[code].p : null;
  if (!p) {
    toast("Suche Produkt …");
    try {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,product_name_de,generic_name,brands,nutriments,serving_quantity,product_quantity,product_quantity_unit,quantity,nutriscore_grade`);
      const j = await r.json();
      if (!j.product || j.status === 0) {
        return eintragBogen({ titel: "Produkt nicht gefunden", name: "", menge: 100, einheit: "g", code, quelle: "hand",
          text: `Barcode ${code} ist bei Open Food Facts nicht drin. Trag es von Hand ein – oder fotografier die Nährwerttabelle (Foto KI).` });
      }
      p = produktNormal(j.product);
      cache[code] = { t: Date.now(), p };
      const schluessel = Object.keys(cache); if (schluessel.length > 300) delete cache[schluessel[0]];
      merken("lz_produkte", cache);
    } catch {
      return eintragBogen({ titel: "Keine Verbindung", name: "", menge: 100, einheit: "g", code, quelle: "hand", text: "Ohne Internet kann die App das Produkt nicht nachschlagen. Trag es von Hand ein." });
    }
  }
  zeigeProdukt(p, code);
}
function zeigeProdukt(p, code) { eintragBogen(produktVorlage(p, code)); }
function produktVorlage(p, code) {
  const e = p.fluessig ? "ml" : "g", hatWerte = p.kcal != null;
  const teile = [];
  if (hatWerte) teile.push(`Pro 100 ${e}: ${tausender(p.kcal)} kcal, ${zahlDe(p.eiweiss ?? 0)} g Eiweiß, ${zahlDe(p.kh ?? 0)} g KH, ${zahlDe(p.fett ?? 0)} g Fett.`);
  else teile.push("Für dieses Produkt sind keine Nährwerte hinterlegt – Werte von der Packung eintragen oder Nährwerttabelle fotografieren (Foto KI).");
  if (p.nutri && /^[a-e]$/.test(p.nutri)) teile.push(`Nutri-Score ${p.nutri.toUpperCase()}.`);
  if (p.zucker != null && p.zucker >= (p.fluessig ? 5 : 15)) teile.push(`Viel Zucker: ${zahlDe(p.zucker)} g pro 100 ${e}.`);
  return ({ titel: p.name || "Produkt", name: [p.name, p.marke && !p.name.includes(p.marke) ? `(${p.marke})` : ""].filter(Boolean).join(" ") || `Produkt ${code}`,
    menge: p.portion || (p.fluessig && p.packung && p.packung <= 1000 ? p.packung : 100), einheit: e, art: p.fluessig ? "trinken" : "essen",
    pro: hatWerte ? { kcal: p.kcal / 100, eiweiss: (p.eiweiss ?? 0) / 100, kh: (p.kh ?? 0) / 100, fett: (p.fett ?? 0) / 100 } : null,
    schnell: [[`Portion (${zahlDe(p.portion)} ${e})`, p.portion], [`100 ${e}`, 100], [`Packung (${zahlDe(p.packung)} ${e})`, p.packung]],
    quelle: "barcode", code, text: teile.join(" ") });
}

/* ================= KI: Foto oder Beschreibung (Google Gemini) ================= */
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const KI_AUFTRAG = `Du schätzt Nährwerte für eine Ernährungs-App in Deutschland. AUFGABE
Gib für jedes erkennbare Lebensmittel oder Getränk an: name (deutsch, kurz), menge (Zahl), einheit ("g" oder "ml"), kcal, eiweiss, kh, fett (Gramm, jeweils für die ganze Menge), art ("essen" oder "trinken").
Ist eine Nährwerttabelle oder Verpackung zu sehen, nutze deren Werte und nimm eine übliche Portion.
Antworte nur mit JSON in genau dieser Form: {"gerichte":[{"name":"","menge":0,"einheit":"g","kcal":0,"eiweiss":0,"kh":0,"fett":0,"art":"essen"}],"hinweis":"ein kurzer Satz auf Deutsch, was unsicher ist"}
Wenn nichts Essbares zu sehen oder beschrieben ist: {"gerichte":[],"hinweis":"..."}`;
async function geminiModell(key, neu) {
  let m = laden("lz_gemini_modell", "");
  if (m && !neu) return m;
  const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  if ([400, 401, 403].includes(r.status)) throw new Error("schluessel");
  if (!r.ok) throw new Error("netz");
  const j = await r.json();
  const namen = (j.models || []).filter(x => (x.supportedGenerationMethods || []).includes("generateContent")).map(x => x.name.replace(/^models\//, ""))
    .filter(n => /^gemini-[\d.]+-flash/.test(n) && !/(image|tts|live|audio|embed|thinking|exp|robot|computer|native)/.test(n));
  const wert = n => parseFloat(n.match(/gemini-([\d.]+)/)[1]) * 10 - (/preview/.test(n) ? 8 : 0) - (/lite/.test(n) ? 1.5 : 0) - (/-\d{2,}/.test(n.replace(/gemini-[\d.]+/, "")) ? .5 : 0);
  namen.sort((a, b) => wert(b) - wert(a));
  m = namen[0] || "gemini-2.5-flash"; merken("lz_gemini_modell", m);
  return m;
}
async function gemini(parts) {
  const key = laden("lz_gemini_key", ""); if (!key) throw new Error("schluessel");
  for (let versuch = 0; versuch < 2; versuch++) {
    const modell = await geminiModell(key, versuch > 0);
    const r = await fetch(`${GEMINI}/models/${modell}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } }) });
    if (r.status === 404 && versuch === 0) { merken("lz_gemini_modell", ""); continue; }
    if (r.status === 429) throw new Error("limit");
    if ([400, 401, 403].includes(r.status)) { const t = await r.text(); throw new Error(/api.?key|permission|unauth/i.test(t) ? "schluessel" : "anfrage"); }
    if (!r.ok) throw new Error("netz");
    const j = await r.json();
    const text = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
    const m = text.match(/\{[\s\S]*\}/); if (!m) throw new Error("antwort");
    return JSON.parse(m[0]);
  }
  throw new Error("netz");
}
const KI_FEHLER = { schluessel: "Der Gemini-Schlüssel stimmt nicht. ⚙ → Gemini-Schlüssel ändern.", limit: "Gerade zu viele Anfragen – in einer Minute nochmal probieren.",
  netz: "Keine Verbindung zu Gemini. Internet an?", antwort: "Die KI hat keine brauchbare Antwort geliefert. Nochmal probieren.", anfrage: "Die Anfrage ging nicht – anderes Foto probieren." };

let kiModus = "foto", kiBild = null, kiErgebnis = [];
function kiTeile(start, ergebnis, schluessel) { $("#ki-start").hidden = !start; $("#ki-ergebnis").hidden = !ergebnis; $("#ki-schluessel").hidden = !schluessel; }
function kiAuf(modus) {
  if (!laden("lz_gemini_key", "")) return kiSchluesselBogen(modus);
  kiModus = modus; kiBild = null; kiErgebnis = [];
  $("#ki-titel").textContent = modus === "foto" ? "Foto (KI)" : "Beschreiben (KI)";
  $("#ki-foto-teil").hidden = modus !== "foto";
  $("#ki-bild").style.display = "none"; $("#ki-text").value = "";
  $("#ki-text").placeholder = modus === "foto" ? "Zusatzinfo, optional (z. B. „große Portion“, „mit Sahne“)" : "Was hast du gegessen oder getrunken? Z. B. „2 Brezeln mit Butter und ein Radler“";
  $("#ki-los").disabled = false; $("#ki-los").textContent = "Schätzen lassen";
  kiTeile(true, false, false); oeffne("#d-ki");
}
let nachSchluessel = null;
function kiSchluesselBogen(danach) {
  nachSchluessel = danach || null; $("#ki-titel").textContent = "KI einrichten"; $("#ki-key").value = laden("lz_gemini_key", "");
  kiTeile(false, false, true); oeffne("#d-ki");
}
$("#ki-key-abbruch").onclick = () => $("#d-ki").close();
$("#ki-key-ok").onclick = async () => {
  const key = $("#ki-key").value.trim();
  if (!key) { merken("lz_gemini_key", ""); $("#d-ki").close(); return toast("Schlüssel entfernt"); }
  $("#ki-key-ok").disabled = true; $("#ki-key-ok").textContent = "Prüfe …";
  try { merken("lz_gemini_key", key); merken("lz_gemini_modell", ""); const m = await geminiModell(key, true); toast(`Schlüssel passt (${m})`);
    $("#d-ki").close(); if (nachSchluessel) kiAuf(nachSchluessel);
  } catch (e) { toast(KI_FEHLER[e.message] || "Prüfen ging nicht."); if (e.message === "schluessel") merken("lz_gemini_key", ""); }
  $("#ki-key-ok").disabled = false; $("#ki-key-ok").textContent = "Speichern";
};
$("#btn-ki-foto").onclick = () => kiAuf("foto");
$("#btn-ki-text").onclick = () => kiAuf("text");
$("#ki-aufnehmen").onclick = () => $("#ki-datei").click();
$("#ki-datei").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try { kiBild = await bildVerkleinern(f, 1024, .82); $("#ki-bild").src = "data:image/jpeg;base64," + kiBild; $("#ki-bild").style.display = "block"; }
  catch { toast("Das Foto ließ sich nicht öffnen."); }
};
async function bildVerkleinern(datei, max, q) {
  const bmp = await createImageBitmap(datei), f = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return c.toDataURL("image/jpeg", q).split(",")[1];
}
$("#ki-abbruch").onclick = () => $("#d-ki").close();
$("#ki-los").onclick = async () => {
  const text = $("#ki-text").value.trim();
  if (kiModus === "foto" && !kiBild) return toast("Erst ein Foto machen");
  if (kiModus === "text" && text.length < 3) return toast("Kurz beschreiben, was es war");
  const auftrag = kiModus === "foto" ? KI_AUFTRAG.replace("AUFGABE", "Schätze, was auf dem Foto zu sehen ist." + (text ? ` Zusatzinfo: ${text}` : ""))
    : KI_AUFTRAG.replace("AUFGABE", `Beschreibung: „${text}“`);
  const parts = [{ text: auftrag }]; if (kiModus === "foto") parts.push({ inline_data: { mime_type: "image/jpeg", data: kiBild } });
  $("#ki-los").disabled = true; $("#ki-los").innerHTML = '<span class="lade"></span>Schätzt …';
  try {
    const j = await gemini(parts);
    kiErgebnis = (Array.isArray(j.gerichte) ? j.gerichte : []).slice(0, 12).map(g => ({
      an: true, name: String(g.name || "Unbekannt").slice(0, 80), menge: zahl(g.menge, 0, 5000), basis: zahl(g.menge, 0, 5000) || 1,
      einheit: g.einheit === "ml" ? "ml" : "g", art: g.art === "trinken" ? "trinken" : "essen",
      werte: { kcal: zahl(g.kcal, 0, 10000), eiweiss: zahl(g.eiweiss, 0, 1000), kh: zahl(g.kh, 0, 1000), fett: zahl(g.fett, 0, 1000) } }));
    $("#ki-hinweis").textContent = j.hinweis ? String(j.hinweis).slice(0, 300) : "";
    if (!kiErgebnis.length) { toast(j.hinweis ? String(j.hinweis).slice(0, 120) : "Nichts Essbares erkannt."); }
    else { zeigeKiErgebnis(); kiTeile(false, true, false); }
  } catch (e) { toast(KI_FEHLER[e.message] || "Das hat nicht geklappt."); }
  $("#ki-los").disabled = false; $("#ki-los").textContent = "Schätzen lassen";
};
function kiWerte(g) { const f = g.basis ? g.menge / g.basis : 1, o = {}; for (const k in g.werte) o[k] = g.werte[k] * f; return o; }
function zeigeKiErgebnis() {
  $("#ki-liste").innerHTML = kiErgebnis.map((g, i) => { const w = kiWerte(g);
    return `<li><input type="checkbox" data-ki-an="${i}" ${g.an ? "checked" : ""} aria-label="${esc(g.name)} eintragen">
      <span>${esc(g.name)}<small>${tausender(w.kcal)} kcal · ${zahlDe(w.eiweiss)} g Eiweiß</small></span>
      <input type="number" inputmode="decimal" data-ki-menge="${i}" value="${g.menge}" aria-label="Menge in ${g.einheit}"></li>`; }).join("");
  const s = kiErgebnis.filter(g => g.an).reduce((a, g) => a + kiWerte(g).kcal, 0);
  $("#ki-summe").innerHTML = `${tausender(s)} kcal <small>Mengen in g oder ml, zum Anpassen antippen</small>`;
  $$("[data-ki-an]").forEach(c => c.onchange = () => { kiErgebnis[+c.dataset.kiAn].an = c.checked; zeigeKiErgebnis(); });
  $$("[data-ki-menge]").forEach(c => c.onchange = () => { kiErgebnis[+c.dataset.kiMenge].menge = zahl(c.value, 0, 5000); zeigeKiErgebnis(); });
}
$("#ki-zurueck").onclick = () => kiTeile(true, false, false);
$("#ki-eintragen").onclick = () => {
  const ids = [];
  for (const g of kiErgebnis.filter(x => x.an)) {
    const w = kiWerte(g), id = neueId(); ids.push(id);
    aktion({ typ: "essen", datum: heuteIso(), eintrag: { id, zeit: jetztZeit(), mahlzeit: mahlzeitJetzt(), art: g.art, name: g.name, menge: g.menge, einheit: g.einheit,
      kcal: rund(w.kcal), eiweiss: rund(w.eiweiss, 1), kh: rund(w.kh, 1), fett: rund(w.fett, 1), quelle: "ki" } });
  }
  $("#d-ki").close();
  if (ids.length) toast(`${ids.length} ${ids.length === 1 ? "Eintrag" : "Einträge"} gespeichert`, () => ids.forEach(id => aktion({ typ: "loeschen", id })));
};

/* ================= Suchen: eigene Einträge und Open Food Facts ================= */
const normal = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
let suchTreffer = [];
function eigeneTreffer(q) {
  const woerter = normal(q).split(/\s+/).filter(Boolean); if (!woerter.length) return [];
  const passt = name => { const n = normal(name); return woerter.every(w => n.includes(w)); };
  const out = [], gesehen = new Set();
  for (const g of D.gerichte) if (passt(g.name)) { out.push({ art: "gericht", name: g.name, info: "Mein Gericht", kcal: g.kcal, g }); gesehen.add(normal(g.name)); }
  const tage = Object.keys(D.essen).sort().reverse();
  for (const t of tage) for (const x of [...D.essen[t]].reverse()) {
    const k = normal(x.name) + "|" + x.einheit;
    if (istWasser(x) || gesehen.has(k) || !passt(x.name)) continue;
    gesehen.add(k); out.push({ art: "eintrag", name: x.name, info: `${zahlDe(x.menge)} ${x.einheit} · zuletzt ${datumDe(t)}`, kcal: x.kcal, x });
    if (out.length >= 8) return out;
  }
  for (const [code, c] of Object.entries(laden("lz_produkte", {}))) {
    const p = c.p; if (!p?.name || gesehen.has(normal(p.name) + "|p") || !passt(p.name + " " + p.marke)) continue;
    gesehen.add(normal(p.name) + "|p"); out.push({ art: "produkt", name: p.name, info: [p.marke, "gescannt"].filter(Boolean).join(" · "), kcal100: p.kcal, p, code });
    if (out.length >= 8) break;
  }
  return out.slice(0, 8);
}
function zeigeTreffer(ul, liste, leer) {
  ul.innerHTML = liste.length ? liste.map((t, i) => `<li><button data-t="${esc(ul.id)}:${i}"><span class="n">${esc(t.name)}</span>
    <span class="k">${t.kcal != null ? `${tausender(t.kcal)} kcal` : t.kcal100 != null ? `${tausender(t.kcal100)}<small style="display:inline;font-family:var(--text);font-weight:400"> /100</small>` : "–"}</span><small>${esc(t.info || "")}</small></button></li>`).join("")
    : (leer ? `<li class="leer">${leer}</li>` : "");
  ul.querySelectorAll("[data-t]").forEach(b => b.onclick = () => {
    const t = liste[+b.dataset.t.split(":")[1]]; $("#d-suche").close();
    if (t.art === "gericht") eintragBogen({ name: t.g.name, menge: 1, einheit: "Portion", pro: { kcal: t.g.kcal, eiweiss: t.g.eiweiss, kh: t.g.kh, fett: t.g.fett }, schnell: [["½ Portion", .5], ["1 Portion", 1], ["1½", 1.5], ["2 Portionen", 2]], quelle: "gericht" });
    else if (t.art === "eintrag") eintragBogen(vorlageAus(t.x));
    else zeigeProdukt(t.p, t.code);
  });
}
function sucheAuf() {
  $("#su-text").value = ""; $("#su-eigen").innerHTML = ""; $("#su-off").innerHTML = ""; $("#su-status").textContent = "";
  $("#su-eigen-titel").hidden = true; $("#su-off-titel").hidden = true;
  oeffne("#d-suche"); setTimeout(() => $("#su-text").focus(), 60);
}
$("#su-text").addEventListener("input", () => {
  const l = eigeneTreffer($("#su-text").value); $("#su-eigen-titel").hidden = !l.length; zeigeTreffer($("#su-eigen"), l);
});
$("#su-text").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); offSuchen(); } });
$("#su-los").onclick = () => offSuchen();
let sucheLaeuft = null;
async function offSuchen() {
  const q = $("#su-text").value.trim(); if (q.length < 2) return toast("Mindestens 2 Buchstaben");
  if (sucheLaeuft) sucheLaeuft.abort(); const ctrl = sucheLaeuft = new AbortController();
  $("#su-off-titel").hidden = false; $("#su-off").innerHTML = ""; $("#su-status").innerHTML = '<span class="lade"></span>Suche bei Open Food Facts …';
  const felder = "code,product_name,product_name_de,generic_name,brands,nutriments,serving_quantity,product_quantity,product_quantity_unit,quantity,nutriscore_grade";
  const holen = async url => {                             // mit 8 Sekunden Zeitlimit pro Versuch
    const t = new AbortController(), uhrAb = setTimeout(() => t.abort(), 8000), weiter = () => t.abort();
    ctrl.signal.addEventListener("abort", weiter);
    try { const r = await fetch(url, { signal: t.signal }); if (!r.ok) throw new Error(r.status === 429 || r.status === 503 ? "limit" : "netz"); return await r.json(); }
    catch (e) { if (ctrl.signal.aborted) throw e; throw e.name === "AbortError" ? new Error("netz") : e; }
    finally { clearTimeout(uhrAb); ctrl.signal.removeEventListener("abort", weiter); }
  };
  try {
    // Erst die neue, schnelle Suche, dann die alte; Open Food Facts ist manchmal überlastet, deshalb bis zu 4 Versuche
    const neue = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=de&page_size=24&fields=${felder}`;
    const alte = `https://de.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&fields=${felder}`;
    let produkte = null, fehler = null;
    for (const [i, url] of [neue, alte, neue, alte].entries()) {
      if (i === 2) { $("#su-status").innerHTML = '<span class="lade"></span>Open Food Facts antwortet gerade schlecht – noch ein Versuch …'; await sleep(1500); }
      try { const j = await holen(url); produkte = i % 2 ? j.products : j.hits; if (Array.isArray(produkte)) break; produkte = null; }
      catch (e) { if (ctrl.signal.aborted) throw e; fehler = e; }
    }
    if (!produkte) throw fehler || new Error("netz");
    const liste = (produkte || []).map(p => ({ p: produktNormal(p), code: p.code })).filter(x => x.p.name && x.code)
      .sort((a, b) => (b.p.kcal != null) - (a.p.kcal != null)).slice(0, 15)
      .map(x => ({ art: "produkt", name: x.p.name, info: [x.p.marke, x.p.menge, x.p.kcal == null ? "ohne Nährwerte" : ""].filter(Boolean).join(" · "), kcal100: x.p.kcal, p: x.p, code: x.code }));
    const cache = laden("lz_produkte", {});
    for (const x of liste) cache[x.code] = { t: Date.now(), p: x.p };
    const k = Object.keys(cache); while (k.length > 300) delete cache[k.shift()];
    merken("lz_produkte", cache);
    zeigeTreffer($("#su-off"), liste, "Nichts gefunden. Anders schreiben, Marke dazu, oder von Hand eintragen.");
    $("#su-status").textContent = liste.length ? "kcal pro 100 g bzw. 100 ml. Daten: Open Food Facts (freie Datenbank)." : "";
  } catch (e) {
    if (ctrl.signal.aborted) return;
    $("#su-status").textContent = navigator.onLine === false ? "Kein Internet – suchen geht nur online. Deine eigenen Einträge oben gehen trotzdem."
      : "Open Food Facts ist gerade nicht erreichbar oder überlastet. In einer Minute nochmal – oder den Barcode scannen.";
  } finally { if (sucheLaeuft === ctrl) sucheLaeuft = null; }
}
$("#btn-suche").onclick = sucheAuf;
$("#su-zu").onclick = () => $("#d-suche").close();

/* ================= Vorschläge beim Eintippen (Eintragen und Ändern) =================
   Quellen: deine eigenen Einträge und Gerichte, die eingebaute Grundliste (lebensmittel.js, geht offline) und Open Food Facts. */
const PORTIONSWOERTER = { flasche: "flasche", flaschen: "flasche", dose: "dose", dosen: "dose", glas: "glas", glaeser: "glas", tasse: "tasse", tassen: "tasse",
  becher: "becher", scheibe: "scheibe", scheiben: "scheibe", stueck: "stueck", stuck: "stueck", kugel: "kugel", kugeln: "kugel", tuete: "tuete", tueten: "tuete",
  tafel: "tafel", riegel: "riegel", portion: "portion", portionen: "portion", teller: "teller", mass: "mass", shot: "shot", schale: "schale", packung: "packung",
  handvoll: "handvoll", paar: "paar", filet: "filet", el: "el", tl: "tl", halbe: "halbe" };
const FUELLWOERTER = new Set(["mit", "und", "ohne", "von", "vom", "der", "die", "das", "dem", "den", "im", "in", "am", "zu", "zum", "auf", "aus", "kleine", "kleiner", "kleines", "grosse", "grosser", "grosses", "bisschen", "etwas", "noch"]);
const ZAHLWOERTER = { ein: 1, eine: 1, einen: 1, einer: 1, zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6 };
function anfrageLesen(text) {
  let t = normal(text).replace(/(\d),(\d)/g, "$1.$2").replace(/\b(3|drei) im (weggla|weckla|weggle|brotla)\b/g, "dreiimweggla");
  const a = { woerter: [], anzahl: 1, menge: null, einheit: null, portion: null };
  t = t.replace(/(\d+(?:\.\d+)?)\s*(ml|l|liter|cl|g|gramm|kg)(?![a-z])/g, (_, z, e) => {
    const n = parseFloat(z);
    a.menge = e === "l" || e === "liter" || e === "kg" ? n * 1000 : e === "cl" ? n * 10 : n;
    a.einheit = ["ml", "l", "liter", "cl"].includes(e) ? "ml" : "g"; return " ";
  });
  for (let w of t.split(/[^a-z0-9.]+/).filter(Boolean)) {
    if (/^\d+$/.test(w) && +w >= 1 && +w <= 20) { a.anzahl = +w; continue; }
    if (ZAHLWOERTER[w]) { a.anzahl = ZAHLWOERTER[w]; continue; }
    if (PORTIONSWOERTER[w]) { a.portion = PORTIONSWOERTER[w]; continue; }
    if (FUELLWOERTER.has(w) || w.length < 2) continue;
    // zusammengesetzt, z. B. „colaflasche“ oder „flaschecola“ (aber nicht, wenn es das Wort so gibt, z. B. „schokoriegel“)
    if (!listenWoerter().has(w)) for (const p of ["flasche", "dose", "glas", "tasse", "becher", "scheibe", "kugel", "tuete", "tafel", "riegel", "portion", "teller"]) {
      if (w.length > p.length + 2 && (w.endsWith(p) || w.startsWith(p))) { a.portion = p; w = w.endsWith(p) ? w.slice(0, -p.length) : w.slice(p.length); break; }
    }
    a.woerter.push(w);
  }
  return a;
}
let LISTENWOERTER = null;
function listenWoerter() {                                 // alle Namen und Stichwörter der Grundliste als einzelne Wörter
  if (!LISTENWOERTER) { LISTENWOERTER = new Set(); for (const it of GRUNDLISTE) for (const w of normal(it.n + " " + it.a).split(/[^a-z0-9]+/)) if (w.length >= 3) LISTENWOERTER.add(w); }
  return LISTENWOERTER;
}
// Grundliste durchsuchen, beste zuerst
function listenTreffer(text, trinkenZuerst = false, max = 4) {
  const a = anfrageLesen(text); if (!a.woerter.length || typeof GRUNDLISTE === "undefined") return [];
  // Wort passt zu einem Stichwort: gleich, angefangen („scho“ → schokolade) oder als Teil eines zusammengesetzten Worts.
  // Bei zusammengesetzten Wörtern zählt im Deutschen das Ende („Erdbeerjoghurt“ ist ein Joghurt, „Spezialsuppe“ kein Spezi);
  // vorne nur, wenn der Rest selbst ein bekanntes Wort ist („Käsebrot“ = Käse + Brot).
  const passt = (w, k) => k === w || (w.length >= 3 && k.startsWith(w)) || (k.length >= 4 && w.length > k.length &&
    (w.endsWith(k) || (w.startsWith(k) && listenWoerter().has(w.slice(k.length)))));
  // Mehrzahl und Endungen: „Brezeln“ → brezel, „Bananen“ → banane, „Eier“ → ei
  const formen = w => [w, ...["en", "n", "s", "e", "er"].filter(e => w.length - e.length >= 2 && w.endsWith(e)).map(e => w.slice(0, -e.length))];
  const out = [];
  for (const it of GRUNDLISTE) {
    const nameN = normal(it.n), nameW = nameN.split(/[^a-z0-9]+/).filter(Boolean), alle = [...nameW, ...normal(it.a).split(/[^a-z0-9]+/).filter(Boolean)];
    let treffer = 0, punkte = 0;
    for (const w0 of a.woerter) {
      const fs = formen(w0), p = k => fs.some(w => passt(w, k));
      if (!alle.some(p)) continue;
      treffer++;
      punkte += fs.some(w => alle.includes(w) || nameN.startsWith(w)) ? 3 : nameW.some(p) ? 2 : 1;
    }
    if (!treffer) continue;
    out.push({ it, wert: treffer * 10 + punkte - nameN.length / 50 + (trinkenZuerst && it.t === "d" ? 1.5 : 0) - (it.v ? 2 : 0) });
  }
  return out.sort((x, y) => y.wert - x.wert).slice(0, max).map(({ it }) => listenVorschlag(it, a));
}
function listenVorschlag(it, a) {
  const stueck = it.e === "Stück";
  let menge, text;
  if (a.menge && !stueck) { menge = a.menge * a.anzahl; text = `${zahlDe(menge)} ${it.e}`; }
  else {
    const p = (a.portion && it.p.find(([l]) => normal(l).includes(a.portion))) || it.p[0];
    menge = p[1] * a.anzahl; text = (a.anzahl > 1 ? `${a.anzahl} × ` : "") + p[0];
  }
  const f = stueck ? 1 : 0.01;
  return { art: "liste", name: it.n, info: `${text} · Richtwert`, kcal: Math.round(it.w[0] * f * menge), it, menge };
}
function listenVorlage(t) {
  const it = t.it, f = it.e === "Stück" ? 1 : 0.01;
  return { name: it.n, menge: t.menge, einheit: it.e, art: it.t === "d" ? "trinken" : "essen", quelle: "liste",
    pro: { kcal: it.w[0] * f, eiweiss: it.w[1] * f, kh: it.w[2] * f, fett: it.w[3] * f }, schnell: it.p,
    text: "Richtwert aus der App-Liste. Stimmt die Menge? Sonst einfach ändern – die Werte rechnen mit." };
}

let vorTimer = null, vorCtrl = null, vorLokal = [];
const offVorCache = new Map();
function vorschlaegeLeeren() {
  clearTimeout(vorTimer); vorCtrl?.abort(); vorCtrl = null; vorLokal = [];
  $("#de-vor").hidden = true; $("#de-vor-liste").innerHTML = ""; $("#de-vor-status").textContent = "";
}
function vorschlaegeZeigen(text) {
  const q = String(text || "").trim(); clearTimeout(vorTimer); vorCtrl?.abort();
  if (q.length < 2) return vorschlaegeLeeren();
  const trinken = $("#de-trinken").checked, gesehen = new Set(), lokal = [];
  const dazu = t => { const k = normal(t.name); if (gesehen.has(k)) return; gesehen.add(k); lokal.push(t); };
  for (const t of eigeneTreffer(q)) if (t.art === "gericht" || (t.kcal ?? t.kcal100) > 0) dazu(t);
  lokal.splice(3);
  for (const t of listenTreffer(q, trinken)) dazu(t);
  vorLokal = lokal;
  const off = offVorCache.get(normal(q));
  zeigeVorschlaege(off ? [...lokal, ...off] : lokal, q);
  if (!off && q.length >= 3 && navigator.onLine !== false) {
    $("#de-vor-status").innerHTML = '<span class="lade"></span>Suche auch bei Open Food Facts …';
    vorTimer = setTimeout(() => offVorschlaege(q), 700);
  } else $("#de-vor-status").textContent = "";
}
async function offVorschlaege(q) {
  const ctrl = vorCtrl = new AbortController(), uhrAb = setTimeout(() => ctrl.abort(), 7000);
  const felder = "code,product_name,product_name_de,generic_name,brands,nutriments,serving_quantity,product_quantity,product_quantity_unit,quantity,nutriscore_grade";
  try {
    const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=de&page_size=12&fields=${felder}`, { signal: ctrl.signal });
    if (!r.ok) throw new Error("netz");
    const j = await r.json();
    const liste = (j.hits || []).map(p => ({ p: produktNormal(p), code: p.code })).filter(x => x.p.name && x.code && x.p.kcal != null).slice(0, 4)
      .map(x => ({ art: "produkt", name: x.p.name, info: [x.p.marke, x.p.menge, "Open Food Facts"].filter(Boolean).join(" · "), kcal100: x.p.kcal, p: x.p, code: x.code }));
    offVorCache.set(normal(q), liste);
    if (vorCtrl !== ctrl || normal($("#de-name").value.trim()) !== normal(q)) return;
    const gesehen = new Set(vorLokal.map(t => normal(t.name)));
    zeigeVorschlaege([...vorLokal, ...liste.filter(t => !gesehen.has(normal(t.name)))], q);
    $("#de-vor-status").textContent = liste.length ? "" : "";
  } catch {
    if (vorCtrl === ctrl) $("#de-vor-status").textContent = vorLokal.length ? "" : "Keine Vorschläge – kcal bitte von der Packung eintragen.";
  } finally { clearTimeout(uhrAb); if (vorCtrl === ctrl) vorCtrl = null; }
}
function zeigeVorschlaege(liste, q) {
  const ki = !!laden("lz_gemini_key", "") && !vorlage?.bearbeiten;
  const alle = ki ? [...liste, { art: "ki", name: "Mit KI schätzen lassen", info: `„${q}“ – Google Gemini schätzt kcal und Menge` }] : liste;
  $("#de-vor").hidden = !alle.length;
  $("#de-vor-liste").innerHTML = alle.map((t, i) => `<li><button type="button" data-v="${i}"><span class="n">${esc(t.name)}</span>
    <span class="k">${t.kcal != null ? `${tausender(t.kcal)} kcal` : t.kcal100 != null ? `${tausender(t.kcal100)}<small style="display:inline;font-family:var(--text);font-weight:400"> /100</small>` : t.art === "ki" ? "🤖" : "–"}</span><small>${esc(t.info || "")}</small></button></li>`).join("");
  $$("#de-vor-liste [data-v]").forEach(b => b.onclick = () => {
    const t = alle[+b.dataset.v];
    if (t.art === "liste") vorschlagUebernehmen(listenVorlage(t));
    else if (t.art === "eintrag") vorschlagUebernehmen(vorlageAus(t.x));
    else if (t.art === "gericht") vorschlagUebernehmen({ name: t.g.name, menge: 1, einheit: "Portion", pro: { kcal: t.g.kcal, eiweiss: t.g.eiweiss, kh: t.g.kh, fett: t.g.fett }, schnell: [["½ Portion", .5], ["1 Portion", 1], ["1½", 1.5], ["2 Portionen", 2]], quelle: "gericht" });
    else if (t.art === "produkt") vorschlagUebernehmen(produktVorlage(t.p, t.code));
    else if (t.art === "ki") { $("#d-essen").close(); kiAuf("text"); $("#ki-text").value = q; }
  });
}
$("#de-name").addEventListener("input", () => vorschlaegeZeigen($("#de-name").value));
$("#d-essen").addEventListener("close", vorschlaegeLeeren);

/* ================= Einträge ändern und Kalorien nachtragen ================= */
function essenFinden(id) {
  for (const [datum, l] of Object.entries(D.essen)) { const x = l.find(e => e.id === id); if (x) return [datum, x]; }
  return [null, null];
}
function eintragAendern(id) {
  const [datum, x] = essenFinden(id); if (!x) return;
  const ohne = !(x.kcal > 0);
  eintragBogen({ titel: "Eintrag ändern", name: x.name, menge: x.menge, einheit: x.einheit, art: x.art, mahlzeit: x.mahlzeit, quelle: x.quelle, code: x.code,
    kcal: x.kcal, eiweiss: x.eiweiss, kh: x.kh, fett: x.fett, bearbeiten: { id, datum }, vorschlagen: ohne,
    text: ohne ? "Hier fehlen noch die Kalorien. Tipp einen Vorschlag an oder trag die Werte von der Packung ein." : "" });
}
// Diese Namen haben wirklich (fast) keine Kalorien und brauchen keinen Hinweis
const OHNE_KCAL_OK = /\b(wasser|sprudel|mineral|tee|kaffee|espresso|zero|light|sugarfree|zuckerfrei)\b/;
function ohneKalorien(tage = 14) {
  const out = [];
  for (let i = 0; i < tage; i++) {
    const datum = plusTage(heuteIso(), -i);
    for (const x of D.essen[datum] || []) if (!istWasser(x) && !(x.kcal > 0) && !OHNE_KCAL_OK.test(normal(x.name))) out.push([datum, x]);
  }
  return out;
}
// Vorschlag für einen alten Eintrag ohne kcal: erst gleicher Name aus deinen Einträgen, dann die Grundliste
function vorschlagFuer(x) {
  const n = normal(x.name), werte = (q, f) => ({ kcal: rund((Number(q.kcal) || 0) * f), eiweiss: rund((Number(q.eiweiss) || 0) * f, 1), kh: rund((Number(q.kh) || 0) * f, 1), fett: rund((Number(q.fett) || 0) * f, 1) });
  for (const l of Object.values(D.essen)) for (const y of l)
    if (y !== x && y.kcal > 0 && normal(y.name) === n && y.einheit === x.einheit && y.menge > 0)
      return Object.assign(werte(y, (x.menge || y.menge) / y.menge), { info: `wie dein früherer Eintrag (${zahlDe(x.menge || y.menge)} ${x.einheit})` });
  const t = listenTreffer(x.name, x.art === "trinken", 1)[0]; if (!t) return null;
  const it = t.it, stueck = it.e === "Stück", xStk = x.einheit === "Stück" || x.einheit === "Portion", a = anfrageLesen(x.name);
  const standard = x.einheit === "g" && x.menge === 100 && it.e === "ml";      // „Von Hand“ ohne Menge geändert
  let menge = t.menge, text = t.info.replace(" · Richtwert", "");
  if (!stueck && !xStk && x.menge > 0 && !a.portion && !standard) { menge = x.menge; text = `${zahlDe(menge)} ${it.e}`; }
  else if (stueck && xStk && x.menge > 0) { menge = x.menge; text = `${zahlDe(menge)} Stück`; }
  else if (!stueck && xStk && x.menge > 1 && a.anzahl === 1) { menge = t.menge * x.menge; text = `${zahlDe(x.menge)} × ${text}`; }
  const f = (stueck ? 1 : 0.01) * menge;
  const v = { kcal: Math.round(it.w[0] * f), eiweiss: rund(it.w[1] * f, 1), kh: rund(it.w[2] * f, 1), fett: rund(it.w[3] * f, 1), info: `${it.n}, ${text} · Richtwert` };
  if (menge !== x.menge || it.e !== x.einheit) { v.menge = menge; v.einheit = it.e; }
  return v;
}
function vorschlagEintragen(id, v) {
  const werte = { kcal: v.kcal, eiweiss: v.eiweiss, kh: v.kh, fett: v.fett };
  if (v.menge != null) { werte.menge = v.menge; werte.einheit = v.einheit; }
  aktion({ typ: "essenAendern", id, werte });
}
RENDER.push(function zeichneOhneKalorien() {
  const liste = ohneKalorien(), box = $("#block-ohne-kcal");
  box.hidden = !liste.length; if (!liste.length) return;
  const vor = liste.map(([, x]) => vorschlagFuer(x)), mitVor = vor.filter(Boolean).length;
  $("#ohne-kcal-titel").textContent = `${liste.length} ${liste.length === 1 ? "Eintrag" : "Einträge"} ohne Kalorien`;
  $("#ohne-kcal-alle").hidden = mitVor < 2;
  $("#ohne-kcal").innerHTML = liste.map(([datum, x], i) => `<li><span class="name" role="button" tabindex="0" data-aendern="${esc(x.id)}">${esc(x.name)}
      <small>${datum === heuteIso() ? "heute" : datumDe(datum)} · ${zahlDe(x.menge)} ${esc(x.einheit)}${vor[i] ? ` · Vorschlag: ${esc(vor[i].info)}` : " · kein Vorschlag, antippen zum Eintragen"}</small></span>
      ${vor[i] ? `<button class="knopf-klein" data-uebernehmen="${i}">${tausender(vor[i].kcal)} kcal</button>` : ""}</li>`).join("");
  $$("#ohne-kcal [data-aendern]").forEach(el => { el.onclick = () => eintragAendern(el.dataset.aendern); el.onkeydown = e => { if (e.key === "Enter") eintragAendern(el.dataset.aendern); }; });
  $$("#ohne-kcal [data-uebernehmen]").forEach(b => b.onclick = () => { const i = +b.dataset.uebernehmen; vorschlagEintragen(liste[i][1].id, vor[i]); toast(`${liste[i][1].name}: ${tausender(vor[i].kcal)} kcal eingetragen`); });
  $("#ohne-kcal-alle").onclick = () => {
    let n = 0; liste.forEach(([, x], i) => { if (vor[i]) { vorschlagEintragen(x.id, vor[i]); n++; } });
    toast(`${n} Einträge ergänzt`);
  };
});

$("#ziele-link").onclick = () => { $("#btn-einst").click(); einstSeite("essen"); };
