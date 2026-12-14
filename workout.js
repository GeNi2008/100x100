"use strict";
/* Workouts für die Tagesmenge am Stück:
   EMOM – zu Beginn jeder Minute ein Satz, der Rest der Minute ist Pause (aus dem CrossFit-Training bekannt).
   „100 auf Zeit“ – so schnell wie möglich; bei einer Pause darf man so viele Sekunden ausruhen, wie noch Wiederholungen fehlen. */

let WO = null, woTimer = null, woTyp = "emom", woArt = "normal";
const woWerte = { reps: 10, runden: 10, ziel: 100 };
const woGrenzen = { reps: [1, 50], runden: [1, 60], ziel: [10, 1000] };
const isoAus = ms => { const d = new Date(ms); return `${isoLokal(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const bestzeit = ziel => D.workouts.filter(w => w.typ === "zeit" && w.fertig && w.ziel === ziel).reduce((b, w) => (b == null || w.sek < b ? w.sek : b), null);
const zeitWorte = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return `${m ? `${m} ${m === 1 ? "Minute" : "Minuten"} ` : ""}${r} Sekunden`; };

/* ---------- Einstellen */
function workoutBogen(typ) {
  woTyp = typ; woArt = "normal";
  const a = auswertung(D), rest = a.ziel - a.heute.summe;
  const bs = Math.max(a.besterSatz, D.tests.length ? D.tests[D.tests.length - 1].n : 0);
  if (typ === "emom") {
    woWerte.reps = laden("lz_emom_reps", 0) || Math.max(5, Math.min(20, Math.round((bs || 20) * 0.4)));
    woWerte.runden = Math.max(3, Math.min(30, Math.ceil((rest > 0 ? rest : a.ziel) / woWerte.reps)));
  } else woWerte.ziel = laden("lz_zeit_ziel", 0) || a.ziel;
  $("#dw-titel").textContent = typ === "emom" ? "EMOM – jede Minute ein Satz" : "Auf Zeit";
  $("#dw-text").textContent = typ === "emom"
    ? "Zu Beginn jeder Minute machst du deinen Satz, der Rest der Minute ist Pause. Die App piept, sagt die Runden an und trägt am Ende alles ein."
    : "So schnell wie möglich. Zähl mit der Nase oder der Hand auf dem Bildschirm. Brauchst du eine Pause, tipp auf „Pause“: Du darfst so viele Sekunden ausruhen, wie noch Wiederholungen fehlen.";
  $("#dw-emom").hidden = typ !== "emom"; $("#dw-zeit").hidden = typ === "emom";
  $("#dw-arten").innerHTML = ARTEN.map(([k, n]) => `<button type="button" data-art="${k}" aria-pressed="${k === woArt}">${n}</button>`).join("");
  $$("#dw-arten button").forEach(b => b.onclick = () => { woArt = b.dataset.art; $$("#dw-arten button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
  woSumme(); oeffne("#d-workout");
}
function woSumme() {
  $("#dw-reps").textContent = woWerte.reps; $("#dw-runden").textContent = woWerte.runden; $("#dw-ziel").textContent = woWerte.ziel;
  if (woTyp === "emom") $("#dw-summe").innerHTML = `${woWerte.reps * woWerte.runden} <small>Liegestütze in ${woWerte.runden} ${woWerte.runden === 1 ? "Minute" : "Minuten"}</small>`;
  else { const b = bestzeit(woWerte.ziel); $("#dw-summe").innerHTML = b != null ? `${uhr(b)} <small>deine Bestzeit für ${woWerte.ziel}</small>` : `<small>Noch keine Zeit für ${woWerte.ziel} – deine erste wird die Bestzeit.</small>`; }
}
$$("#d-workout [data-w]").forEach(b => b.onclick = () => {
  const k = b.dataset.w, [min, max] = woGrenzen[k];
  woWerte[k] = Math.min(max, Math.max(min, woWerte[k] + +b.dataset.d)); woSumme();
});
$("#dw-abbruch").onclick = () => $("#d-workout").close();
$("#dw-start").onclick = () => {
  $("#d-workout").close();
  if (woTyp === "emom") merken("lz_emom_reps", woWerte.reps); else merken("lz_zeit_ziel", woWerte.ziel);
  WO = woTyp === "emom"
    ? { typ: "emom", reps: woWerte.reps, runden: woWerte.runden, art: woArt, start: Date.now() + 10000, ergebnis: [], runde: 0, sek: null }
    : { typ: "zeit", ziel: woWerte.ziel, art: woArt, start: Date.now() + 5000, n: 0, grenzen: [], pauseBis: 0, ende: 0, sek: null, zeiten: [] };
  $("#workout").classList.add("an"); $("#workout").dataset.modus = WO.typ; wachHalten(true);
  history.pushState({ overlay: 1 }, "");
  sag(WO.typ === "emom" ? `EMOM. ${WO.runden} Runden mit je ${WO.reps}. Geh in Position.` : `${WO.ziel} auf Zeit. Geh in Position.`);
  clearInterval(woTimer); woTimer = setInterval(woTick, 100); woTick();
};
$("#btn-emom").onclick = () => workoutBogen("emom");
$("#btn-zeit").onclick = () => workoutBogen("zeit");

/* ---------- Läuft */
function woKnoepfe(html) { const k = $("#w-knoepfe"); if (k.dataset.html !== html) { k.innerHTML = html; k.dataset.html = html; } }
function woTick() {
  if (!WO || WO.fertig) return;
  const jetzt = Date.now(), t = (jetzt - WO.start) / 1000;
  if (t < 0) {                                                       // Vorlauf
    const s = Math.ceil(-t);
    if (s !== WO.sek) { WO.sek = s; if (s <= 3) piep(.1, 660); }
    $("#w-kopf").textContent = WO.typ === "emom" ? `EMOM · ${WO.runden} × ${WO.reps}` : `${WO.ziel} auf Zeit`;
    $("#w-gross").textContent = s; $("#w-info").textContent = "Gleich geht's los – in Position!";
    $("#w-punkte").innerHTML = ""; woKnoepfe(""); return;
  }
  if (WO.typ === "emom") {
    const r = Math.floor(t / 60) + 1;
    if (r > WO.runden) return woFertig();
    if (r !== WO.runde) {
      WO.runde = r; WO.ergebnis[r - 1] = WO.reps; WO.sek = null;
      piep(.35, 990); vibrieren(220); sag(r === WO.runden ? `Letzte Runde! ${WO.reps}` : `Runde ${r}. ${WO.reps}`);
    }
    const rest = Math.max(0, 60 - (t % 60)), s = Math.ceil(rest);
    if (s !== WO.sek) { WO.sek = s; if (s <= 3 && s >= 1) piep(.08, 660); }
    $("#w-kopf").textContent = `Runde ${r} von ${WO.runden}`;
    $("#w-gross").textContent = uhr(Math.min(60, s));
    $("#w-info").innerHTML = `Diese Runde: <b>${WO.ergebnis[r - 1]}</b> ${WO.ergebnis[r - 1] === WO.reps ? "– danach Pause bis zum Piep" : `von ${WO.reps}`}`;
    $("#w-punkte").innerHTML = [...Array(WO.runden)].map((_, i) => `<i class="${i < r - 1 ? (WO.ergebnis[i] >= WO.reps ? "ok" : "teil") : i === r - 1 ? "jetzt" : ""}"></i>`).join("");
    woKnoepfe(`<button class="knopf" id="w-aus">Runde nicht geschafft</button>`);
    $("#w-aus").onclick = () => { WO.ergebnis[WO.runde - 1] = 0; vibrieren(40); woTick(); };
  } else {
    if (WO.pauseBis && jetzt >= WO.pauseBis) { WO.pauseBis = 0; piep(.35, 990); vibrieren([120, 60, 120]); sag("Weiter!"); }
    $("#w-kopf").textContent = `⏱ ${uhr(Math.floor(t))}`;
    $("#w-gross").textContent = WO.n;
    $("#w-info").innerHTML = WO.pauseBis ? `<b>Pause noch ${Math.ceil((WO.pauseBis - jetzt) / 1000)} s</b> – tippen geht jederzeit weiter` : WO.n ? `noch ${WO.ziel - WO.n} · tippen zum Zählen` : "Bei jeder Wiederholung auf den Bildschirm tippen (Nase oder Hand)";
    $("#w-punkte").innerHTML = "";
    woKnoepfe(`<button class="knopf" id="w-pause-k">Pause</button>`);
    $("#w-pause-k").onclick = woPause;
  }
}
function woPause() {
  if (!WO || WO.typ !== "zeit" || WO.fertig || Date.now() < WO.start) return;
  const letzte = WO.grenzen[WO.grenzen.length - 1] || 0;
  if (WO.n > letzte) { WO.grenzen.push(WO.n); WO.zeiten.push(Date.now()); }
  const rest = WO.ziel - WO.n; WO.pauseBis = Date.now() + rest * 1000;
  sag(`Pause. ${rest} Sekunden.`); woTick();
}
$("#w-flaeche").addEventListener("pointerdown", e => {
  if (!e.isPrimary || !WO || WO.typ !== "zeit" || WO.fertig || Date.now() < WO.start) return;
  if (e.target.closest("button")) return;
  const t = performance.now(); if (t - (WO.letzterTipp || 0) < 350) return; WO.letzterTipp = t;
  WO.n++; if (WO.pauseBis) WO.pauseBis = 0;
  vibrieren(WO.n % 10 === 0 ? 120 : 25);
  if (WO.n >= WO.ziel) { WO.grenzen.push(WO.n); WO.zeiten.push(Date.now()); return woFertig(); }
  if (geraet.ansage === "1" || (geraet.ansage === "10" && WO.n % 10 === 0)) sag(String(WO.n));
  woTick();
});
$("#w-minus").onclick = () => {
  if (!WO || WO.fertig) return;
  if (WO.typ === "emom" && WO.runde) WO.ergebnis[WO.runde - 1] = Math.max(0, WO.ergebnis[WO.runde - 1] - 1);
  if (WO.typ === "zeit") { WO.n = Math.max(0, WO.n - 1); while (WO.grenzen.length && WO.grenzen[WO.grenzen.length - 1] > WO.n) { WO.grenzen.pop(); WO.zeiten.pop(); } }
  woTick();
};

/* ---------- Ende und Speichern */
function woFertig(abgebrochen) {
  if (!WO || WO.fertig) return;
  clearInterval(woTimer); WO.fertig = true; WO.ende = Date.now();
  if (WO.typ === "emom") {
    if (abgebrochen) WO.ergebnis = WO.ergebnis.slice(0, WO.runde);
    const summe = WO.ergebnis.reduce((s, n) => s + n, 0), voll = WO.ergebnis.filter(n => n >= WO.reps).length;
    WO.komplett = !abgebrochen && voll === WO.runden;
    $("#w-kopf").textContent = WO.komplett ? "Geschafft!" : abgebrochen ? "Workout beendet" : "Durchgezogen";
    $("#w-gross").textContent = summe;
    $("#w-info").innerHTML = `${WO.ergebnis.length} ${WO.ergebnis.length === 1 ? "Runde" : "Runden"}, ${voll} davon voll`;
    $("#w-punkte").innerHTML = WO.ergebnis.map(n => `<i class="${n >= WO.reps ? "ok" : "teil"}"></i>`).join("");
    if (WO.komplett) { piep(.5, 1180); vibrieren([80, 60, 80, 60, 200]); sag(`Geschafft! ${summe} Liegestütze.`); }
    if (!summe) return woZu();
  } else {
    const letzte = WO.grenzen[WO.grenzen.length - 1] || 0;
    if (WO.n > letzte) { WO.grenzen.push(WO.n); WO.zeiten.push(WO.ende); }
    WO.sek = Math.max(1, Math.round((WO.ende - WO.start) / 1000)); WO.fertigZiel = WO.n >= WO.ziel;
    const alt = bestzeit(WO.ziel);
    $("#w-kopf").textContent = WO.fertigZiel ? "Geschafft!" : "Workout beendet";
    $("#w-gross").textContent = WO.fertigZiel ? uhr(WO.sek) : WO.n;
    $("#w-info").innerHTML = WO.fertigZiel
      ? `${WO.ziel} in ${WO.grenzen.length} ${WO.grenzen.length === 1 ? "Satz" : "Sätzen"}. ${alt == null ? "Deine erste Bestzeit." : WO.sek < alt ? `<b>Neue Bestzeit – ${alt - WO.sek} s schneller!</b>` : `Bestzeit bleibt ${uhr(alt)}.`}`
      : `${WO.n} von ${WO.ziel} nach ${uhr(WO.sek)}`;
    $("#w-punkte").innerHTML = "";
    if (WO.fertigZiel) { piep(.5, 1180); vibrieren([80, 60, 80, 60, 200]); sag(`Geschafft in ${zeitWorte(WO.sek)}!`); }
    if (!WO.n) return woZu();
  }
  woKnoepfe(`<button class="knopf" id="w-weg">Verwerfen</button><button class="knopf haupt" id="w-speichern">Speichern</button>`);
  $("#w-weg").onclick = () => { if (confirm("Workout verwerfen? Nichts wird eingetragen.")) woZu(); };
  $("#w-speichern").onclick = woSpeichern;
}
function woSpeichern() {
  const liste = [], ids = [], wid = neueId(), datum = isoLokal(new Date(WO.start));
  const satz = (n, ms, plan) => { const id = neueId(); ids.push(id); liste.push({ typ: "satz", id, datum: isoLokal(new Date(ms)), n, zeit: isoAus(ms), art: woArt === "normal" ? undefined : WO.art, plan, quelle: WO.typ }); };
  if (WO.typ === "emom") {
    WO.ergebnis.forEach((n, i) => { if (n > 0) satz(n, WO.start + i * 60000, "EMOM"); });
    liste.push({ typ: "workout", workout: { id: wid, typ: "emom", datum, zeit: isoAus(WO.start), reps: WO.reps, runden: WO.runden, ergebnis: WO.ergebnis, komplett: !!WO.komplett, art: WO.art } });
  } else {
    let vorher = 0; WO.grenzen.forEach((g, i) => { satz(g - vorher, WO.zeiten[i], `${WO.ziel} auf Zeit`); vorher = g; });
    liste.push({ typ: "workout", workout: { id: wid, typ: "zeit", datum, zeit: isoAus(WO.start), ziel: WO.ziel, n: WO.n, sek: WO.sek, fertig: !!WO.fertigZiel, saetze: WO.grenzen.length, art: WO.art } });
  }
  ids.push(wid);
  aktion({ typ: "mehrere", liste });
  const n = liste.filter(x => x.typ === "satz").reduce((s, x) => s + x.n, 0);
  woZu();
  toast(`${n} Liegestütze aus dem Workout eingetragen`, () => aktion({ typ: "mehrere", liste: ids.map(id => ({ typ: "loeschen", id })) }));
}
function woZu() {
  clearInterval(woTimer); WO = null; $("#workout").classList.remove("an"); wachHalten(false);
  if (history.state?.overlay) history.back();
}
$("#w-stopp").onclick = () => {
  if (!WO) return woZu();
  if (WO.fertig) return WO.typ === "emom" && !WO.ergebnis.some(n => n) ? woZu() : $("#w-speichern")?.click();
  if (Date.now() < WO.start) return woZu();
  woFertig(true);
};
window.addEventListener("popstate", () => { if ($("#workout").classList.contains("an")) { if (WO && !WO.fertig && Date.now() >= WO.start) woFertig(true); else if (!WO || !WO.fertig) woZu(); else history.pushState({ overlay: 1 }, ""); } });
