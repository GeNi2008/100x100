"use strict";
/* Motivation: Tagesringe (Apple Fitness), Tagesform (Oura/Whoop), Wochen-Quests (Duolingo), Abzeichen (Apple/Strava),
   Bestwerte (Hevy), Erkenntnisse, Gewohnheitsstärke (Loop) und Joker (Duolingo Streak Freeze). */

/* ================= Tagesringe ================= */
function ringe(datum) {
  const e = D.einstellungen, a = auswertung(D), w = tagesWerte(datum);
  const r = [{ id: "ls", name: "Liegestütze", wert: a.info(datum).summe, ziel: e.ziel, farbe: "var(--band)", text: (v, z) => `${v} von ${z}` }];
  if (e.trinkZiel) r.push({ id: "trinken", name: "Trinken", wert: w.trinken, ziel: e.trinkZiel, farbe: "#86b9dc", text: (v, z) => `${zahlDe(v / 1000, 1)} von ${zahlDe(z / 1000, 1)} L` });
  if (e.eiweissZiel) r.push({ id: "eiweiss", name: "Eiweiß", wert: w.eiweiss, ziel: e.eiweissZiel, farbe: "#e8604a", text: (v, z) => `${tausender(v)} von ${z} g` });
  else if (e.schritteZiel) r.push({ id: "schritte", name: "Schritte", wert: D.schritte[datum] || 0, ziel: e.schritteZiel, farbe: "#9fd39a", text: (v, z) => `${tausender(v)} von ${tausender(z)}` });
  for (const x of r) x.anteil = x.ziel ? x.wert / x.ziel : 0;
  return r;
}
const alleRingeZu = datum => { const r = ringe(datum); return r.length >= 2 && r.every(x => x.anteil >= 1); };
function ringSvg(r, gr = 104, st = 11) {
  const c = gr / 2, luecke = Math.max(1, st * 0.3); let s = `<svg viewBox="0 0 ${gr} ${gr}" width="${gr}" height="${gr}" aria-hidden="true">`;
  r.forEach((x, i) => {
    const rad = c - st / 2 - i * (st + luecke), u = 2 * Math.PI * rad, p = Math.min(x.anteil, 1);
    if (rad <= st / 2) return;
    s += `<circle cx="${c}" cy="${c}" r="${rad}" fill="none" style="stroke:${x.farbe}" stroke-opacity=".18" stroke-width="${st}"/>`;
    if (p > 0) s += `<circle cx="${c}" cy="${c}" r="${rad}" fill="none" style="stroke:${x.farbe}" stroke-width="${st}" stroke-linecap="round" stroke-dasharray="${(u * p).toFixed(1)} ${(u + 1).toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>`;
  });
  return s + "</svg>";
}
function ringeXp() {                                       // +10 XP für jeden Tag, an dem alle Ringe zu sind
  const a = auswertung(D); return a.liste.filter(x => alleRingeZu(x.datum)).length * 10;
}

/* ================= Tagesform ================= */
function tagesform(datum) {
  const s = D.schlaf[datum]; if (!s) return null;
  const teile = [];
  if (s.stunden) teile.push([0.4, Math.max(0, Math.min(1, (s.stunden - 5) / 3))]);        // 5 h = schlecht, 8 h = voll
  if (s.qualitaet) teile.push([0.3, (s.qualitaet - 1) / 4]);
  if (s.energie) teile.push([0.3, (s.energie - 1) / 4]);
  if (!teile.length) return null;
  const g = teile.reduce((x, [w]) => x + w, 0), wert = Math.round(teile.reduce((x, [w, v]) => x + w * v, 0) / g * 100);
  const letzter = D.tests[D.tests.length - 1], faellig = !letzter || tageZwischen(letzter.datum, datum) >= (D.einstellungen.testAbstand || 14);
  if (wert >= 70) return { wert, stufe: "gut", name: "gut", faellig, rat: faellig ? "Guter Tag für den Max-Test." : "Guter Tag für größere Sätze." };
  if (wert >= 45) return { wert, stufe: "mittel", name: "normal", faellig, rat: "Ganz normal trainieren, Sätze über den Tag verteilen." };
  return { wert, stufe: "schwach", name: "schwach", faellig, rat: "Heute kleinere Sätze und längere Pausen, kein Max-Test. Die 100 zählen trotzdem." };
}

