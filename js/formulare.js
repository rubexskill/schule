// Eintragen und Ändern von Hausaufgaben, Klausuren und Tests (gleiche Daten wie im Dashboard)
import { html, zahl } from './hilfe.js';
import { speichere, entferne, finde, SCHULE } from './speicher.js';
import { fachVon, meineFaecher } from './faecher.js';
import { klausurThemen, artName } from './lernen.js';
import { tag, plusTage, istTag } from './zeit.js';
import { formular, meldung } from './blatt.js';

export const fachWahl = () => ({ name: 'fach', text: 'Fach', art: 'wahl', optionen: meineFaecher().map(f => [f.name, f.kurz ?? f.name]) });

export function aufgabeForm(h = {}, fach) {
  const neu = !h.id;
  formular({
    titel: neu ? 'Neue Hausaufgabe' : 'Hausaufgabe',
    felder: [{ name: 'aufgabe', text: 'Was ist auf?', platz: 'z. B. S. 12 Nr. 3' }, { name: 'bis', text: 'Bis', art: 'date' }, { name: 'minuten', text: 'Dauer in Minuten', zahl: true, platz: '20' }, ...(fach ? [] : [fachWahl()])],
    werte: { bis: plusTage(tag(), 1), ...h, fach: fachVon(h.fach)?.name ?? '' },
    speichern(w) {
      if (!w.aufgabe) return 'Trag kurz ein, was auf ist.';
      const f = fach?.name ?? w.fach;
      if (!f) return 'Tipp ein Fach an.';
      const m = w.minuten ? zahl(w.minuten) : 20;
      if (m == null || m < 5 || m > 300) return 'Die Minuten gehen von 5 bis 300.';
      speichere(SCHULE, 'hausaufgaben', { link: '', erledigt: null, ...h, aufgabe: w.aufgabe, bis: w.bis, fach: h.fach && fachVon(h.fach)?.name === f ? h.fach : f, minuten: Math.round(m) });
    },
    loeschen: neu ? null : () => { const z = entferne(SCHULE, 'hausaufgaben', h.id); meldung('Hausaufgabe gelöscht', z && { text: 'Rückgängig', tu: z }); },
  });
}

export function klausurForm(k = {}, fach, fertig) {
  const neu = !k.id;
  formular({
    titel: neu ? (k.art === 'test' ? 'Neuer Test' : 'Neue Klausur') : artName(k),
    oben: html`<p class="hinweis">Steht danach auch im Dashboard.</p>`,
    felder: [{ name: 'datum', text: 'Datum', art: 'date' }, { name: 'zeit', text: 'Uhrzeit', art: 'time' }, { name: 'art', text: 'Art', art: 'wahl', optionen: [['klausur', 'Klausur'], ['test', 'Test']] },
      { name: 'themen', text: 'Themen, eins pro Zeile', art: 'lang', zeilen: 4, platz: 'Weißt du sie noch nicht, lass es leer.' }],
    werte: { art: 'klausur', ...k, themen: klausurThemen(k).join('\n') },
    speichern(w) {
      if (!istTag(w.datum)) return 'Das Datum fehlt noch.';
      const s = speichere(SCHULE, 'klausuren', { material: [], lernstand: 0, lernplan: false, notiz: '', ...k, fach: k.fach || fach.name, datum: w.datum, zeit: w.zeit, art: w.art, themen: w.themen.split('\n').map(t => t.trim()).filter(Boolean) });
      fertig?.(s);
    },
    loeschen: neu ? null : () => { const z = entferne(SCHULE, 'klausuren', k.id); meldung(`${artName(k)} gelöscht`, z && { text: 'Rückgängig', tu: z }); },
  });
}
export const holeAufgabe = id => finde(SCHULE, 'hausaufgaben', id);
