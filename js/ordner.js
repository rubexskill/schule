// Der Ordner eines Fachs: Blätter seit der letzten Arbeit, Archiv, Marker „letzte Arbeit“
import { $, html, zeige, ICON, PFEIL, mehrzahl } from './hilfe.js';
import { finde, aendere, entferne, SCHULE, ordnerPfad } from './speicher.js';
import { fach as holeFach } from './faecher.js';
import { eintraege, letzteArbeit, setzeLetzteArbeit, rueckeVor, kommende } from './lernen.js';
import { seitenkopf } from './fach.js';
import { aktionen, gehalten } from './akt.js';
import { blatt, menue, meldung, formular } from './blatt.js';
import { kurzesDatum, tag } from './zeit.js';
import { bildAdresse, loescheDatei, vorschauBild } from './dateien.js';
import { ARTEN, suchProben, liesOffene, liesBilder, liesNeu, leseStand, beiLesen, bildSeiten, offeneBilder, liest, BUENDEL } from './lesen.js';
import { ladeText } from './texte.js';
import { hatSchluessel } from './gemini.js';
import { hinzufuegen, kannOrdner } from './hinzufuegen.js';
import { geh, liesWeg } from './weg.js';
import { neueId } from './hilfe.js';
import { verdacht, setzeThemenblatt } from './themen-ki.js';
import { frageKarte, seitenForm, probenWeg } from './probe.js';
import { proben, schalteSeite } from './proben.js';
import { schreibeSeiten } from './probeseiten.js';
import { fragThemenblatt, fragSeite } from './themenliste.js';

export const dateien = (p, w) => p === ordnerPfad(w.fach) || p === SCHULE;
export function betritt(w) { rueckeVor(w.fach); liesOffene().then(() => suchProben(w.fach)); if (w.eintrag) setTimeout(() => oeffneSobaldDa(w), 60); }
/** Link auf ein Blatt, das erst beim nächsten Abgleich ankommt (neues Gerät): dann öffnen, wenn es da ist. */
function oeffneSobaldDa(w, bis = Date.now() + 20e3) {
  const hier = liesWeg();
  if (hier.seite !== 'ordner' || hier.eintrag !== w.eintrag) return;
  if (finde(ordnerPfad(w.fach), 'eintraege', w.eintrag)) zeigeEintrag(w.fach, w.eintrag);
  else if (Date.now() < bis) setTimeout(() => oeffneSobaldDa(w, bis), 400);
}

const standZeile = e => { const s = leseStand(e); return s.text ? html`<small class="lstand ${s.art}">${s.art === 'gut' ? ICON.haken : ''}${s.text}</small>` : ''; };
beiLesen(() => { const w = liesWeg(), el = $('#seite'); if (w.seite === 'ordner' && $('.ordnerseite', el)) zeichne(el, w); });
const karte = (f, e) => html`<button class="blattkarte tipp" data-akt="eintragAuf" data-fach="${f}" data-halten="eintrag" data-id="${e.id}">
  <span class="bvorschau" ${e.dateien?.[0] ? html`data-bild="${e.dateien[0]}"` : ''}>${e.art === 'hinweis' ? ICON.welle : ICON.seite}</span>
  <span class="btext"><b>${e.titel || (e.ungelesen ? 'Neues Blatt' : 'Blatt')}</b><small>${ARTEN[e.art] ?? 'Blatt'} · ${e.datum ? kurzesDatum(e.datum) : ''}</small>${standZeile(e)}${e.themenSeiten?.length ? html`<small class="lstand gut">${ICON.haken}Themenliste${(e.seiten ?? 1) > 1 ? ` auf Seite ${e.themenSeiten.join(', ')}` : ''}</small>` : ''}${e.proben?.length ? html`<small class="lstand gut">${ICON.haken}${e.proben.length === 1 ? e.proben[0].titel || 'Probeklausur' : `${e.proben.length} Probeklausuren`}${(e.seiten ?? 1) > 1 ? `, Seite ${schreibeSeiten(e.proben.flatMap(p => p.seiten))}` : ''}</small>` : ''}${e.unscharf ? html`<small class="eilig">etwas unscharf</small>` : ''}</span></button>`;