RENDER.push(function zeichneHeuteKarte() {
  const heute = heuteIso(), r = ringe(heute), tf = tagesform(heute), s = D.schlaf[heute] || {};
  let html = `<div class="ringe">${ringSvg(r)}<ul>${r.map(x => `<li${x.anteil >= 1 ? ' class="zu"' : ""}><i style="background:${x.farbe}"></i><span>${x.name}</span><b>${x.text(x.wert, x.ziel)}${x.anteil >= 1 ? " ✓" : ""}</b></li>`).join("")}
    ${r.length < 2 ? `<li class="leise klein">Trinkziel oder Eiweißziel unter ⚙ setzen, dann gibt es mehr Ringe.</li>` : alleRingeZu(heute) ? `<li class="klein gelbtext">Alle Ringe zu – +10 XP</li>` : ""}</ul></div>`;
  if (tf) html += `<p class="tagesform ${tf.stufe}"><b>Tagesform ${tf.name}</b> · ${tf.rat}</p>`;
  if (!s.energie) html += `<div class="checkin"><span>Wie fit fühlst du dich heute?</span><div class="mini">${ENERGIE.map((e, i) => `<button data-energie="${i + 1}" aria-label="Energie ${i + 1} von 5">${e}</button>`).join("")}</div></div>`;
  if (!s.stunden) html += `<div class="checkin"><span>Letzte Nacht geschlafen</span><div class="mini">${[5, 6, 7, 8, 9].map(h => `<button data-stunden="${h}">${h} h</button>`).join("")}</div></div>`;
  $("#heutekarte").innerHTML = html;
  $$("#heutekarte [data-energie]").forEach(b => b.onclick = () => aktion({ typ: "schlaf", datum: heuteIso(), werte: { energie: +b.dataset.energie } }));
  $$("#heutekarte [data-stunden]").forEach(b => b.onclick = () => aktion({ typ: "schlaf", datum: heuteIso(), werte: { stunden: +b.dataset.stunden, quelle: "hand" } }));
  if (tf && tf.stufe === "schwach" && tf.faellig) $("#maxtest").insertAdjacentHTML("beforeend", `<span class="leise klein" style="display:block;margin-top:4px">Heute lieber nicht – Tagesform schwach.</span>`);
});

