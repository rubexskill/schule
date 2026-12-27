// Die Themenliste holen, Schritt für Schritt und unabhängig von der gerade offenen Seite. Das Ergebnis liegt als Entwurf im Gerät, bis Ruben es sichert:
// Geht die App dazwischen zu oder tippt er sich weg, ist die Anfrage nicht verloren.
import { finde, ordnerPfad, geraet } from './speicher.js';
import { klausur } from './lernen.js';
import { liesOffene, liesBilder, offeneBilder } from './lesen.js';
import { ladeTexte } from './texte.js';
import { themenAnfrage } from './auftrag.js';
import { erstelleThemen, themenblattVon, verdacht, neueBlaetter } from './themen-ki.js';
import { protokolliere } from './protokoll.js';
import { mehrzahl } from './hilfe.js';
import { merke, erledigt } from './weiter.js';

const laeuft = new Map(), hoerer = new Set(), key = (fach, id) => `${fach}:${id}`;
export const beiThemen = f => { hoerer.add(f); return () => hoerer.delete(f); };
const melde = () => { for (const f of hoerer) f(); };
/** Was gerade passiert, oder '' */
export const themenStand = (fach, id) => laeuft.get(key(fach, id)) ?? '';

const entwuerfe = () => geraet.hole('themenentwurf', {}) ?? {};
export const entwurf = (fach, id) => entwuerfe()[key(fach, id)] ?? null;
export function setzeEntwurf(fach, id, r) { const a = entwuerfe(); if (r) a[key(fach, id)] = r; else delete a[key(fach, id)]; geraet.setze('themenentwurf', Object.keys(a).length ? a : null); melde(); }

/** frag(verdacht) → 'ja' | 'nein' | null. → true, wenn ein neuer Entwurf da ist */
export async function holeThemen({ fach, id, test }, frag) {
  const k = key(fach, id), art = test ? 'Test' : 'Klausur', datum = klausur(id)?.datum, sag = t => { if (t) laeuft.set(k, t); else laeuft.delete(k); melde(); };
  if (laeuft.has(k)) return false;
  merke(`themen:${k}`, { fach, id, test: !!test });
  sag('Deine Blätter werden gelesen …');
  try {
    // 1. Text aus den PDFs, auf dem Gerät
    await liesOffene();
    await ladeTexte(fach);
    // 2. Gibt es ein Themenblatt? Die App sucht selbst und fragt kurz nach. Kostet keine Anfrage.
    const klaere = async () => { for (let v; !themenblattVon(fach) && (v = verdacht(fach));) { sag('Schau kurz auf die Frage …'); if (!await frag(v)) return false; } return true; };
    if (!await klaere()) return false;
    const zeichen = () => themenAnfrage(fach, art, datum, { blatt: themenblattVon(fach) }).zeichen;
    // 3. Nur wenn es gar keinen Text gibt, müssen erst die Bilder gelesen werden
    if (!themenblattVon(fach) && zeichen() < 200 && offeneBilder(fach)) {
      sag('Gemini liest erst die Fotos …');
      await liesBilder(fach);
      if (!await klaere()) return false;
    }
    if (!themenblattVon(fach) && zeichen() < 60) {
      const B = neueBlaetter(fach), grund = B.map(e => finde(ordnerPfad(fach), 'eintraege', e.id)?.lesefehler).find(Boolean);
      protokolliere('Themenliste', `Kein Text im Ordner (${mehrzahl(B.length, 'Blatt', 'Blätter')}), keine Anfrage abgeschickt`);
      throw new Error(grund ? `Die Blätter sind nicht gelesen: ${grund}` : 'Aus deinen Blättern kam kein Text. Schau im Ordner nach, was dort steht.');
    }
    // 4. Eine Anfrage für alles zusammen, mit dem stärksten Modell
    const r = await erstelleThemen(fach, art, datum, sag);
    if (!r.themen.length) { protokolliere('Themenliste', 'Gemini hat keine Themen genannt'); throw new Error('Gemini hat in deinen Blättern keine Themen gefunden. Nenn sie selbst oder versuch es noch einmal.'); }
    setzeEntwurf(fach, id, { ...r, zeit: new Date().toISOString() });
    return true;
  } finally { erledigt(`themen:${k}`); sag(''); }
}
/** Nach dem Neustart: weitermachen, ohne dass die Seite offen sein muss */
export async function setzeFort({ fach, id, test }) {
  const { meldung } = await import('./blatt.js'), { geh } = await import('./weg.js'), ziel = `fach=${fach}&${test ? 'test' : 'arbeit'}=${encodeURIComponent(id)}`;
  let frage = false;
  if (await holeThemen({ fach, id, test }, async () => { frage = true; return null; })) meldung('Deine Themenliste ist fertig.', { text: 'Ansehen', tu: () => geh(ziel) }, 15000);
  else if (frage) meldung('Für deine Themenliste brauche ich kurz eine Antwort.', { text: 'Ansehen', tu: () => geh(ziel) }, 15000);
}
