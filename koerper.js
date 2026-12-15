"use strict";
/* Körper: Gewicht, Maße, Schlaf und Energie, Schritte, Samsung-Health-Import, Fortschrittsfotos. */

function linienChart(svg, punkte, { einheit = "", nachkomma = 1, leer = "Noch keine Werte.", trend = null } = {}) {
  const H = 140, W = breite(svg, H);
  if (punkte.length < 2) { svg.setAttribute("viewBox", `0 0 ${W} 28`); svg.innerHTML = (punkte.length || leer) ? `<text x="0" y="18" fill="#a9b8b1" font-size="14">${punkte.length ? "Ab dem zweiten Wert gibt es hier eine Kurve." : leer}</text>` : ""; return; }
  const alle = trend ? [...punkte, ...trend] : punkte;
  const xs = alle.map(p => zuMs(p[0])), ys = alle.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), spanne = Math.max(y1 - y0, 1);
  const X = x => 8 + (W - 16) * (x - x0) / Math.max(x1 - x0, 1), Y = y => H - 22 - (H - 44) * (y - (y0 - spanne * .1)) / (spanne * 1.2);
  const linie = (l, farbe, dicke, extra = "") => `<polyline fill="none" stroke="${farbe}" stroke-width="${dicke}" stroke-linejoin="round" ${extra} points="${l.map(p => `${X(zuMs(p[0])).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ")}"/>`;
  let s = `<text x="0" y="12" fill="#6f827b" font-size="11">${zahlDe(y1, nachkomma)} ${einheit}</text><text x="0" y="${H - 26}" fill="#6f827b" font-size="11">${zahlDe(y0, nachkomma)} ${einheit}</text>`;
  const letzte = (trend || punkte)[(trend || punkte).length - 1];
  if (trend) {                                              // Waage blass, Trend kräftig
    s += linie(punkte, "#6f827b", 1.2, 'stroke-dasharray="2 4"');
    s += punkte.map(p => `<circle cx="${X(zuMs(p[0])).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3" fill="#a9b8b1"/>`).join("");
    s += linie(trend, "#eceee4", 3);
  } else s += linie(punkte, "#eceee4", 2.5);
  s += `<circle cx="${X(zuMs(letzte[0]))}" cy="${Y(letzte[1])}" r="5" style="fill:var(--band)"/>`;
  s += `<text x="0" y="${H - 4}" fill="#6f827b" font-size="11">${datumDe(alle.reduce((m, p) => p[0] < m ? p[0] : m, alle[0][0]))}</text><text x="${W}" y="${H - 4}" fill="#6f827b" font-size="11" text-anchor="end">${datumDe(alle.reduce((m, p) => p[0] > m ? p[0] : m, alle[0][0]))}</text>`;
  svg.innerHTML = s;
}

/* ================= Trendgewicht und echter Verbrauch =================
   Wie bei MacroFactor bzw. The Hacker's Diet: Tage zwischen zwei Wiegungen linear auffüllen, dann jeden Tag 10 % Richtung Waage glätten.
   Der Verbrauch ergibt sich aus „gegessen“ minus „im Körper gespeichert“ (1 kg ≈ 7.700 kcal). */
function steigung(von, bis, minSpanne) {                   // kg pro Tag, lineare Regression über alle Wiegungen im Zeitraum
  const p = Object.entries(D.koerper).filter(([d, k]) => k.gewicht && d >= von && d <= bis).map(([d, k]) => [tageZwischen(von, d), k.gewicht]);
  if (p.length < 3) return null;
  const xs = p.map(q => q[0]); if (Math.max(...xs) - Math.min(...xs) < minSpanne) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / p.length, my = p.reduce((a, q) => a + q[1], 0) / p.length;
  const sxx = p.reduce((a, q) => a + (q[0] - mx) ** 2, 0), sxy = p.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0);
  return sxx ? sxy / sxx : null;
}
const trendGewicht = gemerkt("trend", () => {
  const gew = Object.entries(D.koerper).filter(([, k]) => k.gewicht).sort(([a], [b]) => a.localeCompare(b)).map(([d, k]) => [d, k.gewicht]);
  if (!gew.length) return null;
  const tage = [[gew[0][0], gew[0][1]]]; let t = gew[0][1];
  for (let i = 1; i < gew.length; i++) {
    const [d0, w0] = gew[i - 1], [d1, w1] = gew[i], n = tageZwischen(d0, d1);
    for (let k = 1; k <= n; k++) { t += 0.1 * (w0 + (w1 - w0) * k / n - t); tage.push([plusTage(d0, k), t]); }
  }
  const karte = Object.fromEntries(tage), erst = tage[0][0], letzt = tage[tage.length - 1];
  const bei = iso => iso < erst ? null : iso > letzt[0] ? letzt[1] : karte[iso];
  const st = steigung(plusTage(letzt[0], -27), letzt[0], 7);
  return { tage, aktuell: letzt[1], gew, proWoche: st == null ? null : st * 7, bei };
});
const verbrauch = gemerkt("verbrauch", () => {
  const bis = plusTage(heuteIso(), -1), von = plusTage(bis, -20);
  const tage = [...Array(21)].map((_, i) => plusTage(von, i));
  const essTage = tage.filter(t => (D.essen[t] || []).some(x => x.quelle !== "wasser") && tagesWerte(t).kcal >= 800);
  const wieg = Object.keys(D.koerper).filter(d => D.koerper[d].gewicht && d >= von && d <= bis).sort();
  const stand = { essTage: essTage.length, wieg: wieg.length };
  const st = steigung(von, bis, 10);
  if (essTage.length < 10 || st == null) return stand;
  const zufuhr = essTage.reduce((s, t) => s + tagesWerte(t).kcal, 0) / essTage.length;
  const kcal = Math.round((zufuhr - st * 7700) / 10) * 10;
  return kcal >= 1200 && kcal <= 6000 ? Object.assign(stand, { kcal, zufuhr, steigung: st }) : stand;
});

const QUALITAET = ["😫", "🙁", "😐", "🙂", "😄"], ENERGIE = ["🪫", "🥱", "😐", "💪", "⚡"];
RENDER.push(function zeichneKoerper() {
  const heute = heuteIso();
  // Gewicht
  const gew = Object.entries(D.koerper).filter(([, k]) => k.gewicht).sort(([a], [b]) => a.localeCompare(b)).map(([d, k]) => [d, k.gewicht]);
  const letztes = gew[gew.length - 1];
  $("#gewicht-zahl").textContent = letztes ? `${zahlDe(letztes[1])} kg` : "– kg";
  const abStart = gew.filter(g => g[0] >= D.einstellungen.start);
  const diff = abStart.length > 1 ? abStart[abStart.length - 1][1] - abStart[0][1] : null;
  $("#gewicht-diff").textContent = letztes ? `${letztes[0] === heute ? "heute" : datumDe(letztes[0])}${diff != null ? `, ${diff > 0 ? "+" : ""}${zahlDe(diff)} kg seit Start` : ""}` : "Einmal pro Woche reicht, am besten morgens.";
  const tr = trendGewicht(D);
  linienChart($("#gewicht-chart"), gew, { einheit: "kg", leer: "Trag dein Gewicht ein, dann siehst du hier den Verlauf.", trend: tr && gew.length >= 2 ? tr.tage : null });
  $("#gewicht-trend").innerHTML = tr && gew.length >= 2 ? `<b style="color:var(--kreide)">Trend ${tr.aktuell.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg</b>${tr.proWoche != null ? `, ${tr.proWoche > 0 ? "+" : ""}${zahlDe(tr.proWoche, 2)} kg pro Woche` : ""}. Die helle Linie glättet Wasser- und Essensschwankungen – ein Ausreißer auf der Waage zählt kaum.` : "";
  // Maße
  const masse = Object.entries(D.koerper).filter(([, k]) => k.brust || k.bauch || k.arm).sort(([a], [b]) => a.localeCompare(b));
  const lm = masse[masse.length - 1]?.[1] || {};
  for (const m of ["brust", "bauch", "arm"]) if (document.activeElement !== $("#m-" + m)) $("#m-" + m).value = lm[m] ?? "";
  $("#m-verlauf").textContent = masse.length > 1 ? ["brust", "bauch", "arm"].map(m => {
    const w = masse.filter(x => x[1][m]); if (w.length < 2) return "";
    const d = w[w.length - 1][1][m] - w[0][1][m]; return `${{ brust: "Brust", bauch: "Bauch", arm: "Oberarm" }[m]} ${d > 0 ? "+" : ""}${zahlDe(d)} cm`;
  }).filter(Boolean).join(" · ") + " seit der ersten Messung" : "";

  // Schlaf und Energie (Eintrag gilt für den Tag des Aufwachens)
  const s = D.schlaf[heute] || {};
  if (document.activeElement !== $("#schlaf-h")) $("#schlaf-h").value = s.stunden ?? "";
  $("#schlaf-quelle").textContent = s.quelle === "samsung" ? "aus Samsung Health" : s.quelle === "health" ? "aus Health Connect" : "Stunden";
  const skala = (id, symbole, feld) => {
    if (!$(id).children.length) {
      $(id).innerHTML = symbole.map((sy, i) => `<button data-wert="${i + 1}" aria-label="${i + 1} von 5">${sy}</button>`).join("");
      $$(id + " button").forEach(b => b.onclick = () => { const alt = (D.schlaf[heuteIso()] || {})[feld];
        aktion({ typ: "schlaf", datum: heuteIso(), werte: { [feld]: alt === +b.dataset.wert ? null : +b.dataset.wert } }); });
    }
    $$(id + " button").forEach(b => b.setAttribute("aria-pressed", s[feld] === +b.dataset.wert));
  };
  skala("#skala-qualitaet", QUALITAET, "qualitaet"); skala("#skala-energie", ENERGIE, "energie");
  const tage = [...Array(14)].map((_, i) => plusTage(heute, i - 13)), H = 140, W = breite($("#schlaf-chart"), H), bw = W / 14;
  let svg = `<line x1="0" x2="${W}" y1="${H - 20 - (H - 34) * 8 / 11}" y2="${H - 20 - (H - 34) * 8 / 11}" stroke="rgba(236,238,228,.2)" stroke-dasharray="4 5"/><text x="0" y="${H - 24 - (H - 34) * 8 / 11}" fill="#6f827b" font-size="11">8 h</text>`;
  tage.forEach((t, i) => { const v = D.schlaf[t]; if (!v?.stunden) return; const h = (H - 34) * Math.min(v.stunden, 11) / 11;
    svg += `<rect x="${i * bw + bw * .2}" y="${H - 20 - h}" width="${bw * .6}" height="${h}" rx="2" fill="${v.stunden < 6.5 ? "#e8604a" : "#86b9dc"}"/>`;
    if (v.energie) svg += `<text x="${i * bw + bw * .5}" y="${H - 24 - h}" font-size="12" text-anchor="middle">${ENERGIE[v.energie - 1]}</text>`; });
  svg += `<text x="0" y="${H - 4}" fill="#6f827b" font-size="11">${datumDe(tage[0])}</text><text x="${W}" y="${H - 4}" fill="#6f827b" font-size="11" text-anchor="end">heute</text>`;
  $("#schlaf-chart").innerHTML = svg;

  // Schritte
  const st = D.schritte[heute] || 0, sz = D.einstellungen.schritteZiel;
  if (document.activeElement !== $("#schritte")) $("#schritte").value = st || "";
  $("#schritte-rest").textContent = sz ? `von ${tausender(sz)} Schritten${st >= sz ? " ✓" : ""}` : (D.schrittQuelle || {})[heute] === "samsung" ? "Schritte heute (Samsung)" : (D.schrittQuelle || {})[heute] === "health" ? "Schritte heute (Health Connect)" : "Schritte heute";

});
let fotosGeladen = false;
RENDER.push(() => { if (!fotosGeladen && document.body.dataset.tab === "koerper") { fotosGeladen = true; zeigeFotos(); } });

