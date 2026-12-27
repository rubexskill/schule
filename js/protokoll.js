// Fehlerprotokoll: die letzten 20 Fehler mit Uhrzeit und Grund, nur auf diesem Gerät. Zu sehen in den Einstellungen.
// Nie drin: Schlüssel, Inhalte, Dateinamen. Deshalb kommen fremde Fehlertexte nur hinein, wenn sie von uns oder als fester Code kommen.
import { geraet } from './speicher.js';

const MAX = 20;
export const saeubere = t => String(t ?? '').replace(/AIza[\w-]{10,}|github_pat_\w+|gh[a-z]_\w{10,}|key=[^&\s]+/g, '•••').replace(/\b[\w-]{36,}\b/g, '•••').replace(/(https?|wss?|blob):\S+/g, '(Adresse)').replace(/\s+/g, ' ').trim().slice(0, 180);
export function protokolliere(wo, grund) {
  const l = protokoll(), e = { zeit: new Date().toISOString(), wo: saeubere(wo), grund: saeubere(grund) }, vor = l[0];
  // Derselbe Fehler mehrmals hintereinander: eine Zeile mit Anzahl
  if (vor && vor.wo === e.wo && vor.grund === e.grund) l[0] = { ...e, mal: (vor.mal ?? 1) + 1 }; else l.unshift(e);
  geraet.setze('protokoll', l.slice(0, MAX));
}
export const protokoll = () => { const l = geraet.hole('protokoll', []); return Array.isArray(l) ? l : []; };
export const leereProtokoll = () => geraet.setze('protokoll', null);

/** Unerwartete Fehler im Programm: nur Art und Stelle, der Text könnte Inhalte enthalten. */
export function unerwartet(e) {
  const x = e?.reason ?? e?.error ?? e, ort = /([\w-]+\.m?js):(\d+)/.exec(x?.stack ?? '') ?? [];
  protokolliere('Programm', `${x?.name ?? 'Fehler'}${ort[1] ? ` in ${ort[1]}, Zeile ${ort[2]}` : ''}`);
}

// ── Abstürze ──────────────────────────────────────────────
// iOS schließt eine Web-App ohne jede Meldung, wenn ihr der Speicher ausgeht. Darum merkt sich die App, woran sie gerade sitzt.
/** Rückgabe: { stand(text), ende() }. id = woran, damit nach einem Absturz nicht dasselbe von vorn losgeht. */
export function arbeite(was, id = was) {
  const setze = v => { const a = geraet.hole('arbeit', {}); if (v) a[id] = v; else delete a[id]; geraet.setze('arbeit', Object.keys(a).length ? a : null); };
  setze({ was });
  return { stand: text => setze({ was, text }), ende: () => setze(null) };
}
/** Beim Start: Was lief noch, als die App das letzte Mal zuging? → [[id, text]] */
export function abgebrochen() {
  const a = Object.entries(geraet.hole('arbeit', {}) ?? {});
  geraet.setze('arbeit', null);
  for (const [, v] of a) protokolliere(v.was, `App ging währenddessen zu${v.text ? ` (${v.text})` : ''}. Abgestürzt, neu geladen oder weggewischt`);
  return a;
}
