// Alle Daten der App als „Dokumente“ (JSON-Dateien aus der privaten Zentrale, angesprochen über ihren Pfad).
// Sie liegen im Gerät (IndexedDB) und werden von sync.js abgeglichen. Gemischt wird pro Eintrag (mischen.js).
import { neueId } from './hilfe.js';
import { gleich, mische, istGeloescht } from './mischen.js';

export const SCHULE = 'dashboard-daten/schule.json';
export const POOL = 'dashboard-daten/lernpool.json';
export const PLAN = 'dashboard-daten/plan.json';
export const ANSICHT = 'schule-daten/einstellungen.json';
export const VOKABELN = 'schule-daten/englisch/vokabeln.json';
/** Bestellungen an den geplanten Claude-Auftrag */
export const AUFTRAEGE = 'schule-daten/auftraege.json';
/** Aufbereitete Probe- und Altklausuren eines Fachs */
export const probenPfad = fach => `schule-daten/${fach}/probeklausuren.json`;
export const ordnerPfad = fach => `schule-daten/${fach}/index.json`;
export const tafelPfad = (fach, id) => `schule-daten/${fach}/tafeln/${id}.json`;
const TAFEL = /^schule-daten\/[a-z]+\/tafeln\/[\w-]+\.json$/;
export const istTafel = p => TAFEL.test(p);

/** Aufbau jeder Datei – dokumentiert in zentrale/dashboard-daten/README.md und zentrale/schule-daten/README.md */
export function leer(pfad) {
  if (pfad === SCHULE) return { lehrer: {}, hausaufgaben: [], klausuren: [] };
  if (pfad === POOL) return { aufgaben: [] };
  if (pfad === PLAN) return { bloecke: [] };
  if (pfad === ANSICHT) return { ansicht: {}, liveZaehler: [] };
  if (pfad === VOKABELN) return { listen: [], vokabeln: [] };
  if (pfad === AUFTRAEGE) return { auftraege: [] };
  if (/\/probeklausuren\.json$/.test(pfad)) return { klausuren: [], wahl: [], versuche: [] };
  if (istTafel(pfad)) return { seiten: [] };
  return { letzteArbeit: {}, eintraege: [], tafeln: [], vorbereitungen: [] };
}
/** Nur diese drei Dateien aus dashboard-daten werden je angefasst. Alles andere dort (z. B. Gesundheit) bleibt unberührt. */
export const erlaubt = pfad => [SCHULE, POOL, PLAN].includes(pfad) || pfad.startsWith('schule-daten/');

const streuwert = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

/** Unbekannte oder kaputte Felder abfangen, damit eine falsch geschriebene Datei nie die App lahmlegt. */
export function pruefe(pfad, roh) {
  const aus = { ...(roh && typeof roh === 'object' && !Array.isArray(roh) ? roh : {}) };
  for (const [k, l] of Object.entries(leer(pfad))) {
    if (Array.isArray(l)) {
      const gesehen = new Set();
      aus[k] = (Array.isArray(aus[k]) ? aus[k] : []).filter(e => e && typeof e === 'object' && !Array.isArray(e)).map((e, i) => {
        let id = String(e.id ?? '') || 'auto-' + streuwert(JSON.stringify(e));   // feste Ersatz-ID, auf jedem Gerät gleich
        while (gesehen.has(id)) id += '-' + i;
        gesehen.add(id);
        return e.id === id ? e : { ...e, id };
      });
    } else if (!aus[k] || typeof aus[k] !== 'object' || Array.isArray(aus[k])) aus[k] = l;
  }
  if ('geloescht' in aus) aus.geloescht = (Array.isArray(aus.geloescht) ? aus.geloescht : []).filter(g => g && typeof g === 'object' && g.id);
  return aus;
}

