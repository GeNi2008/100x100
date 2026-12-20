"use strict";
/* Körper-Rang: Jeder Muskel hat einen Rang von Holz bis Titan (je drei Stufen I–III), dazu ein Gesamtrang.
   Idee wie bei Liftoff, GymLevels oder Ascent: Rang pro Muskelgruppe und eine Körper-Figur in Rangfarben.
   Rang-Punkte = 60 % Kraft + 40 % Fleiß
   - Kraft: bester Satz der letzten 90 Tage, verglichen mit den Werten von strengthlevel.com
     (Bronze ≈ besser als 5 % der Sportler, Silber 20 %, Gold 50 %, Platin 80 %, Diamant 95 %, Titan deutlich darüber)
   - Fleiß: Wiederholungen pro Woche (Schnitt der letzten Wochen). Die Leiter ist selbst festgelegt:
     100 Liegestütze jeden Tag = Diamant beim Fleiß für die Brust. */

const RANGSTUFEN = [
  { id: "holz", name: "Holz", farbe: "#9a7550" },
  { id: "bronze", name: "Bronze", farbe: "#cd7f32" },
  { id: "silber", name: "Silber", farbe: "#c3ccd1" },
  { id: "gold", name: "Gold", farbe: "#f0c33c" },
  { id: "platin", name: "Platin", farbe: "#5fd3c6" },
  { id: "diamant", name: "Diamant", farbe: "#8fb8ff" },
  { id: "titan", name: "Titan", farbe: "#d08cff" },
];
const RANG_LEER = { id: "untrainiert", name: "Untrainiert", farbe: "#3d4e49" };
const ROEMISCH = ["I", "II", "III"];

// Wiederholungen am Stück für Beginner, Novice, Intermediate, Advanced, Elite (strengthlevel.com, abgerufen Dez. 2026).
// „unter 1“ ist als kleiner Wert eingetragen. Plank: dort gibt es keine Werte, daher grobe Richtwerte in Sekunden.
const KRAFT_STANDARD = {
  liegestuetz: { m: [5, 19, 39, 62, 87], w: [0.5, 7, 18, 31, 47] },
  kniebeuge: { m: [1, 23, 55, 93, 137], w: [0.5, 11, 39, 74, 114] },
  situp: { m: [5, 25, 54, 90, 133], w: [0.5, 15, 41, 76, 117] },
  klimmzug: { m: [1, 7, 14, 22, 30], w: [0.3, 0.8, 6, 12, 19] },
  rudern: { m: [0.5, 8, 19, 32, 46], w: [0.5, 6, 12, 21, 29] },
  plank: { m: [15, 30, 60, 120, 180], w: [15, 30, 60, 120, 180] },
};
// Wie stark eine Übung einen Muskel trainiert (für den Fleiß). Plank zählt pro 3 Sekunden wie eine Wiederholung.
const UEBUNG_MUSKEL = {
  liegestuetz: { brust: 1, trizeps: 0.6, schultern: 0.5, bauch: 0.2 },
  kniebeuge: { beine: 1, po: 0.8 },
  situp: { bauch: 1 },
  plank: { bauch: 1, schultern: 0.2 },
  klimmzug: { ruecken: 1, bizeps: 0.8, schultern: 0.2 },
  rudern: { ruecken: 0.9, bizeps: 0.5, schultern: 0.3 },
};
// Liegestütz-Varianten: f = wie schwer, dazu verschiebt sich die Arbeit zwischen Brust, Trizeps und Schultern
const VARIANTE_MUSKEL = {
  normal: { f: 1 }, eng: { f: 1.05, brust: 0.7, trizeps: 1 }, weit: { f: 1, brust: 1.1, trizeps: 0.4 },
  erhoeht: { f: 1.15, brust: 0.8, schultern: 0.9 }, langsam: { f: 1.3 }, handrelease: { f: 1.1 }, knie: { f: 0.5 },
};
const UEBUNG_NAME = { liegestuetz: "Liegestütze", kniebeuge: "Kniebeugen", situp: "Sit-ups", plank: "Plank", klimmzug: "Klimmzüge", rudern: "Rudern" };
// kraft: [Übung, Anteil] – welcher Bestwert für den Muskel zählt; leiter: Fleiß in gewichteten Wiederholungen pro Woche;
// wn: [Gewicht, Übung] – um den Fleiß in Wiederholungen der Hauptübung anzuzeigen (z. B. Trizeps: 1 Liegestütz zählt 0,6)
const MUSKELN = [
  { id: "brust", fuer: "die Brust", wn: [1, "Liegestütze"], name: "Brust", kraft: [["liegestuetz", 1]], leiter: [20, 150, 350, 500, 700], haupt: "liegestuetz" },
  { id: "schultern", fuer: "die Schultern", wn: [0.5, "Liegestütze"], name: "Schultern", kraft: [["liegestuetz", 0.9]], leiter: [10, 75, 175, 250, 350], haupt: "liegestuetz" },
  { id: "trizeps", fuer: "den Trizeps", wn: [0.6, "Liegestütze"], name: "Trizeps", kraft: [["liegestuetz", 0.95]], leiter: [12, 90, 210, 300, 420], haupt: "liegestuetz" },
  { id: "bizeps", fuer: "den Bizeps", wn: [0.8, "Klimmzüge"], name: "Bizeps", kraft: [["klimmzug", 0.95], ["rudern", 0.85]], leiter: [4, 16, 40, 80, 136], haupt: "klimmzug" },
  { id: "bauch", fuer: "den Bauch", wn: [1, "Bauch-Wiederholungen"], name: "Bauch", kraft: [["situp", 1], ["plank", 1]], leiter: [10, 60, 150, 300, 500], haupt: "situp" },
  { id: "ruecken", fuer: "den Rücken", wn: [1, "Klimmzüge"], name: "Rücken", kraft: [["klimmzug", 1], ["rudern", 1]], leiter: [5, 20, 50, 100, 170], haupt: "klimmzug" },
  { id: "po", fuer: "den Po", wn: [0.8, "Kniebeugen"], name: "Po", kraft: [["kniebeuge", 0.95]], leiter: [8, 48, 120, 240, 400], haupt: "kniebeuge" },
  { id: "beine", fuer: "die Beine", wn: [1, "Kniebeugen"], name: "Beine", kraft: [["kniebeuge", 1]], leiter: [10, 60, 150, 300, 500], haupt: "kniebeuge" },
];
const KRAFT_ANTEIL = 0.6, FLEISS_ANTEIL = 0.4;

