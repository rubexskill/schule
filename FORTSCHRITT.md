# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen, dazu den Auftrag `zentrale/auftraege/schule-v1.md`.

## Fertig
- **Schritt 1 – Grundgerüst:** Startseite mit „Heute dran“ und Fächern, Fach-Seiten, Einstellungen mit beiden Schlüsseln, Abgleich mit der Zentrale, Offline-Start, Links vom Dashboard.
- **Schritt 2 – Whiteboard:** ganzer Bildschirm, Stift mit Druck, Marker, Radierer (genau/ganzer Strich), Lasso (verschieben, größer, färben, kopieren, löschen), 6 Farben, kariert/liniert/Punkte/leer, hell/dunkel, mehrere Seiten, Zoom mit zwei Fingern, Rückgängig (auch Tippen mit zwei Fingern, Wiederholen mit drei), gerade Linie durch Stillhalten. Leisten nur unten und einklappbar, Seitenleiste schiebt das Blatt weich zur Seite. Schreiben zwei Geräte auf dieselbe Seite, bleibt beides stehen.
- **Schritt 3 – Ordner:** Blätter fotografieren (mehrere Seiten) oder als Bild/PDF importieren, Fotos werden auf 1600 px verkleinert, Gemini erkennt Titel, Art, Inhalt und Themen im Hintergrund (bei Limit oder offline später von selbst). Marker „letzte Arbeit“ rückt nach einer Klausur weiter, Suche, Archiv, Blatt als Whiteboard-Seite bearbeiten.
- **Schritt 4 – Lehrer:** Knopf unten rechts startet das Gespräch. Der Lehrer hört und sieht laufend mit, spricht Deutsch und schreibt selbst ans Whiteboard (Text, Formeln, Aufgaben, Kreise um Fehler, Graphen, Skizzen), in eigener Farbe und ausblendbar. Rechnungen kann er mit einem stärkeren Modell gründlich prüfen lassen. Reißt die Verbindung ab, geht es am selben Punkt weiter. Bei Live-Limit läuft die Stunde ohne Live weiter. Am Ende: kurze Zusammenfassung, Lernstand und offene Aufgaben für den Lern-Pool.
  Getestet nur gegen eine nachgebaute Gemini-Leitung. **Mit echtem Schlüssel noch nie gelaufen.**
- **Schritt 5 – Arbeit und Test vorbereiten:** Themen aus dem Ordner vorschlagen lassen (abhaken, ändern, ergänzen) oder selbst nennen (tippen oder sprechen). Pro Thema erklären → üben → abfragen, mit eigenem Stand. Der Schnitt ist der Lernstand der Klausur. „Lernplan ans Dashboard“ legt Aufgaben in den Lern-Pool. Geht auch ohne eingetragenen Termin.
- **Schritt 6 – Vokabeln, Aufnahme, Links:** Vokabelliste fotografieren → Wortpaare prüfen → täglich abfragen (Karten, tippen, sprechen), Schwieriges öfter, vor dem Test alles noch einmal. Der Stand steht beim Vokabeltest im Dashboard. Aufnahme aus dem Unterricht: Themen, Aufbau, Hilfsmittel und Termin kommen zur Klausur, die Mitschrift in den Ordner, die Tondatei wird nicht gesichert. Links `#fach=`, `#klausur=`, `#hausaufgabe=` öffnen die richtige Stelle.

- **Schritt 7 – Tests und Politur:** Rundgang durch alle Seiten in 7 Größen (iPad quer, hoch, mini, geteilt, iPhone, kleines iPhone, iPhone quer). Whiteboard bei 4-fach gebremstem Prozessor: unter 3 ms eigene Rechenzeit pro Stiftbewegung, auch auf einer vollen Seite. Das Bild für den Lehrer entsteht nur, wenn der Stift nicht aufliegt.

## App-Link
**https://rubexskill.github.io/schule/** (geht erst, wenn Pages an ist, siehe Schritt 1)