// ── IndexedDB ─────────────────────────────────────────────
let dbP;
const db = () => dbP ??= new Promise((ok, nein) => {
  // Safari antwortet nach dem Aufwachen manchmal gar nicht. Ohne Zeitlimit bliebe die App beim Start schwarz.
  const uhr = setTimeout(() => { dbP = null; nein(new Error('Der Gerätespeicher antwortet nicht.')); }, 5000);
  const r = indexedDB.open('schule', 1);
  r.onupgradeneeded = () => { for (const n of ['dokumente', 'dateien', 'sitzungen']) r.result.createObjectStore(n); };
  r.onsuccess = () => { clearTimeout(uhr); r.result.onclose = () => { dbP = null; }; ok(r.result); };
  r.onerror = () => { clearTimeout(uhr); dbP = null; nein(r.error); };
});
async function vorgang(name, art, f) {
  // iOS trennt die Verbindung im Hintergrund, ohne es zu melden: dann einmal neu öffnen
  let t;
  try { t = (await db()).transaction(name, art); } catch (e) { if (e.name !== 'InvalidStateError') throw e; dbP = null; t = (await db()).transaction(name, art); }
  return new Promise((ok, nein) => {
    const r = f(t.objectStore(name));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => nein(t.error);
  });
}
export const lager = name => ({
  hole: k => vorgang(name, 'readonly', s => s.get(k)),
  setze: (k, v) => vorgang(name, 'readwrite', s => s.put(v, k)),
  weg: k => vorgang(name, 'readwrite', s => s.delete(k)),
  namen: () => vorgang(name, 'readonly', s => s.getAllKeys()),
});
const dokumente = lager('dokumente');

// ── Dokumente ─────────────────────────────────────────────
const stand = new Map(), basis = new Map(), shas = new Map();
const hoerer = new Set();
/** f(pfad, quelle) – quelle ist "hier" oder "sync" */
export const beiAenderung = f => { hoerer.add(f); return () => hoerer.delete(f); };

const sichere = pfad => dokumente.setze(pfad, { stand: stand.get(pfad), basis: basis.get(pfad) ?? null, sha: shas.get(pfad) ?? null })
  .catch(e => { console.warn('Speichern im Gerät fehlgeschlagen', pfad, e); globalThis.dispatchEvent?.(new CustomEvent('speicherfehler', { detail: e })); });
function gemeldet(pfad, quelle = 'hier') { sichere(pfad); for (const f of [...hoerer]) f(pfad, quelle); }

function nimm(pfad, d) {
  stand.set(pfad, pruefe(pfad, d?.stand));
  if (d?.basis) basis.set(pfad, d.basis);
  if (d?.sha) shas.set(pfad, d.sha);
}
/** Beim Start: alles außer den Whiteboards in den Speicher holen (die kommen erst beim Öffnen). */
export async function lade() {
  const alle = async () => { for (const p of await dokumente.namen()) if (!istTafel(p)) nimm(p, await dokumente.hole(p)); };
  // Klappt es auch beim zweiten Mal nicht, startet die App nicht mit leeren Daten: Die würden sonst überschreiben, was noch nicht abgeglichen ist.
  try { await alle(); } catch (e) { console.warn('Gerätespeicher', e); await new Promise(ok => setTimeout(ok, 400)); await alle(); }
}
/** Whiteboard aus dem Gerät holen (falls noch nicht geschehen). */
export async function oeffne(pfad) {
  if (!stand.has(pfad)) nimm(pfad, await dokumente.hole(pfad).catch(() => null));
  return stand.get(pfad);
}
export const bekannt = () => [...stand.keys()];
/** Whiteboards, die nur im Gerät liegen und noch nicht in der Zentrale sind. */
export async function offeneTafeln() {
  const aus = [];
  for (const p of await dokumente.namen().catch(() => [])) if (istTafel(p)) { await oeffne(p); if (istOffen(p)) aus.push(p); }
  return aus;
}

export function hole(pfad) {
  if (!stand.has(pfad)) stand.set(pfad, pruefe(pfad, null));
  return stand.get(pfad);
}
const jetzt = () => new Date().toISOString();
const setzeStand = (pfad, teil) => { stand.set(pfad, { ...hole(pfad), ...teil }); gemeldet(pfad); };

