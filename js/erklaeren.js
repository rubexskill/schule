// Lese-Ansicht für die Erklärung von Claude zu einem Thema: Formeln, Skizzen, Merkkästen, Übungen mit aufklappbarer Lösung, Quellen zum Antippen.
// Hier geht nichts an Gemini. Erst „Lehrer fragen“ startet den Live-Lehrer, der die Erklärung dann als Grundlage bekommt.
import { $, $$, html, roh, zeige, neueId, ICON } from './hilfe.js';
import { hatSchluessel } from './gemini.js';
import { finde, geraet, ordnerPfad, AUFTRAEGE } from './speicher.js';
import { fach as holeFach } from './faecher.js';
import { themenMitStand, merkeGelesen } from './vorbereitung.js';
import { ladeErklaerungen, erklaerungZu, beiErklaerungen, kapitel, bestellung, bestelle, veraltet } from './erklaerungen.js';
import { ladeKatex, absaetze, passeEin } from './satz.js';
import { zeigeQuelle } from './quelle.js';
import { seitenkopf } from './fach.js';
import { uebungsziele } from './proben.js';
import { probenWeg } from './probe.js';
import { aktionen } from './akt.js';
import { formular, meldung, menue } from './blatt.js';
import { kurzesDatum } from './zeit.js';
import { geh, liesWeg } from './weg.js';
import { rolle } from './rand.js';

const app = $('#app');
let steht = '', waechter = null, endeW = null, bereit = false;
const lage = (w = liesWeg()) => { const themen = themenMitStand(w.fach, w.klausur), i = themen.findIndex(t => t.id === w.thema), t = themen[i]; return { w, fach: w.fach, id: w.klausur, themen, t, nach: themen.slice(i + 1).find(n => erklaerungZu(w.fach, n)), e: t && erklaerungZu(w.fach, t) }; };
export const erklaerungsWeg = (fach, id, t, art = 'arbeit') => `fach=${fach}&erklaerung=${encodeURIComponent(t.id)}&k=${encodeURIComponent(id)}${art === 'test' ? '&test' : ''}`;

export const dateien = (p, w) => p === AUFTRAEGE || (p === ordnerPfad(w.fach) && !$('.etext'));
export function betritt(w) {
  steht = ''; bereit = !!globalThis.katex;
  const neu = () => { const n = liesWeg(); if (n.seite === 'erklaeren' && n.fach === w.fach) zeichne($('#seite'), n); };
  ladeErklaerungen(w.fach).finally(neu);
  if (!bereit) ladeKatex().catch(() => {}).finally(() => { bereit = true; neu(); });
}
export function weg() { waechter?.disconnect(); endeW?.disconnect(); merkeOrt(); steht = ''; }
beiErklaerungen(fach => { const w = liesWeg(); if (w.seite === 'erklaeren' && w.fach === fach) zeichne($('#seite'), w); });

/** Wo er zuletzt gelesen hat: Beim Zurückkommen steht dieselbe Stelle da, auch nach einem Neustart. */
function merkeOrt() {
  const box = $('.etext'), k = box?.dataset.thema;
  if (!k) return;
  const a = geraet.hole('leseort', {}) ?? {}, oben = app.getBoundingClientRect().top + 90, E = [...box.children], i = E.findIndex(x => x.getBoundingClientRect().bottom > oben);
  delete a[k];
  if (i > 0) a[k] = i;
  geraet.setze('leseort', Object.fromEntries(Object.entries(a).slice(-40)));
}
let uhr = 0;
app.addEventListener('scroll', () => { if (!$('.etext')) return; clearTimeout(uhr); uhr = setTimeout(merkeOrt, 400); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) merkeOrt(); });

