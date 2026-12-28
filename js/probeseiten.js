// Probe- und Altklausuren erkennen: Welche Seiten einer Datei gehören zu einer Klausur, welche zu ihrer Lösung? Nur Rechnen, keine Oberfläche.
import { istThemenblatt } from './themenblatt.js';

const NAME = /\b(probe|alt|übungs|muster|beispiel|vor|nach(schreib)?)[- ]?(klausur|klassenarbeit|arbeit|abitur)|\b(\d\.\s*)?(klausur|klassenarbeit|kursarbeit|schulaufgabe|abiturprüfung)\b/i;
const SICHER = /\b(probe|alt|übungs|muster|beispiel|nachschreib)[- ]?(klausur|klassenarbeit|abitur)/i;
const LOESUNG = /muster ?lösung|lösungs(schlüssel|vorschlag|hinweise|blatt)|erwartungshorizont|bewertungs(vorschlag|schlüssel)|korrektur(schlüssel|hinweise)|^\W*lösung(en)?\b/im;
const PUNKTE = /(?:^|[\s([/|])\d{1,3}(?:[.,]5)?\s*(?:BE|VP|P\.|Pkt\.?|Pkte\.?|Punkte?n?|P)(?=$|[\s)\]|.,;:])/g;
const AUFGABE = /^\s*(?:aufgabe\s*\d|\d{1,2}(?:\.\d)?\s*[.|)]|\d{1,2}\.\d\s|[a-h]\))/gim;
const RAHMEN = /bearbeitungszeit|arbeitszeit|hilfsmittel|name\s*:?\s*_{3,}|gesamt\s*:?\s*\d+\s*(BE|P)|notenpunkte|viel erfolg/i;
const REST = /inhaltsverzeichnis|themenübersicht|checkliste/i;

/** Was ist diese Seite? → { art: 'klausur' | 'weiter' | 'loesung' | '', titel } */
export function seitenArt(text) {
  const z = String(text ?? '').split('\n').map(t => t.trim()).filter(Boolean);
  if (!z.length || istThemenblatt(text) > 0) return { art: '' };
  const oben = z.slice(0, 6).join('\n').slice(0, 420), fuss = z.slice(-2).join('\n').slice(-140), p = (text.match(PUNKTE) ?? []).length, a = (text.match(AUFGABE) ?? []).length;
  if (REST.test(oben)) return { art: '' };
  // Nur Überschriften und Fußzeilen zählen, nicht „Schreib auf dein Lösungsblatt“ mitten im Text
  if ([...z.slice(0, 6), z.at(-1)].some(t => t.length < 80 && LOESUNG.test(t) && !/notier|schreib|separat|auf (dem|dein|ein)/i.test(t))) return { art: p || a || NAME.test(oben) ? 'loesung' : '' };
  const zeile = z.slice(0, 6).find(t => t.length < 90 && NAME.test(t)), kopf = !!zeile;
  // Eine Klausur beginnt dort, wo sie so heißt und Punkte verteilt. Ohne Namen reichen Punkte plus Bearbeitungszeit oder Namensfeld.
  if ((kopf && (p >= 2 || (p && a >= 2) || (SICHER.test(oben) && (a >= 2 || RAHMEN.test(text))))) || (p >= 3 && a >= 3 && RAHMEN.test(z.slice(0, 12).join('\n')))) return { art: 'klausur', titel: (zeile ?? '').replace(/[|·:]\s*$/, '').slice(0, 70), neu: RAHMEN.test(text) || kopf };
  if (NAME.test(fuss) || (p >= 1 && a >= 1)) return { art: 'weiter' };
  return { art: '' };
}
/**
 * T: Map(Seite → Text). → [{ titel, seiten: [], loesung: [] }]
 * Seiten direkt hintereinander gehören zusammen. Lösungen kommen zur nächstgelegenen Klausur.
 */
export function findeProben(T) {
  const N = [...T.keys()].sort((x, y) => x - y), A = new Map(N.map(n => [n, seitenArt(T.get(n))])), aus = [], L = [];
  let k = null, l = null;
  for (const n of N) {
    const { art, titel, neu } = A.get(n);
    if (art === 'loesung') { if (l?.at(-1) === n - 1) l.push(n); else L.push(l = [n]); k = null; continue; }
    if (art === 'klausur' && (!k || k.seiten.at(-1) !== n - 1 || (neu && SICHER.test(titel) && RAHMEN.test(T.get(n))))) { aus.push(k = { titel: titel || 'Klausur', seiten: [n], loesung: [] }); continue; }
    if (art && k?.seiten.at(-1) === n - 1) k.seiten.push(n);
    // Eine Seite ganz ohne Punkte mitten in der Klausur (Material, Zeichenfläche) gehört dazu, wenn es danach weitergeht
    else if (!art && k?.seiten.at(-1) === n - 1 && ['weiter', 'klausur'].includes(A.get(n + 1)?.art) && !(A.get(n + 1).art === 'klausur' && A.get(n + 1).neu && RAHMEN.test(T.get(n + 1)))) k.seiten.push(n);
    else k = null;
  }
  for (const s of L) {
    const nah = aus.map(p => [p, Math.min(Math.abs(s[0] - p.seiten.at(-1)), Math.abs(p.seiten[0] - s.at(-1)))]).filter(x => x[1] <= 3).sort((x, y) => x[1] - y[1])[0];
    // Steht der Name der Klausur erst weiter hinten, sind die Seiten davor Lösungen von etwas anderem
    const ab = s.findIndex(n => NAME.test(T.get(n).split('\n').filter(z => z.trim()).slice(0, 6).join('\n')));
    // Ohne Namen gehört eine Lösung nur dazu, wenn sie direkt hinter der Klausur steht
    if (nah && (ab >= 0 || s[0] === nah[0].seiten.at(-1) + 1)) nah[0].loesung = [...nah[0].loesung, ...s.slice(Math.max(0, ab))].sort((x, y) => x - y);
  }
  return aus.map(p => ({ ...p, titel: p.titel.replace(/\s*[·|–-]\s*\d+\s*min.*$/i, '').trim() || 'Klausur' }));
}
/** „3, 5-7“ → [3, 5, 6, 7] */
export function leseSeiten(t, max) {
  const aus = new Set();
  for (const m of String(t ?? '').matchAll(/(\d+)(?:\s*(?:-|–|bis)\s*(\d+))?/g)) for (let n = +m[1]; n <= Math.min(max, +(m[2] ?? m[1])); n++) if (n > 0) aus.add(n);
  return [...aus].sort((a, b) => a - b);
}
/** [3, 5, 6, 7] → „3, 5–7“ */
export function schreibeSeiten(S) {
  const G = [];
  for (const n of S ?? []) if (G.at(-1)?.[1] === n - 1) G.at(-1)[1] = n; else G.push([n, n]);
  return G.map(([a, b]) => (a === b ? a : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`)).join(', ');
}
