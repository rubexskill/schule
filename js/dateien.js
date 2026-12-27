// Bilder, PDFs und andere Dateien aus dem Ordner: im Gerät gepuffert, hochgeladen von sync.js.
import { lager } from './speicher.js';
import { frage, zentrale } from './github.js';

const L = lager('dateien');
let baum = new Map();                 // Pfad → sha, Stand vom letzten Abgleich
export const setzeBaum = b => { baum = b; };
const sicher = p => { if (!/^schule-daten\/[a-z]+\/[\w./-]+$/.test(p) || p.includes('..')) throw new Error('Unbekannte Datei'); return p; };

/** Neue Datei ablegen. Sie ist sofort da und geht beim nächsten Abgleich in die Zentrale. */
export async function legeAb(pfad, blob) {
  await L.setze(sicher(pfad), { puffer: await blob.arrayBuffer(), art: blob.type, offen: true });
}
const laufend = new Map();
/** Datei als Blob: aus dem Gerät, sonst aus der Zentrale. */
export async function holeDatei(pfad) {
  sicher(pfad);
  const da = await L.hole(pfad).catch(() => null);
  if (da) return new Blob([da.puffer], { type: da.art });
  if (!laufend.has(pfad)) laufend.set(pfad, (async () => {
    const sha = baum.get(pfad);
    if (!sha) throw new Error('Datei noch nicht da. Kurz warten, bis alles abgeglichen ist.');
    const puffer = await frage(`/repos/${zentrale()}/git/blobs/${sha}`, { art: 'application/vnd.github.raw+json', roh: true });
    const art = ARTEN[pfad.split('.').pop()] ?? 'application/octet-stream';
    await L.setze(pfad, { puffer, art, offen: false }).catch(() => {});
    return new Blob([puffer], { type: art });
  })().finally(() => laufend.delete(pfad)));
  return laufend.get(pfad);
}
export const ARTEN = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', txt: 'text/plain' };

const adressen = new Map();
/** Adresse für <img>. Bleibt für die Sitzung gültig. */
export async function bildAdresse(pfad) {
  if (!adressen.has(pfad)) adressen.set(pfad, URL.createObjectURL(await holeDatei(pfad)));
  return adressen.get(pfad);
}

/** Merken, dass die Datei auch in der Zentrale weg soll. */
export async function loescheDatei(pfad) {
  await L.setze(sicher(pfad), { weg: true, offen: true, puffer: new ArrayBuffer(0), art: '' });
  if (adressen.has(pfad)) { URL.revokeObjectURL(adressen.get(pfad)); adressen.delete(pfad); }
}
export async function offeneDateien() {
  const aus = [];
  for (const p of await L.namen().catch(() => [])) { const d = await L.hole(p); if (d?.offen) aus.push([p, d]); }
  return aus;
}
export const fertigDatei = (pfad, d) => (d.weg ? L.weg(pfad) : L.setze(pfad, { ...d, offen: false }));
