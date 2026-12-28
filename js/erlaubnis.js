// Fenster „Mikrofon erlauben“ und „Kamera erlauben“ mit den genauen Schritten. Das Fragen selbst steht in mikro.js.
import { html, ICON } from './hilfe.js';
import { blatt } from './blatt.js';

const iPhone = () => /iPhone/.test(navigator.userAgent), apple = () => iPhone() || /iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const geraetName = () => (iPhone() ? 'iPhone' : 'iPad');
let offen = null;
/**
 * Fenster „Mikrofon erlauben“. was: 'Mikrofon' | 'Kamera'. art: siehe ErlaubnisFehler in mikro.js.
 * nochmal() läuft direkt im Antippen, damit iOS wieder fragt. statt: { text, tu } = Weg ohne Erlaubnis.
 */
export function erlaubnisBlatt(was, { art = 'nein', nochmal, statt } = {}) {
  offen?.zu();
  const fest = art === 'gesperrt' || !nochmal, app = navigator.standalone === true, wofuer = was === 'Kamera' ? 'Ohne Kamera kannst du hier kein Blatt fotografieren.' : 'Ohne Mikrofon hört die App dich nicht.';
  const schritte = !apple() ? [`Tipp neben der Adresse auf das Symbol für die Website-Einstellungen.`, `Stell ${was} auf „Zulassen“.`]
    : [
      app ? 'Schließ die App ganz: vom unteren Rand hochwischen, „Schule“ nach oben wegschieben. Dann neu öffnen und noch einmal versuchen.' : 'Lade die Seite neu und versuch es noch einmal.',
      html`Kommt keine Frage: Öffne <b>Einstellungen › Apps › Safari › ${was}</b> und wähl „Fragen“. Danach die App noch einmal schließen und öffnen.`,
      html`Prüf auch <b>Einstellungen › Bildschirmzeit › Beschränkungen</b>. Dort darf ${was === 'Kamera' ? 'die Kamera' : 'das Mikrofon'} nicht gesperrt sein.`,
    ];
  const b = offen = blatt({
    titel: `${was} erlauben`, art: 'erlaubnis', beimZu: () => { if (offen === b) offen = null; },
    inhalt: html`<div class="erlkopf"><span class="erlbild">${was === 'Kamera' ? ICON.kamera : ICON.mikro}</span><p><b>${fest && nochmal ? `Dein ${apple() ? geraetName() : 'Browser'} fragt gerade nicht noch einmal` : wofuer}</b><small>${!nochmal ? 'Erlaube sie so, dann tipp noch einmal auf das Kamerazeichen.' : fest ? wofuer : art === 'stumm' ? 'Auf die Frage kam keine Antwort. Versuch es noch einmal.' : 'Tipp auf „Nochmal fragen“ und dann auf „Erlauben“.'}</small></p></div>
      ${nochmal ? html`<button class="knopf blau" data-nochmal>${was === 'Kamera' ? 'Kamera öffnen' : 'Nochmal fragen'}</button>` : ''}${statt ? html`<button class="knopf zweit" data-statt>${statt.text}</button>` : ''}
      <details class="karte erlhilfe" ${fest ? 'open' : ''}><summary><b>So geht es wieder</b>${ICON.rechts}</summary><ol>${schritte.map(x => html`<li>${x}</li>`)}</ol>
      ${apple() && app ? html`<p class="hinweis">Hilft alles nicht: App vom Home-Bildschirm löschen und in Safari neu hinzufügen. <b>Vorher unbedingt in den Einstellungen der App abgleichen</b>, denn dabei wird ihr Speicher gelöscht. Beide Schlüssel trägst du danach neu ein.</p>` : ''}</details>`,
  });
  b.el.addEventListener('click', e => {
    if (e.target.closest('[data-nochmal]')) { b.zu(); nochmal(); }
    if (e.target.closest('[data-statt]')) { b.zu(); statt.tu(); }
  });
  return b;
}
