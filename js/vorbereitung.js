// Vorbereitung auf eine Arbeit: Themen mit Stand. Den Stand setzt der Lehrer nach einer Stunde, nie der Schüler selbst.
// Liegt in schule-daten/<fach>/index.json unter `vorbereitungen`: { id (= Klausur oder eigene), titel, art, themen: [{ id, titel, stand, geuebt, bereich, umfasst, quellen: [{ id, seite, stelle }] }],
// frueher: [Themen, die nicht mehr in der Liste stehen, aber schon einen Stand hatten], blattStand: welches Themenblatt übernommen oder abgelehnt ist }
import { finde, speichere, ordnerPfad } from './speicher.js';
import { klausur, klausurThemen, lernstand, setzeLernstand } from './lernen.js';
import { neueId, klemme } from './hilfe.js';
import { stunden, merkeStunde, stundeGeloescht } from './verlauf.js';

export const norm = t => String(t).toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim();
export const vorbereitung = (fach, id) => (id ? finde(ordnerPfad(fach), 'vorbereitungen', id) : undefined);
/** Themen mit Stand, die einmal in der Liste waren */
const frueher = v => (Array.isArray(v?.frueher) ? v.frueher : []);
/**
 * Themenliste setzen (Titel oder { titel, id, bereich, umfasst, quellen }). Was es schon gab, behält seinen Stand, auch umbenannt.
 * Fällt ein geübtes Thema weg, bleibt es unter `frueher` liegen: Kommt der Name wieder, ist der Stand wieder da.
 */
export function setzeThemen(fach, id, liste, mehr = {}) {
  const alt = vorbereitung(fach, id), da = [...(mehr.themen ?? []), ...(alt?.themen ?? []), ...frueher(alt)], gesehen = new Set();
  const themen = eindeutig(liste.map(t => (typeof t === 'string' ? { titel: t } : t)).map(t => ({ ...t, titel: String(t.titel ?? '').trim() })).filter(t => t.titel)).filter(t => !gesehen.has(norm(t.titel)) && gesehen.add(norm(t.titel)))
    .map(t => { const v = da.find(x => t.id && x.id === t.id) ?? da.find(x => norm(x.titel) === norm(t.titel)); return sauber({ id: neueId(), stand: null, ...v, ...t }); });
  const ids = new Set(themen.map(t => t.id)), namen = new Set(themen.map(t => norm(t.titel))), ruht = da.filter(t => t.stand != null && !ids.has(t.id) && !namen.has(norm(t.titel)) && namen.add(norm(t.titel))).slice(0, 60);
  return speichere(ordnerPfad(fach), 'vorbereitungen', { ...alt, ...mehr, id: id || neueId(), themen, frueher: ruht.length ? ruht : undefined });
}
const sauber = t => { for (const k of ['bereich', 'umfasst']) if (!t[k]) delete t[k]; if (!t.quellen?.length) delete t.quellen; return t; };
/** Zwei Themen mit demselben Namen in verschiedenen Bereichen („Grundbegriffe“) bekommen den Bereich dazu, sonst ginge eins verloren. */
export function eindeutig(themen) {
  const z = new Map();
  for (const t of themen) z.set(norm(t.titel), (z.get(norm(t.titel)) ?? 0) + 1);
  return themen.map(t => (z.get(norm(t.titel)) > 1 && t.bereich ? { ...t, titel: `${t.titel} (${t.bereich})` } : t));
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
  const V = vorbereitung(fach, id), v = V?.themen ?? [], l = klausurThemen(klausur(id));
  return l.length ? l.map(titel => ({ stand: null, ...[...v, ...frueher(V)].find(t => norm(t.titel) === norm(titel)), titel })) : klausur(id) ? [] : v;
}
/** Geübte Themen, die in dieser neuen Liste nicht mehr vorkämen */
export const ohnePlatz = (alt, neu) => { const n = new Set(neu.map(t => norm(t.titel ?? t))); return alt.filter(t => t.stand != null && !n.has(norm(t.titel))); };
/** Was hilft bei diesem Thema als Nächstes? */
export const naechster = t => ((t.stand == null && !t.gelesen) || t.stand < 40 && t.stand != null ? 'erklaeren' : t.stand < 75 ? 'ueben' : 'quiz');
export const SCHRITT = { erklaeren: 'Erklären', ueben: 'Üben', quiz: 'Abfragen' };
/** Die Erklärung ist bis zum Ende gelesen. Das ist kein Lernstand, nur der nächste Schritt ändert sich. */
export function merkeGelesen(fach, id, titel) {
  const v = vorbereitung(fach, id), t = v?.themen.find(t => norm(t.titel) === norm(titel));
  if (t && !t.gelesen) speichere(ordnerPfad(fach), 'vorbereitungen', { ...v, themen: v.themen.map(x => (x === t ? { ...t, gelesen: new Date().toISOString() } : x)) });
}
/** Aus Themen und Stand Aufgaben für den Lern-Pool. Uhrzeiten verteilt das Dashboard. */
export function lernplan(themen, { test = false, proben = [] } = {}) {
  const m = test ? .5 : 1, r = n => Math.max(10, Math.round(n * m / 5) * 5), aus = [], offen = [...themen].sort((a, b) => (a.stand ?? -1) - (b.stand ?? -1));
  for (const t of offen) {
    if (t.stand == null || t.stand < 40) aus.push({ titel: `${t.titel}: verstehen`, minuten: r(30), thema: t.titel });
    if (t.stand == null || t.stand < 75) aus.push({ titel: `${t.titel}: Aufgaben üben`, minuten: r(40), thema: t.titel });
  }
  if (themen.length) aus.push({ titel: 'Wiederholung: alles abfragen', minuten: r(30), wiederholung: true });
  // Ganz zum Schluss die Probeklausuren, angepasst an den aktuellen Stoff
  for (const p of proben) aus.push({ titel: `Probeklausur schreiben: ${p.titel}`, minuten: p.minuten, wiederholung: true });
  return aus;
}
/** Bewertung einer Stunde eintragen. Der Lernstand der Klausur ist der Schnitt; noch nicht geübte Themen zählen mit dem bisherigen Stand. */
export function werteEin(fach, id, bewertung, stunde) {
  if (stunde && stundeGeloescht(fach, stunde)) return null;
  const k = klausur(id);
  let v = vorbereitung(fach, id);
  if (k) v = setzeThemen(fach, id, klausurThemen(k).length ? klausurThemen(k) : v?.themen.length ? v.themen.map(t => t.titel) : bewertung.map(b => b.titel));
  if (!v) return null;
  const heute = new Date().toISOString(), themen = v.themen.map(t => ({ ...t })), getroffen = new Set(), gezaehlt = [];
  for (const b of bewertung) {
    const t = passendesThema(themen, b.titel), stand = klemme(Math.round(Number(b.stand) || 0), 0, 100);
    if (!t || getroffen.has(t.id)) continue;
    getroffen.add(t.id);
    gezaehlt.push({ id: t.id, stand });
    // Stand vor der ersten protokollierten Stunde: von hier aus wird nach dem Löschen neu gerechnet
    if (stunde && !('basis' in t)) Object.assign(t, { basis: t.stand ?? null, basisGeuebt: t.geuebt });
    // Eine Stunde allein wirft das Bild nicht um: Der neue Eindruck zählt zu zwei Dritteln.
    t.stand = t.stand == null ? stand : Math.round(t.stand / 3 + stand * 2 / 3);
    t.geuebt = heute;
  }
  if (!getroffen.size) return null;
  const vorher = k && lernstand(k);
  speichere(ordnerPfad(fach), 'vorbereitungen', { ...v, themen, ...(stunde && k && { basisLern: v.basisLern ?? vorher }) });
  if (stunde) merkeStunde(fach, { ...stunde, klausur: id, bewertung: gezaehlt });
  if (!k) return null;
  setzeLernstand(id, schnitt(themen, vorher));
  return [vorher, lernstand(klausur(id))];
}

