// Der Lehrer am Whiteboard: seine Schriftebene, der Knopf unten rechts und die laufende Stunde
import { $, html, zeige, ICON } from './hilfe.js';
import { erstelleSchrift, ladeKatex } from './schrift.js';
import { hatSchluessel } from './gemini.js';
import { meldung, menue } from './blatt.js';
import { aktionen } from './akt.js';
import { liveHeute } from './zaehler.js';
import { ANSICHT, beiAenderung, geraet } from './speicher.js';
import { quelleAmBrett } from './quelle.js';
import { merke, erledigt } from './weiter.js';
import { ladeErklaerungen, erklaerungZu } from './erklaerungen.js';
import { themenMitStand } from './vorbereitung.js';
import { aufgaben, uebungsziele, alsText, versuch } from './proben.js';
import { richteProbeEin } from './probelauf.js';
import { bereiteTon, verwirfTon } from './ton.js';
import { ErlaubnisFehler } from './mikro.js';
import { erlaubnisBlatt } from './erlaubnis.js';

const TEXTE = { verbindet: 'Verbindet …', erlaubnis: 'Mikrofon erlauben', hoert: 'Hört zu', denkt: 'Denkt nach', spricht: 'Spricht' };

/** Aufgaben aus Probeklausuren, auf die der Lehrer hinarbeitet. Punkte und Ergebnisse gehen nicht mit. */
function zielAufgaben(w, ziel) {
  const themen = themenMitStand(ziel.fach, ziel.klausur);
  if (w.versuch) { const v = versuch(ziel.fach, w.versuch); return v?.aufgaben.map(a => { const e = v.ergebnis?.aufgaben.find(x => x.nr === a.nr); return `Aufgabe ${a.nr}: ${a.frage}\nLösung: ${a.loesung || '(keine)'}${e?.fehler ? `\nDas war falsch oder fehlte: ${e.fehler}` : e ? '\nDas war richtig.' : ''}`; }).join('\n\n'); }
  if (w.aufgabe) { const i = w.aufgabe.lastIndexOf(':'), a = aufgaben(ziel.fach, w.aufgabe.slice(0, i), themen).find(a => a.nr === w.aufgabe.slice(i + 1)); return a && alsText([a]); }
  if (!['ueben', 'quiz', 'erklaeren'].includes(ziel.modus) || !ziel.klausur) return '';
  return alsText(uebungsziele(ziel.fach, themen, ziel.modus === 'quiz' && !themen.some(t => t.titel === ziel.thema) ? '' : ziel.thema));
}

