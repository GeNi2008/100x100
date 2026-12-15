// Zähllogik für die Kamera: bekommt pro Bild die 33 Körperpunkte (MediaPipe Pose) und zählt Wiederholungen.
// Ohne Browser-Abhängigkeiten, damit sie auch ohne Kamera getestet werden kann.

// gelenk: drei Punkte (Winkel am mittleren), rumpf: Schulter und Hüfte für die Lage-Prüfung
export const UEBUNGEN = {
  liegestuetz: {
    name: "Liegestütze", gelenk: { L: [11, 13, 15], R: [12, 14, 16] }, rumpf: { L: [11, 23], R: [12, 24] },
    lage: "waagrecht", zaehlen: "strecken", lageHinweis: "In die Liegestütz-Position", halbHinweis: "Tiefer runter!",
    obenHinweis: "Oben ganz durchdrücken!",
    grenzen: { streng: { beug: 90, streck: 155 }, normal: { beug: 100, streck: 150 }, locker: { beug: 110, streck: 145 } },
    // Körperlinie Schulter–Hüfte–Knöchel (oder Knie): unter dieser Grenze hängt die Hüfte durch bzw. der Po ist zu hoch
    linie: { L: [11, 23, 27, 25], R: [12, 24, 28, 26] }, linieGrenze: { streng: 165, normal: 158, locker: 150 },
    // Kopf: Winkel an der Schulter zwischen Ohr und Hüfte (gerade = Kopf in Verlängerung vom Rücken)
    kopf: { L: [7, 11, 23], R: [8, 12, 24] }, kopfGrenze: { streng: 155, normal: 145, locker: 135 },
    schnellMs: 800,                                  // schneller als das pro Wiederholung = „zu schnell“
    // Von vorne: Abstand Schultern–Hände geteilt durch Schulterbreite (unten = klein); Anteil vom eigenen Oben-Wert
    frontal: { streng: [0.42, 0.8], normal: [0.5, 0.78], locker: [0.6, 0.75] },
  },
  kniebeuge: {
    name: "Kniebeugen", gelenk: { L: [23, 25, 27], R: [24, 26, 28] }, rumpf: { L: [11, 23], R: [12, 24] },
    lage: "senkrecht", zaehlen: "strecken", lageHinweis: "Seitlich zur Kamera hinstellen", halbHinweis: "Tiefer in die Hocke!",
    grenzen: { streng: { beug: 95, streck: 160 }, normal: { beug: 110, streck: 155 }, locker: { beug: 125, streck: 150 } },
  },
  situp: {
    name: "Sit-ups", gelenk: { L: [11, 23, 25], R: [12, 24, 26] }, rumpf: null,
    lage: "egal", zaehlen: "beugen", lageHinweis: "", halbHinweis: "Weiter hoch!",
    grenzen: { streng: { beug: 60, streck: 125 }, normal: { beug: 70, streck: 115 }, locker: { beug: 80, streck: 110 } },
  },
};

function winkel(a, b, c) {                       // Winkel bei b in Grad
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  const l = Math.hypot(...v1) * Math.hypot(...v2);
  if (!l) return null;
  return Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / l))) * 180 / Math.PI;
}
// Liegt Punkt P unter der Geraden durch A und B (verlängert)? Bild-y wächst nach unten.
function unterLinie(A, B, P) {
  const dx = B[0] - A[0];
  const y = Math.abs(dx) > 1e-6 ? A[1] + (B[1] - A[1]) * (P[0] - A[0]) / dx : P[1];
  return P[1] > y;
}

