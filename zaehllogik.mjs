// Zähllogik für die Kamera: bekommt pro Bild die 33 Körperpunkte (MediaPipe Pose) und zählt Wiederholungen.
// Ohne Browser-Abhängigkeiten, damit sie auch ohne Kamera getestet werden kann.

// gelenk: drei Punkte (Winkel am mittleren), rumpf: Schulter und Hüfte für die Lage-Prüfung
export const UEBUNGEN = {
  liegestuetz: {
    name: "Liegestütze", gelenk: { L: [11, 13, 15], R: [12, 14, 16] }, rumpf: { L: [11, 23], R: [12, 24] },
    lage: "waagrecht", zaehlen: "strecken", lageHinweis: "In die Liegestütz-Position", halbHinweis: "Tiefer runter!",
    grenzen: { streng: { beug: 90, streck: 155 }, normal: { beug: 100, streck: 150 }, locker: { beug: 110, streck: 145 } },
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
  setStrenge(s) { this.grenzen = this.u.grenzen[s] || this.u.grenzen.normal; }
  reset() {
    this.anzahl = 0; this.zustand = "start"; this.glatt = null; this.extrem = null;
    this.letzteRep = -Infinity; this.seite = null;
  }
  // lm: 33 Punkte {x, y, visibility} (0..1); seitenverhaeltnis = Breite/Höhe des Bildes; t in ms
  update(lm, t, seitenverhaeltnis = 4 / 3) {
    const r = { gezaehlt: false, erkannt: false, lageOk: false, winkel: null, zustand: this.zustand, hinweis: null, seite: null };
    if (!lm || lm.length < 29) { r.hinweis = "Kein Körper im Bild"; return r; }
    const sicht = i => (lm[i].visibility ?? 1);
    const summe = idx => idx.reduce((s, i) => s + sicht(i), 0) / idx.length;
    const g = this.u.gelenk, seite = summe(g.L) >= summe(g.R) ? "L" : "R";
    r.seite = seite;
    if (summe(g[seite]) < 0.5) { r.hinweis = "Nicht gut zu sehen – Handy seitlich hinstellen, ganzer Körper ins Bild"; return r; }
    const pt = i => [lm[i].x * seitenverhaeltnis, lm[i].y];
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

    const { beug, streck } = this.grenzen, v = this.glatt;
    const gestreckt = v > streck, gebeugt = v < beug;
    const zaehle = () => { if (t - this.letzteRep >= this.minAbstandMs) { this.anzahl++; this.letzteRep = t; r.gezaehlt = true; } };
    // "gestreckt" ist bei allen Übungen die Ruheposition (oben beim Liegestütz, stehend, liegend beim Sit-up)
    if (this.zustand === "start") {
      if (gestreckt) this.zustand = "gestreckt"; else if (gebeugt) this.zustand = "gebeugt";
    } else if (this.zustand === "gestreckt") {
      this.extrem = this.extrem == null ? v : Math.min(this.extrem, v);
      if (gebeugt) { this.zustand = "gebeugt"; this.extrem = null; if (this.u.zaehlen === "beugen") zaehle(); }
      else if (gestreckt) { if (this.extrem < beug + 30) r.hinweis = this.u.halbHinweis; this.extrem = null; }
    } else if (this.zustand === "gebeugt") {
      if (gestreckt) { this.zustand = "gestreckt"; this.extrem = null; if (this.u.zaehlen === "strecken") zaehle(); }
    }
    r.zustand = this.zustand;
    return r;
  }
}
