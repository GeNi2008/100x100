"use strict";
/* Einkaufswagen: Zutaten aus Rezepten sammeln, nach Gängen im Supermarkt sortiert, gleiche Zutaten zusammengefasst,
   abhaken, teilen. Vorbild: Paprika („combine ingredients and sort them by aisle“), Kenilworth/MealsUp (mehrere Rezepte,
   eine Liste), Rapp (Vorrat wie Salz und Öl zählt nicht als fehlend). */

const GAENGE = [["Obst und Gemüse", "🥦"], ["Fleisch und Fisch", "🥩"], ["Kühlregal", "🧀"], ["Brot und Backwaren", "🥖"], ["Nudeln, Reis, Getreide", "🍝"],
  ["Konserven und Gläser", "🥫"], ["Backen und Süßes", "🍫"], ["Öl, Essig, Gewürze", "🧂"], ["Tiefkühl", "🧊"], ["Getränke", "🍷"], ["Sonstiges", "🛒"]];
// Gang und Vorrat für die eigenen App-Rezepte (Zutaten-IDs aus rezepte.js)
const ZUTAT_GANG = {
  haferflocken: 4, skyr: 2, magerquark: 2, joghurt: 2, milch: 2, ei: 2, vollkornbrot: 3, broetchen: 3, wrap: 3, reis: 4, nudeln: 4, kartoffeln: 0, gnocchi: 2,
  couscous: 4, mehl: 6, haehnchen: 1, pute: 1, rinderhack: 1, schweinefilet: 1, lachs: 1, thunfisch: 5, kochschinken: 1, putenaufschnitt: 1, fischstaebchen: 8,
  wiener: 1, feta: 2, mozzarella: 2, gouda: 2, parmesan: 2, huettenkaese: 2, frischkaese: 2, whey: 10, kidney: 5, linsen: 4, kichererbsen: 5, mais: 5,
  passata: 5, tomatendose: 5, tomatenmark: 5, paprika: 0, zwiebel: 0, knoblauch: 0, brokkoli: 0, zucchini: 0, tomate: 0, kirschtomaten: 0, gurke: 0,
  spinat: 8, karotte: 0, erbsen: 8, champignons: 0, pfannengemuese: 8, salat: 0, banane: 0, apfel: 0, beeren: 8, honig: 5, erdnussmus: 5, oel: 7,
  butter: 2, kokosmilch: 5, sojasauce: 7, bruehe: 5, reiswaffel: 6 };
const ZUTAT_VORRAT = new Set(["oel", "mehl", "bruehe", "sojasauce", "honig"]);
const VORRAT_STANDARD = new Set(["salz", "öl", "wasser", "essig", "zucker", "mehl", "speisestärke", "butterschmalz", "sojasauce", "brühe", "vanillezucker", "hefe", "kakaopulver"]);

