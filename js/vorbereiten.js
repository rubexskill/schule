// Arbeit oder Test vorbereiten: Themen festlegen, dann pro Thema erklären → üben → abfragen. Dazu der Lernplan fürs Dashboard.
import { $, html, zeige, ICON, PFEIL, mehrzahl, neueId } from './hilfe.js';
import { hole, aendere, SCHULE, PLAN, POOL, ordnerPfad } from './speicher.js';
import { fach as holeFach, istVokabelTest } from './faecher.js';
import { klausur, kommende, lernstand, inTagen, artName, wochentag, eintraege, letzteArbeit, inDenPool, rueckeVor } from './lernen.js';
import { themenMitStand, setzeThemen, naechster, SCHRITT, lernplan } from './vorbereitung.js';
import { THEMENLISTE, themenAnfrage, GESPROCHEN } from './auftrag.js';
import { frage, hatSchluessel } from './gemini.js';
import { seitenkopf } from './fach.js';
import { aktionen } from './akt.js';
import { blatt, menue, meldung } from './blatt.js';
import { protokolliere } from './protokoll.js';
import { klausurForm } from './formulare.js';
import { hoereZu, kannSprache } from './sprache.js';
import { kurzesDatum, kurzZeit, tageBis } from './zeit.js';
import { geh, liesWeg } from './weg.js';
import { liesOffene, liesBilder, offeneBilder, bildSeiten, beiLesen, leseStand, liest } from './lesen.js';
import { ladeTexte } from './texte.js';

export const dateien = (p, w) => [SCHULE, PLAN, POOL, ordnerPfad(w.fach)].includes(p);
export const betritt = w => { rueckeVor(w.fach); liesOffene(); };

/** Ohne eingetragenen Termin liegen die Themen unter einer festen Kennung im Fach. */
const kennung = w => (klausur(w.klausur) ? w.klausur : w.art === 'test' ? 'frei-test' : 'frei');
const lage = () => { const w = liesWeg(), id = kennung(w), k = klausur(id); return { w, id, k, fach: w.fach, test: w.art === 'test', themen: themenMitStand(w.fach, id) }; };
const neueBlaetter = fach => eintraege(fach, { seit: letzteArbeit(fach) });

/** Text am Knopf „Aus dem Ordner“, während die Themenliste entsteht. Überlebt das Neuzeichnen. */
let sucht = '';
beiLesen(() => { const el = $('#seite'); if (sucht && $('.vorseite', el)) zeichne(el, liesWeg()); });

