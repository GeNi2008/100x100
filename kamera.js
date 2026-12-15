// Kamera zählt mit: MediaPipe Pose erkennt den Körper, zaehllogik.mjs zählt, nach einer Pause wird der Satz gespeichert.
import { FilesetResolver, PoseLandmarker } from "./mp/vision_bundle.mjs";
import { RepZaehler, UEBUNGEN } from "./zaehllogik.mjs?v=2026.12.15-1";

const $ = s => document.querySelector(s);
const LZ = window.LZ;
const AUTO_MS = 6000, COUNTDOWN = 5;
const LINIEN = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
let landmarker = null, stream = null, laeuft = false, z = null, uebung = "liegestuetz", optTest = false;
let basis = null, gespeichert = 0, countdownBis = 0, letzteZeit = -1, facing = "user", status = "", letzteAnsage = 0;

async function modell() {
  if (landmarker) return landmarker;
  $("#k-status").innerHTML = '<span class="lade"></span>Lade die Erkennung (beim ersten Mal ca. 25 MB) …';
  const vision = await FilesetResolver.forVisionTasks(new URL("mp/wasm", location.href).href);
  const opt = d => ({ baseOptions: { modelAssetPath: new URL("mp/pose_landmarker_lite.task", location.href).href, delegate: d },
    runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { landmarker = await PoseLandmarker.createFromOptions(vision, opt("GPU")); }
  catch { landmarker = await PoseLandmarker.createFromOptions(vision, opt("CPU")); }
  return landmarker;
}

async function kameraStart() {
  stream?.getTracks().forEach(t => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  const v = $("#k-video"); v.srcObject = stream; await v.play();
  v.classList.toggle("spiegel", facing === "user"); $("#k-canvas").classList.toggle("spiegel", facing === "user");
}

export async function oeffne(welche = "liegestuetz", opt = {}) {
  uebung = welche; optTest = !!opt.test; gespeichert = 0; countdownBis = 0; letzteZeit = -1;
  z = new RepZaehler({ uebung, strenge: LZ.geraet.strenge || "normal" }); basis = z.stand();
  $("#kamera").classList.add("an");
  $("#k-titel").textContent = (optTest ? "Max-Test: " : "") + UEBUNGEN[uebung].name;
  $("#k-auto").classList.remove("an"); zeigeTipp(null);
  $("#k-info").textContent = uebung === "situp" ? "Handy seitlich auf den Boden stellen, 1,5–2 m weg. Ganzer Körper ins Bild."
    : "Handy quer hinstellen, 1,5–2 m seitlich von dir. Du musst ganz zu sehen sein.";
  anzeigen();
  LZ.wachHalten(true);
  try { await kameraStart(); }
  catch { $("#k-status").textContent = "Kein Zugriff auf die Kamera. In Chrome auf das Schloss neben der Adresse tippen → Kamera erlauben."; return; }
  try { await modell(); }
  catch (e) { console.error(e); $("#k-status").textContent = "Die Erkennung konnte nicht laden. Internet an? Dann nochmal öffnen."; return; }
  $("#k-status").textContent = "Bereit – leg los";
  laeuft = true; requestAnimationFrame(schleife);
}

function satz() { return z.anzahl - gespeichert; }
function anzeigen() {
  const n = satz();
  if (z && uebung === "liegestuetz") {
    const w = z.satzWerte(basis);
    const teile = [w.form != null ? `Form ${w.form} %` : "", w.sauber != null ? `Körper gerade: ${w.sauber} von ${w.n}` : "",
      w.tempo ? `${String(w.tempo).replace(".", ",")} s pro Liegestütz` : ""].filter(Boolean);
    const kf = $("#k-form"); if (kf) kf.textContent = w.n > 0 && teile.length ? teile.join(" · ") : z.abgelehnt ? `${z.abgelehnt} nicht gezählt (Körper nicht gerade)` : "";
  }
  if (uebung === "liegestuetz" && !optTest) {
    const rest = LZ.ziel() - LZ.heuteSumme() - n;
    $("#k-zahl").innerHTML = `${n}<small>${rest > 0 ? `noch ${rest}` : rest === 0 ? "100 voll!" : `${-rest} extra`}</small>`;
  } else $("#k-zahl").innerHTML = `${n}<small>${optTest ? "so viele wie geht" : "dieser Satz"}</small>`;
}

function speichern(schliessen) {
  const n = satz(); countdownBis = 0; $("#k-auto").classList.remove("an");
  if (n <= 0) return;
  const w = z.satzWerte(basis);
  gespeichert = z.anzahl; basis = z.stand();
  const tippAn = uebung === "liegestuetz" && LZ.geraet.formTipps !== false && w.tipp;
  if (uebung === "liegestuetz") LZ.satz(n, { quelle: "kamera", test: optTest, sauber: w.sauber, tempo: w.tempo, form: w.form,
    fehler: w.fehler && Object.keys(w.fehler).length ? w.fehler : null });
  else LZ.uebung(uebung, n);
  if (!schliessen) { LZ.sag(`${n} gespeichert.${tippAn ? ` ${w.tipp.kurz}` : ""}`); anzeigen(); zeigeTipp(tippAn ? w : null); }
  else if (tippAn) LZ.sag(`${w.form != null ? `Form ${w.form} Prozent. ` : ""}${w.tipp.kurz}`);
  if (optTest && !schliessen) zu(false);
}

// Form-Note und Tipp nach einem Satz (bleibt stehen, bis der nächste Liegestütz zählt)
function zeigeTipp(w) {
  const el = $("#k-tipp"); if (!el) return;
  el.textContent = "";
  if (!w?.tipp) return;
  if (w.form != null) { const b = document.createElement("b"); b.textContent = `Form ${w.form} %`; el.append(b); }
  el.append(w.tipp.text);
}

function schleife() {
  if (!laeuft) return;
  const v = $("#k-video");
  if (v.readyState >= 2 && v.currentTime !== letzteZeit && v.videoWidth) {
    letzteZeit = v.currentTime;
    const t = performance.now();
    let lm = null;
    try { lm = landmarker.detectForVideo(v, t).landmarks?.[0] || null; } catch {}
    const r = z.update(lm, t, v.videoWidth / v.videoHeight);
    zeichne(lm, r, v);
    if (r.gezaehlt) {
      const n = satz(); anzeigen(); if (n === 1) zeigeTipp(null);
      LZ.vibrieren(n % 10 === 0 ? 120 : 30); LZ.piep(.06, 1000);
      const ziel = LZ.ziel(), gesamt = LZ.heuteSumme() + n;
      if (uebung === "liegestuetz" && !optTest && gesamt === ziel) LZ.sag(`${n}. Das sind die ${ziel} für heute!`);
      else if (LZ.geraet.ansage === "1" || (LZ.geraet.ansage === "10" && n % 10 === 0)) LZ.sag(String(n));
      countdownBis = 0; $("#k-auto").classList.remove("an");
    }
    const text = r.hinweis || (!r.erkannt ? "Suche dich …" : r.zustand === "gebeugt" ? (uebung === "situp" ? "Oben – wieder ablegen" : "Unten – und hoch!") : r.ansicht === "vorne" ? "Erkannt von vorne ✓" : "Erkannt ✓");
    if (text !== status) { status = text; $("#k-status").textContent = text; if (r.hinweis && /Tiefer|Weiter|Hüfte|Po runter|Nicht gezählt|Kopf|Blick|durchdrücken/.test(r.hinweis) && t - letzteAnsage > 4000) { LZ.sag(r.hinweis.replace(/[!–]/g, ",")); letzteAnsage = t; } }
    if (r.abgelehnt || r.flach || r.obenHalb) { LZ.vibrieren([30, 40, 30]); anzeigen(); }
    // Automatisch speichern, wenn ein paar Sekunden nichts mehr kommt
    if (satz() > 0 && t - z.letzteRep > AUTO_MS) {
      if (!countdownBis) { countdownBis = t + COUNTDOWN * 1000; $("#k-auto").classList.add("an"); }
      const rest = Math.ceil((countdownBis - t) / 1000);
      $("#k-auto-text").textContent = `Speichere ${satz()} in ${Math.max(rest, 0)} s …`;
      if (t >= countdownBis) speichern(false);
    }
  }
  requestAnimationFrame(schleife);
}

function zeichne(lm, r, v) {
  const c = $("#k-canvas"), dpr = devicePixelRatio || 1, cw = c.clientWidth, ch = c.clientHeight;
  if (c.width !== cw * dpr || c.height !== ch * dpr) { c.width = cw * dpr; c.height = ch * dpr; }
  const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch);
  if (!lm) return;
  const s = Math.min(cw / v.videoWidth, ch / v.videoHeight), ox = (cw - v.videoWidth * s) / 2, oy = (ch - v.videoHeight * s) / 2;
  const P = i => [ox + lm[i].x * v.videoWidth * s, oy + lm[i].y * v.videoHeight * s];
  const aktiv = new Set(r.seite ? UEBUNGEN[uebung].gelenk[r.seite] : []);
  ctx.lineCap = "round";
  for (const [a, b] of LINIEN) {
    if ((lm[a].visibility ?? 1) < .4 || (lm[b].visibility ?? 1) < .4) continue;
    const an = aktiv.has(a) && aktiv.has(b);
    ctx.strokeStyle = an ? (r.zustand === "gebeugt" ? "#f0c33c" : "#eceee4") : "rgba(236,238,228,.45)";
    ctx.lineWidth = an ? 7 : 4;
    const [x1, y1] = P(a), [x2, y2] = P(b); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  if (r.linie != null && r.seite && r.linie < z.linieGrenze) {              // krumme Körperlinie rot markieren
    const [s, h, f, k] = UEBUNGEN[uebung].linie[r.seite], fuss = (lm[f].visibility ?? 1) > .4 ? f : k;
    ctx.strokeStyle = "#e8604a"; ctx.lineWidth = 7; ctx.beginPath();
    const [x1, y1] = P(s), [x2, y2] = P(h), [x3, y3] = P(fuss); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
  }
  if (r.kopf != null && r.seite && r.kopf < z.kopfGrenze) {                 // Kopf nicht gerade: Ohr–Schulter rot
    const [o, s] = UEBUNGEN[uebung].kopf[r.seite];
    ctx.strokeStyle = "#e8604a"; ctx.lineWidth = 7; ctx.beginPath();
    const [x1, y1] = P(o), [x2, y2] = P(s); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  if (r.winkel != null && r.seite) {
    const [x, y] = P(UEBUNGEN[uebung].gelenk[r.seite][1]);
    ctx.fillStyle = "#f0c33c"; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
  }
}

function zu(speichernVorher) {
  if (speichernVorher) speichern(true);
  laeuft = false; countdownBis = 0;
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  $("#kamera").classList.remove("an"); LZ.wachHalten(false);
  if (history.state?.overlay) history.back();
}

$("#k-fertig").onclick = () => zu(true);
$("#k-weiter").onclick = () => { countdownBis = 0; z.letzteRep = performance.now(); $("#k-auto").classList.remove("an"); };
$("#k-minus").onclick = () => { if (satz() > 0) { z.anzahl--; anzeigen(); } };
$("#k-wechseln").onclick = async () => { facing = facing === "user" ? "environment" : "user"; try { await kameraStart(); } catch { LZ.toast("Andere Kamera ging nicht."); } };
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && laeuft) zu(true); });