/* ================= Wochen-Quests ================= */
const QUEST_XP = 50, QUEST_BONUS = 50;
const wocheStart = iso => plusTage(iso, -((new Date(zuMs(iso)).getUTCDay() + 6) % 7));
const setsIn = tage => tage.flatMap(t => (D.tage[t]?.saetze || []));
const uebungIn = (tage, typ) => tage.reduce((s, t) => s + (D.uebungen[t] || []).filter(u => u.typ === typ).reduce((q, u) => q + u.n, 0), 0);
function zielZeit(x, ziel) {                               // Uhrzeit, zu der die Tagesmenge voll war
  let s = 0; for (const z of x.saetze) { s += z.n; if (s >= ziel) return (z.zeit || "").slice(11, 16) || null; } return null;
}
const anTagen = n => n === 1 ? "An 1 Tag" : `An ${n} Tagen`;
const QUESTS = {
  a: [
    { id: "tage5", titel: c => `${anTagen(c.tz(5))} die ${c.e.ziel} schaffen`, ziel: c => c.tz(5), stand: c => c.tage.filter(t => c.a.info(t).geschafft).length },
    { id: "rekord", titel: c => `Ein Satz mit ${c.rekordZiel} am Stück`, ziel: c => c.rekordZiel, stand: c => Math.max(0, ...setsIn(c.tage).map(s => s.n)) },
    { id: "frueh", titel: c => `${anTagen(c.tz(3))} die ${c.e.ziel} vor 14 Uhr`, ziel: c => c.tz(3), stand: c => c.tage.filter(t => { const z = zielZeit(c.a.info(t), c.e.ziel); return z && z < "14:00"; }).length },
    { id: "menge", titel: c => `${tausender(c.tz(7) * c.e.ziel)} Liegestütze diese Woche`, ziel: c => c.tz(7) * c.e.ziel, stand: c => setsIn(c.tage).reduce((s, x) => s + x.n, 0) },
  ],
  b: [
    { id: "trinken", titel: c => `${anTagen(c.tz(4))} ${zahlDe((c.e.trinkZiel || 2000) / 1000, 1)} L trinken`, ziel: c => c.tz(4), stand: c => c.tage.filter(t => tagesWerte(t).trinken >= (c.e.trinkZiel || 2000)).length },
    { id: "essen", titel: c => `${anTagen(c.tz(5))} Essen eintragen`, ziel: c => c.tz(5), stand: c => c.tage.filter(t => (D.essen[t] || []).some(x => x.quelle !== "wasser")).length },
    { id: "schlaf", titel: c => `${anTagen(c.tz(5))} Schlaf oder Tagesform eintragen`, ziel: c => c.tz(5), stand: c => c.tage.filter(t => D.schlaf[t]).length },
    { id: "gewicht", titel: c => `${c.tz(2)}× Gewicht eintragen`, ziel: c => c.tz(2), stand: c => c.tage.filter(t => D.koerper[t]?.gewicht).length },
  ],
  c: [
    { id: "kniebeugen", titel: () => "150 Kniebeugen diese Woche", ziel: () => 150, stand: c => uebungIn(c.tage, "kniebeuge") },
    { id: "varianten", titel: () => "3 verschiedene Varianten", ziel: () => 3, stand: c => new Set(setsIn(c.tage).map(s => s.art || "normal")).size },
    { id: "workout", titel: () => "Ein Workout: EMOM oder 100 auf Zeit", ziel: () => 1, stand: c => D.workouts.filter(w => c.tage.includes(w.datum)).length },
    { id: "plank", titel: () => "Zusammen 5 Minuten Plank", ziel: () => 300, stand: c => uebungIn(c.tage, "plank"), zeit: true },
    { id: "situps", titel: () => "100 Sit-ups diese Woche", ziel: () => 100, stand: c => uebungIn(c.tage, "situp") },
  ],
};
function questsWoche(mo, bis = heuteIso()) {
  const a = auswertung(D), e = D.einstellungen, so = plusTage(mo, 6);
  const alle = [...Array(7)].map((_, i) => plusTage(mo, i)).filter(t => t >= e.start);
  const tage = alle.filter(t => t <= bis);
  const frueher = Object.entries(D.tage).filter(([t]) => t < mo).flatMap(([, x]) => (x.saetze || []).map(s => s.n));
  const c = { a, e, tage, rekordZiel: Math.max(10, Math.max(0, ...frueher) + 2), tz: n => Math.max(1, Math.min(n, alle.length)) };
  const k = Math.round(zuMs(mo) / (7 * TAG_MS));
  const gewaehlt = [QUESTS.a[((k % 4) + 4) % 4], QUESTS.b[(((k + 1) % 4) + 4) % 4], QUESTS.c[(((k + 2) % 5) + 5) % 5]];
  return gewaehlt.map(q => {
    const ziel = q.ziel(c), stand = q.stand(c);
    return { id: `${mo}:${q.id}`, titel: q.titel(c), ziel, stand, fertig: stand >= ziel, zeit: !!q.zeit, mo, so };
  });
}
const questsJetzt = () => questsWoche(wocheStart(heuteIso()));
function questXp() {
  const e = D.einstellungen; let xp = 0;
  for (let mo = wocheStart(e.start); mo <= heuteIso(); mo = plusTage(mo, 7)) {
    const q = questsWoche(mo), n = q.filter(x => x.fertig).length;
    xp += n * QUEST_XP + (n === q.length ? QUEST_BONUS : 0);
  }
  return xp;
}
RENDER.push(function zeichneQuests() {
  $("#quests").hidden = heuteIso() < D.einstellungen.start; if ($("#quests").hidden) return;
  const q = questsJetzt(), so = q[0].so, rest = tageZwischen(heuteIso(), so);
  const anz = x => x.zeit ? `${uhr(Math.min(x.stand, x.ziel))} / ${uhr(x.ziel)}` : `${tausender(Math.min(x.stand, x.ziel))} / ${tausender(x.ziel)}`;
  $("#quests").innerHTML = `<div class="kopfzeile"><h3>Wochen-Quests</h3><span class="leise klein">${rest === 0 ? "letzter Tag" : `noch ${rest + 1} Tage`}</span></div>
    <ul class="questliste">${q.map(x => `<li class="${x.fertig ? "fertig" : ""}"><span class="t">${esc(x.titel)}</span><span class="s">${x.fertig ? "✓ geschafft" : anz(x)}</span>
      <div class="balken"><i style="width:${Math.min(100, x.stand / x.ziel * 100)}%"></i></div></li>`).join("")}</ul>
    <p class="leise klein" style="margin:6px 0 0">Je ${QUEST_XP} XP, alle drei +${QUEST_BONUS} extra. Jeden Montag gibt es neue.</p>`;
});