// Einheiten vereinheitlichen, damit „1 kg“ und „300 g“ zusammenpassen
function einheitNorm(n, e) {
  const k = (e || "").toLowerCase().replace(/\.$/, "");
  if (k === "kg" || k === "kilo") return [n * 1000, "g"];
  if (k === "gramm" || k === "gr") return [n, "g"];
  if (k === "l" || k === "liter" || k === "ltr") return [n * 1000, "ml"];
  if (k === "cl") return [n * 10, "ml"];
  if (k === "dl") return [n * 100, "ml"];
  if (/^(el|essl|esslöffel|eßlöffel)$/.test(k)) return [n, "EL"];
  if (/^(tl|teel|teelöffel)$/.test(k)) return [n, "TL"];
  if (/^(stück|stk|st)$/.test(k)) return [n, ""];
  return [n, e || ""];
}
const einkaufListe = () => D.einkauf || [];
function einkaufSetzen(liste, text, alt) {
  aktion({ typ: "einkauf", liste });
  if (text) toast(text, alt ? () => aktion({ typ: "einkauf", liste: alt }) : null);
}
// Posten zusammenfassen: gleiche Zutat + gleiche Einheit → Mengen addieren, Rezepte merken
function einkaufDazu(posten, rezeptName) {
  const alt = einkaufListe(), liste = JSON.parse(JSON.stringify(alt));
  let neu = 0;
  for (const p of posten) {
    const [n, e] = p.n != null ? einheitNorm(p.n, p.einheit) : [null, p.einheit || ""];
    const schluessel = (p.key || normal(p.text)) + "|" + e;
    const da = liste.find(x => !x.erledigt && x.schluessel === schluessel && (x.n == null) === (n == null));
    if (da) {
      if (n != null) da.n += n;
      if (!da.teile.some(t => t.rezept === rezeptName)) da.teile.push({ rezept: rezeptName, n }); else da.teile.find(t => t.rezept === rezeptName).n = (da.teile.find(t => t.rezept === rezeptName).n || 0) + (n || 0);
    } else {
      liste.push({ id: neueId(), schluessel, key: p.key || "", gang: p.gang ?? 10, n, einheit: e, text: p.text, teile: [{ rezept: rezeptName, n }], erledigt: false });
      neu++;
    }
  }
  einkaufSetzen(liste);
  toast(`${posten.length} ${posten.length === 1 ? "Zutat" : "Zutaten"} im Einkaufswagen`, () => einkaufAuf(), "Ansehen");
}
function rezeptAusWagen(name) {
  const alt = einkaufListe(), liste = [];
  for (const p of JSON.parse(JSON.stringify(alt))) {
    const t = p.teile.find(x => x.rezept === name);
    if (!t) { liste.push(p); continue; }
    p.teile = p.teile.filter(x => x !== t);
    if (!p.teile.length) continue;
    if (p.n != null && t.n != null) p.n = Math.max(0, p.n - t.n);
    liste.push(p);
  }
  einkaufSetzen(liste, `„${name}“ aus dem Einkaufswagen genommen`, alt);
}
// Eigene Sache: „1 l Milch“ → Menge, Einheit, Text; Gang aus der Rezeptsammlung raten
function eigeneSache(text) {
  const m = text.match(/^(\d+(?:[.,]\d+)?|[½¼¾])\s*(kg|g|l|ml|el|tl|stück|stk|pck|packung|dose|dosen|becher|bund|flasche|flaschen)?\.?\s+(.+)$/i);
  const n = m ? (({ "½": .5, "¼": .25, "¾": .75 })[m[1]] ?? parseFloat(m[1].replace(",", "."))) : null;
  const name = m ? m[3] : text, klein = normal(name);
  let gang = 10, key = "";
  const g = sammlungKopf?.gang || {};
  const treffer = Object.keys(g).filter(k => k.length >= 3 && (klein === k || klein.endsWith(k) || klein.startsWith(k))).sort((a, b) => b.length - a.length)[0];
  if (treffer) { gang = g[treffer]; key = treffer; }
  return { n, einheit: m?.[2] || "", text: name.trim(), key, gang };
}
const postenText = p => (p.n != null && p.n > 0 ? `${zahlSchoen(p.n, p.einheit)} ${p.einheit} ` : "") + p.text;