export function richteEin(T, el) {
  const { brett } = T, leiste = $('.lehrerleiste', el), schrift = T.schrift = erstelleSchrift(brett, brett.lehrerebene), quelle = T.quelle = quelleAmBrett(T, el, () => T.leisteZu?.());
  let stunde = null, klein = false, lauf = null, startet = false;
  const mathe = () => brett.seiten.some(s => s.lehrer?.some(e => e.latex || /[$]/.test(e.text ?? '')));
  const zeichne = () => { schrift.zeichne(); };
  zeichne();
  if (mathe() && !globalThis.katex) ladeKatex().then(() => { for (const s of brett.seiten) if (s.lehrer?.length) s.lehrer = s.lehrer.map(e => ({ ...e })); schrift.zeichne(); }, () => {});
  T.nachSetzen = zeichne;
  T.beiAenderung = art => { if (art !== 'striche' && art !== 'bild') zeichne(); stunde?.merkeAenderung(); };
  T.beiAnsicht = ruhe => { if (ruhe) stunde?.merkeAnsicht(); };
  T.leereLehrer = id => schrift.leere(id);
  T.tipp = (s, x, y, e) => {
    const t = schrift.sichtbar && schrift.treffer(s, x, y);
    if (t) menue(e.clientX, e.clientY - 60, 'Vom Lehrer', [{ text: 'Wegwischen', rot: true, tu: () => schrift.entferne([t.id]) }]);
  };
  T.mehrPunkte = [{ icon: ICON.auge, text: () => (schrift.sichtbar ? 'Lehrer-Schrift ausblenden' : 'Lehrer-Schrift zeigen'), tu: () => schrift.zeige(!schrift.sichtbar) }];

  function zeichneLeiste() {
    if (lauf) return;
    if (!stunde) {
      const zeigRest = hatSchluessel() && !geraet.hole('ohneLive'), { rest } = liveHeute();
      return zeige(leiste, html`<button class="schwebt lehrerknopf" data-l="start" aria-label="${zeigRest ? `Lehrer starten, heute noch ${rest} live` : 'Lehrer starten'}">${ICON.hut}<span>Lehrer${zeigRest ? html`<small>noch ${rest} live</small>` : ''}</span>${zeigRest ? html`<b class="lrest ${rest < 4 ? 'knapp' : ''}">${rest}</b>` : ''}</button>`);
    }
    const z = stunde.zustand, stumm = !!stunde.ton?.stumm, da = $('.stunde', leiste);
    // Steht die Leiste schon da, wechselt nur ihr Inhalt. Neu gebaut würde sie bei jedem Zustand einmal zucken.
    if (da) {
      da.dataset.z = stumm && z === 'hoert' ? 'stumm' : z; da.classList.toggle('klein', !!klein);
      $('.orb', da).setAttribute('aria-label', z === 'spricht' ? 'Unterbrechen' : 'Schau aufs Whiteboard');
      const t = $('.ztxt', da), text = stumm && z === 'hoert' ? 'Mikro aus' : TEXTE[z] ?? '', m = $('[data-l=stumm]', da);
      if (t.textContent !== text) t.textContent = text;
      if (m.classList.contains('an') !== stumm) { m.classList.toggle('an', stumm); m.setAttribute('aria-pressed', stumm); m.innerHTML = String(stumm ? ICON.stumm : ICON.mikro); }
      return;
    }
    zeige(leiste, html`<div class="schwebt stunde ${klein ? 'klein' : ''}" data-z="${stumm && z === 'hoert' ? 'stumm' : z}" role="group" aria-label="Laufende Stunde">
      <button class="orb" data-l="orb" aria-label="${z === 'spricht' ? 'Unterbrechen' : 'Schau aufs Whiteboard'}"><i></i></button>
      <span class="ztxt" role="status">${stumm && z === 'hoert' ? 'Mikro aus' : TEXTE[z] ?? ''}</span>
      <button class="wz ${stumm ? 'an' : ''}" data-l="stumm" aria-pressed="${stumm ? 'true' : 'false'}" aria-label="Mikrofon aus">${stumm ? ICON.stumm : ICON.mikro}</button>
      <button class="wz" data-l="ende" aria-label="Stunde beenden">${ICON.zu}</button></div>`);
  }
  let laut = 0, bild = 0;
  const pegel = l => { laut = Math.max(l, laut * .82); bild ||= requestAnimationFrame(() => { bild = 0; leiste.style.setProperty('--laut', laut.toFixed(2)); }); };

  async function starte() {
    if (stunde || startet) return;
    if (!hatSchluessel()) { meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() }); return; }
    if (!navigator.onLine) return meldung('Du bist offline. Der Lehrer braucht Internet.');
    startet = true;
    // Zuerst das Mikrofon, ohne vorher auf etwas zu warten (siehe mikro.js)
    const vorab = bereiteTon(), knopf = $('[data-l=start]', leiste), doch = () => { startet = false; knopf?.classList.remove('laedt'); verwirfTon(vorab); };
    knopf?.classList.add('laedt');
    let Stunde;
    try { ({ Stunde } = await import('./stunde.js')); } catch (e) { console.warn(e); doch(); return meldung('Der Lehrer ließ sich nicht laden. Bist du offline?'); }
    if (T.w.thema) await Promise.race([ladeErklaerungen(T.f.id).catch(() => {}), new Promise(ok => setTimeout(ok, 2500))]);
    if (stunde || T.geht || !T.brett.seiten) return doch();
    startet = false;
    schrift.zeige(true);
    const w = T.w, ziel = { fach: T.f.id, thema: w.thema && !w.hausaufgabe ? w.thema : '', klausur: T.klausur || '', hausaufgabe: T.hausaufgabe || '', tafel: T.id, versuch: w.versuch || '', modus: w.modus || (T.hausaufgabe ? 'hausaufgabe' : w.thema ? 'erklaeren' : 'frei') };
    // Die Erklärung von Claude kennt er schon: Der Lehrer knüpft daran an und fängt nicht von vorn an
    if (ziel.thema && !w.hausaufgabe) ziel.erklaerung = erklaerungZu(ziel.fach, themenMitStand(ziel.fach, ziel.klausur).find(t => t.titel === ziel.thema) ?? ziel.thema)?.text;
    ziel.aufgaben = zielAufgaben(w, ziel);
    if (w.versuch) ziel.thema = '';
    const s = stunde = new Stunde({ brett, schrift, ziel, quelle, vorab, h: {
      beiMikroWeg: (e, getippt) => getippt && e instanceof ErlaubnisFehler ? erlaubnisBlatt('Mikrofon', { art: e.art, nochmal: () => s.ton?.fragNeu() }) : meldung('Das Mikrofon ist weg, der Lehrer hört dich nicht.', { text: 'Wieder an', tu: () => s.ton?.fragNeu() }, 20000),
      beiZustand: zeichneLeiste, beiLaut: pegel, melde: t => meldung(t, null, 6500),
      beiEnde: f => {
        stunde = null;
        erledigt('stunde');
        zeichneLeiste();
        el.classList.remove('stundelaeuft');
        if (f instanceof ErlaubnisFehler) { if (!T.geht) erlaubnisBlatt('Mikrofon', { art: f.art, nochmal: starte }); } else if (f) meldung(f.message, null, 7000);
        if (!s.kurz) T.verzeichne?.();
        if (s.lohnt) import('./auswerten.js').then(m => m.werteAus(s.satz(), { nebenbei: T.geht || !!f }));
      },
    } });
    // Auf einem frischen Whiteboard wird in der ersten Minute nichts gesichert, solange nur der Lehrer etwas tut
    T.still = !T.eintrag && !w.versuch ? () => s.kurz && !T.brett.seiten.some(x => x.striche?.length || x.bild) : null;
    el.classList.add('stundelaeuft');
    klein = false;
    zeichneLeiste();
    try { await s.beginne(); } catch (e) { console.warn(e); s.beende(e); }
  }
  leiste.addEventListener('click', e => {
    const b = e.target.closest('[data-l]');
    if (!b) return;
    ({ start: starte, orb: () => stunde?.tippe(), stumm: () => stunde?.stumm(!stunde.ton?.stumm), ende: () => stunde?.beende() })[b.dataset.l]?.();
  });
  let weg = 0;
  const sicht = () => { if (document.hidden) { stunde?.sichere(); if (stunde && T.f) merke('stunde', { weg: `fach=${T.f.id}&tafel=${T.w.tafel || T.id || ''}&k=${encodeURIComponent(T.klausur || '')}&thema=${encodeURIComponent(T.w.thema ?? '')}&modus=${T.w.modus ?? ''}${T.w.versuch ? `&versuch=${T.w.versuch}` : ''}${T.w.aufgabe ? `&aufgabe=${encodeURIComponent(T.w.aufgabe)}` : ''}` }); weg = setTimeout(() => stunde?.beende(), 90e3); } else { clearTimeout(weg); erledigt('stunde'); stunde?.haltWach(); } };
  document.addEventListener('visibilitychange', sicht);
  const ab = beiAenderung(pfad => { if (pfad === ANSICHT && !stunde) zeichneLeiste(); });
  T.schliesse = () => { T.geht = true; lauf?.zu(); quelle.zu(); ab(); document.removeEventListener('visibilitychange', sicht); stunde?.beende(); };
  Object.defineProperty(T, 'stunde', { get: () => stunde });
  if (T.w.versuch) lauf = richteProbeEin(T, el, leiste);
  zeichneLeiste();
  if (T.w.session) { history.replaceState(null, '', location.hash.replace(/&session(=[^&]*)?/, '')); starte(); }
}