// Wert → Stufe 0 … 7 (fließend). Stützpunkte: 0, Beginner = 1, Novice = 2, Intermediate = 3, Advanced = 4, Elite = 5, darüber Titan.
function stuetzpunkte(p) { return [0, ...p, p[4] * 1.35, p[4] * 1.7]; }
function stufeAus(wert, p) {
  const s = stuetzpunkte(p); if (!(wert > 0)) return 0;
  for (let i = 1; i < s.length; i++) if (wert < s[i]) return i - 1 + (wert - s[i - 1]) / (s[i] - s[i - 1]);
  return 7;
}
function wertFuer(stufe, p) {
  const s = stuetzpunkte(p); if (stufe <= 0) return 0; if (stufe >= 7) return s[7];
  const i = Math.floor(stufe); return s[i] + (s[i + 1] - s[i]) * (stufe - i);
}
function rangVon(punkte) {
  if (!(punkte > 0)) return Object.assign({}, RANG_LEER, { index: -1, text: "Untrainiert", anteil: 0, stufe: -1, unter: 0 });
  const p = Math.min(punkte, 7 - 1e-9), t = Math.min(6, Math.floor(p)), u = Math.min(2, Math.floor((p - t) * 3)), r = RANGSTUFEN[t];
  return Object.assign({}, r, { index: t * 3 + u, stufe: t, unter: u, text: `${r.name} ${ROEMISCH[u]}`, anteil: (p - t) * 3 - u });
}
const rangText = index => index < 0 ? "Untrainiert" : `${RANGSTUFEN[Math.floor(index / 3)].name} ${ROEMISCH[index % 3]}`;