export function zeichne(el, w) {
  const f = holeFach(w.fach), { id, k, test, themen } = lage(), name = test ? 'Test' : 'Arbeit';
  const andere = kommende(f.id).filter(x => (x.art === 'test') === test && !istVokabelTest(x) && x.id !== id), stand = k ? lernstand(k) : themen.length ? Math.round(themen.reduce((n, t) => n + (t.stand ?? 0), 0) / themen.length) : 0;
  const weiter = themen.length ? themen.reduce((a, t) => ((t.stand ?? -1) < (a.stand ?? -1) ? t : a)) : null, B = neueBlaetter(f.id), hinweise = B.filter(e => e.art === 'hinweis');
  const kopf = html`<section class="karte vkopf"><div class="vzeile"><span class="links"><b>${k ? `${artName(k)} ${inTagen(k.datum).replace('T.', 'Tagen')}` : `${name} ohne Termin`}</b><small>${k ? `${wochentag(k.datum)} ${kurzesDatum(k.datum)}${k.zeit ? `, ${kurzZeit(k.zeit)}` : ''}` : 'Mit Termin zählt der Countdown und das Dashboard plant mit.'}</small></span>
      <button class="neben gross" data-akt="terminForm">${k ? 'Ändern' : 'Eintragen'}</button></div>
      ${themen.length ? html`<div class="vstand"><span class="balken"><i style="width:${stand}%"></i></span><b class="ziffern">${stand} %</b></div>` : ''}
      ${andere.length ? html`<div class="chips">${andere.slice(0, 3).map(a => html`<button class="chipknopf" data-akt="wechsleArbeit" data-weg="fach=${f.id}&${test ? 'test' : 'arbeit'}=${encodeURIComponent(a.id)}">${artName(a)} ${inTagen(a.datum)}</button>`)}</div>` : ''}</section>`;
  const wahl = (akt, icon, titel, unter) => html`<button class="grossknopf tipp ${akt === 'themenOrdner' && sucht ? 'laedt' : ''}" data-akt="${akt}"><span class="fzeichen">${icon}</span><span><b>${titel}</b><small>${unter}</small></span></button>`;
  const ordner = wahl('themenOrdner', ICON.ordner, 'Aus dem Ordner', sucht ? (liest() && /Blätter werden/.test(sucht) && B.map(leseStand).find(s => s.art === 'laeuft' && /Seite/.test(s.text))?.text) || sucht : B.length ? `${mehrzahl(B.length, 'Blatt', 'Blätter')}${letzteArbeit(f.id) ? ' seit der letzten Arbeit' : ''}` : 'Seit der letzten Arbeit ist noch nichts drin'), selbst = wahl('themenSelbst', ICON.mikro, 'Themen selbst nennen', 'Tippen oder sprechen');
  zeige(el, html`<div class="fachseite vorseite" style="--f:${f.farbe}">${seitenkopf(`${name} vorbereiten`, f.name)}${kopf}
    ${!themen.length ? html`<h2 class="ab">Was kommt dran?</h2><div class="grosse zwei">${test ? [selbst, ordner] : [ordner, selbst]}</div>` : html`
      <button class="knopf blau los" data-akt="stunde" data-thema="${weiter.titel}" data-modus="${naechster(weiter)}">${ICON.hut}<span class="eine">${SCHRITT[naechster(weiter)]}: ${weiter.titel}</span></button>
      <section class="karte"><div class="kopfzeile"><span class="titel">Themen</span><button class="neben gross" data-akt="themenAendern">Ändern</button></div>
        <div class="zeilen">${themen.map(t => html`<div class="zeile vthema"><button class="ztext" data-akt="themaMenue" data-thema="${t.titel}"><b>${t.titel}</b><span class="balken"><i style="width:${t.stand ?? 0}%"></i></span><small>${t.stand == null ? 'noch nicht angefangen' : `${t.stand} %`}</small></button><button class="knopf zweit" data-akt="stunde" data-thema="${t.titel}" data-modus="${naechster(t)}">${SCHRITT[naechster(t)]}</button></div>`)}</div></section>
      <div class="vknoepfe"><button class="knopf zweit" data-akt="stunde" data-thema="" data-modus="quiz">${ICON.blitz} Alles abfragen</button><button class="knopf zweit" data-akt="lernplanZeigen">${ICON.karten} Lernplan ans Dashboard</button></div>`}
    ${hinweise.length ? html`<section class="karte"><span class="titel">Hinweise zur Arbeit</span><div class="zeilen">${hinweise.slice(0, 4).map(e => html`<button class="zeile" data-akt="geh" data-weg="fach=${f.id}&ordner=${e.id}"><span class="ztext"><b class="eine">${e.titel}</b><small>${kurzesDatum(e.datum)}</small></span>${PFEIL}</button>`)}</div></section>` : ''}
  </div>`);
}

/** Themen speichern: bei einer Klausur stehen sie auch im Dashboard. */
function sichere(titel) {
  const { fach, id, k } = lage();
  setzeThemen(fach, id, titel);
  if (k) aendere(SCHULE, 'klausuren', id, { themen: titel });
}
const zerlege = t => t.split(/\n|,|;|\bund\b/).map(x => x.trim().replace(/^[-–•*\d.)\s]+/, '').replace(/^(das|die|der|mit)\s+/i, '')).filter(x => x.length > 1).map(x => x[0].toUpperCase() + x.slice(1));