/* ================= Abzeichen ================= */
const ABZEICHEN_XP = 30;
const ABZEICHEN = [
  { id: "frueh", icon: "🌅", name: "Frühaufsteher", text: "Die Tagesmenge vor 9 Uhr geschafft" },
  { id: "eule", icon: "🦉", name: "Nachteule", text: "Die Tagesmenge erst nach 22 Uhr voll gemacht" },
  { id: "doppelt", icon: "✌️", name: "Doppelt", text: "Doppelte Tagesmenge an einem Tag" },
  { id: "woche", icon: "🗓️", name: "Perfekte Woche", text: "Montag bis Sonntag alles geschafft" },
  { id: "comeback", icon: "🔁", name: "Comeback", text: "Nach einem Ausfall 7 Tage am Stück" },
  { id: "ringe", icon: "⭕", name: "Alle Ringe", text: "An einem Tag alle Ringe geschlossen" },
  { id: "ringe7", icon: "🎯", name: "Ringe-Woche", text: "7 Tage am Stück alle Ringe zu" },
  { id: "wasser", icon: "💧", name: "Wasserratte", text: "7 Tage am Stück das Trinkziel" },
  { id: "essen", icon: "📒", name: "Buchhalter", text: "7 Tage am Stück Essen eingetragen" },
  { id: "varianten", icon: "🎨", name: "Alle Varianten", text: "Jede der 7 Varianten mindestens einmal" },
  { id: "kamera", icon: "📷", name: "Kamera-Profi", text: "500 Liegestütze mit der Kamera gezählt" },
  { id: "brett", icon: "📏", name: "Wie ein Brett", text: "Kamera-Satz mit 20 oder mehr, alle mit geradem Körper" },
  { id: "emom", icon: "⏱️", name: "Im Takt", text: "Ein EMOM-Workout komplett durchgezogen" },
  { id: "zeit", icon: "🏁", name: "Auf Zeit", text: "Das Workout „100 auf Zeit“ geschafft" },
  { id: "zeit5", icon: "⚡", name: "Unter 5 Minuten", text: "100 auf Zeit in unter 5 Minuten" },
  { id: "staerker", icon: "📈", name: "Stärker", text: "Im Max-Test 10 mehr als beim ersten" },
  { id: "quests", icon: "🏆", name: "Quest-Woche", text: "Alle drei Wochen-Quests einer Woche" },
  { id: "plank", icon: "🧱", name: "Fels", text: "2 Minuten Plank am Stück" },
  { id: "beine", icon: "🦵", name: "Beine auch", text: "100 Kniebeugen an einem Tag" },
];
const abzeichen = gemerkt("abz", abzeichenRoh);
function abzeichenRoh() {
  const a = auswertung(D), e = D.einstellungen, erg = {}, heute = a.heuteIso;
  const setze = (id, datum) => { if (datum && (!erg[id] || datum < erg[id])) erg[id] = datum; };
  const laeufe = { ringe: 0, wasser: 0, essen: 0 };
  const lauf = (k, ok, datum, n, id) => { if (ok) { if (++laeufe[k] >= n) setze(id, datum); } else if (datum !== heute) laeufe[k] = 0; };
  let ausfall = false, kamera = 0; const arten = new Set();
  for (const x of a.liste) {
    const z = zielZeit(x, e.ziel);
    if (z && z < "09:00") setze("frueh", x.datum);
    if (z && z >= "22:00") setze("eule", x.datum);
    if (x.summe >= 2 * e.ziel) setze("doppelt", x.datum);
    if (!x.geschafft && !x.pause && !x.joker && x.datum !== heute) ausfall = true;
    if (ausfall && x.geschafft && x.serieBisher >= 7) setze("comeback", x.datum);
    if (new Date(zuMs(x.datum)).getUTCDay() === 0) {
      const woche = [...Array(7)].map((_, i) => plusTage(x.datum, i - 6));
      if (woche.every(t => t >= a.start && a.info(t).geschafft)) setze("woche", x.datum);
    }
    const rz = alleRingeZu(x.datum); if (rz) setze("ringe", x.datum);
    lauf("ringe", rz, x.datum, 7, "ringe7");
    if (e.trinkZiel) lauf("wasser", tagesWerte(x.datum).trinken >= e.trinkZiel, x.datum, 7, "wasser");
    lauf("essen", (D.essen[x.datum] || []).some(y => y.quelle !== "wasser"), x.datum, 7, "essen");
    for (const s of x.saetze) {
      arten.add(s.art || "normal"); if (arten.size >= ARTEN.length) setze("varianten", x.datum);
      if (s.quelle === "kamera") { kamera += s.n; if (kamera >= 500) setze("kamera", x.datum); if (s.n >= 20 && s.sauber === s.n) setze("brett", x.datum); }
    }
  }
  for (const w of D.workouts) {
    if (w.typ === "emom" && w.komplett) setze("emom", w.datum);
    if (w.typ === "zeit" && w.fertig) { setze("zeit", w.datum); if (w.ziel >= 100 && w.sek < 300) setze("zeit5", w.datum); }
  }
  const t0 = D.tests[0]; for (const t of D.tests) if (t0 && t.n >= t0.n + 10) setze("staerker", t.datum);
  for (let mo = wocheStart(e.start); mo <= heute; mo = plusTage(mo, 7)) {
    if (questsWoche(mo).every(q => q.fertig)) setze("quests", plusTage(mo, 6) < heute ? plusTage(mo, 6) : heute);
  }
  for (const [datum, l] of Object.entries(D.uebungen)) {
    if (l.some(u => u.typ === "plank" && u.n >= 120)) setze("plank", datum);
    if (l.filter(u => u.typ === "kniebeuge").reduce((s, u) => s + u.n, 0) >= 100) setze("beine", datum);
  }
  return erg;
}
const abzeichenXp = () => Object.keys(abzeichen(D)).length * ABZEICHEN_XP;

