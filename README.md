# Stützpunkt

**Stützpunkt** (früher „100 × 100“) – die App für die Challenge 100 Tage, jeden Tag 100 Liegestütze. Der Name ist ein Wortspiel: Liegestütz + Stützpunkt, also die Basis für Training, Essen und Schlaf. Die Adresse bleibt https://geni2008.github.io/100x100/.

Eine kleine App für die Challenge „100 Tage, jeden Tag 100 Liegestütze“.

- Kamera zählt Liegestütze, Kniebeugen und Sit-ups, achtet bei Liegestützen auf die Körperlinie und misst das Tempo
- Workouts: EMOM (jede Minute ein Satz) und „auf Zeit“ mit Pausenregel
- Motivation: Serie mit Joker, Gewohnheitsstärke, Tagesringe, Wochen-Quests, 19 Abzeichen, Level, Bestwerte, Erkenntnisse
- Tagesform aus Schlaf und Energie
- Essen: Kalorien-Vorschläge beim Eintippen (eigene Einträge, eingebaute Grundliste mit Richtwerten, Open Food Facts), Einträge ändern und Kalorien nachtragen, Barcode-Scanner und Suche (Open Food Facts), Kalorien per Foto oder Beschreibung (Google Gemini, eigener Schlüssel), Mahlzeiten, eigene Gerichte
- Körper: Gewicht mit Trend, echter Verbrauch aus Essen und Gewichtstrend, Maße, Schlaf, Schritte, Samsung-Health-Import, Fortschrittsfotos

- Körper-Rang: Rang pro Muskel (Holz bis Titan) aus bestem Satz und Wochenmenge, Figur vorne und hinten; Klimmzüge und Rudern als Übungen
- Wenn-Dann-Pläne mit Uhrzeit (`ab`, Standard Mittagspause 11:00, Feierabend 16:00, Vor dem Schlafen 21:00): „Als Nächstes“ springt zur Uhrzeit weiter, verpasste Pläne bleiben antippbar; jeder Satz zählt automatisch zum Plan seiner Uhrzeit, Überschuss holt zuerst verpasste Pläne nach, dann die nächsten (`planStatus`/`naechsterPlan` in app.js)
- Übungsplan (`uebungen.js`): Menü mit 16 Hantel-, Band- und Ausgleichsübungen (Anleitung, Filter nach Gerät), Sätze, Wiederholungen, Gewicht und Tage festlegen, unter Training → Weitere Übungen jeden Satz abhaken; zählt für XP, Wochenbericht und den Fleiß im Körper-Rang. Plan in `einstellungen.uebungsplan`, abgehakte Sätze als normale Übungs-Einträge (mit `kg`)
- Ernährungsziel: kcal, Eiweiß, Kohlenhydrate und Fett (automatisch: Fett 30 % nach DGE, Kohlenhydrate als Rest, oder selbst eintragen)
- Rezepte (`rezepte.js`): 37 eigene Gerichte plus über 6.200 Rezepte aus Koch-Wiki und Wikibooks-Kochbuch (Ordner `rezepte/`, CC BY-SA, siehe `rezepte/LIZENZ.md`; Nährwerte aus den Zutaten geschätzt); eigene Gerichte: Nährwerte aus den Zutaten berechnet, sortiert nach dem Rest des Tages, Portion wird angepasst, Einkaufsliste, direkt eintragen; Suche nach Gericht oder Zutat; KI-Rezept aus dem, was da ist
- Bilder: Fotos aus dem Koch-Wiki (eigenes Foto, Beispielbild eines ähnlichen Gerichts oder Foto der Hauptzutat), werden von kochwiki.org geladen
- Einkaufswagen (`einkauf.js`): Zutaten aus Rezepten sammeln, nach Gängen sortiert, gleiche zusammengefasst, Vorrat abwählbar, abhaken, teilen
- Planer (`planer.js`, nach dem „Scoreboard“-Planer aus einem Instagram-Video): Start → Heute mit Top 3, To-dos, „Kopf frei“ (Sortieren macht aus Zeilen mit Tag/Uhrzeit Termine, der Rest wird zu To-dos) und den Terminen von heute; Start → Woche mit Zeitraster 6–24 Uhr, Eingabe wie gesprochen („Zahnarzt Di 16 Uhr“, „Gym Mo Mi Fr 7 Uhr“, „Training jeden Do 18:30–20 Uhr“, „Mamas Geburtstag 20. Jan“), wöchentliche Termine, Termine ziehen zum Verschieben, Google-Termine (nur lesen)
- Abgleich (`sync.mjs`, Firebase): mit dem eigenen Google-Konto anmelden, dann sind PC und Handy sofort gleich. Jede Änderung ist ein kleiner Eintrag (`nutzer/{uid}/ops`), alle Geräte spielen Grundstand (`nutzer/{uid}/stand/aktuell`, gzip) plus Einträge in Server-Reihenfolge ab; offline Eingetragenes wird nachgeholt; alte Einträge werden zusammengefasst. Projekt `stuetzpunkt-aa65b` (Spark-Tarif, Firestore in europe-west3), Zugang: `firebase-konfig.js` (nicht geheim), Regeln: `firestore.rules` (nur Niklas' Konto), Google-Anmeldung im Testmodus mit Niklas als Testnutzer, Google Calendar API mit Bereich `calendar.readonly`. Firebase wird nur geladen, wenn das Gerät angemeldet ist. Ist im Konto noch nichts Echtes, übernimmt es die Daten des Geräts ohne Frage; sonst zeigt die Frage, wo mehr gespeichert ist. Geräte-Einstellungen (Look, Töne usw.) bleiben pro Gerät. Getestet mit dem Firebase-Emulator (zwei Browser, offline/online, Zusammenfassen, drittes Gerät, fremdes Konto).
- Aufbau: Startseite mit Tagesstand, Wochenstreifen, „Als Nächstes“ und Kacheln zu allen Bereichen; Unter-Reiter nur bei Training, Essen (Heute · Rezepte) und Verlauf; Tipps zum Aufklappen, Einstellungen als Menü; Themen Glut (Standard: fast schwarz mit orangem Leuchten), Tafel, Papier (hell), Schwarz und „wie das Handy“; am PC Menü oben und Start in drei Spalten
- Einstellungen: Pause-Timer nach jedem Satz, Satzgröße, Max-Test-Abstand, Kamera (Start, automatisch speichern, Bildschirm an), Töne, Sprechtempo, Farbe, Schriftgröße, Startseite, Bereiche ausblenden, Spiel-Elemente, Animationen, Erfolgsmeldungen, Kreidestriche, Schnellknöpfe, Pausenzeiten, Pausenton, Wasser-Knöpfe

Alle Daten bleiben auf den eigenen Geräten und – nach der Anmeldung – im eigenen Firebase-Projekt. Läuft als Website (GitHub Pages) und lässt sich in Chrome (Android) und in Edge/Chrome (Windows) als App installieren. In der Android-WebView-App (APK) geht die Google-Anmeldung nicht, dafür die Web-App nehmen.

**Neue Version veröffentlichen:** Die Versionsnummer steht in `version.json`, `sw.js` (V), `app.js` (APP_VERSION), `kamera.js` (Import von zaehllogik.mjs) und `index.html` (?v= an allen Skripten, auch ansicht.js, uebungen.js, planer.js, firebase-konfig.js, sync.mjs). Alle gleich hochzählen, dann lädt jedes Handy beim nächsten Öffnen die neue Version.

Verwendet: MediaPipe Tasks Vision (Apache 2.0), ZXing (Apache 2.0), fflate (MIT), Schriften Big Shoulders Display und Barlow (SIL OFL).
