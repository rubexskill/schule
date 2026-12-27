// Bilder, PDFs und andere Dateien aus dem Ordner: im Gerät gepuffert, hochgeladen von sync.js.
import { lager, geraet } from './speicher.js';
import { frage, zentrale } from './github.js';

const L = lager('dateien');
let baum = new Map();                 // Pfad → sha, Stand vom letzten Abgleich
/** Welche Erklärungen es gibt, merkt sich das Gerät. So sind sie auch offline da. */
const ERKL = p => /^schule-daten\/[a-z]+\/erklaerungen\//.test(p);
export const setzeBaum = b => { baum = b; geraet.setze('erklaerungen', Object.fromEntries([...b].filter(([p]) => ERKL(p)))); };
/** [[Pfad, sha]] aller Dateien in einem Verzeichnis */
export const dateienUnter = pfad => (baum.size ? [...baum] : Object.entries(geraet.hole('erklaerungen', {}) ?? {})).filter(([p]) => p.startsWith(pfad));
const sicher = p => { if (!/^schule-daten\/[a-z]+\/[\w./-]+$/.test(p) || p.includes('..')) throw new Error('Unbekannte Datei'); return p; };

/** Große Dateien immer nacheinander anfassen (lesen, hochladen, Vorschau), sonst geht dem iPad der Speicher aus. */
let schlange = Promise.resolve();
export const nacheinander = f => { const p = schlange.then(f); schlange = p.catch(() => {}); return p; };

/** Welche Dateien noch hochmüssen. Als Liste gemerkt, damit nicht jeder Abgleich alle Dateien in den Speicher lädt. */
const merkeOffen = (pfad, offen) => { const l = geraet.hole('offeneDateien', []).filter(p => p !== pfad); if (offen) l.push(pfad); geraet.setze('offeneDateien', l); };

/** Neue Datei ablegen. Sie ist sofort da und geht beim nächsten Abgleich in die Zentrale. */
export async function legeAb(pfad, blob) {
  await L.setze(sicher(pfad), { puffer: await blob.arrayBuffer(), art: blob.type, offen: true });
  merkeOffen(pfad, true);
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
/** Textdatei, die sich unter demselben Namen ändern kann. Ohne Netz kommt die letzte Fassung aus dem Gerät. → { text, sha } */
export async function holeFrisch(pfad, sha) {
  sicher(pfad);
  const da = await L.hole(pfad).catch(() => null), alsText = p => new TextDecoder().decode(p);
  if (da?.sha === sha) return { text: alsText(da.puffer), sha };
  try {
    const puffer = await frage(`/repos/${zentrale()}/git/blobs/${sha}`, { art: 'application/vnd.github.raw+json', roh: true });
    await L.setze(pfad, { puffer, art: 'text/markdown', sha, offen: false }).catch(() => {});
    return { text: alsText(puffer), sha };
  } catch (e) { if (da) return { text: alsText(da.puffer), sha: da.sha }; throw e; }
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
  merkeOffen(pfad, true);
  L.weg('vorschau:' + pfad).catch(() => {});
  if (adressen.has(pfad)) { URL.revokeObjectURL(adressen.get(pfad)); adressen.delete(pfad); }
}
export async function offeneDateien() {
  if (!geraet.hole('offeneDateien')) {          // einmalig nach dem Update: nachsehen, was noch offen ist
    const l = [];
    for (const p of await L.namen().catch(() => [])) if ((await L.hole(p))?.offen) l.push(p);
    geraet.setze('offeneDateien', [...new Set([...geraet.hole('offeneDateien', []), ...l])]);
  }
  return geraet.hole('offeneDateien', []);
}
export const offeneDatei = async pfad => { const d = await L.hole(pfad); if (!d?.offen) merkeOffen(pfad, false); return d?.offen ? d : null; };
export async function fertigDatei(pfad, d) { await (d.weg ? L.weg(pfad) : L.setze(pfad, { ...d, offen: false })); merkeOffen(pfad, false); }

/** Kleines Bild der ersten Seite. Wird einmal gemacht und dann im Gerät behalten. */
export async function vorschauBild(pfad, mache) {
  const k = 'vorschau:' + sicher(pfad), da = await L.hole(k).catch(() => null);
  if (da) return new Blob([da.puffer], { type: 'image/jpeg' });
  const b = await nacheinander(mache);
  L.setze(k, { puffer: await b.arrayBuffer(), art: 'image/jpeg', offen: false }).catch(() => {});
  return b;
}
