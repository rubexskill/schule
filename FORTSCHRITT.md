# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen, dazu den Auftrag `zentrale/auftraege/schule-v1.md`.

## Fertig
- **Schritt 1 – Grundgerüst:** Startseite mit „Heute dran“ und Fächern, Fach-Seiten, Einstellungen mit beiden Schlüsseln, Abgleich mit der Zentrale, Offline-Start, Links vom Dashboard.
- **Schritt 2 – Whiteboard:** ganzer Bildschirm, Stift mit Druck, Marker, Radierer (genau/ganzer Strich), Lasso (verschieben, größer, färben, kopieren, löschen), 6 Farben, kariert/liniert/Punkte/leer, hell/dunkel, mehrere Seiten, Zoom mit zwei Fingern, Rückgängig (auch Tippen mit zwei Fingern, Wiederholen mit drei), gerade Linie durch Stillhalten. Leisten nur unten und einklappbar, Seitenleiste schiebt das Blatt weich zur Seite. Schreiben zwei Geräte auf dieselbe Seite, bleibt beides stehen.
- **Schritt 3 – Ordner:** Blätter fotografieren (mehrere Seiten) oder als Bild/PDF importieren, Fotos werden auf 1600 px verkleinert, PDFs liest das Gerät selbst, Fotos und Scans liest Gemini (seit Version 9, siehe unten). Marker „letzte Arbeit“ rückt nach einer Klausur weiter, Suche, Archiv, Blatt als Whiteboard-Seite bearbeiten.
- **Schritt 4 – Lehrer:** Knopf unten rechts startet das Gespräch. Der Lehrer hört und sieht laufend mit, spricht Deutsch und schreibt selbst ans Whiteboard (Text, Formeln, Aufgaben, Kreise um Fehler, Graphen, Skizzen), in eigener Farbe und ausblendbar. Rechnungen kann er mit einem stärkeren Modell gründlich prüfen lassen. Reißt die Verbindung ab, geht es am selben Punkt weiter. Bei Live-Limit läuft die Stunde ohne Live weiter. Am Ende: kurze Zusammenfassung, Lernstand und offene Aufgaben für den Lern-Pool.
  Getestet nur gegen eine nachgebaute Gemini-Leitung. **Mit echtem Schlüssel noch nie gelaufen.**
- **Schritt 5 – Arbeit und Test vorbereiten:** Themen aus dem Ordner vorschlagen lassen (abhaken, ändern, ergänzen) oder selbst nennen (tippen oder sprechen). Pro Thema erklären → üben → abfragen, mit eigenem Stand. Der Schnitt ist der Lernstand der Klausur. „Lernplan ans Dashboard“ legt Aufgaben in den Lern-Pool. Geht auch ohne eingetragenen Termin.
- **Schritt 6 – Vokabeln, Aufnahme, Links:** Vokabelliste fotografieren → Wortpaare prüfen → täglich abfragen (Karten, tippen, sprechen), Schwieriges öfter, vor dem Test alles noch einmal. Der Stand steht beim Vokabeltest im Dashboard. Aufnahme aus dem Unterricht: Themen, Aufbau, Hilfsmittel und Termin kommen zur Klausur, die Mitschrift in den Ordner, die Tondatei wird nicht gesichert. Links `#fach=`, `#klausur=`, `#hausaufgabe=` öffnen die richtige Stelle.

- **Schritt 7 – Tests und Politur:** Rundgang durch alle Seiten in 7 Größen (iPad quer, hoch, mini, geteilt, iPhone, kleines iPhone, iPhone quer). Whiteboard bei 4-fach gebremstem Prozessor: unter 3 ms eigene Rechenzeit pro Stiftbewegung, auch auf einer vollen Seite. Das Bild für den Lehrer entsteht nur, wenn der Stift nicht aufliegt.
- **Version 9 – nach dem ersten Test auf dem iPad:** siehe „Was in Version 9 anders ist“.

