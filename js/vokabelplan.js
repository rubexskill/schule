// Wiederholung mit Abständen (Karteikasten): Stufe 0–6, nach jeder richtigen Antwort länger warten. Ohne Oberfläche.
import { hole, VOKABELN, ANSICHT } from './speicher.js';
import { tag, plusTage, tageBis } from './zeit.js';
import { klemme, zahl } from './hilfe.js';

export const ABSTAND = [0, 1, 3, 7, 14, 30, 60];      // Tage je Stufe
export const SITZT = 3;                                // ab dieser Stufe zählt eine Vokabel als gekonnt
export const neueProTag = () => klemme(zahl(hole(ANSICHT).ansicht.vokabelnNeu) ?? 10, 1, 50);

export const alle = (liste = '') => hole(VOKABELN).vokabeln.filter(v => v.en && v.de && (!liste || v.liste === liste));
/** Kommt ein Test, muss bis dahin alles einmal dran gewesen sein: Dann gibt es pro Tag mehr neue. */
export function neueHeute(vok, heute = tag()) {
  const heuteNeu = vok.filter(v => v.erste === heute).length, frisch = vok.filter(v => !v.erste);
  const enden = hole(VOKABELN).listen.filter(l => l.test && l.test > heute).map(l => ({ tage: Math.max(1, tageBis(l.test, heute) - 1), n: frisch.filter(v => v.liste === l.id).length }));
  const noetig = Math.max(neueProTag(), ...enden.map(e => Math.ceil((e.n + (heuteNeu ? heuteNeu : 0)) / e.tage)));
  return Math.max(0, noetig - heuteNeu);
}
/** Heute dran: erst alles Fällige (Schwieriges zuerst), dann ein paar neue. */
export function faellige(liste = '', heute = tag()) {
  const vok = alle(liste);
  const alt = vok.filter(v => v.erste && (v.faellig ?? heute) <= heute).sort((a, b) => (a.stufe ?? 0) - (b.stufe ?? 0) || (b.falsch ?? 0) - (a.falsch ?? 0));
  const frisch = vok.filter(v => !v.erste);
  // Die Liste mit dem nächsten Test zuerst
  const ende = new Map(hole(VOKABELN).listen.map(l => [l.id, l.test && l.test > heute ? l.test : '9']));
  frisch.sort((a, b) => (ende.get(a.liste) ?? '9').localeCompare(ende.get(b.liste) ?? '9'));
  return [...alt, ...frisch.slice(0, neueHeute(vok, heute))];
}
/** Neuer Stand einer Vokabel nach einer Antwort. Falsch = zurück auf Stufe 0 und heute noch einmal. */
export function nachAntwort(v, richtig, { heute = tag(), test = '' } = {}) {
  const stufe = richtig ? Math.min(ABSTAND.length - 1, (v.stufe ?? 0) + 1) : Math.max(0, Math.min(1, (v.stufe ?? 0) - 2));
  let faellig = richtig ? plusTage(heute, ABSTAND[stufe]) : heute;
  // Vor einem Test kommt alles am Tag davor noch einmal
  if (richtig && test && test > heute && faellig >= test) faellig = plusTage(test, -1) > heute ? plusTage(test, -1) : plusTage(heute, 1);
  return { stufe, faellig, erste: v.erste ?? heute, richtig: (v.richtig ?? 0) + (richtig ? 1 : 0), falsch: (v.falsch ?? 0) + (richtig ? 0 : 1) };
}
export const anteilSicher = vok => (vok.length ? Math.round(vok.reduce((n, v) => n + Math.min(1, (v.stufe ?? 0) / SITZT), 0) / vok.length * 100) : 0);

const klein = s => String(s).toLowerCase().normalize('NFC').replace(/[’‘`´]/g, "'").replace(/\([^)]*\)/g, ' ').replace(/[.,!?;:"„“]/g, ' ').replace(/\s+/g, ' ').trim();
const ohneArtikel = s => klein(s).replace(/^(to|the|an?|der|die|das|den|dem|ein|eine|einen|etwas|jdn|jdm|sth|sb)\s+/, '');
/** Tippfehler-Abstand */
export function abstand(a, b) {
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); v = n; }
  return v[b.length];
}
/** 'richtig' | 'fast' (kleiner Tippfehler) | 'falsch'. Mehrere Bedeutungen sind mit , ; oder / getrennt, eine reicht. */
export function vergleiche(eingabe, loesung) {
  const e = ohneArtikel(eingabe);
  if (!e) return 'falsch';
  const l = [loesung, ...String(loesung).replace(/\([^)]*\)/g, ' ').split(/[,;/]|\boder\b/)].map(ohneArtikel).filter(Boolean);
  if (l.includes(e)) return 'richtig';
  return l.some(x => x.length > 4 && abstand(e, x) <= (x.length > 9 ? 2 : 1)) ? 'fast' : 'falsch';
}