export class RepZaehler {
  constructor({ uebung = "liegestuetz", strenge = "normal", minAbstandMs = 550 } = {}) {
    this.u = UEBUNGEN[uebung] || UEBUNGEN.liegestuetz;
    this.setStrenge(strenge);
    this.minAbstandMs = minAbstandMs;
    this.reset();
  }
  setStrenge(s) {
    this.grenzen = this.u.grenzen[s] || this.u.grenzen.normal; this.streng = s === "streng"; this.strengeName = this.u.grenzen[s] ? s : "normal";
    this.linieGrenze = this.u.linieGrenze ? (this.u.linieGrenze[s] || this.u.linieGrenze.normal) : 0;
    this.kopfGrenze = this.u.kopfGrenze ? (this.u.kopfGrenze[s] || this.u.kopfGrenze.normal) : 0;
  }
  reset() {
    this.anzahl = 0; this.zustand = "start"; this.glatt = null; this.extrem = null; this.hoch = null;
    this.letzteRep = -Infinity; this.seite = null;
    this.linieGlatt = null; this.repLinie = null; this.repHaengt = false;
    this.kopfGlatt = null; this.repKopf = null; this.repKopfHaengt = false;
    this.gemessen = 0; this.sauber = 0; this.zeiten = []; this.abgelehnt = 0;
    this.reps = []; this.flach = 0; this.obenHalb = 0;     // Form: jede Wiederholung einzeln, dazu nicht gezählte Versuche
    this.fModus = false; this.fQ = null; this.fGlatt = null; this.fOben = null; this.fTief = null;
  }
  // lm: 33 Punkte {x, y, visibility} (0..1); seitenverhaeltnis = Breite/Höhe des Bildes; t in ms
  update(lm, t, seitenverhaeltnis = 4 / 3) {
    const r = { gezaehlt: false, erkannt: false, lageOk: false, winkel: null, zustand: this.zustand, hinweis: null, seite: null };
    if (!lm || lm.length < 29) { r.hinweis = "Kein Körper im Bild"; return r; }
    const sicht = i => (lm[i].visibility ?? 1);
    const summe = idx => idx.reduce((s, i) => s + sicht(i), 0) / idx.length;
    const pt = i => [lm[i].x * seitenverhaeltnis, lm[i].y];
    if (this.u.frontal && this.vonVorne(sicht, pt, t, r)) return r;
    const g = this.u.gelenk, seite = summe(g.L) >= summe(g.R) ? "L" : "R";
    r.seite = seite;
    if (summe(g[seite]) < 0.5) { r.hinweis = "Nicht gut zu sehen – Handy seitlich oder vor dich stellen, Oberkörper ins Bild"; return r; }
    r.erkannt = true;
    let lageOk = true;
    if (this.u.rumpf && this.u.lage !== "egal") {
      const [s, h] = this.u.rumpf[seite];
      if (sicht(s) > 0.4 && sicht(h) > 0.4) {
        const [sx, sy] = pt(s), [hx, hy] = pt(h);
        const neigung = Math.atan2(Math.abs(hy - sy), Math.abs(hx - sx)) * 180 / Math.PI;   // 0 = waagrecht, 90 = senkrecht
        lageOk = this.u.lage === "waagrecht" ? neigung < 50 : neigung > 35;
      }
    }
    r.lageOk = lageOk;
    const [a, b, c] = g[seite];
    const w = winkel(pt(a), pt(b), pt(c));
    if (w == null) return r;
    this.glatt = this.glatt == null ? w : this.glatt * 0.45 + w * 0.55;
    r.winkel = Math.round(this.glatt);
    if (!lageOk) { r.hinweis = this.u.lageHinweis; this.zustand = "start"; this.extrem = null; this.hoch = null; return r; }

    // Körperlinie prüfen (nur Liegestütze): Winkel an der Hüfte zwischen Schulter und Knöchel bzw. Knie
    if (this.u.linie) {
      const [s, h, f, k] = this.u.linie[seite], fuss = sicht(f) > 0.4 ? f : sicht(k) > 0.4 ? k : null;
      if (fuss != null && sicht(s) > 0.4 && sicht(h) > 0.4) {
        const S = pt(s), H = pt(h), F = pt(fuss), lw = winkel(S, H, F);
        if (lw != null) {
          this.linieGlatt = this.linieGlatt == null ? lw : this.linieGlatt * 0.5 + lw * 0.5;
          const haengt = unterLinie(S, F, H);                     // Hüfte unter der Linie = durchgehangen
          r.linie = Math.round(this.linieGlatt);
          if (this.zustand !== "start" && (this.repLinie == null || this.linieGlatt < this.repLinie)) { this.repLinie = this.linieGlatt; this.repHaengt = haengt; }
          if (this.linieGlatt < this.linieGrenze) r.hinweis = haengt ? "Hüfte hängt – Bauch fest!" : "Po runter – Körper gerade!";
        }
      }
    }
    // Kopf prüfen: Ohr soll in Verlängerung von Hüfte und Schulter liegen
    if (this.u.kopf) {
      const [o, s, h] = this.u.kopf[seite];
      if (sicht(o) > 0.5 && sicht(s) > 0.4 && sicht(h) > 0.4) {
        const O = pt(o), S = pt(s), H = pt(h), kw = winkel(O, S, H);
        if (kw != null) {
          this.kopfGlatt = this.kopfGlatt == null ? kw : this.kopfGlatt * 0.6 + kw * 0.4;
          const haengt = unterLinie(H, S, O);                     // Ohr unter der Verlängerung = Kopf hängt
          r.kopf = Math.round(this.kopfGlatt); r.kopfHaengt = haengt;
          if (this.zustand !== "start" && (this.repKopf == null || this.kopfGlatt < this.repKopf)) { this.repKopf = this.kopfGlatt; this.repKopfHaengt = haengt; }
          if (this.kopfGlatt < this.kopfGrenze && !r.hinweis) r.hinweis = haengt ? "Kopf nicht hängen lassen!" : "Blick zum Boden – nicht nach vorne!";
        }
      }
    }

    const { beug, streck } = this.grenzen, v = this.glatt;
    this.zustandsMaschine(v > streck, v < beug, () => this.extrem < beug + 30, v, t, r, false, h => h > beug + 25);
    return r;
  }
  // Ansicht von vorne (Handy vor dem Kopf): erkennt sich selbst an der Schulterbreite im Verhältnis zur Armlänge
  vonVorne(sicht, pt, t, r) {
    if (![11, 12, 15, 16].every(i => sicht(i) > 0.5)) { if (this.fModus && t - (this.fZuletzt || 0) < 1500) { r.hinweis = "Hände und Schultern müssen zu sehen sein"; r.ansicht = "vorne"; return true; } return false; }
    const LS = pt(11), RS = pt(12), LW = pt(15), RW = pt(16);
    const sb = Math.hypot(LS[0] - RS[0], LS[1] - RS[1]);
    const arm = (Math.hypot(LS[0] - LW[0], LS[1] - LW[1]) + Math.hypot(RS[0] - RW[0], RS[1] - RW[1])) / 2;
    if (sb < 1e-3 || arm < 1e-3) return false;
    const q = sb / arm;
    this.fQ = this.fQ == null ? q : this.fQ * 0.8 + q * 0.2;
    if (!this.fModus && this.fQ > 0.42) { this.fModus = true; this.zustand = "start"; this.fGlatt = null; this.fOben = null; this.extrem = null; this.hoch = null; }
    else if (this.fModus && this.fQ < 0.28) { this.fModus = false; this.zustand = "start"; this.glatt = null; this.extrem = null; this.hoch = null; return false; }
    if (!this.fModus) return false;
    this.fZuletzt = t;
    r.erkannt = true; r.lageOk = true; r.ansicht = "vorne"; r.seite = null;
    const h = ((LW[1] + RW[1]) / 2 - (LS[1] + RS[1]) / 2) / sb;          // > 0: Hände unter den Schultern
    if (h < -0.3) { r.hinweis = "Hände unten aufstützen"; return true; }
    this.fGlatt = this.fGlatt == null ? h : this.fGlatt * 0.45 + h * 0.55;
    const v = this.fGlatt;
    this.fOben = this.fOben == null ? v : Math.max(this.fOben * 0.9985, v);
    r.hoehe = Math.round(v / this.fOben * 100);
    if (this.fOben < 0.45) { r.hinweis = "Arme strecken – oben anfangen"; return true; }
    const [tief, hoch] = this.u.frontal[this.strengeName] || this.u.frontal.normal;
    this.zustandsMaschine(v > this.fOben * hoch, v < this.fOben * tief, () => this.extrem < this.fOben * (tief + 0.2), v, t, r, true,
      x => x > this.fOben * (tief + 0.15));
    return true;
  }
  // obenHalb(h): war die höchste Stelle zwischen zwei Tiefpunkten hoch genug, um als Versuch zu gelten?
  zustandsMaschine(gestreckt, gebeugt, halb, v, t, r, vorne = false, obenHalb = null) {
    const zaehle = () => {
      if (t - this.letzteRep < this.minAbstandMs) return;
      const dauer = t - this.letzteRep, schnell = !!this.u.schnellMs && dauer < this.u.schnellMs;
      const gemessen = !vorne && this.u.linie && this.repLinie != null, gerade = !gemessen || this.repLinie >= this.linieGrenze;
      const kopfFehler = !vorne && this.u.kopf && this.repKopf != null && this.repKopf < this.kopfGrenze ? (this.repKopfHaengt ? "kopf" : "nacken") : null;
      const rep = { vorne, gemessen: !!gemessen, gerade, haengt: !gerade && this.repHaengt, kopf: kopfFehler, schnell };
      this.repLinie = null; this.repKopf = null;
      if (vorne) { this.anzahl++; r.gezaehlt = true; if (dauer < 6000) this.zeiten.push(dauer); this.reps.push(rep); this.letzteRep = t; return; }
      if (gemessen && !gerade && this.streng) { this.abgelehnt++; r.abgelehnt = true; r.hinweis = "Nicht gezählt – Körper gerade halten"; this.reps.push({ ...rep, nichtGezaehlt: true }); return; }
      this.anzahl++; r.gezaehlt = true; this.reps.push(rep);
      if (gemessen) { this.gemessen++; if (gerade) this.sauber++; else r.krumm = true; }
      if (kopfFehler) r.kopfFehler = kopfFehler;
      if (dauer < 6000) this.zeiten.push(dauer);
      this.letzteRep = t;
    };
    // "gestreckt" ist bei allen Übungen die Ruheposition (oben beim Liegestütz, stehend, liegend beim Sit-up)
    if (this.zustand === "start") {
      if (gestreckt) this.zustand = "gestreckt"; else if (gebeugt) this.zustand = "gebeugt";
    } else if (this.zustand === "gestreckt") {
      this.extrem = this.extrem == null ? v : Math.min(this.extrem, v);
      if (gebeugt) { this.zustand = "gebeugt"; this.extrem = null; this.hoch = null; if (this.u.zaehlen === "beugen") zaehle(); }
      else if (gestreckt) { if (halb()) { r.hinweis = this.u.halbHinweis; if (this.u.obenHinweis) { this.flach++; r.flach = true; } } this.extrem = null; }
    } else if (this.zustand === "gebeugt") {
      if (gestreckt) { this.zustand = "gestreckt"; this.extrem = null; this.hoch = null; if (this.u.zaehlen === "strecken") zaehle(); }
      else if (this.u.obenHinweis && obenHalb) {
        // Zwischen zwei Tiefpunkten nicht ganz hochgekommen: zählt nicht, also Bescheid sagen
        if (gebeugt) { if (this.hoch != null && obenHalb(this.hoch)) { r.hinweis = this.u.obenHinweis; this.obenHalb++; r.obenHalb = true; } this.hoch = null; }
        else this.hoch = this.hoch == null ? v : Math.max(this.hoch, v);
      }
    }
    r.zustand = this.zustand;
  }
  // Kennzahlen seit einem früheren Stand (für einen gespeicherten Satz)
  stand() { return { anzahl: this.anzahl, gemessen: this.gemessen, sauber: this.sauber, zeiten: this.zeiten.length, reps: this.reps.length, flach: this.flach, obenHalb: this.obenHalb }; }
  satzWerte(von) {
    const n = this.anzahl - von.anzahl, gemessen = this.gemessen - von.gemessen, sauber = this.sauber - von.sauber;
    const z = this.zeiten.slice(von.zeiten);
    const tempo = z.length >= 2 ? Math.round(z.reduce((s, x) => s + x, 0) / z.length / 100) / 10 : null;
    const reps = this.reps.slice(von.reps ?? this.reps.length);
    const flach = this.flach - (von.flach ?? this.flach), oben = this.obenHalb - (von.obenHalb ?? this.obenHalb);
    return { n, sauber: n > 0 && gemessen === n ? sauber : null, tempo, ...formAuswerten(reps, flach, oben, tempo) };
  }
}

