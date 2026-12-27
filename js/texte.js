// Der Text zu einem Ordner-Eintrag, Seite für Seite. Liegt als Textdatei neben den Dateien (schule-daten/<fach>/dateien/<id>-text-<n>.txt).
import { finde, aendere, ordnerPfad } from './speicher.js';
import { legeAb, holeDatei, loescheDatei } from './dateien.js';
import { eintraege } from './lernen.js';

// Absätze, die Gemini aus einem Bild gelesen hat, tragen ihre Höhe auf der Seite vorn dran: „‹120-180› Text“ (0 = oben, 1000 = unten).
// So kann der Lehrer die Stelle auch auf einem Scan zeigen. Für alle anderen ist diese Angabe unsichtbar.
const da = new Map();                         // Pfad → Map(Seite → Text), dazu .roh (mit Höhen)
export const baue = T => [...T].sort((a, b) => a[0] - b[0]).map(([n, t]) => `=== Seite ${n} ===\n${t}`).join('\n\n') + '\n';
export function zerlege(t) {
  const l = t.split(/^=== Seite (\d+) ===$/m), aus = new Map();
  for (let i = 1; i < l.length; i += 2) aus.set(Number(l[i]), l[i + 1].trim());
  return aus;
}
const HOEHE = /^‹(\d+)-(\d+)› ?/gm;
export const mitHoehe = (t, y0, y1) => { const [a, b] = [y0, y1].map(v => Math.min(1000, Math.max(0, Math.round(Number(v))))); t = String(t).trim(); return Number.isFinite(a) && b > a ? `‹${a}-${b}› ${t.replace(/\s*\n\s*/g, ' / ')}` : t; };
export const ohneHoehe = t => t.replace(HOEHE, '');
/** Absätze mit Lage aus einem rohen Seitentext, im selben Format wie pdfZeilen */
export const absaetze = roh => (roh ?? '').split('\n').flatMap(z => { const m = /^‹(\d+)-(\d+)› ?(.*)$/.exec(z); return m ? [{ t: m[3], x0: .04, x1: .96, y0: m[1] / 1000, y1: m[2] / 1000 }] : []; });
const lege = (pfad, R) => { const R2 = [...R].sort((a, b) => a[0] - b[0]), T = new Map(R2.map(([n, t]) => [n, ohneHoehe(t)])); T.roh = new Map(R2); da.set(pfad, T); return T; };
/** Schon geladener Text eines Eintrags (Map) oder undefined */
export const textDa = e => (e?.text ? da.get(e.text) : undefined);
export async function ladeText(e) {
  if (!e?.text) return Object.assign(new Map(), { roh: new Map() });
  return da.get(e.text) ?? lege(e.text, zerlege(await (await holeDatei(e.text)).text()));
}
/** Alle Texte eines Fachs bereitlegen, bevor der Lehrer oder die Themenliste sie braucht. */
export const ladeTexte = fach => Promise.all(eintraege(fach).map(e => ladeText(e).catch(() => {})));

/** Neuen Stand sichern (rohe Seitentexte, mit Höhen). Jede Fassung bekommt einen eigenen Namen, damit andere Geräte nie einen alten Text behalten. */
export async function sichereText(fach, id, T) {
  const e = finde(ordnerPfad(fach), 'eintraege', id), alt = e?.text, nr = (Number(/-text-(\d+)\.txt$/.exec(alt ?? '')?.[1]) || 0) + 1, pfad = `schule-daten/${fach}/dateien/${id}-text-${nr}.txt`;
  if (!e || !T.size) return;
  await legeAb(pfad, new Blob([baue(T)], { type: 'text/plain' }));
  lege(pfad, T);
  aendere(ordnerPfad(fach), 'eintraege', id, { text: pfad });
  if (alt) { da.delete(alt); loescheDatei(alt).catch(() => {}); }
}