let suche = '';
export function zeichne(el, w) {
  const f = holeFach(w.fach), alle = eintraege(f.id), L = letzteArbeit(f.id);
  const bilder = offeneBilder(f.id), anfragen = Math.ceil(bilder / BUENDEL);
  const frage = verdacht(f.id);
  const neu = alle.filter(e => !L || (e.datum ?? '') > L), alt = alle.filter(e => L && (e.datum ?? '') <= L);
  // Kopf, Suchfeld und Liste getrennt: Das Feld bleibt, sonst zuckt die Tastatur bei jedem Buchstaben.
  zeige(el, html`<div class="fachseite ordnerseite" style="--f:${f.farbe}">${seitenkopf('Ordner', f.name)}<div class="durch" data-teil="oben"></div>
    ${alle.length > 6 ? html`<input class="eingabe suche" type="search" placeholder="Im Ordner suchen" aria-label="Im Ordner suchen" autocomplete="off" enterkeyhint="search">` : ''}<div class="durch" data-teil="liste"></div></div>`);
  zeige($('[data-teil=oben]', el), html`
    <div class="ordnerknoepfe"><button class="knopf blau" data-akt="blattDazu" data-fach="${f.id}" data-kamera="1">${ICON.kamera} Foto</button><button class="knopf zweit" data-akt="blattDazu" data-fach="${f.id}">${ICON.datei} Datei</button>${kannOrdner ? html`<button class="knopf zweit" data-akt="blattDazu" data-fach="${f.id}" data-ordner="1">${ICON.ordner} Ordner</button>` : ''}<button class="knopf zweit" data-akt="aufnahme" data-fach="${f.id}">${ICON.welle} Aufnahme</button></div>
    <button class="karte markerzeile" data-akt="marker" data-fach="${f.id}"><span class="links"><b>${L ? `Letzte Arbeit: ${kurzesDatum(L)}` : 'Wann war die letzte Arbeit?'}</b><small>${L ? 'Alles danach zählt für die nächste.' : 'Dann weiß der Lehrer, welcher Stoff neu ist.'}</small></span>${PFEIL}</button>
    ${frage ? html`<section class="karte bilderkarte"><span class="links"><b>Ist das eure Themenliste?</b><small>„${frage.e.titel || 'Blatt'}“${(frage.e.seiten ?? 1) > 1 ? `, Seite ${frage.seiten.join(' und ')}` : ''}. Dann gelten für die nächste Arbeit genau diese Themen.</small></span><button class="knopf zweit" data-akt="themenblattFrage" data-fach="${f.id}">Ansehen</button></section>` : ''}
    ${frageKarte(f.id)}
    ${bilder ? html`<section class="karte bilderkarte"><span class="links"><b>${mehrzahl(bilder, 'Bildseite', 'Bildseiten')} noch nicht gelesen</b><small>${hatSchluessel() ? `Fotos, Scans und Handschrift liest Gemini, ${anfragen === 1 ? 'mit einer Anfrage' : `mit etwa ${anfragen} Anfragen`}. Alles andere hat die App schon gelesen.` : 'Dafür brauchst du den Gemini-Schlüssel. Text aus PDFs geht ohne.'}</small></span>${hatSchluessel() ? html`<button class="knopf zweit" data-akt="bilderLesen" data-fach="${f.id}" ${liest() ? 'disabled' : ''}>Lesen</button>` : ''}</section>` : ''}`);
  zeige($('[data-teil=liste]', el), html`
    ${!alle.length ? html`<section class="karte mitte"><p class="leer"><b>Noch leer</b>Fotografier ein Arbeitsblatt oder einen Hefteintrag. Der Lehrer liest es und kennt danach euren Stoff.</p></section>` : ''}
    ${neu.length ? html`<section class="durch"><h2 class="ab">${L ? 'Seit der letzten Arbeit' : 'Alle Blätter'}</h2><div class="blaetter">${neu.map(e => karte(f.id, e))}</div></section>` : alle.length && L ? html`<p class="leer" data-ohnesuche>Seit der letzten Arbeit ist noch nichts dazugekommen.</p>` : ''}
    ${alt.length ? html`<section class="durch"><h2 class="ab">Davor</h2><div class="blaetter alt">${alt.map(e => karte(f.id, e))}</div></section>` : ''}
    <p class="leer" data-nichts hidden><b>Nichts gefunden</b>Versuch ein anderes Wort.</p>`);
  const s = $('.suche', el);
  if (s && s.value !== suche) s.value = suche;
  if (s && !s.dataset.an) { s.dataset.an = 1; s.addEventListener('input', () => { suche = s.value; cancelAnimationFrame(bald); bald = requestAnimationFrame(() => filtere(el, w.fach)); }); s.addEventListener('keydown', x => { if (x.key === 'Enter') s.blur(); }); }
  filtere(el, f.id);
  ladeBilder(el);
}
/** Beim Suchen wird nichts neu gebaut, nur aus- und eingeblendet. So bleibt das Tippen auch bei hundert Blättern flüssig. */
let bald = 0;
function filtere(el, fach) {
  const q = suche.trim().toLowerCase(), liste = $('[data-teil=liste]', el);
  if (!liste) return;
  const passt = q && new Set(eintraege(fach).filter(e => [e.titel, e.inhalt, ...(e.themen ?? [])].join(' ').toLowerCase().includes(q)).map(e => String(e.id)));
  for (const k of liste.querySelectorAll('.blattkarte')) k.hidden = !!q && !passt.has(k.dataset.id);
  for (const t of liste.querySelectorAll('section.durch')) t.hidden = !t.querySelector('.blattkarte:not([hidden])');
  for (const x of liste.querySelectorAll('[data-ohnesuche]')) x.hidden = !!q;
  $('[data-nichts]', liste).hidden = !q || passt.size > 0;
}
/** Vorschaubilder nachladen, sobald sie zu sehen sind. PDFs bekommen ihre erste Seite. */
const sicht = globalThis.IntersectionObserver && new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { sicht.unobserve(x.target); ladeBild(x.target); } }, { rootMargin: '300px' });
export function ladeBilder(el) { for (const v of el.querySelectorAll('[data-bild]')) if (klein.has(v.dataset.bild)) ladeBild(v); else sicht.observe(v); }
function ladeBild(v) {
  const p = v.dataset.bild;
  if (!p) return;
  delete v.dataset.bild;
  vorschau(p).then(a => { if (v.isConnected) { v.style.backgroundImage = `url("${a}")`; v.classList.add('da'); } }, () => {});
}
const klein = new Map();
function vorschau(p) {
  if (!klein.has(p)) klein.set(p, (p.endsWith('.pdf') ? vorschauBild(p, async () => { const { pdfSeite, alsJpeg } = await import('./bilder.js'), c = await pdfSeite(p, 1, 360), b = await alsJpeg(c, .7); c.width = 0; return b; }).then(b => URL.createObjectURL(b)) : bildAdresse(p)).catch(e => { klein.delete(p); throw e; }));
  return klein.get(p);
}