$("#gewicht-ok").onclick = () => {
  const g = zahl($("#gewicht-neu").value, 0, 300); if (g < 30) return toast("Gewicht in kg eintragen");
  aktion({ typ: "koerper", datum: heuteIso(), werte: { gewicht: Math.round(g * 10) / 10 } }); $("#gewicht-neu").value = ""; toast(`${zahlDe(g)} kg eingetragen`);
};
$("#m-ok").onclick = () => {
  const w = {}; for (const m of ["brust", "bauch", "arm"]) { const v = zahl($("#m-" + m).value, 0, 300); w[m] = v || null; }
  aktion({ typ: "koerper", datum: heuteIso(), werte: w }); toast("Maße gespeichert");
};
$("#schlaf-h").onchange = () => { const h = zahl($("#schlaf-h").value, 0, 16); aktion({ typ: "schlaf", datum: heuteIso(), werte: { stunden: h || null, quelle: h ? "hand" : null } }); };
$("#schritte").onchange = () => aktion({ typ: "schritte", datum: heuteIso(), n: Math.round(zahl($("#schritte").value, 0, 200000)) });

/* ================= Samsung Health: Export-Dateien einlesen ================= */
function csvZeilen(text) {                                      // kleiner CSV-Leser mit Anführungszeichen
  const zeilen = []; let feld = "", zeile = [], inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) { if (c === '"') { if (text[i + 1] === '"') { feld += '"'; i++; } else inQ = false; } else feld += c; }
    else if (c === '"') inQ = true;
    else if (c === ",") { zeile.push(feld); feld = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; zeile.push(feld); zeilen.push(zeile); zeile = []; feld = ""; }
    else feld += c;
  }
  if (feld || zeile.length) { zeile.push(feld); zeilen.push(zeile); }
  return zeilen;
}
function tabelle(text) {                                         // Samsung: 1. Zeile Metadaten, dann Spaltennamen
  const z = csvZeilen(text.replace(/^﻿/, ""));
  const k = z.findIndex(r => r.some(f => /(start_time|day_time|end_time)$/.test(f.trim())));
  if (k < 0) return [];
  const kopf = z[k].map(f => f.trim());
  return z.slice(k + 1).filter(r => r.length > 1).map(r => Object.fromEntries(kopf.map((h, i) => [h, (r[i] ?? "").trim()])));
}
const spalte = (o, ende) => { const k = Object.keys(o).find(x => x === ende || x.endsWith("." + ende)); return k ? o[k] : undefined; };
function zeitpunkt(wert, offset) {                               // Samsung speichert UTC + Zeitzone getrennt
  if (wert == null || wert === "") return null;
  let ms = /^\d{11,}$/.test(String(wert)) ? Number(wert) : Date.parse(String(wert).replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(wert) ? "" : "Z"));
  if (!Number.isFinite(ms)) return null;
  const m = String(offset || "").match(/([+-])(\d{2}):?(\d{2})/);
  ms += m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]) * 60000 : -new Date(ms).getTimezoneOffset() * 60000;
  return ms;                                                     // "lokale" Zeit als UTC-Zahl
}
function samsungAuswerten(dateien) {
  const schlafIntervalle = {}, schritte = {}, schrittQuelleTyp = {};
  for (const { name, text } of dateien) {
    const n = name.toLowerCase().split("/").pop();
    let zeilen = [];
    if (n.endsWith(".json")) { try { const j = JSON.parse(text); zeilen = Array.isArray(j) ? j : (j.data || j.items || []); } catch { continue; } }
    else zeilen = tabelle(text);
    if (/sleep/.test(n) && !/(stage|raw|snor|goal|apnea|score|spo2|oxygen|temperature)/.test(n)) {
      for (const z of zeilen) {
        const off = spalte(z, "time_offset"), a = zeitpunkt(spalte(z, "start_time"), off), b = zeitpunkt(spalte(z, "end_time"), off);
        if (!a || !b || b <= a || b - a > 16 * 3600000) continue;
        const tag = ausMs(b - (b % TAG_MS));
        (schlafIntervalle[tag] = schlafIntervalle[tag] || []).push([a, b]);
      }
    }
    if (/(step_daily_trend|pedometer_day_summary|step_count|steps)/.test(n)) {
      for (const z of zeilen) {
        const dt = spalte(z, "day_time"), anzahl = Number(spalte(z, "count") ?? spalte(z, "step_count"));
        if (!dt || !Number.isFinite(anzahl) || anzahl <= 0) continue;
        const tag = /^\d{11,}$/.test(dt) ? ausMs(Number(dt)) : String(dt).slice(0, 10);
        const typ = Number(spalte(z, "source_type") ?? 0);
        if (typ === -2) { schritte[tag] = Math.round(anzahl); schrittQuelleTyp[tag] = -2; }      // -2 = alle Geräte zusammen
        else if (schrittQuelleTyp[tag] !== -2) schritte[tag] = Math.max(schritte[tag] || 0, Math.round(anzahl));
      }
    }
  }
  return { schlaf: schlafProTag(schlafIntervalle), schritte };
}
function schlafProTag(schlafIntervalle) {                          // überlappende Einträge zusammenfassen, Stunden pro Aufwach-Tag
  const schlaf = {};
  for (const [tag, iv] of Object.entries(schlafIntervalle)) {
    iv.sort((x, y) => x[0] - y[0]); let summe = 0, [a, b] = iv[0];
    for (const [c, d] of iv.slice(1)) { if (c <= b) b = Math.max(b, d); else { summe += b - a; [a, b] = [c, d]; } }
    summe += b - a; schlaf[tag] = Math.round(summe / 36e5 * 4) / 4;
  }
  return schlaf;
}

