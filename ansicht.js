"use strict";
/* Ansicht: Unter-Reiter statt endlos langer Seiten, Tipps zum Aufklappen, Wochenstreifen auf der Trainings-Seite.
   Häufigste Kritik in Bewertungen großer Fitness-Apps (MyFitnessPal, Fitbit): überladene Seiten, das Wichtige rutscht nach unten. */

// Unter-Reiter nur dort, wo es wenige lange Abschnitte gibt (Nielsen Norman Group: Tabs für wenige lange Abschnitte,
// viele kurze besser auf eine Seite oder zum Aufklappen). Körper ist kurz genug für eine Seite; Essen hat seit den Rezepten zwei lange Teile.
const UNTERREITER = {
  "p-start": [["heute", "Heute", "☀️"], ["woche", "Woche", "📅"]],
  "p-heute": [["zaehlen", "Liegestütze", "✋"], ["uebungen", "Weitere Übungen", "🏋️"]],
  "p-essen": [["heute", "Heute", "🍽️"], ["rezepte", "Rezepte", "👨‍🍳"]],
  "p-tage": [["ueberblick", "Überblick", "📊"], ["rang", "Rang", "🏅"], ["zahlen", "Zahlen", "📈"], ["erfolge", "Erfolge", "🏆"]],
};
const unterGemerkt = laden("lz_unter", {});
function unterZeigen(panelId, u, merkenAuch = true) {
  const p = document.getElementById(panelId); if (!p) return;
  // als Attribut statt Klasse, weil manche Anzeigen ihre Klassen beim Neuzeichnen neu setzen
  p.querySelectorAll(":scope > [data-u]").forEach(el => { if (el.dataset.u !== u) el.dataset.aus = ""; else delete el.dataset.aus; });
  p.querySelectorAll(":scope > .unterreiter button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.unter === u)));
  if (merkenAuch) { unterGemerkt[panelId] = u; merken("lz_unter", unterGemerkt); }
}
for (const [id, liste] of Object.entries(UNTERREITER)) {
  const p = document.getElementById(id); if (!p) continue;
  const leiste = document.createElement("div");
  leiste.className = "unterreiter"; leiste.setAttribute("role", "tablist"); leiste.setAttribute("aria-label", "Unterbereiche");
  leiste.innerHTML = liste.map(([u, name, ic]) => `<button type="button" role="tab" data-unter="${u}"><span class="ic" aria-hidden="true">${ic}</span>${name}</button>`).join("");
  p.prepend(leiste);
  leiste.querySelectorAll("button").forEach(b => b.onclick = () => {
    unterZeigen(id, b.dataset.unter);
    if (leiste.getBoundingClientRect().top < 0) leiste.scrollIntoView({ block: "start" });
    b.scrollIntoView({ inline: "nearest", block: "nearest" });
  });
  unterZeigen(id, liste.some(x => x[0] === unterGemerkt[id]) ? unterGemerkt[id] : liste[0][0], false);
}

/* ---------- Tipps als aufklappbare Karten mit Symbol */
const TIPP_SYMBOLE = { "Kamera": "🎥", "Joker": "❄️", "Workouts": "⏱️", "Tagesform": "😴", "Ein sauberer": "✅", "Rücken": "🧗", "Über den Tag": "🕐",
  "Wenn mal": "🩹", "Warnsignale": "⚠️", "Essen": "🍽️", "Varianten": "🔀", "Deine Daten": "💾" };
(function tippsAufklappbar() {
  const box = document.getElementById("p-tipps"); if (!box) return;
  const kopf = document.createElement("p"); kopf.className = "leise klein"; kopf.style.margin = "4px 0 10px";
  kopf.textContent = "Antippen zum Aufklappen.";
  box.prepend(kopf);
  box.querySelectorAll(":scope > section").forEach(sec => {
    const h = sec.querySelector("h2"); if (!h) return;
    const titel = h.textContent.trim(), ic = Object.entries(TIPP_SYMBOLE).find(([k]) => titel.startsWith(k))?.[1] || "💡";
    const d = document.createElement("details"); d.className = "tipp";
    const s = document.createElement("summary");
    s.innerHTML = `<span class="ic" aria-hidden="true">${ic}</span><span class="t"></span><span class="pf" aria-hidden="true">›</span>`;
    s.querySelector(".t").textContent = titel;
    h.remove(); d.append(s, ...sec.childNodes); sec.replaceWith(d);
  });
})();

/* ---------- Wochenstreifen Mo–So (wie bei Habit-Apps): auf einen Blick, welche Tage geschafft sind */
RENDER.push(function zeichneWochenstreifen() {
  const box = $("#wochenstreifen"); if (!box) return;
  const a = auswertung(D), heute = heuteIso(), wt = new Date(zuMs(heute)).getUTCDay(), montag = plusTage(heute, -((wt + 6) % 7));
  const namen = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  box.innerHTML = namen.map((n, i) => {
    const d = plusTage(montag, i), info = a.info(d), zukunft = d > heute, vorStart = d < a.start;
    const anteil = Math.min(1, info.summe / a.ziel), joker = a.liste.find(x => x.datum === d)?.joker;
    let cls = "tag", inhalt = "";
    if (zukunft || vorStart) cls += " leer";
    else if (info.geschafft) { cls += " ok"; inhalt = "✓"; }
    else if (info.pause) { cls += " pause"; inhalt = "⏸"; }
    else if (joker) { cls += " joker"; inhalt = "❄"; }
    else if (d < heute) { cls += " weg"; inhalt = "✕"; }
    if (d === heute) cls += " heute";
    const ring = !zukunft && !vorStart && !info.geschafft && anteil > 0 ? `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" pathLength="100" style="stroke-dasharray:${(anteil * 100).toFixed(1)} 100"/></svg>` : "";
    const label = `${n}: ${zukunft ? "kommt noch" : vorStart ? "vor dem Start" : info.geschafft ? "geschafft" : info.pause ? "Pause" : joker ? "Joker" : `${info.summe} von ${a.ziel}`}`;
    return `<button type="button" class="${cls}" ${!zukunft && !vorStart ? `data-tag="${d}"` : "disabled"} aria-label="${label}" title="${label}"><span class="kreis">${ring}<b>${inhalt || (d === heute ? info.summe : "")}</b></span><small>${n}</small></button>`;
  }).join("");
  box.querySelectorAll("[data-tag]").forEach(b => b.onclick = () => tagOeffnen(b.dataset.tag));
});

/* ---------- Kalorien-Ring auf der Essen-Seite */
RENDER.push(function zeichneKcalRing() {
  const ring = $("#kcal-ring"); if (!ring) return;
  const w = tagesWerte(heuteIso()), ziel = D.einstellungen.kcalZiel || 0;
  const anteil = ziel ? Math.min(1, w.kcal / ziel) : 0, drueber = ziel && w.kcal > ziel;
  ring.style.strokeDasharray = `${(anteil * 100).toFixed(1)} 100`;
  ring.classList.toggle("drueber", !!drueber);
  $("#kcal-ring-text").innerHTML = !ziel ? `<small>kein Ziel</small>` : drueber ? `<b>+${tausender(w.kcal - ziel)}</b><small>drüber</small>` : `<b>${tausender(ziel - w.kcal)}</b><small>übrig</small>`;
});

/* ---------- Startseite: heutiger Stand, ein klarer Start-Knopf und Kacheln zu allen Bereichen
   (Muster aus Samsung Health, Apple Fitness und Fitbit: Kacheln antippen führt zum Bereich; Kacheln abwählbar) */
function gehZu(t, u) { tab(t); if (u) unterZeigen(t === "tage" ? "p-tage" : "p-" + t, u); else if (t === "essen") unterZeigen("p-essen", "heute"); window.scrollTo(0, 0); }
const KACHELN = [
  { id: "essen", ic: "🍽️", titel: "Essen", zeigen: () => geraet.tabEssen !== false, ziel: ["essen"], daten: () => {
      const w = tagesWerte(heuteIso()), zl = zieleJetzt(), z = zl.kcal;
      const eiw = zl.eiweiss ? ` · ${zl.eiweiss > w.eiweiss ? `${Math.round(zl.eiweiss - w.eiweiss)} g Eiweiß` : "Eiweiß ✓"}` : "";
      return { wert: `${tausender(w.kcal)} kcal`, info: z ? (w.kcal <= z ? `noch ${tausender(z - w.kcal)}${eiw}` : `${tausender(w.kcal - z)} drüber`) : "kein Ziel gesetzt", anteil: z ? w.kcal / z : null }; } },
  { id: "einkauf", ic: "🛒", titel: "Einkaufswagen", zeigen: () => (D.einkauf || []).length > 0, ziel: null, auf: () => einkaufAuf(), daten: () => {
      const l = D.einkauf || [], offen = l.filter(p => !p.erledigt).length, rez = new Set(l.flatMap(p => p.teile.map(t => t.rezept)).filter(x => x !== "Eigene Sachen")).size;
      return { wert: offen ? `${offen} offen` : "alles da ✓", info: rez ? `aus ${rez} ${rez === 1 ? "Rezept" : "Rezepten"}` : "eigene Liste", anteil: l.length ? 1 - offen / l.length : null }; } },
  { id: "rezept", ic: "👨‍🍳", titel: "Rezeptidee", zeigen: () => geraet.tabEssen !== false && typeof rangliste === "function", ziel: ["essen", "rezepte"], daten: () => {
      if (mahlzeitZiel(mahlzeitJetzt()).wenig) return { wert: "Ziel erreicht ✓", info: "Heute passt nichts Großes mehr" };
      const x = rangliste(mahlzeitJetzt(), rzFilter)[0]; if (!x) return { wert: "–", info: "Rezepte ansehen" };
      const w = rezeptWerte(x.r);
      return { wert: x.r.n, klein: true, info: `${x.r.ic} ${tausender(w.kcal * x.f)} kcal · ${Math.round(w.eiweiss * x.f)} g Eiweiß` }; } },
  { id: "trinken", ic: "💧", titel: "Trinken", zeigen: () => geraet.tabEssen !== false, ziel: ["essen"], daten: () => {
      const w = tagesWerte(heuteIso()), z = D.einstellungen.trinkZiel, ml = String(geraet.wasser || "250-500").split("-")[0];
      return { wert: `${zahlDe(w.trinken / 1000, 1)} L`, info: z ? `von ${zahlDe(z / 1000, 1)} L` : "getrunken", anteil: z ? w.trinken / z : null, knopf: [`+${ml}`, () => $("[data-wasser]")?.click()] }; } },
  { id: "gewicht", ic: "⚖️", titel: "Gewicht", zeigen: () => geraet.tabKoerper !== false, ziel: ["koerper"], daten: () => {
      const g = Object.entries(D.koerper).filter(([, k]) => k.gewicht).sort(([a], [b]) => a.localeCompare(b));
      if (!g.length) return { wert: "–", info: "noch nichts eingetragen" };
      const [d, k] = g[g.length - 1], vor = g.filter(([x]) => x <= plusTage(d, -7)).pop(), diff = vor ? k.gewicht - vor[1].gewicht : null;
      return { wert: `${zahlDe(k.gewicht)} kg`, info: diff == null ? datumDe(d) : `${diff > 0 ? "+" : ""}${zahlDe(diff)} kg in 7 Tagen` }; } },
  { id: "schlaf", ic: "😴", titel: "Schlaf", zeigen: () => geraet.tabKoerper !== false, ziel: ["koerper"], daten: () => {
      const s = D.schlaf[heuteIso()] || {}, tf = typeof tagesform === "function" ? tagesform(heuteIso()) : null;
      return { wert: s.stunden ? `${zahlDe(s.stunden)} h` : "–", info: tf ? `Tagesform ${tf.name}` : "letzte Nacht" }; } },
  { id: "rang", ic: "🏅", titel: "Körper-Rang", zeigen: () => geraet.rangZeigen !== false && typeof rangAuswertung === "function", ziel: ["tage", "rang"], daten: () => {
      const a = rangAuswertung(D);
      return { wert: a.gesamt.text, chip: a.gesamt, info: a.gesamt.index < 0 ? "noch keine Sätze" : `stärkster: ${a.staerkster.name}` }; } },
  { id: "tage", ic: "🗓️", titel: "100 Tage", zeigen: () => true, ziel: ["tage", "zahlen"], daten: () => {
      const a = auswertung(D);
      return { wert: `${a.geschafft} geschafft`, info: `Serie ${a.serie} · Rekord ${a.besteSerie}`, anteil: a.geschafft / a.dauer }; } },
  { id: "level", ic: "⭐", titel: "Level", zeigen: () => geraet.spiel !== false, ziel: ["tage", "ueberblick"], daten: () => {
      const x = xpAuswertung(D);
      return { wert: `Level ${x.level}`, info: `noch ${tausender(x.bis - x.xp)} XP`, anteil: (x.xp - x.von) / (x.bis - x.von) }; } },
  { id: "quests", ic: "🎯", titel: "Wochen-Quests", zeigen: () => geraet.spiel !== false && typeof questsJetzt === "function" && heuteIso() >= D.einstellungen.start, ziel: ["tage", "erfolge"], daten: () => {
      const q = questsJetzt(), f = q.filter(x => x.fertig).length, offen = q.find(x => !x.fertig);
      return { wert: `${f} von ${q.length}`, info: offen ? offen.titel : "alle geschafft ✓", anteil: f / q.length }; } },
  { id: "uebungen", ic: "🏋️", titel: "Weitere Übungen", zeigen: () => true, ziel: ["heute", "uebungen"], daten: () => {
      const p = typeof uebungsplanHeute === "function" ? uebungsplanHeute() : null;
      if (p && p.dran.length) return { wert: `${p.erledigt} von ${p.saetze}`, info: p.offen.length ? `Sätze · noch ${p.offen.map(x => KATALOG_UEBUNGEN[x.id].name).join(", ")}` : "Übungsplan heute geschafft ✓", anteil: p.erledigt / p.saetze };
      const l = D.uebungen[heuteIso()] || [], n = l.filter(u => u.typ !== "plank").reduce((x, u) => x + u.n, 0);
      return { wert: n ? `${n} heute` : "–", info: p && p.plan.length ? "Übungsplan: heute frei" : "Übungsplan, Kniebeugen, Klimmzüge …" }; } },
  { id: "tipps", ic: "💡", titel: "Tipps", zeigen: () => true, ziel: ["tipps"], daten: () => ({ wert: "Technik", info: "Kamera, Pausen, Essen" }) },
];
RENDER.push(function zeichneStart() {
  const box = $("#start-kacheln"); if (!box) return;
  const a = auswertung(D), h = a.heute, rest = a.ziel - h.summe;
  $("#start-zahl").textContent = h.summe;
  $("#start-rest").textContent = a.tagNr < 1 ? `Start am ${datumLang(a.start)}` : h.geschafft ? `von ${a.ziel} – Tag ${a.tagNr} geschafft ✓` : h.pause ? `von ${a.ziel} – heute Pause` : `von ${a.ziel} Liegestützen · noch ${rest}`;
  $("#start-balken").style.width = `${Math.min(100, h.summe / a.ziel * 100)}%`;

  // Heute dran: höchstens vier kurze Punkte
  const dran = [], heute = heuteIso(), saetze = D.tage[heute]?.saetze || [];
  if (!h.geschafft && !h.pause && a.tagNr >= 1) {
    const x = naechsterPlan(saetze, h.summe, a.ziel);
    if (x) {
      const titel = x.status === "spaeter" ? `Als Nächstes${x.uhr ? ` ab ${x.uhr}` : ""}` : x.status === "verpasst" ? "Nachholen" : "Als Nächstes";
      const verp = x.verpasst.length && x.fehlt > 0 ? ` <small class="leise">· ${esc(x.verpasst.map(y => y.p.wenn).join(", "))} verpasst – die ${x.fehlt} irgendwann dazwischen nachholen</small>` : "";
      dran.push({ ic: x.status === "verpasst" ? "↩️" : "➡️", text: `${titel}: <b>${esc(x.p.wenn)}</b>${x.gemacht ? ` <small class="leise">${x.gemacht} von ${x.p.n}</small>` : ""}${verp}`, knopf: [`+${x.offen}`, () => neuerSatz(x.offen, { plan: x.p.wenn })], ziel: ["heute", "zaehlen"] });
    }
  }
  const up = typeof uebungsplanHeute === "function" ? uebungsplanHeute() : null;
  if (up && up.offen.length) dran.push({ ic: "🏋️", text: `Übungsplan: <b>${up.offen.length === 1 ? esc(KATALOG_UEBUNGEN[up.offen[0].id].name) : `${up.offen.length} Übungen`}</b> offen`, ziel: ["heute", "uebungen"] });
  const letzter = D.tests[D.tests.length - 1];
  if (a.tagNr >= 1 && (!letzter || tageZwischen(letzter.datum, heute) >= (D.einstellungen.testAbstand || 14))) dran.push({ ic: "📈", text: "<b>Max-Test fällig</b> – ein Satz, so viele wie sauber gehen", ziel: ["heute", "uebungen"] });
  const v = VARIANTEN[new Date(zuMs(heute)).getUTCDay()];
  if (v && !["Normal", "Locker"].includes(v[0])) dran.push({ ic: "🔀", text: `Variante heute: <b>${esc(v[0])}</b>`, ziel: ["heute", "uebungen"] });
  const ohne = typeof ohneKalorien === "function" ? ohneKalorien().length : 0;
  if (ohne && geraet.tabEssen !== false) dran.push({ ic: "🍽️", text: `<b>${ohne}</b> ${ohne === 1 ? "Eintrag" : "Einträge"} ohne Kalorien`, ziel: ["essen"] });
  const zl = zieleJetzt(), wh = tagesWerte(heute), stunde = new Date().getHours();
  if (zl.eiweiss && geraet.tabEssen !== false && stunde >= 15 && wh.eiweiss < zl.eiweiss * .6) dran.push({ ic: "🍗", text: `Noch <b>${Math.round(zl.eiweiss - wh.eiweiss)} g Eiweiß</b> offen – Rezept dazu`, ziel: ["essen", "rezepte"] });
  $("#start-dran").innerHTML = dran.slice(0, 4).map((x, i) => `<li><button class="zeile-knopf" data-dran="${i}"><span class="ic" aria-hidden="true">${x.ic}</span><span class="t">${x.text}</span>${x.knopf ? "" : '<span class="pf" aria-hidden="true">›</span>'}</button>${x.knopf ? `<button class="mini-knopf" data-dran-knopf="${i}">${x.knopf[0]}</button>` : ""}</li>`).join("");
  $$("#start-dran [data-dran]").forEach(b => b.onclick = () => gehZu(...dran[+b.dataset.dran].ziel));
  $$("#start-dran [data-dran-knopf]").forEach(b => b.onclick = () => dran[+b.dataset.dranKnopf].knopf[1]());

  // Kacheln
  const aus = geraet.kachelnAus || [], liste = KACHELN.filter(k => !aus.includes(k.id) && k.zeigen());
  box.innerHTML = liste.map(k => {
    let d; try { d = k.daten(); } catch (e) { console.error(e); d = { wert: "–", info: "" }; }
    k._d = d;
    return `<div class="kachel" role="button" tabindex="0" data-kachel="${k.id}"><div class="kopf"><span class="ic" aria-hidden="true">${k.ic}</span><span class="titel">${k.titel}</span>${d.knopf ? `<button class="mini-knopf" data-kachel-knopf="${k.id}">${d.knopf[0]}</button>` : ""}</div>
      <div class="wert${d.klein ? " klein" : ""}">${d.chip ? rangChip(d.chip, true) : esc(d.wert)}</div><div class="info">${esc(d.info || "")}</div>
      ${d.anteil != null ? `<i class="mbalken"><b style="width:${Math.min(100, Math.max(0, d.anteil * 100)).toFixed(0)}%;background:var(--band)"></b></i>` : ""}</div>`;
  }).join("");
  box.querySelectorAll("[data-kachel]").forEach(el => {
    const k = KACHELN.find(x => x.id === el.dataset.kachel);
    el.onclick = e => { if (e.target.closest("[data-kachel-knopf]")) return; k.auf ? k.auf() : gehZu(...k.ziel); };
    el.onkeydown = e => { if (e.key === "Enter") k.auf ? k.auf() : gehZu(...k.ziel); };
  });
  box.querySelectorAll("[data-kachel-knopf]").forEach(b => b.onclick = e => { e.stopPropagation(); KACHELN.find(x => x.id === b.dataset.kachelKnopf)._d.knopf[1](); });
});
$("#start-kamera").onclick = () => kameraAuf("liegestuetz");
$("#start-zaehlen").onclick = () => gehZu("heute", "zaehlen");
