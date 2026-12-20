"use strict";
/* Übungsplan: Hantel- und Ausgleichsübungen im Menü auswählen, Sätze, Wiederholungen, Gewicht und Tage festlegen
   und unter Training → Weitere Übungen jeden Satz abhaken (wie eine Routine bei Hevy oder Strong, nur schlanker).
   - Der Plan steht in D.einstellungen.uebungsplan und wird mit dem Google-Konto abgeglichen.
   - Jeder abgehakte Satz ist ein normaler Übungs-Eintrag (typ = Übung, n = Wiederholungen, kg = Gewicht).
   - Die Übungen zählen für XP und für den Fleiß im Körper-Rang (Rücken, Schultern, Bizeps …). */

const UEBUNG_GRUPPEN = [
  ["ausgleich", "Rücken & hintere Schulter", "Der Ausgleich zu den Liegestützen"],
  ["schultern", "Schultern", ""],
  ["arme", "Arme", ""],
  ["beine", "Beine & Po", ""],
  ["bauch", "Bauch", ""],
];
// geraet: hantel | band | ohne | stange · seite: Wiederholungen je Seite · std: [Sätze, Wiederholungen] · kg: Gewicht eintragbar
// muskel: wie stark die Übung einen Muskel trifft (für den Fleiß im Körper-Rang, gleiche Skala wie raenge.js)
// ref: Übung gibt es schon als feste Übung (Klimmzüge, Rudern unter dem Tisch)
const KATALOG_UEBUNGEN = {
  rudern_kh: { name: "Einarmiges Rudern", gruppe: "ausgleich", geraet: "hantel", seite: true, std: [3, 10], kg: true, xp: 0.6,
    trifft: "oberer Rücken, hintere Schulter, Bizeps", muskel: { ruecken: 0.6, bizeps: 0.4, schultern: 0.3 },
    wie: "Knie und Hand auf eine Bank oder einen Stuhl, Rücken gerade. Hantel hochziehen und das Schulterblatt nach hinten drücken, langsam runterlassen, Oberkörper nicht mitdrehen. Ellbogen eng an der Hüfte = mehr breiter Rücken. Ellbogen etwas weiter raus (ca. 45°) und Richtung untere Brust = mehr hintere Schulter." },
  reverse_fly: { name: "Reverse Flys", gruppe: "ausgleich", geraet: "hantel", std: [3, 12], kg: true, xp: 0.5,
    trifft: "hintere Schulter, oberer Rücken", muskel: { schultern: 0.5, ruecken: 0.4 },
    wie: "Oberkörper weit vorbeugen, Rücken gerade, Arme leicht gebeugt. Hanteln seitlich hochheben, bis die Arme waagrecht sind, Schulterblätter zusammen, langsam runter. Leichtes Gewicht reicht, kein Schwung." },
  ytw: { name: "Y-T-W-Heben", gruppe: "ausgleich", geraet: "ohne", std: [2, 8], kg: false, xp: 0.3,
    trifft: "hintere Schulter, Schulterblätter", muskel: { schultern: 0.3, ruecken: 0.3 },
    wie: "Auf den Bauch legen, Stirn knapp über dem Boden. Arme nacheinander als Y, als T und als W abheben, Daumen zeigen nach oben, oben kurz halten. Einmal Y, T und W = eine Wiederholung." },
  pullapart: { name: "Band Pull-Aparts", gruppe: "ausgleich", geraet: "band", std: [4, 15], kg: false, xp: 0.2,
    trifft: "hintere Schulter, Schulterblätter", muskel: { schultern: 0.12, ruecken: 0.12 },
    wie: "Theraband schulterbreit vor der Brust greifen, Arme gestreckt. Auseinanderziehen, bis das Band fast die Brust berührt, Schulterblätter zusammen, langsam zurück. Passt gut direkt nach jedem Liegestütz-Satz." },
  facepull: { name: "Face Pulls", gruppe: "ausgleich", geraet: "band", std: [3, 15], kg: false, xp: 0.3,
    trifft: "hintere Schulter, Rotatoren", muskel: { schultern: 0.25, ruecken: 0.2 },
    wie: "Band in Kopfhöhe um einen festen Pfosten oder ein Geländer legen. Enden Richtung Gesicht ziehen, Ellbogen hoch und nach außen, am Ende zeigen die Fäuste neben die Ohren. Langsam zurück." },
  rudern: { ref: true, name: "Rudern unter dem Tisch", gruppe: "ausgleich", geraet: "ohne", std: [3, 8], kg: false,
    trifft: "Rücken, Bizeps, hintere Schulter",
    wie: "Nur an einem schweren, stabilen Tisch, der nicht kippen oder rutschen kann – vorher testen. Drunterlegen, Tischkante schulterbreit greifen, Körper gerade wie beim Liegestütz und die Brust zur Kante ziehen." },
  klimmzug: { ref: true, name: "Klimmzüge", gruppe: "ausgleich", geraet: "stange", std: [3, 5], kg: false,
    trifft: "Rücken, Bizeps",
    wie: "An einer fest montierten Stange. Aus dem Hängen hochziehen, bis das Kinn über der Stange ist, kontrolliert runter. Geht noch keiner: oben anfangen und langsam runterlassen üben." },
  seitheben: { name: "Seitheben", gruppe: "schultern", geraet: "hantel", std: [3, 12], kg: true, xp: 0.5,
    trifft: "seitliche Schulter", muskel: { schultern: 0.5 },
    wie: "Aufrecht stehen, Arme leicht gebeugt. Hanteln seitlich bis auf Schulterhöhe heben, nicht höher, langsam runter. Kein Schwung aus dem Rücken – lieber leichter." },
  schulterdruecken: { name: "Schulterdrücken", gruppe: "schultern", geraet: "hantel", std: [3, 10], kg: true, xp: 0.6,
    trifft: "vordere Schulter, Trizeps", muskel: { schultern: 0.7, trizeps: 0.4 },
    wie: "Sitzend oder stehend, Hanteln auf Schulterhöhe. Nach oben drücken, bis die Arme fast gestreckt sind, langsam zurück. Bauch fest, kein Hohlkreuz. Trifft wie Liegestütze vor allem die vordere Schulter – eher ein Extra als ein Ausgleich." },
  curl: { name: "Bizeps-Curls", gruppe: "arme", geraet: "hantel", std: [3, 12], kg: true, xp: 0.4,
    trifft: "Bizeps", muskel: { bizeps: 0.4 },
    wie: "Aufrecht stehen, Ellbogen bleiben am Körper. Hanteln hochbeugen, Handflächen zeigen nach oben, langsam runter. Kein Schwung aus dem Rücken." },
  hammer: { name: "Hammer-Curls", gruppe: "arme", geraet: "hantel", std: [3, 12], kg: true, xp: 0.4,
    trifft: "Bizeps, Unterarm", muskel: { bizeps: 0.4 },
    wie: "Wie Bizeps-Curls, aber die Daumen zeigen nach oben (Griff wie bei einem Hammer). Ellbogen bleiben am Körper." },
  trizeps_kh: { name: "Trizepsdrücken über Kopf", gruppe: "arme", geraet: "hantel", std: [3, 12], kg: true, xp: 0.4,
    trifft: "Trizeps", muskel: { trizeps: 0.5 },
    wie: "Hantel mit beiden Händen über den Kopf, Ellbogen zeigen nach vorn. Hantel langsam hinter den Kopf absenken und wieder hochdrücken. Ellbogen nicht weit nach außen." },
  goblet: { name: "Goblet-Kniebeuge", gruppe: "beine", geraet: "hantel", std: [3, 12], kg: true, xp: 0.6,
    trifft: "Beine, Po", muskel: { beine: 1.3, po: 1.1 },
    wie: "Hantel senkrecht vor der Brust halten. Tief in die Hocke, Knie zeigen in Richtung Zehen, Rücken gerade, Fersen bleiben am Boden. Aus den Fersen hochdrücken." },
  rdl: { name: "Rumänisches Kreuzheben", gruppe: "beine", geraet: "hantel", std: [3, 10], kg: true, xp: 0.6,
    trifft: "Po, Beinbeuger, unterer Rücken", muskel: { po: 1.2, beine: 0.7, ruecken: 0.3 },
    wie: "Hanteln vor den Oberschenkeln, Knie leicht gebeugt. Hüfte nach hinten schieben und die Hanteln eng an den Beinen bis knapp unters Knie führen, Rücken bleibt gerade. Po anspannen und hochkommen." },
  ausfall: { name: "Ausfallschritte", gruppe: "beine", geraet: "hantel", seite: true, std: [3, 10], kg: true, xp: 0.6,
    trifft: "Beine, Po", muskel: { beine: 1.1, po: 1 },
    wie: "Hanteln seitlich halten. Großer Schritt nach vorn, hinteres Knie fast bis zum Boden, vorderes Knie über dem Fuß. Zurückdrücken, dann die andere Seite." },
  russian: { name: "Russian Twists", gruppe: "bauch", geraet: "hantel", std: [3, 20], kg: true, xp: 0.3,
    trifft: "seitlicher Bauch", muskel: { bauch: 0.6 },
    wie: "Hinsetzen, Oberkörper leicht zurücklehnen, Rücken gerade. Hantel vor der Brust von einer Seite zur anderen drehen. Jede Seite zählt als eine Wiederholung." },
};
const GERAETE = [["alle", "Alle"], ["hantel", "Hantel"], ["ohne", "Ohne Gerät"], ["band", "Band"], ["stange", "Stange"]];
const GERAET_NAME = { hantel: "Kurzhantel", ohne: "ohne Gerät", band: "Theraband", stange: "Klimmzugstange" };
const WT_REIHE = [1, 2, 3, 4, 5, 6, 0];                   // Mo … So
const PLAN_STANDARD_TAGE = [1, 3, 6];                     // 2–3 Tage pro Woche mit Pause dazwischen
const VORSCHLAG = ["rudern_kh", "reverse_fly", "ytw"];     // Ausgleich zu den Liegestützen