const schnitt = (themen, sonst) => themen.reduce((n, t) => n + (t.stand ?? sonst), 0) / themen.length;
const nachZeit = (a, b) => (a.zeit ?? '').localeCompare(b.zeit ?? '');
/** Nach dem Löschen: Stand und Lernstand nur aus den übrigen Stunden neu rechnen. */
export function rechneNeu(fach, id) {
  const v = vorbereitung(fach, id);
  if (!v) return;
  const R = stunden(fach).filter(r => r.klausur === id && r.bewertung?.length).sort(nachZeit);
  const einer = t => {
    if (!('basis' in t)) return t;
    let stand = t.basis, geuebt = t.basisGeuebt;
    for (const r of R) { const b = r.bewertung.find(b => b.id === t.id); if (b) { stand = stand == null ? b.stand : Math.round(stand / 3 + b.stand * 2 / 3); geuebt = r.zeit; } }
    return { ...t, stand, geuebt };
  };
  const themen = v.themen.map(einer);
  speichere(ordnerPfad(fach), 'vorbereitungen', { ...v, themen, frueher: v.frueher?.map(einer), ...(!R.length && { basisLern: undefined }) });
  if (klausur(id) && v.basisLern != null) setzeLernstand(id, R.length ? schnitt(themen, v.basisLern) : v.basisLern);
}
/** „Stand zurücksetzen“: auch für Stunden von früher, über die nichts protokolliert ist. → rückgängig() */
export function vergissStand(fach, id, titel) {
  const v = vorbereitung(fach, id), t = v?.themen.find(t => norm(t.titel) === norm(titel));
  if (!t) return null;
  const k = klausur(id), alt = structuredClone(v), lern = k && lernstand(k), R = stunden(fach).filter(r => r.klausur === id && r.bewertung?.some(b => b.id === t.id)), altR = structuredClone(R);
  const themen = v.themen.map(x => { if (x !== t) return x; const { basis, basisGeuebt, geuebt, ...rest } = x; return { ...rest, stand: null }; });
  speichere(ordnerPfad(fach), 'vorbereitungen', { ...v, themen });
  for (const r of R) merkeStunde(fach, { ...r, bewertung: r.bewertung.filter(b => b.id !== t.id) });
  if (k) setzeLernstand(id, themen.some(x => x.stand != null) ? schnitt(themen, v.basisLern ?? 0) : v.basisLern ?? 0);
  return () => { speichere(ordnerPfad(fach), 'vorbereitungen', alt); for (const r of altR) merkeStunde(fach, r); if (k) setzeLernstand(id, lern); };
}
