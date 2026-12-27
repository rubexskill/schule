// Wie viele Live-Anfragen sind heute noch übrig? Google verrät das der App nicht, also zählt sie selbst mit.
//
// Gezählt wird jede Verbindung, die Google annimmt (auch das Wiederverbinden). Die Antworten laufen nur zum Vergleich mit:
// Google schreibt nirgends, ob ein Gespräch oder jede Antwort zählt. Siehe FORTSCHRITT.md, „So werden Live-Anfragen gezählt“.
// Das Limit gilt für alle Geräte zusammen, deshalb liegt der Stand jedes Geräts in schule-daten/einstellungen.json.
import { geraet, hole, speichere, ANSICHT } from './speicher.js';
import { gesperrtBis, tagesende, LIVE } from './gemini.js';
import { neueId } from './hilfe.js';

export const GRENZE = 20;                     // kostenlose Stufe, Stand 27.12.2026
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
/** Für die anderen Geräte. Nicht nach jeder Antwort, sonst gäbe es dauernd einen Abgleich. */
export function teileMit() {
  const z = geraet.hole('liveZaehler'), alt = z && hole(ANSICHT)[FELD]?.find(e => e.id === z.id);
  if (z && !['tag', 'verbindungen', 'antworten'].every(k => alt?.[k] === z[k])) speichere(ANSICHT, FELD, z);
}

export function liveHeute() {
  const z = meiner(), alle = [z, ...(hole(ANSICHT)[FELD] ?? []).filter(e => e.id !== z.id && e.tag === z.tag)];
  const summe = k => alle.reduce((n, e) => n + (Number(e[k]) || 0), 0), verbindungen = summe('verbindungen');
  // Sagt Google selbst „Tageslimit erreicht“, gilt das. Die kurze Sperre fürs Minutenlimit zählt nicht.
  const zu = gesperrtBis(LIVE[0]) - Date.now() > 2 * 60e3;
  return { rest: zu ? 0 : Math.max(0, GRENZE - verbindungen), von: GRENZE, verbindungen, antworten: summe('antworten'), neuAb: tagesende() };
}