## So richtest du alles ein
**1. App einschalten (einmal)**
1. Öffne [die Pages-Einstellungen](https://github.com/rubexskill/schule/settings/pages).
2. Bei „Source“ steht „Deploy from a branch“. Wähl darunter den Zweig `claude/magical-archimedes-1uzw1s` und `/ (root)`, dann „Save“. Ist die App später auf `main`, stell hier `main` ein.
3. Warte zwei Minuten und öffne den App-Link auf dem iPad in Safari.
4. Teilen-Knopf → „Zum Home-Bildschirm“. Danach die App **immer von dort** öffnen: Safari und Home-Bildschirm merken sich Schlüssel getrennt.

**2. GitHub-Schlüssel (damit deine Klausuren da sind)**
1. In der App unten auf „Einstellungen“.
2. Nimm denselben Schlüssel wie im Dashboard, oder tipp auf „Schlüssel holen“: nur das Repo `zentrale` auswählen, bei „Contents“ „Read and write“.
3. Einfügen, „Verbinden“. Danach stehen deine Arbeiten und Hausaufgaben auf der Startseite.

**3. Gemini-Schlüssel (für den Lehrer)**
1. In den Einstellungen bei „KI-Lehrer“ auf „Schlüssel holen“, mit Google anmelden.
2. „Create API key“, kopieren, in der App einfügen, „Eintragen“.
3. **Kein Abrechnungskonto verknüpfen**, dann kann nichts kosten.

**4. Erstes Fach testen**
1. Fach öffnen → „Ordner“ → „Foto“ → ein Arbeitsblatt fotografieren, „Sichern“. Nach kurzer Zeit steht der Titel da.
2. Zurück → „Hausaufgaben“ → etwas aufs Whiteboard schreiben.
3. Unten rechts auf den Lehrer-Knopf, Mikrofon erlauben, losreden.
4. Mit dem X beenden. Es kommt eine kurze Zusammenfassung, „Übernehmen“ trägt den Lernstand ein.

## Was noch fehlt oder ungeprüft ist
- **Nie mit echtem Gemini-Schlüssel gelaufen.** Alle Gespräche, das Lesen von Fotos und Aufnahmen sind nur gegen eine nachgebaute Gegenstelle getestet. Beim ersten echten Versuch kann etwas haken.
- **Nie auf echtem iPad, iPhone oder mit echtem Pencil getestet**, nur in Chromium mit nachgeahmtem Stift. Safari kann sich bei Mikrofon, Ton und Tastatur anders verhalten. Bitte zuerst prüfen: Stiftgefühl, Handballen, ob der Lehrer zu hören ist.
- Sprechen in Vokabeln und Themenliste geht auf manchen iPads nicht in der Home-Bildschirm-App. Dann kommt ein Hinweis und du tippst oder nimmst das Mikrofon der Tastatur.
- Ohne Live liest das iPad die Antworten mit seiner eigenen Stimme vor. Das klingt schlechter.
- Bei der Aufnahme kommt die Mitschrift nur von den Stellen, die mit der Arbeit zu tun haben, nicht vom ganzen Unterricht.

## Fragen an Ruben
1. **Soll die App auf `main`?** Ich durfte nur auf meinen Zweig pushen. Sag „auf main bringen“, dann mache ich es.
2. **Zählt Google 20 Gespräche oder 20 Antworten am Tag?** Schau nach dem ersten Gespräch in [AI Studio unter „Usage“](https://aistudio.google.com/usage), wie viele Anfragen es waren. Sind es Antworten, stelle ich die App auf „ohne Live“ als Normalfall um.
3. **Dashboard verlinken?** Hausaufgaben und Klausuren dort sollen auf `#hausaufgabe=<id>` und `#klausur=<id>` zeigen. Das ist eine Änderung in `steuerzentrale`, dort durfte ich hier nicht schreiben.
4. **Unterricht aufnehmen:** Heimlich aufnehmen ist in Deutschland verboten. Frag vorher deine Lehrkraft.
5. Geografie ist ausgeblendet, bis du es in den Einstellungen anschaltest. Passt das?

## Gemini kostenlos: geprüft am 27.12.2026 (offizielle Google-Seiten)
**Ja, die Live API geht in der kostenlosen Stufe.** Modell `gemini-live-1` (seit 16.12.2026), Ein- und Ausgabe „Free of charge“.

| | kostenlose Stufe |
|---|---|
| Live-Gespräch (`gemini-live-1`) | 5 Anfragen/Min · 65.000 Tokens/Min · **20 Anfragen/Tag** · 5 Gespräche gleichzeitig |
| Text, Bilder, PDF, Audio (`gemini-helium`, `gemini-4-hydrogen`, `gemini-3.8-flash`, Flash-Lite) | kostenlos, Grenzen nennt Google nur in AI Studio. Laut Erfahrungsberichten etwa 20 pro Tag bei den Flash-Modellen und 500 bei Flash-Lite |

- Die Tagesgrenze springt um Mitternacht in Kalifornien zurück, also **um 9 Uhr** deutscher Zeit (ein paar Wochen im Jahr um 8 Uhr).
- **Offen:** Google schreibt nicht, ob eine „Anfrage“ ein ganzes Gespräch oder jede einzelne Antwort ist. Das zeigt erst der echte Test. Darum gibt es einen Ersatz ohne Live.
- Ein Gespräch mit Bild endet ohne Zusatz nach 2 Minuten. Mit „Context Window Compression“ (eingebaut) gibt es keine feste Grenze.
- Nutzungsregeln: ab 18, und in der EU darf man eine App mit der kostenlosen Stufe **nicht anderen Leuten anbieten**. Also nur selbst benutzen, nicht an Mitschüler weitergeben. Die Regeln nennen außerdem Entwickler und berufliche Zwecke als Zielgruppe, nicht Privatleute.
- In der EU gelten auch in der kostenlosen Stufe die Datenregeln der bezahlten Dienste. Laut Google heißt das: kein Training mit deinen Inhalten.

Quellen: [Preise](https://ai.google.dev/gemini-api/docs/pricing) · [Limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Live API](https://ai.google.dev/gemini-api/docs/live-api) · [Sitzungen](https://ai.google.dev/gemini-api/docs/live-api/session-management) · [Bedingungen](https://ai.google.dev/gemini-api/terms)
