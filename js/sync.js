// Abgleich mit der privaten Zentrale: dashboard-daten/{schule,lernpool,plan}.json und alles unter schule-daten/.
// Andere Dateien (z. B. Gesundheit) werden nie geladen.
import { hole, holeBasis, holeSha, istOffen, uebernimm, pruefe, leer, beiAenderung, geraet, bekannt, istTafel, oeffne, offeneTafeln, SCHULE, POOL, PLAN, ANSICHT, VOKABELN, AUFTRAEGE, ordnerPfad, probenPfad } from './speicher.js';
import { mische, gleich } from './mischen.js';
import { frage, inBase64, schluessel, zentrale, zweig } from './github.js';
import { alsBase64 } from './hilfe.js';
import { FAECHER } from './faecher.js';
import { setzeBaum, offeneDateien, offeneDatei, fertigDatei, nacheinander } from './dateien.js';
import { protokolliere } from './protokoll.js';

/** art: 'aus' | 'laeuft' | 'gut' | 'fehler' | 'offline' */
export let zustand = { art: schluessel() ? 'laeuft' : 'aus', text: '', zeit: geraet.hole('syncZeit') };
const hoerer = new Set();
export const beiZustand = f => hoerer.add(f);
const melde = (art, text = '') => {
  if (art === 'fehler' && text !== zustand.text) protokolliere('Abgleich mit der Zentrale', text);
  zustand = { art, text, zeit: art === 'gut' ? new Date().toISOString() : zustand.zeit };
  if (art === 'gut') geraet.setze('syncZeit', zustand.zeit);
  hoerer.forEach(f => f(zustand));
};
const FESTE = [SCHULE, POOL, PLAN, ANSICHT, VOKABELN, AUFTRAEGE, ...FAECHER.flatMap(f => [ordnerPfad(f.id), probenPfad(f.id)])];
const adresse = pfad => `/repos/${zentrale()}/contents/${pfad.split('/').map(encodeURIComponent).join('/')}`;

let baum = new Map();
async function liesBaum() {
  try {
    const { tree = [] } = await frage(`/repos/${zentrale()}/git/trees/${encodeURIComponent(zweig())}?recursive=1`);
    baum = new Map(tree.filter(d => d.type === 'blob' && (d.path.startsWith('schule-daten/') || [SCHULE, POOL, PLAN].includes(d.path))).map(d => [d.path, d.sha]));
    setzeBaum(baum);
  } catch (e) {
    if (e.status !== 409) throw e;            // 409 = Repo noch ganz leer
    baum = new Map();
  }
}

/** Kaputtes JSON wird gemeldet und nie überschrieben. */
async function lies(pfad, sha) {
  const text = await frage(`/repos/${zentrale()}/git/blobs/${sha}`, { art: 'application/vnd.github.raw+json' });
  try { return JSON.parse(text); } catch { throw new Error(`${pfad.split('/').slice(-2).join('/')} ist kein gültiges JSON`); }
}

const schlangen = new Map();
/** Ein Dokument abgleichen. Pro Datei immer nur einer gleichzeitig. */
function gleicheAb(pfad) {
  const p = (schlangen.get(pfad) ?? Promise.resolve()).catch(() => {}).then(() => gleicheEins(pfad));
  schlangen.set(pfad, p);
  return p;
}
async function gleicheEins(pfad) {
  for (let versuch = 0; ; versuch++) {
    let sha = baum.get(pfad);
    if (sha && sha === holeSha(pfad) && !istOffen(pfad)) return;
    const vorher = structuredClone(hole(pfad));
    const fern = !sha ? null : sha === holeSha(pfad) && holeBasis(pfad) ? holeBasis(pfad) : await lies(pfad, sha);
    const ergebnis = fern ? mische(holeBasis(pfad), vorher, pruefe(pfad, fern)) : vorher;
    if (!fern && gleich(vorher, leer(pfad))) return;      // gibt es dort noch nicht und hier steht nichts drin
    if (!fern || !gleich(ergebnis, fern)) {
      try {
        const a = await frage(adresse(pfad), { methode: 'PUT', daten: { message: `Schule-Sync: ${pfad.split('/').slice(1).join('/')}`, content: inBase64(JSON.stringify(ergebnis, null, istTafel(pfad) ? 0 : 2) + '\n'), branch: zweig(), ...(sha && { sha }) } });
        sha = a.content.sha;
        baum.set(pfad, sha);
      } catch (e) {
        // Jemand war schneller → neuen Stand holen und nochmal mischen
        if (versuch < 3 && (e.status === 409 || e.status === 422)) { await liesBaum(); continue; }
        throw e;
      }
    }
    uebernimm(pfad, vorher, ergebnis, sha);
    return;
  }
}

