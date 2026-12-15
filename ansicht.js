"use strict";
/* Ansicht: Unter-Reiter statt endlos langer Seiten, Tipps zum Aufklappen, Wochenstreifen auf der Trainings-Seite.
   Häufigste Kritik in Bewertungen großer Fitness-Apps (MyFitnessPal, Fitbit): überladene Seiten, das Wichtige rutscht nach unten. */

const UNTERREITER = {
  "p-heute": [["zaehlen", "Zählen", "✋"], ["uebungen", "Übungen", "🏋️"], ["ziele", "Ziele", "🎯"]],
  "p-essen": [["heute", "Heute", "🍽️"], ["woche", "Woche", "📅"]],
  "p-koerper": [["gewicht", "Gewicht", "⚖️"], ["schlaf", "Schlaf und Schritte", "😴"], ["fotos", "Fotos", "📸"]],
  "p-tage": [["ueberblick", "Überblick", "📊"], ["rang", "Körper-Rang", "🏅"], ["tage", "100 Tage", "🗓️"], ["statistik", "Statistik", "📈"], ["erfolge", "Erfolge", "🏆"]],
};
const unterGemerkt = laden("lz_unter", {});
function unterZeigen(panelId, u, merkenAuch = true) {
  const p = document.getElementById(panelId); if (!p) return;
  p.querySelectorAll(":scope > [data-u]").forEach(el => el.classList.toggle("u-weg", el.dataset.u !== u));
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