/* ================= Bestwerte ================= */
function bestwerte() {
  const a = auswertung(D), e = D.einstellungen, w = [];
  let satz = null, tag = null;
  for (const [datum, t] of Object.entries(D.tage)) {
    const l = t.saetze || [], sum = l.reduce((x, s) => x + s.n, 0);
    for (const s of l) if (!satz || s.n > satz.n) satz = { n: s.n, datum };
    if (sum && (!tag || sum > tag.n)) tag = { n: sum, datum };
  }
  const best = typ => { let b = null; for (const [datum, l] of Object.entries(D.uebungen)) for (const u of l) if (u.typ === typ && (!b || u.n > b.n)) b = { n: u.n, datum }; return b; };
  const zeiten = D.workouts.filter(x => x.typ === "zeit" && x.fertig && x.ziel === e.ziel).sort((x, y) => x.sek - y.sek);
  const test = D.tests.reduce((b, t) => (!b || t.n > b.n ? t : b), null);
  if (satz) w.push(["Bester Satz", `${satz.n}`, "am Stück", satz.datum]);
  if (tag) w.push(["Meiste an einem Tag", tausender(tag.n), "Liegestütze", tag.datum]);
  if (a.besteSerie) w.push(["Längste Serie", `${a.besteSerie}`, a.besteSerie === 1 ? "Tag" : "Tage", null]);
  if (zeiten.length) w.push([`Schnellste ${e.ziel}`, uhr(zeiten[0].sek), "Minuten", zeiten[0].datum]);
  if (test) w.push(["Bester Max-Test", `${test.n}`, "am Stück", test.datum]);
  const p = best("plank"); if (p) w.push(["Längste Plank", uhr(p.n), "Minuten", p.datum]);
  const k = best("kniebeuge"); if (k) w.push(["Kniebeugen", `${k.n}`, "in einem Satz", k.datum]);
  const s = best("situp"); if (s) w.push(["Sit-ups", `${s.n}`, "in einem Satz", s.datum]);
  return w;
}

