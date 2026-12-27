// Vorbereitung auf eine Arbeit: Themen mit Stand. Den Stand setzt der Lehrer nach einer Stunde, nie der Schüler selbst.
// Liegt in schule-daten/<fach>/index.json unter `vorbereitungen`: { id (= Klausur oder eigene), titel, art, themen: [{ id, titel, stand, geuebt }] }
import { finde, speichere, ordnerPfad } from './speicher.js';
import { klausur, klausurThemen, lernstand, setzeLernstand } from './lernen.js';
import { neueId, klemme } from './hilfe.js';

const norm = t => String(t).toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim();
export const vorbereitung = (fach, id) => (id ? finde(ordnerPfad(fach), 'vorbereitungen', id) : undefined);
/** Themenliste setzen. Was es schon gab, behält seinen Stand. */
export function setzeThemen(fach, id, titel, mehr = {}) {
  const alt = vorbereitung(fach, id), da = new Map((mehr.themen ?? alt?.themen ?? []).map(t => [norm(t.titel), t])), gesehen = new Set();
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
/** Themen mit Stand. Gibt es eine Klausur, gelten ihre Themen aus dem Dashboard, der Stand kommt von hier dazu. */
export function themenMitStand(fach, id) {
  const v = vorbereitung(fach, id)?.themen ?? [], l = klausurThemen(klausur(id));
  return l.length ? l.map(titel => ({ stand: null, ...v.find(t => norm(t.titel) === norm(titel)), titel })) : klausur(id) ? [] : v;
}
/** Was hilft bei diesem Thema als Nächstes? */
export const naechster = t => (t.stand == null || t.stand < 40 ? 'erklaeren' : t.stand < 75 ? 'ueben' : 'quiz');
export const SCHRITT = { erklaeren: 'Erklären', ueben: 'Üben', quiz: 'Abfragen' };
/** Aus Themen und Stand Aufgaben für den Lern-Pool. Uhrzeiten verteilt das Dashboard. */
export function lernplan(themen, { test = false } = {}) {
  const m = test ? .5 : 1, r = n => Math.max(10, Math.round(n * m / 5) * 5), aus = [], offen = [...themen].sort((a, b) => (a.stand ?? -1) - (b.stand ?? -1));
  for (const t of offen) {
    if (t.stand == null || t.stand < 40) aus.push({ titel: `${t.titel}: verstehen`, minuten: r(30), thema: t.titel });
    if (t.stand == null || t.stand < 75) aus.push({ titel: `${t.titel}: Aufgaben üben`, minuten: r(40), thema: t.titel });
  }
  if (themen.length) aus.push({ titel: 'Wiederholung: alles abfragen', minuten: r(30), wiederholung: true });
  return aus;
}
/** Bewertung einer Stunde eintragen. Der Lernstand der Klausur ist der Schnitt; noch nicht geübte Themen zählen mit dem bisherigen Stand. */
export function werteEin(fach, id, bewertung) {
  const k = klausur(id);
  let v = vorbereitung(fach, id);
  if (k) v = setzeThemen(fach, id, klausurThemen(k).length ? klausurThemen(k) : v?.themen.length ? v.themen.map(t => t.titel) : bewertung.map(b => b.titel));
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
