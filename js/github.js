// Zugriff auf die GitHub-API. Der Zugangsschlüssel liegt nur im Gerät (localStorage) und geht nur an api.github.com.
import { geraet } from './speicher.js';
import { alsBase64 } from './hilfe.js';

const API = 'https://api.github.com';
/** Eigener Schlüssel, sonst der vom Dashboard (falls die Apps sich auf diesem Gerät den Speicher teilen). */
export const schluessel = () => geraet.hole('token', '') || (geraet.hole('ohneDashboard') ? '' : geraet.vomDashboard('token'));
export const zentrale = () => geraet.hole('repo', '') || geraet.vomDashboard('repo') || 'rubexskill/zentrale';
export const zweig = () => geraet.hole('zweig', '') || geraet.vomDashboard('zweig') || 'main';

export class GitHubFehler extends Error {
  constructor(status, text) { super(text); this.status = status; }
}

/** offen: Repo ist evtl. öffentlich und vom Schlüssel nicht erfasst → notfalls ohne Schlüssel fragen. */
export async function frage(pfad, { methode = 'GET', daten, offen = false, art = 'application/vnd.github+json', mit = schluessel(), roh = false } = {}) {
  const rufe = t => fetch(API + pfad, {
    method: methode,
    // Ohne Zeitlimit bliebe der Abgleich nach einem Netzwechsel für immer bei „Gleicht ab …“ stehen
    signal: AbortSignal.timeout(roh || (daten && JSON.stringify(daten).length > 2e5) ? 180e3 : 30e3),
    cache: 'no-store',
    headers: {
      Accept: art,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(t && { Authorization: 'Bearer ' + t }),
      ...(daten && { 'Content-Type': 'application/json' }),
    },
    body: daten && JSON.stringify(daten),
  });
  let a = await rufe(mit);
  if (offen && mit && [401, 403, 404].includes(a.status)) a = await rufe('');
  if (!a.ok) throw new GitHubFehler(a.status, (await a.json().catch(() => ({}))).message ?? 'GitHub antwortet mit ' + a.status);
  return art.includes('raw') ? (roh ? a.arrayBuffer() : a.text()) : a.json();
}

export const inBase64 = text => alsBase64(new TextEncoder().encode(text));
