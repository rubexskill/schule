// Ein Blatt aus dem Ordner zeigen und eine Stelle darauf markieren: neben dem Whiteboard, neben der Themenliste oder allein im Fenster.
import { $, html, ICON, mehrzahl } from './hilfe.js';
import { finde, ordnerPfad } from './speicher.js';
import { ladeText, absaetze } from './texte.js';
import { pdfSeite, pdfZeilen, pdfAnzahl, alsJpeg } from './bilder.js';
import { bildAdresse } from './dateien.js';
import { findeStelle } from './pdftext.js';
import { wo } from './lesen.js';

export const seitenZahl = e => e.seiten || (e.dateien?.length > 1 && !e.dateien[0].endsWith('.pdf') ? e.dateien.length : 0);
/** „Übungsblatt 3 · Seite 2“, bei einseitigen Blättern ohne Seite */
export const quellenName = (e, seite) => `${e.titel || 'Blatt'}${seite && (e.seiten ?? 1) > 1 ? ` · Seite ${seite}` : ''}`;

/** Zeilen einer Seite mit Lage: aus dem PDF selbst und aus dem, was Gemini vom Bild gelesen hat */
async function zeilenVon(e, seite) {
  const [datei, nr] = wo(e, seite), T = await ladeText(e).catch(() => null);
  return [datei?.endsWith('.pdf') ? await pdfZeilen(datei, nr).catch(() => []) : [], absaetze(T?.roh?.get(seite))];
}
const beste = (listen, stelle) => listen.map(z => { const t = findeStelle(z, stelle); return t && { ...t, felder: z.slice(t.von, t.bis + 1).filter(x => x.t.trim()).map(x => [x.x0, x.y0, x.x1, x.y1]) }; }).filter(Boolean).sort((a, b) => b.guete - a.guete)[0] ?? null;
/** Steht das Zitat in den Texten, und wenn ja auf welcher Seite? Kostet nichts, vergleicht nur Text. → Seite oder 0 */
export function sucheSeite(T, stelle, zuerst = 0) {
  const l = [...(T ?? [])].map(([n, t]) => [n, findeStelle(t.split('\n').map((t, i) => ({ t, x0: 0, x1: 1, y0: i, y1: i + 1 })), stelle)?.guete ?? 0]);
  const da = l.find(x => x[0] === zuerst);
  if (da?.[1] >= .6) return zuerst;
  const b = l.sort((a, b) => b[1] - a[1])[0];
  return b?.[1] >= .75 ? b[0] : da?.[1] >= .5 ? zuerst : 0;
}
/** Seite und Stelle suchen. Steht sie auf einer anderen Seite als angegeben, gewinnt die, auf der sie wirklich steht. */
export async function sucheStelle(e, seite, stelle = '') {
  if (!wo(e, seite)[0]) throw new Error(`Diese Seite gibt es nicht${e.seiten ? `, das Blatt hat ${mehrzahl(e.seiten, 'Seite', 'Seiten')}` : ''}`);
  if (!stelle.trim()) return { seite, treffer: null };
  let treffer = beste(await zeilenVon(e, seite), stelle);
  if (!treffer || treffer.guete < .6) {
    const n = sucheSeite(await ladeText(e).catch(() => null), stelle, seite);
    if (n && n !== seite) { const t = beste(await zeilenVon(e, n), stelle); if (t && t.guete > (treffer?.guete ?? 0)) return { seite: n, treffer: t }; if (!treffer) return { seite: n, treffer: null }; }
  }
  return { seite, treffer };
}

