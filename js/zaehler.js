// Wie viele Gemini-Anfragen sind heute noch übrig? Google verrät das der App nicht, also zählt sie selbst mit.
//
// Live: Gezählt wird jede Verbindung, die Google annimmt (auch das Wiederverbinden). Die Antworten laufen nur zum Vergleich mit:
// Google schreibt nirgends, ob ein Gespräch oder jede Antwort zählt. Siehe FORTSCHRITT.md, „So werden Live-Anfragen gezählt“.
// Normale Anfragen: jede abgeschickte, pro Modell. Nur wenn Google sie abweist (Limit, Schlüssel), geht sie wieder herunter.
// Die Limits gelten für alle Geräte zusammen, deshalb liegt der Stand jedes Geräts in schule-daten/einstellungen.json.
import { geraet, hole, speichere, ANSICHT } from './speicher.js';
import { gesperrtBis, tagesende, LIVE } from './gemini.js';
import { neueId } from './hilfe.js';

export const GRENZE = 20;                     // Live, kostenlose Stufe, laut Google. Stand 27.12.2026
/** Google nennt die Tageslimits der anderen Modelle nur in AI Studio. Diese Werte berichten mehrere Seiten übereinstimmend (Okt/Nov 2026). */
export const grenzeVon = modell => (/flash-lite/.test(modell) ? 500 : 20);
const FELD = 'liveZaehler';

/** Googles Tag: beginnt um Mitternacht in Kalifornien */
export const googleTag = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);

const meiner = () => {
  const z = geraet.hole('liveZaehler'), tag = googleTag();
  return z?.tag === tag ? z : { id: z?.id ?? 'geraet-' + neueId(), tag, verbindungen: 0, antworten: 0 };
};
/** was: 'verbindungen' | 'antworten' */
export function zaehle(was) {
  const z = meiner();
  geraet.setze('liveZaehler', { ...z, [was]: z[was] + 1 });
  if (was === 'verbindungen') teileMit();
}
let uhr = 0;
/** Eine normale Anfrage an ein Modell. n = -1 nimmt sie zurück. */
export function zaehleAnfrage(modell, n = 1) {
  const z = meiner(), a = { ...z.anfragen, [modell]: Math.max(0, (z.anfragen?.[modell] ?? 0) + n) };
  geraet.setze('liveZaehler', { ...z, anfragen: a });
  uhr ||= setTimeout(() => { uhr = 0; teileMit(); }, 20e3);
}
const wie = z => JSON.stringify([z?.tag, z?.verbindungen, z?.antworten, Object.entries(z?.anfragen ?? {}).sort()]);
/** Für die anderen Geräte. Nicht nach jeder Antwort, sonst gäbe es dauernd einen Abgleich. */
export function teileMit() {
  const z = geraet.hole('liveZaehler'), alt = z && hole(ANSICHT)[FELD]?.find(e => e.id === z.id);
  if (z && wie(alt) !== wie(z)) speichere(ANSICHT, FELD, z);
}
const alle = () => { const z = meiner(); return [z, ...(hole(ANSICHT)[FELD] ?? []).filter(e => e.id !== z.id && e.tag === z.tag)]; };
const summe = (l, f) => l.reduce((n, e) => n + (Number(f(e)) || 0), 0);
// Sagt Google selbst „Tageslimit erreicht“, gilt das. Die kurze Sperre fürs Minutenlimit zählt nicht.
const zu = modell => gesperrtBis(modell) - Date.now() > 2 * 60e3;

export function liveHeute() {
  const l = alle(), verbindungen = summe(l, e => e.verbindungen);
  return { rest: zu(LIVE[0]) ? 0 : Math.max(0, GRENZE - verbindungen), von: GRENZE, verbindungen, antworten: summe(l, e => e.antworten), neuAb: tagesende() };
}
const NAMEN = { 'gemini-3.5-flash-lite': 'Flash-Lite 3.5', 'gemini-3.1-flash-lite': 'Flash-Lite 3.1', 'gemini-3.8-flash': 'Flash 3.8', 'gemini-helium': 'Helium', 'gemini-4-hydrogen': 'Hydrogen' };
/** Normale Anfragen heute: { summe, modelle: [{ name, n, rest, von }] } */
export function anfragenHeute() {
  const l = alle(), M = [...new Set(l.flatMap(e => Object.keys(e.anfragen ?? {})))];
  const modelle = M.map(m => { const n = summe(l, e => e.anfragen?.[m]), von = grenzeVon(m); return { modell: m, name: NAMEN[m] ?? m, n, von, rest: zu(m) ? 0 : Math.max(0, von - n) }; }).filter(m => m.n || !m.rest).sort((a, b) => b.n - a.n);
  return { summe: modelle.reduce((n, m) => n + m.n, 0), modelle };
}
