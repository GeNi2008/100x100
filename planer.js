"use strict";
/* Planer (nach dem „Scoreboard“-Video): Termine mit Eingabe wie gesprochen, Woche mit Zeitraster, To-dos, Top 3,
   „Kopf frei“-Zettel mit Sortieren. Daten: D.termine, D.todos, D.kopf – laufen über aktion() und damit auch über den Abgleich. */

const PWT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const WT_LANG = ["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"];
const MONATE = ["jan", "feb", "mär", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "dez"];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const ausIso = s => { const [y, m, t] = s.split("-").map(Number); return new Date(y, m - 1, t); };
const wtNr = d => (d.getDay() + 6) % 7;                         // Mo = 0
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const montag = d => plus(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -wtNr(d));
const minuten = hhmm => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
const hhmm = min => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/* ---------- Text wie gesprochen → Termin oder To-do
   „Zahnarzt Di 16 Uhr“, „Gym Mo Mi Fr 7 Uhr“, „Training jeden Dienstag 18:30–20 Uhr“, „Mamas Geburtstag 20. Jan“,
   „Arzt am 23.12. um 9:15“, „Party morgen 20 Uhr“, „Lernen 14-16 Uhr“, „Mittagessen mit Sam Fr 12“ */
function verstehen(text, heute = new Date()) {
  let t = " " + text.trim() + " ", datum = null, tage = [], jede = false, von = null, bis = null, ganz = false;
  const weg = rx => { t = t.replace(rx, " "); };
  // Wiederholung
  if (/\s(jeden|jede|jedes|immer|wöchentlich)\s/i.test(t)) { jede = true; weg(/\s(jeden|jede|jedes|immer|wöchentlich)\s/gi); }
  // Uhrzeit-Spanne „14-16 Uhr“, „14:00–15:30“, „von 9 bis 11“
  const zeit = "(\\d{1,2})(?:[:.](\\d{2}))?";
  let m = t.match(new RegExp(`\\s(?:von\\s+)?${zeit}\\s*(?:uhr\\s*)?(?:-|–|bis)\\s*${zeit}\\s*(?:uhr)?(?=\\s)`, "i"));
  if (m && +m[1] < 24 && +m[3] < 25) { von = +m[1] * 60 + (+m[2] || 0); bis = +m[3] * 60 + (+m[4] || 0); weg(m[0]); }
  if (von == null) {
    m = t.match(new RegExp(`\\s(?:um\\s+|ab\\s+)?${zeit}\\s*uhr(?=\\s)`, "i")) || t.match(/\s(?:um|ab)\s+(\d{1,2})(?:[:.](\d{2}))?(?=\s)/i) || t.match(/\s(\d{1,2})[:.](\d{2})(?=\s)/);
    if (m && +m[1] < 24) { von = +m[1] * 60 + (+m[2] || 0); weg(m[0]); }
    else if ((m = t.match(/\shalb\s+(\d{1,2})(?=\s)/i))) { von = (+m[1] - 1) * 60 + 30; weg(m[0]); }
  }
  if (von != null && /\s(abends|nachmittags|heute abend)\s/i.test(t) && von < 12 * 60) von += 12 * 60;
  weg(/\s(abends|morgens|nachmittags|vormittags|mittags)\s/gi);
  // Datum „23.12.“, „23.12.2026“, „20. Jan“, „20. Januar“
  if ((m = t.match(/\s(?:am\s+)?(\d{1,2})\.\s?(\d{1,2})\.(\d{2,4})?(?=\s)/i))) {
    const j = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : heute.getFullYear();
    let d = new Date(j, +m[2] - 1, +m[1]); if (!m[3] && d < plus(heute, -1)) d = new Date(j + 1, +m[2] - 1, +m[1]);
    datum = d; weg(m[0]);
  } else if ((m = t.match(/\s(?:am\s+)?(\d{1,2})\.?\s+(jan|feb|mär|maer|apr|mai|jun|jul|aug|sep|okt|nov|dez)[a-zä]*\.?(?:\s+(\d{4}))?(?=\s)/i))) {
    const mon = MONATE.indexOf(m[2].toLowerCase().replace("maer", "mär").slice(0, 3)), j = m[3] ? +m[3] : heute.getFullYear();
    let d = new Date(j, mon, +m[1]); if (!m[3] && d < plus(heute, -1)) d = new Date(j + 1, mon, +m[1]);
    datum = d; weg(m[0]);
  }
  // heute / morgen / übermorgen / in N Tagen
  if (!datum) {
    if ((m = t.match(/\s(heute|übermorgen|uebermorgen|morgen)\s/i))) { datum = plus(heute, { heute: 0, morgen: 1, übermorgen: 2, uebermorgen: 2 }[m[1].toLowerCase()]); weg(m[0]); }
    else if ((m = t.match(/\sin\s+(\d+)\s+tag(en)?\s/i))) { datum = plus(heute, +m[1]); weg(m[0]); }
  }
  // Wochentage „Mo“, „Montag“, „montags“, „Mo, Mi und Fr“
  const wtRx = /\s(mo|di|mi|do|fr|sa|so|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(s)?\.?,?(?=\s)/gi;
  let w;
  while ((w = wtRx.exec(t))) {
    const k = w[1].toLowerCase(), nr = k.length <= 2 ? ["mo", "di", "mi", "do", "fr", "sa", "so"].indexOf(k) : WT_LANG.indexOf(k);
    if (nr >= 0 && !tage.includes(nr)) tage.push(nr);
    if (w[2]) jede = true;                                       // „montags“
  }
  if (tage.length) { weg(wtRx); weg(/\s(und|nächste[nrs]?|kommende[nrs]?)\s/gi); }
  if (tage.length > 1) jede = true;                              // „Gym Mo Mi Fr“ = jede Woche
  if (!datum && tage.length) {                                   // nächster passender Tag (heute zählt, wenn die Zeit noch kommt)
    const jetzt = heute.getHours() * 60 + heute.getMinutes();
    for (let i = 0; i < 8; i++) { const d = plus(heute, i); if (tage.includes(wtNr(d)) && !(i === 0 && von != null && von < jetzt && !jede)) { datum = d; break; } }
  }
  const erkannt = !!(datum || tage.length || von != null);
  if (!datum && von != null) datum = heute;
  if (datum && von == null) ganz = true;
  if (von != null && bis == null) bis = von + 60;
  const titel = t.replace(/\s(um|am|ab|von|bis|uhr)\s/gi, " ").replace(/\s+/g, " ").replace(/^[\s,–-]+|[\s,–-]+$/g, "").trim();
  if (!erkannt) return { art: "todo", text: text.trim() };
  return { art: "termin", titel: titel ? titel[0].toUpperCase() + titel.slice(1) : "Termin", datum: iso(datum || heute), von: von == null ? null : hhmm(von), bis: bis == null ? null : hhmm(Math.min(bis, 24 * 60 - 1)),
    ganz, wdh: jede ? { tage: tage.length ? tage.sort() : [wtNr(datum || heute)] } : null };
}

/* ---------- Termine einer Woche (eigene, wiederholte, Google) */
const eigeneTermine = () => D.termine || [];
function termineAm(datum) {
  const d = ausIso(datum), wt = wtNr(d), liste = [];
  for (const x of eigeneTermine()) {
    if (x.wdh) { if (x.wdh.tage.includes(wt) && datum >= x.datum && !(x.ausnahmen || []).includes(datum) && (!x.wdh.bis || datum <= x.wdh.bis)) liste.push({ ...x, am: datum }); }
    else if (x.datum === datum) liste.push({ ...x, am: datum });
  }
  for (const g of googleTermine()) {
    const s = g.start.slice(0, 10), e = g.ganz ? iso(plus(ausIso(g.ende.slice(0, 10)), -1)) : g.ende.slice(0, 10);
    if (datum >= s && datum <= e) {
      const von = g.ganz ? null : (s === datum ? g.start.slice(11, 16) : "00:00"), bis = g.ganz ? null : (e === datum ? g.ende.slice(11, 16) : "23:59");
      liste.push({ id: "g-" + g.id + "-" + datum, google: g, titel: g.titel, am: datum, von, bis, ganz: g.ganz, farbe: g.farbe });
    }
  }
  return liste.sort((a, b) => (a.ganz ? -1 : 0) - (b.ganz ? -1 : 0) || (a.von || "").localeCompare(b.von || ""));
}
let googleStand = (() => { try { return JSON.parse(localStorage.getItem("lz_gkal")) || null; } catch { return null; } })();
const googleTermine = () => geraet.googleKalender === false ? [] : (googleStand?.termine || []);
window.addEventListener("lz-kalender", e => { if (e.detail) { googleStand = e.detail; try { localStorage.setItem("lz_gkal", JSON.stringify(e.detail)); } catch {} zeichne(); } });

/* ---------- To-dos, Top 3, Kopf frei */
const heuteS = () => heuteIso();
const todos = () => D.todos || [];
const offeneTodos = () => todos().filter(x => !x.erledigt);
const top3 = () => todos().filter(x => x.top === heuteS()).slice(0, 3);
function todoNeu(text, extra = {}) { const t = text.trim(); if (!t) return; aktion({ typ: "todo", todo: { id: neueId(), text: t.slice(0, 200), erledigt: null, erstellt: heuteS(), ...extra } }); }
function todoSetzen(id, werte) { const x = todos().find(y => y.id === id); if (x) aktion({ typ: "todo", todo: { ...x, ...werte } }); }

function terminZeile(x) {
  const zeit = x.ganz ? "ganztägig" : `${x.von}${x.bis ? "–" + x.bis : ""}`;
  return `<li><button class="zeile-knopf" data-termin="${esc(x.id)}" data-am="${x.am}"><span class="farbpunkt" style="background:${x.google ? esc(x.farbe) : "var(--band)"}"></span><span class="zeit">${zeit}</span><span class="t">${esc(x.titel)}${x.google ? `<small>${esc(x.google.kal)}</small>` : ""}</span></button></li>`;
}
RENDER.push(function zeichnePlaner() {
  if (!$("#top3-liste")) return;
  const h = heuteS();
  // Top 3
  const t3 = top3();
  $("#top3-zahl").textContent = `${t3.filter(x => x.erledigt).length}/${Math.max(3, t3.length)}`;
  $("#top3-liste").innerHTML = [0, 1, 2].map(i => {
    const x = t3[i];
    return x ? `<li class="${x.erledigt ? "fertig" : ""}"><label><input type="checkbox" data-todo-haken="${x.id}" ${x.erledigt ? "checked" : ""}><span>${esc(x.text)}</span></label><button class="mini-x" data-top-weg="${x.id}" aria-label="Aus Top 3 nehmen">×</button></li>`
      : `<li class="leer"><form data-top-neu><input class="feld" placeholder="${["Was ist heute am wichtigsten?", "Und als Zweites?", "Und als Drittes?"][i]}" maxlength="200"></form></li>`;
  }).join("");
  // To-dos: offen + heute erledigt
  const offen = offeneTodos(), heuteFertig = todos().filter(x => x.erledigt === h), alle = [...offen, ...heuteFertig];
  $("#todo-zahl").textContent = alle.length ? `${heuteFertig.length} von ${alle.length}` : "";
  $("#todo-liste").innerHTML = alle.length ? alle.map(x => `<li class="${x.erledigt ? "fertig" : ""}"><label><input type="checkbox" data-todo-haken="${x.id}" ${x.erledigt ? "checked" : ""}><span>${esc(x.text)}${x.datum ? `<small>${x.datum === h ? "heute" : datumDe(x.datum)}</small>` : ""}</span></label>
      <button class="mini-stern${x.top === h ? " an" : ""}" data-top="${x.id}" aria-label="Top 3 für heute" title="Top 3 für heute">★</button><button class="mini-x" data-todo-weg="${x.id}" aria-label="Löschen">×</button></li>`).join("")
    : `<li class="leise klein" style="padding:6px 0">Noch nichts. Schreib oben eine Aufgabe rein.</li>`;
  // Heute im Kalender
  const heuteT = termineAm(h), jetzt = new Date().toTimeString().slice(0, 5);
  $("#heute-termine").innerHTML = heuteT.length ? heuteT.map(terminZeile).join("") : `<li class="leise klein" style="padding:6px 0">Heute keine Termine.${googleStand ? "" : " Google-Termine: ⚙ → Konto."}</li>`;
  $("#heute-termine-zahl").textContent = heuteT.filter(x => !x.ganz && x.von > jetzt).length ? `noch ${heuteT.filter(x => !x.ganz && x.von > jetzt).length}` : "";
  // Kopf frei: nur setzen, wenn das Feld nicht gerade bearbeitet wird
  const k = $("#kopf-text"); if (document.activeElement !== k && k.value !== (D.kopf || "")) k.value = D.kopf || "";
  $("#kopf-sortieren").disabled = !(D.kopf || "").trim() && !k.value.trim();
  planerKlicks();
  zeichnePlanWoche();
});
function planerKlicks() {
  $$("[data-todo-haken]").forEach(c => c.onchange = () => { todoSetzen(c.dataset.todoHaken, { erledigt: c.checked ? heuteS() : null }); if (c.checked) { vibrieren?.(20); piep?.("klein"); } });
  $$("[data-todo-weg]").forEach(b => b.onclick = () => { const x = todos().find(y => y.id === b.dataset.todoWeg); aktion({ typ: "todoWeg", id: b.dataset.todoWeg }); toast("Aufgabe gelöscht", () => aktion({ typ: "todo", todo: x })); });
  $$("[data-top]").forEach(b => b.onclick = () => { const x = todos().find(y => y.id === b.dataset.top); const an = x.top === heuteS();
    if (!an && top3().length >= 3) return toast("Top 3 sind schon voll – nimm erst eins raus");
    todoSetzen(x.id, { top: an ? null : heuteS() }); });
  $$("[data-top-weg]").forEach(b => b.onclick = () => todoSetzen(b.dataset.topWeg, { top: null }));
  $$("[data-top-neu]").forEach(f => f.onsubmit = e => { e.preventDefault(); const v = f.querySelector("input").value; if (v.trim()) todoNeu(v, { top: heuteS(), datum: heuteS() }); });
  $$("[data-termin]").forEach(b => b.onclick = () => terminOeffnen(b.dataset.termin, b.dataset.am));
}
$("#todo-neu").onsubmit = e => { e.preventDefault(); const i = $("#todo-text"); const v = i.value; i.value = ""; if (!v.trim()) return;
  const p = verstehen(v); if (p.art === "termin" && /\d/.test(v)) { terminSpeichern(p); toast(`Als Termin eingetragen: ${p.titel}, ${datumDe(p.datum)}${p.von ? " " + p.von : ""}`); } else todoNeu(v); };
// Kopf frei: Text nach kurzer Pause speichern; „Sortieren“ macht aus jeder Zeile einen Termin oder ein To-do
let kopfZeit = 0;
$("#kopf-text").addEventListener("input", e => { clearTimeout(kopfZeit); $("#kopf-sortieren").disabled = !e.target.value.trim(); kopfZeit = setTimeout(() => { if ((D.kopf || "") !== e.target.value) aktion({ typ: "kopf", text: e.target.value.slice(0, 5000) }); }, 1500); });
$("#kopf-text").addEventListener("blur", e => { clearTimeout(kopfZeit); if ((D.kopf || "") !== e.target.value) aktion({ typ: "kopf", text: e.target.value.slice(0, 5000) }); });
$("#kopf-sortieren").onclick = () => {
  const zeilen = $("#kopf-text").value.split("\n").map(z => z.replace(/^[-*•\s]+/, "").trim()).filter(Boolean);
  if (!zeilen.length) return;
  const liste = [], ergebnis = { termin: 0, todo: 0 };
  for (const z of zeilen) {
    const p = verstehen(z);
    if (p.art === "termin") liste.push({ typ: "termin", termin: { id: neueId(), titel: p.titel, datum: p.datum, von: p.von, bis: p.bis, ganz: p.ganz, wdh: p.wdh } });
    else liste.push({ typ: "todo", todo: { id: neueId(), text: z.slice(0, 200), erledigt: null, erstellt: heuteS() } });
    ergebnis[p.art]++;
  }
  liste.push({ typ: "kopf", text: "" });
  const vorher = D.kopf;
  $("#kopf-text").value = "";
  aktion({ typ: "mehrere", liste });
  toast(`Einsortiert: ${ergebnis.termin} ${ergebnis.termin === 1 ? "Termin" : "Termine"}, ${ergebnis.todo} ${ergebnis.todo === 1 ? "To-do" : "To-dos"}`, () => {
    aktion({ typ: "mehrere", liste: [...liste.filter(x => x.typ === "termin").map(x => ({ typ: "terminWeg", id: x.termin.id })), ...liste.filter(x => x.typ === "todo").map(x => ({ typ: "todoWeg", id: x.todo.id })), { typ: "kopf", text: vorher }] });
  });
};

/* ---------- Woche */
let planWoche = montag(new Date());
const STUNDE_AB = 6, STUNDE_BIS = 24;
function zeichnePlanWoche() {
  const raster = $("#wo-raster"); if (!raster) return;
  const tageListe = Array.from({ length: 7 }, (_, i) => plus(planWoche, i)), h = heuteS(), hoehe = innerWidth >= 1000 ? 46 : 40;
  const e = tageListe[6];
  $("#wo-titel").textContent = `${planWoche.getDate()}.${planWoche.getMonth() !== e.getMonth() ? " " + MONATE[planWoche.getMonth()][0].toUpperCase() + MONATE[planWoche.getMonth()].slice(1) + "." : ""}–${e.getDate()}. ${MONATE[e.getMonth()][0].toUpperCase() + MONATE[e.getMonth()].slice(1)}. ${e.getFullYear()}`;
  const gStand = googleStand?.zeit ? `Google: ${new Date(googleStand.zeit).toLocaleString("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit" })}` : "";
  $("#wo-google-stand").textContent = gStand;
  raster.style.setProperty("--stunde", hoehe + "px");
  let html = `<div class="wo-ecke"></div>`;
  html += tageListe.map((d, i) => { const s = iso(d), lz = D.tage[s], fertig = lz && auswertung(D).ziel && (lz.saetze || []).reduce((a, x) => a + x.n, 0) >= auswertung(D).ziel;
    return `<div class="wo-tag${s === h ? " heute" : ""}"><span>${PWT[i]}</span><b>${d.getDate()}</b>${fertig ? '<i title="100 Liegestütze geschafft">✓</i>' : ""}</div>`; }).join("");
  html += `<div class="wo-ecke klein">ganz-<br>tägig</div>` + tageListe.map(d => `<div class="wo-ganz" data-tag="${iso(d)}">${termineAm(iso(d)).filter(x => x.ganz).map(x => `<button class="wo-termin ganz${x.google ? " google" : ""}" data-termin="${esc(x.id)}" data-am="${x.am}" style="--farbe:${x.google ? esc(x.farbe) : "var(--band)"}">${esc(x.titel)}</button>`).join("")}</div>`).join("");
  html += `<div class="wo-zeiten">${Array.from({ length: STUNDE_BIS - STUNDE_AB }, (_, i) => `<span>${String(STUNDE_AB + i).padStart(2, "0")}</span>`).join("")}</div>`;
  html += tageListe.map(d => {
    const s = iso(d), liste = termineAm(s).filter(x => !x.ganz);
    // Überlappungen nebeneinander
    const spalten = []; const lage = new Map();
    for (const x of liste) { const a = minuten(x.von), b = Math.max(a + 15, minuten(x.bis || x.von) || a + 60); let k = spalten.findIndex(end => end <= a); if (k < 0) { k = spalten.length; spalten.push(b); } else spalten[k] = b; lage.set(x, [a, b, k]); }
    const n = Math.max(1, spalten.length);
    const jetztLinie = s === h ? (() => { const m = new Date().getHours() * 60 + new Date().getMinutes() - STUNDE_AB * 60; return m >= 0 ? `<div class="wo-jetzt" style="top:${m / 60 * hoehe}px"></div>` : ""; })() : "";
    return `<div class="wo-spalte${s === h ? " heute" : ""}" data-tag="${s}">${jetztLinie}${liste.map(x => { const [a, b, k] = lage.get(x);
      const top = Math.max(0, (a - STUNDE_AB * 60) / 60 * hoehe), hh = Math.max(20, (b - a) / 60 * hoehe - 2);
      return `<button class="wo-termin${x.google ? " google" : ""}${(b - a) <= 45 ? " kurz" : ""}" data-termin="${esc(x.id)}" data-am="${x.am}" style="top:${top}px;height:${hh}px;left:calc(${k / n * 100}% + 2px);width:calc(${100 / n}% - 4px);--farbe:${x.google ? esc(x.farbe) : "var(--band)"}"><b>${esc(x.titel)}</b><small>${x.von}${x.bis ? "–" + x.bis : ""}</small></button>`; }).join("")}</div>`;
  }).join("");
  raster.innerHTML = html;
  raster.querySelectorAll("[data-termin]").forEach(b => { b.onclick = e => { if (b.dataset.gezogen) { delete b.dataset.gezogen; return; } terminOeffnen(b.dataset.termin, b.dataset.am); }; ziehbar(b); });
  raster.querySelectorAll(".wo-spalte").forEach(sp => sp.ondblclick = e => { if (e.target !== sp) return;
    const min = Math.round(((e.offsetY / hoehe) * 60 + STUNDE_AB * 60) / 15) * 15; terminNeuDialog({ datum: sp.dataset.tag, von: hhmm(min), bis: hhmm(min + 60) }); });
  // beim ersten Zeichnen zur aktuellen Uhrzeit scrollen
  const box = $("#wo-box"); if (box && !box.dataset.gescrollt && document.body.dataset.tab === "start") { box.dataset.gescrollt = 1; box.scrollTop = Math.max(0, (new Date().getHours() - STUNDE_AB - 1.5) * hoehe);
    const heuteSp = raster.querySelector(".wo-spalte.heute"); if (heuteSp && box.scrollWidth > box.clientWidth) box.scrollLeft = heuteSp.offsetLeft - 60; }
}
// Termine mit der Maus/dem Finger verschieben (15-Minuten-Raster); Google-Termine bleiben, wo sie sind
function ziehbar(b) {
  const id = b.dataset.termin; if (id.startsWith("g-") || b.classList.contains("ganz")) return;
  b.onpointerdown = e => {
    if (e.button !== 0) return;
    const start = { x: e.clientX, y: e.clientY }, top0 = parseFloat(b.style.top), hoehe = parseFloat(getComputedStyle($("#wo-raster")).getPropertyValue("--stunde"));
    let bewegt = false, zielTag = b.parentElement.dataset.tag, neuTop = top0;
    const lange = setTimeout(() => { bewegt = true; b.classList.add("zieht"); vibrieren?.(15); }, e.pointerType === "mouse" ? 0 : 350);
    const bewegen = ev => {
      const dy = ev.clientY - start.y, dx = ev.clientX - start.x;
      if (!bewegt) { if (Math.abs(dy) + Math.abs(dx) > 8) { clearTimeout(lange); if (e.pointerType !== "mouse") return aufhoeren(); bewegt = true; b.classList.add("zieht"); } else return; }
      ev.preventDefault();
      neuTop = Math.max(0, Math.round((top0 + dy) / (hoehe / 4)) * (hoehe / 4)); b.style.top = neuTop + "px";
      const unter = document.elementsFromPoint(ev.clientX, ev.clientY).find(x => x.classList?.contains("wo-spalte"));
      if (unter && unter.dataset.tag !== zielTag) { zielTag = unter.dataset.tag; unter.appendChild(b); }
    };
    const aufhoeren = () => {
      clearTimeout(lange); removeEventListener("pointermove", bewegen); removeEventListener("pointerup", aufhoeren); removeEventListener("pointercancel", aufhoeren);
      if (!bewegt) return;
      b.dataset.gezogen = 1; b.classList.remove("zieht");
      const x = eigeneTermine().find(t => t.id === id); if (!x) return zeichne();
      const dauer = minuten(x.bis || x.von) - minuten(x.von) || 60, von = STUNDE_AB * 60 + Math.round(neuTop / hoehe * 60 / 15) * 15;
      const neu = { ...x, von: hhmm(von), bis: hhmm(Math.min(von + dauer, 24 * 60 - 1)) };
      if (!x.wdh) neu.datum = zielTag;
      else if (zielTag !== b.dataset.am) { const alt = wtNr(ausIso(b.dataset.am)), nw = wtNr(ausIso(zielTag)); neu.wdh = { ...x.wdh, tage: [...new Set(x.wdh.tage.map(t => t === alt ? nw : t))].sort() }; }
      aktion({ typ: "termin", termin: neu });
      toast(`${neu.titel}: ${x.wdh ? "jede Woche " : datumDe(neu.datum) + " "}${neu.von}`, () => aktion({ typ: "termin", termin: x }));
    };
    addEventListener("pointermove", bewegen, { passive: false }); addEventListener("pointerup", aufhoeren); addEventListener("pointercancel", aufhoeren);
  };
}
$("#wo-zurueck").onclick = () => { planWoche = plus(planWoche, -7); zeichnePlanWoche(); };
$("#wo-vor").onclick = () => { planWoche = plus(planWoche, 7); zeichnePlanWoche(); };
$("#wo-heute").onclick = () => { planWoche = montag(new Date()); $("#wo-box").dataset.gescrollt = ""; zeichnePlanWoche(); };
$("#wo-eingabe").onsubmit = e => {
  e.preventDefault();
  const v = $("#wo-text").value.trim(); if (!v) return;
  const p = verstehen(v);
  if (p.art !== "termin") { const d = iso(plus(planWoche, wtNr(new Date()) && planWoche <= new Date() && new Date() < plus(planWoche, 7) ? wtNr(new Date()) : 0)); return terminNeuDialog({ titel: v, datum: d }); }
  $("#wo-text").value = "";
  const t = terminSpeichern(p);
  planWoche = montag(ausIso(p.datum)); zeichnePlanWoche();
  toast(`${p.titel}: ${p.wdh ? "jeden " + p.wdh.tage.map(x => PWT[x]).join(", ") : datumDe(p.datum)}${p.von ? " " + p.von : ""}`, () => aktion({ typ: "terminWeg", id: t.id }));
};
$$("[data-beispiel]").forEach(b => b.onclick = () => { $("#wo-text").value = b.dataset.beispiel; $("#wo-text").focus(); });
function terminSpeichern(p) { const t = { id: neueId(), titel: p.titel, datum: p.datum, von: p.von, bis: p.bis, ganz: p.ganz, wdh: p.wdh }; aktion({ typ: "termin", termin: t }); return t; }

/* ---------- Termin-Fenster */
let terminOffen = null;
function terminNeuDialog(vorlage) { terminOffen = { neu: true, x: { id: neueId(), titel: vorlage.titel || "", datum: vorlage.datum || heuteS(), von: vorlage.von || "18:00", bis: vorlage.bis || "19:00", ganz: false, wdh: null } }; terminFuellen(); oeffne("#d-termin"); setTimeout(() => $("#tm-titel").focus(), 50); }
function terminOeffnen(id, am) {
  if (id.startsWith("g-")) {
    const x = termineAm(am).find(t => t.id === id); if (!x) return;
    const g = x.google;
    $("#tg-titel").textContent = g.titel;
    $("#tg-info").innerHTML = `${esc(datumLang(am))} · ${g.ganz ? "ganztägig" : `${esc(x.von)}–${esc(x.bis)}`}<br><span class="farbpunkt" style="background:${esc(g.farbe)}"></span> ${esc(g.kal)}${g.ort ? `<br>📍 ${esc(g.ort)}` : ""}`;
    $("#tg-link").href = g.link || "https://calendar.google.com"; oeffne("#d-gtermin"); return;
  }
  const x = eigeneTermine().find(t => t.id === id); if (!x) return;
  terminOffen = { neu: false, x: JSON.parse(JSON.stringify(x)), am }; terminFuellen(); oeffne("#d-termin");
}
function terminFuellen() {
  const x = terminOffen.x;
  $("#tm-kopf").textContent = terminOffen.neu ? "Neuer Termin" : "Termin";
  $("#tm-titel").value = x.titel; $("#tm-datum").value = x.datum; $("#tm-von").value = x.von || ""; $("#tm-bis").value = x.bis || "";
  $("#tm-ganz").checked = !!x.ganz; $("#tm-wdh").checked = !!x.wdh;
  $("#tm-tage").innerHTML = PWT.map((n, i) => `<label><input type="checkbox" value="${i}" ${(x.wdh?.tage || [wtNr(ausIso(x.datum))]).includes(i) ? "checked" : ""}>${n}</label>`).join("");
  $("#tm-tage").hidden = !x.wdh; $("#tm-zeiten").hidden = !!x.ganz;
  $("#tm-loeschen").hidden = terminOffen.neu; $("#tm-nur-hier").hidden = terminOffen.neu || !x.wdh;
}
$("#tm-ganz").onchange = () => $("#tm-zeiten").hidden = $("#tm-ganz").checked;
$("#tm-wdh").onchange = () => $("#tm-tage").hidden = !$("#tm-wdh").checked;
$("#tm-zu").onclick = () => $("#d-termin").close();
$("#tm-speichern").onclick = () => {
  const x = terminOffen.x, titel = $("#tm-titel").value.trim();
  if (!titel) return $("#tm-titel").focus();
  const tage = [...$$("#tm-tage input:checked")].map(c => +c.value);
  const neu = { ...x, titel: titel.slice(0, 120), datum: $("#tm-datum").value || x.datum, ganz: $("#tm-ganz").checked, von: $("#tm-ganz").checked ? null : ($("#tm-von").value || "09:00"), bis: $("#tm-ganz").checked ? null : ($("#tm-bis").value || null),
    wdh: $("#tm-wdh").checked ? { ...(x.wdh || {}), tage: tage.length ? tage : [wtNr(ausIso($("#tm-datum").value || x.datum))] } : null };
  if (neu.von && neu.bis && neu.bis <= neu.von) neu.bis = hhmm(Math.min(minuten(neu.von) + 60, 24 * 60 - 1));
  aktion({ typ: "termin", termin: neu });
  $("#d-termin").close();
  if (terminOffen.neu) { planWoche = montag(ausIso(neu.datum)); zeichnePlanWoche(); }
};
$("#tm-loeschen").onclick = () => { const x = terminOffen.x; aktion({ typ: "terminWeg", id: x.id }); $("#d-termin").close(); toast(x.wdh ? "Termin-Serie gelöscht" : "Termin gelöscht", () => aktion({ typ: "termin", termin: x })); };
$("#tm-nur-hier").onclick = () => { const x = terminOffen.x, am = terminOffen.am; aktion({ typ: "termin", termin: { ...x, ausnahmen: [...(x.ausnahmen || []), am] } }); $("#d-termin").close();
  toast(`Nur am ${datumDe(am)} gelöscht`, () => aktion({ typ: "termin", termin: x })); };
$("#tg-zu").onclick = () => $("#d-gtermin").close();
function kalenderGeholt(st, e) {                                 // nach der Rückkehr von Google (Weiterleitung)
  if (!st) return toast("Google-Termine gingen nicht: " + (e?.code || e?.message || ""));
  googleStand = st; try { localStorage.setItem("lz_gkal", JSON.stringify(st)); } catch {}
  tab("start"); unterZeigen("p-start", "woche"); zeichne(); toast(`${st.termine.length} Google-Termine geladen`);
}
$("#wo-google").onclick = async () => {
  if (!window.LZSync?.aktiv?.()) { toast("Erst unter ⚙ → Konto mit Google anmelden"); return einstOeffnenSeite?.("konto"); }
  const k = $("#wo-google"); k.disabled = true; k.classList.add("dreht");
  try { const s = await window.LZSync.kalenderHolen(); googleStand = s; localStorage.setItem("lz_gkal", JSON.stringify(s)); toast(`${s.termine.length} Google-Termine geladen`); zeichne(); }
  catch (e) { toast(/403/.test(e.message) ? "Google Kalender ist im Projekt noch nicht freigeschaltet" : /popup|closed/i.test(e.message + (e.code || "")) ? "Abgebrochen" : "Google-Termine gingen nicht: " + (e.code || e.message)); }
  k.disabled = false; k.classList.remove("dreht");
};
// Beim Öffnen der Woche Google-Termine auffrischen, wenn sie älter als eine Stunde sind (Klick = Nutzeraktion, Fenster darf aufgehen)
document.addEventListener("click", e => {
  const u = e.target.closest?.('[data-unter="woche"]'); if (!u) return;
  if (window.LZSync?.aktiv?.() && geraet.googleKalender !== false && (!googleStand || Date.now() - googleStand.zeit > 3600000) && sessionStorage.getItem("lz_gtoken")) $("#wo-google").click();
});

/* ---------- Konto und Abgleich (Einstellungen → Konto) */
function einstOeffnenSeite(id) { $("#btn-einst").click(); einstSeite(id); }
const SYNC_TEXT = { live: "Alles abgeglichen", sendet: "Wird übertragen …", offline: "Offline – wird nachgeholt", verbindet: "Verbinde …", fehler: "Fehler beim Abgleich", abgemeldet: "Nicht angemeldet", aus: "Nicht angemeldet", "nicht eingerichtet": "Wird gerade eingerichtet" };
function kontoZeichnen() {
  window.LZSync?.vorladen?.();                                   // Firebase schon laden, damit das Anmelde-Fenster gleich aufgeht
  const s = window.LZSync?.status?.() || { zustand: window.FIREBASE_KONFIG ? "aus" : "nicht eingerichtet" };
  const nativ = typeof NATIV !== "undefined" && NATIV;
  $("#ko-status").innerHTML = s.an ? `Angemeldet als <b>${esc(s.email)}</b><br>${SYNC_TEXT[s.zustand] || s.zustand}${s.zuletzt ? ` · zuletzt ${new Date(s.zuletzt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}` : ""}${s.fehler ? `<br><span class="rottext">${esc(s.fehler)}</span>` : ""}`
    : window.FIREBASE_KONFIG ? "Melde dich auf dem PC und auf dem Handy mit demselben Google-Konto an. Dann ist alles überall gleich – Liegestütze, Essen, Termine, To-dos." : "Der Abgleich über das Google-Konto ist noch nicht eingerichtet.";
  $("#ko-anmelden").hidden = !!s.an || !window.FIREBASE_KONFIG || !!nativ;
  $("#ko-abmelden").hidden = !s.an;
  $("#ko-kalender").hidden = !s.an;
  $("#ko-nativ").hidden = !nativ;
  const g = googleStand;
  $("#ko-kal-info").textContent = g ? `${g.termine.length} Google-Termine, geholt ${new Date(g.zeit).toLocaleString("de-DE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Noch keine Google-Termine geholt.";
}
$("#ko-anmelden").onclick = async () => { try { await window.LZSync.anmelden(); } catch (e) { toast("Anmelden ging nicht: " + (e.code || e.message)); } };
$("#ko-abmelden").onclick = async () => { if (!confirm("Abmelden? Die Daten bleiben auf diesem Gerät und im Konto, werden aber nicht mehr abgeglichen.")) return; await window.LZSync.abmelden(); kontoZeichnen(); };
$("#ko-kalender").onclick = () => $("#wo-google").click();
window.addEventListener("lz-sync", e => {
  const s = e.detail, b = $("#btn-sync"); if (!b) return;
  b.hidden = !s.an && s.zustand !== "fehler"; b.dataset.zustand = s.zustand; b.title = SYNC_TEXT[s.zustand] || s.zustand;
  if ($("#d-einst").open && !$('.einst-seite[data-seite="konto"]').hidden) kontoZeichnen();
});
$("#btn-sync").onclick = () => einstOeffnenSeite("konto");
