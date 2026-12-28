# Geschmack und Regeln

Jeder Agent liest diese Datei zuerst, danach `FORTSCHRITT.md`. Vorbild für alles ist das Dashboard (`rubexskill/steuerzentrale`, dort `GESCHMACK.md`).

## Design
- Dunkles iOS-Design wie im Dashboard: Hintergrund fast schwarz, Kacheln mit feinem hellem Rand, Schrift **Inter**, Zahlen mit `tabular-nums`. Jedes Fach hat seine eigene Farbe (`js/faecher.js`).
- Rund, aufgeräumt, Apple-Stil, viel Luft, wenig Text. Kurze weiche Animationen, kein Flackern, kein Springen, kein Ruckeln.
- Tippflächen mindestens 44 px. Nichts verschiebt sich seitlich, nichts zoomt aus Versehen, keine Wörter mitten im Wort trennen.
- Links ohne Unterstrich, nur ein grauer Pfeil `›`. Leere Bereiche: kurze fette Zeile, darunter ein Satz, was man tun kann.
- **Keine Themen-Ampel** und keine Selbsteinschätzung: Den Stand bestimmt der Lehrer.

## Whiteboard und Lehrer
- Das Whiteboard ist die Hauptsache und füllt den ganzen Bildschirm. Darüber schweben nur kleine, einklappbare Leisten, und zwar **unten**.
- **Kein Chat-Fenster, kein Gesprächsverlauf.** Der Lehrer spricht und schreibt ins Whiteboard, auf eigener Ebene und in eigener Farbe.
- Nur der Stift zeichnet, Finger schieben und zoomen. Auf dem iPhone zeichnet der Finger, zwei Finger schieben.
- Der Lehrer erklärt, statt vorzusagen. Er sagt dazu, was aus dem Ordner kommt und was Allgemeinwissen ist.

## Geräte
- Hauptgerät iPad mit Apple Pencil, quer und hoch (1180 × 820, 1366 × 1024). iPhone 15 Pro (393 × 852) muss ordentlich gehen.
- Höhe und Ränder nur über `--hoehe`, `--oben`, `--unten` (`js/hoehe.js`), nie direkt `100vh` oder `env(…)`.
- **iOS 26 legt oben einen Schleier** über Apps vom Home-Bildschirm. Dort steht nie etwas Wichtiges (`--luft`).

## Bewegung und Tastatur
- Nur `transform` und `opacity` bewegen. Kein `backdrop-filter` auf oder hinter etwas, das sich bewegt: Das war die Hauptursache fürs Ruckeln.
- Tastatur: `js/blatt.js` setzt `--tasten` und die Klasse `tippt` nur am offenen Fenster, nie an `html`. Eine Bewegung, kein zweiter Schritt.
- Ein Eingabefeld, in dem gerade getippt wird, nie neu bauen. Listen beim Suchen aus- und einblenden statt neu zeichnen.
- Schwebendes geht beim Drehen zu und bleibt in den `env(safe-area-inset-*)`.
- Prüfen mit `GERAETE` und `tastatur()` aus `tests/hilfen.mjs`, Bilder mit `BILDER=ordner node --test tests/politur.test.mjs`.

## Arbeiten
- Immer zuerst `git pull`. Nie zwei Agenten gleichzeitig am selben Repo.
- Bei jeder Änderung die Version in `js/version.js` **und** `sw.js` hochzählen, neue Dateien in `sw.js` eintragen. `tests/einheit.test.mjs` prüft das.
- Selbst gründlich testen, Ursache messen statt raten. Ehrlich sagen, was nur nachgestellt getestet ist.
- Pakete nur, wenn seriös und nötig. Alles in `LIZENZEN.md` und `FORTSCHRITT.md` eintragen.
- Mit Ruben: Deutsch, kurz, direkt. Anleitungen Schritt für Schritt.

## Erlaubnis und Warten
- Mikrofon immer direkt im Antippen anfragen (`bitteUm` in `js/mikro.js`), nie nach einem `await`. Sonst fragt iOS nach einem Nein nicht wieder.
- Jedes Warten hat ein Zeitlimit und einen Ausweg mit verständlicher Meldung.
- Doppelt getippt ist einmal gemeint.

## Sicherheit
- Dieses Repo ist **öffentlich**: keine Schulsachen, Noten, Termine, Schlüssel, auch nicht als Beispiel oder Bild. Tests benutzen nur `tests/platzhalter.mjs`.
- Schulsachen liegen nur im Gerät und privat in `zentrale/schule-daten/`. Schlüssel nur im `localStorage` des Geräts.
- **An Gemini gehen nur** Ordner-Inhalte, Whiteboard, Stimme, Fach, Themen und Datum der Arbeit. Nie Notizen, Noten, Lernstand, Tagesplan, Name oder Gesundheitswerte. Alles, was hinausgeht, baut `js/auftrag.js` (Gespräch) bzw. läuft durch `js/gemini.js`.
- Aus `dashboard-daten/` werden nur `schule.json`, `lernpool.json` und `plan.json` geladen (`js/sync.js`).
- Texte aus Dateien und von der KI immer über `html` aus `js/hilfe.js` einsetzen (maskiert automatisch).
- Nur die kostenlose Gemini-Stufe. Nichts einbauen, was ein Bezahlkonto braucht.

## Lehrer
- Zwei Wege, dieselben Werkzeuge: `js/live.js` (Gespräch) und der Ersatz in `js/stunde.js` (Aufnahme → Antwort → Gerät liest vor). Fällt Live aus, geht die Stunde von selbst im Ersatz weiter.
- Alles, was er anschreibt, sucht sich in `js/schrift.js` freien Platz, unter dem letzten Eintrag. Er überschreibt nie Rubens Handschrift. Kreise rücken sich auf die getroffenen Striche zurecht.
- Seine Schrift ist Inter, gesetzt von `js/satz.js`: Karten, ausgerichtete Rechnungen, Tabellen, Programme. Patrick Hand nur noch für Whiteboards von vor Version 12.
- **Der Lehrer führt.** Wann er sich von selbst meldet, entscheidet nur `js/takt.js`.
- Leisten, die schon da sind, werden geändert und nicht neu gebaut, sonst zucken sie.
- Erklärungen schreibt Claude vorab in die Zentrale, die App zeigt sie nur an. Was in der App lange dauert, gehört dorthin.
- Graphen rechnet `js/graph.js` mit eigenem Leser aus. Nie `eval`, KaTeX immer mit `trust: false`.
- Die Mitschrift liegt nur im Gerät (`sitzungen`), bis die Stunde ausgewertet ist, dann ist sie weg. Sie kommt nie in die Zentrale.
- Lernstand ändert sich erst, wenn Ruben „Übernehmen“ tippt.