export function zeichne(el, w) {
  const f = holeFach(w.fach), { t, e, nach, id } = lage(w);
  if (!t) return zeige(el, html`<div class="fachseite vorseite" style="--f:${f.farbe}">${seitenkopf('Erklärung', f.name)}<p class="leer"><b>Dieses Thema steht nicht mehr in der Liste</b>Geh zurück und such ein anderes aus.</p></div>`);
  const kopf = seitenkopf(t.titel, t.bereich || f.name, html`<button class="rund gross" data-akt="erklMehr" aria-label="Mehr">${ICON.mehr}</button>`);
  if (!e || !bereit) {
    steht = '';
    const b = bestellung(w.fach, id);
    return zeige(el, html`<div class="fachseite vorseite" style="--f:${f.farbe}">${kopf}${!e ? html`<section class="karte"><p class="leer"><b>${b ? 'Bestellt, aber noch nicht da' : 'Claude hat dieses Thema noch nicht erklärt'}</b>${b ? 'Claude schreibt die Erklärung beim nächsten Lauf des geplanten Auftrags.' : 'Bestell die Erklärung, dann schreibt Claude sie beim nächsten Lauf aus deinen Blättern.'}</p>${b ? '' : html`<button class="knopf blau" data-akt="erklHolen">Erklärung bestellen</button>`}</section>
      <button class="knopf zweit" data-akt="erklLehrer">${ICON.hut} Vom Lehrer live erklären lassen</button>` : html`<div class="eplatz"></div>`}</div>`);
  }
  const marke = `${e.pfad}@${e.sha}`;
  if (steht === marke && $('.etext', el)) return;                    // Beim Lesen baut sich nichts neu auf
  steht = marke;
  const Z = uebungsziele(w.fach, lage(w).themen, t.titel), K = kapitel(e.text), alt = veraltet(w.fach, e, t), zahl = String(e.kopf.blaetter ?? '').split(',').filter(x => x.trim()).length;
  el.innerHTML = String(html`<div class="fachseite eseite" style="--f:${f.farbe}">${kopf}
    <div class="espalten">${K.length > 2 ? html`<nav class="everz" aria-label="Inhalt">${K.map((k, i) => html`<button data-kap="${i}">${k}</button>`)}</nav>` : ''}
    <div class="ehaupt"><p class="hinweis">Von Claude aus deinem Ordner${zahl ? ` (${zahl === 1 ? '1 Blatt' : `${zahl} Blätter`})` : ''}${e.kopf.stand ? `, Stand ${kurzesDatum(e.kopf.stand.slice(0, 10)).replace(/\.$/, '')}` : ''}. Blaue Seitenzahlen öffnen das Blatt.${alt ? ' Seitdem kam ein neues Blatt dazu, die nächste Fassung nimmt es auf.' : ''}</p>
    <article class="etext" data-thema="${t.id}">${roh(absaetze(e.text.replace(/^#\s+.*\n+/, '')))}</article>
    ${Z.length ? html`<section class="karte"><span class="titel">Aus deinen Probeklausuren</span><div class="zeilen">${Z.map(a => html`<button class="zeile" data-akt="geh" data-weg="${probenWeg(w.fach, a.von, id, w.art)}"><span class="ztext"><b>${a.titel || `Aufgabe ${a.nr}`}</b><small>${a.klausur}, Aufgabe ${a.nr}</small></span>${ICON.rechts}</button>`)}</div></section>` : ''}
    <div class="eende"></div>
    ${nach ? html`<button class="karte markerzeile" data-akt="geh" data-weg="${erklaerungsWeg(w.fach, id, nach, w.art)}"><span class="links"><small>Nächstes Thema</small><b>${nach.titel}</b></span>${ICON.rechts}</button>` : ''}</div></div>
    <div class="eleiste"><div class="schwebt"><button class="knopf zweit" data-akt="erklLehrer">${ICON.hut} Lehrer fragen</button><button class="knopf blau" data-akt="erklUeben">${ICON.stift} Dazu üben</button></div></div></div>`);
  const text = $('.etext', el);
  $$('h2', text).forEach((h, i) => { h.dataset.kapitel = i; });
  for (const q of $$('[data-quelle]', text)) if (!finde(ordnerPfad(w.fach), 'eintraege', q.dataset.quelle)?.dateien?.length) q.disabled = true;
  passeEin(text, .82);
  document.fonts.ready.then(() => { if (text.isConnected) passeEin(text, .82); });
  const ort = geraet.hole('leseort', {})?.[t.id];
  if (ort && text.children[ort]) requestAnimationFrame(() => { const z = text.children[ort]; if (z) app.scrollTop += z.getBoundingClientRect().top - app.getBoundingClientRect().top - 90; });
  // Bis zum Ende gelesen: Ab jetzt schlägt die App „Üben“ vor
  waechter?.disconnect(); endeW?.disconnect();
  endeW = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { endeW.disconnect(); merkeGelesen(w.fach, id, t.titel); } }, { root: app });
  endeW.observe($('.eende', el));
  waechter = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) for (const b of $$('.everz button', el)) b.setAttribute('aria-current', b.dataset.kap === x.target.dataset.kapitel); }, { root: app, rootMargin: '-10% 0px -55% 0px' });
  for (const h of $$('h2', text)) waechter.observe(h);
}
addEventListener('masse', () => { const t = $('.etext'); if (t) passeEin(t, .82); });
let breit = 0;
addEventListener('resize', () => { const t = $('.etext'); if (t && innerWidth !== breit) { breit = innerWidth; passeEin(t, .82); } });

$('#seite').addEventListener('click', ev => {
  const q = ev.target.closest('.etext [data-quelle]'), k = ev.target.closest('.everz [data-kap]');
  if (q) zeigeQuelle(liesWeg().fach, { id: q.dataset.quelle, seite: Number(q.dataset.seite) || 1 });
  if (k) { const h = $(`.etext [data-kapitel="${k.dataset.kap}"]`); if (h) rolle(app, app.scrollTop + h.getBoundingClientRect().top - app.getBoundingClientRect().top - parseFloat(getComputedStyle(app).paddingTop) + 4); }
});
const lehrer = modus => {
  const { w, t, id } = lage();
  if (!hatSchluessel()) return meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() });
  geh(`fach=${w.fach}&tafel=${neueId()}&k=${encodeURIComponent(id)}&thema=${encodeURIComponent(t.titel)}&modus=${modus}&session`);
};
aktionen.erklLehrer = () => lehrer('erklaeren');
aktionen.erklUeben = () => { const { w, id, t } = lage(); merkeGelesen(w.fach, id, t.titel); lehrer('ueben'); };
aktionen.erklHolen = () => { const { w, id, t } = lage(); bestelle(w.fach, id, [t]); meldung('Bestellt. Claude schreibt sie beim nächsten Lauf.'); };
aktionen.erklMehr = el => {
  const { w, id, t, e } = lage(), r = el.getBoundingClientRect();
  menue(r.right - 240, r.bottom + 6, t.titel, [
    { text: e ? 'Anders erklären lassen' : 'Mit Wunsch bestellen', tu: () => formular({
      titel: 'Was soll Claude anders machen?', text: 'Bestellen', werte: { wunsch: '' },
      felder: [{ name: 'wunsch', text: 'Dein Wunsch', art: 'lang', zeilen: 4, platz: 'z. B. mehr Beispiele, den zweiten Schritt langsamer' }],
      speichern: x => { if (!x.wunsch.trim()) return 'Schreib kurz, was dir fehlt.'; bestelle(w.fach, id, [t], x.wunsch.trim().slice(0, 500)); meldung('Bestellt für den nächsten Lauf.'); },
    }) },
    { text: 'Live erklären lassen', tu: () => lehrer('erklaeren') },
  ]);
};
