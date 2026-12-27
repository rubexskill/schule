// Bilder aus Dateien: verkleinern, drehen, PDF-Seiten rendern, Bild für das Whiteboard laden.
import { holeDatei } from './dateien.js';

/** Datei aus dem Ordner als fertig entpacktes Bild. „pfad.pdf#2“ = Seite 2 eines PDFs. */
const fertig = new Map();
export function bildVon(pfad) {
  if (!fertig.has(pfad)) {
    fertig.set(pfad, (async () => {
      const [datei, seite] = pfad.split('#'), b = await holeDatei(datei);
      return datei.endsWith('.pdf') ? pdfSeite(b, Number(seite) || 1, 1800) : createImageBitmap(b);
    })().catch(e => { fertig.delete(pfad); throw e; }));
    if (fertig.size > 12) fertig.delete(fertig.keys().next().value);
  }
  return fertig.get(pfad);
}

let pdfP;
export const pdfjs = () => pdfP ??= import('../vendor/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href; return m; }).catch(e => { pdfP = null; throw e; });
export async function pdfSeite(blob, nr, breite) {
  const { getDocument } = await pdfjs(), d = await getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false, wasmUrl: new URL('../vendor/wasm/', import.meta.url).href }).promise;
  try {
    const s = await d.getPage(nr), v0 = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: breite / v0.width });
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(v.width), height: Math.round(v.height) });
    await s.render({ canvasContext: c.getContext('2d'), viewport: v, background: '#fff' }).promise;
    return c;
  } finally { d.loadingTask?.destroy?.(); }
}
export async function pdfAnzahl(blob) {
  const { getDocument } = await pdfjs(), d = await getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false, wasmUrl: new URL('../vendor/wasm/', import.meta.url).href }).promise;
  const n = d.numPages;
  d.loadingTask?.destroy?.();
  return n;
}

/** Foto verkleinern (lange Kante, Standard 1600 px) und als JPEG liefern. Drehung aus der Kamera wird übernommen. */
export async function verkleinere(datei, kante = 1600, guete = .82) {
  let b;
  try { b = await createImageBitmap(datei, { imageOrientation: 'from-image' }); }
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