/** Themenliste zum Abhaken, Ändern und Ergänzen. vorschlag = noch nicht gesichert. */
function themenBlatt(start, hinweis = '') {
  let L = start.map(titel => ({ titel, an: true })), anders = false, stopp = null;
  const b = blatt({
    titel: 'Themen', abbruch: true, geaendert: () => anders, beimZu: () => stopp?.(), rechts: html`<button class="fertigknopf" data-ok>Sichern</button>`,
    inhalt: () => html`${hinweis ? html`<p class="hinweis">${hinweis}</p>` : ''}
      ${L.length ? html`<div class="gruppe">${L.map((t, i) => html`<div class="gzl themazeile"><button class="haken" data-an="${i}" aria-pressed="${t.an ? 'true' : 'false'}" aria-label="Kommt dran"><span class="kreis">${ICON.haken}</span></button><textarea data-i="${i}" rows="1" aria-label="Thema" autocomplete="off" enterkeyhint="done">${t.titel}</textarea></div>`)}</div>` : ''}
      <div class="anlegen"><input class="eingabe" data-neu placeholder="${L.length ? 'Thema dazu' : 'z. B. Ableitungen, Wendepunkte'}" aria-label="Neues Thema" autocomplete="off" enterkeyhint="done"><button class="knopf zweit kurz" data-mikro aria-label="Sprechen">${ICON.mikro}</button></div>
      <p class="hinweis" data-hoert hidden></p>`,
  });
  // Lange Themen brechen um, statt abgeschnitten zu werden.
  const wachse = () => { for (const t of b.el.querySelectorAll('textarea[data-i]')) { t.style.height = '0'; t.style.height = t.scrollHeight + 'px'; } };
  b.beiNeu = wachse; wachse();
  const nimm = t => { for (const x of t) if (!L.some(y => y.titel.toLowerCase() === x.toLowerCase())) { L.push({ titel: x, an: true }); anders = true; } b.neu(); };
  const ausFeld = () => { const e = $('[data-neu]', b.el), t = zerlege(e.value); e.value = ''; if (t.length) nimm(t); return t.length; };
  if (!L.length) $('[data-neu]', b.el).focus({ preventScroll: true });
  b.el.addEventListener('input', e => { if (e.target.dataset.i) { L[e.target.dataset.i].titel = e.target.value; anders = true; wachse(); } });
  b.el.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.target.matches('[data-neu]') && ausFeld()) $('[data-neu]', b.el).focus({ preventScroll: true }); else e.target.blur(); });
  b.el.addEventListener('click', e => {
    const an = e.target.closest('[data-an]');
    if (an) { const t = L[an.dataset.an]; t.an = !t.an; anders = true; an.setAttribute('aria-pressed', t.an); }
    if (e.target.closest('[data-mikro]')) sprich();
    if (e.target.closest('[data-ok]')) {
      ausFeld();
      const t = [...new Set(L.filter(t => t.an).map(t => t.titel.trim()).filter(Boolean))];
      if (!t.length) return meldung('Nenn mindestens ein Thema.');
      sichere(t); b.zu();
    }
  });
  function sprich() {
    if (stopp) return stopp();
    if (!kannSprache()) { $('[data-neu]', b.el).focus(); return meldung('Benutz hier das Mikrofon auf der Tastatur.'); }
    const zeig = t => { const h = $('[data-hoert]', b.el); if (h) { h.hidden = !t; h.textContent = t; } };
    $('[data-mikro]', b.el).classList.add('rot');
    zeig('Ich höre … Nenn die Themen, dann tipp noch einmal aufs Mikrofon.');
    stopp = hoereZu({ zwischen: zeig, fertig: async ({ text, fehler }) => {
      stopp = null;
      if (!b.el.isConnected) return;
      $('[data-mikro]', b.el)?.classList.remove('rot');
      if (!text) { zeig(''); return meldung(fehler ? 'Sprechen geht hier nicht. Benutz das Mikrofon auf der Tastatur.' : 'Nichts verstanden.'); }
      let t = zerlege(text);
      if (hatSchluessel() && navigator.onLine) try { zeig('Wird sortiert …'); const a = await frage([`Fach: ${holeFach(lage().fach).name}\n„${text}“`], { art: 'viel', wofuer: 'Themen sortieren', schema: GESPROCHEN.schema, system: GESPROCHEN.system }); if (a.themen?.length) t = a.themen.map(String); } catch { /* dann eben selbst zerlegt */ }
      if (b.el.isConnected) nimm(t);
    } });
  }
}