## Was in Version 9 anders ist
**Was schiefging**
- Die App schickte ein PDF komplett an Gemini, statt den Text selbst zu lesen. Beim 18-MB-PDF waren das 24 MB in einer Anfrage. Das klappte nicht, das Blatt blieb leer, und eine Themenliste aus leeren Blättern ergab „zu wenig“.
- Mehrere PDFs auf einmal wurden zu einem einzigen Blatt. Eine unpassende Datei warf den ganzen Import um.
- Nach einem Fehler probierte die App bis zu 4 Modelle mit je 2 Versuchen, zuerst eins mit nur etwa 20 Anfragen am Tag. Nach jedem Neustart ging es von vorn los.
- Große Dateien lagen mehrfach im Arbeitsspeicher. Sehr wahrscheinlich hat iOS die App deshalb geschlossen. Beweisen lässt sich das nachträglich nicht, ab jetzt steht es im Fehlerprotokoll.

**Wie es jetzt läuft**
- **PDFs:** Dein Gerät liest den Text aller Seiten selbst, ohne Gemini. Der ganze Text liegt danach in der Zentrale neben dem PDF.
- **Fotos und Scans:** Gemini liest bis zu 20 Seiten mit einer Anfrage. Von selbst passiert das nur direkt nach dem Hinzufügen und nur, wenn eine Anfrage reicht. Sonst steht im Ordner, wie viele es wären, und du tippst auf „Lesen“. Leere Seiten gehen nicht mit.
- **Themenliste:** eine Anfrage für den ganzen Ordner. Eine Themenliste der Lehrkraft im Ordner hat Vorrang. Ohne lesbaren Text geht keine Anfrage raus, und du siehst den Grund.
- **An jedem Blatt steht:** gelesen, liest gerade Seite x von y, was offen ist, oder der Fehler mit Grund.
- **Wiederholungen:** höchstens eine. Bei Überlastung nach 5 Sekunden Pause, bei vollem Limit gleich mit dem anderen Modell. Danach nur noch, wenn du tippst.
- **Modelle:** Lesen, Themen, Vokabeln und Aufnahmen laufen über Flash-Lite (etwa 500 am Tag). Nur Rechnungen prüfen, Stunden auswerten und Stunden ohne Live nehmen das stärkere Modell (etwa 20 am Tag).
- **Ganzer Ordner:** eigener Knopf. Jedes PDF wird ein Blatt, doppelte werden übersprungen.
- **Einstellungen:** zweiter Zähler „Andere Anfragen heute“ und unter „Hilfe“ das Fehlerprotokoll (letzte 20, mit „Kopieren“). Schlüssel, Inhalte und Dateinamen stehen nicht drin.

**Getestet** mit erzeugten PDFs (60 Seiten Text, 45 Seiten Scan mit über 8 MB, gemischt, kaputt, Ordner mit 16 Dateien) und einmalig lokal mit zwei echten PDFs (43 und 79 Seiten): alles gelesen, 2 Anfragen für Bilder und Themenliste zusammen. Gemini war dabei nachgebaut, Safari und der Speicher eines echten iPads lassen sich hier nicht prüfen.

## Version 9 testen, ohne viel zu verbrauchen (höchstens 2 Anfragen)
1. App ganz schließen und neu öffnen, bis unten „Version 9“ steht (manchmal braucht es zwei Starts).
2. Einstellungen: Wie viele „Andere Anfragen heute“ stehen da? Merken.
3. Fach → Ordner. Das vorhandene PDF liest sich von selbst (**0 Anfragen**). Danach steht dort, wie viele Seiten gelesen sind.
4. „Datei“ oder „Ordner“ → weitere PDFs dazu. Text-PDFs: **0 Anfragen**. Fotos und Scans: höchstens 1.
5. Arbeit vorbereiten → „Aus dem Ordner“: **1 Anfrage**, dann kommt die Themenliste.
6. „Lesen“ bei den Bildseiten nur, wenn wichtige Seiten fehlen: 1 Anfrage pro 20 Seiten.
7. Zähler in den Einstellungen mit AI Studio vergleichen.
8. Klappt etwas nicht: Einstellungen → Fehlerprotokoll → „Kopieren“ und Claude schicken.

## App-Link
**https://rubexskill.github.io/schule/** (geht erst, wenn Pages an ist, siehe Schritt 1)