/* ================= Health Connect (nur in der Android-App) ================= */
let hcStand = null, hcLaeuft = false;
async function hcPruefen() {
  if (!NATIV) return;
  hcStand = await nativ("gesundheitStatus"); hcZeigen();
  if (hcStand.status === "ok" && (hcStand.schlaf || hcStand.schritte)) hcAbgleich(true);
}
async function hcAbgleich(still) {
  if (hcLaeuft || !NATIV) return;
  if (still && Date.now() - laden("lz_hc_zuletzt", 0) < 10 * 60000) return;      // höchstens alle 10 Minuten von selbst
  hcLaeuft = true; hcZeigen("Hole Schlaf und Schritte …");
  const r = await nativ("gesundheitLesen", 14); hcLaeuft = false;
  if (r.fehler) { hcZeigen(`Hat nicht geklappt: ${r.fehler}`); return; }
  const iv = {};
  for (const [a, b] of r.schlaf || []) {
    if (!a || !b || b <= a || b - a > 16 * 3600000) continue;
    const tag = ausMs(b - (b % TAG_MS)); (iv[tag] = iv[tag] || []).push([a, b]);
  }
  const schlaf = schlafProTag(iv), schritte = r.schritte || {};
  merken("lz_hc_zuletzt", Date.now());
  const vorher = JSON.stringify([D.schlaf, D.schritte]);
  if (Object.keys(schlaf).length || Object.keys(schritte).length) aktion({ typ: "import", schlaf, schritte, quelle: "health" });
  const neu = JSON.stringify([D.schlaf, D.schritte]) !== vorher;
  hcZeigen(`${Object.keys(schlaf).length} Nächte, ${Object.keys(schritte).length} Tage Schritte geholt${neu ? "" : " (nichts Neues)"}.`);
}
function hcZeigen(meldung) {
  const b = $("#hc-block"); if (!NATIV) return; b.hidden = false; $("#samsung-block").hidden = !!(hcStand?.status === "ok" && hcStand.schlaf && hcStand.schritte);
  const s = hcStand || {}, z = laden("lz_hc_zuletzt", 0);
  let text, knoepfe = "";
  if (!hcStand) text = "Prüfe Health Connect …";
  else if (s.status === "fehlt") { text = "Health Connect ist auf diesem Handy nicht installiert."; knoepfe = `<button class="knopf kurz" data-hc="installieren">Health Connect installieren</button>`; }
  else if (s.status === "update") { text = "Health Connect braucht ein Update."; knoepfe = `<button class="knopf kurz" data-hc="installieren">Aktualisieren</button>`; }
  else if (s.status !== "ok") text = `Health Connect antwortet nicht (${esc(s.fehler || s.status)}).`;
  else if (!s.schlaf && !s.schritte) { text = "Erlaube der App einmal, Schlaf und Schritte zu lesen. In Samsung Health muss unter Einstellungen → Health Connect das Teilen eingeschaltet sein."; knoepfe = `<button class="knopf kurz haupt" data-hc="erlauben">Erlauben</button>`; }
  else {
    text = `Verbunden: ${[s.schlaf && "Schlaf", s.schritte && "Schritte"].filter(Boolean).join(" und ")}. Wird bei jedem Öffnen geholt.${z ? ` Zuletzt: ${datumDe(isoLokal(new Date(z)))}, ${new Date(z).toTimeString().slice(0, 5)} Uhr.` : ""}`;
    knoepfe = `<button class="knopf kurz" data-hc="holen">Jetzt holen</button><button class="textknopf" data-hc="einstellungen">Health Connect öffnen</button>`;
    if (!s.schlaf || !s.schritte) knoepfe += `<button class="textknopf" data-hc="erlauben">Auch ${s.schlaf ? "Schritte" : "Schlaf"} erlauben</button>`;
  }
  $("#hc-text").innerHTML = text + (meldung ? `<br><b style="color:var(--kreide)">${esc(meldung)}</b>` : "");
  $("#hc-knoepfe").innerHTML = knoepfe;
  $$("#hc-knoepfe [data-hc]").forEach(k => k.onclick = async () => {
    const was = k.dataset.hc;
    if (was === "installieren") NATIV.gesundheitInstallieren();
    else if (was === "einstellungen") NATIV.gesundheitEinstellungen();
    else if (was === "holen") hcAbgleich(false);
    else if (was === "erlauben") { const r = await nativ("gesundheitAnfragen"); hcStand = await nativ("gesundheitStatus"); hcZeigen(r.fehler ? `Hat nicht geklappt: ${r.fehler}` : ""); if (hcStand.schlaf || hcStand.schritte) hcAbgleich(false); }
  });
}
if (NATIV) {
  hcPruefen();
  window.addEventListener("hundertapp-aktiv", () => hcPruefen());
}
$("#samsung-laden").onclick = () => $("#samsung-datei").click();
$("#samsung-datei").onchange = async e => {
  const liste = [...e.target.files]; e.target.value = ""; if (!liste.length) return;
  $("#samsung-status").innerHTML = '<span class="lade"></span>Lese Dateien …';
  try {
    const dateien = [];
    for (const f of liste) {
      if (/\.zip$/i.test(f.name)) {
        if (!window.fflate) await skriptLaden("zx/fflate.min.js");
        const inhalt = fflate.unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: d => /(sleep|step|pedometer)/i.test(d.name) && /\.(csv|json)$/i.test(d.name) });
        for (const [name, daten] of Object.entries(inhalt)) dateien.push({ name, text: fflate.strFromU8(daten) });
      } else dateien.push({ name: f.name, text: await f.text() });
    }
    const { schlaf, schritte } = samsungAuswerten(dateien);
    const ns = Object.keys(schlaf).length, nt = Object.keys(schritte).length;
    if (!ns && !nt) { $("#samsung-status").textContent = "Keine Schlaf- oder Schrittdaten gefunden. Wähl die Dateien mit „sleep“ oder „step_daily_trend“ im Namen (oder die ganze ZIP)."; return; }
    aktion({ typ: "import", schlaf, schritte });
    const alle = [...Object.keys(schlaf), ...Object.keys(schritte)].sort();
    $("#samsung-status").textContent = `Übernommen: ${ns} ${ns === 1 ? "Nacht" : "Nächte"} Schlaf, ${nt} Tage Schritte (${datumDe(alle[0])} bis ${datumDe(alle[alle.length - 1])}). Was du von Hand eingetragen hast, bleibt.`;
  } catch (err) { console.error(err); $("#samsung-status").textContent = "Die Dateien ließen sich nicht lesen."; }
};