export function zeigeEintrag(fach, id) {
  const e = () => finde(ordnerPfad(fach), 'eintraege', id);
  if (!e()) return;
  const b = blatt({
    titel: e().titel || 'Blatt', art: 'breit', dateien: [ordnerPfad(fach)], beimZu: () => waechter?.disconnect(),
    kopf: html`<button data-mehr aria-label="Mehr">${ICON.mehr}</button>`,
    inhalt: () => {
      const x = e();
      if (!x) return '';
      return html`<p class="hinweis">${ARTEN[x.art] ?? 'Blatt'} · ${x.datum ? kurzesDatum(x.datum) : ''}</p>${standZeile(x)}${bildSeiten(x).length || x.lesefehler ? html`<button class="knopf zweit" data-lies>${bildSeiten(x).length ? `${mehrzahl(bildSeiten(x).length, 'Bildseite', 'Bildseiten')} mit Gemini lesen` : 'Neu lesen lassen'}</button>` : ''}
        ${x.themen?.length ? html`<div class="themenchips">${x.themen.map(t => html`<span>${t}</span>`)}</div>` : ''}
        ${x.inhalt ? html`<div class="gruppe ltext">${x.inhalt}</div>` : ''}${x.text ? html`<button class="knopf zweit" data-text>Ganzen Text ansehen</button>` : ''}
        ${x.dateien?.length ? html`<button class="knopf blau" data-tafel>${ICON.stift} Auf dem Whiteboard bearbeiten</button><div class="blattbilder"></div>` : ''}`;
    },
  });
  /** Alle Seiten, aber jede erst, wenn man hinrollt. Weit weg gerollte geben ihr Bild wieder her. */
  let waechter = null;
  const bilder = async () => {
    const box = $('.blattbilder', b.el), x = e();
    waechter?.disconnect();
    if (!box || !x) return;
    const { pdfAnzahl, pdfSeite, alsJpeg } = await import('./bilder.js');
    waechter = new IntersectionObserver(l => { for (const v of l) {
      const im = v.target;
      if (!v.isIntersecting) { if (im.src.startsWith('blob:') && im.dataset.seite) { URL.revokeObjectURL(im.src); im.removeAttribute('src'); im.dataset.an = ''; } continue; }
      if (im.dataset.an) continue;
      im.dataset.an = 1;
      (im.dataset.seite ? pdfSeite(im.dataset.pfad, Number(im.dataset.seite), 1200).then(async c => { const j = await alsJpeg(c); im.style.aspectRatio = `${c.width}/${c.height}`; c.width = 0; return URL.createObjectURL(j); }) : bildAdresse(im.dataset.pfad)).then(a => { if (im.isConnected && im.dataset.an) im.src = a; else if (im.dataset.seite) URL.revokeObjectURL(a); }, f => { im.alt = f.message; });
    } }, { root: b.flaeche, rootMargin: '900px' });
    let seite = 0;
    for (const p of x.dateien) {
      try {
        const pdf = p.endsWith('.pdf'), n = pdf ? await pdfAnzahl(p) : 1;
        if (!box.isConnected) return;
        for (let i = 1; i <= n; i++) {
          const im = new Image();
          im.alt = `Seite ${i}`; im.dataset.pfad = p;
          if (pdf) { im.dataset.seite = i; im.style.aspectRatio = '1/1.414'; }
          const k = document.createElement('button');
          k.className = 'tlknopf'; k.dataset.tl = ++seite;
          const pk = document.createElement('button'), z = document.createElement('div');
          pk.className = 'tlknopf'; pk.dataset.pk = seite; z.className = 'tlzeile'; z.append(k, pk);
          box.append(im, z); waechter.observe(im);
        }
      } catch (f) { if (box.isConnected) box.append(Object.assign(document.createElement('p'), { className: 'hinweis', textContent: f.message })); }
    }
    marken();
  };
  const marken = () => { const T = e()?.themenSeiten ?? []; const P = (e()?.proben ?? []).flatMap(p => p.seiten); for (const k of b.el.querySelectorAll('.tlknopf')) { const pk = !!k.dataset.pk, an = (pk ? P : T).includes(Number(k.dataset.pk ?? k.dataset.tl)); k.setAttribute('aria-pressed', an); k.innerHTML = String(html`${an ? ICON.haken : ''}<span>${pk ? 'Probeklausur' : 'Themenliste'}</span>`); } };
  b.beiNeu = bilder;
  bilder();
  b.el.addEventListener('click', ev => {
    const tl = ev.target.closest('[data-tl]');
    if (tl) { const n = Number(tl.dataset.tl), T = e().themenSeiten ?? []; setzeThemenblatt(fach, id, T.includes(n) ? T.filter(x => x !== n) : [...T, n]); marken(); }
    const pk = ev.target.closest('[data-pk]');
    if (pk) { schalteSeite(fach, id, Number(pk.dataset.pk)); marken(); }
    if (ev.target.closest('[data-tafel]')) { b.zu(); geh(`fach=${fach}&tafel=${neueId()}&blatt=${encodeURIComponent(id)}&thema=${encodeURIComponent(e().titel || 'Blatt')}`); }
    if (ev.target.closest('[data-lies]')) (bildSeiten(e()).length ? liesBilder(fach, { ids: [id], hoechstens: Math.ceil(bildSeiten(e()).length / BUENDEL) }) : liesNeu(fach, id)).catch(x => meldung(x.message, null, 7000));
    if (ev.target.closest('[data-text]')) ladeText(e()).then(T => blatt({ titel: 'Erkannter Text', art: 'breit', inhalt: html`${[...T].sort((a, b) => a[0] - b[0]).map(([n, t]) => html`<h3>Seite ${n}</h3><div class="gruppe ltext">${t}</div>`)}` }), x => meldung(x.message));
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
    ...(e.dateien?.length ? [{ text: e.themenSeiten?.length ? 'Themenliste: andere Seite' : 'Themenliste markieren', tu: () => fragSeite(fach, e) }, { text: e.proben?.length ? 'Weitere Probeklausur markieren' : 'Probeklausur markieren', tu: () => seitenForm(fach, e) }, ...proben(fach).filter(p => p.e.id === id).map(p => ({ text: `${p.titel} öffnen`, tu: () => { zu?.(); geh(probenWeg(fach, p.id, kommende(fach)[0]?.id ?? '')); } }))] : []),
    ...(e.dateien?.length ? [{ text: 'Neu lesen lassen', tu: () => liesNeu(fach, id) }] : []),
    { text: 'Löschen', rot: true, tu: () => {
      zu?.();
      const z = entferne(pfad, 'eintraege', id);
      let doch = false;
      meldung('Blatt gelöscht', { text: 'Rückgängig', tu: () => { doch = true; z?.(); } });
      // Liegt das Bild auf einem Whiteboard, bleibt die Datei, sonst wäre die Seite dort leer.
      setTimeout(() => { if (!doch && !e.aufTafel) for (const p of [...(e.dateien ?? []), ...(e.text ? [e.text] : [])]) loescheDatei(p); }, 6500);
    } },
  ]);
}
gehalten.eintrag = (el, x, y) => eintragMenue(el.dataset.fach, el.dataset.id, x, y);
aktionen.eintragAuf = el => zeigeEintrag(el.dataset.fach, el.dataset.id);
aktionen.blattDazu = el => hinzufuegen({ fach: el.dataset.fach, kamera: !!el.dataset.kamera, ordner: !!el.dataset.ordner });
aktionen.bilderLesen = el => liesBilder(el.dataset.fach, { hoechstens: Math.ceil(offeneBilder(el.dataset.fach) / BUENDEL) }).catch(x => meldung(x.message, null, 7000));
aktionen.themenblattFrage = el => { const v = verdacht(el.dataset.fach); if (v) fragThemenblatt(el.dataset.fach, v); };
aktionen.aufnahme = async el => (await import('./aufnahme.js')).aufnahme(el.dataset.fach);
aktionen.marker = el => formular({
  titel: 'Letzte Arbeit', felder: [{ name: 'datum', text: 'War am', art: 'date' }], werte: { datum: letzteArbeit(el.dataset.fach) },
  oben: html`<p class="hinweis">Steht eine Klausur im Dashboard, rückt der Tag danach von selbst weiter.</p>`,
  speichern: w => { if (w.datum > tag()) return 'Der Tag liegt in der Zukunft.'; setzeLetzteArbeit(el.dataset.fach, w.datum); },
});

