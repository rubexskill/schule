// Der Ordner eines Fachs: Blätter seit der letzten Arbeit, Archiv, Marker „letzte Arbeit“
import { $, html, zeige, ICON, PFEIL, mehrzahl } from './hilfe.js';
import { finde, aendere, entferne, SCHULE, ordnerPfad } from './speicher.js';
import { fach as holeFach } from './faecher.js';
import { eintraege, letzteArbeit, setzeLetzteArbeit, rueckeVor } from './lernen.js';
import { seitenkopf } from './fach.js';
import { aktionen, gehalten } from './akt.js';
import { blatt, menue, meldung, formular } from './blatt.js';
import { kurzesDatum, tag } from './zeit.js';
import { bildAdresse, loescheDatei, holeDatei } from './dateien.js';
import { ARTEN, liesOffene, leseStand } from './lesen.js';
import { hinzufuegen } from './hinzufuegen.js';
import { geh } from './weg.js';
import { neueId } from './hilfe.js';

export const dateien = (p, w) => p === ordnerPfad(w.fach) || p === SCHULE;
export function betritt(w) { rueckeVor(w.fach); liesOffene(); if (w.eintrag) setTimeout(() => zeigeEintrag(w.fach, w.eintrag), 60); }

const STAND = { liest: 'wird gelesen …', wartet: 'wird später gelesen', ohne: 'noch nicht gelesen' };
const karte = (f, e) => html`<button class="blattkarte tipp" data-akt="eintragAuf" data-fach="${f}" data-halten="eintrag" data-id="${e.id}">
  <span class="bvorschau" ${e.dateien?.[0] ? html`data-bild="${e.dateien[0]}"` : ''}>${e.art === 'hinweis' ? ICON.welle : ICON.seite}</span>
  <span class="btext"><b>${e.titel || (leseStand(e) ? 'Neues Blatt' : 'Blatt')}</b><small>${ARTEN[e.art] ?? 'Blatt'} · ${e.datum ? kurzesDatum(e.datum) : ''}</small>${leseStand(e) ? html`<small class="liest">${STAND[leseStand(e)]}</small>` : e.unscharf ? html`<small class="eilig">etwas unscharf</small>` : ''}</span></button>`;

let suche = '';
export function zeichne(el, w) {
  const f = holeFach(w.fach), alle = eintraege(f.id), L = letzteArbeit(f.id), q = suche.trim().toLowerCase();
  const E = q ? alle.filter(e => [e.titel, e.inhalt, ...(e.themen ?? [])].join(' ').toLowerCase().includes(q)) : alle;
  const neu = E.filter(e => !L || (e.datum ?? '') > L), alt = E.filter(e => L && (e.datum ?? '') <= L);
  zeige(el, html`<div class="fachseite ordnerseite" style="--f:${f.farbe}">${seitenkopf('Ordner', f.name)}
    <div class="ordnerknoepfe"><button class="knopf blau" data-akt="blattDazu" data-fach="${f.id}" data-kamera="1">${ICON.kamera} Foto</button><button class="knopf zweit" data-akt="blattDazu" data-fach="${f.id}">${ICON.datei} Datei</button><button class="knopf zweit" data-akt="aufnahme" data-fach="${f.id}">${ICON.welle} Aufnahme</button></div>
    <button class="karte markerzeile" data-akt="marker" data-fach="${f.id}"><span class="links"><b>${L ? `Letzte Arbeit: ${kurzesDatum(L)}` : 'Wann war die letzte Arbeit?'}</b><small>${L ? 'Alles danach zählt für die nächste.' : 'Dann weiß der Lehrer, welcher Stoff neu ist.'}</small></span>${PFEIL}</button>
    ${alle.length > 6 ? html`<input class="eingabe suche" type="search" placeholder="Im Ordner suchen" value="${suche}" aria-label="Im Ordner suchen" autocomplete="off">` : ''}
    ${!alle.length ? html`<section class="karte mitte"><p class="leer"><b>Noch leer</b>Fotografier ein Arbeitsblatt oder einen Hefteintrag. Der Lehrer liest es und kennt danach euren Stoff.</p></section>` : ''}
    ${neu.length ? html`<h2 class="ab">${L ? 'Seit der letzten Arbeit' : 'Alle Blätter'}</h2><div class="blaetter">${neu.map(e => karte(f.id, e))}</div>` : alle.length && L && !q ? html`<p class="leer">Seit der letzten Arbeit ist noch nichts dazugekommen.</p>` : ''}
    ${alt.length ? html`<h2 class="ab">Davor</h2><div class="blaetter alt">${alt.map(e => karte(f.id, e))}</div>` : ''}
    ${q && !E.length ? html`<p class="leer"><b>Nichts gefunden</b>Versuch ein anderes Wort.</p>` : ''}</div>`);
  const s = $('.suche', el);
  if (s && !s.dataset.an) { s.dataset.an = 1; s.addEventListener('input', () => { suche = s.value; const p = s.selectionStart; zeichne(el, w); const n = $('.suche', el); n?.focus({ preventScroll: true }); n?.setSelectionRange(p, p); }); }
  ladeBilder(el);
}
/** Vorschaubilder nachladen, sobald sie da sind. PDFs bekommen ihre erste Seite. */
export function ladeBilder(el) {
  for (const v of el.querySelectorAll('[data-bild]')) {
    const p = v.dataset.bild;
    delete v.dataset.bild;
    vorschau(p).then(a => { if (v.isConnected) { v.style.backgroundImage = `url("${a}")`; v.classList.add('da'); } }, () => {});
  }
}
const klein = new Map();
function vorschau(p) {
  if (!p.endsWith('.pdf')) return bildAdresse(p);
  if (!klein.has(p)) klein.set(p, (async () => { const { pdfSeite, alsJpeg } = await import('./bilder.js'); return URL.createObjectURL(await alsJpeg(await pdfSeite(await holeDatei(p), 1, 360), .7)); })().catch(e => { klein.delete(p); throw e; }));
  return klein.get(p);
}