/* ================= Erkenntnisse ================= */
function erkenntnisse() {
  const a = auswertung(D), e = D.einstellungen, out = [];
  const sets = Object.entries(D.tage).flatMap(([datum, t]) => (t.saetze || []).map(s => ({ ...s, datum })));
  const tageMitDaten = a.liste.filter(x => x.summe > 0);
  if (tageMitDaten.length < 5) return out;
  // Tageszeit
  const zeitSets = sets.filter(s => s.zeit && !(s.zeit.endsWith("T12:00:00") && !s.quelle));
  const teile = { morgens: 0, mittags: 0, abends: 0 }, gesamt = zeitSets.reduce((x, s) => x + s.n, 0);
  for (const s of zeitSets) { const h = +s.zeit.slice(11, 13); teile[h < 12 ? "morgens" : h < 18 ? "mittags" : "abends"] += s.n; }
  if (gesamt >= 200) {
    const [k, v] = Object.entries(teile).sort((x, y) => y[1] - x[1])[0];
    out.push(`Die meisten Liegestütze machst du <b>${{ morgens: "vormittags", mittags: "nachmittags", abends: "abends" }[k]}</b> (${Math.round(v / gesamt * 100)} %).`);
  }
  // Wann die Tagesmenge voll ist
  const zeiten = a.liste.filter(x => x.geschafft).map(x => zielZeit(x, e.ziel)).filter(Boolean).map(z => +z.slice(0, 2) * 60 + +z.slice(3, 5)).sort((x, y) => x - y);
  if (zeiten.length >= 5) { const m = zeiten[Math.floor(zeiten.length / 2)]; out.push(`Meistens hast du die ${e.ziel} um <b>${pad(Math.floor(m / 60))}:${pad(m % 60)} Uhr</b> voll.`); }
  // Schlaf und bester Satz
  const mitSchlaf = a.liste.filter(x => x.bester && D.schlaf[x.datum]?.stunden);
  const viel = mitSchlaf.filter(x => D.schlaf[x.datum].stunden >= 7), wenig = mitSchlaf.filter(x => D.schlaf[x.datum].stunden < 7);
  if (viel.length >= 4 && wenig.length >= 4) {
    const sv = viel.reduce((s, x) => s + x.bester, 0) / viel.length, sw = wenig.reduce((s, x) => s + x.bester, 0) / wenig.length;
    if (Math.abs(sv - sw) >= 1.5) out.push(`Nach mindestens 7 Stunden Schlaf schaffst du im besten Satz im Schnitt <b>${zahlDe(sv, 0)}</b>, nach weniger Schlaf <b>${zahlDe(sw, 0)}</b>.`);
    else out.push(`Ob du 7 Stunden geschlafen hast oder weniger: Dein bester Satz ist im Schnitt etwa gleich (${zahlDe(sv, 0)} zu ${zahlDe(sw, 0)}).`);
  }
  // Wochentag
  if (a.liste.length >= 14) {
    const proTag = [...Array(7)].map(() => []);
    for (const x of a.liste) if (x.datum !== a.heuteIso && !x.pause) proTag[new Date(zuMs(x.datum)).getUTCDay()].push(x.summe);
    const schnitt = proTag.map(l => l.length >= 2 ? l.reduce((s, v) => s + v, 0) / l.length : -1);
    const best = schnitt.indexOf(Math.max(...schnitt));
    if (best >= 0 && schnitt[best] > 0) out.push(`Dein stärkster Wochentag ist der <b>${["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][best]}</b> (im Schnitt ${zahlDe(schnitt[best], 0)}).`);
  }
  // Kamera
  const kamera = sets.filter(s => s.quelle === "kamera").reduce((x, s) => x + s.n, 0), alle = sets.reduce((x, s) => x + s.n, 0);
  if (kamera && alle) out.push(`${Math.round(kamera / alle * 100)} % deiner Liegestütze hat die Kamera gezählt.`);
  return out.slice(0, 4);
}

