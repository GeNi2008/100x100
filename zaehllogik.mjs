// Zähllogik für die Kamera: bekommt pro Bild die 33 Körperpunkte (MediaPipe Pose) und zählt Wiederholungen.
// Ohne Browser-Abhängigkeiten, damit sie auch ohne Kamera getestet werden kann.

// gelenk: drei Punkte (Winkel am mittleren), rumpf: Schulter und Hüfte für die Lage-Prüfung
export const UEBUNGEN = {
  liegestuetz: {
    name: "Liegestütze", gelenk: { L: [11, 13, 15], R: [12, 14, 16] }, rumpf: { L: [11, 23], R: [12, 24] },
    lage: "waagrecht", zaehlen: "strecken", lageHinweis: "In die Liegestütz-Position", halbHinweis: "Tiefer runter!",
    grenzen: { streng: { beug: 90, streck: 155 }, normal: { beug: 100, streck: 150 }, locker: { beug: 110, streck: 145 } },
    // Körperlinie Schulter–Hüfte–Knöchel (oder Knie): unter dieser Grenze hängt die Hüfte durch bzw. der Po ist zu hoch
    linie: { L: [11, 23, 27, 25], R: [12, 24, 28, 26] }, linieGrenze: { streng: 165, normal: 158, locker: 150 },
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
  }
  reset() {
    this.anzahl = 0; this.zustand = "start"; this.glatt = null; this.extrem = null;
    this.letzteRep = -Infinity; this.seite = null;
    this.linieGlatt = null; this.repLinie = null; this.repHaengt = false;
    this.gemessen = 0; this.sauber = 0; this.zeiten = []; this.abgelehnt = 0;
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
    if (!lageOk) { r.hinweis = this.u.lageHinweis; this.zustand = "start"; this.extrem = null; return r; }

    // Körperlinie prüfen (nur Liegestütze): Winkel an der Hüfte zwischen Schulter und Knöchel bzw. Knie
    if (this.u.linie) {
      const [s, h, f, k] = this.u.linie[seite], fuss = sicht(f) > 0.4 ? f : sicht(k) > 0.4 ? k : null;
      if (fuss != null && sicht(s) > 0.4 && sicht(h) > 0.4) {
        const S = pt(s), H = pt(h), F = pt(fuss), lw = winkel(S, H, F);
        if (lw != null) {
          this.linieGlatt = this.linieGlatt == null ? lw : this.linieGlatt * 0.5 + lw * 0.5;
          const dx = F[0] - S[0], yLinie = Math.abs(dx) > 1e-6 ? S[1] + (F[1] - S[1]) * (H[0] - S[0]) / dx : H[1];
          const haengt = H[1] > yLinie;                           // Bild-y wächst nach unten: Hüfte unter der Linie = durchgehangen
          r.linie = Math.round(this.linieGlatt);
          if (this.zustand !== "start" && (this.repLinie == null || this.linieGlatt < this.repLinie)) { this.repLinie = this.linieGlatt; this.repHaengt = haengt; }
          if (this.linieGlatt < this.linieGrenze) r.hinweis = haengt ? "Hüfte hängt – Bauch fest!" : "Po runter – Körper gerade!";
        }
      }
    }

    const { beug, streck } = this.grenzen, v = this.glatt;
    this.zustandsMaschine(v > streck, v < beug, () => this.extrem < beug + 30, v, t, r);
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
    if (!this.fModus && this.fQ > 0.42) { this.fModus = true; this.zustand = "start"; this.fGlatt = null; this.fOben = null; this.extrem = null; }
    else if (this.fModus && this.fQ < 0.28) { this.fModus = false; this.zustand = "start"; this.glatt = null; this.extrem = null; return false; }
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
    this.zustandsMaschine(v > this.fOben * hoch, v < this.fOben * tief, () => this.extrem < this.fOben * (tief + 0.2), v, t, r, true);
    return true;
  }
  zustandsMaschine(gestreckt, gebeugt, halb, v, t, r, vorne = false) {
    const zaehle = () => {
      if (t - this.letzteRep < this.minAbstandMs) return;
      const gemessen = this.u.linie && this.repLinie != null, gerade = !gemessen || this.repLinie >= this.linieGrenze;
      this.repLinie = null;
      if (vorne) { this.anzahl++; r.gezaehlt = true; if (t - this.letzteRep < 6000) this.zeiten.push(t - this.letzteRep); this.letzteRep = t; return; }
      if (gemessen && !gerade && this.streng) { this.abgelehnt++; r.abgelehnt = true; r.hinweis = "Nicht gezählt – Körper gerade halten"; return; }
      this.anzahl++; r.gezaehlt = true;
      if (gemessen) { this.gemessen++; if (gerade) this.sauber++; else r.krumm = true; }
      if (t - this.letzteRep < 6000) this.zeiten.push(t - this.letzteRep);
      this.letzteRep = t;
    };
    // "gestreckt" ist bei allen Übungen die Ruheposition (oben beim Liegestütz, stehend, liegend beim Sit-up)
    if (this.zustand === "start") {
      if (gestreckt) this.zustand = "gestreckt"; else if (gebeugt) this.zustand = "gebeugt";
    } else if (this.zustand === "gestreckt") {
      this.extrem = this.extrem == null ? v : Math.min(this.extrem, v);
      if (gebeugt) { this.zustand = "gebeugt"; this.extrem = null; if (this.u.zaehlen === "beugen") zaehle(); }
      else if (gestreckt) { if (halb()) r.hinweis = this.u.halbHinweis; this.extrem = null; }
    } else if (this.zustand === "gebeugt") {
      if (gestreckt) { this.zustand = "gestreckt"; this.extrem = null; if (this.u.zaehlen === "strecken") zaehle(); }
    }
    r.zustand = this.zustand;
  }
  // Kennzahlen seit einem früheren Stand (für einen gespeicherten Satz)
  stand() { return { anzahl: this.anzahl, gemessen: this.gemessen, sauber: this.sauber, zeiten: this.zeiten.length }; }
  satzWerte(von) {
    const n = this.anzahl - von.anzahl, gemessen = this.gemessen - von.gemessen, sauber = this.sauber - von.sauber;
    const z = this.zeiten.slice(von.zeiten);
    return { n, sauber: n > 0 && gemessen === n ? sauber : null, tempo: z.length >= 2 ? Math.round(z.reduce((s, x) => s + x, 0) / z.length / 100) / 10 : null };
  }
}