/* ================= Form-Note und Tipp für einen Satz ================= */
export const FEHLER = {
  haengt: { name: "Hüfte hängt", kurz: "Bauch und Po fest!",
    text: n => `Die Hüfte hing ${n}× durch. Bauch festmachen, als würde dir gleich jemand in den Bauch boxen, und den Po fest anspannen.` },
  po: { name: "Po zu hoch", kurz: "Po runter, Körper wie ein Brett!",
    text: n => `Der Po war ${n}× zu hoch. Hüfte runter, bis Schulter, Hüfte und Füße eine Linie sind.` },
  flach: { name: "nicht tief genug", kurz: "Tiefer runter!",
    text: n => `${n}× nicht tief genug – die haben nicht gezählt. Runter, bis die Brust knapp über dem Boden ist.` },
  oben: { name: "oben nicht gestreckt", kurz: "Oben ganz durchdrücken!",
    text: n => `${n}× oben nicht ganz durchgedrückt – die haben nicht gezählt. Oben die Arme ganz strecken.` },
  kopf: { name: "Kopf hängt", kurz: "Kopf nicht hängen lassen!",
    text: n => `Der Kopf hing ${n}× runter. Nacken lang lassen, Blick auf den Boden etwa eine Handbreit vor die Hände.` },
  nacken: { name: "Blick nach vorne", kurz: "Blick zum Boden!",
    text: n => `Du hast ${n}× nach vorne geschaut. Blick zum Boden, Kopf in Verlängerung vom Rücken.` },
  schnell: { name: "zu schnell", kurz: "Etwas langsamer!",
    text: (n, tempo) => `Ziemlich schnell${tempo ? ` (${String(tempo).replace(".", ",")} s pro Liegestütz)` : ""}. Langsamer runter, etwa 1–2 Sekunden, dann kräftig hoch.` },
};
const REIHENFOLGE = ["haengt", "po", "flach", "oben", "kopf", "nacken", "schnell"];

