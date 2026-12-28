// Tippen und langes Drücken zentral: data-akt="name" → aktionen.name(el, e), data-halten="name" → gehalten.name(el, x, y)
import { vibriere } from './hilfe.js';

export const aktionen = {};
export const gehalten = {};

let letzte = { was: '', zeit: 0 };
let sperre = 0; // nach langem Drücken den folgenden Klick schlucken
export const schluckeKlick = () => { sperre = Date.now() + 700; };

let taub = 0, tipp = [-99, -99], taubOrt = tipp;
/** Gerade ist ein Fenster zugegangen: Der zweite Tipp eines Doppeltipps an derselben Stelle darf nicht auf die Seite darunter fallen. */
export const kurzTaub = () => { taub = performance.now() + 300; taubOrt = tipp; };

document.addEventListener('click', e => {
  const ort = [e.clientX, e.clientY];
  if (e.isTrusted && performance.now() < taub && Math.hypot(ort[0] - taubOrt[0], ort[1] - taubOrt[1]) < 30) { e.preventDefault(); e.stopPropagation(); return; }
  tipp = ort;
  if (Date.now() < sperre) { sperre = 0; e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest('[data-akt]');
  const f = el && !el.closest('.geht') && aktionen[el.dataset.akt];
  if (!f) return;
  if (el.tagName !== 'A') e.preventDefault();
  // Doppelt getippt ist einmal gemeint: sonst öffnet sich dasselbe Fenster zweimal
  const was = JSON.stringify(el.dataset), jetzt = performance.now();
  if (was === letzte.was && jetzt - letzte.zeit < 320) return;
  letzte = { was, zeit: jetzt };
  // Klappt ein nachgeladener Teil nicht (offline, neue Version), soll der Knopf nicht einfach stumm bleiben
  new Promise(ok => ok(f(el, e))).catch(x => { console.warn(x); dispatchEvent(new CustomEvent('aktfehler', { detail: x })); });
}, true);

let uhr = null, start = null, lang = false;
const ab = () => { clearTimeout(uhr); uhr = null; };
document.addEventListener('pointerdown', e => {
  sperre = 0;
  lang = false;
  const el = e.target.closest?.('[data-halten]');
  if (!el || !e.isPrimary || e.button) return;
  start = [e.clientX, e.clientY];
  ab();
  uhr = setTimeout(() => { uhr = null; lang = true; schluckeKlick(); vibriere(12); gehalten[el.dataset.halten]?.(el, ...start); }, 480);
});
document.addEventListener('pointermove', e => { if (uhr && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 9) ab(); });
// Auch wer sehr lange drückt: Das Loslassen darf das Menü nicht gleich wieder schließen.
document.addEventListener('pointerup', () => { ab(); if (lang) { lang = false; schluckeKlick(); } });
document.addEventListener('pointercancel', ab);
document.addEventListener('contextmenu', e => {
  if (e.target.closest?.('input,textarea')) return;
  e.preventDefault();
  // Rechtsklick mit Maus = langes Drücken
  const el = e.target.closest?.('[data-halten]');
  if (el && e.pointerType === 'mouse') { ab(); gehalten[el.dataset.halten]?.(el, e.clientX, e.clientY); }
});