/* ================= Verlauf: Gewohnheit, Ringe der Woche, Bestwerte, Erkenntnisse, Abzeichen ================= */
RENDER.push(function zeichneMotivationVerlauf() {
  const a = auswertung(D), heute = heuteIso();
  const proz = Math.round(a.gewohnheit * 100);
  $("#gewohnheit").innerHTML = `<div class="kopfzeile"><h3>Gewohnheit</h3><span class="gross2">${proz} %</span></div>
    <div class="balken"><i style="width:${proz}%"></i></div>
    <details class="info"><summary>Wie wird das gerechnet?</summary><p class="leise klein">Wächst mit jedem geschafften Tag und sinkt bei Ausfällen nur langsam – ein einzelner verpasster Tag wirft dich nicht auf null zurück (Rechnung wie bei Loop Habit Tracker).</p></details>
    <p class="klein" style="margin:8px 0 0">❄ <b>Joker: ${a.joker} von ${JOKER_MAX}</b> <span class="leise">· alle ${JOKER_ALLE} geschafften Tage am Stück gibt es einen. Fehlt ein Tag, rettet er automatisch die Serie${a.jokerGenutzt ? ` (schon ${a.jokerGenutzt}× passiert)` : ""}.</span></p>`;

  const tage = [...Array(7)].map((_, i) => plusTage(heute, i - 6));
  $("#ringwoche").innerHTML = `<h3>Ringe der letzten 7 Tage</h3><div class="ringreihe">${tage.map(t => `<div${t === heute ? ' class="heute"' : ""}>${ringSvg(ringe(t), 40, 4)}<span>${WT[new Date(zuMs(t)).getUTCDay()]}</span></div>`).join("")}</div>`;

  const bw = bestwerte();
  $("#bestwerte").innerHTML = bw.length ? bw.map(([t, w, k, d]) => `<div><dt>${t}</dt><dd>${w} <small>${k}${d ? ` · ${datumDe(d)}` : ""}</small></dd></div>`).join("")
    : `<p class="leise">Kommt, sobald du loslegst.</p>`;

  const ek = erkenntnisse();
  $("#erkenntnisse").innerHTML = ek.length ? `<h3>Erkenntnisse</h3><ul class="erkenntnisse">${ek.map(x => `<li>${x}</li>`).join("")}</ul>` : "";

  const hat = abzeichen(D), n = Object.keys(hat).length;
  $("#abzeichen-zahl").textContent = `${n} von ${ABZEICHEN.length}`;
  $("#abzeichen").innerHTML = ABZEICHEN.map(z => `<div class="abz${hat[z.id] ? " da" : ""}" title="${esc(z.text)}"><span class="ic">${z.icon}</span><b>${esc(z.name)}</b><small>${hat[z.id] ? datumDe(hat[z.id]) : esc(z.text)}</small></div>`).join("");
});