// reps: Liste der Wiederholungen (in Reihenfolge), flach/oben: nicht gezählte Versuche
export function formAuswerten(reps, flach = 0, oben = 0, tempo = null) {
  const seitlich = reps.filter(r => r.gemessen);                     // nur von der Seite lässt sich die Körperlinie beurteilen
  const fehler = {};
  const plus = (k, n = 1) => { if (n > 0) fehler[k] = (fehler[k] || 0) + n; };
  for (const r of reps) {
    if (r.gemessen && !r.gerade) plus(r.haengt ? "haengt" : "po");
    if (r.kopf) plus(r.kopf);
  }
  plus("flach", flach); plus("oben", oben);
  const schnell = reps.filter(r => r.schnell).length;
  if (reps.length >= 3 && schnell >= Math.max(3, reps.length * 0.4)) fehler.schnell = schnell;

  const versuche = seitlich.length + flach + oben;
  const sauber = seitlich.filter(r => r.gerade && !r.kopf && !r.nichtGezaehlt).length;
  const form = seitlich.length >= 3 ? Math.round(sauber / versuche * 100) : null;

  // Häufigster Fehler zuerst, bei Gleichstand der wichtigere
  const liste = Object.keys(fehler).sort((a, b) => fehler[b] - fehler[a] || REIHENFOLGE.indexOf(a) - REIHENFOLGE.indexOf(b));
  let tipp = null;
  if (liste.length) {
    const k = liste[0];
    tipp = { fehler: k, kurz: FEHLER[k].kurz, text: FEHLER[k].text(fehler[k], tempo) };
    // Passieren die Fehler vor allem am Ende? Dann war der Satz zu groß.
    const krumm = r => (r.gemessen && !r.gerade) || r.kopf;
    if (seitlich.length >= 8) {
      const h = Math.floor(seitlich.length / 2), vorne = seitlich.slice(0, h).filter(krumm).length, hinten = seitlich.slice(h).filter(krumm).length;
      if (hinten >= 2 && hinten >= vorne * 2) { tipp.ende = true; tipp.text += " Passiert vor allem gegen Ende vom Satz: Satz etwas kleiner machen, dafür einen mehr."; }
    }
  } else if (form != null) tipp = { fehler: null, kurz: "Saubere Form!", text: "Saubere Form – Körper gerade, Kopf gerade, ganz runter und ganz hoch. Weiter so!" };
  return { form, fehler, tipp };
}
