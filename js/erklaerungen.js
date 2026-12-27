// Erklärungen, die Claude vorab schreibt: schule-daten/<fach>/erklaerungen/<thema>.md, eine Datei je Thema. Kostet keine Gemini-Anfrage.
// Oben in der Datei steht ein Kopf zwischen zwei --- (thema, thema_id, vorbereitung, stand, blaetter), danach der Text (Aufbau: zentrale/schule-daten/ERKLAERUNGEN.md).
// Bestellt wird über schule-daten/auftraege.json. Den Rest erledigt ein geplanter Claude-Auftrag in der Cloud.
import { hole, speichere, aendere, AUFTRAEGE } from './speicher.js';
import { dateienUnter, holeFrisch } from './dateien.js';
import { norm } from './vorbereitung.js';
import { eintraege } from './lernen.js';
import { beiZustand } from './sync.js';

/** Kopf und Text trennen. Kaputter Kopf: dann ist alles Text. */
export function lese(roh) {
  const m = /^\uFEFF?\s*---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(roh ?? ''), kopf = {};
  for (const z of (m?.[1] ?? '').split(/\r?\n/)) { const k = /^([\w-]+)\s*:\s*(.*)$/.exec(z); if (k) kopf[k[1]] = k[2].trim().replace(/^(["'])(.*)\1$/, '$2'); }
  return { kopf, text: (m ? roh.slice(m[0].length) : roh ?? '').trim() };
}

const da = new Map(), hoerer = new Set(), laufend = new Map();      // Pfad → { sha, kopf, text }
export const beiErklaerungen = f => { hoerer.add(f); return () => hoerer.delete(f); };
/** Alles, was es für dieses Fach gibt, bereitlegen (aus dem Gerät, Neues aus der Zentrale). Geht auch offline. */
let zuletzt = '';
// Nach jedem Abgleich nachsehen, ob es in dem Fach, das gerade offen ist, etwas Neues gibt
beiZustand(z => { if (z.art === 'gut' && zuletzt) ladeErklaerungen(zuletzt).catch(() => {}); });
export function ladeErklaerungen(fach) {
  zuletzt = fach;
  if (!laufend.has(fach)) laufend.set(fach, (async () => {
    let neu = false;
    const L = dateienUnter(`schule-daten/${fach}/erklaerungen/`).filter(([p]) => p.endsWith('.md'));
    for (const p of [...da.keys()]) if (p.startsWith(`schule-daten/${fach}/`) && !L.some(x => x[0] === p)) { da.delete(p); neu = true; }
    const offen = L.filter(([p, sha]) => da.get(p)?.sha !== sha);
    await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = offen.shift());) try { const { text, sha } = await holeFrisch(...x); da.set(x[0], { sha, ...lese(text) }); neu = true; } catch { /* offline: beim nächsten Mal */ } }));
    if (neu) for (const f of hoerer) f(fach);
  })().finally(() => laufend.delete(fach)));
  return laufend.get(fach);
}
/** Die Erklärung zu einem Thema ({ id, titel } oder nur der Titel) oder null */
export function erklaerungZu(fach, thema) {
  const t = typeof thema === 'string' ? { titel: thema } : thema ?? {}, A = [...da].filter(([p]) => p.startsWith(`schule-daten/${fach}/erklaerungen/`)).map(([pfad, e]) => ({ pfad, ...e }));
  return A.find(e => t.id && e.kopf.thema_id === t.id) ?? A.find(e => t.titel && norm(e.kopf.thema ?? '') === norm(t.titel)) ?? null;
}
/** Die Überschriften für das Verzeichnis: [Text] */
export const kapitel = text => [...text.replace(/```[\s\S]*?```/g, '').matchAll(/^##\s+(.+?)\s*#*$/gm)].map(m => m[1].replace(/[*`$]/g, ''));

/** Offene Bestellung für diese Vorbereitung */
export const bestellung = (fach, id) => hole(AUFTRAEGE).auftraege.find(a => a.art === 'erklaerungen' && a.fach === fach && a.vorbereitung === id && a.stand !== 'fertig') ?? null;
/** themen: [{ id, titel }], leer = alle. wunsch: was genauer erklärt werden soll */
export function bestelle(fach, id, themen = [], wunsch = '') {
  const alt = bestellung(fach, id), T = themen.map(t => ({ id: t.id, titel: t.titel, ...(wunsch && { wunsch }) }));
  if (alt) return aendere(AUFTRAEGE, 'auftraege', alt.id, { themen: !alt.themen?.length || !T.length ? alt.themen?.filter(t => t.wunsch).concat(T.filter(t => t.wunsch)) ?? [] : [...alt.themen.filter(a => !T.some(t => t.id === a.id)), ...T] });
  return speichere(AUFTRAEGE, 'auftraege', { art: 'erklaerungen', fach, vorbereitung: id, themen: T, stand: 'offen', bestellt: new Date().toISOString() });
}
export const storniere = a => aendere(AUFTRAEGE, 'auftraege', a.id, { stand: 'fertig', storniert: true });
/** Kam seit der Erklärung ein neues Blatt dazu, das dieses Thema betrifft? (Die Quellen zeigen darauf.) */
export const veraltet = (fach, e, t) => { const kennt = String(e?.kopf.blaetter ?? ''); return !!kennt && (t?.quellen ?? []).some(q => eintraege(fach).some(b => b.id === q.id) && !kennt.includes(q.id)); };
