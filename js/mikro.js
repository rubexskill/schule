// Mikrofon und Kamera: fragen, nach einem „Nein“ noch einmal fragen, und wenn iOS nicht mehr fragt, genau sagen, was zu tun ist.
//
// Wie sich iOS verhält (geprüft 28.12.2026, Quellen in FORTSCHRITT.md): Nach einem „Nicht erlauben“ zeigt WebKit die Frage nur dann wieder,
// wenn der Aufruf direkt aus einem Antippen kommt. Kommt er später (nach einem Nachladen oder Warten), lehnt es sofort und stumm ab.
// Deshalb ruft bitteUm() immer ohne vorheriges Warten auf. In Apps vom Home-Bildschirm gilt die Antwort nur, bis die App zugeht.
import { protokolliere } from './protokoll.js';

export class TonFehler extends Error {}
/** art: 'nein' = gerade abgelehnt, 'gesperrt' = iOS hat gar nicht gefragt, 'stumm' = keine Antwort auf die Frage */
export class ErlaubnisFehler extends TonFehler { constructor(art) { super('Das Mikrofon ist nicht erlaubt.'); this.art = art; } }

const FRIST = 60e3, OHNE_FRAGE = 400;       // schneller als 0,4 s hat kein Mensch „Nicht erlauben“ getippt
const gestoppt = s => s?.getTracks().forEach(t => t.stop());

/** Muss ohne await davor direkt im Antippen laufen. → Promise<MediaStream> */
export function bitteUm(audio) {
  if (!navigator.mediaDevices?.getUserMedia) return Promise.reject(new TonFehler('Dieser Browser kann das Mikrofon nicht benutzen.'));
  const t0 = performance.now();
  return new Promise((ok, nein) => {
    let zu = false;
    const uhr = setTimeout(() => { zu = true; protokolliere('Mikrofon', 'Keine Antwort auf die Frage nach dem Mikrofon'); nein(new ErlaubnisFehler('stumm')); }, FRIST);
    navigator.mediaDevices.getUserMedia({ audio }).then(s => { clearTimeout(uhr); if (zu) gestoppt(s); else ok(s); }, e => {
      clearTimeout(uhr);
      if (zu) return;
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') { const art = performance.now() - t0 < OHNE_FRAGE ? 'gesperrt' : 'nein'; protokolliere('Mikrofon', art === 'nein' ? 'Nicht erlaubt' : 'iOS hat ohne Frage abgelehnt'); return nein(new ErlaubnisFehler(art)); }
      protokolliere('Mikrofon', e.name);
      nein(new TonFehler(e.name === 'NotFoundError' ? 'Kein Mikrofon gefunden.' : 'Das Mikrofon lässt sich gerade nicht benutzen. Läuft noch ein Anruf?'));
    });
  });
}