aktionen.themenAendern = () => themenBlatt(lage().themen.map(t => t.titel));
aktionen.themenSelbst = () => themenBlatt([]);
aktionen.themenOrdner = async () => {
  const { fach, k, test } = lage(), B = neueBlaetter(fach);
  if (!B.length) return meldung('Fotografier zuerst ein paar Blätter in den Ordner.', { text: 'Ordner', tu: () => geh(`fach=${fach}&ordner`) });
  if (!hatSchluessel()) return meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() });
  if (sucht) return;
  const sag = t => { sucht = t; if ($('.vorseite')) zeichne($('#seite'), liesWeg()); };
  sag('Deine Blätter werden gelesen …');
  const ort = location.hash;
  try {
    // 1. Text aus den PDFs, auf dem Gerät
    await liesOffene();
    await ladeTexte(fach);
    let q = themenAnfrage(fach, test ? 'Test' : 'Klausur', k?.datum);
    // 2. Nur wenn es gar keinen Text gibt, müssen erst die Bilder gelesen werden
    if (q.zeichen < 200 && offeneBilder(fach)) {
      sag('Gemini liest erst die Fotos …');
      await liesBilder(fach);
      q = themenAnfrage(fach, test ? 'Test' : 'Klausur', k?.datum);
    }
    if (q.zeichen < 60) {
      const grund = B.find(e => e.lesefehler)?.lesefehler;
      protokolliere('Themenliste', `Kein Text im Ordner (${mehrzahl(B.length, 'Blatt', 'Blätter')}), keine Anfrage abgeschickt`);
      throw new Error(grund ? `Die Blätter sind nicht gelesen: ${grund}` : 'Aus deinen Blättern kam kein Text. Schau im Ordner nach, was dort steht.');
    }
    // 3. Eine Anfrage für den ganzen Ordner
    sag('Gemini sucht die Themen, eine Anfrage …');
    const a = await frage([q.text], { art: 'viel', wofuer: 'Themenliste', denken: 'medium', schema: THEMENLISTE.schema, system: THEMENLISTE.system });
    // Nebenbei bekommt jedes Blatt Titel, Themen und Kurzfassung, ohne eigene Anfrage. Was schon da ist, bleibt.
    for (const x of Array.isArray(a.blaetter) ? a.blaetter : []) {
      const e = q.blaetter[Number(x?.nr) - 1];
      if (!e?.text || e.themen?.length) continue;
      const T = (Array.isArray(x.themen) ? x.themen : []).map(t => String(t).trim()).filter(Boolean).slice(0, 6);
      aendere(ordnerPfad(fach), 'eintraege', e.id, { themen: T, ...(!e.titel && x.titel && { titel: String(x.titel).slice(0, 80) }), ...(x.kurz && { inhalt: String(x.kurz).slice(0, 1600) }) });
    }
    if (location.hash !== ort) return;
    const t = (Array.isArray(a.themen) ? a.themen : []).map(x => String(x).trim()).filter(Boolean), offen = B.reduce((n, e) => n + bildSeiten(e).length, 0), kaputt = B.filter(e => e.lesefehler).length;
    if (!t.length) { protokolliere('Themenliste', 'Gemini hat keine Themen genannt'); throw new Error('Gemini hat in deinen Blättern keine Themen gefunden. Nenn sie selbst oder versuch es noch einmal.'); }
    themenBlatt(t, [`Vorschlag aus ${mehrzahl(B.length, 'Blatt', 'Blättern')}. Tipp den Haken weg, wenn etwas nicht drankommt.`, offen && `${mehrzahl(offen, 'Bildseite ist', 'Bildseiten sind')} noch nicht gelesen.`, kaputt && `${mehrzahl(kaputt, 'Blatt ließ', 'Blätter ließen')} sich nicht lesen.`, a.ausgelassen].filter(Boolean).join(' '));
  } catch (e) { meldung(e.message, null, 8000); } finally { sag(''); }
};
aktionen.terminForm = () => {
  const { w, k, fach, test } = lage(), f = holeFach(fach), vorher = kennung(w), T = themenMitStand(fach, vorher);
  klausurForm(k ?? { art: test ? 'test' : 'klausur', themen: T.map(t => t.titel) }, f, s => {
    // Was ohne Termin schon geübt war, zieht zur eingetragenen Arbeit um.
    if (!k && T.length) setzeThemen(fach, s.id, T.map(t => t.titel), { themen: T });
    geh(`fach=${fach}&${s.art === 'test' ? 'test' : 'arbeit'}=${encodeURIComponent(s.id)}`, { ersetzen: true });
  });
};
aktionen.wechsleArbeit = el => geh(el.dataset.weg, { ersetzen: true });
const starte = (thema, modus, session = true) => { const { fach, id } = lage(); geh(`fach=${fach}&tafel=${neueId()}&k=${encodeURIComponent(id)}&thema=${encodeURIComponent(thema || (modus === 'quiz' ? 'Alles abfragen' : ''))}&modus=${modus}${session ? '&session' : ''}`); };
aktionen.stunde = el => {
  if (!hatSchluessel()) return meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() });
  starte(el.dataset.thema, el.dataset.modus);
};
aktionen.themaMenue = el => {
  const r = el.getBoundingClientRect(), t = el.dataset.thema, alt = hole(ordnerPfad(lage().fach)).tafeln.filter(x => x.klausur === lage().id && x.titel === t).sort((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? ''))[0];
  menue(r.left + 24, r.top + 44, t, [
    ...Object.entries({ erklaeren: 'Erklären lassen', ueben: 'Aufgaben üben', quiz: 'Abfragen lassen' }).map(([m, text]) => ({ text, tu: () => aktionen.stunde({ dataset: { thema: t, modus: m } }) })),
    ...(alt ? [{ text: 'Letztes Whiteboard dazu', tu: () => geh(`fach=${lage().fach}&tafel=${alt.id}`) }] : []),
  ]);
};
aktionen.lernplanZeigen = () => {
  const { k, fach, test, themen } = lage(), P = lernplan(themen, { test: test || k?.art === 'test' }), an = new Set(P.keys()), tage = k ? tageBis(k.datum) : null;
  const summe = () => [...an].reduce((n, i) => n + P[i].minuten, 0);
  const text = () => `${mehrzahl(an.size, 'Aufgabe', 'Aufgaben')}, zusammen ${Math.floor(summe() / 60) ? `${Math.floor(summe() / 60)} Std ` : ''}${summe() % 60 ? `${summe() % 60} Min` : ''}`;
  const b = blatt({ titel: 'Lernplan', abbruch: true, rechts: html`<button class="fertigknopf" data-ok>In den Pool</button>`,
    inhalt: html`<p class="hinweis" data-summe>${text()}</p><div class="gruppe">${P.map((a, i) => html`<div class="gzl themazeile"><button class="haken" data-an="${i}" aria-pressed="true" aria-label="Dazu"><span class="kreis">${ICON.haken}</span></button><span class="links">${a.titel}</span><button class="chipknopf ziffern" data-min="${i}">${a.minuten} Min</button></div>`)}</div>
      <p class="hinweis">Das Dashboard verteilt die Aufgaben in deine freie Zeit${tage > 0 ? ` bis zum Termin` : ''}. Tipp dort bei „Schule“ auf „verteilen“.</p>` });
  b.el.addEventListener('click', e => {
    const h = e.target.closest('[data-an]'), m = e.target.closest('[data-min]');
    if (h) { const i = Number(h.dataset.an); if (an.has(i)) an.delete(i); else an.add(i); h.setAttribute('aria-pressed', an.has(i)); }
    if (m) { const a = P[m.dataset.min], S = [10, 15, 20, 30, 45, 60, 90]; a.minuten = S.find(x => x > a.minuten) ?? 10; m.textContent = `${a.minuten} Min`; }
    if (h || m) $('[data-summe]', b.el).textContent = text();
    if (e.target.closest('[data-ok]')) {
      const neu = inDenPool(k?.fach ?? holeFach(fach).name, P.filter((_, i) => an.has(i)), k?.id);
      b.zu();
      meldung(neu.length ? `${mehrzahl(neu.length, 'Aufgabe', 'Aufgaben')} im Lern-Pool` : 'Steht alles schon im Lern-Pool.');
    }
  });
};