// Name, XP und Muskeln der neuen Übungen auch für Körper-Rang, Bestwerte und Export bekannt machen
for (const [k, u] of Object.entries(KATALOG_UEBUNGEN)) {
  if (u.ref) continue;
  if (typeof UEBUNG_MUSKEL === "object") UEBUNG_MUSKEL[k] = u.muskel;
  if (typeof UEBUNG_NAME === "object") UEBUNG_NAME[k] = u.name;
}

const planListe = () => (Array.isArray(D.einstellungen.uebungsplan) ? D.einstellungen.uebungsplan : []).filter(p => KATALOG_UEBUNGEN[p.id]);
const planEintrag = (k, alt = {}) => { const u = KATALOG_UEBUNGEN[k];
  return { id: k, saetze: alt.saetze || u.std[0], wdh: alt.wdh || u.std[1], kg: alt.kg || 0, tage: Array.isArray(alt.tage) ? alt.tage : (k === "pullapart" ? [...WT_REIHE] : [...PLAN_STANDARD_TAGE]) }; };
function planSetzen(neu, text, alt) {
  aktion({ typ: "einstellungen", werte: { uebungsplan: neu } });
  if (text) toast(text, alt ? () => aktion({ typ: "einstellungen", werte: { uebungsplan: alt } }) : null);
}
const tageText = t => t.length === 7 ? "täglich" : !t.length ? "kein Tag" : WT_REIHE.filter(x => t.includes(x)).map(x => WT[x]).join(", ");
const satzText = (p, u) => `${p.saetze} × ${p.wdh}${u.seite ? " je Seite" : ""}${p.kg ? ` · ${zahlDe(p.kg)} kg` : ""}`;

