// Bilder aus Dateien: verkleinern, drehen, PDF-Seiten rendern, Bild für das Whiteboard laden.
import { holeDatei } from './dateien.js';
import { zeilenMitLage } from './pdftext.js';

/** Datei aus dem Ordner als fertig entpacktes Bild. „pfad.pdf#2“ = Seite 2 eines PDFs. */
const fertig = new Map();
export function bildVon(pfad) {
  if (!fertig.has(pfad)) {
    fertig.set(pfad, (async () => {
      const [datei, seite] = pfad.split('#');
      return datei.endsWith('.pdf') ? pdfSeite(datei, Number(seite) || 1, 1800) : createImageBitmap(await holeDatei(datei));
    })().catch(e => { fertig.delete(pfad); throw e; }));
    if (fertig.size > 4) fertig.delete(fertig.keys().next().value);
  }
  return fertig.get(pfad);
}

let pdfP;
export const pdfjs = () => pdfP ??= import('../vendor/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href; return m; }).catch(e => { pdfP = null; throw e; });
/** Ein PDF bleibt nach dem Öffnen kurz offen: Große PDFs für jede Seite neu zu öffnen, kostet auf dem iPad zu viel Speicher. Es ist immer nur eins offen. */
let offenes = null;
const schliesse = o => { if (offenes === o) offenes = null; clearTimeout(o.uhr); o.p.then(d => d.loadingTask?.destroy?.(), () => {}); };
export async function mitPdf(pfad, f) {
  if (offenes?.pfad !== pfad) {
    if (offenes && !offenes.nutzer) schliesse(offenes);
    const o = offenes = { pfad, nutzer: 0, uhr: 0, p: (async () => {
      const { getDocument } = await pdfjs(), data = await (await holeDatei(pfad)).arrayBuffer();
      if (!data.byteLength) throw new Error('Die Datei ist leer.');
      try { return await getDocument({ data, isEvalSupported: false, wasmUrl: new URL('../vendor/wasm/', import.meta.url).href }).promise; }
      catch (e) { throw new Error(e.name === 'PasswordException' ? 'Das PDF ist mit einem Passwort geschützt.' : 'Das PDF ist beschädigt und lässt sich nicht öffnen.'); }
    })() };
    o.p.catch(() => { if (offenes === o) offenes = null; });
  }
  const o = offenes;
  o.nutzer++; clearTimeout(o.uhr);
  try { return await f(await o.p); }
  finally { if (!--o.nutzer) { if (offenes === o) o.uhr = setTimeout(() => schliesse(o), 12e3); else schliesse(o); } }
}
export const pdfAnzahl = pfad => mitPdf(pfad, d => d.numPages);
export const pdfSeite = (pfad, nr, breite) => mitPdf(pfad, async d => {
  const s = await d.getPage(nr);
  try {
    const v0 = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: Math.min(breite / v0.width, 2.2 * breite / v0.height) });
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(v.width), height: Math.round(v.height) });
    await s.render({ canvasContext: c.getContext('2d'), viewport: v, background: '#fff' }).promise;
    return c;
  } finally { s.cleanup(); }
});
/** Was in einem PDF auf der Seite steht: stuecke = [Text, Schrift, Zeilenende], hand = viel frei Gezeichnetes (Handschrift aus Notiz-Apps), bild = Fotos darin */
export const pdfInhalt = (pfad, nr) => mitPdf(pfad, async d => {
  const s = await d.getPage(nr);
  try {
    const stuecke = (await s.getTextContent()).items.filter(x => x.str != null).map(x => [x.str, x.fontName, !!x.hasEOL]);
    let hand = 0, bild = 0;
    try {
      const { OPS } = await pdfjs(), l = await s.getOperatorList();
      l.fnArray.forEach((f, i) => {
        if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageMaskXObject) bild++;
        // Ein Rechteck oder eine Tabellenlinie hat 13 Werte, ein Handschriftstrich oft Hunderte
        if (f === OPS.constructPath) hand += Math.max(0, (l.argsArray[i]?.[1]?.[0]?.length ?? 0) - 13);
      });
    } catch { /* dann eben nur der Text */ }
    return { stuecke, hand: hand > 2500, bild: bild > 0 };
  } finally { s.cleanup(); }
});
/** Zeilen einer Seite mit ihrer Lage (0–1), zum Markieren einer Stelle */
export const pdfZeilen = (pfad, nr) => mitPdf(pfad, async d => {
  const s = await d.getPage(nr);
  try {
    const v = s.getViewport({ scale: 1 }), [a, b, c, e, f, g] = v.transform;
    return zeilenMitLage((await s.getTextContent()).items.filter(x => x.str != null).map(x => { const [X, Y] = [x.transform[4], x.transform[5]]; return { str: x.str, x: a * X + c * Y + f, y: b * X + e * Y + g, w: x.width, h: x.height || Math.hypot(x.transform[2], x.transform[3]) || 10, ende: x.hasEOL }; }), v.width, v.height);
  } finally { s.cleanup(); }
});
/** Steht auf dem Bild überhaupt etwas? (Leere Rückseiten nicht an Gemini schicken) */
export function istLeer(c) {
  const k = Object.assign(document.createElement('canvas'), { width: 48, height: 64 }), g = k.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, 48, 64);
  const d = g.getImageData(3, 3, 42, 58).data;
  let min = 255, max = 0;
  for (let i = 0; i < d.length; i += 4) { const h = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10; min = Math.min(min, h); max = Math.max(max, h); }
  return max - min < 6;
}

/** Foto verkleinern (lange Kante, Standard 1600 px) und als JPEG liefern. Drehung aus der Kamera wird übernommen. */
export async function verkleinere(datei, kante = 1600, guete = .82) {
  let b;
  // Manche Dateien aus iCloud liefern nie etwas: nach 20 Sekunden aufgeben statt ewig drehen
  try { b = await Promise.race([createImageBitmap(datei, { imageOrientation: 'from-image' }), new Promise((_, nein) => setTimeout(nein, 20e3))]); }
  catch { throw new Error('Dieses Bild lässt sich nicht öffnen.'); }
  const k = Math.min(1, kante / Math.max(b.width, b.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * k), height: Math.round(b.height * k) }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, c.width, c.height);
  b.close?.();
  const aus = await alsJpeg(c, guete);
  c.width = 0;
  return aus;
}
export const alsJpeg = (c, guete = .82) => new Promise((ok, nein) => c.toBlob(b => (b ? ok(b) : nein(new Error('Das Bild ließ sich nicht umwandeln.'))), 'image/jpeg', guete));
