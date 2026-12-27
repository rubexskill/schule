// Rechnen rund ums Lernen: Lernstand, Lern-Pool, Fristen. Gleiche Regeln wie im Dashboard. Ohne Oberfläche.
import { hole, setze, aendere, speichere, speichereAlle, SCHULE, POOL, PLAN, ordnerPfad } from './speicher.js';
import { inMinuten, tag, istTag, tageBis, datumVon } from './zeit.js';
import { klemme, zahl, neueId } from './hilfe.js';
import { fachVon } from './faecher.js';

const laenge = b => Math.max(0, (inMinuten(b.ende) ?? 0) - (inMinuten(b.start) ?? 0));
const schritteVon = b => (Array.isArray(b?.schritte) ? b.schritte : []).filter(s => s && typeof s === 'object');
/** Wie viel eines Blocks geschafft ist (0–1). */
function anteil(b) {
  if (b.erledigt) return 1;
  const l = schritteVon(b);
  if (!l.length) return 0;
  const g = s => zahl(s.minuten) || 10, alles = l.reduce((n, s) => n + g(s), 0);
  return l.filter(s => s.erledigt).reduce((n, s) => n + g(s), 0) / alles;
}
const bloeckeZu = (bloecke, id) => bloecke.filter(b => b.art === 'lernen' && b.klausur === id);
/** Minuten, die zu dieser Klausur noch im Pool warten (noch keine Uhrzeit haben). */
export function poolOffen(aufgaben, bloecke, id) {
  return aufgaben.filter(a => a.klausur === id && !a.erledigt).reduce((n, a) =>
    n + Math.max(0, (zahl(a.minuten) ?? 0) - bloecke.filter(b => b.pool === a.id).reduce((m, b) => m + (zahl(b.poolMinuten) ?? laenge(b)), 0)), 0);
}
/** Geschaffter Anteil der geplanten Lernzeit (0–1). */
function geschafft(bloecke, offen) {
  const alles = bloecke.reduce((n, b) => n + laenge(b), 0) + offen;
  return alles ? bloecke.reduce((n, b) => n + laenge(b) * anteil(b), 0) / alles : 0;
}
/** Derselbe Wert, den das Dashboard zeigt: Startwert plus erledigte Lernblöcke. */
export function rechneStand(k, bloecke, offen) {
  const start = klemme(zahl(k.lernstand) ?? 0, 0, 100), l = bloeckeZu(bloecke, k.id), voll = l.length > 0 && l.every(b => b.erledigt) && !offen;
  const p = Math.round(start + (100 - start) * geschafft(l, offen));
  return voll || !l.length && !offen ? p : Math.min(p, Math.max(99, start));
}
export const lernstand = k => rechneStand(k, hole(PLAN).bloecke, poolOffen(hole(POOL).aufgaben, hole(PLAN).bloecke, k.id));
/** Umkehrung: Welcher Startwert muss in schule.json stehen, damit überall `prozent` zu sehen ist? */
export function startFuer(prozent, k, bloecke, offen) {
  const g = geschafft(bloeckeZu(bloecke, k.id), offen);
  return g >= .99 ? klemme(Math.round(prozent), 0, 100) : klemme(Math.round((prozent - 100 * g) / (1 - g)), 0, 100);
}
export function setzeLernstand(id, prozent) {
  const k = klausur(id);
  if (k) aendere(SCHULE, 'klausuren', id, { lernstand: startFuer(prozent, k, hole(PLAN).bloecke, poolOffen(hole(POOL).aufgaben, hole(PLAN).bloecke, id)) });
}

export const klausur = id => hole(SCHULE).klausuren.find(k => k.id === id);
export const klausurThemen = k => (Array.isArray(k?.themen) ? k.themen : []).map(t => String(t?.titel ?? t ?? '').trim()).filter(Boolean);
export const artName = k => (k?.art === 'test' ? 'Test' : 'Klausur');
export const kommende = (fach, heute = tag()) => hole(SCHULE).klausuren
  .filter(k => istTag(k.datum) && k.datum >= heute && (!fach || fachVon(k.fach)?.id === fach)).sort((a, b) => a.datum.localeCompare(b.datum));
