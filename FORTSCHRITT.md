# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen, dazu den Auftrag `zentrale/auftraege/schule-v1.md`.

## Fertig
- **Schritt 1 – Grundgerüst:** Startseite mit „Heute dran“ und Fächern, Fach-Seiten, Einstellungen mit beiden Schlüsseln, Abgleich mit der Zentrale, Offline-Start, Links vom Dashboard.
- **Schritt 2 – Whiteboard:** ganzer Bildschirm, Stift mit Druck, Marker, Radierer (genau/ganzer Strich), Lasso (verschieben, größer, färben, kopieren, löschen), 6 Farben, kariert/liniert/Punkte/leer, hell/dunkel, mehrere Seiten, Zoom mit zwei Fingern, Rückgängig (auch Tippen mit zwei Fingern, Wiederholen mit drei), gerade Linie durch Stillhalten. Leisten nur unten und einklappbar, Seitenleiste schiebt das Blatt weich zur Seite. Schreiben zwei Geräte auf dieselbe Seite, bleibt beides stehen.
- **Schritt 3 – Ordner:** Blätter fotografieren (mehrere Seiten) oder als Bild/PDF importieren, Fotos werden auf 1600 px verkleinert, PDFs liest das Gerät selbst, Fotos und Scans liest Gemini (seit Version 9, siehe unten). Marker „letzte Arbeit“ rückt nach einer Klausur weiter, Suche, Archiv, Blatt als Whiteboard-Seite bearbeiten.
- **Schritt 4 – Lehrer:** Knopf unten rechts startet das Gespräch. Der Lehrer hört und sieht laufend mit, spricht Deutsch und schreibt selbst ans Whiteboard (Text, Formeln, Aufgaben, Kreise um Fehler, Graphen, Skizzen), in eigener Farbe und ausblendbar. Rechnungen kann er mit einem stärkeren Modell gründlich prüfen lassen. Reißt die Verbindung ab, geht es am selben Punkt weiter. Bei Live-Limit läuft die Stunde ohne Live weiter. Am Ende: kurze Zusammenfassung, Lernstand und offene Aufgaben für den Lern-Pool.
  Eine echte Live-Stunde auf dem iPad ist mit Version 9 gelaufen.
- **Schritt 5 – Arbeit und Test vorbereiten:** Themen aus dem Ordner vorschlagen lassen (abhaken, ändern, ergänzen) oder selbst nennen (tippen oder sprechen). Pro Thema erklären → üben → abfragen, mit eigenem Stand. Der Schnitt ist der Lernstand der Klausur. „Lernplan ans Dashboard“ legt Aufgaben in den Lern-Pool. Geht auch ohne eingetragenen Termin.
- **Schritt 6 – Vokabeln, Aufnahme, Links:** Vokabelliste fotografieren → Wortpaare prüfen → täglich abfragen (Karten, tippen, sprechen), Schwieriges öfter, vor dem Test alles noch einmal. Der Stand steht beim Vokabeltest im Dashboard. Aufnahme aus dem Unterricht: Themen, Aufbau, Hilfsmittel und Termin kommen zur Klausur, die Mitschrift in den Ordner, die Tondatei wird nicht gesichert. Links `#fach=`, `#klausur=`, `#hausaufgabe=` öffnen die richtige Stelle.

- **Schritt 7 – Tests und Politur:** Rundgang durch alle Seiten in 7 Größen (iPad quer, hoch, mini, geteilt, iPhone, kleines iPhone, iPhone quer). Whiteboard bei 4-fach gebremstem Prozessor: unter 3 ms eigene Rechenzeit pro Stiftbewegung, auch auf einer vollen Seite. Das Bild für den Lehrer entsteht nur, wenn der Stift nicht aufliegt.
- **Version 9 – nach dem ersten Test auf dem iPad:** siehe „Was in Version 9 anders ist“.
- **Version 10 – nach der ersten echten Stunde:** Handschrift, Quellen, Themenliste. Siehe „Was in Version 10 anders ist“.
- **Version 11:** Zahlen als Zahl lesen, alte Themenliste neu erzeugen.
- **Version 12:** Lehrer führt selbst, Stimme, Whiteboard, Erklärungen von Claude, Probeklausuren. Siehe „Was in Version 12 anders ist“.
- **Version 13:** Politur, damit sich alles wie eine echte App anfühlt. Siehe weiter unten.
- **Version 14:** Mikrofon und Kamera nach dem Ablehnen neu erlauben, nichts hängt mehr. Siehe weiter unten.
- **Version 15:** Stunden, Übungsrunden und Probeklausur-Versuche lassen sich löschen. Siehe gleich hier drunter.

## Version 15: Löschen (nach `zentrale/auftraege/schule-feedback-v12.md`)

