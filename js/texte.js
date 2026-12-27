// Der Text zu einem Ordner-Eintrag, Seite für Seite. Liegt als Textdatei neben den Dateien (schule-daten/<fach>/dateien/<id>-text-<n>.txt).
import { finde, aendere, ordnerPfad } from './speicher.js';
import { legeAb, holeDatei, loescheDatei } from './dateien.js';
import { eintraege } from './lernen.js';

const da = new Map();                         // Pfad → Map(Seite → Text)
export const baue = T => [...T].sort((a, b) => a[0] - b[0]).map(([n, t]) => `=== Seite ${n} ===\n${t}`).join('\n\n') + '\n';
export function zerlege(t) {
  const l = t.split(/^=== Seite (\d+) ===$/m), aus = new Map();
  for (let i = 1; i < l.length; i += 2) aus.set(Number(l[i]), l[i + 1].trim());
  return aus;
}
/** Schon geladener Text eines Eintrags (Map) oder undefined */
export const textDa = e => (e?.text ? da.get(e.text) : undefined);
export async function ladeText(e) {
  if (!e?.text) return new Map();
  if (!da.has(e.text)) da.set(e.text, zerlege(await (await holeDatei(e.text)).text()));
  return da.get(e.text);
}
/** Alle Texte eines Fachs bereitlegen, bevor der Lehrer oder die Themenliste sie braucht. */
export const ladeTexte = fach => Promise.all(eintraege(fach).map(e => ladeText(e).catch(() => {})));

/** Neuen Stand sichern. Jede Fassung bekommt einen eigenen Namen, damit andere Geräte nie einen alten Text behalten. */
export async function sichereText(fach, id, T) {
  const e = finde(ordnerPfad(fach), 'eintraege', id), alt = e?.text, nr = (Number(/-text-(\d+)\.txt$/.exec(alt ?? '')?.[1]) || 0) + 1, pfad = `schule-daten/${fach}/dateien/${id}-text-${nr}.txt`;
  if (!e || !T.size) return;
  await legeAb(pfad, new Blob([baue(T)], { type: 'text/plain' }));
  da.set(pfad, new Map([...T].sort((a, b) => a[0] - b[0])));      // Bildseiten kommen später dazu, die Reihenfolge soll stimmen
  aendere(ordnerPfad(fach), 'eintraege', id, { text: pfad });
  if (alt) { da.delete(alt); loescheDatei(alt).catch(() => {}); }
}
