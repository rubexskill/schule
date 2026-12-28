# Lizenzen

Alles Fremde in dieser App. Es wird nichts zur Laufzeit von fremden Servern nachgeladen.

## Inter (Schrift, `fonts/inter.woff2`)
SIL Open Font License 1.1, Volltext in `fonts/LICENSE-Inter.txt`. Quelle: npm `@fontsource-variable/inter` 6.0.0 (aus dem Dashboard übernommen).

## PDF.js (`vendor/pdf*.mjs`, `vendor/wasm/`)
Apache 2.0, Volltext in `vendor/LICENSE-pdfjs.txt`, eingebaute Bild-Entpacker in `vendor/wasm/LICENSES.txt`. Von Mozilla, npm `pdfjs-dist` 6.5.438, unverändert (legacy-Fassung). Liest den Text aus PDFs, zeigt sie an und macht sie zu Whiteboard-Seiten. Wird erst beim ersten PDF geladen.

## KaTeX (`vendor/katex/`)
MIT, Volltext in `vendor/katex/LICENSE.txt`. npm `katex` 0.19.4. In der CSS-Datei sind nur die Verweise auf alte Schriftformate entfernt. Setzt Formeln, die der Lehrer anschreibt.

## Patrick Hand (Schrift, `fonts/patrick-hand.woff2`)
SIL Open Font License 1.1, Volltext in `fonts/LICENSE-PatrickHand.txt`. npm `@fontsource/patrick-hand` 6.0.1, lateinische Zeichen. Nur noch für Whiteboards, die vor Version 12 geschrieben wurden.
