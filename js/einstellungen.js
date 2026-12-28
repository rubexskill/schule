// Einstellungen: GitHub-Schlüssel, Gemini-Schlüssel, Lehrer, Fächer
import { html, $, ICON } from './hilfe.js';
import { geraet, hole, setze, ANSICHT } from './speicher.js';
import { schluessel, zentrale } from './github.js';
import { zustand, beiZustand, gleicheAlles, pruefeSchluessel, fehlerText } from './sync.js';
import { wannWar, uhr } from './zeit.js';
import { aktionen } from './akt.js';
import { blatt, meldung } from './blatt.js';
import { liveHeute, anfragenHeute } from './zaehler.js';
import { protokoll, leereProtokoll } from './protokoll.js';
import { FAECHER, sichtbar, zeigeFach } from './faecher.js';
import { VERSION } from './version.js';
import { masseText } from './hoehe.js';

const TOKEN_SEITE = 'https://github.com/settings/personal-access-tokens/new?name=Schule&description=Schul-App+auf+dem+iPad&target_name=rubexskill&expires_in=365&contents=write';
const GEMINI_SEITE = 'https://aistudio.google.com/apikey';
export const STIMMEN = [['Kore', 'Kore'], ['Aoede', 'Aoede'], ['Leda', 'Leda'], ['Puck', 'Puck'], ['Charon', 'Charon'], ['Orus', 'Orus']];

const stand = () => { const z = zustand.zeit && new Date(zustand.zeit), w = z ? (wannWar(z) === 'heute' ? uhr(z) : wannWar(z)) : ''; return { aus: '', laeuft: 'Gleicht ab …', gut: `Abgeglichen ${w}`, offline: 'Offline', fehler: zustand.text }[zustand.art]; };

const zahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
let offen = null;
beiZustand(() => offen?.sanft());
aktionen.einstellungen = () => {
  if (offen) return;
  let stunden = 0, testet = false;
  offen = blatt({
    titel: 'Einstellungen', dateien: [ANSICHT], beimZu: () => { offen = null; },
    inhalt: () => {
      const da = !!schluessel(), g = !!geraet.hole('gemini'), geteilt = da && !geraet.hole('token'), A = hole(ANSICHT).ansicht, L = liveHeute(), N = anfragenHeute(), P = protokoll();
      return html`<h3>Verbindung zur Zentrale</h3>
        ${da ? html`<div class="gruppe"><div class="gzl"><span class="links">Verbunden<small>${stand()}${geteilt ? ' · Schlüssel vom Dashboard' : ''}</small></span></div>
            <button class="gzl" data-jetzt><span class="links blautext">Jetzt abgleichen</span></button>
            <button class="gzl" data-raus><span class="links rottext">GitHub-Schlüssel entfernen</span></button></div>`
        : html`<form data-token class="schluesselform"><p class="hinweis">1. Tipp auf „Schlüssel holen“ und melde dich bei GitHub an.<br>2. Bei „Repository access“ wähle „Only select repositories“ und dann nur <b>zentrale</b>.<br>3. Bei „Permissions“ muss „Contents“ auf „Read and write“ stehen.<br>4. Ganz unten „Generate token“, dann kopieren und hier einfügen.</p>
            <a class="knopf zweit" href="${TOKEN_SEITE}" target="_blank" rel="noopener">Schlüssel holen ›</a>
            <input class="eingabe" type="password" name="token" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="GitHub-Schlüssel">
            <p class="hinweis fehler" data-fehler hidden></p><button class="knopf blau">Verbinden</button>
            <p class="hinweis">Du kannst denselben Schlüssel wie im Dashboard nehmen.</p></form>`}
        <h3>KI-Lehrer (Gemini)</h3>
        ${g ? html`<div class="gruppe"><div class="gzl"><span class="links">Schlüssel eingetragen<small>${hinweisGemini()}</small></span></div>
            ${geraet.hole('ohneLive') ? '' : html`<div class="gzl" data-live><span class="links">Live heute<small>${zahl(L.verbindungen, 'Verbindung', 'Verbindungen')}, ${zahl(L.antworten, 'Antwort', 'Antworten')} · neu ab ${uhr(new Date(L.neuAb))}</small></span><span class="rechts">noch ${L.rest} von ${L.von}</span></div>`}
            <div class="gzl" data-normal><span class="links">Andere Anfragen heute<small>${N.modelle.length ? N.modelle.map(m => `${m.name}: ${m.n}, noch etwa ${m.rest}`).join(' · ') : 'Lesen, Themenliste, Auswertung'}</small></span><span class="rechts">${N.summe}</span></div>
            ${stunden ? html`<button class="gzl" data-auswerten><span class="links blautext">${zahl(stunden, 'Stunde', 'Stunden')} noch auswerten<small>Eine Anfrage pro Stunde</small></span></button>` : ''}
            <button class="gzl" data-gtest><span class="links blautext">Verbindung testen</span></button>
            <button class="gzl" data-graus><span class="links rottext">Gemini-Schlüssel entfernen</span></button></div>`
        : html`<form data-gemini class="schluesselform"><p class="hinweis">1. Tipp auf „Schlüssel holen“ und melde dich mit deinem Google-Konto an.<br>2. Tipp auf „Create API key“ und kopier den Schlüssel.<br>3. Hier einfügen. Kein Abrechnungskonto verknüpfen, dann bleibt es kostenlos.</p>
            <a class="knopf zweit" href="${GEMINI_SEITE}" target="_blank" rel="noopener">Schlüssel holen ›</a>
            <input class="eingabe" type="password" name="gemini" placeholder="Gemini-Schlüssel" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Gemini-Schlüssel">
            <p class="hinweis fehler" data-fehler hidden></p><button class="knopf blau">Eintragen</button></form>`}
        <p class="hinweis">Beide Schlüssel liegen nur auf diesem Gerät. Nie in einen Chat schicken. An Google gehen nur Schulsachen: Ordner, Whiteboard und was du sagst.</p>
        <h3>Lehrer</h3>
        <div class="feld"><span>Stimme</span><div class="auswahl" data-geraet="stimme">${STIMMEN.map(([k, t]) => html`<button type="button" data-wert="${k}" aria-pressed="${(geraet.hole('stimme') || 'Kore') === k ? 'true' : 'false'}">${t}</button>`)}</div></div>
        <div class="gruppe"><label class="gzl"><span class="links">Gründlich nachdenken<small>Genauer beim Rechnen, antwortet dafür etwas langsamer</small></span><input class="schalter" type="checkbox" role="switch" name="gruendlich" ${geraet.hole('gruendlich') ? 'checked' : ''}></label>
          <label class="gzl"><span class="links">Live-Gespräch<small>Aus: Du sprichst, nach einer kurzen Pause antwortet der Lehrer</small></span><input class="schalter" type="checkbox" role="switch" name="live" ${geraet.hole('ohneLive') ? '' : 'checked'}></label>
          ${geraet.hole('ohneLive') ? '' : html`<label class="gzl"><span class="links">Neueres Sprachmodell zuerst<small>Klingt natürlicher, wird nach ein paar Minuten aber oft unverständlich</small></span><input class="schalter" type="checkbox" role="switch" name="liveNeu" ${geraet.hole('liveNeu') ? 'checked' : ''}></label>`}</div>
        <h3>Vokabeln</h3><div class="feld"><span>Neue pro Tag</span><div class="auswahl" data-ansicht="vokabelnNeu">${[5, 10, 15, 20].map(n => html`<button type="button" data-wert="${n}" aria-pressed="${(A.vokabelnNeu ?? 10) === n ? 'true' : 'false'}">${n}</button>`)}</div></div>
        <h3>Fächer</h3><div class="gruppe">${FAECHER.map(f => html`<label class="gzl"><i class="punkt" style="background:${f.farbe}"></i><span class="links">${f.name}</span><input class="schalter" type="checkbox" role="switch" data-fach="${f.id}" ${sichtbar(f) ? 'checked' : ''}></label>`)}</div>
        <h3>Hilfe</h3><div class="gruppe"><button class="gzl" data-protokoll><span class="links">Fehlerprotokoll<small>${P.length ? `Zuletzt ${wannWar(new Date(P[0].zeit)) === 'heute' ? uhr(new Date(P[0].zeit)) : wannWar(new Date(P[0].zeit))}: ${P[0].wo}` : 'Keine Fehler'}</small></span><span class="rechts">${P.length || ''}</span></button></div>
        <p class="hinweis mittig">Schule · Version ${VERSION}<br><small>${masseText()}</small></p>`;
    },
  });
  const b = offen;
  import('./auswerten.js').then(m => m.offeneStunden()).then(l => { if (l.length && b.el.isConnected) { stunden = l.length; b.sanft(); } }).catch(() => {});
  b.el.addEventListener('click', async e => {
    const w = e.target.closest('[data-wert]');
    if (w) {
      const box = w.parentElement;
      if (box.dataset.geraet) geraet.setze(box.dataset.geraet, w.dataset.wert); else setze(ANSICHT, 'ansicht', { ...hole(ANSICHT).ansicht, [box.dataset.ansicht]: Number(w.dataset.wert) });
      return b.neu();
    }
    if (e.target.closest('[data-protokoll]')) return zeigeProtokoll();
    if (e.target.closest('[data-auswerten]')) { b.zu(); return void import('./auswerten.js').then(m => m.holeNach({ jetzt: true })); }
    if (e.target.closest('[data-jetzt]')) gleicheAlles();
    if (e.target.closest('[data-raus]')) { const alt = geraet.hole('token'); geraet.setze('token', null); geraet.setze('ohneDashboard', true); gleicheAlles(); b.neu(); meldung('Schlüssel entfernt. Deine Daten bleiben auf dem Gerät.', { text: 'Rückgängig', tu: () => { if (alt) geraet.setze('token', alt); geraet.setze('ohneDashboard', null); gleicheAlles(); if (b.el.isConnected) b.neu(); } }, 8000); }
    if (e.target.closest('[data-graus]')) { const alt = geraet.hole('gemini'); geraet.setze('gemini', null); b.neu(); meldung('Gemini-Schlüssel entfernt', { text: 'Rückgängig', tu: () => { geraet.setze('gemini', alt); if (b.el.isConnected) b.neu(); } }, 8000); }
    if (e.target.closest('[data-gtest]')) {
      if (testet) return;
      testet = true;
      const k = e.target.closest('[data-gtest]').firstElementChild;
      k.textContent = 'Teste …';
      const { teste } = await import('./gemini.js');
      const t = await teste().then(() => 'Funktioniert ✓', x => x.message);
      testet = false;
      if (k.isConnected) k.textContent = t;
    }
  });
  b.el.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.fach) zeigeFach(t.dataset.fach, t.checked);
    if (t.name === 'gruendlich') geraet.setze('gruendlich', t.checked || null);
    if (t.name === 'live') { geraet.setze('ohneLive', !t.checked || null); b.neu(); }
    if (t.name === 'liveNeu') geraet.setze('liveNeu', t.checked || null);
  });
  b.el.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, fehler = $('[data-fehler]', f), knopf = $('.knopf.blau', f), melde = s => { fehler.textContent = s; fehler.hidden = !s; };
    knopf.disabled = true;
    try {
      if ('token' in f.dataset) {
        const t = f.elements.token.value.trim();
        if (!/^(github_pat_|gh[a-z]_)\w+$/.test(t)) throw new Error('Das sieht nicht nach einem GitHub-Schlüssel aus (fängt mit github_pat_ an).');
        await pruefeSchluessel(t, zentrale()).catch(x => { throw new Error(fehlerText(x)); });
        geraet.setze('token', t); geraet.setze('ohneDashboard', null);
        meldung('Verbunden ✓');
        gleicheAlles();
      } else {
        const t = f.elements.gemini.value.trim();
        if (t.length < 20 || /\s/.test(t)) throw new Error('Das sieht nicht nach einem Gemini-Schlüssel aus.');
        const { teste } = await import('./gemini.js');
        await teste(t);
        geraet.setze('gemini', t);
        meldung('Der Lehrer ist bereit ✓');
      }
      b.neu();
    } catch (x) { melde(x.message); }
    knopf.disabled = false;
  });
};
/** Zum Zeigen oder Kopieren. Schlüssel und Inhalte stehen nie drin (protokoll.js). */
function zeigeProtokoll() {
  const wann = e => new Date(e.zeit).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }), mal = e => (e.mal > 1 ? ` (${e.mal}-mal)` : '');
  const b = blatt({
    titel: 'Fehlerprotokoll', art: 'breit',
    inhalt: () => { const P = protokoll(); return html`${P.length ? html`<button class="knopf blau" data-kopie>Kopieren</button><div class="gruppe">${P.map(e => html`<div class="gzl"><span class="links"><small>${wann(e)} · ${e.wo}${mal(e)}</small>${e.grund}</span></div>`)}</div><button class="knopf zweit" data-leer>Leeren</button>` : html`<p class="leer"><b>Keine Fehler</b>Wenn etwas nicht klappt, steht hier der Grund.</p>`}<p class="hinweis">Die letzten 20 Fehler, nur auf diesem Gerät. Schlüssel und Inhalte stehen nicht drin.</p>`; },
  });
  b.el.addEventListener('click', async e => {
    if (e.target.closest('[data-leer]')) { leereProtokoll(); b.neu(); offen?.neu(); }
    if (e.target.closest('[data-kopie]')) {
      const N = anfragenHeute(), L = liveHeute(), text = [`Schule Version ${VERSION} · ${masseText()}`, `Heute: Live ${L.verbindungen}, andere ${N.modelle.map(m => `${m.modell} ${m.n}`).join(', ') || 0}`, ...protokoll().map(e => `${wann(e)} · ${e.wo}${mal(e)}: ${e.grund}`)].join('\n');
      try { await navigator.clipboard.writeText(text); meldung('Kopiert ✓'); } catch { meldung('Kopieren geht hier nicht. Mach ein Bildschirmfoto.'); }
    }
  });
}
const hinweisGemini = () => {
  const s = Object.entries(geraet.hole('sperren', {})).filter(([, t]) => t > Date.now());
  return s.length ? `Limit bei ${s.length === 1 ? 'einem Modell' : `${s.length} Modellen`}, wieder ab ${uhr(new Date(Math.min(...s.map(x => x[1]))))}` : 'Kostenlose Stufe';
};