function rangRoh(d) {
  const heute = heuteIso(), ab90 = plusTage(heute, -89), ab28 = plusTage(heute, -27);
  const g = d.einstellungen?.rechner?.geschlecht === "w" ? "w" : "m";
  const best = {}, woche = {}, satz = {};
  // Fleiß als Schnitt pro Woche: über 4 Wochen, am Anfang über die Tage seit dem Start (mindestens eine Woche)
  const start = d.einstellungen?.start || heute, wochen = Math.min(4, Math.max(1, (tageZwischen(start, heute) + 1) / 7));
  const merkeBest = (k, x) => { if (x > (best[k] || 0)) best[k] = x; };
  const plus = (m, x) => { woche[m] = (woche[m] || 0) + x; };
  for (const [datum, t] of Object.entries(d.tage)) {
    if (datum < ab90 || datum > heute) continue;
    for (const s of t.saetze || []) {
      const v = VARIANTE_MUSKEL[s.art] || VARIANTE_MUSKEL.normal;
      if (s.n > (satz.liegestuetz || 0)) satz.liegestuetz = s.n;
      for (const [m, w] of Object.entries(UEBUNG_MUSKEL.liegestuetz)) {
        const schwerpunkt = Math.min(1.2, Math.max(0.8, (v[m] ?? w) / w));
        merkeBest(`${m}|liegestuetz`, s.n * v.f * schwerpunkt);
        if (datum >= ab28) plus(m, s.n * v.f * (v[m] ?? w));
      }
    }
  }
  for (const [datum, l] of Object.entries(d.uebungen)) {
    if (datum < ab90 || datum > heute) continue;
    for (const u of l) {
      const gw = UEBUNG_MUSKEL[u.typ]; if (!gw) continue;
      for (const m of Object.keys(gw)) merkeBest(`${m}|${u.typ}`, u.n);
      if (u.n > (satz[u.typ] || 0)) satz[u.typ] = u.n;
      if (datum >= ab28) for (const [m, w] of Object.entries(gw)) plus(m, (u.typ === "plank" ? u.n / 3 : u.n) * w);
    }
  }
  const muskeln = MUSKELN.map(m => {
    let kraft = 0, quelle = null;
    for (const [ueb, anteil] of m.kraft) {
      const b = best[`${m.id}|${ueb}`]; if (!b) continue;
      const k = stufeAus(b, KRAFT_STANDARD[ueb][g]) * anteil;
      if (k > kraft || !quelle) { kraft = Math.max(kraft, k); quelle = { uebung: ueb, wert: b, anteil, satz: satz[ueb] || b }; }
    }
    const proWoche = (woche[m.id] || 0) / wochen, fleiss = stufeAus(proWoche, m.leiter);
    const punkte = KRAFT_ANTEIL * kraft + FLEISS_ANTEIL * fleiss, rang = rangVon(punkte);
    // Was fehlt bis zur nächsten Stufe? Entweder mehr am Stück oder mehr pro Woche (der andere Teil bleibt gleich).
    let naechste = null;
    if (rang.index < 20) {
      const ziel = (rang.index + 1) / 3 + 1e-6, ueb = quelle?.uebung || m.kraft[0][0], anteil = quelle?.anteil || m.kraft[0][1];
      const kNoetig = (ziel - FLEISS_ANTEIL * fleiss) / KRAFT_ANTEIL, fNoetig = (ziel - KRAFT_ANTEIL * kraft) / FLEISS_ANTEIL;
      naechste = { text: rangText(rang.index + 1), uebung: ueb,
        satz: kNoetig / anteil <= 7 ? Math.max(1, Math.ceil(wertFuer(kNoetig / anteil, KRAFT_STANDARD[ueb][g]))) : null,
        proWoche: fNoetig <= 7 ? Math.ceil(wertFuer(fNoetig, m.leiter) / m.wn[0]) : null };
    }
    return Object.assign({}, m, { kraft, fleiss, punkte, rang, quelle, proWoche, naechste });
  });
  const gesamtPunkte = muskeln.reduce((s, m) => s + m.punkte, 0) / muskeln.length;
  const sortiert = [...muskeln].sort((a, b) => b.punkte - a.punkte);
  return { muskeln, gesamt: rangVon(gesamtPunkte), gesamtPunkte, staerkster: sortiert[0], schwaechster: sortiert[sortiert.length - 1], geschlecht: g };
}
const rangAuswertung = gemerkt("raenge", rangRoh);