/** Ein Blatt zum Blättern in `el`. Antippen vergrößert. → { zeige(eintrag, seite, stelle), weg() } */
export function ansicht(el, { titel = true, extra = '' } = {}) {
  let e = null, seite = 1, zahl = 1, lauf = 0, adresse = '', gross = false;
  el.classList.add('ansicht');
  el.innerHTML = String(html`<div class="akopfzeile"><button class="wz" data-q="vor" aria-label="Vorige Seite">${ICON.links}</button><span class="atitel"></span><button class="wz" data-q="nach" aria-label="Nächste Seite">${ICON.rechts}</button>${extra}</div><div class="aflaeche"><div class="ablatt"></div></div>`);
  const flaeche = $('.aflaeche', el), blatt = $('.ablatt', el);
  const frei = () => { if (adresse.startsWith('blob:') && blatt.dataset.pdf) URL.revokeObjectURL(adresse); adresse = ''; };
  function kopf() {
    $('.atitel', el).innerHTML = String(html`${titel ? html`<b class="eine">${e.titel || 'Blatt'}</b>` : ''}<small>${zahl > 1 ? `Seite ${seite} von ${zahl}` : 'Blatt'}</small>`);
    $('[data-q=vor]', el).disabled = seite <= 1; $('[data-q=nach]', el).disabled = seite >= zahl;
    for (const b of el.querySelectorAll('[data-q=vor],[data-q=nach]')) b.hidden = zahl < 2;
  }
  async function male(felder) {
    const n = ++lauf, [datei, nr] = wo(e, seite);
    kopf();
    blatt.classList.add('laedt');
    try {
      let a, pdf = datei.endsWith('.pdf');
      if (pdf) { const c = await pdfSeite(datei, nr, 1500), j = await alsJpeg(c, .85); c.width = 0; a = URL.createObjectURL(j); } else a = await bildAdresse(datei);
      if (n !== lauf) { if (pdf) URL.revokeObjectURL(a); return; }
      const im = new Image(); im.src = a; im.alt = `Seite ${seite}`; im.draggable = false;
      await im.decode().catch(() => {});
      if (n !== lauf) { if (pdf) URL.revokeObjectURL(a); return; }
      frei(); adresse = a; blatt.dataset.pdf = pdf ? '1' : '';
      blatt.replaceChildren(im, ...(felder ?? []).map(([x0, y0, x1, y1]) => { const i = document.createElement('i'); i.className = 'stelle'; i.style.cssText = `left:${(x0 - .008) * 100}%;top:${(y0 - .003) * 100}%;width:${(x1 - x0 + .016) * 100}%;height:${(y1 - y0 + .006) * 100}%`; return i; }));
      const m = $('.stelle', blatt);
      flaeche.scrollTo({ top: m ? Math.max(0, m.offsetTop - flaeche.clientHeight * .3) : 0, left: 0 });
    } catch (x) { if (n === lauf) blatt.innerHTML = String(html`<p class="leer">${!datei || x instanceof TypeError ? 'Diese Seite lässt sich gerade nicht laden.' : x.message}</p>`); }
    finally { if (n === lauf) blatt.classList.remove('laedt'); }
  }
  /** Zwischen „ganze Breite“ und „groß“ wechseln, um den angetippten Punkt herum */
  function zoome(ev) {
    const r = blatt.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height, f = flaeche.getBoundingClientRect();
    gross = !gross;
    blatt.style.width = gross ? '200%' : '';
    flaeche.scrollTo({ left: x * blatt.offsetWidth - (ev.clientX - f.left), top: y * blatt.offsetHeight - (ev.clientY - f.top) });
  }
  const klick = ev => {
    const b = ev.target.closest('[data-q]');
    if (b?.dataset.q === 'vor' && seite > 1) { seite--; male(); } else if (b?.dataset.q === 'nach' && seite < zahl) { seite++; male(); } else if (!b && ev.target.closest('.ablatt')) zoome(ev);
  };
  el.addEventListener('click', klick);
  return {
    get eintrag() { return e; }, get seite() { return seite; },
    async zeige(eintrag, s = 1, stelle = '') {
      const r = await sucheStelle(eintrag, s, stelle);
      e = eintrag; seite = r.seite;
      zahl = seitenZahl(e) || (e.dateien?.[0]?.endsWith('.pdf') ? await pdfAnzahl(e.dateien[0]).catch(() => 1) : 1);
      if (gross) { gross = false; blatt.style.width = ''; }
      await male(r.treffer?.felder);
      return { seite: r.seite, gefunden: !!r.treffer };
    },
    weg() { lauf++; frei(); el.removeEventListener('click', klick); el.classList.remove('ansicht'); el.innerHTML = ''; },
  };
}

/** Quelle im Fenster zeigen, z. B. aus der Themenliste */
export async function zeigeQuelle(fach, { id, seite, stelle }) {
  const { blatt, meldung } = await import('./blatt.js'), e = finde(ordnerPfad(fach), 'eintraege', id);
  if (!e?.dateien?.length) return meldung('Dieses Blatt ist nicht mehr im Ordner.');
  let A = null;
  const b = blatt({ titel: e.titel || 'Blatt', art: 'breit quellblatt', inhalt: html`<div class="qbox"></div>`, beimZu: () => A?.weg() });
  A = ansicht($('.qbox', b.el), { titel: false });
  A.zeige(e, seite || 1, stelle).catch(x => { meldung(x.message); b.zu(); });
}

// ── Neben dem Whiteboard ──────────────────────────────────
/** Quer: links neben dem Whiteboard. Hochkant: oben, darunter bleibt Platz zum Schreiben. */
export const quelleLinks = () => innerWidth > innerHeight && (innerWidth >= 1000 || innerHeight < 500);
export function quelleAmBrett(T, wurzel, leisteZu) {
  let feld = null, A = null;
  function lege(ms) {
    const links = quelleLinks(), brett = T.brett, vorher = brett.ansicht.oben;
    wurzel.classList.toggle('quellelinks', links); wurzel.classList.toggle('quelleoben', !links); feld.classList.toggle('oben', !links);
    brett.rand(links ? feld.offsetWidth : 0, ms);
    hoch(vorher, ms);
  }
  /** Liegt das Blatt oben, rückt das Whiteboard nach unten: Was in der Mitte war, bleibt in der Mitte des freien Teils. */
  function hoch(vorher, ms = 420) {
    const { oben } = T.brett.messeOben();
    if (oben !== vorher) { const a = T.brett.ansicht; T.brett.gleite({ s: a.s, x: a.x, y: a.y + (oben - vorher) / 2 }, ms); }
  }
  let bild = 0;
  const neu = () => { cancelAnimationFrame(bild); bild = requestAnimationFrame(() => { if (feld) lege(0); }); };
  const q = {
    get offen() { return !!feld; },
    async zeige(e, seite, stelle) {
      if (!feld) {
        leisteZu?.();
        feld = document.createElement('aside');
        feld.className = 'quelle'; feld.setAttribute('aria-label', 'Blatt aus dem Ordner');
        wurzel.append(feld);
        A = ansicht(feld, { extra: html`<button class="wz" data-quellezu aria-label="Blatt schließen">${ICON.zu}</button>` });
        $('[data-quellezu]', feld).addEventListener('click', q.zu);
        lege();
        addEventListener('resize', neu);
      }
      return A.zeige(e, seite, stelle);
    },
    zu() {
      if (!feld) return;
      const f = feld;
      removeEventListener('resize', neu);
      A.weg(); feld = A = null;
      f.classList.add('geht'); setTimeout(() => f.remove(), 300);
      wurzel.classList.remove('quellelinks', 'quelleoben');
      if (!T.brett.ansicht.breite) return;
      const vorher = T.brett.ansicht.oben;
      T.brett.rand(0); hoch(vorher);
    },
  };
  return q;
}
