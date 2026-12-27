// Vorbereitung auf eine Arbeit: Themen mit Stand. Den Stand setzt der Lehrer nach einer Stunde, nie der Schüler selbst.
// Liegt in schule-daten/<fach>/index.json unter `vorbereitungen`: { id (= Klausur oder eigene), titel, art, themen: [{ id, titel, stand, geuebt }] }
import { finde, speichere, ordnerPfad } from './speicher.js';
import { klausur, klausurThemen, lernstand, setzeLernstand } from './lernen.js';
import { neueId, klemme } from './hilfe.js';

const norm = t => String(t).toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim();
export const vorbereitung = (fach, id) => (id ? finde(ordnerPfad(fach), 'vorbereitungen', id) : undefined);
/** Themenliste setzen. Was es schon gab, behält seinen Stand. */
export function setzeThemen(fach, id, titel, mehr = {}) {
  const alt = vorbereitung(fach, id), da = new Map((alt?.themen ?? []).map(t => [norm(t.titel), t])), gesehen = new Set();
  const themen = titel.map(t => String(t).trim()).filter(t => t && !gesehen.has(norm(t)) && gesehen.add(norm(t))).map(t => ({ id: neueId(), stand: null, ...da.get(norm(t)), titel: t }));
  return speichere(ordnerPfad(fach), 'vorbereitungen', { ...alt, ...mehr, id: id || neueId(), themen });
}
/** Welches Thema der Liste ist gemeint? Erst gleich, dann enthalten, dann die meisten gemeinsamen Wörter. */
export function passendesThema(themen, titel) {
  const n = norm(titel), w = new Set(n.split(' ').filter(x => x.length > 3));
  const gleich = themen.find(t => norm(t.titel) === n) ?? themen.find(t => n && (norm(t.titel).includes(n) || n.includes(norm(t.titel))));
  if (gleich) return gleich;
  const [t, p] = themen.map(t => [t, norm(t.titel).split(' ').filter(x => w.has(x)).length]).sort((a, b) => b[1] - a[1])[0] ?? [];
  return p ? t : undefined;
}
/** Bewertung einer Stunde eintragen. Der Lernstand der Klausur ist der Schnitt; noch nicht geübte Themen zählen mit dem bisherigen Stand. */
export function werteEin(fach, id, bewertung) {
  const k = klausur(id);
  let v = vorbereitung(fach, id);
  if (!v && k) v = setzeThemen(fach, id, klausurThemen(k).length ? klausurThemen(k) : bewertung.map(b => b.titel));
  if (!v) return null;
  const heute = new Date().toISOString(), themen = v.themen.map(t => ({ ...t })), getroffen = new Set();
  for (const b of bewertung) {
    const t = passendesThema(themen, b.titel), stand = klemme(Math.round(Number(b.stand) || 0), 0, 100);
    if (!t || getroffen.has(t.id)) continue;
    getroffen.add(t.id);
    // Eine Stunde allein wirft das Bild nicht um: Der neue Eindruck zählt zu zwei Dritteln.
    t.stand = t.stand == null ? stand : Math.round(t.stand / 3 + stand * 2 / 3);
    t.geuebt = heute;
  }
  if (!getroffen.size) return null;
  speichere(ordnerPfad(fach), 'vorbereitungen', { ...v, themen });
  if (!k) return null;
  const vorher = lernstand(k);
  setzeLernstand(id, themen.reduce((n, t) => n + (t.stand ?? vorher), 0) / themen.length);
  return [vorher, lernstand(klausur(id))];
}