/* ================= Körper-Figur (eigene Zeichnung) =================
   Jede Hälfte wird einmal gezeichnet und gespiegelt. m = Muskel-ID, sonst neutral. */
const FIGUR = {
  vorne: [
    ["ruecken", "M72,48 C66,54 58,57 48,59 L58,62 C66,61 72,58 76,54 Z"],
    ["schultern", "M48,60 C38,61 32,69 32,81 C32,88 34,93 37,95 C40,86 44,77 52,69 C55,65 53,61 48,60 Z"],
    ["brust", "M55,64 C62,62 72,62 78.5,63 L78.5,98 C70,103 58,103 50,97 C45,92 44,84 46,77 C48,71 51,67 55,64 Z"],
    ["bizeps", "M37,99 C34,105 31,114 31,124 C31,129 33,132 36,132 C40,126 44,115 45,103 C43,100 40,98 37,99 Z"],
    [null, "M31,136 C28,148 25,164 24,180 L31,182 C34,168 38,152 40,138 C37,135 33,134 31,136 Z"],
    [null, "M24,185 C22,192 22,200 25,206 C28,208 31,206 32,202 C33,196 33,190 31,185 Z"],
    ["bauch", "M67,105 h11.5 v14 h-11.5 Z M67,121 h11.5 v14 h-11.5 Z M67,137 h11.5 v14 h-11.5 Z M67,153 H78.5 V177 C74,177 70,171 67,163 Z"],
    ["bauch", "M50,103 C55,107 60,107 64,106 L64,161 C60,165 56,161 54,155 C52,141 50,121 50,103 Z"],
    ["beine", "M55,180 C62,177 72,179 78,185 C80,207 78,232 74,250 C69,254 63,254 59,250 C53,232 52,205 55,180 Z"],
    [null, "M60,259 a7.5,6 0 1,0 15,0 a7.5,6 0 1,0 -15,0 Z"],
    [null, "M59,268 C57,286 59,304 63,318 L71,318 C74,304 76,286 75,268 C70,265 64,265 59,268 Z"],
    [null, "M62,321 L72,321 C74,325 74,330 72,332 L58,332 C57,328 59,323 62,321 Z"],
  ],
  hinten: [
    ["ruecken", "M80,44 L80,106 C76,95 70,82 62,71 C58,66 52,62 47,60 C58,58 70,54 76,46 Z"],
    ["schultern", "M47,60 C38,61 32,69 32,81 C32,88 34,93 37,95 C40,86 44,77 52,69 C55,65 52,61 47,60 Z"],
    ["ruecken", "M60,73 C66,81 73,93 78.5,105 L78.5,125 C72,135 62,142 54,146 C51,132 49,112 49,95 C50,85 54,77 60,73 Z"],
    ["ruecken", "M63,142 C69,136 74,132 78.5,130 L78.5,165 L66,165 C64,157 62,149 63,142 Z"],
    ["trizeps", "M38,98 C34,105 31,114 31,126 C31,131 33,134 37,133 C41,126 45,113 46,101 C44,98 41,96 38,98 Z"],
    [null, "M31,137 C28,149 25,165 24,180 L31,182 C34,168 38,152 40,139 C37,136 33,135 31,137 Z"],
    [null, "M24,185 C22,192 22,200 25,206 C28,208 31,206 32,202 C33,196 33,190 31,185 Z"],
    ["po", "M56,169 C64,165 74,165 78.5,169 L78.5,201 C72,207 62,207 56,201 C53,191 53,179 56,169 Z"],
    ["beine", "M56,208 C63,212 72,212 78,208 C80,225 78,240 74,252 C69,256 63,256 59,252 C55,238 54,223 56,208 Z"],
    [null, "M59,266 C55,280 56,296 62,312 L71,312 C76,296 77,280 74,266 C69,262 63,262 59,266 Z"],
    [null, "M62,316 L72,316 C74,321 74,328 72,331 L58,331 C57,326 59,320 62,316 Z"],
  ],
};
function figurSvg(auswertung, gewaehlt) {
  const rang = Object.fromEntries(auswertung.muskeln.map(m => [m.id, m.rang]));
  const teil = ([m, pfad]) => {
    if (!m) return `<path d="${pfad}" class="neutral"/>`;
    const r = rang[m];
    return `<path d="${pfad}" data-muskel="${m}" class="muskel${gewaehlt === m ? " gewaehlt" : ""}${r.index < 0 ? " leer" : ""}" style="fill:${r.farbe}"><title>${esc(MUSKELN.find(x => x.id === m).name)}: ${r.text}</title></path>`;
  };
  const haelfte = liste => liste.map(teil).join("");
  const figur = (liste, x) => `<g transform="translate(${x},0)">
    <ellipse cx="80" cy="25" rx="14" ry="18.5" class="neutral"/><path d="M72,41 L88,41 L89,52 L71,52 Z" class="neutral"/>
    <g>${haelfte(liste)}</g><g transform="matrix(-1 0 0 1 160 0)">${haelfte(liste)}</g></g>`;
  return `<svg class="figur" viewBox="0 0 340 356" role="img" aria-label="Körper-Figur: Muskeln in Rangfarben">
    ${figur(FIGUR.vorne, 0)}${figur(FIGUR.hinten, 180)}
    <text x="80" y="352" text-anchor="middle">vorne</text><text x="260" y="352" text-anchor="middle">hinten</text></svg>`;
}