function einkaufZeichnen() {
  const liste = einkaufListe(), offen = liste.filter(p => !p.erledigt), erledigt = liste.filter(p => p.erledigt);
  $("#ek-zahl").textContent = liste.length ? `${offen.length} offen${erledigt.length ? ` · ${erledigt.length} im Wagen` : ""}` : "";
  const rezepte = [...new Set(liste.flatMap(p => p.teile.map(t => t.rezept)))].filter(x => x && x !== "Eigene Sachen");
  $("#ek-rezepte").innerHTML = rezepte.map((r, i) => `<button type="button" data-ek-rezept="${i}" title="Aus dem Einkaufswagen nehmen">${esc(r)} <span aria-hidden="true">×</span></button>`).join("");
  $$("[data-ek-rezept]").forEach(b => b.onclick = () => { if (confirm(`Zutaten von „${rezepte[+b.dataset.ekRezept]}“ aus dem Einkaufswagen nehmen?`)) rezeptAusWagen(rezepte[+b.dataset.ekRezept]); });
  if (!liste.length) {
    $("#ek-liste").innerHTML = `<p class="leise" style="margin:16px 0">Noch leer. Öffne ein Rezept und tipp auf „🛒 In den Einkaufswagen“ – oder schreib oben selbst etwas dazu.</p>`;
  } else {
    const zeile = p => `<label class="ek-posten${p.erledigt ? " fertig" : ""}"><input type="checkbox" data-ek="${p.id}" ${p.erledigt ? "checked" : ""}>
      <span class="t">${p.n != null && p.n > 0 ? `<b>${zahlSchoen(p.n, p.einheit)} ${esc(p.einheit)}</b> ` : ""}${esc(p.text)}${p.teile.length > 1 || (p.teile[0] && p.teile[0].rezept !== "Eigene Sachen" && rezepte.length > 1) ? `<small>${esc(p.teile.map(t => t.rezept).join(", "))}</small>` : ""}</span>
      <button type="button" class="weg" data-ek-weg="${p.id}" aria-label="${esc(p.text)} entfernen">×</button></label>`;
    let html = "";
    GAENGE.forEach(([name, ic], g) => {
      const l = offen.filter(p => (p.gang ?? 10) === g);
      if (l.length) html += `<h3 class="ek-gang"><span aria-hidden="true">${ic}</span> ${name}</h3>` + l.map(zeile).join("");
    });
    if (erledigt.length) html += `<h3 class="ek-gang">✓ Schon im Wagen</h3>` + erledigt.map(zeile).join("");
    $("#ek-liste").innerHTML = html;
  }
  $$("[data-ek]").forEach(c => c.onchange = () => {
    const liste2 = einkaufListe().map(p => p.id === c.dataset.ek ? Object.assign({}, p, { erledigt: c.checked }) : p);
    if (c.checked) vibrieren?.(15);
    einkaufSetzen(liste2);
  });
  $$("[data-ek-weg]").forEach(b => b.onclick = e => { e.preventDefault(); const alt = einkaufListe(); einkaufSetzen(alt.filter(p => p.id !== b.dataset.ekWeg), "Entfernt", alt); });
}
function einkaufAuf() { einkaufZeichnen(); oeffne("#d-einkauf"); }
RENDER.push(function zeichneEinkauf() {
  const l = einkaufListe(), offen = l.filter(p => !p.erledigt).length;
  const leiste = $("#rz-wagen");
  if (leiste) { leiste.hidden = !l.length; $("#rz-wagen-text").textContent = offen ? `Einkaufswagen: ${offen} ${offen === 1 ? "Sache" : "Sachen"} offen` : "Einkaufswagen: alles erledigt ✓"; }
  if ($("#d-einkauf").open) einkaufZeichnen();
});
$("#rz-wagen").onclick = einkaufAuf;
$("#ek-zu").onclick = () => $("#d-einkauf").close();
$("#ek-neu").onsubmit = e => {
  e.preventDefault();
  const t = $("#ek-text").value.trim(); if (!t) return;
  $("#ek-text").value = "";
  const p = eigeneSache(t), alt = einkaufListe();
  einkaufSetzen(alt.concat([{ id: neueId(), schluessel: (p.key || normal(p.text)) + "|" + p.einheit, key: p.key, gang: p.gang, n: p.n, einheit: p.einheit, text: p.text, teile: [{ rezept: "Eigene Sachen", n: p.n }], erledigt: false }]));
};
$("#ek-abgehakt").onclick = () => { const alt = einkaufListe(), l = alt.filter(p => !p.erledigt); if (l.length === alt.length) return toast("Noch nichts abgehakt"); einkaufSetzen(l, "Abgehakte entfernt", alt); };
$("#ek-leeren").onclick = () => { const alt = einkaufListe(); if (!alt.length || !confirm("Einkaufswagen ganz leeren?")) return; einkaufSetzen([], "Einkaufswagen geleert", alt); };
$("#ek-teilen").onclick = async () => {
  const offen = einkaufListe().filter(p => !p.erledigt);
  if (!offen.length) return toast("Nichts mehr offen");
  let text = "Einkaufsliste\n";
  GAENGE.forEach(([name], g) => { const l = offen.filter(p => (p.gang ?? 10) === g); if (l.length) text += `\n${name}\n` + l.map(p => "• " + postenText(p)).join("\n") + "\n"; });
  try { if (navigator.share) await navigator.share({ title: "Einkaufsliste", text }); else { await navigator.clipboard.writeText(text); toast("Einkaufsliste kopiert"); } }
  catch (e) { if (e.name !== "AbortError") { try { await navigator.clipboard.writeText(text); toast("Einkaufsliste kopiert"); } catch { toast("Teilen ging nicht"); } } }
};
