// Protokoll der Stunden je Fach (in schule-daten/<fach>/index.json unter `stunden`). Damit lässt sich beim Löschen zurückrechnen, was eine Stunde bewirkt hat.
// { id, tafel, versuch, zeit, dauer (s), thema, modus, klausur, bewertung: [{ id (Thema), stand }], pool: [Ids im Lern-Pool] }
import { hole, speichere, ordnerPfad } from './speicher.js';
import { istGeloescht } from './mischen.js';

export const stunden = fach => hole(ordnerPfad(fach)).stunden ?? [];
export const stundeGeloescht = (fach, { id, tafel }) => { const g = hole(ordnerPfad(fach)).geloescht; return istGeloescht(g, 'stunden', id) || !!tafel && istGeloescht(g, 'tafeln', tafel); };
/** Anlegen oder ergänzen. Gelöschte Stunden kommen nie wieder. */
export function merkeStunde(fach, s) {
  if (stundeGeloescht(fach, s)) return null;
  const p = ordnerPfad(fach);
  hole(p).stunden ??= [];
  return speichere(p, 'stunden', { ...stunden(fach).find(x => x.id === s.id), ...s });
}
