// Mikrofon und Kamera: fragen, nach einem „Nein“ noch einmal fragen, und wenn iOS nicht mehr fragt, genau sagen, was zu tun ist.
//
// Wie sich iOS verhält (geprüft 28.12.2026, Quellen in FORTSCHRITT.md): Nach einem „Nicht erlauben“ zeigt WebKit die Frage nur dann wieder,
// wenn der Aufruf direkt aus einem Antippen kommt. Kommt er später (nach einem Nachladen oder Warten), lehnt es sofort und stumm ab.
// Deshalb ruft bitteUm() immer ohne vorheriges Warten auf. In Apps vom Home-Bildschirm gilt die Antwort nur, bis die App zugeht.
import { html, ICON } from './hilfe.js';
import { blatt } from './blatt.js';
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

const iPhone = () => /iPhone/.test(navigator.userAgent), apple = () => iPhone() || /iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const geraetName = () => (iPhone() ? 'iPhone' : 'iPad');
let offen = null;
/**
 * Fenster „Mikrofon erlauben“. was: 'Mikrofon' | 'Kamera'. art: siehe ErlaubnisFehler.
 * nochmal() läuft direkt im Antippen, damit iOS wieder fragt. statt: { text, tu } = Weg ohne Erlaubnis.
 */
export function erlaubnisBlatt(was, { art = 'nein', nochmal, statt } = {}) {
  offen?.zu();
  const fest = art === 'gesperrt', app = navigator.standalone === true, wofuer = was === 'Kamera' ? 'Ohne Kamera kannst du hier kein Blatt fotografieren.' : 'Ohne Mikrofon hört die App dich nicht.';
  const schritte = !apple() ? [`Tipp neben der Adresse auf das Symbol für die Website-Einstellungen.`, `Stell ${was} auf „Zulassen“.`]
    : [
      app ? 'Schließ die App ganz: vom unteren Rand hochwischen, „Schule“ nach oben wegschieben. Dann neu öffnen und noch einmal versuchen.' : 'Lade die Seite neu und versuch es noch einmal.',
      html`Kommt keine Frage: Öffne <b>Einstellungen › Apps › Safari › ${was}</b> und wähl „Fragen“. Danach die App noch einmal schließen und öffnen.`,
      html`Prüf auch <b>Einstellungen › Bildschirmzeit › Beschränkungen</b>. Dort darf ${was} nicht gesperrt sein.`,
    ];
  const b = offen = blatt({
    titel: `${was} erlauben`, art: 'erlaubnis', beimZu: () => { if (offen === b) offen = null; },
    inhalt: html`<div class="erlkopf"><span class="erlbild">${was === 'Kamera' ? ICON.kamera : ICON.mikro}</span><p><b>${fest ? `Dein ${apple() ? geraetName() : 'Browser'} fragt gerade nicht noch einmal` : wofuer}</b><small>${fest ? wofuer : art === 'stumm' ? 'Auf die Frage kam keine Antwort. Versuch es noch einmal.' : 'Tipp auf „Nochmal fragen“ und dann auf „Erlauben“.'}</small></p></div>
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