export function zeigeEintrag(fach, id) {
  const e = () => finde(ordnerPfad(fach), 'eintraege', id);
  if (!e()) return;
  const b = blatt({
    titel: e().titel || 'Blatt', art: 'breit', dateien: [ordnerPfad(fach)],
    kopf: html`<button data-mehr aria-label="Mehr">${ICON.mehr}</button>`,
    inhalt: () => {
      const x = e();
      if (!x) return '';
      return html`<p class="hinweis">${ARTEN[x.art] ?? 'Blatt'} · ${x.datum ? kurzesDatum(x.datum) : ''}${leseStand(x) ? ` · ${STAND[leseStand(x)]}` : ''}</p>
        ${x.themen?.length ? html`<div class="themenchips">${x.themen.map(t => html`<span>${t}</span>`)}</div>` : ''}
        ${x.inhalt ? html`<div class="gruppe ltext">${x.inhalt}</div>` : ''}
        ${x.dateien?.length ? html`<button class="knopf blau" data-tafel>${ICON.stift} Auf dem Whiteboard bearbeiten</button><div class="blattbilder"></div>` : ''}`;
    },
  });
  const bilder = async () => {
    const box = $('.blattbilder', b.el), x = e();
    if (!box || !x) return;
    for (const p of x.dateien) {
      const { pdfAnzahl, pdfSeite, alsJpeg } = await import('./bilder.js');
      try {
        const n = p.endsWith('.pdf') ? Math.min(12, await pdfAnzahl(await holeDatei(p))) : 1;
        for (let i = 1; i <= n && box.isConnected; i++) {
          const im = new Image();
          im.alt = `Seite ${i}`;
          im.src = p.endsWith('.pdf') ? URL.createObjectURL(await alsJpeg(await pdfSeite(await holeDatei(p), i, 1200))) : await bildAdresse(p);
          box.append(im);
        }
      } catch (f) { if (box.isConnected) box.append(Object.assign(document.createElement('p'), { className: 'hinweis', textContent: f.message })); }
    }
  };
  b.beiNeu = bilder;
  bilder();
  b.el.addEventListener('click', ev => {
    if (ev.target.closest('[data-tafel]')) { b.zu(); geh(`fach=${fach}&tafel=${neueId()}&blatt=${encodeURIComponent(id)}&thema=${encodeURIComponent(e().titel || 'Blatt')}`); }
    if (ev.target.closest('[data-mehr]')) { const r = ev.target.closest('[data-mehr]').getBoundingClientRect(); eintragMenue(fach, id, r.left, r.bottom + 6, () => b.zu()); }
  });
}
function eintragMenue(fach, id, x, y, zu) {
  const pfad = ordnerPfad(fach), e = finde(pfad, 'eintraege', id);
  if (!e) return;
  menue(x, y, e.titel || 'Blatt', [
    { text: 'Ändern', tu: () => { zu?.(); formular({
      titel: 'Blatt', werte: { ...e, themen: (e.themen ?? []).join(', ') },
      felder: [{ name: 'titel', text: 'Titel' }, { name: 'datum', text: 'Vom', art: 'date' }, { name: 'art', text: 'Art', art: 'wahl', optionen: Object.entries(ARTEN) }, { name: 'themen', text: 'Themen, mit Komma getrennt' }, { name: 'inhalt', text: 'Inhalt', art: 'lang', zeilen: 6 }],
      speichern: w => { aendere(pfad, 'eintraege', id, { ...w, datum: w.datum || e.datum, themen: w.themen.split(',').map(t => t.trim()).filter(Boolean) }); },
    }); } },
    ...(e.dateien?.length ? [{ text: 'Neu lesen lassen', tu: () => { aendere(pfad, 'eintraege', id, { titel: '', ungelesen: true, unscharf: undefined }); liesOffene(); } }] : []),
    { text: 'Löschen', rot: true, tu: () => {
      zu?.();
      const z = entferne(pfad, 'eintraege', id);
      let doch = false;
      meldung('Blatt gelöscht', { text: 'Rückgängig', tu: () => { doch = true; z?.(); } });
      // Liegt das Bild auf einem Whiteboard, bleibt die Datei, sonst wäre die Seite dort leer.
      setTimeout(() => { if (!doch && !e.aufTafel) for (const p of e.dateien ?? []) loescheDatei(p); }, 6500);
    } },
  ]);
}
gehalten.eintrag = (el, x, y) => eintragMenue(el.dataset.fach, el.dataset.id, x, y);
aktionen.eintragAuf = el => zeigeEintrag(el.dataset.fach, el.dataset.id);
aktionen.blattDazu = el => hinzufuegen({ fach: el.dataset.fach, kamera: !!el.dataset.kamera });
aktionen.aufnahme = async el => (await import('./aufnahme.js')).aufnahme(el.dataset.fach);
aktionen.marker = el => formular({
  titel: 'Letzte Arbeit', felder: [{ name: 'datum', text: 'War am', art: 'date' }], werte: { datum: letzteArbeit(el.dataset.fach) },
  oben: html`<p class="hinweis">Steht eine Klausur im Dashboard, rückt der Tag danach von selbst weiter.</p>`,
  speichern: w => { if (w.datum > tag()) return 'Der Tag liegt in der Zukunft.'; setzeLetzteArbeit(el.dataset.fach, w.datum); },
});