/** Mehrere Einträge auf einmal anlegen oder ersetzen (nach id), mit nur einem Neuzeichnen. */
export function speichereAlle(pfad, feld, eintraege) {
  if (!eintraege.length) return [];
  const l = [...hole(pfad)[feld]], fertig = eintraege.map(e => {
    // Eine gelöschte Kennung wird nie wieder benutzt, sonst würde der Abgleich den Eintrag wieder entfernen.
    const id = e.id && !istGeloescht(hole(pfad).geloescht, feld, e.id) ? e.id : neueId();
    const neu = { ...e, id, geaendert: jetzt() }, i = l.findIndex(x => x.id === id);
    if (i < 0) l.push(neu); else l[i] = neu;
    return neu;
  });
  setzeStand(pfad, { [feld]: l });
  return fertig;
}
export const speichere = (pfad, feld, eintrag) => speichereAlle(pfad, feld, [eintrag])[0];
export const finde = (pfad, feld, id) => hole(pfad)[feld].find(e => e.id === id);
/** Einzelne Felder eines Eintrags ändern. */
export function aendere(pfad, feld, id, teil) {
  const alt = finde(pfad, feld, id);
  return alt && speichere(pfad, feld, { ...alt, ...teil });
}
/** Löschen mit Vermerk in `geloescht`, damit kein Abgleich den Eintrag zurückholt. Rückgabe: zurueck() oder null. */
export function entferne(pfad, feld, id) {
  const alt = finde(pfad, feld, id);
  if (!alt) return null;
  setzeStand(pfad, { [feld]: hole(pfad)[feld].filter(e => e.id !== id), geloescht: [...(hole(pfad).geloescht ?? []), { id, liste: feld, geaendert: jetzt() }] });
  return () => speichere(pfad, feld, { ...alt, id: neueId() });
}
/** Einzelnes Objekt setzen, z. B. letzteArbeit */
export const setze = (pfad, feld, wert) => setzeStand(pfad, { [feld]: { ...wert, geaendert: jetzt() } });
/** Ganzes Whiteboard ersetzen. weg = ids gelöschter Seiten. */
export function setzeTafel(pfad, seiten, weg = []) {
  const g = hole(pfad).geloescht ?? [];
  setzeStand(pfad, { seiten, ...((weg.length || g.length) && { geloescht: [...g, ...weg.map(id => ({ id, liste: 'seiten', geaendert: jetzt() }))] }) });
}

// ── für sync.js ───────────────────────────────────────────
export const holeBasis = pfad => basis.get(pfad) ?? null;
export const holeSha = pfad => shas.get(pfad) ?? null;
export const istOffen = pfad => !gleich(stand.get(pfad), basis.get(pfad) ?? leer(pfad));
/** Ergebnis eines Abgleichs übernehmen; was währenddessen hier geändert wurde, bleibt erhalten. */
export function uebernimm(pfad, vorher, ergebnis, sha) {
  const neu = pruefe(pfad, mische(vorher, stand.get(pfad), ergebnis));
  basis.set(pfad, structuredClone(ergebnis));
  shas.set(pfad, sha);
  if (gleich(neu, stand.get(pfad))) sichere(pfad);
  else { stand.set(pfad, neu); gemeldet(pfad, 'sync'); }
}

// ── nur auf diesem Gerät ──────────────────────────────────
const lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } };
export const geraet = {
  hole: (k, sonst = null) => lies('schule.geraet.' + k, sonst),
  setze: (k, v) => {
    try {
      if (v == null) localStorage.removeItem('schule.geraet.' + k);
      else localStorage.setItem('schule.geraet.' + k, JSON.stringify(v));
    } catch { /* voll */ }
  },
  /** Einstellung des Dashboards mitbenutzen: Beide Apps liegen unter derselben Adresse. Nur lesen. */
  vomDashboard: k => lies('sz.geraet.' + k, ''),
};
