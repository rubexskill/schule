// Wege durch die App stehen hinter dem # in der Adresse. Das Dashboard verlinkt genau darauf:
//   #fach=info   #klausur=<id>   #hausaufgabe=<id>
// Intern dazu: #fach=info&ordner   #fach=info&arbeit=<klausur-id>   #fach=info&test   #fach=englisch&vokabeln   #fach=info&tafel=<id>   #fach=info&erklaerung=<thema-id>&k=<klausur-id>   #fach=info&probe=<id>&k=<klausur-id>
import { fach, fachVon, istVokabelTest } from './faecher.js';
import { hole, SCHULE } from './speicher.js';
import { klausur } from './lernen.js';

export function liesWeg(hash = location.hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const start = { seite: 'start', tiefe: 0 };
  if (p.has('klausur')) {
    const k = klausur(p.get('klausur')), f = k && fachVon(k.fach);
    if (!f) return { ...start, fehlt: 'klausur', id: p.get('klausur') };
    return { umleiten: istVokabelTest(k) ? `fach=${f.id}&vokabeln` : `fach=${f.id}&${k.art === 'test' ? 'test' : 'arbeit'}=${encodeURIComponent(k.id)}` };
  }
  if (p.has('hausaufgabe')) {
    const h = hole(SCHULE).hausaufgaben.find(x => x.id === p.get('hausaufgabe')), f = h && fachVon(h.fach);
    if (!f) return { ...start, fehlt: 'hausaufgabe', id: p.get('hausaufgabe') };
    return { seite: 'tafel', fach: f.id, hausaufgabe: h.id, tiefe: 3 };
  }
  const f = fach(p.get('fach')) ?? fachVon(p.get('fach'));
  if (!f) return start;
  const w = { fach: f.id, tiefe: 2 };
  if (p.has('tafel')) return { ...w, seite: 'tafel', tafel: p.get('tafel'), session: p.has('session'), thema: p.get('thema') ?? '', klausur: p.get('k') ?? '', modus: p.get('modus') ?? '', blatt: p.get('blatt') ?? '', versuch: p.get('versuch') ?? '', aufgabe: p.get('aufgabe') ?? '', tiefe: 3 };
  if (p.has('probe')) return { ...w, seite: 'probe', probe: p.get('probe'), klausur: p.get('k') ?? '', art: p.has('test') ? 'test' : 'klausur', versuch: p.get('versuch') ?? '', tiefe: 3 };
  if (p.has('ordner')) return { ...w, seite: 'ordner', eintrag: p.get('ordner') };
  if (p.has('erklaerung')) return { ...w, seite: 'erklaeren', thema: p.get('erklaerung'), klausur: p.get('k') ?? '', art: p.has('test') ? 'test' : 'klausur', tiefe: 3 };
  if (p.has('arbeit') || p.has('test')) return { ...w, seite: 'vorbereiten', art: p.has('test') ? 'test' : 'klausur', klausur: p.get('arbeit') || p.get('test') || '' };
  if (p.has('vokabeln') && f.id === 'englisch') return { ...w, seite: 'vokabeln' };
  return { seite: 'fach', fach: f.id, tiefe: 1 };
}

let schritte = 0;
export function geh(ziel, { ersetzen = false } = {}) {
  const url = ziel ? '#' + ziel : location.pathname + location.search;
  if (ersetzen) history.replaceState(null, '', url); else { history.pushState(null, '', url); schritte++; }
  dispatchEvent(new Event('hashchange'));
}
addEventListener('popstate', () => { schritte = Math.max(0, schritte - 1); });
/** Zurück: eine Ebene höher. Kam man direkt über einen Link herein, geht es zur Fach-Seite bzw. zum Start. */
export function zurueck() {
  if (schritte > 0) return history.back();
  const w = liesWeg();
  geh(w.fach && w.seite !== 'fach' ? `fach=${w.fach}` : '', { ersetzen: true });
}