/* ================= Anzeige im Verlauf ================= */
let muskelGewaehlt = null;
function rangChip(r, gross = false) {
  return `<span class="rangchip${gross ? " gross" : ""}${r.index < 0 ? " leer" : ""}" style="--rf:${r.farbe}">${esc(r.text)}</span>`;
}
function muskelDetail(m, a) {
  const r = m.rang, eUeb = UEBUNG_NAME[m.quelle?.uebung || m.haupt];
  const z = [];
  if (r.index < 0) {
    z.push(m.id === "ruecken" || m.id === "bizeps"
      ? "Noch nicht trainiert. Liegestütze treffen Rücken und Bizeps kaum. Leg dir unter Training → Weitere Übungen einen Übungsplan an (z. B. einarmiges Rudern mit Hantel) oder trag Klimmzüge oder Rudern unter dem Tisch ein – das ist auch der beste Ausgleich zu den vielen Liegestützen."
      : `Noch nicht trainiert. Trag unter Training → Übungen ${m.id === "bauch" ? "Sit-ups oder Plank" : "Kniebeugen"} ein.`);
  } else {
    z.push(`<b>Kraft</b>: ${m.quelle ? `bester Satz ${tausender(m.quelle.satz)} ${m.quelle.uebung === "plank" ? "Sekunden Plank" : eUeb} (letzte 90 Tage)` : `noch kein Satz ${UEBUNG_NAME[m.haupt]}`} → ${rangVon(m.kraft).text}`);
    z.push(`<b>Fleiß</b>: etwa ${tausender(m.proWoche / m.wn[0])} ${m.wn[1]} pro Woche für ${m.fuer} (Schnitt der letzten Wochen) → ${rangVon(m.fleiss).text}`);
  }
  if (m.naechste && r.index >= 0) {
    const wege = [];
    if (m.naechste.satz) wege.push(`${tausender(m.naechste.satz)} ${m.naechste.uebung === "plank" ? "Sekunden Plank" : UEBUNG_NAME[m.naechste.uebung]} am Stück`);
    if (m.naechste.proWoche) wege.push(`${tausender(m.naechste.proWoche)} ${m.wn[1]} pro Woche`);
    if (wege.length) z.push(`<b>Bis ${m.naechste.text}</b>: ${wege.join(" oder ")}`);
  }
  const anteil = r.index < 0 ? 0 : Math.round(r.anteil * 100);
  return `<div class="kopfzeile"><h3>${esc(m.name)}</h3>${rangChip(r)}</div>
    ${r.index >= 0 && r.index < 20 ? `<div class="balken rangbalken" style="--rf:${r.farbe}"><i style="width:${anteil}%"></i></div><p class="leise klein" style="margin:4px 0 0">${anteil} % bis ${rangText(r.index + 1)}</p>` : ""}
    <ul class="rangzeilen">${z.map(x => `<li>${x}</li>`).join("")}</ul>`;
}
RENDER.push(function zeichneRaenge() {
  const box = $("#koerperkarte"); if (!box) return;
  const a = rangAuswertung(D), sichtbar = geraet.rangZeigen !== false;
  box.hidden = !sichtbar;
  if (!muskelGewaehlt) muskelGewaehlt = a.schwaechster.punkte > 0 ? a.staerkster.id : "brust";
  const m = a.muskeln.find(x => x.id === muskelGewaehlt) || a.muskeln[0];
  box.innerHTML = `<div class="kopfzeile"><h2 style="margin:0">Körper-Rang</h2>${rangChip(a.gesamt, true)}</div>
    <p class="leise klein" style="margin:4px 0 8px">${a.gesamt.index < 0 ? "Trag Sätze ein, dann bekommen deine Muskeln Ränge." : `Stärkster Muskel: ${a.staerkster.name} (${a.staerkster.rang.text}). Am meisten Luft: ${a.schwaechster.name} (${a.schwaechster.rang.text}).`} Muskel antippen für Details.</p>
    ${figurSvg(a, m.id)}
    <div class="rangleiste">${[RANG_LEER, ...RANGSTUFEN].map(r => `<span style="--rf:${r.farbe}">${r.name}</span>`).join("")}</div>
    <div class="muskelknoepfe">${a.muskeln.map(x => `<button data-muskel="${x.id}" class="${x.id === m.id ? "an" : ""}" style="--rf:${x.rang.farbe}"><i></i>${esc(x.name)}<small>${esc(x.rang.text)}</small></button>`).join("")}</div>
    <div class="muskeldetail">${muskelDetail(m, a)}</div>
    <details class="rangerklaerung"><summary>So funktionieren die Ränge</summary>
      <p>Jeder Muskel bekommt Punkte aus zwei Teilen: <b>Kraft</b> (60 %) ist dein bester Satz der letzten 90 Tage, verglichen mit den Werten von strengthlevel.com. <b>Fleiß</b> (40 %) ist, wie viele Wiederholungen du im Schnitt pro Woche machst (letzte 4 Wochen, am Anfang seit dem Start).</p>
      <p>Bei der Kraft heißt Bronze: besser als etwa 5 % der Sportler, Silber 20 %, Gold die Hälfte, Platin 80 %, Diamant 95 %, Titan deutlich darüber. Jeder Rang hat drei Stufen (I bis III). Der Körper-Rang ist der Schnitt aller Muskeln – ungeübte Muskeln ziehen ihn runter.</p>
      <p>Liegestütze zählen für Brust, Trizeps, Schultern und ein bisschen Bauch. Enge Liegestütze geben mehr Trizeps, erhöhte mehr Schultern. Für Rücken und Bizeps brauchst du Klimmzüge oder Rudern. Übungen aus deinem Übungsplan (Hantel, Band) zählen für den Fleiß der Muskeln, die sie treffen – bei der Kraft zählen nur Liegestütze, Kniebeugen, Sit-ups, Plank, Klimmzüge und Rudern unter dem Tisch. Hörst du auf zu trainieren, sinkt der Fleiß langsam wieder.</p>
    </details>`;
  box.querySelectorAll("[data-muskel]").forEach(el => el.onclick = () => { muskelGewaehlt = el.dataset.muskel; zeichneRaenge(); });

  // Aufstieg feiern (nur, wenn es schon einen gemerkten Stand gibt)
  const jetzt = Object.fromEntries([...a.muskeln.map(x => [x.id, x.rang.index]), ["gesamt", a.gesamt.index]]);
  const vorher = laden("lz_raenge", null), neu = [];
  if (vorher) {
    for (const x of a.muskeln) if (x.rang.index > (vorher[x.id] ?? -1)) neu.push(`🏅 ${x.name}: ${x.rang.text}`);
    if (a.gesamt.index > (vorher.gesamt ?? -1)) neu.push(`⬆️ Körper-Rang: ${a.gesamt.text}`);
  }
  if (!vorher || Object.keys(jetzt).some(k => jetzt[k] !== vorher[k])) merken("lz_raenge", jetzt);
  if (sichtbar && neu.length && typeof erfolgZeigen === "function") { erfolgZeigen(neu); vibrieren([40, 40, 120]); }
});