- **Wo:** Fachseite „Stunden & Whiteboards“, Vorbereitung „Übungsrunden“, Probeklausur „Versuche“.
- **Einzeln:** nach links wischen oder „…“ → Löschen. **Mehrere:** „Auswählen“, antippen, „2 löschen“.
- **Rückgängig:** etwa 6 Sekunden lang. Wechselst du vorher aus der App, wird sofort gelöscht.
- **Fortschritt:** Stand und Lernstand werden aus den übrigen Runden neu gerechnet. Noch offene Aufgaben, die nur aus dieser Runde im Lern-Pool liegen, verschwinden auch. Erledigte und schon in den Tagesplan verteilte bleiben.
- **Abgleich:** Gelöschtes wird vermerkt und kommt nicht über die Zentrale zurück.
- **Unter 1 Minute:** Brichst du eine Stunde gleich ab, wird nichts gespeichert und keine Anfrage für die Auswertung verbraucht. Schreibst du selbst etwas aufs Whiteboard, bleibt es erhalten.
- **Grenze:** Was Runden **vor Version 15** zum Stand beigetragen haben, ist nicht protokolliert und lässt sich nicht zurückrechnen. Dafür gibt es: Thema antippen → „Stand zurücksetzen“.
- **Getestet:** `tests/loeschen.test.mjs` in Chromium und in WebKit (iPad-Maße, als Home-Bildschirm-App gemeldet). Das ist WebKit unter Linux, nicht Safari auf dem iPad. Wischen mit echter Berührung nur in Chromium, in WebKit mit der Maus.

## Version 15 prüfen (höchstens 1 Live-Anfrage)

1. App ganz schließen, neu öffnen, bis unten „Version 15“ steht.
2. Ein Fach: bei einer Testrunde nach links wischen → „Löschen“ → „Rückgängig“.
3. Nochmal löschen, diesmal über „…“, und warten, bis die Meldung weg ist.
4. „Auswählen“ → zwei antippen → „2 löschen“.
5. „Arbeit vorbereiten“: Stimmen die Prozente? Bei alten Testwerten: Thema antippen → „Stand zurücksetzen“.
6. Eine Stunde starten und nach wenigen Sekunden beenden (1 Live-Anfrage): Es erscheint kein neuer Eintrag.
7. Auf dem iPhone nachsehen: Das Gelöschte ist auch dort weg.

## Politur 2, erster Teil (Version 14, nach `zentrale/auftraege/politur-2.md`)
**Bekannte Fehler**
- **Mikrofon nach „Nicht erlauben“:** Die App fragte erst, nachdem sie etwas nachgeladen hatte. iOS wertet das nicht mehr als Antippen und lehnt dann stumm ab. Jetzt fragt sie direkt im Antippen (`js/mikro.js`). Wurde abgelehnt, kommt ein Fenster mit „Nochmal fragen“ und den genauen Schritten. Gilt für Lehrer, Themen und Vokabeln.
- **Kamera:** Ob sie gesperrt ist, verrät iOS der App nicht. Kommt kein Foto, gibt es den Hinweis „Kamera geht nicht?“ mit den Schritten.
- **Hängende Anzeigen:** Zeitlimit und Ausweg für Mikrofon-Frage (60 s), Spracherkennung (20 s), Abgleich (30 s, große Dateien 3 min), Gemini (3 min), Schlüsseltest (20 s), Gerätespeicher (5 s, ein zweiter Versuch).
- **Mikrofon ohne Tastatur:** Den Tagesplan gibt es nur im Dashboard. Beim Themen-Mikrofon hier war es ähnlich: Die Tastatur geht jetzt nicht mehr von selbst auf und beim Sprechen zu.
- **„Gute Nacht“:** Die Schul-App hat keine Begrüßung, nichts zu tun.

**Selbst gefunden und behoben**
- Doppelt auf „Fertig“ getippt: Der zweite Tipp traf die Seite darunter.
- Schnell hin und her gewechselt: Das Whiteboard blieb über einer anderen Seite offen.
- Trennt iOS den Gerätespeicher im Hintergrund, wurde danach nichts mehr gesichert.
- Antwortete der Gerätespeicher beim Start nicht, blieb die App leer.
- Auswertung einer Stunde zugemacht, bevor sie fertig war: Das Ergebnis war weg.
- Vokabelfoto abgebrochen: Die Anfrage lief trotzdem weiter.
- Schlüssel entfernen ging sofort und ohne Rückweg, jetzt mit „Rückgängig“.

**Noch offen:** Das große Durchtesten aller Abläufe (Rubens Wunsch: später). Bilder aller Ansichten und Ruckeln sind für Version 14 nicht neu geprüft.

