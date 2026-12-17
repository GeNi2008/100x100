// Zugang zum eigenen Firebase-Projekt „Stuetzpunkt“ (für den Abgleich PC ↔ Handy). Diese Werte sind nicht geheim:
// Geschützt wird über die Sicherheitsregeln in Firestore (nur Niklas' Google-Konto darf lesen und schreiben).
window.FIREBASE_KONFIG = {
  apiKey: "AIzaSyAJdKZ5Ecu5_tcaOKruyY_if530cmqEQdw",
  authDomain: "stuetzpunkt-aa65b.firebaseapp.com",
  projectId: "stuetzpunkt-aa65b",
  storageBucket: "stuetzpunkt-aa65b.firebasestorage.app",
  messagingSenderId: "374880664548",
  appId: "1:374880664548:web:c47d4ee4c418798f5fa5f1"
};
// OAuth-Client (öffentlich) für die eigene Google-Weiterleitung, falls ein Browser keine Anmelde-Fenster öffnen kann
window.GOOGLE_CLIENT_ID = "374880664548-upac5kqtr2f6tp4lfpqklvb46qb1hnvl.apps.googleusercontent.com";
