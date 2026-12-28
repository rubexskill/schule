// Weitermachen, wo die App aufgehört hat. iOS hält Web-Apps im Hintergrund an und wirft sie irgendwann ganz raus; einen Dienst, der dann
// weiterarbeitet (Background Sync, Background Fetch), gibt es auf iPad und iPhone nicht. Deshalb merkt sich die App jede angefangene Arbeit
// im Gerät und macht beim nächsten Öffnen dort weiter. Eine unterbrochene Anfrage an Gemini wird dabei höchstens einmal neu gestellt.
import { geraet, lager, hole as holeDokument, ordnerPfad } from './speicher.js';
import { FAECHER } from './faecher.js';

const alle = () => geraet.hole('auftraege', {}) ?? {};
const setze = a => geraet.setze('auftraege', Object.keys(a).length ? a : null);
/** Merken: Daran sitzt die App gerade. Was schon dasteht, bleibt, neue Angaben kommen dazu. */
export const merke = (id, daten) => { const a = alle(); a[id] = { ...a[id], ...daten, zeit: Date.now() }; setze(a); };
export const erledigt = id => { const a = alle(); if (id in a) { delete a[id]; setze(a); } };
export const gemerkt = id => alle()[id];

const SATZ = 'Mache weiter, wo ich aufgehört habe';
/** Beim Start. abstuerze: [[Kennung, Text]] aus protokoll.abgebrochen(), also was lief, als die App zuging */
export async function weiter(abstuerze) {
  const A = Object.entries(alle()), text = k => abstuerze.find(x => x[0] === k)?.[1]?.text ?? '', seite = abstuerze.map(([k, v]) => k.startsWith('lesen:') && v?.text).find(Boolean);
  const { meldung } = await import('./blatt.js'), L = await import('./lesen.js');
  if (seite) meldung(`${SATZ} (${seite})`, null, 5000);
  aufraeumen().catch(() => {});
  for (const [id, d] of A) {
    if (id === 'stunde') {
      erledigt(id);
      if (Date.now() - d.zeit < 45 * 60e3) { const { geh } = await import('./weg.js'); meldung('Deine Stunde lief noch.', { text: 'Weitermachen', tu: () => geh(`${d.weg}&session`) }, 15000); }
      continue;
    }
    const [art, fach] = id.split(':'), wofuer = { bilder: 'Bildseiten lesen', themen: 'Themenliste', probe: 'Probeklausur vorbereiten', korrektur: 'Probeklausur korrigieren' }[art];
    // Ging gerade eine Anfrage raus, als die App zuging? Dann darf sie genau einmal neu gestellt werden.
    const neu = (d.neu ?? 0) + (/^Anfrage/.test(text(wofuer)) ? 1 : 0), starts = (d.starts ?? 0) + 1;
    if (!navigator.onLine && wofuer) continue;                                   // offline: beim nächsten Öffnen
    if (neu > 1 || starts > 4 || Date.now() - d.zeit > 7 * 864e5) { erledigt(id); if (wofuer) meldung(`${{ themen: 'Die Themenliste', probe: 'Das Vorbereiten der Probeklausur', korrektur: 'Die Korrektur' }[art] ?? 'Das Lesen der Bilder'} wurde zweimal unterbrochen. Starte es noch einmal, wenn du die App kurz offen lassen kannst.`, null, 8000); continue; }
    merke(id, { neu, starts, zeit: d.zeit });
    try {
      if (art === 'neu') await L.nachDemHinzufuegen(fach, d.ids);
      if (art === 'bilder') { await L.liesOffene(); const offen = L.offeneBilder(fach); if (offen) { meldung(`${SATZ} (noch ${offen} ${offen === 1 ? 'Bildseite' : 'Bildseiten'})`, null, 5000); await L.liesBilder(fach, { ids: d.ids, hoechstens: d.hoechstens }); } else erledigt(id); }
      if (art === 'probe' || art === 'korrektur') { meldung(`${SATZ} (${art === 'probe' ? 'Probeklausur' : 'Korrektur'})`, null, 5000); const P = await import('./probe.js'); await (art === 'probe' ? P.laufVorbereiten(d.fach, d.id, d.k) : P.laufKorrektur(d.fach, d.id)); }
      if (art === 'themen') { meldung(`${SATZ} (Themenliste)`, null, 5000); await (await import('./themenlauf.js')).setzeFort(d); }
    } catch (e) { erledigt(id); meldung(e.message, null, 8000); }
  }
}
/** Zwischenstände von Blättern, die es nicht mehr gibt */
async function aufraeumen() {
  const L = lager('dateien'), da = new Set(FAECHER.flatMap(f => holeDokument(ordnerPfad(f.id)).eintraege.map(e => e.id)));
  for (const k of await L.namen()) if (k.startsWith('zwischen:') && !da.has(k.split(':')[1])) await L.weg(k);
}