// Was steht heute an? Für die Liste, die Startseite und die Kachel
const zusatzHeute = new Set();                             // „Heute frei“ antippen = heute trotzdem machen
function uebungsplanHeute() {
  const plan = planListe(), wt = new Date().getDay(), l = D.uebungen[heuteIso()] || [];
  const mit = p => Object.assign({}, p, { fertig: Math.min(p.saetze, l.filter(x => x.typ === p.id).length), gemacht: l.filter(x => x.typ === p.id).length });
  const dran = plan.filter(p => p.tage.includes(wt) || zusatzHeute.has(p.id) || l.some(x => x.typ === p.id && x.quelle === "plan")).map(mit);
  const frei = plan.filter(p => !dran.some(x => x.id === p.id));
  const saetze = dran.reduce((s, p) => s + p.saetze, 0), erledigt = dran.reduce((s, p) => s + p.fertig, 0);
  return { plan, dran, frei, saetze, erledigt, offen: dran.filter(p => p.fertig < p.saetze) };
}
window.uebungsplanHeute = uebungsplanHeute;

/* ---------- Abhaken unter Training → Weitere Übungen */
function satzAbhaken(p) {
  const u = KATALOG_UEBUNGEN[p.id], vorher = uebungsplanHeute(), id = neueId();
  const a = { typ: "uebung", id, datum: heuteIso(), uebung: p.id, n: p.wdh, zeit: jetztZeit(), quelle: "plan" };
  if (p.kg) a.kg = p.kg;
  aktion(a); vibrieren(25);
  const nachher = uebungsplanHeute(), x = nachher.dran.find(y => y.id === p.id);
  if (vorher.offen.length && !nachher.offen.length) { toast("Übungsplan für heute geschafft 💪", () => aktion({ typ: "loeschen", id })); vibrieren([40, 40, 120]); }
  else toast(`${u.name}: Satz ${x ? x.gemacht : ""}${x && x.gemacht <= p.saetze ? ` von ${p.saetze}` : ""} ✓`, () => aktion({ typ: "loeschen", id }));
  if (geraet.autoPause > 0 && x && x.gemacht < p.saetze) pauseStart(geraet.autoPause);
}
function satzWeg(p) {
  const l = (D.uebungen[heuteIso()] || []).filter(x => x.typ === p.id);
  const letzter = l.sort((a, b) => (a.zeit || "").localeCompare(b.zeit || "")).pop();
  if (letzter) loeschenMitRueckgaengig(letzter.id, `${KATALOG_UEBUNGEN[p.id].name}: Satz wieder offen`);
}
RENDER.push(function zeichneUebungsplan() {
  const box = $("#uebungsplan"); if (!box) return;
  const h = uebungsplanHeute();
  $("#plan-stand").textContent = h.dran.length ? `${h.erledigt} von ${h.saetze} Sätzen erledigt` : "";
  if (!h.plan.length) {
    box.innerHTML = `<div class="plan-leer"><p>Noch kein Übungsplan. Als <b>Ausgleich zu den Liegestützen</b> passen Übungen für Rücken und hintere Schulter, zum Beispiel ${VORSCHLAG.map(k => KATALOG_UEBUNGEN[k].name).join(", ")} – je 2–3-mal pro Woche.</p>
      <div class="knoepfe" style="margin-top:10px"><button class="knopf" id="plan-selbst">Selbst auswählen</button><button class="knopf haupt" id="plan-vorschlag">Vorschlag übernehmen</button></div></div>`;
    $("#plan-selbst").onclick = () => uebungsMenueAuf();
    $("#plan-vorschlag").onclick = () => { planSetzen(VORSCHLAG.map(k => planEintrag(k)), "Übungsplan angelegt: Mo, Mi, Sa – Tage und Gewicht änderst du über ⚙ an der Übung", []); };
    return;
  }
  const karte = p => {
    const u = KATALOG_UEBUNGEN[p.id], n = Math.max(p.saetze, p.gemacht), fertig = p.fertig >= p.saetze;
    return `<div class="planuebung${fertig ? " fertig" : ""}">
      <div class="pu-kopf"><button class="pu-name" data-pu-info="${p.id}"><b>${esc(u.name)}${fertig ? " ✓" : ""}</b><small>${esc(satzText(p, u))}</small></button>
        <button class="icon-btn pu-edit" data-pu-edit="${p.id}" aria-label="${esc(u.name)} ändern" title="Ändern">⚙</button></div>
      <div class="pu-saetze">${[...Array(n)].map((_, i) => `<button class="pu-satz${i < p.gemacht ? " ok" : ""}" data-pu="${p.id}" data-i="${i}" aria-pressed="${i < p.gemacht}" aria-label="Satz ${i + 1}${i < p.gemacht ? " erledigt – antippen macht ihn wieder offen" : " abhaken"}">${i < p.gemacht ? "✓" : i + 1}</button>`).join("")}</div>
    </div>`;
  };
  box.innerHTML = (h.dran.length ? h.dran.map(karte).join("") : `<p class="leer">Heute steht nichts im Plan – Pause gehört dazu.</p>`)
    + (h.frei.length ? `<p class="leise klein pu-frei-titel">Heute frei – antippen, um sie trotzdem zu machen:</p><div class="chips pu-frei">${h.frei.map(p => `<button data-pu-zusatz="${p.id}">${esc(KATALOG_UEBUNGEN[p.id].name)} <small>(${esc(tageText(p.tage))})</small></button>`).join("")}</div>` : "");
  box.querySelectorAll("[data-pu]").forEach(b => b.onclick = () => {
    const p = h.dran.find(x => x.id === b.dataset.pu); if (!p) return;
    if (+b.dataset.i < p.gemacht) satzWeg(p); else satzAbhaken(p);
  });
  box.querySelectorAll("[data-pu-edit]").forEach(b => b.onclick = () => uebungsMenueAuf(b.dataset.puEdit));
  box.querySelectorAll("[data-pu-info]").forEach(b => b.onclick = () => uebungsMenueAuf(b.dataset.puInfo));
  box.querySelectorAll("[data-pu-zusatz]").forEach(b => b.onclick = () => { zusatzHeute.add(b.dataset.puZusatz); zeichneUebungsplan(); });
});