/* ================= Fortschrittsfotos (IndexedDB, nur auf diesem Handy) ================= */
let fotoDb = null, fotoUrls = [];
function db() {
  if (fotoDb) return fotoDb;
  fotoDb = new Promise((ok, fehler) => { const r = indexedDB.open("lz_fotos", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fotos", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => fehler(r.error); });
  return fotoDb;
}
async function fotoAlle() { const d = await db(); return new Promise((ok, f) => { const r = d.transaction("fotos").objectStore("fotos").getAll(); r.onsuccess = () => ok(r.result.sort((a, b) => a.datum.localeCompare(b.datum) || a.id.localeCompare(b.id))); r.onerror = () => f(r.error); }); }
async function fotoSchreiben(o, loeschen) { const d = await db(); return new Promise((ok, f) => { const t = d.transaction("fotos", "readwrite"); loeschen ? t.objectStore("fotos").delete(o) : t.objectStore("fotos").put(o); t.oncomplete = ok; t.onerror = () => f(t.error); }); }
let fotoListe = [];
async function zeigeFotos() {
  try {
    fotoListe = await fotoAlle();
    fotoUrls.forEach(u => URL.revokeObjectURL(u)); fotoUrls = fotoListe.map(f => URL.createObjectURL(f.blob));
    $("#fotos").innerHTML = fotoListe.map((f, i) => `<button data-foto="${i}" aria-label="Foto vom ${datumDe(f.datum)}"><img src="${fotoUrls[i]}" alt=""><span>${datumDe(f.datum)}</span></button>`).join("");
    $$("#fotos [data-foto]").forEach(b => b.onclick = () => fotoZeigen(+b.dataset.foto));
  } catch { $("#fotos").innerHTML = '<p class="leise">Fotos gehen in diesem Browser nicht.</p>'; }
}
let fotoOffen = null;
function fotoZeigen(i) {
  const f = fotoListe[i]; fotoOffen = f;
  $("#df-titel").textContent = i ? `Vorher und ${datumDe(f.datum)}` : `Erstes Foto: ${datumDe(f.datum)}`;
  $("#df-erst").src = fotoUrls[0]; $("#df-erst-text").textContent = `${datumDe(fotoListe[0].datum)}${gewichtAm(fotoListe[0].datum)}`;
  $("#df-bild").src = fotoUrls[i]; $("#df-bild-text").textContent = `${datumDe(f.datum)}${gewichtAm(f.datum)} · Tag ${tageZwischen(D.einstellungen.start, f.datum) + 1}`;
  oeffne("#d-foto");
}
function gewichtAm(datum) {
  const g = Object.entries(D.koerper).filter(([d, k]) => k.gewicht && d <= datum).sort().pop();
  return g ? `, ${zahlDe(g[1].gewicht)} kg` : "";
}
$("#df-zu").onclick = () => $("#d-foto").close();
$("#df-loeschen").onclick = async () => { if (!fotoOffen || !confirm("Dieses Foto löschen?")) return; await fotoSchreiben(fotoOffen.id, true); $("#d-foto").close(); zeigeFotos(); toast("Foto gelöscht"); };
$("#foto-neu").onclick = () => $("#foto-datei").click();
$("#foto-datei").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const b64 = await bildVerkleinern(f, 1280, .85), blob = await (await fetch("data:image/jpeg;base64," + b64)).blob();
    await fotoSchreiben({ id: neueId(), datum: heuteIso(), blob }); zeigeFotos(); toast("Foto gespeichert");
    navigator.storage?.persist?.();
  } catch { toast("Foto konnte nicht gespeichert werden."); }
};
