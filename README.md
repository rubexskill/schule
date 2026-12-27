# Schule

Pro Fach ein KI-Lehrer mit Whiteboard, eigenem Ordner und Live-Gespräch. Web-App fürs iPad mit Apple Pencil, HTML/CSS/JS ohne Build-Schritt.

- Regeln und Stil: [`GESCHMACK.md`](GESCHMACK.md) · Stand und Einrichten: [`FORTSCHRITT.md`](FORTSCHRITT.md) · Fremdes: [`LIZENZEN.md`](LIZENZEN.md)
- Hier liegt nur die App. Schulsachen und Schlüssel sind nie in diesem Repo.

Testen (braucht Playwright mit Chromium), am besten höchstens drei Dateien gleichzeitig:
```
for t in tests/*.test.mjs; do node --test $t; done
```