/* ---------- Menü: Übungen auswählen und einstellen */
let menueFilter = "alle";
function uebungsMenueAuf(offen) {
  if (offen) menueFilter = "alle";
  menueZeichnen(offen ? [offen] : []);
  oeffne("#d-uebungen");
  if (offen) setTimeout(() => $(`#d-uebungen [data-um="${offen}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 60);
}
function menueZeichnen(offenListe) {
  const plan = planListe(), drin = k => plan.find(p => p.id === k);
  const aufgeklappt = new Set(offenListe || [...document.querySelectorAll("#um-liste details[open]")].map(d => d.dataset.um));
  $("#um-zahl").textContent = plan.length ? `${plan.length} im Plan` : "";
  $("#um-filter").innerHTML = GERAETE.map(([k, n]) => `<button type="button" data-umf="${k}" aria-pressed="${menueFilter === k}">${n}</button>`).join("");
  $$("#um-filter [data-umf]").forEach(b => b.onclick = () => { menueFilter = b.dataset.umf; menueZeichnen(); });
  const eintrag = ([k, u]) => {
    const p = drin(k);
    const felder = p ? `<div class="feldgitter um-felder">
        <label>Sätze<input type="number" inputmode="numeric" min="1" max="10" data-umfeld="saetze" value="${p.saetze}"></label>
        <label>Wdh.${u.seite ? " je Seite" : ""}<input type="number" inputmode="numeric" min="1" max="100" data-umfeld="wdh" value="${p.wdh}"></label>
        ${u.kg ? `<label>Gewicht (kg)<input type="number" inputmode="decimal" min="0" max="200" step="0.5" data-umfeld="kg" value="${p.kg || ""}" placeholder="z. B. 10"></label>` : ""}
      </div>
      <p class="block-titel" style="margin:12px 0 0">An diesen Tagen</p>
      <div class="arten um-tage">${WT_REIHE.map(t => `<button type="button" data-umtag="${t}" aria-pressed="${p.tage.includes(t)}">${WT[t]}</button>`).join("")}</div>
      <button type="button" class="textknopf um-raus" data-umraus="${k}">Aus dem Plan nehmen</button>`
      : `<button type="button" class="knopf haupt um-rein" data-umrein="${k}">+ In den Plan</button>`;
    return `<details class="um-uebung${p ? " drin" : ""}" data-um="${k}"${aufgeklappt.has(k) ? " open" : ""}>
      <summary><span class="t"><b>${esc(u.name)}</b><small>${esc(GERAET_NAME[u.geraet])} · ${esc(u.trifft)}</small></span>${p ? `<span class="um-status">✓ ${esc(tageText(p.tage))}</span>` : `<span class="um-plus" aria-hidden="true">+</span>`}</summary>
      <p class="um-wie">${esc(u.wie)}</p>${felder}</details>`;
  };
  let html = "";
  for (const [g, name, info] of UEBUNG_GRUPPEN) {
    const l = Object.entries(KATALOG_UEBUNGEN).filter(([, u]) => u.gruppe === g && (menueFilter === "alle" || u.geraet === menueFilter));
    if (l.length) html += `<h3 class="um-gruppe">${esc(name)}${info ? `<small>${esc(info)}</small>` : ""}</h3>` + l.map(eintrag).join("");
  }
  $("#um-liste").innerHTML = html || `<p class="leer">Keine Übung mit diesem Gerät.</p>`;

  $$("#um-liste [data-umrein]").forEach(b => b.onclick = () => {
    const k = b.dataset.umrein, alt = planListe();
    planSetzen([...alt, planEintrag(k)], `${KATALOG_UEBUNGEN[k].name} ist im Plan`, alt); menueZeichnen([k]);
  });
  $$("#um-liste [data-umraus]").forEach(b => b.onclick = () => {
    const k = b.dataset.umraus, alt = planListe();
    planSetzen(alt.filter(p => p.id !== k), `${KATALOG_UEBUNGEN[k].name} aus dem Plan genommen`, alt); menueZeichnen();
  });
  $$("#um-liste details.drin").forEach(d => {
    const k = d.dataset.um;
    const aendern = f => { const alt = planListe(); planSetzen(alt.map(p => p.id === k ? Object.assign({}, p, f(p)) : p)); };
    d.querySelectorAll("[data-umfeld]").forEach(inp => inp.onchange = () => {
      const f = inp.dataset.umfeld, grenzen = { saetze: [1, 10], wdh: [1, 100], kg: [0, 200] }[f];
      let v = zahl(inp.value, ...grenzen); if (f !== "kg") v = Math.max(1, Math.round(v)); else v = Math.round(v * 2) / 2;
      inp.value = f === "kg" && !v ? "" : v;
      aendern(() => ({ [f]: v }));
    });
    d.querySelectorAll("[data-umtag]").forEach(b => b.onclick = () => {
      const t = +b.dataset.umtag, an = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(an));
      aendern(p => ({ tage: an ? [...new Set([...p.tage, t])] : p.tage.filter(x => x !== t) }));
      const st = d.querySelector(".um-status"), p = planListe().find(x => x.id === k); if (st && p) st.textContent = `✓ ${tageText(p.tage)}`;
    });
  });
}
$("#btn-uebungsmenue").onclick = () => uebungsMenueAuf();
$("#um-zu").onclick = () => $("#d-uebungen").close();
