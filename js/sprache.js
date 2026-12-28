// Spracherkennung (Web Speech API, Deutsch). Auf manchen iPads geht sie in der Home-Bildschirm-App nicht –
// dann melden wir das und zeigen ein Textfeld für die Diktierfunktion der Tastatur.
import { erlaubnisBlatt } from './erlaubnis.js';
import { meldung } from './blatt.js';

const Erkennung = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const kannSprache = () => !!Erkennung;
const START = 20e3, STILLE = 25e3;       // so lange darf die Frage nach dem Mikrofon dauern, so lange darf niemand etwas sagen

/**
 * Startet die Aufnahme. zwischen(text) kommt laufend, fertig({ text, fehler }) genau einmal, auch wenn Safari sich nie meldet.
 * Rückgabe: stopp() beendet und liefert den Text noch aus.
 */
export function hoereZu({ zwischen, fertig, sprache = 'de-DE' }) {
  const r = new Erkennung(), t0 = performance.now();
  r.lang = sprache;
  r.continuous = true;
  r.interimResults = true;
  let text = '', fehler = null, zu = false, uhr;
  const ende = () => { if (zu) return; zu = true; clearTimeout(uhr); document.removeEventListener('visibilitychange', weg); fertig({ text: text.trim(), fehler, sofort: performance.now() - t0 < 400 }); };
  const abbruch = () => { try { r.abort(); } catch { /* egal */ } ende(); };
  const stopp = () => { try { r.stop(); } catch { /* lief nicht mehr */ } clearTimeout(uhr); uhr = setTimeout(abbruch, 2500); };   // Safari meldet das Ende manchmal nicht
  const weg = () => { if (document.hidden) stopp(); };
  uhr = setTimeout(() => { fehler = 'stumm'; abbruch(); }, START);
  r.onstart = r.onaudiostart = () => { if (zu) return; clearTimeout(uhr); uhr = setTimeout(stopp, STILLE); };
  r.onresult = e => { if (zu) return; clearTimeout(uhr); uhr = setTimeout(stopp, STILLE); text = [...e.results].map(x => x[0].transcript.trim()).join(' '); zwischen(text); };
  r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') fehler = e.error; };
  r.onend = ende;
  document.addEventListener('visibilitychange', weg);
  try { r.start(); } catch (e) { fehler = e.name; ende(); }
  return stopp;
}

/** Warum ging es nicht, und wie geht es weiter? nochmal() läuft direkt im Antippen, damit iOS wieder nach dem Mikrofon fragt. */
export function sprachFehler({ fehler, sofort }, nochmal, statt) {
  if (fehler === 'not-allowed') return erlaubnisBlatt('Mikrofon', { art: sofort ? 'gesperrt' : 'nein', nochmal, statt });
  if (fehler === 'network') return meldung('Die Spracherkennung braucht Internet.', null, 5000);
  if (fehler === 'service-not-allowed') return meldung('Die Spracherkennung ist aus. Schalte in den Einstellungen unter Allgemein › Tastatur die Diktierfunktion ein.', { text: 'Nochmal', tu: nochmal }, 12000);
  meldung(fehler === 'stumm' ? 'Das Mikrofon hat sich nicht gemeldet.' : 'Sprechen ging gerade nicht.', { text: 'Nochmal', tu: nochmal }, 8000);
}