async function ladeHoch(pfad, d) {
  const sha = baum.get(pfad);
  if (d.weg) {
    if (sha) await frage(adresse(pfad), { methode: 'DELETE', daten: { message: `Schule: ${pfad.split('/').slice(1).join('/')} gelöscht`, sha, branch: zweig() } }).catch(e => { if (e.status !== 404) throw e; });
    baum.delete(pfad);
  } else if (!sha) {
    const a = await frage(adresse(pfad), { methode: 'PUT', daten: { message: `Schule: ${pfad.split('/').slice(1).join('/')}`, content: alsBase64(new Uint8Array(d.puffer)), branch: zweig() } });
    baum.set(pfad, a.content.sha);
  }
  await fertigDatei(pfad, d);
}

const ohneNetz = e => e instanceof TypeError || e.name === 'TimeoutError' || e.name === 'AbortError';
export const fehlerText = e =>
  e.status === 401 ? 'GitHub-Schlüssel ungültig oder abgelaufen' :
  e.status === 403 ? 'Der Schlüssel darf hier nicht schreiben (Contents: Read and write)' :
  e.status === 404 ? 'Repo nicht gefunden – hat der Schlüssel Zugriff auf „zentrale“?' :
  ohneNetz(e) ? 'Keine Verbindung' : e.message;

let laeuft = null, nochmal = false;
export function gleicheAlles() {
  if (!schluessel()) { melde('aus'); return Promise.resolve(); }
  if (laeuft) { nochmal = true; return laeuft; }
  laeuft = (async () => {
    melde('laeuft');
    const fehler = [];
    const sammle = async f => { try { await f(); } catch (e) { if (ohneNetz(e) || e.status === 401) throw e; fehler.push(e); } };
    try {
      await liesBaum();
      // Erst die Dateien, dann die Verzeichnisse: So zeigt ein Verzeichnis nie auf etwas, das noch fehlt.
      for (const p of await offeneDateien()) await sammle(() => nacheinander(async () => { const d = await offeneDatei(p); if (d) await ladeHoch(p, d); }));
      const offeneT = await offeneTafeln();
      for (const p of new Set([...FESTE, ...bekannt().filter(p => !istTafel(p)), ...offeneT])) await sammle(() => gleicheAb(p));
      if (fehler.length) melde('fehler', fehlerText(fehler[0])); else melde('gut');
    } catch (e) { melde(ohneNetz(e) ? 'offline' : 'fehler', fehlerText(e)); }
  })().finally(() => {
    laeuft = null;
    if (nochmal) { nochmal = false; setTimeout(gleicheAlles, 500); }
  });
  return laeuft;
}

/** Whiteboard öffnen: erst der Stand vom Gerät, dann (falls in der Zentrale neuer) der von dort. */
export async function holeTafel(pfad) {
  await oeffne(pfad);
  const neuer = baum.get(pfad) && baum.get(pfad) !== holeSha(pfad);
  if (neuer && schluessel()) await Promise.race([gleicheAb(pfad), new Promise(ok => setTimeout(ok, hole(pfad).seiten.length ? 2500 : 12000))]).catch(e => console.warn('Whiteboard', e));
  return hole(pfad);
}

/** Schlüssel ausprobieren, bevor er gespeichert wird. */
export async function pruefeSchluessel(t, repo = zentrale()) {
  const r = await frage(`/repos/${repo}`, { mit: t });
  if (r.private === false) throw new Error('Dieses Repo ist öffentlich. Schulsachen gehören nur in ein privates.');
  if (r.permissions && !r.permissions.push) throw new Error('Der Schlüssel darf nur lesen. Er braucht „Contents: Read and write“.');
}

let uhr;
/** Bald abgleichen. Whiteboards sammeln länger, damit nicht jeder Strich ein Commit wird. */
export const bald = (ms = 4000) => { clearTimeout(uhr); uhr = setTimeout(gleicheAlles, ms); };
export function starteSync() {
  let bis = 0;
  beiAenderung((pfad, quelle) => {
    if (quelle !== 'hier' || !schluessel()) return;
    const ms = istTafel(pfad) ? 45e3 : 4000, jetzt = Date.now();
    if (bis > jetzt && bis < jetzt + ms) return;      // es ist schon ein früherer Abgleich gestellt
    bis = jetzt + ms;
    bald(ms);
  });
  setInterval(() => { if (!document.hidden) gleicheAlles(); }, 5 * 60e3);
  let zuletzt = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (bis > Date.now()) gleicheAlles(); zuletzt = Date.now(); }
    else if (Date.now() - zuletzt > 20e3) gleicheAlles();
  });
  addEventListener('online', gleicheAlles);
  return gleicheAlles();
}
