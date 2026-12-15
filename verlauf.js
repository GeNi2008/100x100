"use strict";
/* Verlauf: Level, Wochenbericht, 100-Tage-Raster, Zahlen, Diagramme, Meilensteine. */

RENDER.push(function zeichneVerlauf() {
  const a = auswertung(D), x = xpAuswertung(D);
  // Level
  const anteil = Math.min(100, (x.xp - x.von) / (x.bis - x.von) * 100);
  $("#levelkarte").innerHTML = `<div class="oben2"><span class="lv">Level ${x.level}</span><span class="rang">${x.rang}</span><span class="leise" style="margin-left:auto">${tausender(x.xp)} XP</span></div>
    <div class="balken"><i style="width:${anteil}%"></i></div>
    <p class="leise" style="margin:6px 0 0">Noch ${tausender(x.bis - x.xp)} XP bis Level ${x.level + 1}. Punkte gibt es für jeden Liegestütz, jeden geschafften Tag (mit Serien-Bonus), geschlossene Ringe, Wochen-Quests, Abzeichen, weitere Übungen, Max-Tests, Essen, Trinken, Gewicht und Schlaf.</p>`;

  // Wochenbericht: die letzten 7 Tage
  const tage = [...Array(7)].map((_, i) => plusTage(heuteIso(), i - 6));
  const l = tage.map(t => a.info(t)), geschafft = l.filter(i => i.geschafft).length, summe = l.reduce((s, i) => s + i.summe, 0);
  const extra = k => tage.reduce((s, t) => s + (D.uebungen[t] || []).filter(u => u.typ === k).reduce((q, u) => q + u.n, 0), 0);
  const essTage = tage.map(t => tagesWerte(t)).filter(w => w.kcal > 0);
  const schnitt = (arr, f) => arr.length ? arr.reduce((s, w) => s + w[f], 0) / arr.length : null;
  const trinkTage = tage.map(t => tagesWerte(t)).filter(w => w.trinken > 0);
  const schlafTage = tage.map(t => D.schlaf[t]).filter(s => s?.stunden), energie = tage.map(t => D.schlaf[t]).filter(s => s?.energie);
  const gew = tage.map(t => D.koerper[t]?.gewicht).filter(Boolean);
  const sonntag = new Date().getDay() === 0;
  const zeilen = [
    ["Liegestütze", `${tausender(summe)}`, `${geschafft} von 7 Tagen geschafft`],
    ["Kniebeugen / Sit-ups", `${extra("kniebeuge")} / ${extra("situp")}`, extra("plank") ? `Plank ${uhr(extra("plank"))}` : ""],
    ["Kalorien", essTage.length ? tausender(schnitt(essTage, "kcal")) : "–", essTage.length ? `im Schnitt, ${tausender(schnitt(essTage, "eiweiss"))} g Eiweiß` : "nichts eingetragen"],
    ["Trinken", trinkTage.length ? `${zahlDe(schnitt(trinkTage, "trinken") / 1000)} L` : "–", "im Schnitt pro Tag"],
    ["Schlaf", schlafTage.length ? `${zahlDe(schlafTage.reduce((s, x) => s + x.stunden, 0) / schlafTage.length)} h` : "–", energie.length ? `Energie ${ENERGIE[Math.round(energie.reduce((s, x) => s + x.energie, 0) / energie.length) - 1]}` : "im Schnitt"],
    ["Gewicht", gew.length ? `${zahlDe(gew[gew.length - 1])} kg` : "–", gew.length > 1 ? `${gew[gew.length - 1] - gew[0] > 0 ? "+" : ""}${zahlDe(gew[gew.length - 1] - gew[0])} kg diese Woche` : ""],
  ];
  $("#wochenbericht").innerHTML = `<h2>${sonntag ? "Dein Wochenbericht" : "Letzte 7 Tage"}</h2>
    <dl class="bericht">${zeilen.map(([t, w, k]) => `<div><dt>${t}</dt><dd>${w}${k ? ` <small>${k}</small>` : ""}</dd></div>`).join("")}</dl>
    <button class="textknopf" id="bericht-teilen">Wochenbericht teilen</button>`;
  $("#bericht-teilen").onclick = () => teilen(`Meine Woche (${datumDe(tage[0])} – ${datumDe(tage[6])}):\n💪 ${tausender(summe)} Liegestütze, ${geschafft}/7 Tage geschafft\n🔥 Serie ${a.serie} · Level ${x.level}` +
    (essTage.length ? `\n🍽️ Ø ${tausender(schnitt(essTage, "kcal"))} kcal` : "") + (schlafTage.length ? `\n😴 Ø ${zahlDe(schlafTage.reduce((s, x) => s + x.stunden, 0) / schlafTage.length)} h Schlaf` : "") + "\n#100x100");

  // 100-Tage-Raster
  const anzahl = Math.max(a.dauer, a.tagNr, a.ende ? tageZwischen(a.start, a.ende) + 1 : 0);
  let html = "";
  for (let k = 0; k < anzahl; k++) {
    const iso = plusTage(a.start, k), i = a.info(iso);
    let cls = "zelle", label = `Tag ${k + 1}, ${datumDe(iso)}: `;
    if (iso > a.heuteIso) { cls += " zukunft"; label += "kommt noch"; }
    else if (i.geschafft) { cls += " ok"; label += `${i.summe} geschafft`; }
    else if (i.pause) { cls += " pause"; label += "Pause"; }
    else if (a.liste[k]?.joker) { cls += " jokertag"; label += `verpasst, Joker hat die Serie gerettet (${i.summe})`; }
    else if (iso === a.heuteIso) label += `${i.summe} bisher`;
    else { cls += " weg"; label += `verpasst (${i.summe})`; }
    if (iso === a.heuteIso) cls += " heute";
    html += `<button class="${cls}" ${iso <= a.heuteIso ? `data-tag="${iso}"` : "disabled"} aria-label="${label}" title="${label}">${!i.geschafft && i.summe ? `<i class="fuell" style="height:${Math.min(100, i.summe / a.ziel * 100)}%"></i>` : ""}<span>${k + 1}</span></button>`;
  }
  $("#raster").innerHTML = html;
  $$("#raster [data-tag]").forEach(b => b.onclick = () => tagOeffnen(b.dataset.tag));

  const proz = Math.min(100, a.gesamt / a.zielGesamt * 100);
  const satzProTag = a.liste.filter(i => i.geschafft).map(i => i.saetze.length);
  const schnittSaetze = satzProTag.length ? zahlDe(satzProTag.reduce((s, y) => s + y, 0) / satzProTag.length) : "–";
  $("#zahlen").innerHTML = `
    <div><dt>Geschafft</dt><dd>${a.geschafft} <small>von ${a.dauer} Tagen</small></dd></div>
    <div><dt>Serie</dt><dd>${a.serie} <small>Rekord ${a.besteSerie}</small></dd></div>
    <div style="grid-column:1/-1"><dt>Gesamt</dt><dd>${tausender(a.gesamt)} <small>von ${tausender(a.zielGesamt)}</small></dd><div class="balken"><i style="width:${proz}%"></i></div></div>
    <div><dt>Bester Satz</dt><dd>${a.besterSatz || "–"} <small>am Stück</small></dd></div>
    <div><dt>Sätze pro Tag</dt><dd>${schnittSaetze} <small>im Schnitt</small></dd></div>
    <div style="grid-column:1/-1"><dt>Ziel erreicht</dt><dd>${a.ende ? datumLang(a.ende) : "geschafft"} ${a.ende && a.ende !== a.geplantesEnde ? `<small>geplant war ${datumLang(a.geplantesEnde)}</small>` : ""}</dd></div>`;

  // Bester Satz pro Tag
  const max = Math.max(10, ...a.liste.map(i => i.bester)), H = 130, W = breite($("#diagramm"), H), n = Math.max(a.liste.length, 30), bw = W / n;
  let svg = "";
  [.5, 1].forEach(f => { const y = H - 16 - (H - 30) * f; svg += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="rgba(236,238,228,.12)" stroke-dasharray="3 4"/><text x="0" y="${y - 3}" fill="#6f827b" font-size="11">${Math.round(max * f)}</text>`; });
  a.liste.forEach((i, k) => { if (!i.bester) return; const bh = (H - 30) * i.bester / max;
    svg += `<rect x="${k * bw + bw * .18}" y="${H - 16 - bh}" width="${Math.max(2, bw * .64)}" height="${bh}" rx="1.5" fill="${i.bester === a.besterSatz ? "#f0c33c" : "#a9b8b1"}"/>`; });
  if (!a.liste.some(i => i.bester)) svg += `<text x="0" y="${H - 40}" fill="#a9b8b1" font-size="14">Kommt, sobald du Sätze einträgst.</text>`;
  svg += `<text x="0" y="${H - 2}" fill="#6f827b" font-size="11">Tag 1</text>`;
  if (a.liste.length > 1) svg += `<text x="${W}" y="${H - 2}" fill="#6f827b" font-size="11" text-anchor="end">Tag ${a.liste.length}</text>`;
  $("#diagramm").innerHTML = svg;

  // Form: Anteil sauberer Liegestütze pro Tag (Kamera von der Seite)
  const formTage = Object.keys(D.tage).sort().map(d => [d, formTag(d)]).filter(([, f]) => f);
  const seit7 = plusTage(heuteIso(), -6), woche = formTage.filter(([d]) => d >= seit7), basisF = woche.length ? woche : formTage.slice(-7);
  if (basisF.length) {
    const n = basisF.reduce((s, [, f]) => s + f.n, 0), schnitt = Math.round(basisF.reduce((s, [, f]) => s + f.form * f.n, 0) / n);
    const fehler = {}; for (const [, f] of basisF) for (const [k, c] of Object.entries(f.fehler)) fehler[k] = (fehler[k] || 0) + c;
    const hf = haeufigsterFehler(fehler);
    $("#form-text").textContent = `${woche.length ? "Letzte 7 Tage" : "Zuletzt"}: Form ${schnitt} % bei ${tausender(n)} gefilmten Liegestützen.` +
      (hf ? ` Häufigster Fehler: ${FEHLERNAME[hf[0]] || hf[0]} (${hf[1]}×).` : " Keine Fehler – sauber!");
  } else $("#form-text").textContent = "Lass die Kamera von der Seite zählen, dann siehst du hier, wie sauber deine Liegestütze sind.";
  linienChart($("#form-chart"), formTage.map(([d, f]) => [d, f.form]), { nachkomma: 0, einheit: "%", leer: "" });

  // Max-Tests
  const t = D.tests;
  $("#tests-text").textContent = t.length ? `${t.length} ${t.length === 1 ? "Test" : "Tests"}, zuletzt ${t[t.length - 1].n} am Stück${t.length > 1 ? ` (${t[t.length - 1].n - t[0].n >= 0 ? "+" : ""}${t[t.length - 1].n - t[0].n} seit dem ersten)` : ""}.` : "Noch kein Max-Test. Starte ihn unter Training.";
  linienChart($("#tests-chart"), t.map(x => [x.datum, x.n]), { nachkomma: 0, einheit: "", leer: "" });

  // Meilensteine: erreichte und jeweils der nächste
  const werte = { tage: a.geschafft, gesamt: a.gesamt, serie: a.besteSerie, satz: a.besterSatz };
  const einheit = { tage: ["Tag", "Tage"], gesamt: ["Liegestütz", "Liegestütze"], serie: ["Tag Serie", "Tage Serie"], satz: ["am Stück", "am Stück"] };
  const naechste = {};
  $("#meilensteine").innerHTML = KATALOG.filter(m => { if (werte[m.art] >= m.schwelle) return true; if (naechste[m.art]) return false; return (naechste[m.art] = true); })
    .map(m => { const da = werte[m.art] >= m.schwelle;
      return `<li class="${da ? "da" : "offen"}"><span class="titel">${esc(m.titel)}</span><span class="text">${da ? esc(m.text) : `noch ${tausender(m.schwelle - werte[m.art])} ${einheit[m.art][m.schwelle - werte[m.art] === 1 ? 0 : 1]}`}</span></li>`; }).join("");
});
$("#btn-teilen").onclick = () => teilen();