## So richtest du alles ein
**1. App einschalten (einmal)**
1. Öffne [die Pages-Einstellungen](https://github.com/rubexskill/schule/settings/pages).
2. Bei „Source“ „Deploy from a branch“ lassen. Darunter bei „Branch“ statt „None“ `main` wählen, daneben `/ (root)`, dann „Save“.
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

## So werden Live-Anfragen gezählt (Version 8)
**Zu sehen:** am Lehrer-Knopf („noch 17 live“, auf kleinen Bildschirmen nur die Zahl) und in den Einstellungen unter „KI-Lehrer“.

**So zählt die App:**
- Google verrät der App nicht, wie viel übrig ist. Sie zählt selbst: **20 minus alle Live-Verbindungen von heute.**
- Eine Stunde starten = 1 Verbindung. Reißt das Netz ab oder wechselt Google die Verbindung (bei langen Stunden), ist das Wiederverbinden wieder 1.
- Lehnt Google die Verbindung ab, zählt sie nicht. Meldet Google das Tageslimit, steht der Zähler auf 0, egal was die App gezählt hat.
- Alle Geräte zählen zusammen, sobald sie sich abgeglichen haben. Neu geht es um Mitternacht in Kalifornien los, bei uns meist 9 Uhr.
- Fotos lesen, Themenliste, Auswertung und Gespräche ohne Live stehen im zweiten Zähler „Andere Anfragen heute“. Das sind andere Modelle mit eigenem Limit. Dort zählt jede abgeschickte Anfrage, außer Google weist sie ab. Die Tageslimits dazu (etwa 500 und etwa 20) sind Erfahrungswerte, Google zeigt die echten nur in AI Studio.
- In keinem Zähler: was du mit demselben Google-Projekt außerhalb der App machst.

**Was unsicher ist:** Google nennt 20 Anfragen am Tag und 5 pro Minute ([Limits](https://aistudio.google.com/docs/rate-limits)), schreibt aber nicht, was bei Live eine Anfrage ist. Für Verbindungen spricht [ein Bericht im Google-Forum](https://discuss.ai.google.dev/t/184631): 3 bis 5 Anrufe pro Minute, je eine Verbindung, und Google zeigte höchstens 7 Anfragen pro Minute. Das ist ein Hinweis, kein Beweis. Zählt Google jede Antwort, ist das Limit viel früher erreicht, als der Zähler sagt.

**So prüfst du es (2 Minuten):** Führ ein Gespräch mit etwa 10 Antworten. In den Einstellungen steht dann z. B. „1 Verbindung, 10 Antworten“. Vergleich das mit „RPD“ bei `gemini-live-1` in [AI Studio](https://aistudio.google.com/rate-limit). Steht dort 1, stimmt der Zähler. Steht dort etwa 10, sag mir Bescheid, dann stelle ich ihn auf Antworten um.

## Was noch fehlt oder ungeprüft ist
- **Das Live-Gespräch ist noch nie mit echtem Gemini-Schlüssel gelaufen.** Es ist nur gegen eine nachgebaute Gegenstelle getestet, ebenso das neue Lesen aus Version 9.
- **Von mir nie auf echtem iPad, iPhone oder mit echtem Pencil getestet**, nur in Chromium mit nachgeahmtem Stift. Safari kann sich bei Mikrofon, Ton und Tastatur anders verhalten. Bitte zuerst prüfen: Stiftgefühl, Handballen, ob der Lehrer zu hören ist.
- Sprechen in Vokabeln und Themenliste geht auf manchen iPads nicht in der Home-Bildschirm-App. Dann kommt ein Hinweis und du tippst oder nimmst das Mikrofon der Tastatur.
- Ohne Live liest das iPad die Antworten mit seiner eigenen Stimme vor. Das klingt schlechter.
- Bei der Aufnahme kommt die Mitschrift nur von den Stellen, die mit der Arbeit zu tun haben, nicht vom ganzen Unterricht.

## Fragen an Ruben
1. **Zählt Google Gespräche oder Antworten?** Mach nach dem ersten Gespräch den Vergleich unter „So werden Live-Anfragen gezählt“ und sag mir das Ergebnis.
2. **Dashboard verlinken?** Hausaufgaben und Klausuren dort sollen auf `#hausaufgabe=<id>` und `#klausur=<id>` zeigen. Das ist eine Änderung in `steuerzentrale`, dort durfte ich hier nicht schreiben.
3. **Unterricht aufnehmen:** Heimlich aufnehmen ist in Deutschland verboten. Frag vorher deine Lehrkraft.
4. Geografie ist ausgeblendet, bis du es in den Einstellungen anschaltest. Passt das?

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
