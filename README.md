# 100 × 100

Eine kleine App für die Challenge „100 Tage, jeden Tag 100 Liegestütze“.

- Kamera zählt Liegestütze, Kniebeugen und Sit-ups. Form-Check bei Liegestützen: Körperlinie, Kopf, Tiefe, oben durchdrücken und Tempo, mit Form-Note und Tipp nach jedem Satz und Verlauf der Form
- Workouts: EMOM (jede Minute ein Satz) und „auf Zeit“ mit Pausenregel
- Motivation: Serie mit Joker, Gewohnheitsstärke, Tagesringe, Wochen-Quests, 19 Abzeichen, Level, Bestwerte, Erkenntnisse
- Tagesform aus Schlaf und Energie
- Essen: Barcode-Scanner und Suche (Open Food Facts), Kalorien per Foto oder Beschreibung (Google Gemini, eigener Schlüssel), Mahlzeiten, eigene Gerichte
- Körper: Gewicht mit Trend, echter Verbrauch aus Essen und Gewichtstrend, Maße, Schlaf, Schritte, Samsung-Health-Import, Fortschrittsfotos

Alle Daten bleiben im Speicher des eigenen Handys. Läuft als Website (GitHub Pages) und lässt sich in Chrome als App installieren.

**Neue Version veröffentlichen:** Die Versionsnummer steht in `version.json`, `sw.js` (V), `app.js` (APP_VERSION), `kamera.js` (Import von zaehllogik.mjs) und `index.html` (?v= an allen Skripten). Alle gleich hochzählen, dann lädt jedes Handy beim nächsten Öffnen die neue Version.

Verwendet: MediaPipe Tasks Vision (Apache 2.0), ZXing (Apache 2.0), fflate (MIT), Schriften Big Shoulders Display und Barlow (SIL OFL).