**Quellen (28.12.2026):** WebKit-Fehler [327237](https://bugs.webkit.org/show_bug.cgi?id=327237): Apps vom Home-Bildschirm behalten die Antwort nur, bis sie zugehen, und haben keinen eigenen Eintrag in den Einstellungen. [Apple: Safari-Einstellungen](https://support.apple.com/de-de/guide/iphone/iphb01fc3c85/ios). Dass iOS nur im Antippen erneut fragt, stammt aus Entwicklerberichten und ist hier nur nachgestellt.

Neue Testreihen: `tests/erlaubnis.test.mjs`, `tests/streng.test.mjs`. Alles in Chromium mit nachgestelltem iOS-Verhalten, nicht auf einem echten Gerät.

## Version 14 prüfen (höchstens 1 Live-Anfrage)
1. App ganz schließen und öffnen, bis unten „Version 14“ steht.
2. **iPad:** Whiteboard → Lehrer → „Nicht erlauben“. Dann „Nochmal fragen“ → „Erlauben“. Die Stunde muss starten.
3. **iPhone:** dasselbe bei Arbeit → Themen → „Ändern“ → Mikrofon. Die Tastatur darf dabei nicht aufgehen.
4. **iPhone:** Arbeitsblatt fotografieren → Kamera ablehnen oder abbrechen → „Kamera geht nicht?“ zeigt die Schritte.

## Politur (Version 13)
Geprüft auf iPad 11 und 13 (quer und hoch), iPhone 15 (hoch und quer) und iPhone SE, jeweils als App vom Home-Bildschirm mit echten Rändern und nachgebauter Tastatur.

| | Vorher | Nachher |
|---|---|---|
| Tastatur geht auf | Das Fenster sprang in zwei Schritten, hohe Fenster rutschten nach oben raus | Eine einzige Bewegung, hohe Fenster bleiben stehen |
| Schließen mit offener Tastatur | Fenster zuckte erst nach unten | Gleitet direkt raus |
| Vokabel tippen | Gesuchtes Wort oder „Prüfen“ war abgeschnitten (iPad und iPhone quer) | Auf dem iPad ist beides zu sehen, auf dem iPhone quer das Wort und das Feld |
| Suche im Ordner | Ganze Seite wurde bei jedem Buchstaben neu gebaut, auch das Suchfeld | Feld bleibt, Blätter werden nur ausgeblendet |
| Drehen | Offene Menüs hingen danach an der falschen Stelle | Menü geht zu, Layout stimmt im selben Bild |
| Zurück aus dem Hintergrund | Auf dem Whiteboard entstand ein Fehler im Protokoll, Tastaturabstand konnte hängen bleiben | Nichts wird neu gebaut, nichts verschiebt sich |
| Menüs und Leisten | Konnten in Rand und Dynamic Island ragen, zu hohe Menüs waren abgeschnitten | Bleiben im sicheren Bereich und lassen sich rollen |
| Rollen | Text lief unter die Uhrzeit | Oben liegt ein dunkler Verlauf |
| Whiteboard auf iPad 11 hoch | Schmaler dunkler Streifen unter der Seite | Weg |
| Fach mit vielen Hausaufgaben | Die großen Knöpfe wurden mehrere Bildschirme lang | Bleiben so groß wie der Schirm |
| Lange Meldung, langer Code | Lief aus dem Bild | Bricht um |
| Auswahl „Karten, Tippen, Sprechen“ | Text saß links | Mittig |
| Lehrer-Leiste, Pfeile (schon in Version 12) | Leiste zuckte beim Sprechen, ein Pfeil war riesig | Ruhig, richtige Größe |

**Ruckeln:** Bilder, die länger als 34 ms brauchen, bei 6-fach gebremstem Prozessor.

| | Vorher | Nachher |
|---|---|---|
| Fenster auf / zu | 16 / 6 | 1 / 0 |
| Vokabelliste (150) auf / zu | 15 / 6 | 2 / 2 |
| Tippen in der Vokabelliste | 6 | 0 |
| Tastatur auf / zu | 8 / 9 | 1 / 0 |
| Suche im Ordner (123 Blätter) | 10 | 3 |

- **Hauptursache:** Weichzeichner hinter bewegten Flächen. Sie sind jetzt einfarbig und fast deckend.
- **Übrig:** Beim Öffnen von Whiteboard, Seitenleiste und einem sehr vollen Ordner gibt es bei dieser Bremse noch 2 bis 5 lange Bilder ganz am Anfang der Bewegung.
- **Ehrlich:** Alles in Chromium gemessen, nicht in Safari und nicht auf einem echten Gerät. Die echte iPad-Tastatur kann sich noch anders verhalten. Weiterarbeiten im Hintergrund erlaubt iOS nicht, die App macht beim Zurückkommen weiter.
- Neue Testreihe: `tests/politur.test.mjs`.

## Version 13 prüfen (0 Anfragen)
1. App ganz schließen und öffnen, bis unten „Version 13“ steht.
2. **iPad:** Fach → „Eintragen“ bei Hausaufgaben, ins Feld tippen, Tastatur auf und zu, dann mit offener Tastatur „Abbrechen“. Nichts darf springen.
3. **iPad:** Vokabeln → Abfrage → „Tippen“, quer und hoch: Wort, Feld und „Prüfen“ sichtbar.
4. **iPad:** Whiteboard: Seitenleiste auf und zu, drei Punkte öffnen, dabei drehen.
5. **iPad:** mitten im Eintippen in eine andere App und zurück: Text noch da, nichts flackert.
6. **iPhone:** Startseite rollen (Uhrzeit bleibt frei), dieselbe Hausaufgabe tippen, einmal quer drehen.

## Was in Version 12 anders ist
**1. Lehrer führt selbst**
- **Ursache fürs Warten:** Die Live-Schnittstelle antwortet nur auf Sprache oder Text. Bilder vom Whiteboard lösen nie eine Antwort aus. Wer still schreibt, wartete deshalb ewig.
- **Jetzt:** Die App schaut selbst auf die Uhr (`js/takt.js`) und gibt dem Lehrer einen Wink: nach dem Schreiben, wenn du hängst, wenn eine Aufgabe fertig ist. Er stellt von sich aus die nächste Aufgabe und wird schwerer oder leichter.
- Verboten sind ihm Sätze wie „Sag Bescheid, wenn du so weit bist“. Er antwortet zuerst genau auf deine Frage.

**2. Whiteboard des Lehrers**
- Alles steht sauber untereinander wie im Heft, in Inter statt in der alten Handschrift. Eigene Karten für Aufgaben, Rechnungen (am Gleichheitszeichen ausgerichtet), Tabellen, Programme, Merksätze und Skizzen. Unter der Aufgabe bleibt Platz für dich.
- Whiteboards von früher behalten ihr Aussehen.

**3. Stimme**
- **Wahrscheinliche Hauptursache liegt bei Google:** Bei `gemini-live-1` wird die Stimme laut [Google-Forum](https://discuss.ai.google.dev/t/gemini-live-1-voice-turns-into-unintelligible-sound-mid-session-free-and-paid-keys/217351) nach 3 bis 15 Minuten oft zu Geräusch (dort in 20 von 25 Gesprächen ohne Bezahlung). `gemini-3.8-live` hatte das in keinem. Darum nimmt die App jetzt das. Umschalten: Einstellungen → „Neueres Sprachmodell zuerst“.
- **Zweite Ursache auf dem iPad:** iPadOS 26.2 bis 27.0.1 knistert, wenn Mikrofon und Ton zusammen laufen ([Fehler 326286](https://bugs.webkit.org/show_bug.cgi?id=326286)). Behoben in 27.2, also bitte aktualisieren.
- **In der App repariert:** halbe Tonwerte zwischen zwei Paketen, Lücken bei langsamem Netz, Ton nach Kopfhörer-Wechsel oder Anruf, Rest-Sätze nach dem Unterbrechen. Erkennt die App Geräusch statt Sprache, erneuert sie die Verbindung selbst.

**4. Weitermachen nach App-Wechsel**
- Alles Laufende merkt sich seinen Stand und macht weiter, sobald die App wieder vorne ist. Keine doppelten Anfragen: Eine von iOS abgebrochene wird höchstens einmal wiederholt.
- **Ehrlich:** Im Hintergrund weiterarbeiten kann eine Web-App auf iPhone und iPad nicht. iOS hält sie nach wenigen Sekunden an und bietet weder Background Sync noch Background Fetch. Was Minuten dauert, erledigt darum besser Claude vorab.

**5. Erklärungen von Claude**
- Bei jedem Thema steht „Erklärung“, sobald es eine gibt: Kapitel, Beispiele aus deinem Unterricht, typische Fehler, Übungen mit Lösung zum Aufklappen, Quellen zum Antippen. Kostet keine Gemini-Anfrage und geht offline.
- „Holen“ bestellt sie, im Menü „Anders erklären lassen“ geht es mit Wunsch. Schreiben tut sie ein geplanter Claude-Auftrag, den Prompt dafür hat Ruben im Chat bekommen. Aufbau und Regeln: `zentrale/schule-daten/ERKLAERUNGEN.md`.
- „Lehrer fragen“ startet eine Stunde, in der er die Erklärung schon kennt.
- Drei echte Erklärungen für Info liegen als Probelauf schon in der Zentrale.

**6. Probe- und Altklausuren**
- Die App sucht sie selbst in deinen Blättern und fragt „Ist das eine Probeklausur?“. Von Hand: Blatt öffnen, unter der Seite „Probeklausur“ antippen.
- Jede Aufgabe wird mit deiner Themenliste verglichen: „Passt“, „Angepasst“ (gleiche Art, nur dein Stoff) oder „Nicht dein Stoff“. Du kannst jede Entscheidung ändern.
- „Probeklausur schreiben“: Whiteboard mit Uhr und Pause, ohne Lehrer. Nach „Abgeben“ gibt es Punkte und zu jeder Aufgabe eine Erklärung. Der Lernstand ändert sich erst, wenn du es sagst.
- Üben und Abfragen zielen auf diese Aufgaben. Der Lernplan geht: Erklären, Üben, zum Schluss Probeklausur.
- **Anfragen:** Aufgaben herauslösen 1 (0, wenn Claude es schon gemacht hat), Korrektur 1. Beide mit dem starken Modell (etwa 20 am Tag).

**So habe ich geprüft:** alle Testreihen, dazu lokal dein echter Info-Ordner: Probeklausur gefunden, kein falscher Treffer, Erklärungen und Aufgaben sauber gesetzt. Gemini war nachgebaut. Kein echtes iPad, kein echter Stift, keine echte Stimme.

## Version 12 testen, ohne viel zu verbrauchen
Zusammen **1 Live-Gespräch und 1 weitere Anfrage**.
1. iPadOS auf 27.2 oder neuer bringen. App ganz schließen und neu öffnen, bis unten die neue Version steht.
2. Info → Arbeit vorbereiten → bei einem Thema mit grünem Knopf „Erklärung“ lesen, eine blaue Seitenzahl antippen (**0 Anfragen**).
3. Zurück. Die Frage nach der Probeklausur mit „Ja“ beantworten, öffnen. Die Aufgaben stehen sofort da (**0 Anfragen**).
4. „Probeklausur schreiben“, eine Aufgabe lösen, kurz in eine andere App wechseln, zurück, „Abgeben“ (**1 Anfrage**).
5. Bei einem Thema mit Erklärung „Üben“ (**1 Live-Gespräch**, 5 bis 10 Minuten). Schreib still eine Lösung hin und sag nichts: Er muss sich von selbst melden. Achte auf die Stimme.
6. Klappt etwas nicht: Einstellungen → Fehlerprotokoll → „Kopieren“ und Claude schicken.

## Erklärvideos: Vorschlag (nichts eingebaut)
Alle drei Wege gehen ohne API-Schlüssel und kostenlos. Hier kurz ausprobiert:

| | A: in der App (SVG) | B: MP4 aus dem Browser | C: MP4 mit Manim |
|---|---|---|---|
| Bild | scharf in jeder Größe | fest, z. B. 1080p | fest, z. B. 1080p |
| Aufwand für Claude | mittel, Szenen wie die Skizzen jetzt | mittel, dieselben Szenen | höher, eigene Sprache, braucht Zusatzprogramme |
| Rechenzeit für 10 s | keine | 13 s | 13 s |
| Größe für 5 Minuten | etwa 2 MB (fast nur Ton) | grob 5 bis 15 MB | grob 5 bis 15 MB |
| Bedienen | Pause, Schritt zurück, antippen für Quelle | nur vor und zurück | nur vor und zurück |
| Auch für YouTube | über B ja | ja | ja, am besten bei Mathe |

- **Stimme:** Die eingebaute Vorlesestimme taugt nicht, deutsche Stimmen fehlen in Safari manchmal oder klingen schlecht ([Apple-Forum](https://developer.apple.com/forums/thread/723503)). Besser Piper mit der deutschen Stimme [Thorsten](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/de/de_DE/thorsten): läuft offline, Stimme gemeinfrei (CC0). 28 Sekunden Sprache waren hier in 2 Sekunden fertig, 170 KB groß. Klang nicht angehört, das musst du beurteilen.
- **Mein Vorschlag:** A mit Piper-Ton. Der geplante Claude-Auftrag schreibt pro Thema eine Szenen-Datei und erzeugt den Ton dazu, die App spielt beides ab.
- **Passt zum Zeichentrick-Projekt:** Aus denselben Szenen macht Weg B später ein MP4 für YouTube. Eine Figur und ein Stil werden so nur einmal gebaut. Manim nur dazunehmen, wenn viel Mathe bewegt werden soll.
- **Nächster Schritt, wenn du Ja sagst:** ein Thema von 2 Minuten als Probe, dann entscheiden.

## Was in Version 11 anders ist
**1. Zahlen**
- **Ursache:** Die Anweisung an den Lehrer sagte „Schau dir jedes Zeichen einzeln an“ und „frag bei jedem Zweifel nach“. So wurde aus 11 „zwei Einsen“.
- **Jetzt:** Ziffern nebeneinander sind eine Zahl. Er beschreibt keine Zeichen mehr, sondern spricht über die Zahl oder den Term.
- **Im Zusammenhang:** Zu jeder Aufgabe legt der Lehrer die Lösung ab (du siehst sie nicht). Kommt beim genauen Lesen dasselbe heraus, sagt er „Richtig, 11“ und fragt nicht nach. Das Lese-Modell kennt nur die Aufgabe, nicht die Lösung, sonst würde es sie hineinlesen.
- **Nachfragen** nur, wenn es wirklich zwei Lesarten gibt: „Meinst du 11 oder 1 und 1?“ Ob zwei Einsen eng oder weit auseinander stehen, misst die App an deinen Strichen.
- **Testfälle:** 11, 17, 71, 1/7, 1,7, 2³, dazu falsche Antworten, die falsch bleiben müssen.

**2. Themenliste**
- Weicht deine Liste vom Themenblatt ab, steht das oben auf der Seite: „Deine Themenliste (S. …) hat 14 Themen, hier stehen 7. Aktualisieren?“ „So lassen“ blendet es dauerhaft aus.
- „Themen → Ändern“ hat unten „Neu aus dem Ordner“ (fragt vorher nach) und „Alle löschen“. Ist alles gelöscht, kommt die Auswahl „Aus dem Ordner / Themen selbst nennen“ wieder.
- Ersetzt wird erst beim „Sichern“. „Abbrechen“ lässt die alte Liste stehen.
- **Lernstand:** Gleicher Name behält den Stand. Geübte Themen, die in der neuen Liste fehlen, zeigt die App an, und du kannst sie mit einem Tipp behalten. Sonst bleibt ihr Stand gespeichert und kommt mit dem Namen zurück.

**So habe ich geprüft:** alle Testreihen, dazu lokal dein echter Info-Ordner: Hinweis erscheint, aus 7 werden 14 Themen, 1 Anfrage. Gemini war dabei nachgebaut. Ob das echte Modell Zahlen jetzt richtig ausspricht, zeigt erst deine nächste Stunde.

## Version 11 testen, ohne viel zu verbrauchen
Zusammen **1 Anfrage für die Themen** und **1 Live-Gespräch mit einigen kleinen Lese-Anfragen**.
1. App ganz schließen und neu öffnen, bis unten „Version 11“ steht (manchmal zwei Starts).
2. Info → Arbeit vorbereiten. Oben steht der Hinweis mit 14 und 7. „Aktualisieren“ (**1 Anfrage**), vergleichen, „Sichern“. Danach stehen 14 Themen da, der Hinweis ist weg.
3. „Ändern“ → ganz unten müssen „Neu aus dem Ordner“ und „Alle löschen“ stehen. Mit „Abbrechen“ wieder raus (**0 Anfragen**).
4. Bei einem Thema „Üben“ (**1 Live-Gespräch**). Sag: „Stell mir nacheinander kurze Aufgaben mit den Lösungen 11, 17, 71, 1/7, 1,7 und 2 hoch 3.“ Schreib die Lösungen hin. Er soll „Richtig, 11“ sagen, nie „zwei Einsen“.
5. Schreib einmal absichtlich 17 statt 11. Das muss er als falsch erkennen.
6. Klappt etwas nicht: Einstellungen → Fehlerprotokoll → „Kopieren“ und Claude schicken, dazu ein Bildschirmfoto.

## Was in Version 10 anders ist
**1. Handschrift**
- **Ursache:** Der Lehrer bekam immer das ganze Whiteboard mit Karos als ein Bild. Live gibt jedem Bild nur ein kleines, festes Kontingent (höchstens 280 Tokens), egal wie viele Pixel es hat. Eine Zeile war darin winzig.
- **Jetzt:** Er bekommt groß genau den Ausschnitt, in dem du gerade geschrieben hast, dazu die Zeile darüber. Ohne Karos und Linien, immer dunkle Schrift auf Weiß, dünne Striche etwas kräftiger. Das ganze Whiteboard kommt nur noch ab und zu dazwischen.
- **Genau lesen:** Bei Rechnungen und Formeln lässt er die Schrift zusätzlich von einem eigenen Lese-Modell in höchster Auflösung lesen (Flash-Lite, 1 Anfrage, dasselbe nie zweimal, höchstens 40 pro Stunde).
- **Unsicher:** Dann fragt er „Steht da 4x oder 4 hoch 2?“, statt zu raten.
- **Striche als Text mitschicken geht nicht:** Die iPad-Handschrifterkennung ist für Web-Apps nicht zugänglich, nur für Textfelder. Eine kostenlose Bibliothek, die Formeln aus Strichen zuverlässig liest und im Browser läuft, habe ich nicht eingebaut: Die hier getesteten Leseprogramme sind bei Formeln zu ungenau.

**2. Quelle zeigen**
- Der Lehrer öffnet die passende Seite links neben dem Whiteboard (hochkant und auf dem iPhone oben) und markiert die Stelle gelb. Antippen vergrößert, Pfeile blättern, X schließt.
- Nennt er die falsche Seite, sucht die App die richtige. Findet sie die Stelle nicht, wird nichts markiert, und der Lehrer erfährt das.
- Bei jedem Thema stehen Blatt und Seite zum Antippen.

**3. Themenliste**
- **Ursache:** Gemini durfte die Themen frei zusammenfassen. Außerdem steckte in einem PDF eine kaputte Schrift, die Buchstaben verschluckt, und handschriftliche Seiten mit viel gedrucktem Text galten schon als gelesen.
- **Jetzt:** Die App erkennt ein Themenblatt selbst und fragt „Ist das eure Themenliste?“. Du kannst auch jede Seite von Hand markieren. Dann gelten genau diese Themen: Wortlaut, Reihenfolge und Vollständigkeit prüft die App selbst nach, egal was Gemini antwortet. Gemini ordnet nur noch die Blätter zu.
- Eine Anfrage an das starke Modell. Antwortet Gemini nicht, steht die Liste trotzdem da.
- Beim Prüfen liegt das Original daneben. Themen lassen sich löschen, umbenennen und ergänzen.
- Ist das Themenblatt ein Foto, kann die App den Wortlaut nicht selbst nachprüfen. Dann steht das dabei.

**So habe ich geprüft**
- **Themenliste mit deinen zwei echten PDFs, nur lokal:** Die Themenseite wurde als einzige von 122 Seiten erkannt, alle 14 Themen stehen wörtlich und in der richtigen Reihenfolge da. Auch dann, wenn das nachgebaute Gemini Themen weglässt, umbenennt, vertauscht oder ausfällt.
- **Handschrift:** 158 Beispiele (64 Formeln, 48 Zahlen, 46 Wörter, je die Hälfte absichtlich krakelig, ein Viertel auf dunklem Papier). Die Formeln sind echte Handschrift aus einer offenen Sammlung, Zahlen und Wörter daraus Zeichen für Zeichen zusammengesetzt, einzelne Zeichen nachgezeichnet. Gelesen haben zwei kleine Programme hier, **nicht Gemini**.

| Fehlerquote (weniger ist besser) | altes Bild | neues Bild |
|---|---|---|
| Ganzes Bild in ein festes Raster, wie bei Live: Formeln | 81 % | 32 % |
| Formeln, krakelig | 89 % | 57 % |
| Wörter / krakelig | 100 % / 100 % | 65 % / 81 % |
| Zahlen / krakelig | 100 % / 100 % | 88 % / 98 % |

- Was das heißt: Die neue Art Bild hilft klar. Die Werte selbst sagen nichts über Gemini, denn die kleinen Programme sind für einzelne, eng ausgeschnittene Zeilen gebaut. Schneidet man die Zeile vorher aus und hat genug Pixel, lesen sie altes und neues Bild etwa gleich gut (41 und 39 von 158 fehlerfrei). Bei wenig Auflösung waren es 28 und 38. Der Gewinn kommt also vom Ausschnitt, kaum vom Weglassen der Karos.
- **Nicht prüfbar hier:** das echte Gemini, dein iPad und deine Schrift.

## Was in Version 9 anders ist
**Was schiefging**
- Die App schickte ein PDF komplett an Gemini, statt den Text selbst zu lesen. Beim 18-MB-PDF waren das 24 MB in einer Anfrage. Das klappte nicht, das Blatt blieb leer, und eine Themenliste aus leeren Blättern ergab „zu wenig“.
- Mehrere PDFs auf einmal wurden zu einem einzigen Blatt. Eine unpassende Datei warf den ganzen Import um.
- Nach einem Fehler probierte die App bis zu 4 Modelle mit je 2 Versuchen, zuerst eins mit nur etwa 20 Anfragen am Tag. Nach jedem Neustart ging es von vorn los.
- Große Dateien lagen mehrfach im Arbeitsspeicher. Sehr wahrscheinlich hat iOS die App deshalb geschlossen. Beweisen lässt sich das nachträglich nicht, ab jetzt steht es im Fehlerprotokoll.

**Wie es jetzt läuft**
- **PDFs:** Dein Gerät liest den Text aller Seiten selbst, ohne Gemini. Der ganze Text liegt danach in der Zentrale neben dem PDF.
- **Fotos und Scans:** Gemini liest bis zu 25 Seiten mit einer Anfrage. Von selbst passiert das nur direkt nach dem Hinzufügen und nur, wenn eine Anfrage reicht. Sonst steht im Ordner, wie viele es wären, und du tippst auf „Lesen“. Leere Seiten gehen nicht mit.
- **Themenliste:** eine Anfrage für den ganzen Ordner. Eine Themenliste der Lehrkraft im Ordner hat Vorrang. Ohne lesbaren Text geht keine Anfrage raus, und du siehst den Grund.
- **An jedem Blatt steht:** gelesen, liest gerade Seite x von y, was offen ist, oder der Fehler mit Grund.
- **Wiederholungen:** höchstens eine. Bei Überlastung nach 5 Sekunden Pause, bei vollem Limit gleich mit dem anderen Modell. Danach nur noch, wenn du tippst.
- **Modelle:** Lesen, Vokabeln und Aufnahmen laufen über Flash-Lite (etwa 500 am Tag). Themenliste (seit Version 10), Rechnungen prüfen, Stunden auswerten und Stunden ohne Live nehmen das stärkere Modell (etwa 20 am Tag).
- **Ganzer Ordner:** eigener Knopf. Jedes PDF wird ein Blatt, doppelte werden übersprungen.
- **Einstellungen:** zweiter Zähler „Andere Anfragen heute“ und unter „Hilfe“ das Fehlerprotokoll (letzte 20, mit „Kopieren“). Schlüssel, Inhalte und Dateinamen stehen nicht drin.

**Getestet** mit erzeugten PDFs (60 Seiten Text, 45 Seiten Scan mit über 8 MB, gemischt, kaputt, Ordner mit 16 Dateien) und einmalig lokal mit zwei echten PDFs (43 und 79 Seiten): alles gelesen, 2 Anfragen für Bilder und Themenliste zusammen. Gemini war dabei nachgebaut, Safari und der Speicher eines echten iPads lassen sich hier nicht prüfen.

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

**Seit Version 12** gibt es zwei Live-Modelle mit eigenem Limit. Der Zähler gilt für das gerade benutzte. Für `gemini-3.8-live` veröffentlicht Google keine Tageszahl, die 20 sind dort eine Annahme.

**Was unsicher ist:** Google nennt 20 Anfragen am Tag und 5 pro Minute ([Limits](https://aistudio.google.com/docs/rate-limits)), schreibt aber nicht, was bei Live eine Anfrage ist. Für Verbindungen spricht [ein Bericht im Google-Forum](https://discuss.ai.google.dev/t/184631): 3 bis 5 Anrufe pro Minute, je eine Verbindung, und Google zeigte höchstens 7 Anfragen pro Minute. Das ist ein Hinweis, kein Beweis. Zählt Google jede Antwort, ist das Limit viel früher erreicht, als der Zähler sagt.

**So prüfst du es (2 Minuten):** Führ ein Gespräch mit etwa 10 Antworten. In den Einstellungen steht dann z. B. „1 Verbindung, 10 Antworten“. Vergleich das mit „RPD“ bei `gemini-3.8-live` in [AI Studio](https://aistudio.google.com/rate-limit). Steht dort 1, stimmt der Zähler. Steht dort etwa 10, sag mir Bescheid, dann stelle ich ihn auf Antworten um.

## Was noch fehlt oder ungeprüft ist
- **Version 11 und 12 sind nur gegen ein nachgebautes Gemini getestet.** Ob der Lehrer mit dem echten Modell gut führt, richtig liest und sauber klingt, zeigt erst deine nächste Stunde. Version 9 lief auf dem iPad, auch eine echte Live-Stunde.
- **Von mir nie auf echtem iPad, iPhone oder mit echtem Pencil getestet**, nur in Chromium mit nachgeahmtem Stift. Safari kann sich bei Mikrofon, Ton und Tastatur anders verhalten. Bitte zuerst prüfen: Stiftgefühl, Handballen, ob der Lehrer zu hören ist.
- Sprechen in Vokabeln und Themenliste geht auf manchen iPads nicht in der Home-Bildschirm-App. Dann kommt ein Hinweis und du tippst oder nimmst das Mikrofon der Tastatur.
- Ohne Live liest das iPad die Antworten mit seiner eigenen Stimme vor. Das klingt schlechter.
- Bei der Aufnahme kommt die Mitschrift nur von den Stellen, die mit der Arbeit zu tun haben, nicht vom ganzen Unterricht.

## Fragen an Ruben
1. **Zählt Google Gespräche oder Antworten?** Mach nach dem ersten Gespräch den Vergleich unter „So werden Live-Anfragen gezählt“ und sag mir das Ergebnis.
2. **Dashboard verlinken?** Hausaufgaben und Klausuren dort sollen auf `#hausaufgabe=<id>` und `#klausur=<id>` zeigen. Das ist eine Änderung in `steuerzentrale`, dort durfte ich hier nicht schreiben.
3. **Unterricht aufnehmen:** Heimlich aufnehmen ist in Deutschland verboten. Frag vorher deine Lehrkraft.
4. Geografie ist ausgeblendet, bis du es in den Einstellungen anschaltest. Passt das?
5. **Erklärvideos:** Soll ich ein Probe-Thema nach dem Vorschlag oben bauen?

## Gemini kostenlos: geprüft am 27.12.2026 (offizielle Google-Seiten)
**Ja, die Live API geht in der kostenlosen Stufe.** Modelle `gemini-3.8-live` (seit Version 12 zuerst) und `gemini-live-1` (seit 16.12.2026), Ein- und Ausgabe „Free of charge“.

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