export const offeneAufgaben = (fach, heute = tag()) => hole(SCHULE).hausaufgaben
  .filter(h => (!h.erledigt || tag(new Date(h.erledigt)) === heute) && (!fach || fachVon(h.fach)?.id === fach))
  .sort((a, b) => !!a.erledigt - !!b.erledigt || (a.bis || '9').localeCompare(b.bis || '9'));
export const inTagen = (t, heute = tag()) => { const n = tageBis(t, heute); return n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} T.`; };

/** Hausaufgabe abhaken oder wieder öffnen. Der Block im Tagesplan zieht mit, wie im Dashboard. */
export function hakeAb(id) {
  const h = hole(SCHULE).hausaufgaben.find(x => x.id === id);
  if (!h) return;
  const erledigt = h.erledigt ? null : new Date().toISOString();
  aendere(SCHULE, 'hausaufgaben', id, { erledigt });
  for (const b of hole(PLAN).bloecke) if (b.hausaufgabe === id && !!b.erledigt !== !!erledigt && (erledigt || b.datum >= tag())) aendere(PLAN, 'bloecke', b.id, { erledigt });
}

/**
 * Lernaufgaben in den Lern-Pool. Das Dashboard verteilt sie in die freie Zeit.
 * Was es mit gleichem Titel zur selben Klausur (bzw. zum selben Fach) schon offen gibt, kommt nicht doppelt hinein.
 */
export function inDenPool(fachName, aufgaben, klausurId) {
  const da = hole(POOL).aufgaben.filter(a => (klausurId ? a.klausur === klausurId : a.fach === fachName)), titel = new Set(da.filter(a => !a.erledigt).map(a => a.titel.trim().toLowerCase()));
  let folge = Math.max(0, ...da.map(a => zahl(a.folge) ?? 0));
  const neu = aufgaben.filter(a => a.titel?.trim() && !titel.has(a.titel.trim().toLowerCase())).map(a => ({
    id: 'schule-' + neueId(), fach: fachName, titel: a.titel.trim().slice(0, 80), minuten: klemme(Math.round((zahl(a.minuten) ?? 30) / 5) * 5, 5, 600),
    ...(klausurId && { klausur: klausurId }), ...(a.bis && { bis: a.bis }), ...(a.wiederholung && { wiederholung: true }),
    ...(a.thema && { schritte: [{ id: neueId(), thema: a.thema, aufgabe: a.titel.trim(), minuten: klemme(Math.round(zahl(a.minuten) ?? 30), 5, 600) }] }),
    folge: ++folge, erledigt: null,
  }));
  speichereAlle(POOL, 'aufgaben', neu);
  return neu;
}

// ── Ordner ────────────────────────────────────────────────
export const letzteArbeit = fach => { const d = hole(ordnerPfad(fach)).letzteArbeit?.datum; return istTag(d) ? d : ''; };
/** Einträge eines Fachs, neueste zuerst. seit = nur ab dem Tag nach der letzten Arbeit. */
export const eintraege = (fach, { seit = '' } = {}) => hole(ordnerPfad(fach)).eintraege
  .filter(e => !seit || (e.datum ?? '') > seit).sort((a, b) => (b.datum ?? '').localeCompare(a.datum ?? '') || (b.geaendert ?? '').localeCompare(a.geaendert ?? ''));
/** Der Marker rückt von selbst vor: Ist eine eingetragene Klausur vorbei, beginnt danach der neue Stoff. */
export function vorgeschlageneArbeit(fach, heute = tag()) {
  const l = hole(SCHULE).klausuren.filter(k => k.art !== 'test' && istTag(k.datum) && k.datum < heute && fachVon(k.fach)?.id === fach).map(k => k.datum).sort();
  const d = l.at(-1);
  return d && d > letzteArbeit(fach) && d > (hole(ordnerPfad(fach)).letzteArbeit?.geprueft ?? '') ? d : '';
}
/** Nach einer Klausur beginnt der neue Stoff von selbst. Von Hand gesetzte Marker bleiben, bis die nächste Klausur vorbei ist. */
export function rueckeVor(fach) { const d = vorgeschlageneArbeit(fach); if (d) setze(ordnerPfad(fach), 'letzteArbeit', { datum: d, geprueft: d }); return d; }
export const setzeLetzteArbeit = (fach, datum) => setze(ordnerPfad(fach), 'letzteArbeit', { datum, geprueft: tag() });
export const wochentag = t => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][datumVon(t).getDay()];
export { speichere };
